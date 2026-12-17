const crypto = require('crypto');
const { getPool, ensureTable } = require('../_db');

function verifyPassword(provided) {
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected || typeof provided !== 'string') return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!verifyPassword(token)) {
    return res.status(401).json({ error: 'Unauthorized. Invalid owner password.' });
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
           ORDER BY created_at DESC`,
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

    res.setHeader('Allow', 'GET, DELETE');
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error('Admin waitlist error:', err);
    return res.status(500).json({ error: 'Database error loading waitlist.' });
  }
};
