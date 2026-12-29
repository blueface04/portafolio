// Enjambre de partículas (WebGL). Cada partícula persigue su punto en la forma activa.
(() => {
  const canvas = document.getElementById("swarm");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const noop = { burst() {} };
  const D = window.SWARM_DATA;
  if (!gl || !D) { document.documentElement.classList.add("no-swarm"); window.swarm = noop; return; }

  /* ---------- Formas: x, y, z centrados; s = tamaño relativo; t = tono ---------- */
  const raw = Uint8Array.from(atob(D.face), c => c.charCodeAt(0));
  const N = raw.length / 6;
  const make = (w, h, dot, fill, opt = {}) => {
    const p = new Float32Array(N * 5);
    for (let i = 0; i < N; i++) p.set(fill(i), i * 5);
    return { w, h, dot, p, sway: .25, ...opt };
  };
  const R = Math.random;
  const gauss = () => (R() + R() + R() - 1.5) / 1.5;

  const xy = new Uint16Array(raw.buffer, 0, N * 2);
  const builders = {
    face: () => make(D.faceRatio, 1, 1 / 128, i => {
      const t = raw[N * 4 + i * 2 + 1] / 255;
      return [(xy[i * 2] / 65535 - .5) * D.faceRatio, xy[i * 2 + 1] / 65535 - .5, (raw[N * 4 + i * 2] / 255 - .5) * .5, .42 + .62 * t, t];
    }, { sway: .38 }),

    // Borde de la foto que se deshace hacia afuera
    frame: () => make(1, 1, .006, () => {
      const out = -Math.log(1 - R() * .98) * .035, a = R() * 4, s = a % 1 - .5;
      const x = [s, .5 + out, s, -.5 - out][a | 0], y = [-.5 - out, s, .5 + out, s][a | 0];
      return [x + (a % 2 < 1 ? gauss() * .03 : 0), y + (a % 2 < 1 ? 0 : gauss() * .03), 0, .4 + R() * .8, Math.max(0, 1 - out * 12)];
    }, { stretch: true, sway: 0 }),

    // Doble hélice
    helix: () => make(1, 1, .02, i => {
      const y = R() - .5, th = y * Math.PI * 7, k = i % 10;
      const side = k < 4 ? 1 : k < 8 ? -1 : R() * 2 - 1;
      const yy = k < 8 ? y : Math.round(y * 42) / 42, tt = k < 8 ? th : yy * Math.PI * 7;
      return [Math.cos(tt) * .42 * side + gauss() * .03, yy + gauss() * .004, Math.sin(tt) * .42 * side + gauss() * .03, k < 8 ? .5 + R() * .7 : .5, k < 4 ? 1 : k < 8 ? .12 : .4];
    }, { stretch: true, spin: .5, fixedDot: 2.6 }),

    map: () => {
      const poly = D.map, c = document.createElement("canvas").getContext("2d"), path = new Path2D();
      poly.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](x * 1000, y * 1000));
      return make(1, .67, .0062, i => {
        let x, y;
        if (i % 6 === 0) { const j = R() * (poly.length - 1) | 0, f = R(), a = poly[j], b = poly[j + 1]; x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f; }
        else do { x = R(); y = R() * .67; } while (!c.isPointInPath(path, x * 1000, y * 1000));
        const d = Math.hypot(x - .565, y - .418);
        return [x - .5, y - .335, 0, .45 + R() * .5, Math.max(0, 1 - d * 5)];
      }, { sway: .12 });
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
    camera: drawn((g, ink) => { ink(0); line(g, [40, 120], [120, 120], [150, 75], [250, 75], [280, 120], [360, 120], [360, 325], [40, 325], [40, 120]); ink(1); g.beginPath(); g.arc(200, 220, 68, 0, 7); g.stroke(); g.beginPath(); g.arc(200, 220, 26, 0, 7); g.fill(); g.beginPath(); g.arc(318, 160, 10, 0, 7); g.fill(); }),
    search: drawn((g, ink) => { ink(0); g.lineWidth = 20; g.beginPath(); g.arc(170, 170, 115, 0, 7); g.stroke(); ink(1); g.lineWidth = 34; line(g, [262, 262], [350, 350]); g.lineWidth = 16; line(g, [115, 200], [155, 160], [185, 185], [228, 130]); })
  });
  const cache = {};
  const shape = k => cache[k] || (cache[k] = builders[k]());

  /* ---------- WebGL ---------- */
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec4 a;uniform vec2 v;uniform float d;varying float t;
    void main(){gl_Position=vec4(a.x/v.x*2.-1.,1.-a.y/v.y*2.,0.,1.);gl_PointSize=max(a.z*d,1.);t=a.w;}`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;uniform vec3 lo,hi;varying float t;
    void main(){float r=length(gl_PointCoord-.5);float k=1.-smoothstep(.36,.5,r);gl_FragColor=vec4(mix(lo,hi,t)*k,k);}`));
  gl.linkProgram(prog); gl.useProgram(prog);
  const U = n => gl.getUniformLocation(prog, n), uV = U("v"), uD = U("d"), uLo = U("lo"), uHi = U("hi");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const out = new Float32Array(N * 4);
  gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  canvas.addEventListener("webglcontextlost", () => document.documentElement.classList.add("no-swarm"));

  let W, H, dpr;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uV, W, H); gl.uniform1f(uD, dpr);
  };
  addEventListener("resize", resize); resize();

  /* ---------- Simulación ---------- */
  const palettes = {
    night: [[.2, .3, 1], [1, .77, .42]],
    cobalt: [[.6, .67, 1], [1, .84, .55]],
    amber: [[.03, .045, .18], [.125, .21, .9]]
  };
  const lo = [...palettes.night[0]], hi = [...palettes.night[1]];
  const vel = new Float32Array(N * 2), stiff = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    out[i * 4] = R() * W; out[i * 4 + 1] = R() * H; out[i * 4 + 2] = 1; out[i * 4 + 3] = R();
    stiff[i] = 14 + R() * 42;
  }

  const anchors = [...document.querySelectorAll("[data-shape]")];
  const mouse = { x: -9999, y: -9999, nx: 0, ny: 0 };
  addEventListener("pointermove", e => { if (e.pointerType === "touch") return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / W - .5; mouse.ny = e.clientY / H - .5; }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });

  let key = "", el = null, last = 0, prevX = 0, prevY = 0, prevScroll = scrollY, ax = 0, ay = 0, spin = 0;

  const nearest = () => {
    let best = null, bs = Infinity, rect;
    for (const a of anchors) {
      const r = a.getBoundingClientRect(), mid = H / 2;
      const s = Math.max(r.top - mid, mid - r.bottom, 0) * 10 + Math.abs(r.top + r.height / 2 - mid) * .01;
      if (s < bs) { bs = s; best = a; rect = r; }
    }
    return [best, rect];
  };

  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    const still = reduced.matches;
    const [a, r] = nearest(), S = shape(a.dataset.shape), k = a.dataset.shape;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;

    // El desplazamiento de la página mueve el enjambre completo; así no se queda atrás
    const dx = a === el ? cx - prevX : 0, dy = a === el ? cy - prevY : prevScroll - scrollY;
    if (k !== key && key && !still) for (let i = 0; i < N * 2; i++) vel[i] += (R() - .5) * 900;
    el = a; key = k; prevX = cx; prevY = cy; prevScroll = scrollY;

    const fit = Math.min(r.width / S.w, r.height / S.h);
    const sx = S.stretch ? r.width : fit, sy = S.stretch ? r.height : fit;
    const dot = S.fixedDot || Math.max(1.6, S.dot * fit * 1.02);
    if (!still) { ax += (mouse.nx * S.sway * 2 - ax) * .06; ay += (mouse.ny * S.sway - ay) * .06; spin += dt * (S.spin || 0); }
    const ang = S.spin ? spin : ax + (S.sway && !still ? Math.sin(now / 2600) * S.sway * .3 : 0);
    const c = Math.cos(ang), s = Math.sin(ang), tilt = S.spin ? 0 : ay, P = S.p, far = sx * 3;

    for (let i = 0; i < N; i++) {
      const j = i * 5, o = i * 4, v = i * 2;
      const X = P[j] * sx, Z = P[j + 2] * sx, zr = Z * c - X * s, q = far / (far - zr);
      const tx = cx + (X * c + Z * s) * q, ty = cy + (P[j + 1] * sy + zr * tilt) * q, ts = P[j + 3] * dot * q, tt = P[j + 4];
      if (still) { out[o] = tx; out[o + 1] = ty; out[o + 2] = ts; out[o + 3] = tt; continue; }
      let px = out[o] + dx, py = out[o + 1] + dy;
      const kf = stiff[i], damp = 1.7 * Math.sqrt(kf);
      let fx = (tx - px) * kf, fy = (ty - py) * kf;
      const mx = px - mouse.x, my = py - mouse.y, md = mx * mx + my * my;
      if (md < 8100) { const m = Math.sqrt(md) + .01, f = (1 - m / 90) * 2600 / m; fx += mx * f; fy += my * f; }
      vel[v] += (fx - vel[v] * damp) * dt; vel[v + 1] += (fy - vel[v + 1] * damp) * dt;
      out[o] = px + vel[v] * dt; out[o + 1] = py + vel[v + 1] * dt;
      out[o + 2] += (ts - out[o + 2]) * .07; out[o + 3] += (tt - out[o + 3]) * .07;
    }
    const pal = palettes[a.dataset.palette || "night"], e = still ? 1 : .08;
    for (let i = 0; i < 3; i++) { lo[i] += (pal[0][i] - lo[i]) * e; hi[i] += (pal[1][i] - hi[i]) * e; }
    gl.uniform3fv(uLo, lo); gl.uniform3fv(uHi, hi);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
    gl.drawArrays(gl.POINTS, 0, N);
  };
  requestAnimationFrame(frame);

  window.swarm = {
    burst() {
      if (reduced.matches) return;
      for (let i = 0; i < N; i++) {
        const a = R() * 6.283, f = 300 + R() * 1500;
        vel[i * 2] += Math.cos(a) * f; vel[i * 2 + 1] += Math.sin(a) * f;
      }
    }
  };
})();
