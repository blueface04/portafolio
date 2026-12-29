const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(min-width: 861px) and (pointer: fine)");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
let lang = "es";

/* ---------- Desplazamiento suave ---------- */
// Solo con mouse: en el celular el desplazamiento nativo es el más fluido
const lenis = window.Lenis && !reduced.matches && matchMedia("(pointer: fine)").matches ? new Lenis({ autoRaf: false, lerp: .11, wheelMultiplier: 1 }) : null;
const scrollToY = (y, o = {}) => lenis ? lenis.scrollTo(y, { duration: .95, easing: t => 1 - Math.pow(1 - t, 4), ...o }) : scrollTo({ top: y, behavior: reduced.matches ? "auto" : "smooth" });

const touch = matchMedia("(pointer: coarse)").matches;
const calm = document.documentElement.classList.contains("calm"); // Safari: fondo ligero

/* ---------- Medidas: se calculan una vez y no en cada cuadro ---------- */
const sections = $$("[data-bg]"), anchors = $$("[data-shape]"), skills = $(".skills"), stage = $(".stage"), hero = $(".hero"), heroFace = $(".hero-face");
const screens = $$(".project").map(p => ({ box: $(".screens", p), wide: $(".wide", p), phone: $(".phone", p), last: -1 }));
const canvas = $("#swarm");
let vw = 0, vh = 0, ch = 0, anchor = 0, sticky = false, tops = [], marks = [], stops = [], maxScroll = 0;

/* ---------- Fondo en Safari: una imagen por sección, con borde de ola ---------- */
const WAVE = 20;
const live = calm && new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("live", e.isIntersecting)), { rootMargin: "30%" });
const skies = [];
let skyTimer = 0;
const placeSkies = now => tops.forEach((t, i) => {
  let s = skies[i];
  if (!s) {
    const box = document.createElement("div"), layers = [0, 1].map(() => document.createElement("canvas"));
    box.className = "sky" + (t.el === hero ? " hero-sky" : "");
    const wave = `polygon(${Array.from({ length: 41 }, (_, n) => `${n * 2.5}% ${(WAVE + 12 * Math.sin(n * .225 + i * 2) + 6 * Math.sin(n * .425 + i)).toFixed(1)}px`).join()},100% 100%,0 100%)`;
    box.append(...layers); canvas.before(box); live.observe(box);
    s = skies[i] = { box, layers, wave, w: 0, h: 0 };
  }
  const top = t.top - WAVE, h = t.h + WAVE * 2;
  if (i) s.box.style.clipPath = small.matches ? `inset(${WAVE}px 0 0)` : s.wave;
  s.box.style.top = top + "px"; s.box.style.height = h + "px";
  if (s.w === vw && Math.abs(s.h - h) < h * (touch ? .12 : .02)) return;
  // Al cambiar el tamaño de la ventana se pinta una sola vez, cuando termina
  if (s.w && !touch && !now) { clearTimeout(skyTimer); skyTimer = setTimeout(() => placeSkies(true), 160); return; }
  s.w = vw; s.h = h;
  s.layers.forEach((cv, k) => window.swarm.paint(cv, { w: vw, h, top, unit: ch / 2, bg: t.el.dataset.bg, hero: t.el === hero ? 1 : 0, t: 9 + k * 3.2 }, heroFace));
});

/* ---------- Cremallera (celular): cada letra del título es una columna que encaja entre dos secciones ---------- */
const small = matchMedia("(max-width: 860px)");
const zips = sections.filter(s => s !== hero).map(s => {
  const el = document.createElement("div");
  el.className = "zip"; el.setAttribute("aria-hidden", "true");
  s.prepend(el);
  return { s, el, title: $("h2", s), text: "", w: 0 };
});
const placeZips = w => zips.forEach(z => {
  const text = z.title.textContent;
  if (!small.matches || (z.text === text && z.w === w)) return;
  if (z.text !== text) {
    z.el.replaceChildren(...[...text].map((c, i) => {
      const b = document.createElement("b"), l = document.createElement("span");
      l.textContent = c === " " ? "\u00a0" : c;
      b.style.setProperty("--i", i);
      b.style.setProperty("--n", i / text.length);
      b.append(l);
      return b;
    }));
  }
  z.text = text; z.w = w;
  // La palabra llena el ancho de la pantalla, sea corta o larga
  z.el.style.setProperty("--fs", "100px");
  const sum = [...z.el.children].reduce((n, b) => n + b.firstChild.getBoundingClientRect().width, 0);
  const fs = Math.min(100 * w * .93 / sum, 210);
  z.el.style.setProperty("--fs", fs.toFixed(1) + "px");
  z.s.style.setProperty("--zip", Math.round(fs * .92 + 34) + "px");
});

const measure = () => {
  const y = scrollY, page = el => el.getBoundingClientRect().top + y;
  const w = document.documentElement.clientWidth, h = innerHeight;
  // En el celular la barra del navegador cambia el alto al deslizar: eso no debe rehacer los lienzos
  const barOnly = w === vw && touch && Math.abs(h - vh) < 160;
  if ((w !== vw || h !== vh) && !barOnly) {
    vw = w; vh = h; ch = canvas.clientHeight || h;
    window.swarm?.resize(vw, ch);
  }
  placeZips(w);
  sticky = getComputedStyle(stage).position === "sticky";
  maxScroll = document.documentElement.scrollHeight - vh;
  tops = sections.map(s => ({ el: s, top: page(s), h: s.offsetHeight }));
  marks = anchors.map(a => {
    const inStage = stage.contains(a) && sticky, base = inStage ? skills : a;
    return { el: a, top: page(base), h: base.offsetHeight };
  });
  screens.forEach(s => { s.top = page(s.box); });
  if (calm && window.swarm) placeSkies();
  // Paradas: cada una deja una pantalla completa a la vista
  const list = [];
  $$("[data-stop]").forEach(el => {
    const top = page(el), extra = el.offsetHeight - vh;
    if (el === skills && sticky) list.push(top, top + extra / 2, top + extra);
    else { list.push(top); if (extra > 8) list.push(top + extra); }
  });
  stops = [...new Set(list.map(v => Math.round(Math.min(v, maxScroll))))].sort((a, b) => a - b);
};

/* ---------- Al soltar la rueda, la página se acomoda en la pantalla siguiente ---------- */
let wheelAt = 0, wheelDir = 0;
addEventListener("wheel", e => { if (!e.ctrlKey && e.deltaY) { wheelAt = performance.now(); wheelDir = Math.sign(e.deltaY); } }, { passive: true });
const settle = now => {
  if (!lenis || !desktop.matches || !wheelAt || now - wheelAt < 90) return;
  wheelAt = 0;
  const y = lenis.targetScroll, slack = vh * .04;
  const next = wheelDir > 0 ? stops.find(s => s >= y - slack) : stops.findLast(s => s <= y + slack);
  if (next !== undefined && Math.abs(next - y) > 1) scrollToY(next);
};

/* ---------- Menú móvil ---------- */
const menu = $("#menu"), burger = $(".burger");
const setMenu = open => {
  menu.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open);
  burger.setAttribute("aria-label", lang === "es" ? (open ? "Cerrar menú" : "Abrir menú") : (open ? "Close menu" : "Open menu"));
  $("#main").inert = open;
  document.body.style.overflow = open ? "hidden" : "";
};
burger.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  setMenu(false);
  const target = $(a.getAttribute("href"));
  if (!target) return;
  e.preventDefault();
  history.replaceState(null, "", a.hash);
  const under = small.matches && target.dataset.bg && target !== hero ? bar.offsetHeight : 0; // la palabra queda justo bajo la barra
  scrollToY(Math.min(target.getBoundingClientRect().top + scrollY - under, maxScroll), { duration: 1.3 });
  if (a.classList.contains("skip")) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
});
addEventListener("keydown", e => { if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); burger.focus(); } });
matchMedia("(min-width: 861px)").addEventListener("change", e => { if (e.matches) setMenu(false); });

/* ---------- Foto: de píxeles grandes a nítida ---------- */
const photo = $(".photo"), photoImg = $("img", photo), photoCv = $("canvas", photo), pctx = photoCv.getContext("2d");
const drawPhoto = cells => {
  if (!photoImg.naturalWidth) return;
  photoCv.width = cells; photoCv.height = Math.round(cells * 1.25);
  const w = photoImg.naturalWidth, h = w * 1.25;
  pctx.imageSmoothingQuality = "high";
  pctx.drawImage(photoImg, 0, photoImg.naturalHeight - h, w, h, 0, 0, photoCv.width, photoCv.height);
};
const revealPhoto = () => {
  [7, 11, 18, 30, 52, 90].forEach((c, i) => setTimeout(() => drawPhoto(c), i * 130));
  setTimeout(() => { photoCv.style.display = "none"; }, 780);
};

/* ---------- Texto que se enciende palabra por palabra ---------- */
const statement = $(".statement");
const splitStatement = () => {
  const text = statement.textContent;
  statement.textContent = "";
  text.split(" ").forEach((w, i) => {
    const s = document.createElement("span");
    s.textContent = w; s.style.transitionDelay = i * 38 + "ms";
    if (i) statement.append(" ");
    statement.append(s);
  });
};

/* ---------- Animaciones de entrada: una sola vez ---------- */
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add("in"); seen.unobserve(e.target);
  if (e.target === photo && !reduced.matches) revealPhoto();
}), { threshold: .35 });
[...$$(".stretch"), ...(touch ? $$(".screens") : []), statement, photo, ...zips.map(z => z.el), ...$$(".path li")].forEach(el => seen.observe(el));
if (reduced.matches) photoCv.style.display = "none";
else if (photoImg.complete) drawPhoto(7); else photoImg.addEventListener("load", () => drawPhoto(7), { once: true });

/* ---------- Habilidades: HTML, CSS, JavaScript ---------- */
const tabs = $$(".tabs button"), demo = $(".demo"), demoBox = $(".stage-demo"), stepTexts = $$(".step-text p"), codes = $$(".code pre");
const demoText = $("p", demo), demoBtn = $("button", demo);
let step = 2, hellos = 0;
const role = () => lang === "es" ? "Programador web" : "Web developer";
const setStep = n => {
  if (n === step) return;
  step = n;
  tabs.forEach((t, i) => { t.setAttribute("aria-selected", i === n); t.tabIndex = i === n ? 0 : -1; });
  stepTexts.forEach((p, i) => p.classList.toggle("on", i === n));
  codes.forEach((p, i) => p.classList.toggle("on", i === n));
  demoBox.setAttribute("aria-labelledby", "tab-" + n);
  demoBox.dataset.shape = ["tag", "brace", "paren"][n];
  demo.dataset.step = n;
  hellos = 0; demoText.textContent = role();
};
const goStep = n => {
  if (!sticky) return setStep(n);
  const top = skills.getBoundingClientRect().top + scrollY;
  scrollToY(top + (skills.offsetHeight - vh) * n / 2, { duration: .7 });
};
tabs.forEach((t, i) => {
  t.addEventListener("click", () => goStep(i));
  t.addEventListener("keydown", e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { const n = (i + d + 3) % 3; goStep(n); tabs[n].focus({ preventScroll: true }); }
  });
});
demoBtn.addEventListener("click", () => {
  if (step < 2) return goStep(step + 1); // en HTML y CSS, Saludar lleva al paso siguiente
  hellos++;
  demoText.textContent = lang === "es" ? `¡Hola! Saludos: ${hellos}` : `Hi! Hellos: ${hellos}`;
  window.swarm?.burst(time);
});

/* ---------- Servicios ---------- */
const serviceIcon = $(".service-icon"), services = $$(".services li");
const openService = li => {
  services.forEach(o => { o.classList.toggle("open", o === li); $("button", o).setAttribute("aria-expanded", o === li); });
  serviceIcon.dataset.shape = $("button", li).dataset.icon;
};
services.forEach(li => $("button", li).addEventListener("click", () => openService(li)));

/* ---------- Un solo ciclo para todo: desplazamiento, página y gráficos ---------- */
const navLinks = $$('#menu > a'), navTargets = navLinks.map(a => $(a.getAttribute("href")));
const bar = $(".bar"), here = $(".here"), stepMarks = $$(".steps i");
let time = 0, last = 0, navNow = -2, mouseX = -999, mouseY = -999, softX = 0, softY = 0;
addEventListener("pointermove", e => { if (e.pointerType !== "touch") { mouseX = e.clientX; mouseY = e.clientY; window.swarm?.mouse(mouseX, mouseY, 1); } }, { passive: true });
document.documentElement.addEventListener("pointerleave", () => window.swarm?.mouse(mouseX, mouseY, 0));

const updatePage = y => {
  if (!touch) screens.forEach(s => {
    const p = reduced.matches ? 1 : clamp((vh * 1.02 - (s.top - y)) / (vh * .8)), q = 1 - p;
    if (p === s.last) return;
    s.last = p;
    s.wide.style.transform = q ? `perspective(1400px) rotateX(${(q * 48).toFixed(2)}deg) scale(${(1 - q * .16).toFixed(4)})` : "none";
    s.phone.style.transform = q ? `translate3d(0,${(q * 70).toFixed(2)}%,0)` : "none";
  });
  if (sticky) {
    const p = clamp((y - tops.find(t => t.el === skills).top) / (skillsRun || 1));
    setStep(p < .25 ? 0 : p < .75 ? 1 : 2);
  }
  let cur = -1;
  navTargets.forEach((s, i) => { const t = tops.find(o => o.el === s); if (t && t.top - y < vh * .5) cur = i; });
  if (cur !== navNow) {
    navNow = cur;
    navLinks.forEach((a, i) => i === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    // En el celular la barra dice en qué sección estás y cuántas faltan
    bar.classList.toggle("located", cur >= 0);
    if (cur >= 0) here.textContent = navLinks[cur].textContent;
    stepMarks.forEach((m, i) => { m.className = i === cur ? "now" : i < cur ? "past" : ""; });
  }
};
let skillsRun = 0;

// Si el equipo no alcanza a dibujar a buen ritmo, baja el detalle por su cuenta
let quality = 0, slow = 0, warm = 0;
const watch = ms => {
  if (++warm < 40 || quality > 1 || ms > 200) return;
  slow = ms > (calm ? 40 : 21) ? slow + 1 : Math.max(0, slow - .5);
  if (slow > 24) { quality++; slow = 0; warm = 0; window.swarm?.setQuality(quality); }
};

let lastY = -1;
const frame = now => {
  requestAnimationFrame(frame);
  const ms = now - last, dt = Math.min(ms / 1000, .05); last = now;
  const still = reduced.matches;
  if (!still) time += dt;
  lenis?.raf(now); settle(now);
  if (touch && menu.classList.contains("open")) return; // el menú tapa todo: no hay nada que dibujar
  const y = scrollY, mid = y + vh / 2;
  if (!window.swarm) { if (y !== lastY) { updatePage(y); lastY = y; } return; }
  watch(ms);

  // Figura más cercana al centro de la pantalla
  let best = marks[0], score = Infinity;
  for (const m of marks) {
    const s = Math.max(m.top - mid, mid - m.top - m.h, 0) * 10 + Math.abs(m.top + m.h / 2 - mid) * .01;
    if (s < score) { score = s; best = m; }
  }
  const heroAmt = clamp(1.15 - y / (vh * .85));
  // Hasta tres secciones pueden verse a la vez dentro del lienzo
  let top = y;
  if (calm) {
    // El lienzo solo cambia de sitio cuando lo que hay que ver se sale de él
    const all = window.swarm.busy || heroAmt > .01;
    const a = all ? y : Math.max(y, best.top - 90), b = all ? y + vh : Math.min(y + vh, best.top + best.h + 90);
    if (b > a && (a < anchor || b > anchor + ch)) {
      anchor = Math.round(clamp(y + vh / 2 - ch / 2 + (y > lastY ? 1 : -1) * (ch - vh) * .3, 0, Math.max(0, maxScroll + vh - ch)));
      canvas.style.transform = `translate3d(0,${anchor}px,0)`;
    }
    top = anchor;
  }
  let i = 0;
  while (i < tops.length - 1 && tops[i + 1].top <= top) i++;
  const at = k => tops[Math.min(k, tops.length - 1)], edge = k => k < tops.length && tops[k].top - top <= ch ? tops[k].top - top : ch * 3;
  softX += (mouseX - softX) * .05; softY += (mouseY - softY) * .05;
  window.swarm.draw(best.el, time, still ? 1 : dt, top, y - top, still, heroFace, heroAmt, calm ? null : {
    t: time + 8, hero: heroAmt * heroAmt * (3 - 2 * heroAmt), scroll: y, edge: edge(i + 1), edge2: edge(i + 2), mx: softX, my: softY,
    top: at(i).el.dataset.bg, bottom: at(i + 1).el.dataset.bg, last: at(i + 2).el.dataset.bg
  });
  if (y !== lastY) { updatePage(y); lastY = y; }
};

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
  hellos = 0; navNow = -2; lastY = -1;
  setMenu(menu.classList.contains("open"));
  splitStatement();
};
langBtn.addEventListener("click", () => {
  setLang(lang === "es" ? "en" : "es");
  try { localStorage.setItem("lang", lang); } catch {}
});
let saved = null;
try { saved = localStorage.getItem("lang"); } catch {}
setLang(saved === "en" ? "en" : "es");

/* ---------- Arranque ---------- */
const remeasure = () => { measure(); skillsRun = skills.offsetHeight - vh; lastY = -1; };
remeasure();
if (!sticky) setStep(0);
new ResizeObserver(remeasure).observe(document.body);
addEventListener("resize", () => { if (!touch || document.documentElement.clientWidth !== vw) remeasure(); });
document.fonts?.ready.then(remeasure);
requestAnimationFrame(t => { last = t; frame(t); });
// Las figuras y capturas se preparan en ratos libres para que no frenen al llegar a ellas
addEventListener("load", () => {
  const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  const jobs = [...(window.swarm?.shapes || []).map(k => () => window.swarm?.prepare(k)), ...$$(".screens img").map(i => () => { i.loading = "eager"; i.decode?.().catch(() => {}); })];
  const run = () => { const j = jobs.shift(); if (j) { j(); idle(run); } };
  setTimeout(() => idle(run), touch ? 100 : 1200);
});
