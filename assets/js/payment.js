// Pembayaran lewat Midtrans Snap. Client key aman ditaruh di sini (bukan rahasia).
// Ganti dua nilai ini dari dashboard Midtrans (Sandbox dulu). Untuk produksi, pakai snap.js produksi dan client key produksi.
const MIDTRANS_CLIENT_KEY = "ISI-CLIENT-KEY-SANDBOX";
const MIDTRANS_SNAP_URL = "https://app.sandbox.midtrans.com/snap/snap.js";

function loadSnap() {
  return new Promise((ok, fail) => {
    if (window.snap) return ok();
    const s = document.createElement("script");
    s.src = MIDTRANS_SNAP_URL; s.setAttribute("data-client-key", MIDTRANS_CLIENT_KEY);
    s.onload = ok; s.onerror = () => fail(new Error("Jendela pembayaran gagal dimuat"));
    document.head.appendChild(s);
  });
}
// Hasil dari jendela pembayaran TIDAK dipercaya untuk mengubah status; status berubah hanya lewat webhook di server.
async function payOrder(orderId, onDone) {
  const { data: { session } } = await db.auth.getSession();
  if (!session) throw new Error("Silakan masuk dulu");
  const r = await fetch("/api/pay", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ order_id: orderId }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.token) throw new Error((d.error || "Pembayaran belum bisa dibuat") + (d.detail ? " (" + d.detail + ")" : ""));
  await loadSnap();
  window.snap.pay(d.token, { onSuccess: onDone, onPending: onDone, onClose: onDone, onError: () => toast("Pembayaran gagal. Coba lagi.") });
}
