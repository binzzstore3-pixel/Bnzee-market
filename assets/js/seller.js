// Pengaman halaman penjual. Ini hanya untuk tampilan; keamanan sebenarnya dijaga RLS database.
let STORE = null, ME = null;
const ORDER_ST = { pending_payment: "Menunggu pembayaran", paid: "Sudah dibayar", processing: "Diproses", shipped: "Dikirim", delivered: "Diterima", completed: "Selesai", cancelled: "Dibatalkan", refunded: "Dikembalikan" };
const PAID_ST = ["paid", "processing", "shipped", "delivered", "completed"];
const SNAV = [["dashboard", "Ringkasan"], ["products", "Produk"], ["orders", "Pesanan"], ["analytics", "Statistik"]];
function storeBadge(s) {
  const m = { pending: ["Menunggu verifikasi", "pending_payment"], active: ["Aktif", "paid"], suspended: ["Ditangguhkan", "cancelled"] }[s] || [s, ""];
  return '<span class="badge ' + m[1] + '">' + m[0] + '</span>';
}
async function sellerBoot(active) {
  renderShell();
  const p = await getProfile();
  if (!p) { location.replace("/pages/login.html"); return null; }
  const { data: st } = await db.from("stores").select("*").eq("owner_id", p.id).maybeSingle();
  if (!st) { location.replace(p.role === "admin" ? "/pages/seller-register.html" : "/index.html"); return null; }
  ME = p; STORE = st;
  $("snav").innerHTML = '<h1 class="sh">' + esc(st.name) + ' ' + storeBadge(st.status) + '</h1>' +
    '<nav class="tabs" aria-label="Menu toko">' + SNAV.map((n) => '<a href="/seller/' + n[0] + '.html" class="' + (n[0] === active ? "on" : "") + '">' + n[1] + '</a>').join("") + '</nav>' +
    (st.status === "pending" ? '<div class="note">Tokomu sedang menunggu verifikasi admin. Produkmu baru tampil ke pembeli setelah tokomu aktif.</div>' :
     st.status === "suspended" ? '<div class="note">Tokomu sedang ditangguhkan, jadi produkmu tidak tampil. Hubungi admin untuk informasi lebih lanjut.</div>' : "");
  return st;
}
