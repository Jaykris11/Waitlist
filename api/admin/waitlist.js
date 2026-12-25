const crypto = require('crypto');
const { getPool, ensureTable } = require('../_db');

const COOKIE_NAME = 'sakay_admin';
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const failedAttempts = new Map();

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() - entry.firstAt > LOCK_WINDOW_MS) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now - entry.firstAt > LOCK_WINDOW_MS) {
    failedAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

function clearFailures(ip) {
  failedAttempts.delete(ip);
}

function getSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
}

function verifyPassword(provided) {
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected || typeof provided !== 'string') return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signSession() {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ exp, r: crypto.randomBytes(8).toString('hex') })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  const secret = getSecret();
  if (!secret || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function parseCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return '';
}

function setSecurityHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function setSessionCookie(res, value, maxAgeSec) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ];
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

module.exports = async function handler(req, res) {
  setSecurityHeaders(res);
  const ip = getClientIp(req);

  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = {}; }
    }

    if (body?.action === 'logout') {
      setSessionCookie(res, '', 0);
      return res.status(200).json({ ok: true });
    }

    if (isRateLimited(ip)) {
      res.setHeader('Retry-After', '900');
      return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
    }

    const password = String(body?.password || '');
    if (!verifyPassword(password)) {
      recordFailure(ip);
      await new Promise((r) => setTimeout(r, 450));
      return res.status(401).json({ error: 'Incorrect owner password.' });
    }

    clearFailures(ip);
    setSessionCookie(res, signSession(), Math.floor(SESSION_TTL_MS / 1000));
    return res.status(200).json({ ok: true });
  }

  const sessionToken = parseCookie(req, COOKIE_NAME);
  if (!verifySession(sessionToken)) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  try {
    const pool = getPool();
    await ensureTable(pool);

    if (req.method === 'GET') {
      const roleFilter = String(req.query?.role || '').trim().toLowerCase();
      const where = roleFilter === 'commuter' || roleFilter === 'driver' ? 'WHERE role = $1' : '';
      const params = where ? [roleFilter] : [];

      const [countsRes, listRes] = await Promise.all([
        pool.query(`
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE role = 'commuter')::int AS commuters,
            COUNT(*) FILTER (WHERE role = 'driver')::int AS drivers
          FROM waitlist_signups
        `),
        pool.query(
          `SELECT id, full_name, email, role, area_or_route, created_at
           FROM waitlist_signups
           ${where}
           ORDER BY (role = 'driver') DESC, created_at DESC`,
          params
        ),
      ]);

      return res.status(200).json({
        counts: countsRes.rows[0],
        signups: listRes.rows,
      });
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query?.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid id is required.' });
      }
      await pool.query('DELETE FROM waitlist_signups WHERE id = $1', [id]);
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error('Admin waitlist error:', err);
    return res.status(500).json({ error: 'Database error loading waitlist.' });
  }
};
