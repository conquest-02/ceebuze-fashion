// Admin sign in: add #admin to the end of your site address.
const $ = id => document.getElementById(id);
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let admin = false, view = "collection", latest = 0;

function el(tag, text) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  return e;
}

async function draw() {
  const turn = ++latest;
  const hash = location.hash;
  if (hash !== "#admin") view = hash === "#making" ? "making" : "collection";
  const isVideo = view === "making";
  document.querySelectorAll("nav a").forEach(a =>
    a.hash === "#" + view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  document.title = (isVideo ? "How we make it" : "Collection") + " | CEEBUZE FASHION";
  $("login").hidden = admin || hash !== "#admin";
  $("form").hidden = !admin;
  $("ft").textContent = isVideo ? "Add a video (under 50 MB)" : "Add a clothing photo";
  $("file").accept = isVideo ? "video/*" : "image/*";

  const { data, error } = await db.from("items").select("*").eq("section", view).order("created_at", { ascending: false });
  if (turn !== latest) return;
  if (error) { $("list").replaceChildren(el("p", "Could not load items. Please refresh.")); return; }
  $("list").replaceChildren(...data.map(card));
  if (!data.length) $("list").append(el("p", "New pieces are coming soon."));
}

function card(item) {
  const box = el("article");
  const media = el(item.section === "making" ? "video" : "img");
  media.src = db.storage.from("media").getPublicUrl(item.path).data.publicUrl;
  if (item.section === "making") { media.controls = true; media.preload = "metadata"; media.playsInline = true; }
  else { media.alt = item.name; media.loading = "lazy"; }
  box.append(media, el("h3", item.name), el("p", item.info));
  if (admin) {
    const button = el("button", "Remove");
    let sure = false;
    button.onclick = async () => {
      if (!sure) { sure = true; button.textContent = "Tap again to remove"; return; }
      const { error } = await db.from("items").delete().eq("id", item.id);
      if (error) { $("msg").textContent = error.message; return; }
      await db.storage.from("media").remove([item.path]);
      $("msg").textContent = "Removed.";
      draw();
    };
    box.append(button);
  }
  return box;
}

$("login").onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: $("email").value, password: $("password").value });
  $("msg").textContent = error ? error.message : "";
};
$("out").onclick = () => db.auth.signOut();

$("form").onsubmit = async e => {
  e.preventDefault();
  const section = view, picked = $("file").files[0], button = e.submitter;
  button.disabled = true;
  $("msg").textContent = "Uploading…";
  const file = await shrink(picked);
  const path = Date.now() + "." + file.name.split(".").pop().toLowerCase();
  let { error } = await db.storage.from("media").upload(path, file);
  if (!error) {
    ({ error } = await db.from("items").insert({ section, name: $("name").value, info: $("info").value, path }));
    if (error) await db.storage.from("media").remove([path]);
  }
  button.disabled = false;
  $("msg").textContent = error ? error.message : "Added.";
  if (!error) { e.target.reset(); draw(); }
};

db.auth.onAuthStateChange((event, session) => {
  admin = !!session;
  setTimeout(draw, 0);
});
onhashchange = draw;
draw();

// Makes large photos smaller before upload. Videos are left as they are.
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

$("menu").onclick = () => {
  const open = $("nav").classList.toggle("open");
  $("menu").setAttribute("aria-expanded", open);
};
$("nav").onclick = () => { $("nav").classList.remove("open"); $("menu").setAttribute("aria-expanded", false); };
$("year").textContent = new Date().getFullYear();

// Phone and email show only once you fill them in config.js.
for (const [value, prefix] of [[PHONE, "tel:"], [EMAIL, "mailto:"]]) {
  if (!value) continue;
  const link = el("a", value);
  link.href = prefix + value.replace(/\s/g, "");
  $("contact").append(link, " ");
}
