// Pengaman halaman admin. Hanya untuk tampilan; keamanan sebenarnya dijaga RLS dan fungsi database.
let ADMIN = null;
const ORDER_ST = { pending_payment: "Menunggu pembayaran", paid: "Sudah dibayar", processing: "Diproses", shipped: "Dikirim", delivered: "Diterima", completed: "Selesai", cancelled: "Dibatalkan", refunded: "Dikembalikan" };
const ANAV = [["dashboard", "Ringkasan"], ["users", "Pengguna"], ["transactions", "Transaksi"], ["promo", "Promo"], ["content", "Kategori & Ulasan"], ["settings", "Pengaturan"]];
async function adminBoot(active) {
  renderShell();
  const p = await getProfile();
  if (!p) { location.replace("/pages/login.html"); return null; }
  if (p.role !== "admin") { location.replace("/index.html"); return null; }
  ADMIN = p;
  $("anav").innerHTML = '<h1 class="sh">Admin</h1><nav class="tabs" aria-label="Menu admin">' +
    ANAV.map((n) => '<a href="/admin/' + n[0] + '.html" class="' + (n[0] === active ? "on" : "") + '">' + n[1] + '</a>').join("") +
    '<a href="/seller/dashboard.html">Toko</a></nav>';
  return p;
}
function barChart(days, key, fmt) {
  const mx = Math.max(1, ...days.map((x) => x[key]));
  return '<div class="bars" role="img" aria-label="Grafik 14 hari">' + days.map((x) => '<div class="bar" style="height:' + Math.round(x[key] / mx * 100) + '%" title="' + esc(x.d + ": " + fmt(x[key])) + '"></div>').join("") +
    '</div><div class="bl">' + days.map((x) => '<span>' + Number(x.d.slice(8)) + '</span>').join("") + '</div>';
}
const tglw = (d) => d ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-";
