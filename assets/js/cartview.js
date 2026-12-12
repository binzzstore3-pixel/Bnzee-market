// Memuat isi keranjang untuk ditampilkan. Harga di sini hanya tampilan;
// server menghitung ulang harga sebenarnya saat pesanan dibuat.
async function loadCartLines() {
  const { data, error } = await db.from("cart_items")
    .select("id,quantity,variant_id,product:products(id,name,price,stock,store:stores(id,name,slug),images:product_images(url,position)),variant:product_variants(id,name,price,stock)");
  if (error) throw error;
  const ids = data.filter((i) => i.product).map((i) => i.product.id);
  const fs = {};
  if (ids.length) {
    const now = new Date().toISOString();
    const r = await db.from("flash_sales").select("product_id,sale_price").in("product_id", ids).lte("starts_at", now).gte("ends_at", now).order("sale_price", { ascending: false });
    (r.data || []).forEach((x) => (fs[x.product_id] = x.sale_price));
  }
  return data.map((i) => {
    const p = i.product, v = i.variant;
    if (!p) return { id: i.id, missing: true };
    const price = v && v.price != null ? v.price : fs[p.id] != null ? fs[p.id] : p.price;
    const stock = v ? v.stock : p.stock;
    const imgs = (p.images || []).slice().sort((a, b) => a.position - b.position);
    return { id: i.id, qty: i.quantity, price, stock, name: p.name + (v ? " (" + v.name + ")" : ""), store: p.store,
      img: safeUrl(imgs[0] && imgs[0].url), productId: p.id, bad: stock <= 0 || i.quantity > stock };
  });
}
function groupByStore(lines) {
  const m = new Map();
  lines.filter((l) => !l.missing).forEach((l) => { if (!m.has(l.store.id)) m.set(l.store.id, { store: l.store, lines: [] }); m.get(l.store.id).lines.push(l); });
  return [...m.values()];
}
