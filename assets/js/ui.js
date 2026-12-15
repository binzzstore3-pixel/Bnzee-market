// Pembantu tampilan bersama. Semua teks dari database di-escape sebelum masuk HTML.
const $ = (id) => document.getElementById(id);
const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
const likeEsc = (s) => s.replace(/[\\%_]/g, "\\$&");
let _tt, _cats = [];
function toast(t, kind) { const e = $("toast"); if (!e) return; e.textContent = t; e.className = (kind ? kind + " " : "") + "on"; clearTimeout(_tt); _tt = setTimeout(() => e.classList.remove("on"), 2600); }
function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("bm_theme", t); } catch (e) {} syncThemeColor(); }
try { const t = localStorage.getItem("bm_theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}

const skeletonCards = (n = 5) => Array.from({ length: n }, () => '<div class="card"><div class="img sk"></div><div class="bd"><div class="sk l"></div><div class="sk l s"></div></div></div>').join("");
const emptyState = (title, hint, href, label) => `<div class="empty"><b>${esc(title)}</b><p>${esc(hint)}</p>${href ? `<a class="btn" href="${href}">${esc(label)}</a>` : ""}</div>`;
const errorState = (id) => `<div class="empty"><b>Data belum bisa dimuat</b><p>Periksa koneksi internetmu, lalu coba lagi.</p><button class="btn" id="${id}">Coba lagi</button></div>`;

function productCard(p) {
  const imgs = (p.images || []).slice().sort((a, b) => a.position - b.position);
  const img = safeUrl(imgs[0] && imgs[0].url);
  const eff = p.sale_price != null ? p.sale_price : p.price;
  const old = p.sale_price != null ? p.price : p.compare_price;
  const off = old && old > eff ? Math.round((1 - eff / old) * 100) : 0;
  const href = "/pages/product.html?id=" + p.id;
  const sold = p.sold_count > 0 ? ` · ${p.sold_count} terjual` : "";
  const rate = p.rating_count > 0 ? `<span class="st">★ ${Number(p.rating_avg).toFixed(1)}</span>${sold}` : (p.sold_count > 0 ? `${p.sold_count} terjual` : "Produk baru");
  const btn = p.stock <= 0 ? '<button class="add" disabled>Stok habis</button>'
    : (p.variants && p.variants.length) ? `<a class="add" href="${href}">Pilih varian</a>`
    : `<button class="add buy" data-id="${p.id}" data-buy="1">Beli sekarang</button>`;
  return `<article class="card" data-href="${href}"><a class="img" href="${href}" aria-label="${esc(p.name)}">${img ? `<img loading="lazy" src="${esc(img)}" alt="${esc(p.name)}">` : `<span class="ph">${esc(p.name.charAt(0))}</span>`}${off ? `<span class="tag">-${off}%</span>` : ""}</a>
<button class="wl" data-id="${p.id}" aria-label="Simpan ke wishlist" aria-pressed="false">♥</button>
<div class="bd"><div class="nm"><a href="${href}">${esc(p.name)}</a></div><div class="pr">${rp(eff)}</div>${off ? `<div class="old">${rp(old)}</div>` : ""}<div class="mt">${rate}</div><div class="mt vs">✔ ${esc(p.store ? p.store.name : "")}</div></div>${btn}</article>`;
}

function bindCardActions() {
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("button.add[data-id]");
    if (a) {
      a.disabled = true; const r = await addToCart(a.dataset.id); a.disabled = false;
      if (r.ok) { if (a.dataset.buy) location.href = "/pages/checkout.html"; else toast("Ditambahkan ke keranjang"); }
      else if (r.error) toast(r.error);
      return;
    }
    const w = e.target.closest(".wl");
    if (w) { const r = await toggleWishlist(w.dataset.id); if (r.needLogin) return; w.classList.toggle("on", r.on); w.setAttribute("aria-pressed", r.on); toast(r.on ? "Disimpan ke wishlist" : "Dihapus dari wishlist"); return; }
    // Ketuk bagian mana pun di kartu (selain tombol dan tautan) membuka detail produk
    const c = e.target.closest("article.card[data-href]");
    if (c && !e.target.closest("a,button,input,select,textarea")) location.href = c.dataset.href;
  });
}

const IC = {
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>',
  dash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z"/><path d="M9 12h6M12 9v6"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"/></svg>'
};
const HEADER_HTML = `<header><div class="w">
 <div class="bar">
  <a class="logo" href="/index.html">BNZEE<b> MARKET</b></a>
  <div class="search"><input id="q" type="search" placeholder="Cari produk, toko, atau kategori" autocomplete="off" aria-label="Cari produk, toko, atau kategori"><div id="sug"></div></div>
  <div class="hact">
   <a class="ib ic" id="bell" href="/pages/notifications.html" aria-label="Notifikasi" title="Notifikasi" hidden>${IC.bell}<span id="nb"></span></a>
   <a class="ib ic" href="/pages/cart.html" aria-label="Keranjang" title="Keranjang">${IC.cart}<span id="n2">0</span></a>
   <button class="ib ic" id="th" type="button" aria-label="Ganti tema" title="Ganti tema">${IC.theme}</button>
   <a class="ib" id="acc" href="/pages/login.html" aria-label="Akun" title="Akun">${IC.user}<span id="acct">Masuk</span></a>
  </div>
 </div>
 <nav class="cats" id="cats" aria-label="Kategori"></nav>
</div></header>`;
const FOOTER_HTML = "<footer><div class=\"w\">\n <div class=\"row\">\n  <div><strong>BNZEE MARKET</strong><br>One Market, Unlimited Possibilities.<br><br><span id=\"ct\"></span></div>\n  <div><strong>Belanja</strong><a href=\"/pages/help.html\">Pusat bantuan</a><a href=\"/pages/help.html#cara-memesan\">Cara memesan</a><a href=\"/pages/orders.html\">Pelacakan pesanan</a></div>\n  \n  <div><strong>Perusahaan</strong><a href=\"/pages/about.html\">Tentang kami</a><a href=\"/pages/contact.html\">Hubungi kami</a><a href=\"/pages/privacy.html\">Kebijakan privasi</a><a href=\"/pages/terms.html\">Syarat dan ketentuan</a></div>\n </div>\n <strong>Metode pembayaran</strong><div class=\"chips\"><span>QRIS</span><span>Transfer bank</span><span>Virtual Account</span><span>E-Wallet</span></div>\n <div>© 2026 BNZEE MARKET. Seluruh hak dilindungi.</div>\n</div></footer>";
const NAV_HTML = `<nav class="bn" aria-label="Navigasi utama"><a href="/index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/></svg><span>Home</span></a><a href="/pages/catalog.html"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg><span>Kategori</span></a><a href="/pages/cart.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span>Keranjang</span><span id="n" class="bdg" hidden>0</span></a><a href="/pages/orders.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg><span>Pesanan</span></a><a id="pf" href="/pages/login.html"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"/></svg><span>Profil</span></a></nav>`;

async function renderShell() {
  $("app-header").innerHTML = HEADER_HTML;
  // Footer hanya tampil di halaman yang menandai <div id="app-footer" data-show> (saat ini: profil).
  const ft = $("app-footer"); if (ft) ft.innerHTML = ft.hasAttribute("data-show") ? FOOTER_HTML : "";
  $("app-nav").innerHTML = NAV_HTML;
  ["n", "n2"].forEach((id) => {
    const nb = $(id);
    if (nb) { const sync = () => { nb.hidden = !nb.textContent.trim() || nb.textContent.trim() === "0"; }; new MutationObserver(sync).observe(nb, { childList: true, characterData: true, subtree: true }); sync(); }
  });
  $("th").addEventListener("click", () => setTheme(getComputedStyle(document.documentElement).colorScheme === "dark" ? "light" : "dark"));
  const path = location.pathname;
  document.querySelectorAll("nav.bn a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === path || (path === "/" && a.getAttribute("href") === "/index.html")));

  const qEl = $("q"), sug = $("sug");
  const urlQ = new URLSearchParams(location.search).get("q");
  if (urlQ) qEl.value = urlQ;
  let st;
  const showSug = (h) => { sug.innerHTML = h; sug.style.display = h ? "block" : "none"; };
  const lab = (t) => `<small class="sl">${t}</small>`;
  const catLink = (c) => `<a href="/pages/catalog.html?cat=${esc(c.slug)}">${esc(c.name)}</a>`;
  const recs = () => { if (_cats.length) showSug(lab("Kategori populer") + _cats.slice(0, 6).map(catLink).join("")); };
  qEl.addEventListener("focus", () => { if (qEl.value.trim().length < 2) recs(); });
  qEl.addEventListener("input", () => {
    clearTimeout(st);
    const v = qEl.value.trim();
    if (v.length < 2) { recs(); if (!v) showSug(""); return; }
    st = setTimeout(async () => {
      try {
        const like = `%${likeEsc(v)}%`;
        const [pr, sr] = await Promise.all([
          db.from("products").select("id,name").eq("status", "active").ilike("name", like).limit(5),
          db.from("stores").select("name,slug").eq("status", "active").ilike("name", like).limit(3)
        ]);
        if (qEl.value.trim() !== v) return;
        const cm = _cats.filter((c) => c.name.toLowerCase().includes(v.toLowerCase())).slice(0, 3);
        const P = pr.data || [], S = sr.data || [];
        showSug(
          (P.length ? lab("Produk") + P.map((p) => `<a href="/pages/product.html?id=${p.id}">${esc(p.name)}</a>`).join("") : "") +
          (S.length ? lab("Toko") + S.map((x) => `<a href="/pages/catalog.html?store=${esc(x.slug)}">${esc(x.name)}</a>`).join("") : "") +
          (cm.length ? lab("Kategori") + cm.map(catLink).join("") : "") +
          `<a href="/pages/catalog.html?q=${encodeURIComponent(v)}"><b>Lihat semua hasil "${esc(v)}"</b></a>`);
      } catch (e) {}
    }, 250);
  });
  qEl.addEventListener("keydown", (e) => { if (e.key === "Enter" && qEl.value.trim()) location.href = "/pages/catalog.html?q=" + encodeURIComponent(qEl.value.trim()); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search")) sug.style.display = "none"; });

  db.from("categories").select("name,slug").order("name").then(({ data }) => {
    _cats = data || [];
    $("cats").innerHTML = (data || []).map((c) => `<a href="/pages/catalog.html?cat=${esc(c.slug)}">${esc(c.name)}</a>`).join("");
  });

  db.from("settings").select("key,value").in("key", ["contact_email", "contact_whatsapp", "contact_address"]).then(({ data }) => {
    const m = Object.fromEntries((data || []).map((r) => [r.key, r.value])), out = [], el = $("ct");
    if (!el) return;
    if (m.contact_email) out.push("Email: " + esc(m.contact_email));
    if (m.contact_whatsapp) { const d = m.contact_whatsapp.replace(/\D/g, "").replace(/^0/, "62"); out.push('WhatsApp: <a href="https://wa.me/' + d + '">' + esc(m.contact_whatsapp) + "</a>"); }
    if (m.contact_address) out.push("Alamat: " + esc(m.contact_address));
    el.innerHTML = out.length ? "<br><br>" + out.join("<br>") : "";
  });
  const uid = await getUserId();
  if (uid) {
    $("acct").textContent = "Akun"; $("acc").href = "/pages/profile.html"; $("pf").href = "/pages/profile.html"; $("pf").classList.toggle("on", location.pathname === "/pages/profile.html");
    refreshCartCount(); initBell(); initRoleMenu(uid);
  }
}

// ===== PWA dan notifikasi =====
(function () {
  if (!document.querySelector('link[rel="manifest"]')) {
    const l = document.createElement("link"); l.rel = "manifest"; l.href = "/manifest.json"; document.head.appendChild(l);
  }
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__installEvt = e; const b = document.getElementById("install"); if (b) b.hidden = false; });
})();
function setBell(n) {
  const b = $("bell"), c = $("nb"); if (!b) return;
  b.hidden = false; c.textContent = n > 0 ? " " + (n > 99 ? "99+" : n) : "";
}
async function initBell() {
  const uid = await getUserId(); if (!uid || !$("bell")) return;
  let n = 0;
  const r = await db.from("notifications").select("id", { count: "exact", head: true }).eq("read", false);
  n = r.count || 0; setBell(n);
  try {
    db.channel("notif-" + uid).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: "user_id=eq." + uid },
      (p) => { n++; setBell(n); if (p.new && p.new.title) toast(p.new.title); }).subscribe();
  } catch (e) {}
}

// Cadangan: muat tema hijau di halaman mana pun yang memakai ui.js.
(function () {
  if (!document.querySelector('link[href*="theme-green.css"]')) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/css/theme-green.css"; document.head.appendChild(l);
  }
})();

// Menu Admin / Toko: tampil di header hanya untuk akun berperan admin atau seller.
// Tujuan sama dengan HOME_BY_ROLE di auth.js. Keamanan sebenarnya tetap dijaga RLS database.
async function initRoleMenu(uid) {
  try {
    const { data } = await db.from("profiles").select("role").eq("id", uid).single();
    const role = data && data.role;
    if (role !== "admin" && role !== "seller") return;
    const a = document.createElement("a"), acc = $("acc"); if (!acc || $("adm")) return;
    const label = role === "admin" ? "Admin" : "Toko";
    a.className = "ib"; a.id = "adm"; a.href = role === "admin" ? "/admin/dashboard.html" : "/seller/dashboard.html";
    a.title = "Dasbor " + label; a.setAttribute("aria-label", "Dasbor " + label);
    a.innerHTML = IC.dash + "<span>" + label + "</span>";
    acc.parentNode.insertBefore(a, acc);
  } catch (e) {}
}

// ===== Mode aplikasi: zoom dimatikan hanya saat dibuka sebagai aplikasi (PWA terpasang / WebView / TWA). Di browser biasa zoom tetap bisa. =====
(function () {
  let app = false;
  try {
    app = matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: minimal-ui)").matches ||
      navigator.standalone === true || /\bwv\b/.test(navigator.userAgent) || (document.referrer || "").indexOf("android-app://") === 0;
  } catch (e) {}
  if (!app) return;
  document.documentElement.classList.add("is-app");
  const m = document.querySelector('meta[name="viewport"]');
  if (m) m.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
})();

// ===== Warna status bar mengikuti tema aktif (menggantikan theme-color biru lama di semua halaman) =====
function syncThemeColor() {
  try {
    const c = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (!c) return;
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement("meta"); m.name = "theme-color"; document.head.appendChild(m); }
    m.setAttribute("content", c);
  } catch (e) {}
}
window.addEventListener("load", syncThemeColor);
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncThemeColor); } catch (e) {}

// ===== Pratinjau foto produk layar penuh (ketuk foto di halaman detail) =====
(function () {
  let box, img, cnt, list = [], idx = 0, last = null, sx = 0;
  const APP = () => document.documentElement.classList.contains("is-app");
  function build() {
    box = document.createElement("div"); box.id = "lb"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Foto produk");
    box.innerHTML = '<button type="button" class="lb-x" aria-label="Tutup">✕</button><button type="button" class="lb-n lb-p" aria-label="Foto sebelumnya">‹</button><div class="lb-s"><img alt=""></div><button type="button" class="lb-n lb-nx" aria-label="Foto berikutnya">›</button><div class="lb-c" aria-live="polite"></div>';
    document.body.appendChild(box);
    img = box.querySelector("img"); cnt = box.querySelector(".lb-c");
    box.querySelector(".lb-x").onclick = close;
    box.querySelector(".lb-p").onclick = () => show(idx - 1);
    box.querySelector(".lb-nx").onclick = () => show(idx + 1);
    box.querySelector(".lb-s").addEventListener("click", (e) => { if (e.target !== img) close(); });
    img.addEventListener("click", (e) => {
      if (APP()) return; // di aplikasi tidak ada zoom
      const r = img.getBoundingClientRect();
      img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%";
      box.classList.toggle("zoom");
    });
    img.addEventListener("mousemove", (e) => {
      if (!box.classList.contains("zoom")) return;
      const r = img.getBoundingClientRect();
      img.style.transformOrigin = Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)) + "% " + Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)) + "%";
    });
    box.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 60 && list.length > 1 && !box.classList.contains("zoom")) show(idx + (dx < 0 ? 1 : -1));
    }, { passive: true });
    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") show(idx - 1);
      else if (e.key === "ArrowRight") show(idx + 1);
    });
  }
  function show(i) {
    idx = (i + list.length) % list.length;
    box.classList.remove("zoom"); img.style.transformOrigin = "";
    img.src = list[idx]; cnt.textContent = (idx + 1) + " / " + list.length;
  }
  function open(el) {
    if (!box) build();
    const t = Array.from(document.querySelectorAll(".thumbs img")).map((x) => safeUrl(x.currentSrc || x.src)).filter(Boolean);
    list = t.length ? Array.from(new Set(t)) : [safeUrl(el.currentSrc || el.src)].filter(Boolean);
    if (!list.length) return;
    const k = list.indexOf(safeUrl(el.currentSrc || el.src));
    box.toggleAttribute("data-single", list.length < 2);
    box.classList.toggle("app", APP());
    last = document.activeElement; box.hidden = false; document.documentElement.classList.add("lb-open");
    show(k > -1 ? k : 0); box.querySelector(".lb-x").focus();
  }
  function close() { box.hidden = true; document.documentElement.classList.remove("lb-open"); if (last && last.focus) last.focus(); }
  document.addEventListener("click", (e) => {
    const im = e.target.closest && e.target.closest(".gal img");
    if (im) { e.preventDefault(); open(im); }
  });
})();

// ===== Tanpa pilih/salin teks di halaman pembeli (mencegah bilah Salin/Terjemahkan dan panel Google). Halaman penjual dan admin tetap bisa disalin (resi, alamat). =====
(function () {
  if (/^\/(seller|admin)\//.test(location.pathname)) { document.documentElement.classList.add("allow-select"); return; }
  document.addEventListener("contextmenu", (e) => {
    const t = e.target;
    if (t && t.closest && t.closest("img") && !t.closest("input,textarea")) e.preventDefault(); // menu tekan-lama pada gambar (simpan/cari gambar)
  });
})();
document.addEventListener('contextmenu', function (e) {
  if (!e.target.closest('input, textarea')) e.preventDefault();
});
