const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
let lang = "es";

/* ---------- Menú móvil ---------- */
const menu = $("#menu"), burger = $(".burger");
const setMenu = open => {
  menu.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open);
  burger.textContent = open ? (lang === "es" ? "Cerrar" : "Close") : (lang === "es" ? "Menú" : "Menu");
  document.body.style.overflow = open ? "hidden" : "";
};
burger.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => { if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); burger.focus(); } });
matchMedia("(min-width: 861px)").addEventListener("change", e => { if (e.matches) setMenu(false); });

/* ---------- Títulos que se ensanchan al entrar ---------- */
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
}), { threshold: .6 });
$$(".stretch").forEach(h => seen.observe(h));

/* ---------- Foto: de píxeles grandes a nítida ---------- */
const photo = $(".photo"), photoImg = $("img", photo), photoCv = $("canvas", photo), pctx = photoCv.getContext("2d");
let photoCells = 0;
const drawPhoto = p => {
  if (!photoImg.complete || !photoImg.naturalWidth) return;
  const levels = [7, 11, 18, 30, 52, 90];
  const i = Math.floor(p * (levels.length + .01));
  photoCv.hidden = i >= levels.length;
  photoCv.style.display = photoCv.hidden ? "none" : "block";
  if (photoCv.hidden || photoCells === levels[i]) return;
  photoCells = levels[i];
  photoCv.width = photoCells; photoCv.height = Math.round(photoCells * 1.25);
  const w = photoImg.naturalWidth, h = w * 1.25;
  pctx.imageSmoothingQuality = "high";
  pctx.drawImage(photoImg, 0, photoImg.naturalHeight - h, w, h, 0, 0, photoCv.width, photoCv.height);
};

/* ---------- Texto que se enciende palabra por palabra ---------- */
const statement = $(".statement");
let words = [];
const splitStatement = () => {
  const text = statement.textContent;
  statement.textContent = "";
  words = text.split(" ").map((w, i) => {
    const s = document.createElement("span");
    s.textContent = w;
    if (i) statement.append(" ");
    statement.append(s);
    return s;
  });
};

/* ---------- Habilidades: HTML, CSS, JavaScript ---------- */
const skills = $(".skills"), stage = $(".stage"), tabs = $$(".tabs button"), demo = $(".demo"), demoBox = $(".stage-demo");
const demoText = $("p", demo), demoBtn = $("button", demo);
let step = 2, hellos = 0;
const isSticky = () => getComputedStyle(stage).position === "sticky";
const role = () => lang === "es" ? "Programador web" : "Web developer";
const setStep = n => {
  if (n === step) return;
  step = n;
  tabs.forEach((t, i) => { t.setAttribute("aria-selected", i === n); t.tabIndex = i === n ? 0 : -1; });
  $$(".step-text p").forEach((p, i) => p.classList.toggle("on", i === n));
  $$(".code pre").forEach((p, i) => p.classList.toggle("on", i === n));
  demoBox.setAttribute("aria-labelledby", "tab-" + n);
  demoBox.dataset.shape = ["tag", "brace", "paren"][n];
  demo.dataset.step = n;
  hellos = 0; demoText.textContent = role();
};
const goStep = n => {
  if (!isSticky()) return setStep(n);
  const top = skills.getBoundingClientRect().top + scrollY, run = skills.offsetHeight - innerHeight;
  scrollTo({ top: top + run * [.12, .5, .88][n] });
};
tabs.forEach((t, i) => {
  t.addEventListener("click", () => goStep(i));
  t.addEventListener("keydown", e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { const n = (i + d + 3) % 3; goStep(n); tabs[n].focus({ preventScroll: true }); }
  });
});
demoBtn.addEventListener("click", () => {
  if (step !== 2) return;
  hellos++;
  demoText.textContent = lang === "es" ? `¡Hola! Saludos: ${hellos}` : `Hi! Hellos: ${hellos}`;
  window.swarm.burst();
});

/* ---------- Servicios ---------- */
const serviceIcon = $(".service-icon"), services = $$(".services li");
const openService = li => {
  services.forEach(o => { o.classList.toggle("open", o === li); $("button", o).setAttribute("aria-expanded", o === li); });
  serviceIcon.dataset.shape = $("button", li).dataset.icon;
};
services.forEach(li => $("button", li).addEventListener("click", () => openService(li)));

/* ---------- Todo lo que depende del desplazamiento ---------- */
const screens = $$(".screens");
const pathItems = $$(".path li"), navLinks = $$("#menu a"), sections = navLinks.map(a => $(a.getAttribute("href")));
const update = () => {
  const vh = innerHeight, still = reduced.matches;

  // Las pantallas de proyectos llegan inclinadas y se enderezan al acercarse al centro
  screens.forEach(s => s.style.setProperty("--p", still ? 1 : clamp((vh * 1.02 - s.getBoundingClientRect().top) / (vh * .72)).toFixed(3)));

  const pr = photo.getBoundingClientRect();
  drawPhoto(still ? 1 : clamp((vh * .95 - pr.top) / (vh * .62)));

  const sr = statement.getBoundingClientRect();
  const lit = still ? words.length : clamp((vh * .88 - sr.top) / (sr.height + vh * .28)) * words.length;
  words.forEach((w, i) => w.classList.toggle("lit", i < lit));

  if (isSticky()) {
    const r = skills.getBoundingClientRect();
    setStep(Math.min(2, Math.floor(clamp(-r.top / (r.height - vh)) * 3)));
  }

  pathItems.forEach(li => li.classList.toggle("lit", still || li.getBoundingClientRect().top < vh * .68));

  let cur = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * .5) cur = i; });
  navLinks.forEach((a, i) => i === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
};
let queued = false;
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
photoImg.addEventListener("load", queue);

/* ---------- Idioma ---------- */
const texts = $$("[data-en]").map(el => ({ el, es: el.textContent, en: el.dataset.en }));
const langBtn = $(".lang"), tablist = $(".tabs"), titles = { es: document.title, en: "Josué Ramírez, web developer" };
const attrs = [...$$("[data-en-alt]").map(i => [i, "alt", i.alt, i.dataset.enAlt]), [tablist, "aria-label", tablist.getAttribute("aria-label"), tablist.dataset.enLabel]];
const setLang = l => {
  lang = l;
  document.documentElement.lang = l;
  document.title = titles[l];
  texts.forEach(t => { t.el.textContent = t[l]; });
  attrs.forEach(([el, a, es, en]) => el.setAttribute(a, l === "es" ? es : en));
  langBtn.textContent = l === "es" ? "EN" : "ES";
  langBtn.lang = l === "es" ? "en" : "es";
  langBtn.setAttribute("aria-label", l === "es" ? "Switch to English" : "Cambiar a español");
  hellos = 0;
  setMenu(menu.classList.contains("open"));
  splitStatement();
  update();
};
langBtn.addEventListener("click", () => {
  setLang(lang === "es" ? "en" : "es");
  try { localStorage.setItem("lang", lang); } catch {}
});
let saved = null;
try { saved = localStorage.getItem("lang"); } catch {}
setLang(saved === "en" ? "en" : "es");
