// Who lives here: skaters on the lake, and a rabbit in the field who leaves prints and runs from the mouse.
import { THREE, Kit, clay, clamp, mix, chance, calm, place } from "./kit.js";
import { height } from "./land.js";

export class Skaters {
  constructor(ctx) {
    this.ctx = ctx; const coats = [[0xe03c2c, 0xffc24d], [0x2f86d6, 0xff7fae], [0xf2a51f, 0x19a586]]; this.all = coats.map(([coat, hat], i) => {
      const k = new Kit(); k.tube(0.13, 0.25, 0.5, coat, 0, 0.5, 0, { seg: 10, glow: 0.35 }).ball(0.15, 0xffd3a8, 0, 0.86, 0.01, { glow: 0.3 }).ball(0.16, hat, 0, 0.92, -0.02, { size: [1.02, 0.8, 1.02], glow: 0.35 }).ball(0.06, 0xffffff, 0, 1.08, -0.02, { seg: 1, glow: 0.3 }).add(new THREE.TorusGeometry(0.14, 0.045, 6, 12).rotateX(Math.PI / 2), hat, [0, 0.74, 0], [0, 0, 0], [1, 1, 1], 0.35).box(0.07, 0.05, 0.4, hat, 0.05, 0.72, -0.26, { r: 0.02, turn: [0.35, 0, 0], glow: 0.35 });
      for (const q of [-1, 1]) k.box(0.1, 0.28, 0.1, 0x3a2b5c, q * 0.08, 0.16, 0, { r: 0.03 }).box(0.05, 0.05, 0.26, 0xd8e8ff, q * 0.08, 0.025, 0.02, { r: 0.01, glow: 0.4 }).box(0.08, 0.36, 0.09, coat, q * 0.24, 0.6, 0, { r: 0.03, turn: [0, 0, q * 0.95], glow: 0.35 });
      const m = k.mesh(clay({ cover: 0 })); m.scale.setScalar(i === 2 ? 0.8 : 1.05); m.rotation.order = "YXZ"; ctx.scene.add(m); return { m, t: i * 2.1, i, spin: 0 }; });
  }
  frame(dt, time, wake, eye) {
    for (const s of this.all) { s.t += dt * (calm ? 0 : 0.42 + s.i * 0.07); const f = (t) => [0.0 + Math.sin(t + s.i) * (2.9 - s.i * 0.55) - 1.1 + s.i * 0.35, -1.5 + Math.sin(t * 2 + s.i * 2.2) * (1.05 - s.i * 0.15) - s.i * 0.25], [x, z] = f(s.t), [x2, z2] = f(s.t + 0.05), dx = x2 - x, dz = z2 - z; if (Math.hypot(eye.x - x, eye.z - z) < 0.9 && s.spin <= 0) s.spin = 1; if (s.spin > 0) s.spin -= dt * 0.9; const turn = s.spin > 0 && !calm ? (1 - s.spin) ** 2 * 18.85 : 0, yaw = Math.atan2(dx, dz); let bend = yaw - (s.yaw ?? yaw); bend = Math.atan2(Math.sin(bend), Math.cos(bend)); s.yaw = yaw; s.bend = mix(s.bend ?? 0, clamp(bend / Math.max(dt, 0.004), -2.4, 2.4), 0.08);
      s.m.position.set(x, 0.19 + Math.max(0, Math.sin(clamp(s.spin) * Math.PI)) * 0.35, z); s.m.rotation.set(0.1, yaw + turn, s.bend * 0.14 + Math.sin(s.t * 9) * 0.05); s.m.scale.setScalar((s.i === 2 ? 0.8 : 1.05) * Math.max(0.001, wake)); }
  }
}

export class Rabbit {
  constructor(ctx) {
    this.ctx = ctx; const k = new Kit(), fur = 0xfff4ec; k.ball(1, fur, 0, 0.3, -0.05, { size: [0.23, 0.25, 0.33], glow: 0.25 }).ball(1, fur, 0, 0.5, 0.27, { size: [0.17, 0.17, 0.19], glow: 0.25 }).ball(0.1, 0xffffff, 0, 0.32, -0.38, { glow: 0.35, seg: 1 }).ball(0.03, 0xff7f9a, 0, 0.49, 0.46, { seg: 1, glow: 0.3 }); for (const q of [-1, 1]) k.ball(1, fur, q * 0.08, 0.8, 0.18, { size: [0.055, 0.22, 0.04], glow: 0.25 }).ball(1, 0xff9fb4, q * 0.08, 0.79, 0.205, { size: [0.03, 0.16, 0.03], glow: 0.25 }).ball(0.032, 0x2a1d38, q * 0.105, 0.55, 0.4, { seg: 1 }).ball(1, fur, q * 0.14, 0.09, 0.1, { size: [0.07, 0.08, 0.14], glow: 0.2 });
    this.m = k.mesh(clay({ cover: 0 })); this.m.rotation.order = "YXZ"; ctx.scene.add(this.m); this.x = 17.6; this.z = 9; this.yaw = 2; this.hop = 1; this.rest = 1.5; this.r = chance(12); this.place(0);
  }
  place(y) { this.m.position.set(this.x, height(this.x, this.z) + y - 0.03, this.z); }
  frame(dt, time, wake, eye, lanes) {
    this.m.scale.setScalar(1.25 * Math.max(0.001, wake)); if (calm) return; const near = Math.hypot(eye.x - this.x, eye.z - this.z), scared = near < 2.4;
    if (this.hop >= 1) { this.rest -= dt * (scared ? 14 : 1); this.m.scale.y *= 1 + Math.sin(time * 5) * 0.02; if (this.rest > 0) { this.place(0); return; }
      let ang = scared ? Math.atan2(this.x - eye.x, this.z - eye.z) + this.r(-0.5, 0.5) : this.yaw + this.r(-0.9, 0.9), len = scared ? 1.7 : 1.0; for (let n = 0; n < 12; n++) { const x = this.x + Math.sin(ang) * len, z = this.z + Math.cos(ang) * len; if (x > 14.4 + (13 - Math.min(13, z)) * 0.18 && x < 19.6 - (z - 4) * 0.27 && z > 3.8 && z < 16.4 && lanes.every((l) => Math.hypot(l.at.x - x, l.at.z - z) > l.r + 0.7)) break; ang += 0.55 * (n % 2 ? 1 : -1) * (n + 1); if (n > 6) len = 0.6; }
      this.from = [this.x, this.z]; this.to = [this.x + Math.sin(ang) * len, this.z + Math.cos(ang) * len]; this.yaw = ang; this.hop = 0; this.fast = scared; this.left = (this.left ?? 0) > 0 ? this.left - 1 : Math.floor(this.r(1, 5)); }
    this.hop += dt * (this.fast ? 4.4 : 2.7); const t = clamp(this.hop); this.x = mix(this.from[0], this.to[0], t); this.z = mix(this.from[1], this.to[1], t); this.place(Math.sin(t * Math.PI) * 0.62); let d = this.yaw - this.m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.m.rotation.y += d * Math.min(1, dt * 14); this.m.rotation.x = -Math.cos(t * Math.PI) * 0.4;
    if (this.hop >= 1) { this.m.rotation.x = 0; this.rest = this.fast ? 0 : this.left ? this.r(0.04, 0.2) : this.r(1.4, 4); const s = Math.cos(this.yaw) * 0.13, c = -Math.sin(this.yaw) * 0.13; this.ctx.snowmap.press(this.x + s, this.z + c, 0.23, 0.13); this.ctx.snowmap.press(this.x - s, this.z - c, 0.23, 0.13); this.ctx.puffs.burst(this.x, height(this.x, this.z) + 0.05, this.z, 4, { speed: 1.1, size: 0.08 }); }
  }
}
