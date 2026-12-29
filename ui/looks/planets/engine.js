// The machinery: one scene, the instanced toys in it, and planets that spin, lean, squash and sleep.
import * as THREE from "three";
import { U, MAX, FREE, thingPaint, groundPaint, sky } from "./paint.js";
import { build, world } from "./kit.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const V3 = THREE.Vector3, v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const UP = v3(0, 1, 0), FAR = 26; // the camera's distance

export const canvas = document.querySelector("#stage");
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1.6, 8, 90);
const back = sky(); scene.add(back);
const sun = new THREE.DirectionalLight("#fff", 1);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 2.2; sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.022;
scene.add(sun, sun.target);

/* ---- the page is laid out in "design" pixels: 900 tall, or more if the window is narrow */
export const view = { w: 1440, h: 900, s: 1, W: 1440, H: 900 };
const heard = new Set();
export const onResize = (fn) => { heard.add(fn); fn(); };
let finest = Math.min(2, devicePixelRatio || 1), least = Math.max(1, finest * 0.62), ratio = finest;
function size() {
  const w = innerWidth, h = innerHeight, s = Math.min(w / 1400, h / 900);
  Object.assign(view, { w, h, s, W: w / s, H: h / s });
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(view.H / 200 / FAR)); camera.updateProjectionMatrix();
  back.look.uAspect.value = w / h;
  const cam = sun.shadow.camera, half = Math.max(view.W, view.H) / 200 + 0.8;
  cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.near = 1; cam.far = 60; cam.updateProjectionMatrix();
  sun.position.copy(U.uSun.value).multiplyScalar(28);
  document.documentElement.style.setProperty("--s", s.toFixed(4));
  for (const fn of heard) fn();
}
export const sharp = (n) => { ratio = finest = least = n; size(); return n; };
export const at = (x, y, z = 0) => { const k = (FAR - z) / FAR; return v3(((x - view.W / 2) / 100) * k, ((view.H / 2 - y) / 100) * k, z); };
const pv = v3();
export const toPage = (p, out = { x: 0, y: 0, k: 1 }) => { pv.copy(p).project(camera); out.x = (pv.x * 0.5 + 0.5) * view.w; out.y = (0.5 - pv.y * 0.5) * view.h; out.k = (FAR / (camera.position.z - p.z)) * view.s * 100; return out; }; // k: page pixels per unit there

/* ---- toys: one pool for each kind, drawn in one go */
const toy = thingPaint(), pools = new Map(), growing = new Set();
const ROOM = { grass: 420, flower: 300, puff: 420, bead: 110, confetti: 240, pennant: 110, rock: 90, cloudA: 10, cloudB: 14, cloudC: 24, star: 40, moon: 6, blimp: 1, plane: 1, bird: 40 };
const NOSHADOW = new Set(["puff", "bead", "confetti", "cloudA", "cloudB", "cloudC", "star", "moon", "grass", "flower"]);
class Pool {
  constructor(kind) {
    const room = ROOM[kind] ?? 130, g = build(kind);
    this.mesh = new THREE.InstancedMesh(g, toy.paint, room); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = !NOSHADOW.has(kind); this.mesh.receiveShadow = !/cloud|puff|star|moon|bead|pennant|hoop|blimp/.test(kind); this.mesh.customDepthMaterial = toy.depth;
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3); this.info = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    g.setAttribute("iColor", this.col); g.setAttribute("iInfo", this.info);
    for (const a of [this.col, this.info, this.mesh.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage);
    this.free = Array.from({ length: room }, (_, i) => room - 1 - i); scene.add(this.mesh);
  }
}
const K = new THREE.Color();
export class Toy {
  constructor(kind, planet = FREE, color = "#fff", pop = 1, seed = Math.random()) {
    if (!pools.has(kind)) pools.set(kind, new Pool(kind));
    this.pool = pools.get(kind); this.id = this.pool.free.pop() ?? 0; this.kind = kind; this.v = 0; this.want = pop; this.wait = 0;
    this.pool.mesh.count = Math.max(this.pool.mesh.count, this.id + 1);
    this.pool.info.setXYZW(this.id, planet, pop, 0, seed); this.pool.info.needsUpdate = true; this.tint(color);
  }
  put(m) { m.toArray(this.pool.mesh.instanceMatrix.array, this.id * 16); this.pool.mesh.instanceMatrix.needsUpdate = true; return this; }
  tint(c) { K.set(c); this.pool.col.setXYZ(this.id, K.r, K.g, K.b); this.pool.col.needsUpdate = true; return this; }
  get pop() { return this.pool.info.getY(this.id); } set pop(n) { this.pool.info.setY(this.id, n); this.pool.info.needsUpdate = true; }
  get glow() { return this.pool.info.getZ(this.id); } set glow(n) { if (this.glow !== n) { this.pool.info.setZ(this.id, n); this.pool.info.needsUpdate = true; } }
  grow(want, wait = 0, then) { this.want = want; this.then = then; if (calm) { this.pop = want; then?.(); return this; } this.wait = wait; growing.add(this); return this; }
  kick(v) { if (calm) return; this.v += v; growing.add(this); }
  drop() { growing.delete(this); this.pop = 0; this.pool.free.push(this.id); }
}
function grow(dt) {
  for (const t of growing) {
    if ((t.wait -= dt) > 0) continue;
    const y = t.pop, up = t.want > 0;
    t.v += ((t.want - y) * (up ? 230 : 160) - t.v * (up ? 11 : 20)) * dt;
    t.pop = Math.max(0, y + t.v * dt);
    if (Math.abs(t.v) < 0.03 && Math.abs(t.want - t.pop) < 0.004 || (!up && t.pop <= 0.002)) { t.pop = t.want; t.v = 0; growing.delete(t); const f = t.then; t.then = null; f?.(); }
  }
}

/* ---- planets */
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a1 = v3(), a2 = v3(), m1 = new THREE.Matrix4(), s1 = v3();
const numbers = Array.from({ length: FREE }, (_, i) => i).reverse();
export const planets = new Set();
export class Planet {
  constructor({ kind, colors, seed = 1, detail = 22, bumps = 0.06, r = 0.5, idle = 0.1, soft = 30 }) {
    this.i = numbers.pop(); this.r = this.want = r; this.rv = 0; this.idle = idle; this.soft = soft;
    this.pos = v3(); this.home = v3(); this.vel = v3(); this.q = new THREE.Quaternion(); this.spin = v3(); this.lag = v3(); this.lagv = v3(); this.tip = v3();
    this.s = 0; this.sv = 0; this.night = 0; this.nightTo = 0; this.phase = seed * 2.4; this.bob = 0.045; this.held = false; this.face = null; this.lamps = 1;
    if (kind) { const w = world(detail, bumps, seed), g = groundPaint(this.i, kind, colors, seed); this.rise = w.rise; this.mesh = new THREE.Mesh(w.geometry, g.paint); this.mesh.customDepthMaterial = g.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh); } else this.rise = () => 1;
    U.uNight.value[this.i].set(-0.72, 0.55, 0.42, 0).normalize().setW(0); U.uWave.value[this.i].set(0, 1, 0, 9); U.uMore.value[this.i].set(1, 0, 0, 0);
    planets.add(this);
  }
  matrix() { return U.uPlanet.value[this.i]; }
  // Stand something on the surface. Sizes are in world units, whatever size the planet is.
  stand(dir, size, turn = 0, sink = 0.03, out = m1) {
    q1.setFromUnitVectors(UP, dir); q2.setFromAxisAngle(UP, turn);
    return out.compose(a1.copy(dir).multiplyScalar(this.rise(dir) - sink), q1.multiply(q2), s1.setScalar(size));
  }
  add(kind, dir, size, { color, turn = Math.random() * 6.28, pop = 1, sink } = {}) { return new Toy(kind, this.i, color, pop).put(this.stand(dir, size, turn, sink)); }
  point(dir, high = 0, out = v3()) { return out.copy(dir).multiplyScalar(this.rise(dir) + high / this.r).applyMatrix4(this.matrix()); }
  hit(dir, hard = 1) { // something landed here
    U.uWave.value[this.i].set(dir.x, dir.y, dir.z, calm ? 9 : 0);
    if (calm) return;
    this.vel.addScaledVector(a1.copy(dir).applyQuaternion(this.q), -1.5 * hard); this.sv -= 1.5 * hard;
  }
  poke(hard = 1) { if (!calm) { this.sv -= 2.2 * hard; this.vel.y += 0.5 * hard; } }
  update(dt, t) {
    const drop = this.night * 0.26;
    a1.copy(this.home); a1.y += calm ? 0 : Math.sin(t * 0.8 + this.phase) * this.bob * (1 - this.night * 0.6); a1.y -= drop;
    this.vel.addScaledVector(a2.copy(a1).sub(this.pos), this.soft * dt).multiplyScalar(Math.exp(-dt * 5.2)); this.pos.addScaledVector(this.vel, dt);
    if (calm) this.pos.copy(a1);
    this.rv += ((this.want * (1 - this.night * 0.06) - this.r) * 150 - this.rv * 12.5) * dt; this.r = calm ? this.want : Math.max(0.01, this.r + this.rv * dt);
    if (!this.held) {
      if (this.face && !calm) { a1.copy(this.face.dir).applyQuaternion(this.q); a2.crossVectors(a1, this.face.to); const s = a2.length(), ang = Math.atan2(s, a1.dot(this.face.to)); a2.multiplyScalar(s > 1e-4 ? (ang * 4.2) / s : 0); this.spin.lerp(a2, 1 - Math.exp(-dt * 5)); }
      else { const idle = calm ? 0 : this.idle * (1 - this.night); this.spin.multiplyScalar(Math.exp(-dt * 0.85)); this.spin.y += (idle - this.spin.y) * (1 - Math.exp(-dt * 0.6)); if (this.roll) this.spin.set(0, 0, this.spin.z); }
      const w = this.spin.length(); if (w > 1e-5) this.q.premultiply(q1.setFromAxisAngle(a1.copy(this.spin).divideScalar(w), w * dt)).normalize();
      if (calm) this.spin.set(0, 0, 0);
    }
    a1.copy(this.spin); if (a1.length() > 9) a1.setLength(9);
    this.lagv.addScaledVector(a2.copy(a1).sub(this.lag), 95 * dt).multiplyScalar(Math.exp(-dt * 5.5)); this.lag.addScaledVector(this.lagv, dt); if (calm) this.lag.set(0, 0, 0);
    this.sv += (-this.s * 210 - this.sv * 8) * dt; this.s = clamp(this.s + this.sv * dt, -0.4, 0.4);
    const breathe = this.night && !calm ? Math.sin(t * 1.5) * 0.018 * this.night : 0, s = this.s + breathe - this.night * 0.03;
    // turn, then squash, then tip, so a squash is always up and down on the page
    q1.setFromEuler(this.tilt ??= new THREE.Euler()); this.tilt.set(this.tip.x, this.tip.y, this.tip.z);
    q1.setFromEuler(this.tilt);
    const m = this.matrix(); m.compose(this.pos, q1, s1.set(1 - s * 0.55, 1 + s, 1 - s * 0.55)); m.multiply(m1.makeRotationFromQuaternion(this.q)); m.scale(s1.setScalar(this.r));
    U.uBend.value[this.i].set(this.lag.x + this.lagv.x * 0.02, this.lag.y, this.lag.z + (this.lean ?? 0), 1 / this.r);
    this.nightK = clamp((this.nightK ?? this.nightTo) + Math.sign(this.nightTo - (this.nightK ?? 0)) * dt / (calm ? 0.3 : 1.7), 0, 1); this.night = smooth(0, 1, this.nightK); U.uNight.value[this.i].w = this.night;
    const lampTo = this.nightTo ? (this.nightK > 0.85 ? 0 : 1) : 1; this.lamps += Math.sign(lampTo - this.lamps) * Math.min(Math.abs(lampTo - this.lamps), dt * (lampTo ? 3 : 0.75)); U.uMore.value[this.i].x = this.lamps;
    U.uWave.value[this.i].w += dt;
  }
  gone() { planets.delete(this); if (this.mesh) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); } numbers.push(this.i); }
}

/* ---- the clock */
export const mouse = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0 };
addEventListener("pointermove", (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = 1 - (e.clientY / innerHeight) * 2; });
export const camIn = { z: 0 };
export function run(each) {
  let last = performance.now(), slow = 0, t = 0, next = 0, wait = 4, rest = 0, drops = 0;
  addEventListener("resize", size);
  const frame = () => {
    next = 0; if (document.hidden) return;
    next = requestAnimationFrame(frame);
    const now = performance.now(), gap = (now - last) / 1000, dt = Math.min(0.04, gap); last = now; t += dt; U.uTime.value = calm ? 1 : t;
    if (gap < 0.2) slow = slow * 0.97 + gap * 0.03; // a slow machine gets fewer pixels, not fewer frames, and gets them back when it has calmed down
    if (t > wait && slow > 0.024 && ratio > least) { ratio = Math.max(least, ratio * 0.8); slow = 0.016; wait = t + 2; rest = t + 8 * ++drops; size(); } else if (ratio < finest && t > rest && slow < 0.0185) { ratio = Math.min(finest, ratio / 0.8); wait = t + 1; rest = t + 8 * drops; size(); }
    if (!calm) { mouse.vx += ((mouse.x - mouse.sx) * 24 - mouse.vx * 9) * dt; mouse.vy += ((mouse.y - mouse.sy) * 24 - mouse.vy * 9) * dt; mouse.sx += mouse.vx * dt; mouse.sy += mouse.vy * dt; }
    camera.position.set(mouse.sx * 0.42, mouse.sy * 0.26, FAR + camIn.z); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    back.look.uLook.value.set(mouse.sx, mouse.sy);
    grow(dt); for (const p of planets) p.update(dt, t);
    each(dt, t); back.repaint(renderer); renderer.render(scene, camera);
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = performance.now(); if (!next) next = requestAnimationFrame(frame); } });
  size();
  // get every shader ready first (in the background, where the browser can), so the opening doesn't stutter
  const warm = new THREE.Group(), g = new THREE.PlaneGeometry(0.001, 0.001); for (const x of new Set(scene.children.map((o) => o.customDepthMaterial).filter(Boolean))) warm.add(new THREE.Mesh(g, x)); const it = new THREE.InstancedMesh([...pools.values()][0].mesh.geometry, toy.depth, 1); warm.add(it); scene.add(warm);
  const hidden = scene.children.filter((o) => !o.visible); for (const o of hidden) o.visible = true;
  renderer.compileAsync(scene, camera).catch(() => {}).then(() => { scene.remove(warm); for (const o of hidden) o.visible = false; last = performance.now(); next = requestAnimationFrame(frame); });
}
