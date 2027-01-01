// The background: a hard disk drawn in fine rings that behave like liquid, live on the graphics chip.
// Half way down the rings become an eye that watches your mouse, then shuts. It ripples where the juice lands and around your mouse, and its rings turn orange as your cup fills.
"use strict";
window.Disk = (canvas) => {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) return null; // no graphics chip: the plain page color stays
  const DRAW = `precision highp float;
uniform vec2 size, mouse, cup; uniform float time, fall, full, land, press, sharp, tall, eye, open; uniform vec3 paper, ink, juice;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float lids(vec2 p) { return abs(p.y + .04 * sin(p.x * 2. + time * .4)) - open * .80 * (1. - p.x * p.x / 2.9); } // below zero is inside the eye
vec2 iris(vec2 p, vec2 m) { return p - normalize(m + .001) * min(length(m), 1.) * .18 * eye * open; }
float rings(vec2 p, vec2 m) {
  vec2 q = iris(p, m);
  float d = length(q), away = length(p - m);
  vec2 drift = vec2(time * .05, fall * .6 - time * .03);
  d += ((noise(p * 1.3 + drift) - .5) * .30 + (noise(p * 2.9 - drift.yx) - .5) * .07) * (1. - .86 * eye);      // the slow swell
  d += sin(d * 15. - time * 3.2) * .022 * land * exp(-d * .7);                             // rings running out from the splash
  d += sin(away * 17. - time * 5.) * .030 * exp(-away * 3.2) * press;                      // and from your mouse
  // The eyelids: lines that follow the edge of the eye, and meet when it's shut.
  float past = lids(p);
  return mix(d, max(d * step(0., -past), .62 + past * 1.05), eye * smoothstep(-.02, .02, past));
}
void main() {
  float unit = min(size.x, size.y) * .5;
  vec2 at = gl_FragCoord.xy, p = (at - cup * size) / unit, m = (mouse - cup) * size / unit;
  const float MANY = 17.;
  float d = rings(p, m), e = 1.5 / unit;
  float slope = length(vec2(rings(p + vec2(e, 0), m) - d, rings(p + vec2(0, e), m) - d)) / e; // how steep the liquid is here
  float n = d * MANY, track = floor(n), line = abs(fract(n) - .5) / (slope * MANY) * unit;    // distance to the line, in dots
  float turn = atan(p.y, p.x), light = .5 + .5 * sin(turn * 2. + time * .10 + d * .9);       // light sweeping round, like on a real disk
  float wide = (.45 + 2.5 * light * light + 1.5 * clamp(1. - slope, 0., .8)) * sharp;
  float words = tall > .5 ? smoothstep(.53, .37, at.y / size.y) : smoothstep(.30, .62, at.x / size.x); // stays out of the way of the words
  wide *= mix(.0, 1., words);
  float on = clamp(wide - line + .5, 0., 1.) * clamp(wide * 2., 0., 1.);
  // The white of the eye is left empty, with a heavy edge around the iris and along the lids.
  float past = lids(p), round = length(iris(p, m)), inside = eye * step(past, 0.);
  on *= 1. - inside * smoothstep(.60, .61, round);
  on = max(on, words * inside * (1. - smoothstep(.016, .022, abs(round - .60))));
  on = max(on, words * eye * (1. - smoothstep(.012, .018, abs(past))));
  float stored = step(max(track, 0.) + .5, full * 30.) * step(.16, hash(vec2(track, 3.)));            // saved rings, with a few gaps
  float far = exp(-max(d - .2, 0.) * .32);
  vec3 c = mix(paper, mix(ink, juice, stored), on * mix(.8, 1., stored) * far);
  gl_FragColor = vec4(c, 1.);
}`;
  const shader = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "attribute vec2 at; void main() { gl_Position = vec4(at, 0, 1); }"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, DRAW));
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const spot = new Proxy({}, { get: (all, name) => (all[name] ??= gl.getUniformLocation(program, name)) });
  let sharp = 1;
  return {
    fit() { sharp = Math.min(innerWidth <= 760 ? 1.5 : 2, devicePixelRatio || 1, 2600 / Math.max(innerWidth, innerHeight)); canvas.width = Math.round(innerWidth * sharp); canvas.height = Math.round(innerHeight * sharp); gl.viewport(0, 0, canvas.width, canvas.height); },
    draw(s) {
      gl.uniform2f(spot.size, canvas.width, canvas.height); gl.uniform2f(spot.mouse, s.mouse[0], 1 - s.mouse[1]); gl.uniform2f(spot.cup, s.cup[0], 1 - s.cup[1]);
      for (const n of ["time", "fall", "full", "land", "press", "eye", "open"]) gl.uniform1f(spot[n], s[n]);
      gl.uniform1f(spot.sharp, sharp); gl.uniform1f(spot.tall, s.tall ? 1 : 0);
      for (const n of ["paper", "ink", "juice"]) gl.uniform3f(spot[n], ...s[n]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};
