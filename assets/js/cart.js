// Fungsi keranjang dasar (halaman keranjang dan checkout menyusul di Tahap 5).
// Harga TIDAK disimpan di keranjang; selalu dihitung ulang dari database saat checkout.
async function addToCart(productId, variantId = null, qty = 1) {
  const uid = await getUserId();
  if (!uid) { toast("Masuk dulu untuk berbelanja"); setTimeout(() => (location.href = "/pages/login.html"), 900); return { needLogin: true }; }
  try {
    const { data: prod } = await db.from("products").select("stock").eq("id", productId).single();
    let stock = prod.stock;
    if (variantId) { const { data: v } = await db.from("product_variants").select("stock").eq("id", variantId).single(); stock = v.stock; }
    let { data: cart } = await db.from("carts").select("id").eq("user_id", uid).maybeSingle();
    if (!cart) { const r = await db.from("carts").insert({ user_id: uid }).select("id").single(); if (r.error) throw r.error; cart = r.data; }
    let q = db.from("cart_items").select("id,quantity").eq("cart_id", cart.id).eq("product_id", productId);
    q = variantId ? q.eq("variant_id", variantId) : q.is("variant_id", null);
    const { data: ex } = await q.maybeSingle();
    const next = (ex ? ex.quantity : 0) + qty;
    if (next > stock) return { error: "Stok tidak cukup." };
    const res = ex
      ? await db.from("cart_items").update({ quantity: Math.min(next, 99) }).eq("id", ex.id)
      : await db.from("cart_items").insert({ cart_id: cart.id, product_id: productId, variant_id: variantId, quantity: qty });
    if (res.error) throw res.error;
    refreshCartCount();
    return { ok: true };
  } catch (e) { return { error: "Gagal menambahkan. Coba lagi." }; }
}
async function refreshCartCount() {
  if (!(await getUserId())) return;
  const { data } = await db.from("cart_items").select("quantity");
  const n = (data || []).reduce((a, r) => a + r.quantity, 0);
  ["n", "n2"].forEach((id) => { const e = $(id); if (e) e.textContent = n; });
}
