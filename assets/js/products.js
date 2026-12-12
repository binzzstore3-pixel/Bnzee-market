// Akses data katalog. Semua baca lewat RLS: hanya produk aktif dari toko aktif yang tampil.
const PSEL = "id,name,price,compare_price,stock,rating_avg,rating_count,sold_count,created_at,store:stores(id,name,slug),images:product_images(url,position),variants:product_variants(id)";
const SORTS = { terbaru: ["created_at", false], terlaris: ["sold_count", false], termurah: ["price", true], termahal: ["price", false], rating: ["rating_avg", false] };

async function fetchProducts({ q, cat, store, min, max, rating, sort = "terbaru", page = 1, size = 20 } = {}) {
  let sel = PSEL;
  if (store) sel = sel.replace("store:stores(", "store:stores!inner(");
  if (cat) sel += ",category:categories!inner(slug)";
  let qy = db.from("products").select(sel, { count: "exact" }).eq("status", "active");
  if (cat) qy = qy.eq("category.slug", cat);
  if (store) qy = qy.eq("store.slug", store);
  if (q) qy = qy.ilike("name", `%${likeEsc(q)}%`);
  if (min) qy = qy.gte("price", min);
  if (max) qy = qy.lte("price", max);
  if (rating) qy = qy.gte("rating_avg", rating);
  const [col, asc] = SORTS[sort] || SORTS.terbaru;
  const { data, count, error } = await qy.order(col, { ascending: asc }).order("id").range((page - 1) * size, page * size - 1);
  if (error) throw error;
  return { items: data, total: count };
}

async function fetchFlash() {
  const now = new Date().toISOString();
  const { data, error } = await db.from("flash_sales")
    .select("sale_price,ends_at,product:products!inner(" + PSEL + ")")
    .lte("starts_at", now).gte("ends_at", now).limit(10);
  if (error) throw error;
  return data.map((x) => ({ ...x.product, sale_price: x.sale_price, ends_at: x.ends_at }));
}

async function fetchProduct(id) {
  const { data, error } = await db.from("products")
    .select("*,store:stores(id,name,slug,city),category:categories(name,slug),images:product_images(url,position),variants:product_variants(id,name,price,stock)")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
async function fetchProductFlash(id) {
  const now = new Date().toISOString();
  const { data } = await db.from("flash_sales").select("sale_price,ends_at").eq("product_id", id)
    .lte("starts_at", now).gte("ends_at", now).order("sale_price").limit(1).maybeSingle();
  return data;
}
async function fetchReviews(id) {
  const { data } = await db.from("product_reviews").select("*").eq("product_id", id).order("created_at", { ascending: false }).limit(20);
  return data || [];
}
async function fetchSimilar(catId, id) {
  if (!catId) return [];
  const { data } = await db.from("products").select(PSEL).eq("status", "active").eq("category_id", catId).neq("id", id).limit(5);
  return data || [];
}

async function getUserId() {
  const { data: { session } } = await db.auth.getSession();
  return session ? session.user.id : null;
}
async function getWishlistIds() {
  if (!(await getUserId())) return [];
  const { data } = await db.from("wishlists").select("product_id");
  return (data || []).map((r) => r.product_id);
}
async function toggleWishlist(productId) {
  const uid = await getUserId();
  if (!uid) { toast("Masuk dulu untuk menyimpan wishlist"); setTimeout(() => (location.href = "/pages/login.html"), 900); return { needLogin: true }; }
  const { data: ex } = await db.from("wishlists").select("product_id").eq("product_id", productId).maybeSingle();
  if (ex) { await db.from("wishlists").delete().eq("product_id", productId); return { on: false }; }
  const { error } = await db.from("wishlists").insert({ user_id: uid, product_id: productId });
  if (error) { toast("Gagal menyimpan. Coba lagi."); return { on: false }; }
  return { on: true };
}
async function markWishlist() {
  const ids = await getWishlistIds();
  document.querySelectorAll(".wl").forEach((b) => { const on = ids.includes(b.dataset.id); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
