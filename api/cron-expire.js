// Dipanggil terjadwal oleh Vercel Cron untuk membatalkan pesanan belum dibayar yang lewat 24 jam.
const { rpc } = require("./_supabase");
module.exports = async (req, res) => {
  const expected = "Bearer " + (process.env.CRON_SECRET || "");
  if (!process.env.CRON_SECRET || req.headers.authorization !== expected) return res.status(401).json({ error: "Tidak diizinkan" });
  try { return res.status(200).json({ dibatalkan: await rpc("expire_stale_orders") }); }
  catch (e) { console.error("cron error", e.message); return res.status(500).json({ error: "Gagal" }); }
};
