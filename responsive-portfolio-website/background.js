// Fondo vivo: telas de luz que fluyen, con un eclipse detrás del retrato en la portada.
// Se dibuja a baja resolución (es una imagen suave) para que cueste muy poco.
(() => {
  const canvas = document.getElementById("backdrop");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) { window.backdrop = null; return; }

  const FS = `precision highp float;
  uniform vec2 res; uniform float t, edge, hero, scroll; uniform vec3 face; uniform vec2 mouse;
  uniform vec3 A[4], B[4];
  vec3 paint(vec3 c0, vec3 c1, vec3 c2, vec3 hot, float v, float fold){
    vec3 c = mix(c0, c1, smoothstep(.2, 1., v));
    c = mix(c, c2, fold * .75);
    return c + hot * fold * fold * fold;
  }
  void main(){
    vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
    vec2 uv = (px - .5 * res) / res.y;
    vec2 f = (px - face.xy) / face.z;
    float r = length(f * vec2(1.12, .84));
    float ang = atan(f.y, f.x);

    // En la portada la tela gira alrededor de la cabeza
    float w = hero * 1.9 / (.55 + r * r), cw = cos(w), sw = sin(w);
    vec2 p = mix(uv * 1.7 + vec2(0., scroll), mat2(cw, -sw, sw, cw) * f * .95, hero);
    vec2 m = (px - mouse) / res.y;
    p += m * .35 * exp(-dot(m, m) * 9.);
    for (int i = 1; i < 5; i++) {
      float k = float(i);
      p += .62 / k * sin(k * 1.55 * p.yx + vec2(t * .21 + k * 1.3, t * .16 - k * .8));
    }
    float v = .5 + .5 * sin(p.x * 1.5 + p.y);
    float fold = pow(1. - abs(sin(p.x * 1.25 - p.y * .95)), 4.);

    vec3 a = paint(A[0], A[1], A[2], A[3], v, fold);
    vec3 b = paint(B[0], B[1], B[2], B[3], v, fold);

    // Eclipse: silueta oscura con corona encendida
    if (hero > .001) {
      float rays = .55 + .45 * sin(ang * 5. + p.x * 2.2 + t * .3) * sin(ang * 3. - t * .22);
      float rim = exp(-abs(r - 1.) * 11.) * (.35 + .9 * rays) + exp(-max(r - 1., 0.) * 2.6) * .34 * rays * step(1., r);
      vec3 h = a * mix(1., .62, smoothstep(.1, -.75, uv.x));
      h = mix(h, A[0] * .55, smoothstep(1.03, .9, r));
      h += (vec3(1., .62, .2) * rim + vec3(.5, .2, .95) * exp(-abs(r - 1.22) * 5.) * .3 * rays);
      a = mix(a, h, hero);
    }

    // El cambio de sección avanza como una ola
    float wave = (sin(px.x / res.x * 9. + t * .9) + sin(px.x / res.x * 17. - t * 1.3) * .5) * .016 * res.y * smoothstep(0., .15, edge / res.y) * smoothstep(1., .85, edge / res.y);
    vec3 c = mix(a, b, smoothstep(-2., 2., px.y - edge - wave));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200.;
    gl_FragColor = vec4(c, 1.);
  }`;
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ["res", "t", "edge", "hero", "scroll", "face", "mouse", "A", "B"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

  // base, pliegue, brillo del pliegue, destello
  const rgb = (...hex) => new Float32Array(hex.flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)));
  const palettes = {
    hero: rgb("#050824", "#1a1f9c", "#5a2ad8", "#a3521c"),
    night: rgb("#070b2e", "#111a63", "#232a9a", "#2a1660"),
    violet: rgb("#0a0b38", "#1d1a78", "#3a27a8", "#1c2a70"),
    cobalt: rgb("#1c30d6", "#2438ea", "#3a50fb", "#101440"),
    amber: rgb("#ffb02e", "#ffbd4d", "#ffd07a", "#0a1408")
  };
  let scale = matchMedia("(pointer: coarse)").matches ? .26 : .5, W = 0, H = 0;
  const resize = (w, h) => {
    W = w; H = h;
    canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  window.backdrop = {
    resize,
    setScale(s) { scale = s; resize(W, H); },
    draw(o) {
      const k = canvas.height / H;
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.t, o.t); gl.uniform1f(U.hero, o.hero); gl.uniform1f(U.scroll, o.scroll / H * .35);
      gl.uniform1f(U.edge, o.edge * k);
      gl.uniform3f(U.face, o.face.x * k, o.face.y * k, o.face.r * k);
      gl.uniform2f(U.mouse, o.mx * k, o.my * k);
      gl.uniform3fv(U.A, palettes[o.top]); gl.uniform3fv(U.B, palettes[o.bottom]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
})();
