// Buildings: friends' houses (every window is 10 GB), your house, and a barn for each drive.
import { THREE, Kit, clay, chance, clamp, mix, step, place, pillow, slope, Spring, tint, calm } from "./kit.js";
import { SPOT, height, track, pop } from "./land.js";

const FH = 0.86, BASE = 1.0, PER = 5, EACH = 10; // floor height, ground floor, windows a floor, GB a window
const SNOW = 0xe4f1ff, CREAM = 0xfff0d2;
const LIT = new THREE.Color(0xffa838), HOT = new THREE.Color(0xffe2a0), DARK = new THREE.Color(0x17466b), NONE = new THREE.Color(0x2b6f96);
const STYLES = [
  { wall: 0xd8402f, trim: CREAM, door: 0x2a7f86, w: 4.2, d: 3.0, roof: 0x3a4a78, kind: "gable" },
  { wall: 0xe0588c, trim: 0xffe9f0, door: 0x7a2f63, w: 4.1, d: 3.0, roof: 0x5a3a7a, kind: "turret" },
  { wall: 0xe8a02c, trim: 0xfff0d2, door: 0x9c3f2a, w: 4.1, d: 3.0, roof: 0x7a4a3a, kind: "crooked" },
  { wall: 0x1fa08c, trim: 0xf3fff2, door: 0xc84a35, w: 4.1, d: 3.0, roof: 0x2d5a6e, kind: "hall" },
];

export function chimney(k, x, y, z, h = 0.9, color = 0xa65a48) { k.box(0.44, h, 0.44, color, x, y + h / 2, z, { r: 0.04 }); k.box(0.56, 0.13, 0.56, 0x7a4038, x, y + h, z, { r: 0.04 }); k.box(0.54, 0.12, 0.54, SNOW, x, y + h + 0.1, z, { r: 0.05 }); return k; }
export const snowMat = () => clay({ cover: 0, glow: 1 });

export class House {
  constructor(ctx, friend, spot, i) {
    Object.assign(this, { ctx, id: friend.id, spot, extra: 0, waves: [] }); const st = (this.style = STYLES[i % STYLES.length]), r = chance(i * 31 + 5);
    const root = (this.root = new THREE.Group()); root.position.set(spot.x, spot.y - 0.05, spot.z); root.rotation.y = spot.yaw; ctx.scene.add(root);
    this.body = new THREE.Group(); root.add(this.body); this.mat = clay({ cover: 0.6 }); this.snowMat = snowMat();
    const { w, d, wall, trim, door } = st, crook = st.kind === "crooked" ? 1 : 0;
    // ground floor: a door, two shop windows and a step
    const g = new Kit(); g.box(w + 0.18, 0.26, d + 0.18, 0x8d7486, 0, 0.1, 0, { r: 0.06 }).box(w, BASE, d, wall, 0, BASE / 2 + 0.08, 0, { r: 0.05 }).box(w + 0.16, 0.12, d + 0.16, trim, 0, BASE + 0.05, 0, { r: 0.05 });
    const dx = [-1.25, 1.2, 0, 0][i % 4]; g.box(0.74, 0.86, 0.12, trim, dx, 0.6, d / 2, { r: 0.04 }).box(0.56, 0.76, 0.14, door, dx, 0.56, d / 2 + 0.02, { r: 0.04 }).box(0.2, 0.2, 0.16, 0xffc46a, dx, 0.74, d / 2 + 0.03, { r: 0.03, glow: 3.2 }).ball(0.04, 0xffd27a, dx + 0.18, 0.52, d / 2 + 0.11, { seg: 1 }).box(0.95, 0.12, 0.5, 0x9a8094, dx, 0.14, d / 2 + 0.3, { r: 0.04 });
    for (const x of [dx - 1.15, dx + 1.15, dx + 2.2, dx - 2.2]) if (Math.abs(x) < w / 2 - 0.35) g.box(0.8, 0.6, 0.1, trim, x, 0.66, d / 2, { r: 0.04 }).box(0.66, 0.46, 0.12, 0xffa94a, x, 0.66, d / 2 + 0.01, { r: 0.03, glow: 2.4 }).box(0.05, 0.46, 0.14, trim, x, 0.66, d / 2 + 0.01, { r: 0 }).box(0.86, 0.1, 0.24, SNOW, x, 0.36, d / 2 + 0.08, { r: 0.05 });
    g.box(1.1, 0.09, 0.52, trim, dx, 1.12, d / 2 + 0.22, { r: 0.04, turn: [0.3, 0, 0] }).box(1.14, 0.13, 0.54, SNOW, dx, 1.2, d / 2 + 0.23, { r: 0.06, turn: [0.3, 0, 0] });
    this.body.add(g.mesh(this.mat));
    // one floor, repeated
    const f = new Kit(); f.box(w - 0.06, FH, d - 0.06, wall, 0, FH / 2, 0, { r: 0.04 }).box(w + 0.08, 0.1, d + 0.08, trim, 0, FH - 0.03, 0, { r: 0.04 });
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) f.box(0.14, FH, 0.14, trim, x, FH / 2, d / 2 - 0.04, { r: 0.03 });
    this.xs = []; const span = st.kind === "turret" ? 3.2 : w - 0.75, mid = st.kind === "turret" ? 0.32 : 0;
    for (let n = 0; n < PER; n++) { const x = mid - span / 2 + (span * n) / (PER - 1); this.xs.push(x); f.box(0.56, 0.66, 0.08, trim, x, FH / 2 - 0.01, d / 2 - 0.02, { r: 0.03 }).box(0.62, 0.08, 0.17, SNOW, x, 0.1, d / 2 + 0.03, { r: 0.035 }); }
    if (st.kind === "gable") for (const q of [-1, 1]) f.box(0.08, FH * 1.1, 0.06, trim, q * (w / 2 - 0.02), FH / 2, 0.4, { r: 0, turn: [0.5, 0, 0] });
    if (st.kind === "turret") f.tube(0.72, 0.72, FH, 0xf07aa6, -w / 2 + 0.05, FH / 2, d / 2 - 0.35, { seg: 16 }).tube(0.77, 0.77, 0.1, trim, -w / 2 + 0.05, FH - 0.03, d / 2 - 0.35, { seg: 16 }).box(0.2, 0.42, 0.1, 0xffa94a, -w / 2 - 0.02, FH / 2, d / 2 + 0.36, { r: 0.03, glow: 1.8 });
    this.floors = new THREE.InstancedMesh(f.geo(), this.mat, 14); this.floors.castShadow = this.floors.receiveShadow = true; this.floors.frustumCulled = false; this.body.add(this.floors);
    const pg = new THREE.PlaneGeometry(0.42, 0.54); pg.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); this.shine = new THREE.InstancedBufferAttribute(new Float32Array(14 * PER), 1); pg.setAttribute("glow", this.shine);
    this.panes = new THREE.InstancedMesh(pg, clay({ cover: 0 }), 14 * PER); this.panes.frustumCulled = false; this.body.add(this.panes); this.panes.setColorAt(0, DARK);
    const bars = new Kit(); bars.box(0.42, 0.035, 0.03, trim, 0, 0.03, 0, { r: 0 }).box(0.035, 0.54, 0.03, trim, 0, 0, 0, { r: 0 }); this.bars = new THREE.InstancedMesh(bars.geo(), this.mat, 14 * PER); this.bars.frustumCulled = false; this.body.add(this.bars);
    this.lit = Array.from({ length: 14 * PER }, () => ({ at: 0, to: 0, wait: 0, flick: r(0, 9), hot: 0, hue: r(0.82, 1.12) })); this.drops = Array.from({ length: 14 }, () => new Spring(0, 190, 13));
    this.roof = new THREE.Group(); this.body.add(this.roof); this.makeRoof(st, i, crook);
    this.squash = new Spring(1, 260, 11); this.top = new Spring(0, 150, 13); this.pile = new Spring(friend.on ? 0.75 : 1.9, 12, 7); this.sag = new Spring(friend.on ? 0 : 1, 60, 10); this.power = new Spring(friend.on ? 1 : 0, 60, 14);
    const yaw = spot.yaw, fx = spot.x + Math.sin(yaw) * (d / 2 + 0.7), fz = spot.z + Math.cos(yaw) * (d / 2 + 0.7);
    this.glow = ctx.lamps.add(fx, fz, 3.9, 0xff9a3c, 0); this.glow2 = ctx.lamps.add(spot.x, spot.z, 4.6, 0xff9040, 0); this.door = new THREE.Vector3(spot.x + Math.sin(yaw) * (d / 2 + 0.3) + dx * Math.cos(yaw), spot.y + 0.7, spot.z + Math.cos(yaw) * (d / 2 + 0.3) - dx * Math.sin(yaw));
    const plan = ctx.land.plan; plan.spot(spot.x + 0.2, spot.z + 0.2, 3.5, 0.62, 0.85); const t = track.near(this.door.x, this.door.z), tp = track.at(t.d); plan.path([[this.door.x, this.door.z], [mix(this.door.x, tp.x, 0.5) + 0.2, mix(this.door.z, tp.z, 0.5)], [tp.x, tp.z]], 0.85, "rgba(110,70,0,.7)", 3);
    this.stop = t.d; this.count = this.need(friend); this.top.snap(this.count * FH); this.update(true);
    ctx.risers.push({ x: spot.x, z: spot.z, set: (g2) => root.scale.set(0.6 + 0.4 * g2, Math.max(0.001, g2), 0.6 + 0.4 * g2) });
  }
  need(f) { return clamp(Math.ceil(f.gives / (PER * EACH)), 1, 13); }

  makeRoof(st, i, crook) {
    const { w, d, roof, wall, trim } = st, k = new Kit(), snows = (this.snows = []), G = this.roof;
    const heap = (s, geoKit, at = [0, 0, 0], cone = false) => { const m = geoKit.mesh(this.snowMat); m.position.set(...at); m.cone = cone; s.add(m); G.add(s); snows.push(m); };
    if (st.kind === "gable" || st.kind === "crooked") {
      const front = st.kind === "crooked", run = (front ? d : w) / 2 + 0.28, h = front ? 1.55 : 2.0, a = Math.atan2(h, run - 0.1), len = Math.hypot(h, run) + 0.05, along = (front ? w : d) + 0.5;
      for (const s of front ? ["front", "back"] : ["left", "right"]) { const o = slope(s, a, h + 0.05); const plank = new THREE.Matrix4().makeTranslation(0, 0.02, len / 2); k.add(new THREE.BoxGeometry(along, 0.13, len), roof, o.matrix.clone().multiply(plank)); const p = new Kit(); pillow(p, along + 0.06, len * 0.98, 0.26, i * 9 + s.length, [0, 0, len / 2 + 0.02]); heap(o, p, [0, 0.07, 0]); }
      if (front) { k.gable(d, h, w - 0.1, wall, 0, 0, 0, { turn: [0, Math.PI / 2, 0] }); // an attic dormer that pokes through the snow
        k.box(1.2, 1.0, 1.3, wall, 0.55, 0.8, 1.05, { r: 0.04, turn: [0, 0, 0.05] }).box(0.72, 0.6, 0.1, trim, 0.55, 0.86, 1.7, { r: 0.03 }).box(0.56, 0.44, 0.12, 0xffa94a, 0.55, 0.86, 1.71, { r: 0.02, glow: 2.4 }).box(0.05, 0.44, 0.14, trim, 0.55, 0.86, 1.71, { r: 0 }).gable(1.5, 0.5, 1.7, wall, 0.55, 1.28, 1.0); for (const q of [-1, 1]) k.box(0.98, 0.2, 1.8, SNOW, 0.55 + q * 0.4, 1.58, 1.02, { r: 0.09, seg: 2, turn: [0, 0, q * -0.6] }); chimney(k, -1.25, 0.7, -0.2, 1.5); this.pipe = [-1.25, 2.4, -0.2]; }
      else { k.gable(w - 0.08, h - 0.04, d - 0.06, wall); k.tube(0.42, 0.42, 0.12, trim, 0, 0.72, d / 2 - 0.02, { seg: 18, turn: [Math.PI / 2, 0, 0] }).tube(0.32, 0.32, 0.14, 0xffa94a, 0, 0.72, d / 2 - 0.01, { seg: 18, turn: [Math.PI / 2, 0, 0], glow: 2.6 }).box(0.05, 0.64, 0.16, trim, 0, 0.72, d / 2, { r: 0 }).box(0.64, 0.05, 0.16, trim, 0, 0.72, d / 2, { r: 0 });
        for (const q of [-1, 1]) k.box(0.13, 1.5, 0.1, trim, q * 1.02, 0.52, d / 2 - 0.02, { r: 0.02, turn: [0, 0, q * 0.82] }); chimney(k, -1.2, 0.5, -0.5, 1.5); this.pipe = [-1.2, 2.2, -0.5]; }
      if (crook) G.rotation.z = 0.045;
    } else { // a hipped roof, seen from the front as a wide pyramid
      const hip = (x, z, hw, hd, h, y, color, thick) => { const g = new THREE.ConeGeometry(Math.SQRT2, 1, 4, 1); g.rotateY(Math.PI / 4); k.add(g, color, [x, y + h / 2, z], [0, 0, 0], [hw, h, hd]); const s = new THREE.ConeGeometry(Math.SQRT2, 1, 4, 4); s.rotateY(Math.PI / 4); const p = s.attributes.position, r = chance(i + 40); for (let n = 0; n < p.count; n++) p.setXYZ(n, p.getX(n) * r(0.97, 1.03), p.getY(n), p.getZ(n) * r(0.97, 1.03)); const q = new Kit(); q.add(s, SNOW, [0, h / 2, 0], [0, 0, 0], [hw * 1.0, h, hd * 1.0]); for (const [sx, sz, wx] of [[0, 1, 1], [1, 0, 0], [-1, 0, 0]]) for (let t = -0.86; t < 0.9; t += 0.27) q.ball(1, SNOW, wx ? t * hw : sx * hw * 0.98, 0.03, wx ? sz * hd * 0.98 : t * hd, { size: [r(0.2, 0.34), r(0.1, 0.17), r(0.18, 0.26)], seg: 1 }); const o = new THREE.Object3D(); o.position.set(x, y, z); heap(o, q, [0, thick, 0], true); };
      const h = st.kind === "hall" ? 1.25 : 1.6; hip(0, 0, w / 2 + 0.24, d / 2 + 0.24, h, 0, roof, 0.1);
      if (st.kind === "turret") { const x = -w / 2 + 0.05, z = d / 2 - 0.35; k.tube(0.72, 0.72, 0.75, 0xf07aa6, x, 0.36, z, { seg: 16 }).box(0.24, 0.42, 0.1, 0xffa94a, x - 0.05, 0.36, z + 0.7, { r: 0.03, glow: 2.4 }); k.add(new THREE.ConeGeometry(0.98, 1.9, 18), 0x7a3f95, [x, 1.68, z]); const q = new Kit(); q.add(new THREE.ConeGeometry(1.0, 1.9, 18, 3), SNOW, [0, 0, 0]); for (let a = 0; a < 6.2; a += 0.52) q.ball(1, SNOW, Math.cos(a) * 0.95, -0.92, Math.sin(a) * 0.95, { size: [0.26, 0.13, 0.26], seg: 1 }); const o = new THREE.Object3D(); o.position.set(x, 1.76, z); heap(o, q, [0, 0, 0], true); k.ball(0.1, 0xffd27a, x, 2.78, z, { glow: 2 }); chimney(k, 1.15, 0.3, -0.3, 1.5); this.pipe = [1.15, 2.0, -0.3]; }
      else { k.box(1.15, 1.15, 1.15, wall, 0, 1.25, 0, { r: 0.05 }).box(1.3, 0.1, 1.3, trim, 0, 1.8, 0, { r: 0.04 }).tube(0.4, 0.4, 0.1, trim, 0, 1.3, 0.56, { seg: 20, turn: [Math.PI / 2, 0, 0] }).tube(0.33, 0.33, 0.12, 0xffe3a6, 0, 1.3, 0.57, { seg: 20, turn: [Math.PI / 2, 0, 0], glow: 1.9 }).box(0.05, 0.26, 0.14, 0x3a2030, 0, 1.4, 0.58, { r: 0 }).box(0.2, 0.05, 0.14, 0x3a2030, 0.08, 1.3, 0.58, { r: 0 }); hip(0, 0, 0.82, 0.82, 0.95, 1.85, 0xc84a35, 0.07); k.ball(0.09, 0xffd27a, 0, 2.95, 0, { glow: 2 }); chimney(k, -1.3, 0.3, -0.4, 1.0); this.pipe = [-1.3, 1.5, -0.4]; }
    }
    G.add(k.mesh(this.mat));
  }

  // Match the windows and floors to what core says. `now` skips the ripple.
  update(now = false) {
    const f = this.ctx.core.friend(this.id), full = (f.used + this.extra) / EACH, n = this.need(f), old = this.count;
    if (n > old && !now) for (let k = old; k < n; k++) { this.drops[k].snap(7 + (k - old) * 2.5).to = 0; this.top.kick(3); }
    this.count = n; this.top.to = n * FH; this.shown = n * PER;
    for (let k = 0; k < this.lit.length; k++) this.aim(k, f.on ? clamp(full - k) : 0, now ? 0 : null);
    this.isOn = f.on; this.fresh = true;
  }
  aim(k, to, wait) { const one = this.lit[k]; if (one.to === to) return; one.to = to; one.wait = wait ?? 0; if (wait === 0) one.at = to; }
  spread(ms, order) { this.lit.forEach((one, k) => { one.wait = order(k) * ms; }); }

  shutOff() { const f = this.ctx.core.friend(this.id), used = Math.ceil(f.used / EACH), r = chance(this.count + 3), seq = [...Array(used).keys()].sort(() => r() - 0.5); this.isOn = false; seq.forEach((k, n) => { this.lit[k].to = 0; this.lit[k].wait = 0.12 + (n / used) * 1.25; }); this.power.to = 0; this.offIn = 1.35; this.pile.to = 2.3; this.sag.to = 1; this.flurry = 3.2; }
  comeOn() {
    const f = this.ctx.core.friend(this.id); this.isOn = true; this.power.to = 1; this.sag.to = 0; this.squash.kick(5); this.flurry = 0;
    this.lit.forEach((one, k) => { one.to = clamp(f.used / EACH - k); one.wait = 0.35 + (Math.floor(k / PER) * 0.16 + Math.abs((k % PER) - 2) * 0.05); one.hot = one.to ? 1.4 : 0; });
    this.pile.at = Math.max(0.5, this.pile.at); this.pile.to = 0.5; this.pile.v = -7; this.after = 6;
    const { x, z, y } = this.spot, t = y + BASE + this.count * FH, p = this.ctx.puffs; // the snow lets go
    for (let n = 0; n < 34; n++) { const q = Math.random() * 2 - 1, s = Math.random() < 0.7 ? 1 : -1; p.puff(x + q * 2.2, t + 0.3 + Math.random() * 0.9, z + s * 1.5, { v: [q * 1.4, 0.8 + Math.random() * 1.6, s * (1 + Math.random() * 1.6)], size: 0.16 + Math.random() * 0.24, life: 1.5, grav: 9, floor: y + 0.05 }); }
    for (let n = 0; n < 9; n++) this.smoke(1.5, 1.2);
  }
  gulp(gb) { this.extra += gb; this.squash.kick(-4.6); this.update(); this.lit.forEach((one, k) => { if (one.to > one.at) { one.wait = 0.12 + (k % PER) * 0.05; one.hot = 2.4; const w = this.root.localToWorld(new THREE.Vector3(this.xs[k % PER], BASE + 0.5 + Math.floor(k / PER) * FH, this.style.d / 2 + 0.2)); this.ctx.sparks.pop(w.x, w.y, w.z, 16, SPARK, 3.4, { size: 0.26 }); } }); this.ctx.puffs.burst(this.door.x, this.door.y, this.door.z + 0.3, 14, { speed: 2.2, size: 0.16 }); this.flash = 1; }

  roofTop() { return new THREE.Vector3(this.spot.x, this.spot.y + BASE + this.top.at + 1.3, this.spot.z + 0.6); }
  wave(hold = false) { this.hold = hold; this.squash.kick(2.6); if (this.isOn) this.lit.forEach((one, k) => { if (one.to) one.hot = 0.9 + (k % 3) * 0.2; }); }

  smoke(power = 1, wide = 0) { const [x, y, z] = this.pipe, v = V.set(x, y + BASE + this.top.at + 0.25, z).applyMatrix4(this.body.matrixWorld); this.ctx.puffs.puff(v.x, v.y, v.z, { v: [0.35 + (Math.random() - 0.5) * (0.3 + wide), 0.9 * power + Math.random() * 0.4, (Math.random() - 0.5) * (0.25 + wide)], size: 0.17 + Math.random() * 0.08, grow: 0.42, life: 2.6, rise: 0.35, drag: 0.6 }); }

  frame(dt, time, wake) {
    this.squash.tick(dt); this.top.tick(dt); this.sag.tick(dt); this.power.tick(dt); this.pile.tick(dt);
    if (this.after > 0 && (this.after -= dt) <= 0) this.pile.to = 0.8;
    if (this.isOn && !(this.after > 0)) this.pile.to = Math.min(1.25, this.pile.to + dt * 0.004); // it keeps snowing
    const s = this.squash.at, sag = this.sag.at, breathe = calm ? 0 : Math.sin(time * 1.3 + this.spot.x) * 0.004;
    this.body.scale.set(1 + (1 - s) * 0.45 + sag * 0.012, s * (1 - sag * 0.035) + breathe, 1 + (1 - s) * 0.45 + sag * 0.012); this.body.rotation.z = sag * 0.022;
    this.mat.u.uGlow.value = Math.max(0, this.power.at) * (0.9 + 0.1 * Math.sin(time * 9 + this.spot.z)) * wake;
    let moving = false; for (let k = 0; k < this.count; k++) { const d = this.drops[k], y0 = d.at; d.tick(dt); if (y0 !== d.at || this.fresh) { moving = true; if (y0 > 0.25 && d.at <= 0.25) { this.squash.kick(-3.2); this.ctx.puffs.burst(this.spot.x, this.spot.y + BASE + k * FH, this.spot.z + 1.7, 12, { speed: 2.4, size: 0.15 }); } } }
    if (moving || this.fresh) { for (let k = 0; k < this.count; k++) { const y = BASE + 0.1 + k * FH + Math.max(-0.1, this.drops[k].at); this.floors.setMatrixAt(k, place(0, y, 0, 0, this.style.kind === "crooked" ? (k % 2 ? 0.035 : -0.03) : 0, 0)); for (let n = 0; n < PER; n++) { const z = this.style.d / 2 + 0.035; this.panes.setMatrixAt(k * PER + n, place(this.xs[n], y + FH / 2 - 0.01, z)); this.bars.setMatrixAt(k * PER + n, place(this.xs[n], y + FH / 2 - 0.01, z + 0.01)); } } this.floors.count = this.count; this.panes.count = this.bars.count = this.count * PER; this.floors.instanceMatrix.needsUpdate = this.panes.instanceMatrix.needsUpdate = this.bars.instanceMatrix.needsUpdate = true; }
    this.roof.position.y = BASE + 0.08 + this.top.at + Math.max(0, ...this.drops.slice(0, this.count).map((d) => (d.at > 0.3 ? d.at + 0.2 : 0)));
    let sum = 0; for (let k = 0; k < this.count * PER; k++) { const l = this.lit[k]; if (l.wait > 0) l.wait -= dt; else { l.at = mix(l.at, l.to, 1 - Math.exp(-dt * (l.to > l.at ? 11 : 16))); if (l.hot > 0.01 && l.to) { l.hot *= Math.exp(-dt * 1.7); if (l.at < 0.05) l.hot = Math.max(l.hot, 0.5); if (this.hold) l.hot = Math.max(l.hot, 0.75 + 0.25 * Math.sin(time * 6 - Math.floor(k / PER) * 0.9)); } }
      const on = l.at * wake, flick = 1 + 0.07 * Math.sin(time * (1.2 + l.hue) + l.flick) + 0.04 * Math.sin(time * 7 + l.flick * 3), partly = on > 0.02 ? 0.45 + 0.55 * on : 0; sum += on;
      C.copy(this.isOn || on > 0.05 ? NONE : DARK).lerp(LIT, partly).lerp(HOT, clamp(l.hot * 0.4)); this.panes.setColorAt(k, C); this.shine.setX(k, mix(this.isOn ? 0.42 : 0.16, 2.7 * l.hue * flick, partly) + (l.wait > 0 ? 0 : l.hot * 2.6 * on)); }
    this.panes.instanceColor.needsUpdate = this.shine.needsUpdate = true; this.fresh = false;
    this.flash = Math.max(0, (this.flash ?? 0) - dt * 1.3); const p = Math.max(0, this.power.at) * wake; this.glow.power = p * (0.55 + 0.035 * sum) + this.flash * 1.6 + (this.hold ? 0.5 * p : 0); this.glow2.power = p * (0.2 + sum * 0.012);
    for (const m of this.snows) { const t = this.pile.at * (0.5 + 0.5 * wake); if (m.cone) m.scale.set(1.02 + (t - 1) * 0.07, 1 + (t - 1) * 0.13, 1.02 + (t - 1) * 0.07); else m.scale.set(1 + (t - 1) * 0.035, Math.max(0.12, t), 1 + (t - 1) * 0.035); }
    if (this.isOn && wake > 0.9) { this.next = (this.next ?? Math.random()) - dt; if (this.next < 0) { this.next = calm ? 1.2 : 0.42; this.smoke(); } }
    if (this.flurry > 0) { this.flurry -= dt; if (Math.random() < dt * 26) this.ctx.puffs.puff(this.spot.x + (Math.random() - 0.5) * 4, this.spot.y + BASE + this.count * FH + 5, this.spot.z + (Math.random() - 0.5) * 2.4, { v: [0.2, -2.2, 0], size: 0.07 + Math.random() * 0.07, life: 1.7, grow: 0, drag: 0 }); }
  }
}
const V = new THREE.Vector3(), C = new THREE.Color(), SPARK = new THREE.Color(1.5, 1.0, 0.45);

/* ---- your house on the hill */
export class Home {
  constructor(ctx) {
    this.ctx = ctx; const s = SPOT.home, k = new Kit(), root = (this.root = new THREE.Group()); root.position.set(s.x, s.y - 0.05, s.z); root.rotation.y = 0.12; ctx.scene.add(root);
    const wall = 0xffdca8, trim = 0xc8402f, w = 4.6, d = 3.2;
    k.box(w + 0.2, 0.3, d + 0.2, 0x8d7486, 0, 0.1, 0).box(w, 2.3, d, wall, 0, 1.25, 0).box(w + 0.1, 0.12, d + 0.1, trim, 0, 1.28, 0, { r: 0.04 });
    k.box(0.9, 1.1, 0.12, trim, 0.2, 0.72, d / 2, { r: 0.05 }).box(0.7, 0.98, 0.14, 0x2a8f94, 0.2, 0.68, d / 2 + 0.02, { r: 0.05 }).box(0.26, 0.26, 0.16, 0xffc46a, 0.2, 0.9, d / 2 + 0.03, { r: 0.03, glow: 3 }).box(1.2, 0.14, 0.6, 0x9a8094, 0.2, 0.16, d / 2 + 0.3);
    const win = (x, y, ww, hh, z = d / 2) => k.box(ww + 0.16, hh + 0.16, 0.1, trim, x, y, z, { r: 0.03 }).box(ww, hh, 0.12, 0xffab4d, x, y, z + 0.01, { r: 0.02, glow: 2.7 }).box(0.05, hh, 0.14, trim, x, y, z + 0.01, { r: 0 }).box(ww, 0.05, 0.14, trim, x, y, z + 0.01, { r: 0 }).box(ww + 0.24, 0.1, 0.26, SNOW, x, y - hh / 2 - 0.08, z + 0.08, { r: 0.05 });
    win(-1.35, 0.72, 0.9, 0.62); win(1.55, 0.72, 0.8, 0.62); win(-1.55, 1.86, 0.55, 0.6); win(-0.6, 1.86, 0.55, 0.6); 
    // big front gable on the right, long roof behind
    k.box(2.0, 2.5, 0.7, wall, 1.2, 1.3, d / 2 - 0.1).gable(2.0, 1.25, 0.7, wall, 1.2, 2.5, d / 2 - 0.1); win(1.2, 1.95, 0.95, 0.75, d / 2 + 0.26); k.tube(0.26, 0.26, 0.1, trim, 1.2, 2.95, d / 2 + 0.26, { seg: 16, turn: [Math.PI / 2, 0, 0] }).tube(0.18, 0.18, 0.12, 0xffc46a, 1.2, 2.95, d / 2 + 0.27, { seg: 16, turn: [Math.PI / 2, 0, 0], glow: 3 });
    const run = d / 2 + 0.3, h = 1.7, a = Math.atan2(h, run), len = Math.hypot(h, run); k.gable(d, h - 0.05, w - 0.1, wall, 0, 2.4, 0, { turn: [0, Math.PI / 2, 0] });
    for (const q of ["front", "back"]) { const o = slope(q, a, 2.42 + h); k.add(new THREE.BoxGeometry(w + 0.5, 0.14, len), 0xa8382f, o.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, len / 2))); const p = new Kit(); pillow(p, w + 0.55, len, 0.34, 3 + q.length, [0, 0.06, len / 2]); k.add(p.geo(), 0xffffff, o.matrix); }
    for (const q of ["left", "right"]) { const aa = Math.atan2(1.25, 1.0), l = 1.75, o = slope(q, aa, 3.8, 1.2, d / 2 - 0.45); k.add(new THREE.BoxGeometry(1.6, 0.1, l), 0xa8382f, o.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, l / 2))); const p = new Kit(); pillow(p, 1.65, l, 0.22, 11 + q.length, [0, 0.04, l / 2]); k.add(p.geo(), 0xffffff, o.matrix); }
    chimney(k, -1.5, 3.4, -0.2, 1.5); this.pipe = new THREE.Vector3(-1.5, 5.1, -0.2);
    k.tube(0.05, 0.06, 1.3, 0x6b4a5e, 0.1, 4.7, 0, { seg: 6 }).box(0.7, 0.05, 0.05, 0x6b4a5e, 0.1, 5.1, 0, { r: 0 }).box(0.45, 0.05, 0.05, 0x6b4a5e, 0.1, 4.85, 0, { r: 0 }); this.mast = new THREE.Vector3(0.1, 5.4, 0);
    this.mat = clay({ cover: 0.55 }); this.body = k.mesh(this.mat); root.add(this.body); this.squash = new Spring(1, 230, 10);
    this.glow = ctx.lamps.add(s.x + 0.3, s.z + 2.4, 5, 0xff9a3c, 1.1); this.glow2 = ctx.lamps.add(s.x, s.z, 5, 0xff9040, 0.35); ctx.land.plan.spot(s.x, s.z, 4, 0.55);
    ctx.risers.push({ x: s.x, z: s.z, set: (g) => root.scale.set(0.6 + 0.4 * g, Math.max(0.001, g), 0.6 + 0.4 * g) });
  }
  get roofTop() { return this.root.localToWorld(this.mast.clone()); }
  frame(dt, time, wake) {
    const s = this.squash.tick(dt); this.body.scale.set(1 + (1 - s) * 0.4, s, 1 + (1 - s) * 0.4); this.mat.u.uGlow.value = wake * (0.95 + 0.06 * Math.sin(time * 5.3)); this.glow.power = 1.05 * wake; this.glow2.power = 0.35 * wake;
    if (wake > 0.9) { this.next = (this.next ?? 0.2) - dt; if (this.next < 0) { this.next = calm ? 1.3 : 0.45; const v = this.root.localToWorld(V.copy(this.pipe)); this.ctx.puffs.puff(v.x, v.y, v.z, { v: [0.35, 1, 0], size: 0.2 + Math.random() * 0.1, grow: 0.5, life: 3, rise: 0.35, drag: 0.6 }); } }
  }
}

/* ---- a barn for each drive. It's cut open, so you can see how stuffed it is. */
const COLS = 7, ROWS = 5, CAP = COLS * ROWS, OVER = 13;
export class Barn {
  constructor(ctx, i, spot) {
    Object.assign(this, { ctx, i, spot }); const root = (this.root = new THREE.Group()), wall = [0xc93a2c, 0x2f7fc0, 0x8a5bb5][i % 3], trim = 0xfff0d2, w = (this.w = 5.0), d = 2.9, h = (this.h = 2.95);
    root.position.set(spot.x, spot.y - 0.05, spot.z); root.rotation.y = i ? -0.12 : 0.2; root.scale.setScalar(0.92); ctx.scene.add(root); this.mat = clay({ cover: 0.6 });
    const k = new Kit(); k.box(w + 0.3, 0.24, d + 0.5, 0x8d7486, 0, 0.08, 0.1).box(w, h, 0.16, 0x7a4632, 0, h / 2 + 0.12, -d / 2 + 0.1, { r: 0.02, glow: 0.12 });
    for (const q of [-1, 1]) { k.box(0.18, h, d, wall, q * (w / 2 - 0.09), h / 2 + 0.12, 0, { r: 0.04 }).box(0.26, h + 0.06, 0.24, trim, q * (w / 2 - 0.1), h / 2 + 0.12, d / 2, { r: 0.05 }); }
    for (let n = 1; n < 7; n++) k.box(0.05, h - 0.1, 0.06, 0x5c3226, -w / 2 + (w * n) / 7, h / 2 + 0.1, -d / 2 + 0.2, { r: 0 });
    root.add(k.mesh(this.mat));
    // roof, on its own so it can bulge and jump
    const R = (this.roof = new THREE.Group()), t = new Kit(); R.position.y = h + 0.1; root.add(R);
    const gam = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2 - 0.62, 1.12], [0, 1.95], [-w / 2 + 0.62, 1.12]].map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(gam, { depth: d - 0.1, bevelEnabled: false }); g.translate(0, 0, -d / 2 + 0.05); t.add(g, wall);
    t.box(w + 0.1, 0.22, 0.2, trim, 0, 0.05, d / 2, { r: 0.05 }).box(1.3, 0.95, 0.1, trim, 0, 0.82, d / 2 - 0.02, { r: 0.04 }).box(1.12, 0.8, 0.12, i ? 0x245f94 : 0x9c2a22, 0, 0.8, d / 2 - 0.01, { r: 0.03 }).box(0.08, 1.15, 0.14, trim, 0, 0.8, d / 2, { r: 0, turn: [0, 0, 0.95] }).box(0.08, 1.15, 0.14, trim, 0, 0.8, d / 2, { r: 0, turn: [0, 0, -0.95] }).ball(0.14, 0xffc26a, 0, 1.6, d / 2 + 0.12, { glow: 5, seg: 1 });
    for (const q of [-1, 1]) for (const [x0, y0, x1, y1] of [[0, 2.02, w / 2 - 0.6, 1.18], [w / 2 - 0.62, 1.2, w / 2 + 0.22, -0.16]]) { const len = Math.hypot(x1 - x0, y1 - y0) + 0.06, o = slope(q > 0 ? "right" : "left", Math.atan2(y0 - y1, x1 - x0), y0, x0 * q, 0); t.add(new THREE.BoxGeometry(d + 0.5, 0.13, len), 0x54385f, o.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, len / 2))); const p = new Kit(); pillow(p, d + 0.56, len, i ? 0.24 : 0.36, i * 7 + Math.round(x0 * 5) + q + 4, [0, 0.06, len / 2]); t.add(p.geo(), 0xffffff, o.matrix); }
    R.add(t.mesh(this.mat));
    // doors
    this.doors = [-1, 1].map((q) => { const p = new THREE.Group(), n = new Kit(), dw = 1.7; n.box(dw, h - 0.25, 0.12, wall, -q * dw / 2, 0, 0, { r: 0.04 }).box(dw, 0.16, 0.18, trim, -q * dw / 2, h / 2 - 0.25, 0, { r: 0.03 }).box(dw, 0.16, 0.18, trim, -q * dw / 2, -h / 2 + 0.25, 0, { r: 0.03 }).box(0.14, h * 1.05, 0.16, trim, -q * dw / 2, 0, 0, { r: 0.02, turn: [0, 0, q * 0.56] }); for (const e of [0.08, dw - 0.08]) n.box(0.16, h - 0.25, 0.18, trim, -q * e, 0, 0, { r: 0.03 }); p.add(n.mesh(this.mat)); p.position.set(q * (w / 2 + 0.02), h / 2 + 0.12, d / 2 + 0.12); root.add(p); return { p, q, a: new Spring(0, 120, 6) }; });
    // boxes
    const b = new Kit(); b.box(0.62, 0.53, 0.62, 0xffffff, 0, 0, 0, { r: 0.05 }).box(0.13, 0.54, 0.64, 0xfff0cf, 0, 0.002, 0, { r: 0 });
    this.boxes = new THREE.InstancedMesh(b.geo(), clay({ cover: 0 }), CAP + OVER); this.boxes.castShadow = this.boxes.receiveShadow = true; this.boxes.frustumCulled = false; root.add(this.boxes);
    const r = chance(i * 13 + 2); this.cells = Array.from({ length: CAP + OVER }, (_, n) => { const row = Math.floor(n / COLS), col = n % COLS, kraft = [0xfff0d8, 0xf0dfc4, 0xfff7ea, 0xe4d2b6][Math.floor(r(0, 4))];
      const out = n >= CAP, m = n - CAP; const spill = [[-2.0, 0.28, 2.15, 1.25], [-1.25, 0.26, 2.4, 1.1], [-1.62, 0.84, 2.25, 1.15], [1.9, 0.3, 2.2, 1.3], [1.15, 0.24, 2.55, 1], [1.7, 0.92, 2.2, 1.1], [0, 0.24, 2.35, 0.95], [-0.6, 2.92, 1.35, 1], [0.7, 3.02, 1.4, 1.1], [1.75, 2.95, 1.3, 0.95], [-1.75, 2.98, 1.3, 1.05], [-0.62, 0.22, 2.9, 0.8], [-1.6, 1.4, 2.2, 0.9]][m];
      return { out, kraft, s: new Spring(0, 240, 14), wait: 0, at: out ? [spill[0], spill[1] + 0.14, spill[2]] : [(col - (COLS - 1) / 2) * 0.665 + r(-0.03, 0.03), 0.48 + row * 0.545, r(-0.12, 0.35) + 0.35], turn: out ? [r(-0.12, 0.12), r(-0.5, 0.5), r(-0.16, 0.16)] : [0, r(-0.12, 0.12), r(-0.04, 0.04)], size: out ? spill[3] : r(0.94, 1.03), hop: new Spring(0, 200, 9) }; });
    this.glow = ctx.lamps.add(spot.x, spot.z + 1.7, 4.4, 0xffbe7a, 1); this.bulge = new Spring(0, 150, 7); this.calmDown = 1.5; ctx.land.plan.spot(spot.x, spot.z, 4.4, 0.6, 0.8);
    this.update(true); ctx.risers.push({ x: spot.x, z: spot.z, set: (g2) => root.scale.set(0.6 + 0.4 * g2, Math.max(0.001, g2), 0.6 + 0.4 * g2) });
  }
  get gives() { return this.ctx.core.computer().disks[this.i]; }
  update(now = false) {
    const one = this.gives, core = this.ctx.core, each = one.size / CAP, own = Math.round(one.own / each), total = clamp(Math.round((one.own + one.friends + one.codes) / each), 0, CAP), list = [];
    if (one.sharing) { for (const f of core.friends()) list.push([f.gets, tint(f.color)]); for (const c of core.codes()) list.push([c.size, new THREE.Color(0xffffff)]); }
    const marks = []; let sum = 0; for (const [gb, c] of list) { sum += gb; while (marks.length < Math.round(sum / each)) marks.push(c); }
    this.full = one.full;
    this.cells.forEach((c, n) => { const on = c.out ? one.full : n < total; if (on && !c.s.to && !now) { c.wait = (n % COLS) * 0.04; c.hop.snap(1.4).to = 0; } c.s.to = on ? 1 : 0; if (now) c.s.snap(c.s.to); C.set(c.kraft); const m = !c.out && n >= own ? marks[n - own] : null; if (m) C.copy(m).lerp(W1, 0.12); this.boxes.setColorAt(n, C); });
    this.boxes.instanceColor.needsUpdate = true; this.dirty = true;
  }
  shake(v = 1) { this.bulge.kick(2.2 * v); this.doors.forEach((d) => d.a.kick(d.q * 2.4 * v * (0.6 + Math.random()))); this.cells.forEach((c) => { if (c.out) c.hop.kick(1.6 * v * Math.random()); }); const { x, y, z } = this.spot; for (let n = 0; n < 5 * v; n++) this.ctx.puffs.puff(x + (Math.random() - 0.5) * 5.4, y + this.h + 0.2, z + 1.8, { v: [0, 0.2, 0.7], size: 0.1 + Math.random() * 0.12, life: 1.1, grav: 8, floor: y }); }
  frame(dt, time, wake) {
    if (this.full && !calm && (this.calmDown -= dt) < 0) { this.calmDown = 2.6 + Math.random() * 2.6; this.shake(0.8 + Math.random() * 0.5); }
    const b = this.bulge.tick(dt), lift = this.full ? 0.2 : 0; this.roof.position.y = this.h + 0.1 + lift + b * 0.35; this.roof.rotation.z = (this.full ? 0.028 : 0) + b * 0.06; this.roof.scale.set(1 + (this.full ? 0.015 : 0), 1, 1);
    for (const d of this.doors) { d.p.rotation.y = d.q * (this.full ? 0.62 + 0.12 * d.q : 2.35) + d.a.tick(dt) * 0.12; }
    let any = this.dirty; for (const c of this.cells) { if (c.wait > 0) { c.wait -= dt; any = true; continue; } if (Math.abs(c.s.v) + Math.abs(c.s.to - c.s.at) + Math.abs(c.hop.v) + Math.abs(c.hop.at) > 0.002) { c.s.tick(dt); c.hop.tick(dt); any = true; } }
    if (any) { this.cells.forEach((c, n) => this.boxes.setMatrixAt(n, place(c.at[0], c.at[1] + Math.max(0, c.hop.at), c.at[2], c.turn[0] + c.hop.at * 0.1, c.turn[1], c.turn[2] + c.hop.at * 0.12, Math.max(0.0001, c.s.at * c.size)))); this.boxes.instanceMatrix.needsUpdate = true; this.dirty = false; }
    this.mat.u.uGlow.value = wake; this.glow.power = wake * (0.95 + 0.05 * Math.sin(time * 6.1 + this.i * 2));
  }
}
const W1 = new THREE.Color(0xffffff);
