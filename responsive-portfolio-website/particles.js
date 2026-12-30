// Enjambre de partículas (WebGL). Pasa de una forma a otra según la sección.
(() => {
  const canvas = document.getElementById("swarm");
  const calm = document.documentElement.classList.contains("calm"); // el fondo va aparte, en imágenes
  const gl = canvas.getContext("webgl", { alpha: calm, antialias: false, depth: false, powerPreference: "high-performance" });
  const D = window.SWARM_DATA;
  if (!gl || !D) { document.documentElement.classList.add("no-swarm"); window.swarm = null; return; }

  /* ---------- Formas: x, y, z centrados; s = tamaño relativo; t = tono ---------- */
  // El retrato llega como un mapa de luz (0 = fuera de la figura) y aquí se convierte en una
  // cuadrícula completa con los puntos que cada equipo puede mover, sin huecos
  const lite = matchMedia("(pointer: coarse)").matches;
  const light = Uint8Array.from(atob(D.face), c => c.charCodeAt(0)), mw = D.faceW, mh = light.length / mw, ratio = D.faceRatio;
  const facePoints = [];
  const inside = light.reduce((n, v) => n + (v > 0), 0) / light.length;
  const step = Math.sqrt(ratio * inside / ((lite ? 27000 : 36000) * .88));
  for (let y = step / 2, row = 0; y < 1; y += step * .88, row++) for (let x = step / 2 + (row % 2) * step / 2; x < ratio; x += step) {
    const u = x / ratio, fx = Math.min(mw - 1.01, Math.max(0, u * mw - .5)), fy = Math.min(mh - 1.01, Math.max(0, y * mh - .5)), a = fx | 0, b = fy | 0, k = b * mw + a;
    if (!light[(y * mh | 0) * mw + (u * mw | 0)]) continue;
    if (Math.random() > Math.min(1, (1 - y) / .17, u / .12, (1 - u) / .12)) continue; // el traje se deshace en los bordes
    const px = fx - a, py = fy - b, q = i => light[i] || light[k] || light[k + 1];
    const t = ((q(k) * (1 - px) + q(k + 1) * px) * (1 - py) + (q(k + mw) * (1 - px) + q(k + mw + 1) * px) * py - 1) / 254;
    const X = u * 1066 - 545, Y = y * 1168 - 478; // volumen de la cabeza y la nariz
    const z = Math.min(1.2, Math.sqrt(Math.max(0, 1 - (X / 430) ** 2 - (Y / 690) ** 2)) + .16 * Math.exp(-(((X + 10) / 68) ** 2) - ((Y - 30) / 105) ** 2)) / 1.2;
    facePoints.push([x - ratio / 2, y - .5, (z - .5) * .5, .4 + .66 * Math.pow(Math.max(0, t), .7), Math.max(0, t)]);
  }
  for (let i = facePoints.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [facePoints[i], facePoints[j]] = [facePoints[j], facePoints[i]]; }
  // La cara usa todos los puntos; las demás figuras, solo los primeros
  const N = facePoints.length, FEW = Math.min(N, lite ? 12500 : 17000);
  const make = (w, h, dot, fill, opt = {}) => {
    const p = new Float32Array(N * 5);
    for (let i = 0, few = opt.alive ? N : FEW; i < few; i++) p.set(fill(i), i * 5);
    if (!opt.alive) for (let i = FEW; i < N; i += FEW) p.copyWithin(i * 5, 0, Math.min(FEW, N - i) * 5);
    return { w, h, dot, p, sway: 0, ...opt }; // sin balanceo: las figuras se quedan en su lugar
  };
  const R = Math.random;
  const gauss = () => (R() + R() + R() - 1.5) / 1.5;

  const builders = {
    face: () => make(ratio, 1, step, i => facePoints[i], { sway: .26, alive: true }),

    // Borde de la foto que se deshace hacia afuera
    // (x = lugar en el borde, y = edad, z = velocidad; el movimiento lo hace la tarjeta gráfica)
    frame: () => make(1, 1, .006, () => [R(), R(), R(), .5 + R() * .9, 0], { stretch: true, frame: true, sway: 0, fixedDot: 2.7 }),

    // Proyector de los certificados: anillos en la base y un haz que sube y se abre
    beam: () => make(1, 1, .02, i => {
      const a = R() * Math.PI * 2, base = i % 10 < 5, up = Math.pow(R(), 1.5);
      const r = base ? [.17, .3, .3, .44][i / 10 % 4 | 0] + gauss() * .008 : (.2 + .28 * up) + gauss() * .02;
      const y = base ? .4 + gauss() * .004 : .4 - .82 * up;
      return [Math.cos(a) * r, y, Math.sin(a) * r, base ? .55 + R() * .6 : (.8 - .5 * up) * (.5 + R() * .6), base ? .75 + R() * .25 : Math.max(0, .85 - up)];
    }, { stretch: true, fixedDot: 2.4, tilt: .2 }),

    map: () => {
      const poly = D.map, c = document.createElement("canvas").getContext("2d"), path = new Path2D();
      poly.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](x * 1000, y * 1000));
      return make(1, .67, .0062, i => {
        let x, y;
        if (i % 6 === 0) { const j = R() * (poly.length - 1) | 0, f = R(), a = poly[j], b = poly[j + 1]; x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f; }
        else do { x = R(); y = R() * .67; } while (!c.isPointInPath(path, x * 1000, y * 1000));
        const d = Math.hypot(x - .565, y - .418);
        return [x - .5, y - .335, 0, .45 + R() * .5, Math.max(0, 1 - d * 5)];
      });
    }
  };

  // Formas dibujadas en un canvas de 400x400. Blanco = tono ámbar, negro = tono azul.
  const drawn = (draw, opt = {}) => () => {
    const c = document.createElement("canvas"); c.width = c.height = 400;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.lineWidth = 16; g.lineCap = g.lineJoin = "round";
    draw(g, w => { g.strokeStyle = g.fillStyle = w ? "#fff" : "#000"; });
    const px = g.getImageData(0, 0, 400, 400).data, hit = [];
    for (let i = 0; i < 160000; i++) if (px[i * 4 + 3] > 128) hit.push(i);
    return make(1, 1, .0065, () => {
      const i = hit[R() * hit.length | 0];
      return [((i % 400) + R()) / 400 - .5, ((i / 400 | 0) + R()) / 400 - .5, gauss() * .07, .45 + R() * .65, Math.min(1, Math.max(0, px[i * 4] / 255 * .8 + .1 + gauss() * .12))];
    }, opt);
  };
  const line = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y)); g.stroke(); };
  const mirror = (g, f) => { f(); g.save(); g.translate(400, 0); g.scale(-1, 1); f(); g.restore(); };
  const around = { stretch: true, sway: 0, fixedDot: 2.8 };

  Object.assign(builders, {
    tag: drawn((g, ink) => { ink(1); g.lineWidth = 12; mirror(g, () => line(g, [50, 90], [10, 200], [50, 310])); }, around),
    brace: drawn((g, ink) => { ink(1); g.lineWidth = 12; mirror(g, () => { g.beginPath(); g.moveTo(54, 50); g.bezierCurveTo(12, 50, 48, 200, 10, 200); g.bezierCurveTo(48, 200, 12, 350, 54, 350); g.stroke(); }); }, around),
    paren: drawn((g, ink) => { ink(1); g.lineWidth = 12; mirror(g, () => { g.beginPath(); g.moveTo(52, 40); g.quadraticCurveTo(-20, 200, 52, 360); g.stroke(); }); }, around),

    dial: drawn((g, ink) => {
      ink(0); g.lineWidth = 7;
      for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18, r = i % 3 ? 176 : 164; line(g, [200 + Math.cos(a) * r, 200 + Math.sin(a) * r], [200 + Math.cos(a) * 190, 200 + Math.sin(a) * 190]); }
      ink(1); g.lineWidth = 24; g.beginPath(); g.arc(200, 200, 132, -Math.PI / 2, Math.PI * .75); g.stroke();
      ink(0); g.lineWidth = 14; line(g, [140, 235], [180, 195], [210, 215], [262, 160]);
    }),
    bottle: drawn((g, ink) => { ink(0); g.strokeRect(95, 150, 210, 210); line(g, [165, 150], [165, 112], [235, 112], [235, 150]); ink(1); g.fillRect(150, 40, 100, 58); g.fillRect(120, 250, 160, 86); }),
    hanger: drawn((g, ink) => { ink(1); g.beginPath(); g.arc(200, 92, 38, Math.PI, Math.PI * 2.45); g.stroke(); line(g, [206, 130], [200, 172]); ink(0); g.lineWidth = 20; line(g, [200, 172], [365, 290], [350, 315], [50, 315], [35, 290], [200, 172]); }),

    screen: drawn((g, ink) => { ink(0); g.strokeRect(40, 70, 320, 210); line(g, [200, 280], [200, 340]); line(g, [130, 340], [270, 340]); ink(1); line(g, [150, 135], [105, 175], [150, 215]); line(g, [250, 135], [295, 175], [250, 215]); line(g, [218, 125], [182, 225]); }),
    pen: drawn((g, ink) => { ink(0); line(g, [200, 40], [300, 190], [250, 300], [150, 300], [100, 190], [200, 40]); line(g, [200, 50], [200, 180]); ink(1); g.beginPath(); g.arc(200, 200, 26, 0, 7); g.fill(); g.fillRect(140, 325, 120, 40); }),
    chart: drawn((g, ink) => { ink(0); [[60, 90], [140, 140], [220, 120], [300, 210]].forEach(([x, h]) => g.fillRect(x, 350 - h, 46, h)); ink(1); line(g, [60, 200], [160, 140], [235, 165], [340, 55]); line(g, [275, 50], [343, 50], [343, 118]); }),
    icons: drawn((g, ink) => { ink(0); g.strokeRect(55, 55, 115, 115); g.beginPath(); g.arc(288, 288, 60, 0, 7); g.stroke(); ink(1); line(g, [288, 50], [350, 170], [226, 170], [288, 50]); line(g, [112, 228], [112, 348]); line(g, [52, 288], [172, 288]); }),
    search: drawn((g, ink) => { ink(0); g.lineWidth = 20; g.beginPath(); g.arc(170, 170, 115, 0, 7); g.stroke(); ink(1); g.lineWidth = 34; line(g, [262, 262], [350, 350]); g.lineWidth = 16; line(g, [115, 200], [155, 160], [185, 185], [228, 130]); })
  });
  const cache = {};

  /* ---------- WebGL: la posición de cada partícula se calcula en la tarjeta gráfica ---------- */
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const cache = {};
    return { p, u: n => cache[n] !== undefined ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)), a: n => gl.getAttribLocation(p, n) };
  };
  const FS = `precision mediump float;uniform vec3 lo,hi;varying float vt,va,vh,vw;
    void main(){float r=length(gl_PointCoord-.5);float k=(1.-smoothstep(.34,.5,r))*va;vec3 c=mix(mix(lo,hi,vt),vec3(.86,.44,.26),vw);gl_FragColor=vec4(mix(c,vec3(1.,.95,.84),vh)*k,k);}`;

  const main = program(`precision highp float;
    attribute vec3 aP,bP; attribute vec2 aQ,bQ; attribute vec4 rnd;
    uniform vec4 aR,bR,aM,bM; uniform vec2 kind,view,mouse,alive,drift; uniform float T,prog,burst,dpr,shine,mamt;
    varying float vt,va,vh,vw;
    // Devuelve x, y, tamaño y tono en píxeles de pantalla
    vec4 place(vec3 p, vec2 q, vec4 R, vec4 M, float k){
      if (k > 1.5) return vec4(p.xy + R.xy, q);
      if (k > .5) { // marco: las partículas recorren el borde y se desprenden sin parar
        float u = fract(p.x + T * (.012 + .022 * p.z)), a = u * 4., sd = floor(a), s = fract(a) - .5;
        float life = fract(p.y + T * (.05 + .08 * p.z));
        float o = pow(life, 2.2) * (.11 + .07 * sin(u * 25.13 + T * 1.1) + .04 * sin(u * 62.8 - T * 1.7));
        s *= 1. + 2. * o;
        vec2 e = sd < .5 ? vec2(s, -.5 - o) : sd < 1.5 ? vec2(.5 + o, s) : sd < 2.5 ? vec2(-s, .5 + o) : vec2(-.5 - o, -s);
        return vec4(R.xy + e * R.zw, q.x * M.w * (1.15 - life) * smoothstep(0., .06, life), clamp(1. - life * 1.4, 0., 1.));
      }
      float X = p.x * R.z, Z = p.z * R.z, zr = Z * M.x - X * M.y, f = 3. * R.z / (3. * R.z - zr);
      return vec4(R.xy + vec2((X * M.x + Z * M.y) * f, (p.y * R.w + zr * M.z) * f), q.x * M.w * f, q.y);
    }
    void main(){
      vec4 A = place(aP, aQ, aR, aM, kind.x), B = place(bP, bQ, bR, bM, kind.y);
      float e = clamp(prog * 1.55 - rnd.x * .55, 0., 1.);
      e = e * e * e * (e * (e * 6. - 15.) + 10.);
      vec4 S = mix(A, B, e);
      float portrait = mix(alive.x, alive.y, e), calmly = 1. - .8 * portrait; // la cara apenas tiembla, para que se lean los ojos y la boca
      float mid = e * (1. - e) * 4.;
      vec2 dir = vec2(cos(rnd.w * 6.283), sin(rnd.w * 6.283));
      S.xy += mid * (dir * (30. + 130. * rnd.y) + vec2(sin(S.y * .012 + rnd.z * 3.), cos(S.x * .012)) * 40.);
      S.xy += vec2(sin(T * 1.3 + rnd.x * 6.283), cos(T * 1.1 + rnd.y * 6.283)) * .28 * portrait;
      // Celular: cada partícula ronda su sitio, una onda recorre la figura y algunas saltan como chispas
      float w = mix(drift.x, drift.y, e);
      if (w > 0.) {
        S.xy += w * vec2(sin(T * (.9 + rnd.y) + rnd.x * 6.283), cos(T * (.8 + rnd.x) + rnd.y * 6.283)) * (.8 + 2.4 * rnd.z * rnd.z) * calmly;
        S.xy += w * vec2(cos(S.y * .035 - T * 1.7), sin(S.x * .035 + T * 1.9)) * 2.2 * calmly;
        float life = fract(T * (.16 + .2 * rnd.z) + rnd.x), spark = step(1. - .16 * w * (1. - .55 * portrait), rnd.y);
        S.xy += spark * (dir * 46. + vec2(sin(T * 1.5 + rnd.w * 20.) * 10., -34.)) * pow(life, 1.5);
        S.z *= mix(1., 1.25 * (1. - life) * smoothstep(0., .08, life), spark);
      }
      vec2 d = S.xy - mouse; float l = length(d) + .001;
      S.xy += d / l * smoothstep(95., 0., l) * 42. * mamt;
      S.xy += dir * burst * (60. + 330. * rnd.z);
      float band = fract(T * .14) * 2.4 - .7; // destello que recorre la figura
      float g = exp(-pow(((S.x - bR.x) / bR.z + (S.y - bR.y) / bR.w * .35 - band + .5) * 9., 2.)) * shine * e;
      gl_Position = vec4(S.x / view.x * 2. - 1., 1. - S.y / view.y * 2., 0., 1.);
      gl_PointSize = max(S.z * (1. + .55 * g) * dpr, 1.);
      vt = clamp(S.w + g * mix(.45, .15, portrait), 0., 1.); vw = portrait * smoothstep(.1, .3, vt) * (1. - smoothstep(.38, .8, vt)) * .85; // sombra azul, medio tono cobrizo, luz dorada
      vt = mix(vt, smoothstep(.1, .62, vt), portrait);
      va = mix(1., .72 + .28 * smoothstep(0., .5, S.w), portrait); vh = portrait * smoothstep(.7, 1., S.w) * .75;
    }`, FS);

  // Anillo que orbita la cabeza en la portada
  const RING = 5200;
  const ring = program(`precision highp float; attribute vec4 q; uniform vec2 view; uniform vec3 c; uniform float T,dpr,amt; uniform vec3 trail[10]; varying float vt,va,vh,vw;
    void main(){
      vh = vw = 0.;
      float a = q.x + T * (.16 + .16 * (1.6 - q.y)), r = q.y * c.z;
      vec3 p = vec3(cos(a) * r, q.z * c.z, sin(a) * r);
      float tl = .3, ro = -.3 + sin(T * .2) * .06;
      vec2 s = vec2(p.x, p.y * cos(tl) + p.z * sin(tl));
      float z = p.z * cos(tl);
      s = mat2(cos(ro), sin(ro), -sin(ro), cos(ro)) * s;
      float f = 3.4 * c.z / (3.4 * c.z - z);
      vec2 S = c.xy + s * f;
      vec2 h = (S - c.xy) / c.z * vec2(1.62, 1.);
      // El rastro del mouse empuja las partículas; vuelven a su órbita cuando el rastro se apaga
      vec2 push = vec2(0.); float loose = 0.;
      for (int i = 0; i < 10; i++) {
        vec2 d = S - trail[i].xy; float l = length(d) + .001, k = smoothstep(c.z * .5, 0., l) * trail[i].z;
        push += d / l * k; loose = max(loose, k);
      }
      float turn = q.w * 57. + q.x * 9.;
      S += (push / (1. + .35 * length(push)) * (.35 + .9 * fract(q.w * 91.)) + vec2(cos(turn), sin(turn)) * loose * (.15 + .6 * fract(q.w * 37.))) * c.z * .55;
      va = amt * (z < 0. && dot(h, h) < 1. ? 0. : clamp(.55 + z / c.z * .45, .16, 1.)) * (.6 + .4 * sin(T * 2. + q.w * 40.));
      vt = smoothstep(1.35, .95, q.y);
      gl_Position = va < .01 ? vec4(3.) : vec4(S.x / view.x * 2. - 1., 1. - S.y / view.y * 2., 0., 1.);
      gl_PointSize = max((.8 + q.w * 1.9) * f * dpr, 1.);
    }`, FS);

  const backdrop = window.createBackdrop(gl);
  const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const rnd = new Float32Array(N * 4).map(R), rndBuf = buffer(rnd);
  const ringBuf = buffer(new Float32Array(RING * 4).map((_, i) => {
    const k = i % 4;
    return k === 0 ? R() * Math.PI * 2 : k === 1 ? (R() < .3 ? 1.0 + gauss() * .015 : 1.06 + R() * R() * .42) : k === 2 ? gauss() * .018 : R();
  }));
  const shape = k => {
    const s = cache[k] || (cache[k] = builders[k]());
    if (!s.buf) s.buf = buffer(s.p);
    return s;
  };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let W = 1, H = 1, dpr = 1, level = 0, fine = false;
  const resize = (w, h) => {
    W = w; H = h; dpr = Math.min(devicePixelRatio || 1, (fine ? [2.6, 2, 1.5] : [1.5, 1, 1])[level]);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  /* ---------- Estado de la transformación ---------- */
  const palettes = {
    night: [[.27, .38, 1], [1, .77, .42]],
    cobalt: [[.6, .67, 1], [1, .84, .55]],
    amber: [[.03, .045, .18], [.125, .21, .9]]
  };
  const lo = [...palettes.night[0]], hi = [...palettes.night[1]];
  // Inicio: polvo repartido por la pantalla
  const dust = { w: 1, h: 1, dot: 1, stretch: true, sway: 0, fixedDot: 1.6, p: new Float32Array(N * 5).map((_, i) => i % 5 === 2 ? 0 : i % 5 < 2 ? (R() - .5) * 1.3 : R()) };
  dust.buf = buffer(dust.p);
  const frozen = { p: new Float32Array(N * 5), buf: gl.createBuffer(), snapshot: true, y: 0 };
  let from = { S: dust, el: null }, to = null, start = 0, length = 2.1, ax = 0, ay = 0, burstAt = -9, mamt = 0, M = 0, moving = true, lively = false, resting = false, lastKey = "";
  const mouse = { x: -999, y: -999, nx: 0, ny: 0, on: 0 };

  const pose = (o, scroll, T) => {
    const S = o.S;
    if (S.snapshot) return { R: [0, S.y - scroll, 1, 1], M: [1, 0, 0, 1], k: 2 };
    const r = o.el ? o.el.getBoundingClientRect() : { left: 0, top: -M, width: W, height: H };
    // Si su sección se cerró ya no tiene medida: sale desde donde estaba, o desde el centro
    if (!r.width) return o.pose || { R: [W / 2, H / 2, 1, 1], M: [1, 0, 0, 1.6], k: 0 };
    const fit = Math.min(r.width / S.w, r.height / S.h);
    // En el celular las figuras giran un poco sobre sí mismas; el proyector, por completo y en todos los equipos
    const turn = S.tilt ? (resting ? 0 : T * .35) : !lively ? 0 : S.stretch || S.w !== S.h ? 0 : Math.sin(T * .9) * .42;
    const ang = S.alive && lively ? 0 : S.sway * (ax * 2 + Math.sin(T / 2.6) * .3) + turn; // en el celular la cara mira siempre de frente
    return o.pose = {
      R: [r.left + r.width / 2, r.top + M + r.height / 2, S.stretch ? r.width : fit, S.stretch ? r.height : fit],
      M: [Math.cos(ang), Math.sin(ang), S.tilt || ay * S.sway, S.fixedDot || Math.max(S.alive ? .7 : 1.6, S.dot * fit * (S.alive ? 1.08 : 1.02))],
      k: S.frame ? 1 : 0
    };
  };

  // Si cambian de forma a mitad de camino, se congela dónde va cada partícula y sigue desde ahí
  const fr = v => v - Math.floor(v), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const place = (P, j, o, T, out) => {
    const { R: r, M, k } = o, x = P[j], y = P[j + 1], z = P[j + 2], s = P[j + 3], t = P[j + 4];
    if (k === 2) { out[0] = x + r[0]; out[1] = y + r[1]; out[2] = s; out[3] = t; return; }
    if (k === 1) {
      const u = fr(x + T * (.012 + .022 * z)), a = u * 4, sd = Math.floor(a), life = fr(y + T * (.05 + .08 * z));
      const q = Math.pow(life, 2.2) * (.11 + .07 * Math.sin(u * 25.13 + T * 1.1) + .04 * Math.sin(u * 62.8 - T * 1.7)), e = (a - sd - .5) * (1 + 2 * q);
      out[0] = r[0] + (sd === 0 ? e : sd === 1 ? .5 + q : sd === 2 ? -e : -.5 - q) * r[2];
      out[1] = r[1] + (sd === 0 ? -.5 - q : sd === 1 ? e : sd === 2 ? .5 + q : -e) * r[3];
      out[2] = s * M[3] * (1.15 - life) * ss(0, .06, life); out[3] = Math.min(1, Math.max(0, 1 - life * 1.4)); return;
    }
    const X = x * r[2], Z = z * r[2], zr = Z * M[0] - X * M[1], f = 3 * r[2] / (3 * r[2] - zr);
    out[0] = r[0] + (X * M[0] + Z * M[1]) * f; out[1] = r[1] + (y * r[3] + zr * M[2]) * f; out[2] = s * M[3] * f; out[3] = t;
  };
  const freeze = (pa, pb, prog, scroll, T) => {
    const A = [0, 0, 0, 0], B = [0, 0, 0, 0], P = frozen.p === from.S.p ? new Float32Array(frozen.p) : from.S.p, Q = to.S.p, F = frozen.p;
    for (let i = 0; i < N; i++) {
      const j = i * 5, q = i * 4;
      place(P, j, pa, T, A); place(Q, j, pb, T, B);
      let e = Math.min(1, Math.max(0, prog * 1.55 - rnd[q] * .55)); e = e * e * e * (e * (e * 6 - 15) + 10);
      const m = e * (1 - e) * 4, w = rnd[q + 3] * 6.283, x = A[0] + (B[0] - A[0]) * e, y = A[1] + (B[1] - A[1]) * e, l = 30 + 130 * rnd[q + 1];
      F[j] = x + m * (Math.cos(w) * l + Math.sin(y * .012 + rnd[q + 2] * 3) * 40);
      F[j + 1] = y + m * (Math.sin(w) * l + Math.cos(x * .012) * 40);
      F[j + 2] = 0; F[j + 3] = A[2] + (B[2] - A[2]) * e; F[j + 4] = A[3] + (B[3] - A[3]) * e;
    }
    frozen.y = scroll;
    gl.bindBuffer(gl.ARRAY_BUFFER, frozen.buf); gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW);
    return { S: frozen, el: null };
  };

  const attr = (p, name, size, stride, off, buf) => {
    const l = p.a(name); if (l < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off);
  };

  // Aro de luz de la portada. En el celular va más ceñido a la cabeza para que quepa entero bajo la barra
  const low = matchMedia("(max-width: 1000px) and (max-height: 500px)");
  const halo = (h, top) => {
    const fs = Math.min(h.width / D.faceRatio, h.height) || 300, s = window.small.matches || low.matches;
    return { x: h.left + h.width / 2, y: top + h.height / 2 - fs * (s ? .045 : .1), r: fs * (s ? .43 : .47) };
  };
  const drift = S => !lively || S.frame || S.snapshot || S === dust ? 0 : S.alive ? .4 : 1;
  const TRAIL = 10, trail = new Float32Array(TRAIL * 3); let head = 0;
  window.swarm = {
    // sharp: el inicio del celular ocupa una sola pantalla, así que la cara puede ir a más resolución
    resize(w, h, sharp) { fine = !!sharp; resize(w, h); lastKey = ""; if (!calm) backdrop.resize(w, h); }, lite,
    // ¿Hay partículas viajando? Entonces el lienzo debe cubrir toda la pantalla
    get busy() { return moving; },
    paint(cv, o, heroEl) {
      const h = heroEl.getBoundingClientRect();
      o.face = halo(h, h.top + scrollY - o.top);
      backdrop.paint(cv, o);
    },
    mouse(x, y, on) {
      // Deja una marca cada pocos píxeles; cada marca se apaga sola
      const h = head * 3;
      if (on && Math.hypot(x - trail[h], y - trail[h + 1]) > 26) { head = (head + 1) % TRAIL; trail.set([x, y, 1], head * 3); }
      mouse.x = x; mouse.y = y; mouse.on = on; if (on) { mouse.nx = x / W - .5; mouse.ny = y / H - .5; } },
    burst(T) { burstAt = T; },
    prepare(k) { shape(k); },
    halo(el) { const h = el.getBoundingClientRect(); return halo(h, h.top); },
    shapes: Object.keys(builders),
    setQuality(q) { level = q; resize(W, H); lastKey = ""; if (!calm) backdrop.setScale((lite ? [.42, .3, .2] : [.5, .34, .22])[q]); },
    // scroll = punto de la página donde empieza el lienzo; margin = lo que falta de ahí a la pantalla
    draw(el, T, dt, scroll, margin, still, heroEl, heroAmt, bg, alive) {
      M = margin; lively = alive && !still; resting = still;
      ax += (mouse.nx - ax) * (1 - Math.exp(-dt * 4)); ay += (mouse.ny - ay) * (1 - Math.exp(-dt * 4));
      mamt += (mouse.on - mamt) * (1 - Math.exp(-dt * 6));
      for (let i = 0; i < TRAIL; i++) trail[i * 3 + 2] *= Math.exp(-dt * (i === head && mouse.on ? .5 : 1.5));
      const S = shape(el.dataset.shape);
      if (!to) { to = { S, el }; start = T; }
      let prog = still ? 1 : Math.min(1, (T - start) / length);
      let pa = pose(from, scroll, T), pb = pose(to, scroll, T);
      if (to.S !== S || to.el !== el) {
        from = prog >= 1 ? to : freeze(pa, pb, prog, scroll, T);
        to = { S, el }; start = T; length = 1.25; prog = still ? 1 : 0;
        pa = pose(from, scroll, T); pb = pose(to, scroll, T);
      }
      const pal = palettes[el.dataset.palette || "night"], c = still ? 1 : 1 - Math.exp(-dt * 6);
      for (let i = 0; i < 3; i++) { lo[i] += (pal[0][i] - lo[i]) * c; hi[i] += (pal[1][i] - hi[i]) * c; }

      moving = prog < 1;
      if (calm) {
        // Figura quieta: se deja como está y la tarjeta gráfica descansa
        const near = lo.every((v, i) => Math.abs(v - pal[0][i]) < .004 && Math.abs(hi[i] - pal[1][i]) < .004);
        const key = [scroll, W, H, ...pb.R.map(Math.round), ...(mamt > .01 ? [mouse.x, mouse.y + M, mamt.toFixed(2)] : [])].join();
        const calmFigure = !to.S.alive && !to.S.frame && !lively, box = to.el.getBoundingClientRect(), away = box.bottom < -120 || box.top > innerHeight + 120;
        const quiet = !moving && near && (calmFigure || away) && heroAmt <= .01 && T - burstAt > 3.1;
        if (quiet && key === lastKey) return;
        lastKey = quiet ? key : "";
      }

      const h = heroEl.getBoundingClientRect(), face = halo(h, h.top + M);
      if (calm) { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clear(gl.COLOR_BUFFER_BIT); } else { bg.face = face; backdrop.draw(bg); }
      const p = main; gl.useProgram(p.p);
      attr(p, "aP", 3, 20, 0, from.S.buf); attr(p, "aQ", 2, 20, 12, from.S.buf);
      attr(p, "bP", 3, 20, 0, to.S.buf); attr(p, "bQ", 2, 20, 12, to.S.buf); attr(p, "rnd", 4, 16, 0, rndBuf);
      gl.uniform4fv(p.u("aR"), pa.R); gl.uniform4fv(p.u("aM"), pa.M); gl.uniform4fv(p.u("bR"), pb.R); gl.uniform4fv(p.u("bM"), pb.M);
      gl.uniform2f(p.u("kind"), pa.k, pb.k); gl.uniform2f(p.u("alive"), from.S.alive ? 1 : 0, to.S.alive ? 1 : 0); gl.uniform2f(p.u("drift"), drift(from.S), drift(to.S)); gl.uniform2f(p.u("view"), W, H); gl.uniform2f(p.u("mouse"), mouse.x, mouse.y + M);
      const b = T - burstAt;
      gl.uniform1f(p.u("T"), T); gl.uniform1f(p.u("prog"), prog); gl.uniform1f(p.u("dpr"), dpr); gl.uniform1f(p.u("shine"), still || pb.k || !lively && (lite || calm) ? 0 : 1);
      gl.uniform1f(p.u("burst"), still || b > 3 ? 0 : b * Math.exp(-b * 4.5) * 9); gl.uniform1f(p.u("mamt"), still ? 0 : mamt);
      gl.uniform3fv(p.u("lo"), lo); gl.uniform3fv(p.u("hi"), hi);
      const rest = Math.max(from.S.alive || from.S.snapshot || from.S === dust && to.S.alive ? 1 - ss(.2, .95, prog) : 0, to.S.alive ? 1 : 0);
      gl.drawArrays(gl.POINTS, 0, Math.round(FEW + (N - FEW) * rest));

      if (heroAmt > .01) {
        const g = ring; gl.useProgram(g.p); attr(g, "q", 4, 16, 0, ringBuf);
        for (const n of ["bP", "aQ", "bQ", "rnd", "aP"]) { const l = main.a(n); if (l >= 0 && l !== g.a("q")) gl.disableVertexAttribArray(l); }
        gl.uniform3fv(g.u("trail[0]"), M ? trail.map((v, i) => i % 3 === 1 ? v + M : v) : trail); gl.uniform2f(g.u("view"), W, H); gl.uniform3f(g.u("c"), face.x, face.y, face.r); gl.uniform1f(g.u("T"), T); gl.uniform1f(g.u("dpr"), dpr);
        gl.uniform1f(g.u("amt"), heroAmt * (still ? 1 : Math.min(1, T / 2.4))); gl.uniform3fv(g.u("lo"), [.45, .4, 1]); gl.uniform3fv(g.u("hi"), [1, .74, .34]);
        gl.drawArrays(gl.POINTS, 0, lite ? RING / 2 : RING);
      }
    }
  };
  document.documentElement.classList.add("gl");
  canvas.addEventListener("webglcontextlost", () => { if (!calm) document.documentElement.classList.remove("gl"); document.documentElement.classList.add("no-swarm"); window.swarm = null; });
})();
