// The only place that knows where the backend is. Change KOMYUT_API_URL in Vercel and redeploy to move from free to paid hosting.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ api: (process.env.KOMYUT_API_URL || '').trim().replace(/\/+$/, '') });
};
