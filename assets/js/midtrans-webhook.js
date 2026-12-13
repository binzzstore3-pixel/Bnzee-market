// Menerima notifikasi pembayaran dari Midtrans. Status pesanan HANYA berubah lewat sini.
const crypto = require("crypto");
const { rest, rpc } = require("./_supabase");
const API = process.env.MIDTRANS_ENV === "production" ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });
  try {
    const b = req.body || {};
    const { order_id, status_code, gross_amount, signature_key } = b;
    if (!order_id || !status_code || !gross_amount || !signature_key) return res.status(400).json({ error: "Data tidak lengkap" });

    // 1) Verifikasi tanda tangan. Sejak 28 Okt 2026 Midtrans memakai Signature Secret Key (nilainya bisa sama dengan Server Key).
    const secret = process.env.MIDTRANS_SIGNATURE_SECRET || process.env.MIDTRANS_SERVER_KEY;
    const expected = crypto.createHash("sha512").update(String(order_id) + String(status_code) + String(gross_amount) + secret).digest("hex");
    const x = Buffer.from(expected), y = Buffer.from(String(signature_key));
    if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return res.status(403).json({ error: "Tanda tangan tidak valid" });

    if (!UUID.test(order_id)) return res.status(200).json({ ignored: true });
    const rows = await rest("payments?id=eq." + order_id + "&select=id,amount");
    const pay = rows && rows[0];
    if (!pay) return res.status(200).json({ ignored: true });

    // 2) Konfirmasi ulang langsung ke Midtrans (Status API). Yang dipercaya adalah jawaban ini, bukan isi notifikasi.
    const sr = await fetch(API + "/v2/" + order_id + "/status", {
      headers: { Accept: "application/json", Authorization: "Basic " + Buffer.from(process.env.MIDTRANS_SERVER_KEY + ":").toString("base64") },
    });
    const s = await sr.json().catch(() => ({}));
    if (!sr.ok || String(s.order_id) !== String(order_id) || !["200", "201", "202"].includes(String(s.status_code))) {
      console.error("Status API gagal", sr.status, JSON.stringify(s).slice(0, 200));
      return res.status(500).json({ error: "Belum bisa memverifikasi" });
    }
    const ts = s.transaction_status, fraud = s.fraud_status;
    let mapped;
    if (ts === "settlement" || (ts === "capture" && (!fraud || fraud === "accept"))) mapped = "paid";
    else if (ts === "pending" || (ts === "capture" && fraud === "challenge")) mapped = "pending";
    else if (ts === "expire") mapped = "expired";
    else if (ts === "refund") mapped = "refunded";
    else if (ts === "partial_refund" || ts === "partial_chargeback") return res.status(200).json({ ignored: true, note: "refund sebagian ditangani manual" });
    else mapped = "failed";

    const amount = Math.round(parseFloat(s.gross_amount));
    if (amount !== Number(pay.amount)) { console.error("Jumlah tidak cocok", amount, pay.amount); return res.status(200).json({ error: "amount_mismatch" }); }
    const result = await rpc("apply_payment", { p_payment: order_id, p_status: mapped, p_method: s.payment_type || null, p_ref: s.transaction_id || null, p_amount: amount });
    return res.status(200).json({ ok: true, result });
  } catch (e) {
    console.error("webhook error", e.message);
    return res.status(500).json({ error: "Terjadi kesalahan di server" });
  }
};
