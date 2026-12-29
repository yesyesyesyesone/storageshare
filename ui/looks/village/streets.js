// Streets: a row of lanterns and a string of bulbs in the group's color. And the red mailbox for codes.
import { THREE, Kit, clay, mix, tint, clamp, Spring } from "./kit.js";
import { height } from "./land.js";

export class Street {
  constructor(ctx, group, posts) { // posts: [x, z] along the street
    this.ctx = ctx; this.id = group.id; this.spots = posts.map(([x, z]) => new THREE.Vector3(x, height(x, z), z)); const k = new Kit(), dark = 0x3a2b4c, b = new Kit(), l = new Kit(); this.power = 1; this.on = new Spring(1, 90, 12);
    for (const p of this.spots) { k.tube(0.045, 0.085, 2.05, dark, p.x, p.y + 1, p.z, { seg: 8 }).tube(0.14, 0.16, 0.16, dark, p.x, p.y + 0.06, p.z, { seg: 8 }).add(new THREE.ConeGeometry(0.33, 0.26, 6), dark, [p.x, p.y + 2.52, p.z]).ball(1, 0xe4f1ff, p.x, p.y + 2.62, p.z, { size: [0.27, 0.11, 0.27], seg: 1 }); l.tube(0.23, 0.16, 0.42, 0xffffff, p.x, p.y + 2.2, p.z, { seg: 6, glow: 3.6 }); }
    this.bulbs = []; for (let i = 0; i + 1 < this.spots.length; i++) { const a = this.spots[i], c = this.spots[i + 1], n = Math.round(a.distanceTo(c) / 0.42), pts = []; for (let q = 0; q <= n; q++) { const u = q / n, x = mix(a.x, c.x, u), y = mix(a.y, c.y, u) + 1.92 - 0.62 * 4 * u * (1 - u), z = mix(a.z, c.z, u); pts.push(new THREE.Vector3(x, y, z)); if (q && q < n) l.ball(0.085, 0xffffff, x, y - 0.07, z, { glow: q % 2 ? 3.6 : 2.5, seg: 1 }); } k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.018, 4), dark); }
    ctx.scene.add(k.mesh(clay({ cover: 0.4 }))); this.glow = l.mesh(clay({ cover: 0 }), false); ctx.scene.add(this.glow); this.lamps = this.spots.map((p) => ctx.lamps.add(p.x, p.z + 0.2, 3.4, 0xffffff, 0.7)); this.color(group.color);
  }
  color(c) { const t = tint(c); this.glow.material.color.copy(t); for (const l of this.lamps) l.color.copy(t); this.on.at = 0.1; this.on.to = 1; }
  frame(dt, wake) { const p = this.on.tick(dt) * wake; this.glow.material.u.uGlow.value = Math.max(0, p); for (const l of this.lamps) l.power = Math.max(0, 0.75 * p); }
}

export class Mailbox {
  constructor(ctx, x, z) { this.ctx = ctx; const y = (this.y = height(x, z)), k = new Kit(), red = 0xe03c2c; this.root = new THREE.Group(); this.root.position.set(x, y - 0.05, z); this.root.rotation.y = -0.1; ctx.scene.add(this.root);
    k.tube(0.42, 0.42, 1.35, red, 0, 0.75, 0, { seg: 20 }).tube(0.48, 0.48, 0.14, 0x3a2030, 0, 0.1, 0, { seg: 20 }).tube(0.5, 0.5, 0.12, red, 0, 1.46, 0, { seg: 20 }).ball(1, red, 0, 1.5, 0, { size: [0.46, 0.2, 0.46] }).box(0.46, 0.09, 0.1, 0x2a1020, 0, 1.18, 0.4, { r: 0.03 }).box(0.44, 0.34, 0.06, 0xfff0d2, 0, 0.78, 0.41, { r: 0.03, glow: 0.5 }); this.body = k.mesh(clay({ cover: 0.95 })); this.root.add(this.body); this.squash = new Spring(1, 260, 9); ctx.land.plan.spot(x, z, 1.4, 0.5);
    const e = new Kit(); e.box(0.62, 0.42, 0.05, 0xfff3da, 0, 0, 0, { r: 0.02, glow: 0.5 }).box(0.12, 0.12, 0.07, 0xe03c2c, 0, 0, 0, { r: 0.03, glow: 0.4 }); this.letter = e.mesh(clay({ cover: 0 })); this.letter.visible = false; ctx.scene.add(this.letter); this.t = 2; ctx.risers.push({ x, z, set: (g) => this.root.scale.set(1, Math.max(0.001, g), 1) }); }
  post() { this.t = 0; }
  frame(dt) { const s = this.squash.tick(dt); this.body.scale.set(1 + (1 - s) * 0.5, s, 1 + (1 - s) * 0.5); if (this.t < 1) { this.t += dt * 1.8; const t = clamp(this.t), p = this.root.position; this.letter.visible = t < 1; this.letter.position.set(p.x + (1 - t) * 2, p.y + 1.18 + Math.sin(t * Math.PI) * 1.8 + (1 - t) * 1.2, p.z + 0.4 + (1 - t) * 1.6); this.letter.rotation.set(0, t * 6.28, 0); this.letter.scale.setScalar(1.3 - t * 0.6); if (t >= 1) this.squash.kick(-6); } }
}
