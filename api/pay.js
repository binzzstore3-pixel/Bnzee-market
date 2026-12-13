// Membuat pembayaran Midtrans Snap untuk satu pesanan milik pembeli yang sedang masuk.
const SNAP = process.env.MIDTRANS_ENV === "production" ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ORDER_LIFETIME_MS = 24 * 3600 * 1000;

module.exports = async (req, res) => {
  // Dimuat di dalam penangan supaya kegagalan memuat file lain tampil sebagai pesan yang jelas, bukan halaman error Vercel.
  let lib;
  try { lib = require("./_supabase"); }
  catch (e) { console.error("Gagal memuat _supabase.js:", e.message); return res.status(500).json({ error: "Server pembayaran gagal dimuat", detail: String(e.message).slice(0, 160) }); }
  const { rest, getUser, env } = lib;
  // Membuka /api/pay di browser menampilkan ceklis konfigurasi (hanya ada/tidaknya nilai, bukan isinya).
  if (req.method === "GET") {
    const keys = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "MIDTRANS_SERVER_KEY", "MIDTRANS_SIGNATURE_SECRET", "MIDTRANS_ENV", "CRON_SECRET"];
    return res.status(200).json({ status: "ok", terisi: Object.fromEntries(keys.map((k) => [k, !!env(k)])) });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });
  try {
    if (!env("MIDTRANS_SERVER_KEY")) throw new Error("CONFIG: MIDTRANS_SERVER_KEY belum diisi");
    const user = await getUser(req.headers.authorization);
    if (!user) return res.status(401).json({ error: "Sesi masukmu tidak bisa diverifikasi. Coba keluar lalu masuk lagi." });
    const orderId = req.body && req.body.order_id;
    if (!UUID.test(orderId || "")) return res.status(400).json({ error: "Pesanan tidak valid" });

    const rows = await rest("orders?id=eq." + orderId + "&buyer_id=eq." + user.id +
      "&select=id,total,shipping_cost,discount,status,created_at,address,items:order_items(name,price,quantity)");
    const order = rows && rows[0];
    if (!order) return res.status(404).json({ error: "Pesanan tidak ditemukan" });
    if (order.status !== "pending_payment") return res.status(409).json({ error: "Pesanan ini tidak menunggu pembayaran" });
    const left = Math.floor((new Date(order.created_at).getTime() + ORDER_LIFETIME_MS - Date.now()) / 60000);
    if (left < 10) return res.status(409).json({ error: "Pesanan hampir kedaluwarsa. Buat pesanan baru." });

    // Pakai ulang pembayaran yang masih berlaku supaya tidak membuat tagihan ganda.
    const pend = await rest("payments?order_id=eq." + orderId + "&status=eq.pending&snap_token=not.is.null&order=created_at.desc&limit=1&select=snap_token,redirect_url");
    if (pend && pend[0]) return res.status(200).json({ token: pend[0].snap_token, redirect_url: pend[0].redirect_url });

    const tries = await rest("payments?order_id=eq." + orderId + "&select=id&limit=12");
    if (tries && tries.length >= 10) return res.status(429).json({ error: "Terlalu banyak percobaan pembayaran untuk pesanan ini. Hubungi kami." });

    const created = await rest("payments", { method: "POST", prefer: "return=representation",
      body: { order_id: orderId, provider: "midtrans", amount: order.total, status: "pending" } });
    const payment = created[0];

    const items = order.items.map((i, n) => ({ id: "item-" + (n + 1), price: i.price, quantity: i.quantity, name: String(i.name).slice(0, 50) }));
    if (order.shipping_cost > 0) items.push({ id: "ongkir", price: order.shipping_cost, quantity: 1, name: "Ongkos kirim" });
    if (order.discount > 0) items.push({ id: "diskon", price: -order.discount, quantity: 1, name: "Diskon" });
    const sum = items.reduce((a, i) => a + i.price * i.quantity, 0);
    const a = order.address || {};
    const body = {
      transaction_details: { order_id: payment.id, gross_amount: order.total },
      customer_details: { first_name: String(a.recipient || "Pembeli").slice(0, 100), email: user.email, phone: String(a.phone || "").slice(0, 19) },
      expiry: { unit: "minutes", duration: left },
    };
    if (sum === order.total) body.item_details = items;

    const r = await fetch(SNAP + "/snap/v1/transactions", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(env("MIDTRANS_SERVER_KEY") + ":").toString("base64") },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.token) {
      console.error("Midtrans error", r.status, JSON.stringify(d).slice(0, 300));
      await rest("payments?id=eq." + payment.id, { method: "PATCH", body: { status: "failed" } });
      return res.status(502).json({ error: "Gagal membuat pembayaran. Coba lagi sebentar lagi." });
    }
    await rest("payments?id=eq." + payment.id, { method: "PATCH", body: { snap_token: d.token, redirect_url: d.redirect_url || null } });
    return res.status(200).json({ token: d.token, redirect_url: d.redirect_url });
  } catch (e) {
    console.error("pay error", e.message);
    if (String(e.message).startsWith("AUTH_FAIL")) return res.status(401).json({ error: "Sesi masukmu tidak bisa diverifikasi. Coba keluar lalu masuk lagi.", detail: "kode " + String(e.message).slice(10) });
    if (String(e.message).startsWith("CONFIG")) return res.status(500).json({ error: "Konfigurasi pembayaran di server belum lengkap" });
    return res.status(500).json({ error: "Terjadi kesalahan di server" });
  }
};
