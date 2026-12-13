// Pembantu tampilan bersama. Semua teks dari database di-escape sebelum masuk HTML.
const $ = (id) => document.getElementById(id);
const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
const likeEsc = (s) => s.replace(/[\\%_]/g, "\\$&");
let _tt;
function toast(t) { const e = $("toast"); if (!e) return; e.textContent = t; e.classList.add("on"); clearTimeout(_tt); _tt = setTimeout(() => e.classList.remove("on"), 2200); }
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
  const sold = p.sold_count > 0 ? ` · ${p.sold_count} terjual` : "";
  const rate = p.rating_count > 0 ? `<span class="st">★ ${Number(p.rating_avg).toFixed(1)}</span>${sold}` : (p.sold_count > 0 ? `${p.sold_count} terjual` : "Produk baru");
  const btn = p.stock <= 0 ? '<button class="add" disabled>Stok habis</button>'
    : (p.variants && p.variants.length) ? `<a class="add" href="${href}">Pilih varian</a>`
    : `<button class="add" data-id="${p.id}">Tambah ke keranjang</button>`;
  return `<article class="card"><a class="img" href="${href}" aria-label="${esc(p.name)}">${img ? `<img loading="lazy" src="${esc(img)}" alt="${esc(p.name)}">` : `<span class="ph">${esc(p.name.charAt(0))}</span>`}${off ? `<span class="tag">-${off}%</span>` : ""}</a>
<button class="wl" data-id="${p.id}" aria-label="Simpan ke wishlist" aria-pressed="false">♥</button>
<div class="bd"><div class="nm"><a href="${href}">${esc(p.name)}</a></div><div class="pr">${rp(eff)}</div>${off ? `<div class="old">${rp(old)}</div>` : ""}<div class="mt">${rate}</div><div class="mt vs">✔ ${esc(p.store ? p.store.name : "")}</div></div>${btn}</article>`;
}

function bindCardActions() {
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("button.add[data-id]");
    if (a) { a.disabled = true; const r = await addToCart(a.dataset.id); a.disabled = false; if (r.ok) toast("Ditambahkan ke keranjang"); else if (r.error) toast(r.error); return; }
    const w = e.target.closest(".wl");
    if (w) { const r = await toggleWishlist(w.dataset.id); if (r.needLogin) return; w.classList.toggle("on", r.on); w.setAttribute("aria-pressed", r.on); toast(r.on ? "Disimpan ke wishlist" : "Dihapus dari wishlist"); }
  });
}

const HEADER_HTML = "<header><div class=\"w\">\n <div class=\"bar\">\n  <a class=\"logo\" href=\"/index.html\">BNZEE<b> MARKET</b></a>\n  <div class=\"search\"><input id=\"q\" type=\"search\" placeholder=\"Cari produk, toko, atau kategori\" autocomplete=\"off\" aria-label=\"Cari produk\"><div id=\"sug\"></div></div>\n  <a class=\"ib\" id=\"bell\" href=\"/pages/notifications.html\" aria-label=\"Notifikasi\" hidden>🔔<span id=\"nb\"></span></a><a class=\"ib\" href=\"/pages/cart.html\">Keranjang <span id=\"n2\">0</span></a><button class=\"ib\" id=\"th\" aria-label=\"Ganti tema\">Tema</button>\n  <a class=\"ib\" id=\"acc\" href=\"/pages/login.html\">Masuk</a>\n </div>\n <nav class=\"cats\" id=\"cats\" aria-label=\"Kategori\"></nav>\n</div></header>";
const FOOTER_HTML = "<footer><div class=\"w\">\n <div class=\"row\">\n  <div><strong>BNZEE MARKET</strong><br>One Market, Unlimited Possibilities.<br><br><span id=\"ct\"></span></div>\n  <div><strong>Belanja</strong><a href=\"/pages/help.html\">Pusat bantuan</a><a href=\"/pages/help.html#cara-memesan\">Cara memesan</a><a href=\"/pages/orders.html\">Pelacakan pesanan</a></div>\n  \n  <div><strong>Perusahaan</strong><a href=\"/pages/about.html\">Tentang kami</a><a href=\"/pages/contact.html\">Hubungi kami</a><a href=\"/pages/privacy.html\">Kebijakan privasi</a><a href=\"/pages/terms.html\">Syarat dan ketentuan</a></div>\n </div>\n <strong>Metode pembayaran</strong><div class=\"chips\"><span>QRIS</span><span>Transfer bank</span><span>Virtual Account</span><span>E-Wallet</span></div>\n <div>© 2026 BNZEE MARKET. Seluruh hak dilindungi.</div>\n</div></footer>";
const NAV_HTML = "<nav class=\"bn\" aria-label=\"Navigasi utama\">\n <a class=\"on\" href=\"/index.html\"><i>⌂</i>Home</a><a href=\"/pages/catalog.html\"><i>▦</i>Kategori</a>\n <a href=\"/pages/cart.html\"><i>🛒</i>Keranjang<span id=\"n\">0</span></a><a href=\"/pages/orders.html\"><i>▤</i>Pesanan</a><a id=\"pf\" href=\"/pages/login.html\"><i>◉</i>Profil</a>\n</nav>";

async function renderShell() {
  $("app-header").innerHTML = HEADER_HTML;
  $("app-footer").innerHTML = FOOTER_HTML;
  $("app-nav").innerHTML = NAV_HTML;
  $("th").addEventListener("click", () => setTheme(getComputedStyle(document.documentElement).colorScheme === "dark" ? "light" : "dark"));
  const path = location.pathname;
  document.querySelectorAll("nav.bn a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === path || (path === "/" && a.getAttribute("href") === "/index.html")));

  const qEl = $("q"), sug = $("sug");
  const urlQ = new URLSearchParams(location.search).get("q");
  if (urlQ) qEl.value = urlQ;
  let st;
  qEl.addEventListener("input", () => {
    clearTimeout(st);
    const v = qEl.value.trim();
    if (v.length < 2) { sug.style.display = "none"; return; }
    st = setTimeout(async () => {
      const { data } = await db.from("products").select("id,name").eq("status", "active").ilike("name", `%${likeEsc(v)}%`).limit(5);
      sug.innerHTML = (data || []).map((p) => `<a href="/pages/product.html?id=${p.id}">${esc(p.name)}</a>`).join("") +
        `<a href="/pages/catalog.html?q=${encodeURIComponent(v)}"><b>Lihat semua hasil "${esc(v)}"</b></a>`;
      sug.style.display = "block";
    }, 250);
  });
  qEl.addEventListener("keydown", (e) => { if (e.key === "Enter" && qEl.value.trim()) location.href = "/pages/catalog.html?q=" + encodeURIComponent(qEl.value.trim()); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search")) sug.style.display = "none"; });

  db.from("categories").select("name,slug").order("name").then(({ data }) => {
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
  if (await getUserId()) {
    $("acc").textContent = "Akun"; $("acc").href = "/pages/profile.html"; $("pf").href = "/pages/profile.html";
    refreshCartCount(); initBell();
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
