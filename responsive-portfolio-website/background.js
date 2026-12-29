// Fondo vivo: telas de luz que fluyen, con un eclipse detrás del retrato en la portada.
// Se dibuja en una textura pequeña (es una imagen suave) y se estira en el mismo lienzo de las
// partículas: Safari sufre mucho con dos lienzos WebGL a pantalla completa.
window.createBackdrop = gl => {

  const FS = `precision highp float;
  uniform vec2 res; uniform float soft, t, edge, edge2, hero, scroll, unit; uniform vec3 face; uniform vec2 mouse;
  uniform vec3 A[4], B[4], C[4];
  vec3 paint(vec3 c0, vec3 c1, vec3 c2, vec3 hot, float v, float fold){
    vec3 c = mix(c0, c1, smoothstep(.2, 1., v));
    c = mix(c, c2, fold * .75);
    return c + hot * fold * fold * fold;
  }
  void main(){
    vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
    vec2 uv = (px - .5 * res) / unit;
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
    vec3 d = paint(C[0], C[1], C[2], C[3], v, fold);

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
    float ripple = (sin(px.x / res.x * 9. + t * .9) + sin(px.x / res.x * 17. - t * 1.3) * .5) * .016 * res.y, e1 = edge / res.y;
    float wave = ripple * smoothstep(0., .15, e1) * (1. - smoothstep(.85, 1., e1));
    // En el celular (soft) no hay borde: los colores se funden a lo largo de media pantalla
    float s1 = soft > .5 ? smoothstep(-.5, 0., (px.y - edge) / res.y) : smoothstep(-2., 2., px.y - edge - wave);
    float s2 = soft > .5 ? smoothstep(-.5, 0., (px.y - edge2) / res.y) : smoothstep(-2., 2., px.y - edge2 - ripple);
    vec3 c = mix(mix(a, b, s1), d, s2);
    gl_FragColor = vec4(c, 1.);
  }`;
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const link = fs => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
    return p;
  };
  const prog = link(FS);
  // Estira la textura y suma un grano mínimo para que los degradados no muestren franjas
  const copy = link(`precision highp float; varying vec2 uv; uniform sampler2D tex;
    void main(){ gl_FragColor = vec4(texture2D(tex, uv).rgb + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 200., 1.); }`);
  const quad = gl.createBuffer(), tex = gl.createTexture(), fbo = gl.createFramebuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const U = {}; ["res", "soft", "t", "edge", "edge2", "hero", "scroll", "unit", "face", "mouse", "A", "B", "C"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

  // base, pliegue, brillo del pliegue, destello
  const rgb = (...hex) => new Float32Array(hex.flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)));
  const palettes = {
    hero: rgb("#050824", "#1a1f9c", "#5a2ad8", "#a3521c"),
    night: rgb("#070b2e", "#111a63", "#232a9a", "#2a1660"),
    violet: rgb("#0a0b38", "#1d1a78", "#3a27a8", "#1c2a70"),
    cobalt: rgb("#1c30d6", "#2438ea", "#3a50fb", "#101440"),
    amber: rgb("#ffb02e", "#ffbd4d", "#ffd07a", "#0a1408")
  };
  // En el celular las secciones van seguidas: el morado sube para que cada cambio se note
  const small = matchMedia("(max-width: 860px)"), clear = { violet: rgb("#2a1277", "#41209c", "#5f38cf", "#2a2050") };
  const pal = k => (small.matches && clear[k]) || palettes[k];
  let scale = matchMedia("(pointer: coarse)").matches ? .42 : .5, W = 1, H = 1, tw = 1, th = 1;
  const resize = (w, h) => {
    W = w; H = h;
    tw = Math.max(1, Math.round(w * scale)); th = Math.max(1, Math.round(h * scale));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  return {
    resize,
    setScale(s) { scale = s; resize(W, H); },
    // Fondo de una sección como imagen fija (Safari): el navegador la desliza sin ayuda del código
    paint(cv, o) {
      const k = .45, w = Math.round(o.w * k), h = Math.round(o.h * k), far = h * 9;
      const t2 = gl.createTexture(), px = new Uint8Array(w * h * 4);
      gl.bindTexture(gl.TEXTURE_2D, t2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t2, 0);
      gl.viewport(0, 0, w, h); gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.res, w, h); gl.uniform1f(U.unit, o.unit * k); gl.uniform1f(U.t, o.t); gl.uniform1f(U.hero, o.hero);
      gl.uniform1f(U.scroll, 1.7 * (o.top + o.h / 2) / o.unit); // la tela continúa de una sección a otra
      gl.uniform1f(U.edge, far); gl.uniform1f(U.edge2, far);
      gl.uniform3f(U.face, o.face.x * k, o.face.y * k, o.face.r * k); gl.uniform2f(U.mouse, -9999, -9999);
      for (const n of "ABC") gl.uniform3fv(U[n], pal(o.bg));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(t2); gl.enable(gl.BLEND);
      cv.width = w; cv.height = h;
      const c = cv.getContext("2d"), img = c.createImageData(w, h), row = w * 4;
      for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
      if (o.fade) { // transparencia arriba, con margen para el vaivén del fondo
        const from = .075 * h, to = Math.max(o.fade * k / 1.14 + .06 * h, from + 60);
        for (let y = 0; y < Math.min(h, to); y++) { const v = Math.max(0, (y - from) / (to - from)), al = Math.round(255 * v * v * (3 - 2 * v)); for (let x = 3; x < row; x += 4) img.data[y * row + x] = al; }
      }
      c.putImageData(img, 0, 0);
    },
    draw(o) {
      const k = th / H;
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, tw, th); gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.res, tw, th);
      gl.uniform1f(U.soft, small.matches ? 1 : 0);
      gl.uniform1f(U.t, o.t); gl.uniform1f(U.hero, o.hero); gl.uniform1f(U.scroll, o.scroll / H * .35); gl.uniform1f(U.unit, th);
      gl.uniform1f(U.edge, o.edge * k); gl.uniform1f(U.edge2, o.edge2 * k);
      gl.uniform3f(U.face, o.face.x * k, o.face.y * k, o.face.r * k);
      gl.uniform2f(U.mouse, o.mx * k, o.my * k);
      gl.uniform3fv(U.A, pal(o.top)); gl.uniform3fv(U.B, pal(o.bottom)); gl.uniform3fv(U.C, pal(o.last));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.useProgram(copy); gl.bindTexture(gl.TEXTURE_2D, tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
    }
  };
};
