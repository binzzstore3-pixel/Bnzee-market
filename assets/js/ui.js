// Pembantu tampilan bersama. Semua teks dari database di-escape sebelum masuk HTML.
const $ = (id) => document.getElementById(id);
const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
const likeEsc = (s) => s.replace(/[\\%_]/g, "\\$&");
let _tt;
function toast(t, kind) { const e = $("toast"); if (!e) return; e.textContent = t; e.className = (kind ? kind + " " : "") + "on"; clearTimeout(_tt); _tt = setTimeout(() => e.classList.remove("on"), 2600); }
function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("bm_theme", t); } catch (e) {} }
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
  const soldTxt = p.sold_count > 0 ? p.sold_count + " terjual" : "";
  const rate = p.rating_count > 0 ? '<span class="st">★ ' + Number(p.rating_avg).toFixed(1) + "</span> (" + p.rating_count + ")" + (soldTxt ? " · " + soldTxt : "") : (soldTxt || "Produk baru");
  const cartSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>';
  const btn = p.stock <= 0 ? '<button class="add" disabled>Stok habis</button>'
    : (p.variants && p.variants.length) ? `<a class="add" href="${href}">${cartSvg}Pilih varian</a>`
    : `<button class="add" data-id="${p.id}">${cartSvg}Tambah ke Keranjang</button>`;
  return `<article class="card"><div class="im"><a class="img" href="${href}" aria-label="${esc(p.name)}">${img ? `<img loading="lazy" decoding="async" width="400" height="400" src="${esc(img)}" alt="${esc(p.name)}">` : `<span class="ph">${esc(p.name.charAt(0))}</span>`}${off ? `<span class="tag">-${off}%</span>` : ""}</a>
<button class="wl" data-id="${p.id}" aria-label="Simpan ke wishlist" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button></div>
<div class="bd"><div class="nm"><a href="${href}">${esc(p.name)}</a></div><div class="prc"><span class="pr${off ? " d" : ""}">${rp(eff)}</span>${off ? `<span class="old">${rp(old)}</span>` : ""}</div><div class="meta">${rate}</div><div class="st2">✔ ${esc(p.store ? p.store.name : "")}</div></div>
<div class="cta2">${btn}<a class="dt" href="${href}">Detail Produk</a></div></article>`;
}

function bindCardActions() {
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("button.add[data-id]");
    if (a) { a.disabled = true; const r = await addToCart(a.dataset.id); a.disabled = false; if (r.ok) toast("Ditambahkan ke keranjang"); else if (r.error) toast(r.error); return; }
    const w = e.target.closest(".wl");
    if (w) { const r = await toggleWishlist(w.dataset.id); if (r.needLogin) return; w.classList.toggle("on", r.on); w.setAttribute("aria-pressed", r.on); toast(r.on ? "Disimpan ke wishlist" : "Dihapus dari wishlist"); }
  });
}

const HEADER_HTML = `<header class="hdr"><div class="w"><div class="bar"><a class="logo" href="/index.html" aria-label="BNZEE MARKET, ke beranda">BNZEE<b> MARKET</b></a><div class="search"><svg class="si" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" type="search" placeholder="Cari produk, toko, atau kategori" autocomplete="off" aria-label="Cari produk, toko, atau kategori" enterkeyhint="search"><div id="sug" role="listbox"></div></div><div class="hacts"><a class="ibtn" id="bell" href="/pages/notifications.html" aria-label="Notifikasi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><span class="bdg" id="nb" hidden></span></a><a class="ibtn" id="cartb" href="/pages/cart.html" aria-label="Keranjang"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span class="bdg" id="n2" hidden>0</span></a><button class="ibtn" id="th" type="button" aria-label="Ganti tema"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="ic-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g><path class="ic-moon" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></button><a class="ibtn acc" id="acc" href="/pages/login.html" aria-label="Akun"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"/></svg><span class="lbl">Masuk</span></a></div></div><nav class="cats" id="cats" aria-label="Kategori dan pencarian cepat"></nav></div></header>`;
const FOOTER_HTML = "<footer><div class=\"w\">\n <div class=\"row\">\n  <div><strong>BNZEE MARKET</strong><br>One Market, Unlimited Possibilities.<br><br><span id=\"ct\"></span></div>\n  <div><strong>Belanja</strong><a href=\"/pages/help.html\">Pusat bantuan</a><a href=\"/pages/help.html#cara-memesan\">Cara memesan</a><a href=\"/pages/orders.html\">Pelacakan pesanan</a></div>\n  \n  <div><strong>Perusahaan</strong><a href=\"/pages/about.html\">Tentang kami</a><a href=\"/pages/contact.html\">Hubungi kami</a><a href=\"/pages/privacy.html\">Kebijakan privasi</a><a href=\"/pages/terms.html\">Syarat dan ketentuan</a></div>\n </div>\n <strong>Metode pembayaran</strong><div class=\"chips\"><span>QRIS</span><span>Transfer bank</span><span>Virtual Account</span><span>E-Wallet</span></div>\n <div>© 2026 BNZEE MARKET. Seluruh hak dilindungi.</div>\n</div></footer>";
const NAV_HTML = `<nav class="bn" aria-label="Navigasi utama"><a href="/index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/></svg><span>Home</span></a><a href="/pages/catalog.html"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg><span>Kategori</span></a><a href="/pages/cart.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span>Keranjang</span><span id="n" class="bdg" hidden>0</span></a><a href="/pages/orders.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg><span>Pesanan</span></a><a id="pf" href="/pages/login.html"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"/></svg><span>Profil</span></a></nav>`;

let _cats = [], _stores = null;
async function loadStores() {
  if (_stores) return _stores;
  try { const r = await db.from("stores").select("name,slug").eq("status", "active").limit(10); _stores = r.data || []; } catch (e) { _stores = []; }
  return _stores;
}
async function renderShell() {
  $("app-header").innerHTML = HEADER_HTML;
  $("app-footer").innerHTML = FOOTER_HTML;
  $("app-nav").innerHTML = NAV_HTML;
  ["n", "n2"].forEach((id) => {
    const nb = $(id);
    if (nb) { const sync = () => { nb.hidden = !nb.textContent.trim() || nb.textContent.trim() === "0"; }; new MutationObserver(sync).observe(nb, { childList: true, characterData: true, subtree: true }); sync(); }
  });
  $("th").addEventListener("click", () => setTheme(getComputedStyle(document.documentElement).colorScheme === "dark" ? "light" : "dark"));
  const path = location.pathname;
  document.querySelectorAll("nav.bn a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === path || (path === "/" && a.getAttribute("href") === "/index.html")));

  // Pencarian: produk, kategori, dan toko
  const qEl = $("q"), sug = $("sug");
  const urlQ = new URLSearchParams(location.search).get("q");
  if (urlQ) qEl.value = urlQ;
  let st;
  qEl.addEventListener("input", () => {
    clearTimeout(st);
    const v = qEl.value.trim();
    if (v.length < 2) { sug.style.display = "none"; return; }
    st = setTimeout(async () => {
      const lv = v.toLowerCase();
      const [pr, shops] = await Promise.all([db.from("products").select("id,name").eq("status", "active").ilike("name", `%${likeEsc(v)}%`).limit(4), loadStores()]);
      if (qEl.value.trim() !== v) return;
      const cats = _cats.filter((c) => c.name.toLowerCase().includes(lv)).slice(0, 3), sh = shops.filter((x) => x.name.toLowerCase().includes(lv)).slice(0, 2);
      let h = "";
      if ((pr.data || []).length) h += '<div class="sl">Produk</div>' + pr.data.map((p) => `<a href="/pages/product.html?id=${p.id}">${esc(p.name)}</a>`).join("");
      if (cats.length) h += '<div class="sl">Kategori</div>' + cats.map((c) => `<a href="/pages/catalog.html?cat=${encodeURIComponent(c.slug)}">${esc(c.name)}</a>`).join("");
      if (sh.length) h += '<div class="sl">Toko</div>' + sh.map((x) => `<a href="/pages/catalog.html?store=${encodeURIComponent(x.slug)}">${esc(x.name)}</a>`).join("");
      sug.innerHTML = h + `<a href="/pages/catalog.html?q=${encodeURIComponent(v)}"><b>Lihat semua hasil "${esc(v)}"</b></a>`;
      sug.style.display = "block";
    }, 250);
  });
  qEl.addEventListener("keydown", async (e) => {
    if (e.key !== "Enter") return;
    const v = qEl.value.trim(); if (!v) return;
    const lv = v.toLowerCase(), shops = await loadStores();
    const c = _cats.find((x) => x.name.toLowerCase() === lv), s = shops.find((x) => x.name.toLowerCase() === lv);
    location.href = c ? "/pages/catalog.html?cat=" + encodeURIComponent(c.slug) : s ? "/pages/catalog.html?store=" + encodeURIComponent(s.slug) : "/pages/catalog.html?q=" + encodeURIComponent(v);
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search")) sug.style.display = "none"; });

  // Pencarian cepat: Terlaris, Terbaru, dan kategori
  const sp = new URLSearchParams(location.search), onCat = path === "/pages/catalog.html";
  const chip = (href, label, on) => `<a href="${href}"${on ? ' class="on"' : ""}>${label}</a>`;
  const quick = () => chip("/pages/catalog.html?sort=terlaris", "Terlaris", onCat && sp.get("sort") === "terlaris" && !sp.get("cat")) + chip("/pages/catalog.html?sort=terbaru", "Terbaru", onCat && sp.get("sort") === "terbaru" && !sp.get("cat"));
  $("cats").innerHTML = quick();
  db.from("categories").select("name,slug").order("name").then(({ data }) => {
    _cats = data || [];
    $("cats").innerHTML = quick() + _cats.map((c) => chip("/pages/catalog.html?cat=" + encodeURIComponent(c.slug), esc(c.name), onCat && sp.get("cat") === c.slug)).join("");
  });

  db.from("settings").select("key,value").in("key", ["contact_email", "contact_whatsapp", "contact_address"]).then(({ data }) => {
    const m = Object.fromEntries((data || []).map((r) => [r.key, r.value])), out = [], el = $("ct");
    if (!el) return;
    if (m.contact_email) out.push("Email: " + esc(m.contact_email));
    if (m.contact_whatsapp) { const d = m.contact_whatsapp.replace(/\D/g, "").replace(/^0/, "62"); out.push('WhatsApp: <a href="https://wa.me/' + d + '">' + esc(m.contact_whatsapp) + "</a>"); }
    if (m.contact_address) out.push("Alamat: " + esc(m.contact_address));
    el.innerHTML = out.length ? "<br><br>" + out.join("<br>") : "";
  });
  if (await getUserId()) {
    const a = $("acc"); a.href = "/pages/profile.html"; const l = a.querySelector(".lbl"); if (l) l.textContent = "Akun";
    $("pf").href = "/pages/profile.html"; $("pf").classList.toggle("on", location.pathname === "/pages/profile.html");
    refreshCartCount(); initBell();
  }
}

// ===== PWA dan notifikasi =====
(function () {
  if (!document.querySelector('link[rel="manifest"]')) {
    const l = document.createElement("link"); l.rel = "manifest"; l.href = "/manifest.json"; document.head.appendChild(l);
  }
  [["icon", "/assets/img/icon-192.png", "image/png"], ["apple-touch-icon", "/assets/img/apple-touch-icon.png", ""]].forEach((x) => {
    if (!document.querySelector('link[rel="' + x[0] + '"]')) { const l = document.createElement("link"); l.rel = x[0]; l.href = x[1]; if (x[2]) l.type = x[2]; document.head.appendChild(l); }
  });
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__installEvt = e; const b = document.getElementById("install"); if (b) b.hidden = false; });
})();
function setBell(n) {
  const c = $("nb"); if (!c) return;
  c.textContent = n > 0 ? (n > 99 ? "99+" : String(n)) : ""; c.hidden = n <= 0;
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
}q
