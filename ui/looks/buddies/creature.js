// One squishy creature: its body, face, springs, moods and whatever is in its belly.
import * as THREE from "three";
import { CAST, CAPTIP, nightcap } from "./cast.js";
import { skin, front, smin, ell, cap } from "./sdf.js";
import * as F from "./flesh.js";
import { part } from "./snacks.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
export const bump = (t, a, b, c, d) => ease(clamp((t - a) / (b - a || 1e-6), 0, 1)) * (1 - ease(clamp((t - c) / (d - c || 1e-6), 0, 1)));
class Spring {
  constructor(v = 0, k = 140, d = 11) { this.x = this.t = v; this.u = 0; this.k = k; this.d = d; }
  step(dt) { this.u += ((this.t - this.x) * this.k - this.u * this.d) * dt; this.x += this.u * dt; }
}
export { Spring, lerp, clamp, ease };

const shapes = {}, ball = new THREE.SphereGeometry(1, 32, 22), dome = new THREE.SphereGeometry(1, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), drop = new THREE.SphereGeometry(1, 20, 16);
{ const p = drop.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - 0.75 * y * y : 1; p.setXYZ(i, p.getX(i) * k, y * (y > 0 ? 1.5 : 1), p.getZ(i) * k); } drop.computeVertexNormals(); }
function shape(kind, mini) {
  const key = kind + mini; if (shapes[key]) return shapes[key];
  const c = CAST[kind], w = c.span, z = (x, y) => front(c.sdf, x, y);
  const out = shapes[key] = { body: skin(c.sdf, [-w - 0.1, -0.1, -w], [w + 0.1, c.H + 0.45, w + 0.25], c.step * (mini ? 1.6 : 1)), z };
  if (c.win[1]) {
    const p = out.body.attributes.position, from = out.body.index.array, keep = [], near = (i) => p.getZ(i) > 0 && Math.abs(p.getX(i)) < c.win[1] + 0.12 && Math.abs(p.getY(i) - c.win[0]) < c.win[2] + 0.12; // only the belly needs glass
    for (let i = 0; i < from.length; i += 3) if (near(from[i])) keep.push(from[i], from[i + 1], from[i + 2]);
    out.pane = new THREE.BufferGeometry(); out.pane.attributes.position = p; out.pane.attributes.normal = out.body.attributes.normal; out.pane.setIndex(keep);
    const [y, rx, ry, pow] = c.win, pts = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a), px = rx * Math.sign(k) * Math.abs(k) ** (2 / pow), py = y + ry * Math.sign(s) * Math.abs(s) ** (2 / pow); pts.push(new THREE.Vector3(px, py, z(px, py) - 0.005)); }
    out.rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, kind === "big" ? 0.055 : 0.046, 12, true);
  }
  if (c.belt) {
    const pts = [], prof = [];
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; let r = 2; for (let n = 0; n < 60; n++) { const d = c.sdf(Math.sin(a) * r, c.belt, Math.cos(a) * r); if (d < 0.002) break; r -= d * 0.7; } pts.push([Math.sin(a) * (r + 0.02), Math.cos(a) * (r + 0.02)]); }
    const pos = [], idx = [], H = [[-0.085, -0.03], [-0.085, 0.03], [-0.05, 0.05], [0.05, 0.05], [0.085, 0.03], [0.085, -0.03]];
    for (let i = 0; i <= 48; i++) for (const [h, o] of H) { const [x, zz] = pts[i % 48], l = Math.hypot(x, zz); pos.push(x * (1 + o / l), c.belt + h, zz * (1 + o / l)); }
    for (let i = 0; i < 48; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j, b = a + 6; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    out.belt = new THREE.BufferGeometry(); out.belt.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.belt.setIndex(idx); out.belt.computeVertexNormals();
  }
  return out;
}
let armShape, capShape;
const arm = () => (armShape ??= skin((x, y, z) => smin(smin(cap(x, y, z, 0, 0.02, 0, 0, -0.42, 0.02, 0.125, 0.115), ell(x, y, z, 0, -0.56, 0.03, 0.165, 0.17, 0.13), 0.1), ell(x, y, z, 0, -0.5, 0.16, 0.06, 0.09, 0.08), 0.06), [-0.3, -0.85, -0.3], [0.3, 0.3, 0.4], 0.034));

export class Creature {
  constructor(kind, skinSet, { size = 1, mini = false, seed = Math.random() * 100 } = {}) {
    const c = this.c = CAST[kind], U = this.U = F.uniforms(), sh = this.sh = shape(kind, mini);
    Object.assign(this, { kind, size, mini, seed, group: new THREE.Group(), snacks: [], acts: [], life: seed, asleep: 0, wantSleep: 0, mood: 0, hop: 0, hopV: 0, squint: 0, look: null, blinkIn: 1 + Math.random() * 4, extra: {} });
    this.group.scale.setScalar(size);
    U.uH.value = c.H; U.uMy.value = c.mouth.y; U.uBc.value.set(...c.tum.c); U.uBr.value.set(...c.tum.r); U.uM.value.set(0, c.mouth.y, c.mouth.w, c.mouth.smile); U.uTeeth.value.set(...c.mouth.teeth);
    U.uWin.value.set(...c.win); U.uBlush.value.set(...c.blush); U.uSpots.value = c.spots ?? 0; U.uCheek.value.set(...c.cheek, 0); U.uPull.value.w = 0.16;
    this.s = { sq: new Spring(1, 210, 9), lx: new Spring(0, 90, 9), lz: new Spring(0, 90, 9), tw: new Spring(0, 80, 9), belly: new Spring(0, 130, 7.5), open: new Spring(0, 320, 22), wide: new Spring(1, 200, 16), smile: new Spring(c.mouth.smile, 160, 16), lid: new Spring(0, 420, 32), low: new Spring(0, 260, 24), tilt: new Spring(0, 160, 18),
      gx: new Spring(0, 130, 17), gy: new Spring(0, 130, 17), al: new Spring(c.arm.rest, 130, 10), ar: new Spring(c.arm.rest, 130, 10), af: new Spring(0.15, 110, 11), cheek: new Spring(0, 220, 12), px: new Spring(0, 220, 8), py: new Spring(0, 220, 8), pz: new Spring(0, 220, 8) };
    this.wob = 0; this.wobT = 0;
    const depth = F.depthMat(U), add = this.add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = depth; this.group.add(m); return m; };
    // body
    if (c.whole) { const back = add(sh.body, F.insideMat(U), true); back.renderOrder = 0; const g = add(sh.body, F.glassMat(U, { whole: true }), false); g.renderOrder = 3; g.receiveShadow = false; }
    else {
      add(sh.body, F.skinMat(U, c)); add(sh.body, F.insideMat(U), false).receiveShadow = false;
      const g = add(sh.pane, F.glassMat(U), false); g.renderOrder = 3; g.receiveShadow = false;
      this.rim = add(sh.rim, this.rimMat = F.partMat(U, "#fff", { rough: 0.3, coat: 0.9 }));
    }
    if (c.fur) { const n = mini ? 11 : 20, g = new THREE.InstancedBufferGeometry(); g.index = sh.body.index; g.attributes.position = sh.body.attributes.position; g.attributes.normal = sh.body.attributes.normal; g.instanceCount = n; add(g, F.furMat(U, n, c.fur), false); }
    // face
    const E = c.eyes, two = E.x > 0; this.lidMat = F.partMat(U, "#fff", { rough: c.rough, coat: c.coat, side: THREE.DoubleSide, lid: true }); this.eyes = [];
    for (const s of two ? [-1, 1] : [0]) {
      const z = sh.z(s * E.x, E.y) - E.r * (two ? 0.28 : 0.42), eye = add(ball, this.eyeM ??= F.eyeMat(U), false), up = add(dome, this.lidMat, false), lo = add(dome, this.lidMat, false);
      eye.position.set(s * E.x, E.y, z); eye.scale.setScalar(E.r); up.position.copy(eye.position); lo.position.copy(eye.position); up.scale.setScalar(E.r * 1.07); lo.scale.setScalar(E.r * 1.06);
      this.eyes.push({ s, up, lo }); U.uEye.value[s > 0 ? 1 : 0].set(s * E.x, E.y, E.r); if (!two) U.uEye.value[1].set(0, E.y, E.r);
    }
    U.uPupil.value = two ? 0.52 : 0.46; U.uIris.value = two ? 0.86 : 0.8;
    // arms
    this.armMat = F.partMat(U, "#fff", { rough: c.whole ? 0.2 : c.rough, coat: c.coat }); this.arms = [-1, 1].map((s) => { const m = add(arm(), this.armMat); m.position.set(s * c.arm.x, c.arm.y, c.arm.z); m.scale.setScalar(c.arm.size); return { s, m }; });
    if (c.fur && !mini) this.arms.forEach((a) => { const g = new THREE.InstancedBufferGeometry(), b = arm(); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.normal = b.attributes.normal; g.instanceCount = 10; a.fur = add(g, this.armFur ??= F.furMat(U, 10, 0.13), false); });
    this.tinted = []; const fixed = [], first = !sh.fixed;
    c.extras?.((geo, color, at, turn, o) => {
      if (color[0] === "#" && o.name !== "tooth") { if (first) fixed.push(part(geo, color, at, turn, o.scale ?? o.size ?? 1)); return; } // anything that never changes color becomes one mesh
      const m = add(geo, F.partMat(U, "#fff", o)); m.position.set(...at); m.rotation.set(...turn); if (o.scale) m.scale.set(...o.scale); if (o.size) m.scale.setScalar(o.size);
      if (o.name === "tooth") { (this.teeth ??= []).push(m); m.userData.x = at[0]; } this.tinted.push([m.material, color]);
    }, sh.z);
    if (first) sh.fixed = fixed.length ? mergeGeometries(fixed) : "none"; if (sh.fixed !== "none") add(sh.fixed, F.partMat(U, "#fff", { rough: 0.32, coat: 0.8, painted: true }));
    if (c.belt) {
      this.belt = add(sh.belt, F.partMat(U, "#7a3b1c", { rough: 0.55, coat: 0.3, side: THREE.DoubleSide }));
      const g = new THREE.TorusGeometry(0.115, 0.034, 10, 4, Math.PI * 2); g.rotateZ(Math.PI / 4); g.scale(1.25, 1.05, 1); g.computeVertexNormals();
      this.buckle = add(g, F.partMat(U, "#ffc531", { rough: 0.22, coat: 1, metal: 0.55 })); this.buckle.position.set(0, c.belt, sh.z(0, c.belt) + 0.075);
      this.prong = add(new THREE.CapsuleGeometry(0.02, 0.17, 6, 10), this.buckle.material); this.prong.position.set(0.02, c.belt, sh.z(0, c.belt) + 0.1); this.prong.rotation.z = Math.PI / 2 - 0.12;
      this.sweat = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(drop, new THREE.MeshPhysicalMaterial({ color: "#58c4ff", emissive: "#2aa0f0", emissiveIntensity: 0.35, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.88, envMapIntensity: 1 })); m.userData = { t: i * 0.61, side: i % 2 ? 1 : -1, i }; this.group.add(m); return m; });
    }
    if (c.cap) { const [x, y, z, r] = c.cap; this.cap = [add(capShape ??= nightcap(), F.partMat(U, "#fff", { rough: 0.9, coat: 0, painted: true, side: THREE.DoubleSide })), add(ball, F.partMat(U, "#ffd23e", { rough: 0.95, coat: 0 }))]; for (const m of this.cap) { m.userData.r = r; m.position.set(x, y, z); } }
    this.bubble = new THREE.Mesh(ball, F.bubbleMat()); this.bubble.visible = false; this.bubble.renderOrder = 5; this.group.add(this.bubble);
    this.paint(skinSet); this.tmp = new THREE.Vector3(); this.arm0 = arm;
  }
  paint(t) {
    this.t = t; const U = this.U, set = (u, c) => U[u].value.set(c);
    set("uC1", t.c1); set("uC2", t.c2); set("uC3", t.c3); set("uIn1", t.in1); set("uIn2", t.in2); set("uJuice", t.juice); set("uRim", t.rim);
    const eye = { big: ["#3a1150", "#a34fd0"], usb: ["#1c3a6b", "#4aa7e8"], furry: ["#0d4a4a", "#3fd0b4"], jelly: ["#4a1064", "#c05be0"], toad: ["#5a2408", "#e0762a"], dad: ["#23371a", "#7b9c3a"] }[this.kind]; set("uI1", eye[0]); set("uI2", eye[1]);
    this.lidMat.color.set(t.c1).lerp(new THREE.Color(t.c2), 0.35); this.armMat.color.set(t.c1).lerp(new THREE.Color(t.c2), 0.25); this.rimMat?.color.set(t.c1).lerp(new THREE.Color(t.c3), 0.3);
    for (const [m, c] of this.tinted) m.color.set(t[c] ?? c);
  }

  /* ---- what's inside */
  fill(list, whole) { // list of { name, size, make }, whole is how much would fill it
    const R = (one) => clamp(Math.cbrt((0.92 * one.size) / Math.max(whole, 1)), 0.13, 0.8);
    this.snacks = this.snacks.filter((s) => { if (list.some((one) => one.name === s.name)) return true; this.group.remove(s.mesh); return false; });
    for (const one of list) {
      const have = this.snacks.find((s) => s.name === one.name); if (have) { have.to = R(one); continue; }
      const mesh = one.make(); mesh.castShadow = mesh.receiveShadow = false; mesh.renderOrder = 1; this.group.add(mesh);
      const a = Math.random() * 6.28, y = one.drop ? 0.8 : -0.6 + this.snacks.length * 0.12, p = new THREE.Vector3(Math.cos(a) * 0.3, y, 0.1 + Math.sin(a) * 0.3);
      this.snacks.push({ name: one.name, mesh, p, q: p.clone(), r: one.drop ? 0.05 : R(one), to: R(one), axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), turn: one.turn ?? (Math.random() - 0.5) * 0.9, lit: 0 });
    }
  }
  slosh(x, y, z) { for (const s of this.snacks) { s.q.x -= x * (0.7 + Math.random() * 0.6); s.q.y -= y * (0.7 + Math.random() * 0.6); s.q.z -= z; } this.tip = (this.tip ?? 0) + x * 6; }
  inside(dt) {
    const S = this.snacks, U = this.U, c = this.c.tum, k = 1 + this.s.belly.x * 0.92, lift = U.uLift.value; if (!S.length && !this.c.whole) return;
    const n = Math.max(1, Math.min(3, Math.round(dt / 0.008)));
    for (let it = 0; it < n; it++) {
      for (const s of S) { const vx = (s.p.x - s.q.x) * 0.985, vy = (s.p.y - s.q.y) * 0.985, vz = (s.p.z - s.q.z) * 0.985; s.q.copy(s.p); s.p.x += vx - this.s.lx.u * 0.00006; s.p.y += vy - 0.00042; s.p.z += vz + 0.00008; s.r += (s.to - s.r) * 0.06; }
      for (let i = 0; i < S.length; i++) {
        const a = S[i];
        for (let j = i + 1; j < S.length; j++) { const b = S[j], dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, dz = b.p.z - a.p.z, d = Math.hypot(dx, dy, dz) || 1e-4, over = (a.r + b.r) * 0.9 - d; if (over > 0) { const f = (over * 0.32) / d; a.p.x -= dx * f; a.p.y -= dy * f; a.p.z -= dz * f; b.p.x += dx * f; b.p.y += dy * f; b.p.z += dz * f; } }
        const l = a.p.length(), room = 0.97 - a.r * 0.86; if (l > room) a.p.multiplyScalar(lerp(1, room / l, 0.6));
      }
    }
    for (const s of S) {
      const v = Math.min(0.05, s.p.distanceTo(s.q)), g = 1 + 0.05 * Math.sin(this.life * 2.1 + s.turn * 9) + s.lit * 0.2 * (1 + Math.sin(this.life * 9) * 0.5);
      const y = Math.max(s.p.y * c.r[1] * k + c.c[1] + lift, 0.06); F.after(U, s.p.x * c.r[0] * k + c.c[0], y, s.p.z * c.r[2] * k + c.c[2], s.mesh.position);
      const r = s.r * Math.cbrt(c.r[0] * c.r[1] * c.r[2]) * k * g; s.mesh.scale.set(r * (1 + v * 3), r * (1 - v * 4) * lerp(1, U.uSq.value.y, 0.6), r); s.mesh.rotation.set(0.35 + s.p.z * 0.8 + s.axis.x * 0.4, s.axis.y * 0.7, s.turn - s.p.x * 1.4);
    }
  }

  /* ---- acting */
  act(name, dur, fn, end) { this.acts = this.acts.filter((a) => a.name !== name); this.acts.push({ name, dur, fn, end, t: 0 }); }
  busy(name) { return name ? this.acts.some((a) => a.name === name) : this.acts.length > 0; }
  jiggle(power = 1) { this.wob = Math.min(0.13, this.wob + 0.055 * power); this.s.sq.u -= 1.4 * power; this.s.belly.u += 0.9 * power; this.slosh((Math.random() - 0.5) * 0.02 * power, 0.022 * power, 0.004); }
  jump(v) { if (this.hop <= 0.001) { this.hopV = v; this.s.sq.u += v * 0.35; } }
  poke(at) { // at is a point on the body, in body units
    const n = at ? this.tmp.copy(at).sub(new THREE.Vector3(0, at.y, 0)).normalize() : new THREE.Vector3(0, 0, 1);
    if (at) this.U.uPullAt.value.copy(at); this.s.px.u = -n.x * 5.5; this.s.pz.u = -n.z * 5.5; this.s.py.u = -0.8; this.s.lx.u -= n.x * 1.6; this.s.lz.u -= 0.8; this.jiggle(0.9);
    if (this.wantSleep) return this.act("snort", 0.9, (t) => { this.s.sq.t += 0.09 * bump(t, 0, 0.25, 0.5, 0.9); this.s.lid.t = 0.86; this.s.tilt.t = 0.2; });
    if (this.kind === "big") this.ping(); if (this.kind === "big") return this.act("giggle", 0.9, (t) => { this.s.lid.t = 1; this.s.low.t = 0.5; this.s.cheek.t += 0.13 * bump(t, 0, 0.1, 0.5, 0.9); this.s.wide.t = 0.7; this.s.lx.t += Math.sin(t * 34) * 0.03; });
    this.act("giggle", 1.15, (t) => { const k = bump(t, 0, 0.1, 0.75, 1.15); this.s.open.t = 0.34 * k + 0.12 * k * Math.sin(t * 38); this.s.lid.t = lerp(this.s.lid.t, 0.62, k); this.s.low.t = 0.75 * k; this.s.smile.t += 0.1 * k; this.s.sq.t += 0.045 * Math.sin(t * 38) * k; this.s.al.t = this.s.ar.t = lerp(this.c.arm.rest, 1.0, k); this.s.af.t = 0.8 * k; });
  }
  ping() { if ((this.pong ?? 1) < 1) return; this.pong = 0; this.s.belly.u += 2.4; this.wob = 0.09; this.act("ping", 1.2, (t) => { const k = bump(t, 0, 0.06, 0.7, 1.2); this.s.lid.t = -0.1 * k; this.s.low.t = 0.2; this.s.open.t = 0.3 * k; this.s.wide.t = 0.75; this.s.gy.t = -0.5; }); }
  nudge(dir) { this.act("nudge", 0.7, (t) => { this.s.lx.t += dir * 0.34 * bump(t, 0.05, 0.22, 0.26, 0.55) - dir * 0.12 * bump(t, 0, 0.05, 0.08, 0.16); this.s.gx.t = dir * 0.9; }); }
  cheer(n = 3) { this.act("cheer", n * 0.42, (t) => { this.s.al.t = this.s.ar.t = 2.5 + Math.sin(t * 26) * 0.35; this.s.open.t = 0.5; this.s.low.t = 0.6; this.s.lid.t = 0.35; this.s.smile.t += 0.12; if (this.hop <= 0) this.jump(3.4); }); }
  wake() {
    this.act("wake", 2.5, (t) => {
      const s = this.s, up = bump(t, 0.1, 0.55, 1.1, 1.35), shake = bump(t, 1.35, 1.5, 1.95, 2.2);
      s.sq.t = lerp(1, 1.26, up) - 0.12 * bump(t, 1.2, 1.32, 1.36, 1.5); s.al.t = s.ar.t = lerp(this.c.arm.rest, 2.75, up); s.open.t = 0.55 * bump(t, 0.2, 0.5, 0.95, 1.2); s.lid.t = t < 1.15 ? 0.95 : t < 1.4 ? 0.2 : 0.75 * shake; s.low.t = 0.5 * up;
      s.tw.t = Math.sin(t * 42) * 0.55 * shake; s.lx.t = Math.sin(t * 42 + 1) * 0.1 * shake; if (shake > 0.3) this.wob = 0.07; if (t > 2.2) { s.low.t = 0.5; s.smile.t += 0.08; }
    }, () => this.jump(2.6));
  }
  doze() { this.act("doze", 1.9, (t) => { const s = this.s, y = bump(t, 0.1, 0.5, 0.9, 1.3); s.open.t = 0.6 * y; s.sq.t = 1 + 0.1 * y - 0.1 * bump(t, 1.2, 1.7, 3, 4); s.lid.t = 0.45 + 0.5 * bump(t, 0.25, 0.5, 0.9, 1.05) + 0.5 * bump(t, 1.2, 1.6, 9, 10); s.ar.t = lerp(this.c.arm.rest, 1.9, y); s.af.t = 1.2 * y; }); }

  update(dt, now, calm) {
    const s = this.s, c = this.c, U = this.U; this.life += dt; this.asleep += (this.wantSleep - this.asleep) * Math.min(1, dt * 3); const z = this.busy("wake") || this.busy("doze") ? 0 : this.asleep, L = this.life, still = calm ? 0 : 1;
    // resting pose
    const breath = Math.sin(L * lerp(2.3, 1.25, z)); this.breath = breath;
    s.sq.t = lerp(1, 0.86, z) + breath * lerp(0.012, 0.034, z) * still; s.lx.t = z * (c.slump ?? 0.3) + Math.sin(L * 0.7) * 0.02 * still; s.lz.t = z * 0.16; s.tw.t = z * 0.1; s.open.t = z * (0.1 + 0.06 * breath); s.wide.t = 1; s.smile.t = lerp(c.mouth.smile, 0, z);
    s.low.t = 0; s.tilt.t = -z * 0.18; s.al.t = c.arm.rest * lerp(1, 0.5, z) + breath * 0.04; s.ar.t = c.arm.rest * lerp(1, 0.6, z) + breath * 0.04; s.af.t = 0.15 + z * 0.25; s.cheek.t = 0; s.px.t = s.py.t = s.pz.t = 0;
    this.blinkIn -= dt; if (this.blinkIn < -0.13) this.blinkIn = Math.random() < 0.2 ? 0.12 : 1.6 + Math.random() * 4.2; s.lid.t = z > 0.3 ? 1 : this.blinkIn < 0 ? 1 : 0.1 + (c.belt ? 0.12 : 0);
    if (this.look) { s.gx.t = clamp(this.look.x, -1, 1); s.gy.t = clamp(this.look.y, -0.75, 0.9); s.tw.t += s.gx.t * 0.16 * (1 - z); s.lx.t += s.gx.t * 0.05 * (1 - z); } if (z > 0.5) s.gx.t = s.gy.t = 0;
    if (c.belt && !z) { // so, so full
      s.cheek.t = 0.11 + 0.035 * Math.sin(L * 1.1); s.low.t = 0.5; s.tilt.t = -0.2; s.wide.t = 0.85 + 0.12 * Math.sin(L * 1.7); s.smile.t = -0.055; s.sq.t = 0.985 + (breath * 0.018 + 0.004 * Math.sin(L * 31) * Math.max(0, Math.sin(L * 0.9))) * still; s.al.t = c.arm.rest + 0.1 + breath * 0.05; s.ar.t = c.arm.rest + 0.1 + breath * 0.05; s.af.t = 0.5;
    }
    this.pose?.(s, this);
    for (const a of this.acts) { a.t += dt; a.fn(a.t, dt); } this.acts = this.acts.filter((a) => (a.t < a.dur ? true : (a.end?.(), false)));
    if (this.bellyTo != null) s.belly.t = this.bellyTo + breath * 0.012 * still;
    const n = Math.max(1, Math.ceil(dt / 0.006)); for (let i = 0; i < n; i++) for (const k in s) s[k].step(dt / n);
    // hop
    if (this.hop > 0 || this.hopV > 0) { this.hopV -= 17 * dt; this.hop += this.hopV * dt; if (this.hop <= 0) { const hit = -this.hopV; this.hop = 0; this.hopV = 0; s.sq.u -= hit * 0.62; s.belly.u += hit * 0.28; this.wob = Math.min(0.1, this.wob + hit * 0.01); this.slosh(0, 0.004 * hit, 0); this.landed?.(hit); } else if (this.hop > 0.05) s.sq.u += clamp(Math.abs(this.hopV), 0, 6) * dt * 2.2; }
    this.wob *= Math.exp(-dt * 3.1); this.wobT += dt * 21; this.group.position.y = (this.base ?? 0) + this.hop;
    // hand it all to the skin
    const q = clamp(s.sq.x, c.belt ? 0.56 : 0.45, 1.75), B = Math.max(-0.62, s.belly.x), side = 1 / Math.sqrt(q); U.uSq.value.set(side, q, side); U.uB.value = B; U.uBend.value.set(s.lx.x, s.lz.x, s.tw.x, 0); U.uWob.value.set(calm ? 0 : this.wob, this.wobT);
    U.uLift.value = Math.max(0, c.tum.r[1] * (1 + B * 0.92) - c.tum.c[1] + 0.06) + Math.min(0, B) * 0.25 * c.tum.c[1];
    const o = clamp(s.open.x, 0, 1.25); U.uGape.value = o * c.mouth.gape; U.uOpen.value.set(o * 0.09, o * 0.2 + 0.0001); U.uM.value.z = c.mouth.w * s.wide.x * (1 + o * 0.22); U.uM.value.w = s.smile.x * (1 - o * 0.4); U.uCheek.value.w = s.cheek.x;
    U.uPull.value.set(s.px.x, s.py.x, s.pz.x, U.uPull.value.w); U.uFade.value = this.asleep; U.uTime.value = L;
    U.uGaze.value.set(Math.sin(s.gx.x * 0.62), Math.sin(s.gy.x * 0.55 + 0.12), 1).normalize();
    for (const e of this.eyes) {
      const shut = s.lid.x, tl = s.tilt.x * (e.s || 1); e.up.rotation.set(lerp(-1.32, 0.14, shut) + s.gy.x * -0.12, 0, tl, "ZXY"); e.lo.rotation.set(Math.PI + Math.min(lerp(1.35, -0.12, s.low.x), lerp(1.35, 0.08, clamp(shut, 0, 1))), 0, tl * 0.4, "ZXY"); e.lo.visible = s.low.x > 0.03 || shut > 0.12;
    }
    for (const a of this.arms) { const up = a.s < 0 ? s.al.x : s.ar.x; a.m.rotation.set(-s.af.x, 0, a.s * up, "ZXY"); if (a.fur) { a.fur.position.copy(a.m.position); a.fur.quaternion.copy(a.m.quaternion); a.fur.scale.copy(a.m.scale); } }
    if (this.teeth) for (const t of this.teeth) { const u = t.userData.x / U.uM.value.z, y = c.mouth.y + U.uM.value.w * u * u - U.uOpen.value.y * Math.max(0, 1 - u * u) ** 0.55; t.position.set(t.userData.x, y + 0.035, (t.userData.z ??= this.sh.z(t.userData.x, c.mouth.y - 0.02)) - 0.005); }
    if (this.prong) { const f = 1 + 0.5 * Math.max(0, Math.sin(L * 31)) * Math.max(0, Math.sin(L * 0.9)) * still; this.prong.rotation.z = Math.PI / 2 - 0.12 * f; this.buckle.rotation.z = 0.03 * (f - 1) * 4;
      if ((this.pingIn = (this.pingIn ?? 7) - dt) < 0 && still) { this.pingIn = 11 + Math.random() * 9; this.ping(); } // every so often it can't hold on
      const at = [0, c.belt, this.sh.z(0, c.belt) + 0.075], q = this.pong ?? 1; if (q < 1) { this.pong = Math.min(1, q + dt / 1.05); const back = Math.max(0, q - 0.55) / 0.45, out = Math.min(1, q / 0.55), k = out * (1 - ease(back)); this.buckle.position.set(at[0] + 0.55 * k, at[1] + 1.5 * k * (1 - 0.55 * out) * 1.6, at[2] + 0.7 * k); this.buckle.rotation.set(q * 19 * (1 - back), 0, q * 11 * (1 - back)); if (this.pong === 1) { s.sq.u -= 1.6; this.wob = 0.05; this.buckle.rotation.set(0, 0, 0); } } else this.buckle.position.set(...at);
      this.prong.visible = q >= 1; }
    if (this.sweat) for (const m of this.sweat) { const d = m.userData; d.t += dt * 0.42; const t = d.t % 1.6 / 1.6, x = d.side * (0.5 + (d.i > 1 ? 0.24 : 0) + t * 0.18), y = 2.02 - t * t * 0.62 - (d.i > 1 ? 0.12 : 0); this.tmp.set(x, y, this.sh.z(x, y)); F.deform(U, this.tmp, m.position); m.position.z += 0.02; const k = 0.055 * bump(t, 0, 0.2, 0.85, 1); m.scale.set(k, k * (1 + t), k); m.visible = !calm && k > 0.004; }
    if (this.cap) { const k = clamp(this.asleep * 1.15, 0, 1), [m, pom] = this.cap, r = m.userData.r * (k < 1 ? k * (1 + 0.5 * Math.sin(k * Math.PI)) : 1) + 0.0001; m.visible = pom.visible = k > 0.03; m.scale.setScalar(r); m.rotation.set(-0.12, 0, -0.16 + 0.03 * breath); this.tmp.set(...CAPTIP).multiplyScalar(r).applyEuler(m.rotation); pom.position.copy(m.position).add(this.tmp); pom.scale.setScalar(r * 0.3); }
    // snore bubble
    const sn = z > 0.6; this.bubble.visible = sn; if (sn) { this.puff = (this.puff ?? 0) + dt / 5; const p = (L * 1.25 / 6.283) % 1, k = 0.07 + 0.25 * (0.5 + 0.5 * Math.sin(L * 1.25 - 0.6)); this.tmp.set(c.mouth.w * 0.55, c.mouth.y + 0.02, this.sh.z(c.mouth.w * 0.55, c.mouth.y) + 0.02); F.deform(U, this.tmp, this.bubble.position); this.bubble.position.x += k * 0.5; this.bubble.position.y += k * 0.6; this.bubble.position.z += k * 0.8; this.bubble.scale.setScalar(k * (1 + 0.03 * Math.sin(L * 13))); }
    // juice level, from how much of the room is really in use
    if (this.level != null) { this.tip = (this.tip ?? 0) * Math.exp(-dt * 2.2); this.tipT = (this.tipT ?? 0) + dt * 8; this.lvl = this.lvl == null ? this.level : this.lvl + (this.level - this.lvl) * Math.min(1, dt * 3.5); U.uLevel.value.set(c.tum.c[1] + (this.lvl * 2 - 1) * c.tum.r[1] * 0.86, Math.sin(this.tipT) * (this.tip + this.wob * 1.1) + s.lx.x * 0.5, 0, 0); } else U.uLevel.value.x = -9;
    this.inside(dt);
    this.group.updateMatrixWorld(true); U.uW.value.copy(this.group.matrixWorld); U.uWi.value.copy(U.uW.value).invert(); U.uCam.value.copy(this.camera.position).applyMatrix4(U.uWi.value);
  }
  point(x, y, z, out = new THREE.Vector3()) { this.tmp.set(x, y, z ?? this.sh.z(x, y)); return F.deform(this.U, this.tmp, out).applyMatrix4(this.group.matrixWorld); } // a spot on the skin, in the world
  mouthAt(out) { return this.point(0, this.c.mouth.y - 0.03, undefined, out); }
}
