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
const small = window.small; // diseño de celular: pantallas angostas y iPad
const sections = $$("[data-bg]"), anchors = $$("[data-shape]"), skills = $(".skills"), stage = $(".stage"), hero = $(".hero"), heroFace = $(".hero-face");
const screens = $$(".project").map(p => ({ box: $(".screens", p), wide: $(".wide", p), phone: $(".phone", p), last: -1 }));
const canvas = $("#swarm");
let vw = 0, vh = 0, ch = 0, anchor = 0, sticky = false, sharp = false, tops = [], marks = [], stops = [], maxScroll = 0;

/* ---------- Fondo en Safari: una imagen por sección, con borde de ola ---------- */
const WAVE = 20;
const live = calm && new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("live", e.isIntersecting)), { rootMargin: "30%" });
const skies = new Map();
let skyTimer = 0;
const placeSkies = now => {
  skies.forEach((s, el) => { s.box.hidden = !tops.some(t => t.el === el); });
  tops.forEach(t => placeSky(t, now));
};
const placeSky = (t, now) => {
  const i = sections.indexOf(t.el);
  let s = skies.get(t.el);
  if (!s) {
    const box = document.createElement("div"), layers = [0, 1].map(() => document.createElement("canvas"));
    box.className = "sky" + (t.el === hero ? " hero-sky" : "");
    const wave = `polygon(${Array.from({ length: 41 }, (_, n) => `${n * 2.5}% ${(WAVE + 12 * Math.sin(n * .225 + i * 2) + 6 * Math.sin(n * .425 + i)).toFixed(1)}px`).join()},100% 100%,0 100%)`;
    box.append(...layers); canvas.before(box); live.observe(box);
    skies.set(t.el, s = { box, layers, wave, w: 0, h: 0 });
  }
  if (i) s.box.style.clipPath = small.matches ? "none" : s.wave; // en el celular cada sección está sola
  const top = t.top - WAVE, h = t.h + WAVE * 2;
  s.box.style.top = top + "px"; s.box.style.height = h + "px";
  if (s.w === vw && Math.abs(s.h - h) < h * (touch ? .12 : .02)) return;
  // Al cambiar el tamaño de la ventana se pinta una sola vez, cuando termina
  if (s.w && !touch && !now) { clearTimeout(skyTimer); skyTimer = setTimeout(() => placeSkies(true), 160); return; }
  s.w = vw; s.h = h;
  s.layers.forEach((cv, k) => window.swarm.paint(cv, { w: vw, h, top, unit: ch / 2, bg: t.el.dataset.bg, hero: t.el === hero ? 1 : 0, t: 9 + k * 3.2 }, heroFace));
};

/* ---------- Safari en el celular: fondo vivo en un lienzo pequeño y fijo ---------- */
// Va separado de las partículas: al deslizar no se mueve ni se vuelve a colocar, así que no puede trabarse
let flow = null, flowAt = 0, flowLost = 0;
const haloOf = window.swarm?.halo; // sigue disponible aunque el teléfono retire las partículas
const FLOW = [.5, .36, .24];
const startFlow = () => {
  if (flow || !calm || !window.swarm || flowLost > 2) return;
  const cv = document.createElement("canvas"), gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return;
  cv.className = "flow"; cv.setAttribute("aria-hidden", "true");
  try { flow = { cv, back: window.createBackdrop(gl), k: 1 }; } catch { return; }
  flow.back.setScale(1);
  $(".gfx").before(cv);
  // Si el teléfono retira el lienzo se crea otro; si insiste, vuelve el fondo de imágenes
  cv.addEventListener("webglcontextlost", () => { cv.remove(); flow = null; flowLost++; root.classList.remove("flowing"); remeasure(); });
};
const sizeFlow = () => {
  if (!flow) return;
  const k = FLOW[quality], w = Math.round(vw * k), h = Math.round(flow.cv.clientHeight * k);
  if (!h || flow.cv.width === w && flow.cv.height === h) return;
  flow.k = k; flow.cv.width = w; flow.cv.height = h; flow.back.resize(w, h); flowAt = 0;
};
const drawFlow = now => {
  if (now - flowAt < 24) return; // es una tela lenta: con la mitad de los cuadros basta
  flowAt = now;
  const k = flow.k, f = haloOf(heroFace), bg = tops[0].el.dataset.bg, far = flow.cv.height * 9;
  flow.back.draw({ t: time + 8, hero: +(app === HOME), scroll: scrollY * k, edge: far, edge2: far, mx: -9999, my: -9999, top: bg, bottom: bg, last: bg, face: { x: f.x * k, y: f.y * k, r: f.r * k } });
};

const measure = () => {
  const y = scrollY, page = el => el.getBoundingClientRect().top + y;
  const w = document.documentElement.clientWidth, h = innerHeight;
  // En el celular la barra del navegador cambia el alto al deslizar: eso no debe rehacer los lienzos
  const barOnly = w === vw && touch && Math.abs(h - vh) < 160;
  if (((w !== vw || h !== vh) && !barOnly) || sharp !== (os() && app === HOME)) {
    sharp = os() && app === HOME;
    vw = w; vh = h; ch = canvas.clientHeight || h;
    window.swarm?.resize(vw, ch, sharp);
  }
  sticky = getComputedStyle(stage).position === "sticky";
  maxScroll = document.documentElement.scrollHeight - vh;
  tops = sections.map(s => ({ el: s, top: page(s), h: s.offsetHeight })).filter(t => t.h);
  marks = anchors.filter(a => a.offsetParent).map(a => {
    const inStage = stage.contains(a) && sticky, base = inStage ? skills : a;
    return { el: a, top: page(base), h: base.offsetHeight };
  });
  screens.forEach(s => { s.top = page(s.box); });
  if (calm && (window.swarm || flow)) {
    if (os()) startFlow();
    const on = os() && !!flow;
    root.classList.toggle("flowing", on);
    if (on) sizeFlow(); else if (window.swarm) placeSkies();
  }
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
  if (!lenis || !desktop.matches || os() || !wheelAt || now - wheelAt < 90) return;
  wheelAt = 0;
  const y = lenis.targetScroll, slack = vh * .04;
  const next = wheelDir > 0 ? stops.find(s => s >= y - slack) : stops.findLast(s => s <= y + slack);
  if (next !== undefined && Math.abs(next - y) > 1) scrollToY(next);
};

/* ---------- Enlaces internos ---------- */
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="#"]'), target = a && $(a.getAttribute("href"));
  if (!target) return;
  e.preventDefault();
  if (a.classList.contains("skip")) { target.tabIndex = -1; target.focus({ preventScroll: true }); return; }
  if (os()) return openApp(target.id, a);
  history.replaceState(null, "", a.hash);
  scrollToY(Math.min(target.getBoundingClientRect().top + scrollY, maxScroll), { duration: 1.3 });
});

/* ---------- Celular: inicio con iconos y cada sección como una app ---------- */
const HOME = "inicio", ids = sections.map(s => s.id).filter(id => id !== HOME);
const appLinks = $$(".apps a"), nameOf = id => $("span", appLinks[ids.indexOf(id)]).textContent;

// Iconos: el mismo polvo de luz que forma las figuras
const glyphs = {
  proyectos: "M20 26h60v40H20zM50 66v14M34 80h32",
  "sobre-mi": "M65 36a15 15 0 1 1-30 0a15 15 0 1 1 30 0M23 82a27 27 0 0 1 54 0",
  habilidades: "M34 30L14 50l20 20M66 30l20 20l-20 20M57 24L43 76",
  servicios: "M50 16l36 18l-36 18l-36-18zM14 50l36 18l36-18M14 66l36 18l36-18",
  formacion: "M50 24l38 18l-38 18l-38-18zM28 51v19l22 9l22-9V51M88 42v24",
  contacto: "M18 24h64v42H46L30 82V66H18z"
};
const ICON = 192, DOTS = 780, INKS = ["rgba(255,205,130,.72)", "#ffd592", "#fff"];
const icons = {};
// Cada punto guarda su sitio (x, y), su tamaño y su propio ritmo; van ordenados por color
const iconDots = id => {
  if (icons[id]) return icons[id];
  const s = document.createElement("canvas"), g = s.getContext("2d", { willReadFrequently: true }), r = Math.random;
  s.width = s.height = 100;
  g.lineWidth = 7; g.lineCap = g.lineJoin = "round"; g.stroke(new Path2D(glyphs[id]));
  const px = g.getImageData(0, 0, 100, 100).data, hit = [], p = new Float32Array(DOTS * 5);
  for (let i = 0; i < 1e4; i++) if (px[i * 4 + 3] > 128) hit.push(i);
  for (let n = 0; n < DOTS; n++) {
    const i = hit[r() * hit.length | 0];
    p.set([16 + (i % 100 + r()) * 1.6, 16 + ((i / 100 | 0) + r()) * 1.6, 1.7 + r() * 1.9, r() * 6.283, r()], n * 5);
  }
  return icons[id] = p;
};
const drawIcon = (cv, id, t = 0) => {
  const p = iconDots(id), c = cv.pen || (cv.pen = cv.getContext("2d")), shine = (t * .16 % 1) * 420 - 110;
  if (cv.width !== ICON) cv.width = cv.height = ICON; else c.clearRect(0, 0, ICON, ICON);
  for (let k = 0, n = 0; k < 3; k++) {
    c.fillStyle = INKS[k];
    for (const end = DOTS * [.34, .74, 1][k] | 0; n < end; n++) {
      const j = n * 5, a = p[j + 3], q = p[j + 4];
      let x = p[j], y = p[j + 1], s = p[j + 2];
      const glow = Math.abs(x + y * .35 - shine);
      x += Math.sin(t * (1 + q) + a) * (.8 + 1.8 * q * q) + Math.cos(y * .05 - t * 1.8) * 1.5;
      y += Math.cos(t * (1.1 + q) + a * 1.7) * (.8 + 1.8 * q * q) + Math.sin(x * .05 + t * 2) * 1.5;
      if (n % 8 === 0) { // chispas: se desprenden, suben y se apagan
        const life = (t * (.2 + .22 * q) + a) % 1, far = life * Math.sqrt(life);
        x += (Math.cos(a) * 20 + Math.sin(t * 1.6 + a) * 5) * far; y += (Math.sin(a) * 14 - 20) * far;
        s *= 1.25 * (1 - life);
      }
      if (glow < 26) s *= 1.5 - glow / 52;
      c.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
};
// Solo se mueven los que se ven, por turnos: la mitad en un cuadro y la otra mitad en el siguiente
let iconAt = 0, iconTurn = 0;
const liveIcons = now => {
  if (now - iconAt < [15, 24, 40][quality]) return;
  iconAt = now; iconTurn ^= 1;
  if (app === HOME) return appLinks.forEach((a, i) => { if (i % 2 === iconTurn) drawIcon(a.pic || (a.pic = $("canvas", a)), ids[i], time); });
  if (iconTurn) return drawIcon(hereIcon, app, time);
  const n = nexts[ids.indexOf(app)], pic = n.to !== HOME && $("canvas", n.a);
  if (pic && pic.getBoundingClientRect().top < vh) drawIcon(pic, n.to, time);
};

const root = document.documentElement, here = $(".here"), hereIcon = $(".here-icon"), nexts = [];
const veil = document.createElement("div"), splash = document.createElement("canvas");
veil.className = "veil"; splash.className = "splash"; veil.hidden = splash.hidden = true;
let app = HOME, moving = false, fromEl = null;
const os = () => root.classList.contains("os");
const wanted = () => ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : HOME;

// Al final de cada sección, el paso a la siguiente
const buildApps = () => {
  if (nexts.length) return;
  document.body.append(veil, splash);
  appLinks.forEach((a, i) => { drawIcon($("canvas", a), ids[i]); });
  ids.forEach((id, i) => {
    const to = ids[i + 1] || HOME, a = document.createElement("a");
    a.className = "next on-top"; a.href = "#" + to;
    a.innerHTML = "<span></span><strong></strong>";
    if (to !== HOME) { const cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); drawIcon(cv, to); a.append(cv); }
    const foot = $("footer", $("#" + id)); foot ? foot.before(a) : $("#" + id).append(a);
    nexts.push({ a, to });
  });
};
const nameApps = () => {
  nexts.forEach(({ a, to }) => {
    a.children[0].textContent = to === HOME ? (lang === "es" ? "Volver al" : "Back to") : (lang === "es" ? "Siguiente" : "Next");
    a.children[1].textContent = to === HOME ? (lang === "es" ? "Inicio" : "Home") : nameOf(to);
  });
  if (app !== HOME) here.textContent = nameOf(app);
};

const show = id => {
  app = root.dataset.app = id;
  if (viewer.open) viewer.close();
  if (id !== HOME) { drawIcon(hereIcon, id, time); here.textContent = nameOf(id); }
  scrollTo({ top: 0, behavior: "instant" });
  flowAt = 0;
  remeasure();
};
const play = (el, frames, duration, easing = "cubic-bezier(.3,0,.1,1)") => el.animate(frames, { duration, easing, fill: "both" });
const paintDone = () => new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 250); });

// La sección crece desde su icono hasta llenar la pantalla; al cerrar, vuelve a él
const turn = async id => {
  const opening = id !== HOME, tint = opening ? id : app, home = appLinks[ids.indexOf(tint)];
  const w = innerWidth, h = innerHeight, side = Math.max(w, h) * 1.5;
  const spot = el => { const r = el.getBoundingClientRect(); return `translate(${r.left + r.width / 2 - side / 2}px,${r.top + r.height / 2 - side / 2}px) scale(${Math.max(r.width, 40) / side})`; };
  const full = `translate(${(w - side) / 2}px,${(h - side) / 2}px) scale(1)`, size = 132;
  const small = el => { const r = el.getBoundingClientRect(); return `translate(${r.left + r.width / 2 - size / 2}px,${r.top + r.height / 2 - size / 2}px) scale(${Math.max(r.width, 40) / size})`; };
  const mid = `translate(${(w - size) / 2}px,${(h - size) / 2}px) scale(1)`;
  veil.style.cssText = `width:${side}px;height:${side}px`;
  drawIcon(splash, tint, time);
  const src = fromEl?.isConnected && $("canvas", fromEl) || $("canvas", home);
  const visible = src.getBoundingClientRect().width > 0, runs = [];
  if (opening) {
    const a = visible ? spot(src) : full.replace("scale(1)", "scale(.02)"), b = visible ? small(src) : mid.replace("scale(1)", "scale(.1)");
    veil.hidden = splash.hidden = false;
    runs.push(play(veil, [{ transform: a }, { transform: full }], 480), play(splash, [{ transform: b }, { transform: mid }], 480));
    if (app === HOME) runs.push(play(hero, [{ transform: "none", opacity: 1 }, { transform: "scale(.9)", opacity: 0 }], 360));
    await runs[0].finished;
    show(id);
    await paintDone();
    const out = [play(veil, [{ opacity: 1 }, { opacity: 0 }], 340, "ease-out"), play(splash, [{ transform: mid, opacity: 1 }, { transform: mid.replace("scale(1)", "scale(1.7)"), opacity: 0 }], 340, "ease-out")];
    await out[0].finished;
    runs.push(...out);
  } else {
    veil.hidden = splash.hidden = false;
    runs.push(play(veil, [{ transform: full, opacity: 0 }, { transform: full, opacity: 1 }], 170, "linear"), play(splash, [{ transform: mid, opacity: 0 }, { transform: mid, opacity: 1 }], 170, "linear"));
    await runs[0].finished;
    show(HOME);
    await paintDone();
    const icon = $("canvas", home);
    runs.push(play(veil, [{ transform: full }, { transform: spot(icon) }], 460), play(splash, [{ transform: mid }, { transform: small(icon) }], 460), play(hero, [{ transform: "scale(.9)", opacity: .2 }, { transform: "none", opacity: 1 }], 460));
    await runs[2].finished;
  }
  veil.hidden = splash.hidden = true;
  runs.forEach(r => r.cancel());
};

// La dirección de la página manda: así el botón o gesto de volver del teléfono también cierra la sección
const sync = async jump => {
  if (!os() || moving) return;
  moving = true;
  root.classList.add("turning");
  try {
    for (let id = wanted(); id !== app; id = wanted()) {
      const left = app;
      if (jump || reduced.matches) show(id); else await turn(id);
      const target = id === HOME ? appLinks[ids.indexOf(left)] : $("h2", $("#" + id));
      if (id !== HOME) target.tabIndex = -1;
      target?.focus({ preventScroll: true });
    }
  } finally { moving = false; fromEl = null; root.classList.remove("turning"); }
};
const openApp = (id, el) => {
  if (moving || id === app) return;
  fromEl = el;
  const go = to => to === HOME ? location.pathname + location.search : "#" + to;
  if (id === HOME && history.state?.home) return history.back(); // el inicio ya está justo detrás
  if (app === HOME) history.pushState({ home: true }, "", go(id)); else history.replaceState(history.state, "", go(id));
  sync();
};
addEventListener("popstate", e => sync(e.hasUAVisualTransition));
addEventListener("keydown", e => { if (e.key === "Escape" && !viewer.open && os() && app !== HOME) openApp(HOME); });

const setOs = () => {
  root.classList.toggle("os", small.matches);
  history.scrollRestoration = small.matches ? "manual" : "auto";
  if (small.matches) { buildApps(); nameApps(); show(wanted()); }
  else { app = HOME; delete root.dataset.app; remeasure(); $("#" + wanted()).scrollIntoView({ behavior: "instant" }); }
};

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
  if (!e.isIntersecting || e.intersectionRatio < .35 && !e.target.matches(".wallet")) return;
  e.target.classList.add("in"); seen.unobserve(e.target);
  if (e.target === photo && !reduced.matches) revealPhoto();
}), { threshold: [.02, .35] });
[...$$(".stretch"), ...(touch ? $$(".screens") : []), statement, photo, $(".wallet")].forEach(el => seen.observe(el));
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

/* ---------- Formación: billetera de certificados ---------- */
const passes = $$(".wallet li"), holo = $(".holo"), docBtn = $(".doc"), sheet = $(".sheet"), sheetImg = $("img", sheet), viewer = $(".viewer"), viewerImg = $("img", viewer);
const passBtn = li => $("button", li), docSrc = b => `Images/certificado-${b.dataset.doc}.webp`;
let pass = passes[0], flip = 0;
const nameDoc = () => {
  const name = $("span", passBtn(pass)).textContent;
  docBtn.setAttribute("aria-label", (lang === "es" ? "Ampliar certificado: " : "Enlarge certificate: ") + name);
  viewerImg.alt = (lang === "es" ? "Certificado: " : "Certificate: ") + name;
};
const openPass = async li => {
  // En pantallas bajas el certificado puede haber quedado arriba: vuelve a la vista
  const r = holo.getBoundingClientRect(), bar = os() ? 64 : 0;
  if (os() && r.top < bar) scrollToY(scrollY + r.top - bar - 8);
  if (li === pass) return;
  pass = li;
  passes.forEach(o => { o.classList.toggle("open", o === li); passBtn(o).setAttribute("aria-expanded", o === li); });
  nameDoc();
  const n = ++flip, b = passBtn(li), next = new Image();
  next.src = docSrc(b);
  const spin = (a, z, easing) => sheet.animate([{ transform: `rotateY(${a}deg) scale(${a ? .86 : 1})` }, { transform: `rotateY(${z}deg) scale(${z ? .86 : 1})` }], { duration: 260, easing, fill: "both" });
  if (!reduced.matches) window.swarm?.burst(time);
  // Gira de canto, cambia de documento y termina el giro
  const out = reduced.matches ? null : spin(0, 90, "ease-in");
  await Promise.all([out?.finished, next.decode().catch(() => {})]);
  if (n !== flip) return out?.cancel();
  sheetImg.src = next.src; sheetImg.width = b.dataset.w; sheetImg.height = b.dataset.h;
  sheet.style.setProperty("--ar", b.dataset.w / b.dataset.h);
  if (!out) return;
  const back = spin(-90, 0, "cubic-bezier(.2,.8,.3,1)");
  out.cancel();
  back.finished.then(() => back.cancel(), () => {});
};
passes.forEach(li => passBtn(li).addEventListener("click", () => openPass(li)));
docBtn.addEventListener("click", () => { viewerImg.src = docSrc(passBtn(pass)); viewer.showModal(); lenis?.stop(); });
viewer.addEventListener("click", e => { if (e.target !== viewerImg) viewer.close(); });
viewer.addEventListener("close", () => lenis?.start());

/* ---------- Un solo ciclo para todo: desplazamiento, página y gráficos ---------- */
const navLinks = $$('#menu > a'), navTargets = navLinks.map(a => $(a.getAttribute("href")));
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
  }
};
let skillsRun = 0;

// Si el equipo no alcanza a dibujar a buen ritmo, baja el detalle por su cuenta
let quality = 0, slow = 0, warm = 0;
const watch = ms => {
  if (++warm < 40 || quality > 1 || ms > 200) return;
  slow = ms > (calm ? 40 : 21) ? slow + 1 : Math.max(0, slow - .5);
  if (slow > 24) { quality++; slow = 0; warm = 0; window.swarm?.setQuality(quality); sizeFlow(); }
};

let lastY = -1;
const frame = now => {
  requestAnimationFrame(frame);
  const ms = now - last, dt = Math.min(ms / 1000, .05); last = now;
  const still = reduced.matches;
  if (!still) time += dt;
  lenis?.raf(now); settle(now);
  const y = scrollY, mid = y + vh / 2;
  if (os() && !still && !moving) liveIcons(now);
  if (!window.swarm) { if (flow && os()) drawFlow(now); if (y !== lastY) { updatePage(y); lastY = y; } return; }
  watch(ms);

  // Figura más cercana al centro de la pantalla
  let best = marks[0], score = Infinity;
  for (const m of marks) {
    const s = Math.max(m.top - mid, mid - m.top - m.h, 0) * 10 + Math.abs(m.top + m.h / 2 - mid) * .01;
    if (s < score) { score = s; best = m; }
  }
  const heroAmt = os() ? +(app === HOME) : clamp(1.15 - y / (vh * .85));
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
  }, os());
  if (flow && os()) drawFlow(now);
  if (y !== lastY) { updatePage(y); lastY = y; }
};

/* ---------- Idioma ---------- */
const texts = $$("[data-en]").map(el => ({ el, es: el.textContent, en: el.dataset.en }));
const langBtn = $(".lang"), titles = { es: document.title, en: "Josué Ramírez, web developer" };
const labels = $$("[data-en-label]");
const attrs = [...$$("[data-en-alt]").map(i => [i, "alt", i.alt, i.dataset.enAlt]), ...labels.map(el => [el, "aria-label", el.getAttribute("aria-label"), el.dataset.enLabel])];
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
  nameApps();
  nameDoc();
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
if (small.matches) setOs(); else remeasure();
small.addEventListener("change", setOs);
if (!sticky) setStep(0);
new ResizeObserver(remeasure).observe(document.body);
addEventListener("resize", () => { if (!touch || document.documentElement.clientWidth !== vw) remeasure(); });
document.fonts?.ready.then(remeasure);
requestAnimationFrame(t => { last = t; frame(t); });
// Las figuras y capturas se preparan en ratos libres para que no frenen al llegar a ellas
addEventListener("load", () => {
  const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  const jobs = [...(window.swarm?.shapes || []).map(k => () => window.swarm?.prepare(k)), ...$$(".screens img, .sheet img").map(i => () => { i.loading = "eager"; i.decode?.().catch(() => {}); })];
  const run = () => { const j = jobs.shift(); if (j) { j(); idle(run); } };
  setTimeout(() => idle(run), touch ? 100 : 1200);
});
