// The space you give. One bay per friend, split by lines of traffic cones that you can push around.
import * as THREE from "three";
import { INK, GROUP, Parts, toy, print, fit, Spring, clamp, near, calm, seeded, round } from "./kit.js";
import { Pool } from "./bags.js";
import { PLAN } from "./world.js";

const H = PLAN.hangar, CONES = 5, DEEP = 3.5, FRONT = H.z + H.d; // how far back the bags go
export class Hangar {
  constructor(scene) {
    this.scene = scene; this.pool = new Pool(scene, 120); this.bays = new Map(); this.drag = null; this.t = 0; this.crates = new Map(); this.rand = seeded(3);
    const c = new Parts(); c.cyl(0.05, 0.24, 0.66, INK.tomato, [0, 0.37, 0]).cyl(0.125, 0.168, 0.15, INK.cream, [0, 0.4, 0]).cyl(0.075, 0.098, 0.08, INK.cream, [0, 0.58, 0]).box(0.54, 0.07, 0.54, INK.navy, [0, 0.035, 0], { r: 0.03 });
    this.cones = new THREE.InstancedMesh(c.geo(), toy, 80); this.cones.castShadow = this.cones.receiveShadow = true; this.cones.frustumCulled = false; scene.add(this.cones);
    const h = new Parts(); h.box(0.62, 0.3, 0.5, INK.navy, [0, 0.17, 0], { r: 0.1 }).cyl(0.09, 0.09, 0.6, INK.steel, [0, 0.55, 0]).ball(0.33, INK.yellow, [0, 1.0, 0]); for (const s of [-1, 1]) h.cyl(0, 0.13, 0.2, INK.navy, [s * 0.47, 1.0, 0], { turn: [0, 0, -s * Math.PI / 2] }); this.grip = h.geo(); this.o = new THREE.Object3D();
  }
  get unit() { return H.w / this.total; }
  make(key, kind, color, front) {
    const c = new THREE.Color(kind === "friend" ? GROUP[color] ?? GROUP.orange : kind === "code" ? INK.yellow : "#a8d3df"); if (kind === "friend") c.lerp(new THREE.Color("#fff"), (this.odd = !this.odd) ? 0.2 : 0.42);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, envMapIntensity: 0.3 })); floor.receiveShadow = true; floor.position.set(H.x, 0.09, H.z); this.scene.add(floor);
    const label = print(2.6, 1.55, (p, w, h, a, b) => { p.fillStyle = INK.navy; p.textAlign = "center"; p.textBaseline = "middle"; p.save(); p.scale(1, 1.4); fit(p, a, 0.48, w - 0.1); p.fillText(a, w / 2, 0.3); fit(p, b, a ? 0.42 : 0.33, w - 0.1, 600); p.fillText(b, w / 2, 0.78); p.restore(); }, { dpi: 120, clear: true }); label.rotation.x = -Math.PI / 2; label.position.y = 0.1; this.scene.add(label);
    let handle = null; if (kind === "friend") { handle = new THREE.Mesh(this.grip, toy); handle.castShadow = true; this.scene.add(handle); }
    const bay = { key, kind, floor, label, handle, tint: c, left: new Spring(0, 170, 19), right: new Spring(0, 170, 19), nudge: new Spring(0, 260, 8), pop: new Spring(0, 200, 13), cones: Array.from({ length: CONES }, (_, i) => new Spring(0, 330 - (CONES - 1 - i) * 62, 14 - (CONES - 1 - i) * 0.8)), hover: 0, born: this.t };
    if (kind === "code") { const m = bay.pass = print(0.95, 0.6, (p, w, h) => { p.fillStyle = INK.cream; round(p, 0, 0, w, h, 0.06); p.fill(); p.fillStyle = INK.tomato; p.fillRect(0, 0.06, w, 0.13); p.fillStyle = INK.navy; for (let i = 0; i < 14; i++) p.fillRect(0.1 + i * 0.054, 0.29, i % 3 ? 0.02 : 0.034, 0.2); }, { clear: true, cast: true }); m.redraw(1); m.material.side = THREE.DoubleSide; this.scene.add(m); }
    const at = this.edge ?? H.x; bay.left.set(at); bay.right.set(at); bay.cones.forEach((s) => s.set(at)); this.bays.set(key, bay); return bay;
  }
  sync(give, friends, codes) {
    this.total = Math.max(1, give.friends + give.codes + give.spare); const list = [...friends.filter((f) => f.gets > 0).map((f) => ({ key: f.id, kind: "friend", size: f.gets, f })), ...codes.map((c) => ({ key: c.code, kind: "code", size: c.size, code: c })), { key: "spare", kind: "spare", size: give.spare }];
    let x = H.x; const seen = new Set();
    for (const one of list) {
      this.edge = x; const bay = this.bays.get(one.key) ?? this.make(one.key, one.kind, one.f?.color), w = one.size * this.unit; seen.add(one.key); Object.assign(bay, { size: one.size, f: one.f, code: one.code, w }); if (one.f && bay.paint !== one.f.color) { if (bay.paint) bay.tint.set(GROUP[one.f.color] ?? GROUP.orange).lerp(new THREE.Color("#fff"), 0.3); bay.paint = one.f.color; } bay.left.to = x; x += w; bay.right.to = x; bay.pop.to = 1; bay.gone = false;
      if (this.first === undefined) { bay.left.set(bay.left.to); bay.right.set(x); bay.cones.forEach((s) => s.set(x)); }
      const big = `${Math.round(one.size)} GB`; if (one.kind === "friend") bay.label.redraw(one.f.name, one.f.leaving ? "Moving out" : big); else if (one.kind === "code") bay.label.redraw("", big); else bay.label.redraw(one.size >= 5 ? "Free" : "", one.size >= 5 ? big : ""); bay.label.visible = one.size > 0;
    }
    this.first = false; for (const [key, bay] of this.bays) if (!seen.has(key)) { bay.floor.removeFromParent(); bay.label.removeFromParent(); bay.handle?.removeFromParent(); bay.pass?.removeFromParent(); this.bays.delete(key); this.crates.delete(key); }
    for (const [key, bay] of this.bays) if (bay.kind === "friend") { // one little bag for every couple of GB they've put here
      const want = bay.f.using ? Math.max(1, Math.round(bay.f.using / 2.1)) : 0, now = this.crates.get(key) ?? []; while (now.length < want) { const i = now.length, k = this.rand(); now.push({ x: new Spring(bay.left.to + 0.4, 150, 14), z: new Spring(H.z + 0.4, 150, 14), hop: new Spring(0, 260, 13), kind: Math.floor(this.rand() * 3), shade: k, yaw: (this.rand() - 0.5) * 0.3, size: 0.92 + this.rand() * 0.16, i }); } now.length = want; this.crates.set(key, now); }
  }
  bump(id) { for (const c of this.crates.get(id) ?? []) c.hop.kick(1.5 + this.rand() * 2.5); }
  step(dt, intro) {
    this.t += dt; const o = this.o, col = new THREE.Color(), tint = new THREE.Color(); let n = 0; this.pool.start();
    let edge = H.x; for (const bay of [...this.bays.values()].sort((a, b) => a.left.to - b.left.to || (a.kind === "spare") - (b.kind === "spare"))) {
      const held = this.drag?.key === bay.key; let r; if (held) { bay.right.v = (this.drag.x - bay.right.x) / Math.max(dt, 0.008); bay.right.x = calm ? this.drag.x : near(bay.right.x, this.drag.x, 38, dt); bay.right.v = 0; r = bay.right.x; } else r = bay.right.step(dt); bay.left.step(dt); const l = edge; r = Math.max(r, l + 0.02); const w = r - l; edge = r; bay.left.x = l; bay.right.x = r;
      bay.floor.position.x = l; bay.floor.scale.set(w, 1, H.d + 0.35); bay.hover = near(bay.hover, bay.lit ? 1 : 0, 12, dt); bay.floor.material.color.copy(bay.tint).lerp(col.set("#fff"), bay.hover * 0.22);
      const pop = clamp((intro - 1.05 - (l - H.x) * 0.045) / 0.3); bay.label.position.set(l + w / 2, 0.1, FRONT - 0.62); bay.label.scale.setScalar(bay.kind === "code" ? clamp(w / 1.0, 0.8, 1) : clamp(w / 1.4, bay.kind === "friend" ? 0.8 : 0.68, 1) * (0.6 + 0.4 * pop)); bay.label.material.opacity = pop * (bay.kind === "spare" ? clamp((w - 0.55) / 0.2) : 1);
      if (bay.pass) { bay.pass.position.set(l + w / 2, 0.52 + Math.max(0, bay.pop.step(dt) - 1) * 0.6, H.z + 1.5); bay.pass.rotation.set(-0.3, Math.sin(this.t * 1.1) * 0.12, 0); bay.pass.scale.setScalar(Math.min(1, w / 1.0) * pop); }
      if (bay.kind !== "spare") for (let i = 0; i < CONES; i++) { // the cone line bends like a whip behind your hand
        const s = bay.cones[i]; s.to = r; if (held && i === CONES - 1) s.x = r; const x = s.step(dt), k = clamp((intro - 1.0 - i * 0.05 - (r - H.x) * 0.05) / 0.28), jump = calm ? 0 : Math.sin(k * Math.PI) * 0.7; if (k <= 0) continue; const small = bay.kind === "code" ? 0.72 : 0.92;
        o.position.set(x, 0.09 + jump, H.z + 0.42 + i * (DEEP / CONES) * 1.02); o.rotation.set(0, 0, clamp((r - x) * -0.5 - s.v * 0.035, -0.6, 0.6)); o.scale.setScalar(small * (0.6 + 0.4 * k)); o.updateMatrix(); this.cones.setMatrixAt(n++, o.matrix);
      }
      if (bay.handle) { const k = clamp((intro - 1.3) / 0.3), z = bay.nudge.step(dt); bay.handle.position.set(r, 0.08, FRONT - 1.42); bay.handle.rotation.z = clamp(-(held ? (this.drag.x - r) * 0.8 : bay.right.v * 0.03), -0.5, 0.5) + z * 0.1; bay.handle.scale.setScalar((0.9 + bay.hover * 0.12 + (held ? 0.08 : 0)) * k || 0.001); }
      if (bay.kind === "friend") { // their bags shuffle up when the wall moves in
        const list = this.crates.get(bay.key), inner = Math.max(0.5, w - 0.42), cols = Math.max(1, Math.round(inner / 0.84)), rows = Math.ceil(list.length / cols), gx = inner / cols, gz = Math.min(0.66, (DEEP - 0.35) / Math.max(1, rows)); tint.copy(bay.tint);
        list.forEach((c, i) => { const cx = i % cols, cz = Math.floor(i / cols); if (bay.cols && bay.cols !== cols) c.hop.kick(1 + (i % 3) * 0.5); c.x.to = l + 0.21 + (cx + 0.5) * gx; c.z.to = H.z + 0.42 + cz * gz; const x = c.x.step(dt), z = c.z.step(dt), hop = Math.max(0, c.hop.step(dt)), size = 0.84 * Math.min(1, gx / 0.8) * c.size; col.copy(tint); if (c.shade < 0.3) col.multiplyScalar(0.62); else if (c.shade < 0.55) col.set(INK.cream); else if (c.shade < 0.7) col.set(INK.tan);
          const k = clamp((intro - 0.95 - i * 0.018 - (l - H.x) * 0.04) / 0.3); if (k <= 0) return; this.pool.put(c.kind, col, x, 0.09 + 0.36 * size + hop * 0.35 + (1 - k) * (1 - k) * 5, z, 0, c.yaw, clamp(-c.x.v * 0.05, -0.4, 0.4), size); }); bay.cols = cols; }
    }
    this.cones.count = n; this.cones.instanceMatrix.needsUpdate = true; this.pool.end();
  }
}
export const HANGAR_FRONT = FRONT;
