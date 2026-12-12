// Butuh supabase.js dimuat lebih dulu. Guard di sini hanya untuk UX;
// pengamanan sebenarnya ada di Row Level Security database.
const HOME_BY_ROLE = {
  customer: "../index.html",
  seller: "../seller/dashboard.html",
  admin: "../admin/dashboard.html",
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function say(el, text, ok) {
  el.textContent = text;
  el.className = "msg " + (ok ? "ok" : "err");
}

async function getProfile() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data, error } = await db.from("profiles").select("*").eq("id", user.id).single();
  return error ? null : { ...data, email: user.email };
}

// Panggil di halaman terbatas: await requireRole(["admin"])
async function requireRole(roles) {
  const p = await getProfile();
  if (!p) { location.replace("/pages/login.html"); return null; }
  if (!roles.includes(p.role)) { location.replace(HOME_BY_ROLE[p.role]); return null; }
  return p;
}

async function logout() {
  await db.auth.signOut();
  location.replace("/pages/login.html");
}

function validate(f, mode) {
  if (mode === "register" && f.name.trim().length < 2) return "Nama minimal 2 karakter.";
  if (mode !== "reset" && !EMAIL_RE.test(f.email)) return "Format email belum benar.";
  if (mode === "forgot") return "";
  if (f.password.length < 8) return "Password minimal 8 karakter.";
  if (mode !== "login" && f.password !== f.confirm) return "Konfirmasi password tidak sama.";
  return "";
}

function friendly(err) {
  const m = (err.message || "").toLowerCase();
  if (m.includes("invalid login")) return "Email atau password salah.";
  if (m.includes("not confirmed")) return "Email belum diverifikasi. Cek kotak masuk emailmu.";
  if (m.includes("already registered")) return "Email ini sudah terdaftar. Silakan masuk.";
  if (m.includes("rate limit")) return "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.";
  return "Terjadi kesalahan. Coba lagi.";
}

// Hubungkan form: bindForm("login-form", "login")
function bindForm(id, mode) {
  const form = document.getElementById(id);
  const msg = form.querySelector(".msg");
  const btn = form.querySelector("button[type=submit]");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = (n) => (form.elements[n] ? form.elements[n].value : "");
    const f = { name: v("name"), email: v("email").trim(), password: v("password"), confirm: v("confirm") };
    const bad = validate(f, mode);
    if (bad) return say(msg, bad, false);
    btn.disabled = true;
    say(msg, "Memproses...", true);
    try {
      if (mode === "register") {
        const { error } = await db.auth.signUp({
          email: f.email, password: f.password,
          options: { data: { full_name: f.name.trim() }, emailRedirectTo: location.origin + "/pages/login.html" },
        });
        if (error) throw error;
        say(msg, "Pendaftaran berhasil. Kami mengirim tautan verifikasi ke emailmu.", true);
        form.reset();
      } else if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email: f.email, password: f.password });
        if (error) throw error;
        const p = await getProfile();
        location.replace(HOME_BY_ROLE[p ? p.role : "customer"]);
      } else if (mode === "forgot") {
        const { error } = await db.auth.resetPasswordForEmail(f.email, { redirectTo: location.origin + "/pages/reset.html" });
        if (error) throw error;
        say(msg, "Jika email terdaftar, tautan reset sudah dikirim.", true);
      } else if (mode === "reset") {
        const { error } = await db.auth.updateUser({ password: f.password });
        if (error) throw error;
        say(msg, "Password diperbarui. Mengalihkan ke halaman masuk...", true);
        await db.auth.signOut();
        setTimeout(() => location.replace("login.html"), 1500);
      }
    } catch (err) {
      say(msg, friendly(err), false);
    } finally {
      btn.disabled = false;
    }
  });
}

// Tombol "Tampilkan password" otomatis pada form yang punya kolom password
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("form").forEach((form) => {
    const pws = form.querySelectorAll("input[type=password]");
    if (!pws.length) return;
    const lab = document.createElement("label");
    lab.className = "show";
    lab.innerHTML = '<input type="checkbox"> Tampilkan password';
    lab.firstChild.addEventListener("change", (e) =>
      pws.forEach((p) => (p.type = e.target.checked ? "text" : "password")));
    pws[pws.length - 1].insertAdjacentElement("afterend", lab);
  });
});
