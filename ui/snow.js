// The drive you're looking at, as snow. How deep it is shows how full the drive is, the colored ground under it is
// space your friends have here, and rolling some of it into a ball picks how much space to ask a friend for.
"use strict";

const snow = (() => {
  const canvas = document.getElementById("snow");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const STEP = 3; // px between two heights of the snow
  const BIGGEST = 50; // px, the radius a ball stops growing at
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  let width = 1, height = 1, full = 1; // the picture, and how high up "100% full" is in it, in px
  let drive = { size: 1, own: 0, ground: [], most: 0 };
  let h = new Float32Array(2), goal = new Float32Array(2);
  let ball = null, held = null, hint = 0, frame = 0, last = 0, clock = 0, falling = true, fresh = true;
  let onRoll = () => {};

  /* ---- how high the snow is */

  const px = (gb) => (gb / drive.size) * full;
  const perPx = () => drive.size / (full * width); // GB in one square px of snow
  const wave = (x) => Math.sin(x * 0.011 + 0.6) * 0.5 + Math.sin(x * 0.027 + 2.1) * 0.3 + Math.sin(x * 0.061) * 0.2;
  const ground = () => px(drive.ground.reduce((all, g) => all + g.size, 0));

  // Where the snow wants to be: level with how full the drive is, minus what's in the ball, with gentle drifts.
  function aim() {
    const low = ground(), level = low + Math.max(0, px(drive.own - (ball?.gb ?? 0)));
    const drift = Math.min(10, (full - level) * 0.7 + 3, (level - low) * 0.4);
    let mean = 0;
    for (let i = 0; i < goal.length; i++) mean += goal[i] = wave(i * STEP);
    mean /= goal.length;
    for (let i = 0; i < goal.length; i++) goal[i] = level + (goal[i] - mean) * drift;
  }
  function top(x) {
    const at = clamp(x / STEP, 0, h.length - 1.001), i = Math.floor(at);
    return h[i] + (h[i + 1] - h[i]) * (at - i);
  }
  function measure() {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    [width, height] = [box.width, box.height];
    full = Math.max(80, box.bottom - (document.getElementById("brim")?.getBoundingClientRect().bottom ?? box.top + 40));
    [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
    const old = h;
    h = new Float32Array(Math.ceil(width / STEP) + 2);
    goal = new Float32Array(h.length);
    aim();
    for (let i = 0; i < h.length; i++) h[i] = fresh ? goal[i] * (calm.matches ? 1 : 0.35) : old[Math.round((i / (h.length - 1)) * (old.length - 1))];
    fresh = false;
    if (ball) ball.x = Math.min(ball.x, width - ball.r);
    wake();
  }

  /* ---- the ball */

  const grown = (gb) => Math.min(BIGGEST, 9 + 0.34 * Math.sqrt(gb / perPx()));
  function roll(to, dt) {
    const x = clamp(to, ball.r, width - ball.r), moved = x - ball.x;
    ball.x = x;
    ball.turn += moved / ball.r;
    if (!held || ball.gb >= drive.most) return;
    // What it rolls over sticks to it, and leaves a track.
    const low = ground(), from = Math.max(0, Math.round((x - ball.r * 0.8) / STEP)), till = Math.min(h.length - 1, Math.round((x + ball.r * 0.8) / STEP));
    const cut = (Math.abs(moved) * ball.r * 0.6) / Math.max(1, (till - from) * STEP);
    let got = 0;
    for (let i = from; i <= till; i++) { const take = Math.min(cut, Math.max(0, h[i] - low)); h[i] -= take; got += take * STEP; }
    ball.gb = Math.min(drive.most, ball.gb + got * perPx());
    ball.r = grown(ball.gb);
  }
  function tick(now) {
    const passed = clamp((now - last) / 1000, 0.001, 1), dt = Math.min(passed, 0.033);
    last = now;
    clock += falling && !calm.matches ? dt : 0;
    if (ball) {
      if (held) roll(ball.x + (held.x - ball.x) * Math.min(1, dt * 16), dt);
      else roll(ball.x + (width - ball.r - 28 - ball.x) * Math.min(1, dt * (calm.matches ? 60 : 3.2)), dt); // let go, and it rolls over to the button
      ball.y = height - top(ball.x) - ball.r * 0.78;
    }
    aim();
    const ease = calm.matches ? 1 : 1 - Math.exp(-passed * (held ? 0.12 : 2.4));
    let off = 0;
    for (let i = 0; i < h.length; i++) { h[i] += (goal[i] - h[i]) * ease; off = Math.max(off, Math.abs(goal[i] - h[i])); }
    for (let i = 1; i < h.length; i++) { // steep snow slides
      const over = Math.abs(h[i] - h[i - 1]) - STEP * 0.6;
      if (over > 0) { const slide = Math.sign(h[i] - h[i - 1]) * over * 0.35; h[i] -= slide; h[i - 1] += slide; }
    }
    if (held) { // the ball packs down what it rolls over, so its track is smooth
      const from = Math.max(1, Math.round((ball.x - ball.r * 1.6) / STEP)), till = Math.min(h.length - 2, Math.round((ball.x + ball.r * 1.6) / STEP));
      for (let i = from; i <= till; i++) h[i] += (h[i - 1] + h[i + 1] - 2 * h[i]) * 0.3;
    }
    draw();
    if (ball && onRoll) onRoll({ gb: ball.gb, x: ball.x, y: ball.y, r: ball.r, held: Boolean(held) });
    const moving = held || off > 0.2 || (ball && Math.abs(width - ball.r - 28 - ball.x) > 0.5);
    frame = (falling && !calm.matches) || moving ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  /* ---- drawing it */

  const LOOK = `#version 300 es
  precision highp float;
  uniform vec2 size; uniform float ratio, time, step_, falls, full; uniform sampler2D heights;
  uniform vec4 ball; uniform float hint;
  uniform vec3 sky, shade; uniform vec3 ground[8]; uniform float tops[8]; uniform int grounds;
  out vec4 color;

  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0, 1);
    return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y),
               mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + 1.), f.x), f.y), f.z);
  }
  float clumps(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.) * 0.3 + noise(p * 4.3 + 3.) * 0.15; }
  float lumps(vec3 p) { return noise(p) * 0.6 + noise(p * 2.3 + 5.) * 0.28 + noise(p * 5.1) * 0.12; }
  float top(float x) {
    float at = clamp(x / step_, 0., float(textureSize(heights, 0).x) - 1.001); int i = int(at);
    return mix(texelFetch(heights, ivec2(i, 0), 0).r, texelFetch(heights, ivec2(i + 1, 0), 0).r, fract(at));
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
    float up = size.y - p.y;
    vec3 c = sky * mix(0.93, 1.1, p.y / size.y);

    // Falling snow, far and small to near and soft.
    if (falls > 0.) for (int k = 0; k < 5; k++) {
      float n = float(k), grid = 34. + n * 17., speed = 14. + n * 9.;
      vec2 g = vec2(p.x + sin(time * 0.35 + n * 1.7) * (6. + n * 3.), p.y - time * speed) / grid; g.y += hash(vec2(floor(g.x), n)) * 9.;
      vec2 cell = floor(g), at = vec2(hash(cell + n * 19.), hash(cell.yx + n * 31.)) * 0.7 + 0.15;
      float r = (0.7 + n * 0.42) * (0.6 + 0.8 * hash(cell + 3.)) / grid;
      c = mix(c, vec3(1), smoothstep(r, r * 0.25, length(fract(g) - at)) * (0.4 + 0.1 * n) * step(0.35, hash(cell + 11.)));
    }

    c = mix(c, vec3(1), 0.55 * step(abs(up - full), 0.5) * step(fract(p.x / 8.), 0.5)); // the line where the drive is full

    // The snow. Lit from the upper left, bluer the deeper it gets.
    float surface = top(p.x) + (noise(vec2(p.x * 0.09, 2.)) - 0.5) * 2.2 + (noise(vec2(p.x * 0.31, 8.)) - 0.5) * 0.4, deep = surface - up;
    float slope = (top(p.x + 7.) - top(p.x - 7.)) / 14.;
    float lit = dot(normalize(vec2(-slope, 1.)), vec2(-0.5, 0.866));
    vec3 s = mix(vec3(1), shade, 0.06 + 0.34 * smoothstep(0., size.y * 0.6, deep));
    s = mix(s, shade, clamp((0.87 - lit) * 2.2, 0., 0.9) * exp(-deep / 30.));
    for (int k = 0; k < 2; k++) { // smaller drifts in front, each with a bright crest and a soft shadow behind it
      float n = float(k), crest = surface * (0.7 - 0.34 * n) + sin(p.x * (0.0085 + 0.003 * n) + 1.2 + n * 2.6) * 13. + sin(p.x * 0.021 + n * 4.) * 5.;
      float in_ = crest - up, near = smoothstep(6., 40., surface - crest);
      s = mix(s, shade, 0.5 * near * exp(-max(-in_, 0.) / 20.) * smoothstep(0.8, -0.8, in_ * ratio));
      s = mix(s, vec3(1), 0.75 * near * exp(-max(in_, 0.) / 30.) * smoothstep(-0.8, 0.8, in_ * ratio));
    }
    vec2 q = vec2(p.x, up * 1.4) * 0.07;
    s += (clumps(q) - clumps(q + vec2(-0.25, 0.3))) * 0.05 * smoothstep(0., 20., deep);
    s = mix(s, vec3(1), exp(-deep / 4.) * smoothstep(0.7, 0.92, lit) * 0.9);
    s += (hash(floor(p * ratio)) - 0.5) * 0.02;
    float glint = hash(floor(p / 1.5) + 40.);
    s += step(0.9975, glint) * (0.35 + 0.65 * sin(time * 1.6 + glint * 9000.)) * 0.16;
    if (ball.z > 0.) { // the ball's shadow falls to the right of it
      vec2 o = vec2(p.x - ball.x - ball.z * 0.45, deep) / ball.z;
      s = mix(s, shade * 0.86, 0.62 * exp(-o.x * o.x * 1.5 - o.y * o.y * 7.));
    }
    for (int k = grounds - 1; k >= 0; k--) { // space your friends have here
      float edge = tops[k] + (noise(vec2(p.x * 0.02, float(k) * 5.)) - 0.5) * 5.;
      vec3 g = ground[k] * (0.97 + 0.06 * clumps(p * 0.06));
      s = mix(s, g, smoothstep(-0.6, 0.6, (edge - up) * ratio));
    }
    c = mix(c, s, smoothstep(-0.6, 0.6, deep * ratio));

    // The snowball, or a hint of one where you point.
    if (ball.z > 0.) {
      vec2 o = (p - ball.xy) / ball.z; float turn = ball.w, cs = cos(turn), sn = sin(turn), far = length(o);
      vec2 r = vec2(cs * o.x + sn * o.y, -sn * o.x + cs * o.y);
      float edge = 1. + (noise(vec3(normalize(r + 1e-5) * 2.1, 4.)) - 0.5) * 0.11;
      float in_ = smoothstep(0.7, -0.7, (far - edge) * ball.z * ratio);
      if (in_ > 0.) {
        float z = sqrt(max(0., 1. - pow(min(far / edge, 1.), 2.)));
        vec3 at = vec3(r, z) * 2.3; float n0 = lumps(at), e = 0.09;
        vec3 d = vec3(lumps(at + vec3(e, 0, 0)), lumps(at + vec3(0, e, 0)), lumps(at + vec3(0, 0, e))) - n0;
        d = d / e; d.xy = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
        vec3 n = normalize(vec3(o.x, o.y, z) - d * 0.3);
        float light = dot(n, normalize(vec3(-0.5, -0.72, 0.5)));
        vec3 b = mix(shade * 0.8, vec3(1), smoothstep(-0.55, 0.72, light));
        b = mix(b, shade, (1. - z) * 0.18) + (n0 - 0.5) * 0.10 + max(0., o.y) * 0.05;
        b += (hash(floor(p * ratio) + 9.) - 0.5) * 0.02;
        float lip = ball.y + ball.z * (0.66 + 0.1 * noise(vec2(p.x * 0.12, 9.))); // it sits a little way into the snow
        float sunk = smoothstep(-1., 1., (p.y - lip) * ratio) * smoothstep(-0.6, 0.6, deep * ratio);
        c = mix(c, b, in_ * (1. - sunk) * hint);
      }
    }
    color = vec4(c, 1);
  }`;

  let put = null; // where each setting of the picture goes
  if (gl) {
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
    const program = gl.createProgram();
    const parts = [shader(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1),0,1);}"), shader(gl.FRAGMENT_SHADER, LOOK)];
    for (const s of parts) gl.attachShader(program, s);
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.useProgram(program);
      put = Object.fromEntries(["size", "ratio", "time", "step_", "falls", "full", "ball", "hint", "sky", "shade", "ground", "tops", "grounds"].map((name) => [name, gl.getUniformLocation(program, name)]));
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
    } else console.warn("Snow:", parts.map((s) => gl.getShaderInfoLog(s)).join("\n"));
  }
  const rgb = (css) => { const n = parseInt(css.trim().slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255); };
  let paint = null;
  function draw() {
    if (!put) { // no graphics card to draw with: a flat level still shows how full it is
      const round = ball ? `radial-gradient(circle at ${ball.x}px ${ball.y}px, #FFF ${ball.r}px, transparent ${ball.r + 1}px), ` : "";
      canvas.style.background = `${round}linear-gradient(transparent ${height - goal[0]}px, #F2F7FF 0)`;
      return;
    }
    if (!paint) {
      const look = getComputedStyle(document.documentElement);
      paint = { sky: rgb(look.getPropertyValue("--sky")), shade: rgb(look.getPropertyValue("--shade")), of: Object.fromEntries(["orange", "green", "blue", "pink", "gold"].map((c) => [c, rgb(look.getPropertyValue(`--${c}`))])), saved: rgb(look.getPropertyValue("--shade")) };
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, h.length, 1, 0, gl.RED, gl.FLOAT, h);
    gl.uniform2f(put.size, width, height);
    gl.uniform1f(put.ratio, canvas.width / width);
    gl.uniform1f(put.time, clock);
    gl.uniform1f(put.step_, STEP);
    gl.uniform1f(put.full, Math.round(full) + 0.5);
    gl.uniform1f(put.falls, falling && !calm.matches ? 1 : 0);
    if (ball) gl.uniform4f(put.ball, ball.x, ball.y, ball.r, ball.turn);
    else gl.uniform4f(put.ball, hint, height - top(hint) - 7, hint ? 11 : 0, hint / 11);
    gl.uniform1f(put.hint, 1);
    gl.uniform3fv(put.sky, paint.sky);
    gl.uniform3fv(put.shade, paint.shade);
    let up = 0;
    const layers = drive.ground.slice(0, 8);
    gl.uniform1i(put.grounds, layers.length);
    if (layers.length) {
      gl.uniform3fv(put.ground, layers.flatMap((g) => (paint.of[g.color] ?? paint.saved).map((v) => (drive.lit && g.name !== drive.lit ? v * 0.45 + 0.4 : v))));
      gl.uniform1fv(put.tops, layers.map((g) => (up += px(g.size))));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---- your pointer */

  const where = (e) => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
  const onSnow = (x, y) => drive.most > 0 && (y > height - top(x) - 16 || (ball && Math.hypot(x - ball.x, y - ball.y) < ball.r + 6));
  canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = where(e);
    if (e.button || drive.locked || !onSnow(x, y)) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    ball ??= { x, y, gb: 0, r: grown(0), turn: 0 };
    held = { x };
    hint = 0;
    canvas.style.cursor = "grabbing";
    wake();
  });
  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = where(e);
    if (held) { held.x = x; return; }
    const can = !drive.locked && onSnow(x, y);
    canvas.style.cursor = can ? "grab" : "";
    hint = can && !ball && e.pointerType === "mouse" ? clamp(x, 14, width - 14) : 0;
    wake();
  });
  canvas.addEventListener("pointerleave", () => { if (!held) { hint = 0; wake(); } });
  const letGo = () => {
    if (!held) return;
    held = null;
    canvas.style.cursor = "";
    if (ball.gb < 5) ball = null; // too small to ask for
    onRoll(ball && { gb: ball.gb, x: ball.x, y: ball.y, r: ball.r, held: false, done: true });
    wake();
  };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);

  new ResizeObserver(measure).observe(canvas);
  calm.addEventListener("change", wake);
  new MutationObserver(() => { paint = null; wake(); }).observe(document.documentElement, { attributeFilter: ["data-theme"] });

  return {
    // What to show: { size, own, ground: [{ name, size, color }], most, locked }, all in GB. "most" is the biggest ball you can roll.
    show(next) { const other = next.name !== drive.name; drive = { ...next, lit: drive.lit }; if (other) { ball = null; fresh = true; } measure(); },
    light(name) { drive.lit = name; wake(); },
    // Puts a ball of this many GB next to the button, or takes it away with 0.
    ball(gb) { const was = ball; ball = gb ? { x: was?.x ?? width * 0.6, y: height / 2, turn: was?.turn ?? 0, gb, r: grown(gb) } : null; if (!gb) onRoll(null); wake(); },
    fall(on) { falling = on; wake(); },
    watch(fn) { onRoll = fn; },
  };
})();
