const { getPool, ensureTable } = require('./_db');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid request format.' });
    }
  }

  const fullName = String(body?.fullName || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const role = String(body?.role || '').trim().toLowerCase();
  const areaOrRoute = String(body?.areaOrRoute || '').trim().slice(0, 120);

  if (fullName.length < 2 || fullName.length > 80) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!EMAIL_RE.test(email) || email.length > 140) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (role !== 'commuter' && role !== 'driver') {
    return res.status(400).json({ error: 'Please choose whether you are a Commuter or a Driver.' });
  }

  try {
    const pool = getPool();
    await ensureTable(pool);

    const result = await pool.query(
      `INSERT INTO waitlist_signups (full_name, email, role, area_or_route)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, role, created_at`,
      [fullName, email, role, areaOrRoute || null]
    );

    if (result.rowCount === 0) {
      return res.status(200).json({
        ok: true,
        alreadyJoined: true,
        message: 'Naka-list ka na! We already have your email on the SAKAY waitlist.',
      });
    }

    return res.status(201).json({
      ok: true,
      alreadyJoined: false,
      role: result.rows[0].role,
      message:
        role === 'driver'
          ? 'Salamat, Kuya/Ate! You are on the Driver Early Access waitlist for Lipa.'
          : 'Pasok ka na! You are on the Commuter Early Access waitlist for Lipa.',
    });
  } catch (err) {
    console.error('Waitlist insert error:', err);
    return res.status(500).json({
      error: 'Unable to save your spot right now. Please try again in a moment.',
    });
  }
};
