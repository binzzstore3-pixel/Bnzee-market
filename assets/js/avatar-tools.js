/* avatar-tools.js
 * 1) Foto profil bisa dipencet -> tampil layar penuh.
 * 2) Saat memilih foto, muncul layar crop bulat (geser + zoom), hasil 512x512 WebP,
 *    lalu diserahkan ke fungsi upload bawaan halaman profil.
 * Tanpa library. Dipasang di halaman profil saja.
 */
(function () {
  if (window.__avatarTools) return;
  window.__avatarTools = true;

  var css =
    '.ax-ov{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:env(safe-area-inset-top,0px) 16px env(safe-area-inset-bottom,0px);color:#fff;font-family:inherit;-webkit-user-select:none;user-select:none}' +
    '.ax-x{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:14px;width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:26px;line-height:1;cursor:pointer}' +
    '.ax-view img{max-width:100%;max-height:82vh;border-radius:16px;object-fit:contain;-webkit-touch-callout:none}' +
    '.ax-stage{position:relative;overflow:hidden;border-radius:16px;background:#111;touch-action:none;cursor:grab}' +
    '.ax-stage img{position:absolute;left:50%;top:50%;max-width:none;transform-origin:center;will-change:transform;pointer-events:none;-webkit-user-drag:none}' +
    '.ax-mask{position:absolute;inset:0;box-sizing:border-box;pointer-events:none;border-radius:50%;border:2px solid rgba(255,255,255,.85);box-shadow:0 0 0 999px rgba(0,0,0,.62)}' +
    '.ax-ctl{width:min(100%,360px);display:flex;align-items:center;gap:12px;margin-top:18px}' +
    '.ax-ctl input[type=range]{flex:1;accent-color:#22A568}' +
    '.ax-hint{font-size:13px;opacity:.75;margin-top:10px;text-align:center}' +
    '.ax-btns{display:flex;gap:10px;margin-top:18px;width:min(100%,360px)}' +
    '.ax-btns button{flex:1;min-height:48px;border-radius:14px;border:0;font:inherit;font-weight:700;cursor:pointer}' +
    '.ax-no{background:rgba(255,255,255,.14);color:#fff}' +
    '.ax-ok{background:var(--ac,#22A568);color:#fff}.ax-ok:disabled{opacity:.6}' +
    '#pic img,.ava img,.pic img{cursor:zoom-in}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function lock(on) { document.documentElement.style.overflow = on ? 'hidden' : ''; }
  function say(t) { if (typeof window.toast === 'function') window.toast(t); }

  /* ---------- Lihat foto layar penuh ---------- */
  function openViewer(src) {
    var ov = el('div', 'ax-ov ax-view');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Foto profil');
    var img = new Image();
    img.src = src;
    img.alt = 'Foto profil';
    img.draggable = false;
    var x = el('button', 'ax-x', '&times;');
    x.type = 'button';
    x.setAttribute('aria-label', 'Tutup');
    ov.appendChild(img);
    ov.appendChild(x);
    function close() {
      ov.remove();
      lock(false);
      document.removeEventListener('keydown', key);
    }
    function key(e) { if (e.key === 'Escape') close(); }
    ov.addEventListener('click', close);
    document.addEventListener('keydown', key);
    document.body.appendChild(ov);
    lock(true);
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('.ax-ov')) return;
    if (e.target.closest('button,label,input,a')) return;
    var a = e.target.closest('#pic,.ava,.pic');
    if (!a) return;
    var im = a.querySelector('img');
    if (!im || !im.src) return;
    e.preventDefault();
    openViewer(im.src);
  });

  /* ---------- Crop sebelum upload ---------- */
  function openCropper(file, input) {
    var url = URL.createObjectURL(file);
    var ov = el('div', 'ax-ov');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Atur foto profil');
    var S = Math.round(Math.min(window.innerWidth - 32, 360, window.innerHeight * 0.5));
    var stage = el('div', 'ax-stage');
    stage.style.width = stage.style.height = S + 'px';
    var img = new Image();
    img.alt = '';
    img.draggable = false;
    stage.appendChild(img);
    stage.appendChild(el('div', 'ax-mask'));
    var ctl = el('div', 'ax-ctl', '<span aria-hidden="true">&minus;</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span aria-hidden="true">+</span>');
    var range = ctl.querySelector('input');
    var hint = el('div', 'ax-hint', 'Geser untuk mengatur posisi. Cubit atau geser slider untuk zoom.');
    var btns = el('div', 'ax-btns', '<button type="button" class="ax-no">Batal</button><button type="button" class="ax-ok">Pakai foto</button>');
    var noBtn = btns.querySelector('.ax-no');
    var okBtn = btns.querySelector('.ax-ok');
    ov.appendChild(stage);
    ov.appendChild(ctl);
    ov.appendChild(hint);
    ov.appendChild(btns);

    var nw = 0, nh = 0, base = 1, z = 1, tx = 0, ty = 0;

    function clampPos() {
      var dw = nw * base * z, dh = nh * base * z;
      var mx = Math.max(0, (dw - S) / 2), my = Math.max(0, (dh - S) / 2);
      tx = Math.min(mx, Math.max(-mx, tx));
      ty = Math.min(my, Math.max(-my, ty));
    }
    function paint() {
      clampPos();
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) translate(-50%,-50%) scale(' + (base * z) + ')';
      range.value = z;
    }
    function close() {
      URL.revokeObjectURL(url);
      ov.remove();
      lock(false);
      document.removeEventListener('keydown', key);
    }
    function cancel() { close(); input.value = ''; }
    function key(e) { if (e.key === 'Escape') cancel(); }

    img.onload = function () {
      nw = img.naturalWidth;
      nh = img.naturalHeight;
      img.style.width = nw + 'px';
      img.style.height = nh + 'px';
      base = S / Math.min(nw, nh);
      paint();
    };
    img.onerror = function () {
      cancel();
      say('Foto tidak bisa dibaca. Coba foto lain.');
    };
    img.src = url;

    /* geser + cubit */
    var ptrs = {}, prev = null;
    function pts() { return Object.keys(ptrs).map(function (k) { return ptrs[k]; }); }
    function state() {
      var p = pts();
      if (p.length === 1) return { x: p[0].x, y: p[0].y, d: 0 };
      if (p.length >= 2) return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) };
      return null;
    }
    stage.addEventListener('pointerdown', function (e) {
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      prev = state();
    });
    stage.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var cur = state();
      if (prev && cur) {
        tx += cur.x - prev.x;
        ty += cur.y - prev.y;
        if (prev.d > 0 && cur.d > 0) z = Math.min(4, Math.max(1, z * cur.d / prev.d));
        paint();
      }
      prev = cur;
    });
    function up(e) { delete ptrs[e.pointerId]; prev = state(); }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      z = Math.min(4, Math.max(1, z * (e.deltaY < 0 ? 1.08 : 0.92)));
      paint();
    }, { passive: false });
    range.addEventListener('input', function () { z = parseFloat(range.value) || 1; paint(); });

    noBtn.addEventListener('click', cancel);
    okBtn.addEventListener('click', function () {
      if (!nw) return;
      okBtn.disabled = true;
      okBtn.textContent = 'Memproses...';
      var s = base * z, dw = nw * s, dh = nh * s;
      var sx = (dw / 2 - S / 2 - tx) / s;
      var sy = (dh / 2 - S / 2 - ty) / s;
      var sw = S / s;
      var c = document.createElement('canvas');
      c.width = c.height = 512;
      var g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, sx, sy, sw, sw, 0, 0, 512, 512);
      c.toBlob(function (b) {
        if (!b) { cancel(); say('Gagal memproses foto. Coba lagi.'); return; }
        var type = b.type || 'image/webp';
        var f = new File([b], 'avatar.' + (type === 'image/png' ? 'png' : 'webp'), { type: type });
        var dt = new DataTransfer();
        dt.items.add(f);
        input.files = dt.files;
        input.__axCropped = true;
        close();
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, 'image/webp', 0.88);
    });

    document.addEventListener('keydown', key);
    document.body.appendChild(ov);
    lock(true);
  }

  /* Cegat pilihan foto sebelum diproses kode upload bawaan */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.type !== 'file' || !/image/.test(t.accept || '')) return;
    if (t.__axCropped) { t.__axCropped = false; return; }
    var f = t.files && t.files[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return;
    e.stopImmediatePropagation();
    openCropper(f, t);
  }, true);
})();
