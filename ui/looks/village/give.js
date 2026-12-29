// Your land. Roll a snowball away from a friend's cabin and they get more room. The bigger the ball, the more space.
import { THREE, Kit, clay, chance, clamp, mix, step, place, Spring, tint, calm, pillow, round } from "./kit.js";
import { height, vn } from "./land.js";
import { chimney } from "./homes.js";

const along = (gb) => (gb > 0 ? 0.17 * gb ** 0.75 : gb * 0.06), Z = [5.5, 8.05, 10.65, 13.35, 16.1], X0 = 6.7, SNOW = 0xe9f4ff;
export const radius = (gb) => 0.3 + 0.1 * Math.sqrt(Math.max(0, gb));

function snowball(seed) { // lumpy, with bits of the field stuck in it, so you can see it turn
  const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), v = new THREE.Vector3(), r = chance(seed), c = new THREE.Color(), o = seed * 7.3;
  const f = (a) => 1 + 0.085 * (vn(a.x * 2.4 + o, a.y * 2.4 + a.z * 1.9) - 0.5) + 0.06 * (vn(a.y * 5 + o, a.z * 5 - a.x * 3) - 0.5) + 0.045 * (vn(a.z * 9 + a.y * 4, a.x * 9 + o) - 0.5);
  const bits = Array.from({ length: 5 }, () => new THREE.Vector3(r(-1, 1), r(-1, 1), r(-1, 1)).normalize());
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).normalize(); const k = f(v); p.setXYZ(i, v.x * k, v.y * k, v.z * k); const d = vn(v.x * 4 + o, v.y * 4 + v.z * 3), e = Math.max(...bits.map((b) => v.dot(b))); c.setRGB(0.80, 0.90, 1).lerp(c2.setRGB(0.52, 0.72, 0.96), step(0.45, 0.95, d) * 0.75 + step(0.95, 0.985, e) * 0.4); c.toArray(col, i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); const m = weld(g); const k = new Kit(); k.add(m, 0xffffff, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0.1);
  bits.forEach((b, i) => { const o3 = new THREE.Object3D(); o3.position.copy(b).multiplyScalar(0.98); o3.lookAt(0, 0, 0); o3.rotateZ(r(0, 6)); o3.updateMatrix(); if (i % 2) k.add(new THREE.CylinderGeometry(0.022, 0.03, 0.42, 5), 0x7a4a36, o3.matrix); else k.add(new THREE.IcosahedronGeometry(0.075, 0), i ? 0x8a6a86 : 0x1f8f78, o3.matrix); });
  return k;
}
const c2 = new THREE.Color();
function weld(g) { const p = g.attributes.position, n = g.attributes.normal, map = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`; // smooth normals
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a); c.sub(a); b.cross(c); for (let q = 0; q < 3; q++) { const k = key(i + q), s = map.get(k); if (s) s.add(b); else map.set(k, b.clone()); } }
  for (let i = 0; i < p.count; i++) { a.copy(map.get(key(i))).normalize(); n.setXYZ(i, a.x, a.y, a.z); } return g; }

const BRIGHT = new THREE.Color(1.16, 1.12, 1.08);
class Lane {
  constructor(field, i, id) {
    const { ctx } = field, z = Z[i], x0 = (this.x0 = X0 - (i === 4 ? 0.5 : 0) + (10 - z) * 0.05); Object.assign(this, { field, ctx, i, id, z, side: 0, sideV: 0, sideTo: 0, v: 0, held: false, bumps: 0 });
    this.gb = this.want(); this.to = this.gb; this.mesh = snowball(i + 3).mesh(clay({ cover: 0, white: BRIGHT })); ctx.scene.add(this.mesh); this.size = new Spring(1, 260, 10); this.spin = new THREE.Quaternion(); this.track = Array.from({ length: 220 }, (_, n) => 0.32 * Math.sin(n * 0.09 + i * 2) * step(2, 22, n) + 0.1 * Math.sin(n * 0.23 + i)); this.at = new THREE.Vector3(); this.brush = 0; this.pop = 1;
    const wiggle = this.track[Math.round(this.gb)] ?? 0; this.side = this.sideTo = wiggle;
    this.say = ctx.words.sign({ at: this.at, text: "", kind: "plain", posts: false, cls: "gb" });
    const wrap = (this.hit = ctx.words.hit({ at: this.at, w: 2, h: 2, label: "", tag: "label", cls: "grab" })); wrap.at = this.at; const input = (this.input = document.createElement("input")); input.type = "range"; input.min = 0; input.step = ctx.core.STEP; wrap.el.append(input);
    input.addEventListener("input", () => { this.set(Number(input.value)); this.shove = 0.6; }); input.addEventListener("focus", () => { if (input.matches(":focus-visible")) this.peek(true); }); input.addEventListener("blur", () => this.peek(false));
    wrap.el.addEventListener("pointerdown", (e) => { e.preventDefault(); this.grab(e); }); wrap.el.addEventListener("pointerenter", () => { if (!this.held) { this.size.kick(1.2); this.near = true; } }); wrap.el.addEventListener("pointerleave", () => { this.near = false; });
    this.boxes = new THREE.InstancedMesh(field.box, field.boxMat, 21); this.boxes.castShadow = this.boxes.receiveShadow = true; this.boxes.frustumCulled = false; ctx.scene.add(this.boxes); this.jolt = new Spring(0, 260, 9);
    this.flag = new Kit().tube(0.035, 0.045, 1.5, 0xfff0d2, 0, 0.75, 0, { seg: 6 }).add(new THREE.ConeGeometry(0.24, 0.62, 3).rotateZ(-Math.PI / 2), 0xff4d3a, [0.3, 1.28, 0], [0, 0, 0], [1, 1, 0.2], 0.5).mesh(clay({ cover: 0.2 })); this.flagUp = new Spring(0, 220, 14); ctx.scene.add(this.flag);
    if (id) this.cabin(); this.update(true); for (let g = 0; g <= this.gb; g += 0.4 + g * 0.02) this.press(g);
    ctx.risers.push({ x: this.x0 + 3, z, set: (g) => { this.pop = g; } });
  }
  cabin() { const { ctx, z } = this, f = ctx.core.friend(this.id), x = this.x0 - 1.75, y = height(x, z - 0.2) - 0.06, k = new Kit(), log = [0x9c5f3c, 0xa8683f], c = (this.paint = tint(f.color)), w = 1.75, d = 1.35; for (let n = 0; n < 5; n++) k.box(w + (n % 2 ? 0.12 : 0), 0.2, d + (n % 2 ? 0 : 0.12), log[n % 2], 0, 0.14 + n * 0.19, 0, { r: 0.08 });
    k.gable(d, 0.62, w - 0.05, log[0], 0, 1.0, 0, { turn: [0, Math.PI / 2, 0] }).box(0.42, 0.72, 0.1, 0xffffff, 0.42, 0.45, d / 2 + 0.05, { r: 0.03 }).box(0.5, 0.42, 0.1, 0xfff0d2, -0.32, 0.62, d / 2 + 0.05, { r: 0.03 }).box(0.38, 0.3, 0.12, 0xffab4d, -0.32, 0.62, d / 2 + 0.06, { r: 0.02, glow: 3 }); const a = 0.76; for (const q of [1, -1]) { k.add(new THREE.BoxGeometry(w + 0.36, 0.1, 1.12), 0xffffff, [0, 1.3, q * 0.42], [a * q, 0, 0]); pillow(k, w + 0.38, 1.1, 0.24, this.i * 3 + q + 2, [0, 1.36, q * 0.44], q > 0 ? [a, 0, 0] : [a, Math.PI, 0]); } chimney(k, 0.5, 1.25, -0.1, 0.7);
    this.mat = clay({ cover: 0.4 }); const m = (this.house = k.mesh(this.mat)); m.position.set(x, y, z - 0.25); m.rotation.y = 0.22; ctx.scene.add(m); this.lamp = ctx.lamps.add(x + 0.1, z + 0.75, 2.7, 0xff9a3c, 0.7); ctx.land.plan.spot(x, z, 1.8, 0.45); ctx.risers.push({ x, z, set: (g) => m.scale.set(0.45 + 0.3 * g, Math.max(0.001, g) * 0.68, 0.45 + 0.3 * g) });
    this.name = ctx.words.sign({ at: new THREE.Vector3(x - 1.75, y + 0.55, z + 0.35), text: f.name, kind: "wood" }); }
  want() { return this.id ? this.ctx.core.friend(this.id).gets : this.field.newSize; }
  limits() { const { core } = this.ctx, spare = core.giving().spare; if (!this.id) return [10, Math.max(10, Math.min(core.MOST, spare))]; const f = core.friend(this.id), least = Math.ceil(f.using / core.STEP) * core.STEP; return [least, Math.max(least, Math.min(core.MOST, f.gets + spare))]; }
  update(now) {
    if (!this.held) this.to = this.want(); if (now) this.gb = this.to; const f = this.id && this.ctx.core.friend(this.id), [lo, hi] = this.limits(); this.input.min = lo; this.input.max = hi; this.input.value = this.want(); this.input.setAttribute("aria-label", f ? `Space for ${f.name}` : "Space for a new code"); this.input.setAttribute("aria-valuetext", this.ctx.core.gb(this.want()));
    const n = f ? Math.round(f.using / 10 + 0.3) : 0; if (f) { this.count = n; C.copy(tint(f.color)); this.jolt.kick(now ? 0 : 0.4); for (let q = 0; q < n; q++) this.boxes.setColorAt(q, C2.copy(C).lerp(CRATE, q % 2 ? 0.3 : 0.08)); if (this.boxes.instanceColor) this.boxes.instanceColor.needsUpdate = true; } this.boxes.count = n; this.leaving = f?.leaving; this.fresh = true;
  }
  centre(gb) { return this.x0 + along(gb) + radius(gb); }
  amount(x) { let lo = -30, hi = 260; for (let n = 0; n < 16; n++) { const m = (lo + hi) / 2; if (this.x0 + along(m) + radius(m) < x) lo = m; else hi = m; } return (lo + hi) / 2; }
  set(wanted) { if (this.id) { const out = this.ctx.core.give(this.id, wanted); if (!this.held) this.to = out.size; return out; } const [lo, hi] = this.limits(), size = clamp(Math.round(wanted / 5) * 5, lo, hi); this.field.newSize = size; if (!this.held) this.to = size; this.input.value = size; return { size, why: wanted > hi ? `That's all you can spare. ${this.ctx.core.gb(this.ctx.core.giving().keep)} always stays free for you.` : "" }; }
  peek(on) { this.near = on; this.flagUp.to = on ? 1 : 0; }

  grab(e) {
    const p = this.ctx.ground(e, this.at.y), el = this.hit.el; try { el.setPointerCapture(e.pointerId); } catch {} this.held = true; this.peek(true); this.size.kick(3); document.body.classList.add("rolling"); const dx = this.at.x - p.x, dz = this.at.z - p.z; let told = "";
    const move = (ev) => { const q = this.ctx.ground(ev, this.at.y), [lo, hi] = this.limits(), raw = this.amount(q.x + dx); this.to = raw < lo ? lo - 5 * (1 - Math.exp((raw - lo) / 14)) : raw > hi ? hi + 6 * (1 - Math.exp((hi - raw) / 14)) : raw; this.sideTo = clamp(q.z + dz - this.z, -0.62, 0.62);
      const near = Math.round(raw / 5) * 5; if (near !== this.want() || raw < lo - 4 || raw > hi + 4) { const out = this.set(raw); if (out.why && out.why !== told && (raw < lo - 7 || raw > hi + 7)) { told = out.why; this.jolt.kick(4); this.ctx.tell(out.why, this.id && raw < lo ? { text: "Take it back", go: () => { this.ctx.core.takeBack(this.id); } } : null); } if (!out.why) told = ""; } };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); this.held = false; this.peek(false); this.near = true; this.to = this.want(); this.size.kick(-4); document.body.classList.remove("rolling"); this.input.focus({ preventScroll: true }); if (Math.abs(this.v) > 20 || this.moved) this.ctx.puffs.burst(this.at.x, this.at.y - this.r * 0.7, this.at.z + this.r * 0.5, 10, { speed: 1.8, size: 0.13 }); this.moved = false; };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }
  press(gb) { const r = radius(gb), x = this.x0 + along(gb) + r; this.ctx.snowmap.press(x, this.z + (this.track[clamp(Math.round(gb), 0, 219)] ?? 0), r * 1.3, 0.17 + r * 0.1); }

  frame(dt, time, wake) {
    const was = this.gb, side = this.side; // a heavy ball lags behind your hand, then runs on a little
    if (calm) { this.gb = this.to; this.side = this.held ? this.sideTo : this.side; } else { const m = 0.55 + radius(this.gb) * 0.7, k = (this.held ? 210 : 120) / m, c = (this.held ? 21 : 15) / Math.sqrt(m); for (let n = 0; n < 3; n++) { const h = dt / 3; this.v += ((this.to - this.gb) * k - this.v * c) * h; this.gb = Math.max(0, this.gb + this.v * h); this.sideV += ((this.sideTo - this.side) * k * 0.6 - this.sideV * c) * h; this.side += this.sideV * h; } }
    const [lo] = this.id ? this.limits() : [0], using = this.id ? this.ctx.core.friend(this.id).using : 0; if (this.gb < using && this.v < 0) { this.jolt.kick(-this.v * 0.02); this.v *= -0.35; this.gb = using; }
    const r = (this.r = radius(this.gb)), x = this.centre(this.gb), z = this.z + this.side, dx = x - (this.last ?? x), dz = this.side - side; this.last = x; const dist = Math.hypot(dx, dz);
    if (dist > 0.0004) { AX.set(dz, 0, -dx).normalize(); this.spin.premultiply(QQ.setFromAxisAngle(AX, dist / r)).normalize(); this.moved = true;
      this.track[clamp(Math.round(this.gb), 0, 219)] = this.side; const a = Math.min(was, this.gb), b = Math.max(was, this.gb); for (let g = a; g <= b + 0.01; g += 1.4) { const n = clamp(Math.round(g), 0, 219); if (Math.abs(g - was) > 0.01) this.track[n] = mix(this.track[n], this.side, 0.8); this.press(g); }
      this.brush += dist * (6 + r * 9); while (this.brush > 1 && !calm) { this.brush--; const q = Math.random() * 2 - 1, f = Math.sign(dx) || 1; this.ctx.puffs.puff(x + f * r * 0.7, height(x, z) + 0.12, z + q * r * 0.7, { v: [f * (0.6 + Math.random() * 2.2), 1.2 + Math.random() * 2.4, q * 1.6 + 0.4], size: 0.05 + Math.random() * 0.12 * (0.6 + r * 0.5), life: 0.75, grav: 9, floor: height(x, z) }); } }
    if (this.gb > 1) { this.sweep = ((this.sweep ?? this.i * 7) + 0.8) % (this.gb + 0.8); this.press(Math.min(this.gb, this.sweep)); } // keeps its own groove clear
    const s = this.size.tick(dt), fast = clamp(Math.abs(dist / Math.max(dt, 0.001)) / 14), y = height(x, z) - 0.1 + r * 0.93; this.at.set(x, y, z); this.mesh.position.set(x, y + (calm ? 0 : Math.abs(Math.sin(x * 5)) * 0.05 * fast) - (1 - this.pop) * r * 2, z); this.mesh.quaternion.copy(this.spin); const k = r * this.pop; this.mesh.scale.set(k * (1 + (1 - s) * 0.35), k * s, k * (1 + (1 - s) * 0.35));
    this.say.at.set(x, y + (r < 0.62 ? r + 0.42 : 0), z + r * 0.3); const text = this.ctx.core.gb(Math.round((this.held ? this.want() : this.to) / 5) * 5); if (this.said !== text) this.say.say((this.said = text)); this.say.el.classList.toggle("over", r < 0.62); if (Math.abs((this.hit.rr ?? 0) - r) > 0.04) { this.hit.rr = r; this.hit.ww = this.hit.hh = r * 2.25; this.hit.size(); }
    this.jolt.tick(dt); this.flagUp.tick(dt); this.flag.visible = this.flagUp.at > 0.02; if (this.flag.visible) { const hi = this.limits()[1], fx = Math.max(this.centre(hi) + radius(hi), 0) + 0.12; this.flag.position.set(fx, height(fx, this.z) - (1 - this.flagUp.at) * 1.6, this.z - 0.5); this.flag.rotation.y = Math.sin(time * 4) * 0.25; }
    if (this.boxes.count && (this.fresh || Math.abs(this.jolt.v) + Math.abs(this.jolt.at) > 0.002 || this.pop < 1)) { for (let n = 0; n < this.boxes.count; n++) { const bx = this.x0 + along(n * 10 + 7) - 0.12, k2 = this.pop * (this.leaving ? 0.62 : 1); this.boxes.setMatrixAt(n, place(bx + this.jolt.at * -0.04 * (n + 1), height(bx, this.z) + 0.16 * k2 + Math.max(0, this.jolt.at) * 0.1, this.z + (n % 2 ? 0.1 : -0.08), 0, (n % 3) * 0.22 - 0.2, this.jolt.at * 0.08, k2)); } this.boxes.instanceMatrix.needsUpdate = true; this.fresh = false; }
    if (this.mat) { this.mat.u.uGlow.value = wake; this.lamp.power = 0.7 * wake; }
  }
}
const AX = new THREE.Vector3(), QQ = new THREE.Quaternion(), C = new THREE.Color(), C2 = new THREE.Color(), CRATE = new THREE.Color(0xfff0d2);

class Snowman { // holds a code nobody has used yet
  constructor(field, code, n, from) {
    const { ctx } = field; Object.assign(this, { ctx, code: code.code, t: from && !calm ? 0 : 9, from }); const x = [-0.8, 14.6, 14.8, 14.8][n % 4], z = [13.6, 13.9, 9.6, 5.6][n % 4], y = height(x, z) - 0.08, s = (this.s = 0.72 + Math.cbrt(code.size) * 0.085); this.n = n; this.at = { x, z }; this.r = 1.2; this.pos = new THREE.Vector3(x, y, z); this.root = new THREE.Group(); this.root.position.copy(this.pos); this.root.scale.setScalar(s); ctx.scene.add(this.root);
    const mat = clay({ cover: 0 }); this.low = new THREE.Mesh(weldless(0.72, n), mat); this.low.position.y = 0.6; this.mid = new THREE.Mesh(weldless(0.52, n + 4), mat); this.mid.position.y = 1.5; this.head = new THREE.Group(); this.head.position.y = 2.18; const k = new Kit(), coal = 0x2a1d38, scarf = [0xe03c2c, 0x2f86d6, 0xf2a51f, 0x19a586][n % 4]; const h = new THREE.Mesh(weldless(0.4, n + 8), mat); for (const q of [-0.14, 0.14]) k.ball(0.055, coal, q, 0.09, 0.36, { seg: 1 }); for (let i = -2; i < 3; i++) k.ball(0.03, coal, i * 0.075, -0.13 - (2 - Math.abs(i)) * 0.03, 0.36, { seg: 1 }); k.add(new THREE.ConeGeometry(0.07, 0.42, 8).rotateX(Math.PI / 2), 0xff8a2a, [0, 0, 0.56], [0, 0, 0], [1, 1, 1], 0.4).tube(0.3, 0.3, 0.32, coal, 0, 0.52, -0.02, { seg: 14 }).tube(0.46, 0.46, 0.06, coal, 0, 0.36, -0.02, { seg: 16 }).tube(0.31, 0.31, 0.09, scarf, 0, 0.42, -0.02, { seg: 14, glow: 0.2 }); this.head.add(h, k.mesh(mat));
    const b = new Kit(); b.add(new THREE.TorusGeometry(0.36, 0.11, 8, 18).rotateX(Math.PI / 2), scarf, [0, 1.9, 0], [0, 0, 0], [1, 1, 1], 0.25).box(0.2, 0.62, 0.1, scarf, 0.24, 1.6, 0.45, { r: 0.04, turn: [0.1, 0, 0.15], glow: 0.25 }); for (const q of [-1, 1]) b.tube(0.03, 0.045, 0.95, 0x7a4a36, q * 0.82, 1.62, 0.1, { seg: 5, turn: [0, 0, q * -1.1] }); for (const yy of [1.35, 1.6]) b.ball(0.05, coal, 0, yy, 0.52, { seg: 1 }); this.extra = b.mesh(mat); for (const m of [this.low, this.mid, h]) m.castShadow = m.receiveShadow = true; this.root.add(this.low, this.mid, this.head, this.extra); this.nod = new Spring(0, 90, 8); this.hop = new Spring(0, 160, 8);
    ctx.land.plan.spot(x, z, 1.3, 0.4); const say = `${ctx.core.gb(code.size)}, ${code.left.replace(" left", " to use it")}`; this.sign = ctx.words.sign({ at: new THREE.Vector3(x, y + 0.42 * s, z + 1.05), text: code.code, kind: "paper", click: () => ctx.copy(code.code, this.sign), label: `Copy code ${code.code}, ${say}`, posts: false, snow: true, on: !from || calm, cls: "code" });
    this.hit = ctx.words.hit({ at: new THREE.Vector3(x, y + 1.6 * s, z), w: 1.7 * s, h: 2.0 * s, label: `Cancel code ${code.code}`, enter: () => { this.hop.kick(3); ctx.info.show(new THREE.Vector3(x, y + 3.75 * s, z), say, "Click the snowman to cancel it"); }, leave: () => ctx.info.hide(), click: () => { ctx.info.hide(); const undo = ctx.core.cancelCode(this.code); ctx.tell(`${this.code} won't work anymore`, { text: "Undo", go: undo }); } });
    if (from && !calm) { this.low.visible = this.mid.visible = this.head.visible = this.extra.visible = false; }
  }
  frame(dt, time, wake, eye) {
    this.t += dt; const t = this.t, s = this.s; // three balls bounce in and stack up
    if (this.from) { const parts = [[this.low, 0, 0.6], [this.mid, 0.28, 1.5], [this.head, 0.52, 2.18]]; for (const [m, late, y] of parts) { const k = clamp((t - late) / 0.55); m.visible = k > 0; const e = k; m.position.set(mix((this.from.x - this.pos.x) / s, 0, e), y + (1 - e) * 0 + Math.sin(e * Math.PI) * 3.2, mix((this.from.z - this.pos.z) / s, 0, e)); if (k >= 1 && !m.done) { m.done = true; this.hop.kick(-3); this.ctx.puffs.burst(this.pos.x, this.pos.y + y * s, this.pos.z + 0.4, 9, { speed: 2, size: 0.13 }); } } if (t > 1.1) { this.extra.visible = true; this.sign.wanted = true; this.from = null; for (const [m, , y] of parts) m.position.set(0, y, 0); } }
    this.hop.tick(dt); const q = this.hop.at * 0.12; this.root.scale.set(s * (1 - q * 0.5) * wake, s * (1 + q) * wake, s * (1 - q * 0.5) * wake); const yaw = clamp(Math.atan2(eye.x - this.pos.x, Math.max(2.5, 9 - Math.abs(eye.z - this.pos.z) * 0.2)), -0.9, 0.9), up = clamp((eye.z - this.pos.z) * 0.03, -0.35, 0.25); this.nod.to = yaw; this.head.rotation.set(up, this.nod.tick(dt), calm ? 0 : Math.sin(time * 1.4 + this.n) * 0.04);
  }
  gone() { this.ctx.puffs.burst(this.pos.x, this.pos.y + 1.2, this.pos.z, 34, { speed: 3.4, size: 0.24, life: 1.2, floor: this.pos.y }); this.ctx.scene.remove(this.root); this.ctx.words.drop(this.sign); this.ctx.words.drop(this.hit); }
}
function weldless(r, seed) { const g = new THREE.IcosahedronGeometry(r, 4), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = r * (1 + 0.05 * Math.sin(v.x * 6 + seed) * Math.sin(v.y * 5 + seed * 2) * Math.sin(v.z * 7)); p.setXYZ(i, v.x * k, v.y * k, v.z * k); n.setXYZ(i, v.x, v.y, v.z); } const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c[i * 3] = 0.82; c[i * 3 + 1] = 0.92; c[i * 3 + 2] = 1; } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g; }

export class Field {
  constructor(ctx) {
    this.ctx = ctx; this.newSize = 20; const k = new Kit(); k.box(0.46, 0.4, 0.48, 0xffffff, 0, 0, 0, { r: 0.05, glow: 0.4 }).box(0.1, 0.41, 0.49, 0xfff0cf, 0, 0.002, 0, { r: 0, glow: 0.3 }); this.box = k.geo(); this.boxMat = clay({ cover: 0.15 });
    this.lanes = ctx.core.friends().slice(0, 4).map((f, i) => new Lane(this, i, f.id)); this.fresh = new Lane(this, 4, null);
    this.make = ctx.words.sign({ at: new THREE.Vector3(this.fresh.x0 - 2.25, height(4, 15.7) + 0.72, 15.95), text: "Make a code", kind: "amber", click: () => { const got = ctx.core.giveCode(this.newSize); if (got.no) ctx.tell(got.no); } });
    this.men = new Map(); this.update(true);
  }
  update(now) { const codes = this.ctx.core.codes(); for (const [code, m] of this.men) if (!codes.some((c) => c.code === code)) { m.gone(); this.men.delete(code); } for (const c of codes) if (!this.men.has(c.code)) { let n = 0; const used = [...this.men.values()].map((m) => m.n); while (used.includes(n)) n++; this.men.set(c.code, new Snowman(this, c, n, now ? null : this.fresh.at.clone())); if (!now) { this.fresh.gb = 0; this.newSize = 20; } } for (const l of [...this.lanes, this.fresh]) l.update(now); }
  things() { return [...this.lanes, ...this.men.values()]; }
  frame(dt, time, wake, eye) { for (const l of this.lanes) l.frame(dt, time, wake); this.fresh.frame(dt, time, wake); for (const m of this.men.values()) m.frame(dt, time, wake, eye); }
}
