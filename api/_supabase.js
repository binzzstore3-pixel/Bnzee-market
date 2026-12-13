// Pembantu akses Supabase dari server. Kunci rahasia HANYA dibaca dari environment variable Vercel.
const BASE = process.env.SUPABASE_URL;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const PUBLISHABLE = process.env.SUPABASE_PUBLISHABLE_KEY;

// Kunci baru (sb_secret_...) dikirim di header apikey saja; kunci lama (JWT) juga dikirim sebagai Bearer.
function adminHeaders(extra) {
  const h = { apikey: SECRET, "Content-Type": "application/json", ...(extra || {}) };
  if (SECRET && SECRET.startsWith("eyJ")) h.Authorization = "Bearer " + SECRET;
  return h;
}
async function call(path, opts) {
  const o = opts || {};
  const r = await fetch(BASE + "/rest/v1/" + path, {
    method: o.method || "GET",
    headers: adminHeaders(o.prefer ? { Prefer: o.prefer } : null),
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error("Supabase " + r.status + ": " + t.slice(0, 300));
  return t ? JSON.parse(t) : null;
}
const rest = (path, opts) => call(path, opts);
const rpc = (name, args) => call("rpc/" + name, { method: "POST", body: args || {} });

// Memastikan pemanggil benar-benar pengguna yang sedang masuk (token sesi dari browser).
async function getUser(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  if (!BASE || !PUBLISHABLE || !SECRET) throw new Error("CONFIG: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, atau SUPABASE_SECRET_KEY belum diisi di Vercel");
  const r = await fetch(BASE + "/auth/v1/user", { headers: { apikey: PUBLISHABLE, Authorization: authHeader } });
  if (!r.ok) { console.error("Verifikasi sesi gagal", r.status); return null; }
  const u = await r.json();
  return u && u.id ? u : null;
}
module.exports = { rest, rpc, getUser };
