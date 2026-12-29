// Cubes: how they're stored, turned into meshes, lit, and thrown around.
import * as THREE from "three";

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) {
  const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (i, j) => hash(X + i, Y + j, s);
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, n) => { const k = clamp((n - a) / (b - a)); return k * k * (3 - 2 * k); };
export const SEA = -25; // how far down the water is

/* ---- a bag of cubes on a grid */

const key = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);
export class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c, glow = 0, soft = 0) { if (c === null) this.m.delete(key(x, y, z)); else this.m.set(key(x, y, z), { x, y, z, c, glow, soft }); return this; }
  has(x, y, z) { return this.m.has(key(x, y, z)); }
  get(x, y, z) { return this.m.get(key(x, y, z)); }
  box(x0, y0, z0, w, h, d, c, glow = 0) { for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) for (let z = z0; z < z0 + d; z++) this.set(x, y, z, typeof c === "function" ? c(x, y, z) : c, glow); return this; }
  ball(cx, cy, cz, rx, ry, rz, c) { for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1) this.set(x, y, z, typeof c === "function" ? c(x, y, z) : c); return this; }
  top(x, z, from = 40) { for (let y = from; y > -40; y--) if (this.has(x, y, z)) return y; return null; }
}

const FACES = [ // the direction it faces, then two edges that wind the right way
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]], SHADE = [0, 0.42, 0.72, 1];

export class Build { // any number of bags, any cube size, one mesh
  constructor() { this.pos = []; this.nor = []; this.col = []; this.cell = []; this.more = []; this.idx = []; }
  add(vox, { size = 1, x = 0, y = 0, z = 0, all = false, jitter = 0.05, seed = 0 } = {}) {
    const color = new THREE.Color(), hsl = {};
    for (const v of vox.m.values()) {
      const r = hash(v.x + seed, v.y, v.z), cx = x + (v.x + 0.5) * size, cy = y + (v.y + 0.5) * size, cz = z + (v.z + 0.5) * size;
      color.set(v.c).getHSL(hsl); color.setHSL(hsl.h + (r - 0.5) * 0.012, hsl.s, clamp(hsl.l * (1 + (r - 0.5) * 2 * jitter)));
      const open = v.soft && !vox.has(v.x, v.y + 1, v.z), over = vox.get(v.x, v.y + 1, v.z), under = over?.soft && !vox.has(v.x, v.y + 2, v.z); // the ground hops, so what's under it needs a lid
      for (let f = 0; f < (all ? 6 : 4); f++) {
        const [n, a, b] = FACES[f];
        if (vox.has(v.x + n[0], v.y + n[1], v.z + n[2]) && !(open && f < 4 && f > 0) && !(f === 0 && under)) continue;
        const at = this.pos.length / 3, ao = [];
        for (const [i, j] of CORNERS) {
          for (let q = 0; q < 3; q++) this.pos.push([cx, cy, cz][q] + (n[q] + a[q] * i + b[q] * j) * size / 2);
          const p = [v.x + n[0], v.y + n[1], v.z + n[2]], s1 = vox.has(p[0] + a[0] * i, p[1] + a[1] * i, p[2] + a[2] * i), s2 = vox.has(p[0] + b[0] * j, p[1] + b[1] * j, p[2] + b[2] * j), c = vox.has(p[0] + a[0] * i + b[0] * j, p[1] + a[1] * i + b[1] * j, p[2] + a[2] * i + b[2] * j);
          const shade = SHADE[s1 && s2 ? 0 : 3 - s1 - s2 - c]; ao.push(shade);
          this.nor.push(...n); this.col.push(color.r, color.g, color.b); this.cell.push(cx, cy, cz, size); this.more.push(shade, r, v.glow, open ? 1 : 0);
        }
        if (ao[0] + ao[2] >= ao[1] + ao[3]) this.idx.push(at, at + 1, at + 2, at, at + 2, at + 3); else this.idx.push(at + 1, at + 2, at + 3, at + 1, at + 3, at);
      }
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), put = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    put("position", this.pos, 3); put("normal", this.nor, 3); put("color", this.col, 3); put("cell", this.cell, 4); put("more", this.more, 4); g.setIndex(this.idx); g.computeBoundingSphere(); g.boundingSphere.radius += 30;
    return g;
  }
  mesh(day, build) { const m = new THREE.Mesh(this.geometry(), paint({ day, build })); m.customDepthMaterial = depth({ build }); m.castShadow = m.receiveShadow = true; return m; }
}

/* ---- paint: soft edges on every cube, corners that darken, night, and things that ripple */

export const shared = { uTime: { value: 0 }, uCursor: { value: new THREE.Vector4(0, 0, 0, 0) }, uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 9)) } };
let nextRip = 0;
export function ripple(x, z, power = 1) { if (!calm) { shared.uRip.value[nextRip++ % 6].set(x, power, z, 0); } }
export function tickShared(dt) { shared.uTime.value += dt; for (const r of shared.uRip.value) r.w += dt; }
const DAY = { value: new THREE.Vector4(0, 0, 10, 0) }, BUILT = { value: 1 };
export const newDay = (u = 0, half = 12) => ({ value: new THREE.Vector4(0, u, half, 0) }); // how night it is, middle, half width, warmth

const MOVE = `
uniform float uTime, uBuild; uniform vec4 uCursor; uniform vec4 uRip[6];
float lift(vec3 w) {
  float up = uCursor.w * exp(-dot(w.xz - uCursor.xz, w.xz - uCursor.xz) / 5.) * .85;
  for (int i = 0; i < 6; i++) { float t = uRip[i].w; if (t < 1.4) { float d = length(w.xz - uRip[i].xz) - t * 17.; up += uRip[i].y * exp(-t * 2.6 - d * d / 5.); } }
  return up;
}
#ifdef VOX
attribute vec4 cell; attribute vec4 more;
vec3 spin(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1. - cos(a)); }
vec3 place(vec3 p) {
  vec3 l = p - cell.xyz; float s = more.y;
  if (uBuild < 1.) {
    float k = clamp((uBuild * 1.55 - s * .3 - clamp((cell.y + 9.) / 26., 0., 1.) * .25) , 0., 1.), e = 1. - pow(1. - k, 3.), o = e + sin(k * 3.1416) * .12;
    vec3 from = vec3(sin(s * 91.) * 26., -16. + 44. * fract(s * 37.), cos(s * 57.) * 26.);
    p = cell.xyz + from * (1. - o) + spin(l, normalize(vec3(sin(s * 40.), 1., cos(s * 70.))), (1. - e) * 9.) * smoothstep(0., .25, k);
  }
  p.y += lift((modelMatrix * vec4(cell.xyz, 1.)).xyz) * more.w;
  return p;
}
#else
vec3 place(vec3 p) { return p; }
#endif
`;
const wire = (sh, { day = DAY, build = BUILT }) => { sh.uniforms.uTime = shared.uTime; sh.uniforms.uCursor = shared.uCursor; sh.uniforms.uRip = shared.uRip; sh.uniforms.uBuild = build; sh.uniforms.uDay = day; };

export function paint({ day, build, kind = "vox", crate = false, bevel = 0.09, side = THREE.FrontSide, glow = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: kind === "vox", side, shadowSide: THREE.DoubleSide });
  const defs = `${kind === "vox" ? "#define VOX\n" : ""}${crate ? "#define CRATE\n" : ""}#define BEVEL ${bevel.toFixed(3)}\n#define GLOW ${glow.toFixed(2)}\n`;
  m.customProgramCacheKey = () => defs;
  m.onBeforeCompile = (sh) => {
    wire(sh, { day, build });
    sh.vertexShader = defs + sh.vertexShader.replace("#include <common>", `#include <common>\n${MOVE}
      #ifndef VOX
      attribute vec4 fx;
      #endif
      varying vec3 vCube, vWorld; varying vec4 vMore; varying mat3 vBasis;`)
      .replace("#include <begin_vertex>", `vec3 transformed = place(position);
      #ifdef VOX
        vCube = (position - cell.xyz) / cell.w; vMore = more; vBasis = normalMatrix; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
      #else
        vCube = position; vMore = fx; mat3 turned = mat3(instanceMatrix); turned[0] = normalize(turned[0] + 1e-6); turned[1] = normalize(turned[1] + 1e-6); turned[2] = normalize(turned[2] + 1e-6); vBasis = normalMatrix * turned; vWorld = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
      #endif`);
    sh.fragmentShader = defs + sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCube, vWorld; varying vec4 vMore; varying mat3 vBasis; uniform vec4 uDay; uniform float uTime;")
      .replace("#include <color_fragment>", `#include <color_fragment>
      #ifdef VOX
        diffuseColor.rgb *= mix(vec3(.50, .47, .66), vec3(1.), vMore.x);
      #else
        #ifdef CRATE
        { vec3 q = abs(vCube); vec2 f = q.x > q.y ? (q.x > q.z ? vCube.yz : vCube.xy) : (q.y > q.z ? vCube.xz : vCube.xy);
          float e = max(abs(f.x), abs(f.y)), w = fwidth(e) + .004;
          float inside = 1. - smoothstep(.335 - w, .335 + w, e), rim = smoothstep(.335 - w, .335 + w, e) * (1. - smoothstep(.375, .375 + w, e));
          float plank = 1. - smoothstep(.02, .02 + w * 1.4, abs(abs(f.y) - .11));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .80, inside); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .60, max(rim * .75, plank * inside * .55));
        }
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), vec3(.80, .93, .93), .62), vMore.x);
      #endif`)
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
      { float px = length(fwidth(vCube)) * .75, r = clamp(max(BEVEL, px), 0., .22); vec3 q = max(abs(vCube) - (.5 - r), 0.) * sign(vCube); normal = normalize(mix(normal, normalize(vBasis * normalize(q + vec3(1e-6))), .85)); }`)
      .replace("#include <opaque_fragment>", `
      #ifdef VOX
        float lamp = vMore.z;
      #else
        float lamp = GLOW; outgoingLight += vMore.y * vec3(1., .96, .8) * .55;
      #endif
      { float s = ((vWorld.x - vWorld.z) * .7071 - uDay.y) / uDay.z, front = mix(1.9, -1.9, uDay.x), k = smoothstep(front - .45, front + .45, s) * step(.0005, uDay.x);
        vec3 grey = vec3(dot(outgoingLight, vec3(.3, .59, .11))), dark = mix(grey, outgoingLight, .22) * vec3(.27, .36, .62) + vec3(.012, .02, .05);
        outgoingLight = mix(mix(outgoingLight, diffuseColor.rgb * 1.25, lamp), dark, k);
        float live = uDay.x * (1. - uDay.x) * 4.; outgoingLight += vec3(1., .42, .08) * exp(-pow((s - front) / .5, 2.)) * live * .75 * uDay.w; }
      #include <opaque_fragment>`);
  };
  return m;
}
export function depth({ build } = {}) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => "vox-depth";
  m.onBeforeCompile = (sh) => { wire(sh, { build }); sh.vertexShader = "#define VOX\n" + sh.vertexShader.replace("#include <common>", `#include <common>\n${MOVE}`).replace("#include <begin_vertex>", "vec3 transformed = place(position);"); };
  return m;
}

/* ---- loose cubes that fall, fly, bounce and squash */

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
export class Cubes {
  constructor(max, { day, crate = true, size = 1, bevel, glow, cast = true, geometry } = {}) {
    const g = geometry ?? new THREE.BoxGeometry(1, 1, 1); this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute("fx", this.fx);
    this.mesh = new THREE.InstancedMesh(g, paint({ day, kind: "cube", crate, bevel, glow }), max); this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.size = size; this.max = max; this.list = []; this.mesh.count = 0; this.fresh = true;
    this.mesh.setColorAt(0, new THREE.Color("#fff"));
  }
  add(o) {
    if (this.list.length >= this.max) return null;
    const c = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, s: 1, sq: 0, sv: 0, wait: 0, state: "rest", dim: 0, dimTo: 0, flash: 0, hx: 0, hy: 0, hz: 0, hr: 0, i: this.list.length, ...o };
    c.color = new THREE.Color(o.color ?? "#fff"); this.list.push(c); this.fresh = true; c.dirty = true;
    return c;
  }
  drop(c) { const i = this.list.indexOf(c); if (i >= 0) { this.list.splice(i, 1); this.fresh = true; } }
  clear(test) { this.list = this.list.filter((c) => !test(c)); this.fresh = true; }
  tint(c, color) { c.color.set(color); this.fresh = true; }
  // things a cube can do
  fall(c, x, y, z, from, wait = 0, land) { Object.assign(c, { hx: x, hy: y, hz: z, x, z, y: from, vy: 0, state: "fall", wait, land, s: wait ? 0 : 1, rx: 0, rz: 0, n: 0, big: 1 }); c.dirty = true; }
  fly(c, x, y, z, { time = 0.8, high = 6, wait = 0, land, big = 1, turns = 1 } = {}) { Object.assign(c, { fx: c.x, fy: c.y, fz: c.z, hx: x, hy: y, hz: z, state: "fly", t: 0, time, high, wait, land, from: c.s || 1, big, turns, n: 0 }); c.dirty = true; }
  hop(c, power = 7, wait = 0) { if (c.state === "rest" || c.state === "wait-hop") Object.assign(c, { state: "wait-hop", wait, power, n: 0 }); }
  tumble(c, vx, vy, vz) { Object.assign(c, { state: "tumble", wait: 0, vx, vy, vz, wx: rand(-7, 7), wy: rand(-5, 5), wz: rand(-7, 7) }); }
  update(dt, base) {
    let gone = false;
    for (const c of this.list) {
      if (c.wait > 0) { c.wait -= dt; if (c.wait > 0) continue; if (c.s === 0) c.s = c.big ?? 1; c.dirty = true; }
      if (c.state === "fall" || c.state === "wait-hop") {
        if (c.state === "wait-hop") { c.vy = c.power; c.state = "fall"; c.big = c.s; }
        c.vy -= 62 * dt; c.y += c.vy * dt; c.dirty = true;
        if (c.y <= c.hy) { c.y = c.hy; const hit = -c.vy; c.sv -= Math.min(9, hit * 0.42); if (hit > 5 && c.n < 2) { c.vy = hit * 0.3; } else { c.vy = 0; c.state = "rest"; } if (!c.n++ && c.land) { c.land(c, hit); c.land = null; } }
      } else if (c.state === "fly") {
        c.t += dt / c.time; const k = Math.min(1, c.t), e = k * k * (3 - 2 * k); c.dirty = true;
        c.x = mix(c.fx, c.hx, e); c.z = mix(c.fz, c.hz, e); c.y = mix(c.fy, c.hy, e) + Math.sin(k * Math.PI) * c.high; c.s = mix(c.from, c.big, e); c.rx = Math.sin(e * Math.PI) * c.turns; c.ry = c.hr + (1 - e) * c.turns * 3;
        if (k >= 1) { c.rx = c.rz = 0; c.ry = c.hr; c.vy = 0; c.sv -= 5; c.state = "rest"; if (c.land) { c.land(c, 14); c.land = null; } }
      } else if (c.state === "tumble") {
        c.vy -= 42 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt; c.dirty = true;
        if (c.y + (base?.y ?? 0) < SEA + 1) { c.gone = gone = true; c.splash?.(c); }
      }
      if (c.sq || c.sv) { c.sv += (-c.sq * 420 - c.sv * 17) * dt; c.sq += c.sv * dt; c.sq = clamp(c.sq, -0.5, 0.5); if (Math.abs(c.sq) + Math.abs(c.sv) * 0.05 < 0.004) c.sq = c.sv = 0; c.dirty = true; }
      if (c.dim !== c.dimTo) { c.dim = Math.abs(c.dim - c.dimTo) < 0.02 ? c.dimTo : mix(c.dim, c.dimTo, 1 - Math.exp(-dt * 10)); c.dirty = true; }
      if (c.flash > 0) { c.flash = Math.max(0, c.flash - dt * 1.6); c.dirty = true; }
    }
    if (gone) this.clear((c) => c.gone);
    let wrote = this.fresh;
    this.list.forEach((c, i) => { if (!c.dirty && !this.fresh) return; wrote = true; c.dirty = false; this.write(i, c); if (this.fresh) this.mesh.setColorAt(i, c.color); });
    if (wrote) { this.mesh.instanceMatrix.needsUpdate = this.fx.needsUpdate = true; if (this.fresh) { this.mesh.count = this.list.length; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; } this.fresh = false; }
  }
  write(i, c) {
    if (c.wait > 0 && c.s === 0) { this.mesh.setMatrixAt(i, HIDE); return; }
    const s = this.size * c.s, wide = s * (1 - c.sq * 0.55);
    M.compose(P.set(c.x + (c.ox ?? 0), c.y + s * 0.5 * (1 + c.sq), c.z + (c.oz ?? 0)), Q.setFromEuler(E.set(c.rx, c.ry, c.rz)), S.set(wide * (c.wx1 ?? 1), s * (1 + c.sq) * (c.wy1 ?? 1), wide * (c.wz1 ?? 1))); this.mesh.setMatrixAt(i, M);
    this.fx.setXYZW(i, c.dim, Math.min(1, c.flash), 0, 0);
  }
}

/* ---- dust, splashes, wakes and confetti */

export class Dust {
  constructor(max = 1400) {
    const g = new THREE.BoxGeometry(1, 1, 1); this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute("fx", this.fx);
    this.mesh = new THREE.InstancedMesh(g, paint({ kind: "cube", glow: 0.3 }), max); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false; this.max = max; this.live = []; this.mesh.setColorAt(0, new THREE.Color("#fff")); this.mesh.count = 0;
  }
  puff(x, y, z, { n = 8, color = "#fff", speed = 5, up = 4, size = 0.5, life = 0.8, fall = 18, spread = 0.6, drag = 1.5, vx = 0, vz = 0 } = {}) {
    if (calm) return;
    for (let i = 0; i < n && this.live.length < this.max; i++) {
      const a = rand(6.283), s = rand(0.3, 1) * speed;
      this.live.push({ x: x + rand(-spread, spread), y: y + rand(0, spread), z: z + rand(-spread, spread), vx: vx + Math.cos(a) * s, vy: rand(0.4, 1) * up, vz: vz + Math.sin(a) * s, r: rand(6), w: rand(-6, 6), s: size * rand(0.55, 1.2), t: 0, life: life * rand(0.7, 1.3), fall, drag, c: new THREE.Color(Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color) });
    }
  }
  splash(x, z, n = 10) { this.puff(x, SEA + 1, z, { n, color: ["#ffffff", "#d8fbfa", "#a5f0ee"], speed: 6, up: 15, size: 0.9, life: 0.9, fall: 34 }); }
  update(dt) {
    this.live = this.live.filter((p) => (p.t += dt) < p.life);
    this.live.forEach((p, i) => {
      p.vy -= p.fall * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt;
      const k = p.t / p.life, s = p.s * Math.min(1, k * 8 + 0.3) * (1 - k * k);
      M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.r, p.r * 0.7, 0)), S.set(s, s, s)); this.mesh.setMatrixAt(i, M); this.mesh.setColorAt(i, p.c);
    });
    this.mesh.count = this.live.length; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
