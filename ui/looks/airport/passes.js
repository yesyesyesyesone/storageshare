// Boarding passes: a code prints out of the machine in jerks, tears off, and flutters down to you.
import * as THREE from "three";
import { INK, FONT, print, fit, round, clamp, lerp, smooth, near, calm, Parts } from "./kit.js";

export const PASS = { w: 5.7, h: 3.0 };
const ease = (k) => 1 - (1 - k) ** 3;
function draw(p, w, h, o) {
  const cut = w * 0.77, notch = 0.13; p.fillStyle = INK.cream; p.beginPath(); p.roundRect(0, 0, w, h, 0.16); for (const y of [0, h]) { p.moveTo(cut + notch, y); p.arc(cut, y, notch, 0, Math.PI * 2, true); } p.fill("evenodd");
  p.save(); p.beginPath(); p.roundRect(0, 0, w, h, 0.16); p.clip(); p.fillStyle = o.tone; p.fillRect(0, 0, w, 0.62); p.fillStyle = INK.cream; for (const y of [0, h]) { } p.restore(); p.globalCompositeOperation = "destination-out"; for (const y of [0, h]) { p.beginPath(); p.arc(cut, y, notch, 0, 7); p.fill(); } p.globalCompositeOperation = "source-over";
  p.fillStyle = o.on; p.textBaseline = "middle"; p.textAlign = "left"; fit(p, "Boarding pass", 0.35, cut - 1); p.fillText("Boarding pass", 0.24, 0.33);
  p.save(); p.translate(cut - 0.46, 0.32); p.scale(0.2, 0.2); p.beginPath(); p.moveTo(1.3, 0); p.quadraticCurveTo(1.0, -0.22, 0.45, -0.22); p.lineTo(-0.25, -1.1); p.lineTo(-0.6, -1.1); p.lineTo(-0.25, -0.22); p.lineTo(-0.85, -0.2); p.lineTo(-1.15, -0.55); p.lineTo(-1.4, -0.55); p.lineTo(-1.2, 0); p.lineTo(-1.4, 0.55); p.lineTo(-1.15, 0.55); p.lineTo(-0.85, 0.2); p.lineTo(-0.25, 0.22); p.lineTo(-0.6, 1.1); p.lineTo(-0.25, 1.1); p.lineTo(0.45, 0.22); p.quadraticCurveTo(1.0, 0.22, 1.3, 0); p.fill(); p.restore();
  p.fillStyle = INK.navy; fit(p, o.top, 0.33, cut - 0.5, 500); p.fillText(o.top, 0.24, 0.96); fit(p, o.code, 0.86, cut - 0.46); p.fillText(o.code, 0.22, 1.56); fit(p, o.low, 0.33, cut - 0.5, 500); p.fillText(o.low, 0.24, 2.18);
  p.setLineDash([0.07, 0.07]); p.lineWidth = 0.025; p.strokeStyle = "rgb(23 48 92 / 0.5)"; p.beginPath(); p.moveTo(cut, 0.2); p.lineTo(cut, h - 0.2); p.stroke(); p.setLineDash([]);
  let y = 0.8; for (let i = 0; y < h - 0.24; i++) { const t = [0.05, 0.025, 0.075, 0.03][(i * 7 + o.code.charCodeAt(i % 9)) % 4]; p.fillRect(cut + 0.24, y, w - cut - 0.48, t); y += t + 0.045; }
}
export class Pass {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.mesh = print(PASS.w, PASS.h, draw, { dpi: 150, clear: true, cast: true }); this.mesh.geometry.dispose(); this.mesh.geometry = new THREE.PlaneGeometry(PASS.w, PASS.h, 22, 6); this.flat = this.mesh.geometry.attributes.position.array.slice(); this.mesh.material.side = THREE.DoubleSide; this.mesh.material.alphaTest = 0.5; this.mesh.material.color.set("#f0e6d6"); this.mesh.material.transparent = false; this.mesh.visible = false; scene.add(this.mesh);
    const d = new THREE.BufferGeometry(); d.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 1.5, -0.95, 0.22, -1, 0, 0, -1, 0, 0, 1.5, 0, 0, -1, 0.95, 0.22, -1, 0, 0, 1.5, 0, 0, -1, 0, -0.5, -1], 3)); d.computeVertexNormals(); this.dart = new THREE.Mesh(d, new THREE.MeshStandardMaterial({ color: INK.cream, side: THREE.DoubleSide, roughness: 0.6 })); this.dart.castShadow = true; this.dart.visible = false; scene.add(this.dart);
    this.stage = "none"; this.t = 0; this.curl = 0; this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3();
  }
  show(slot, rest, about) { this.mesh.redraw(about); this.code = about.code; this.slot = slot.clone(); this.rest = rest; this.stage = calm ? "rest" : "print"; this.t = 0; this.mesh.visible = true; this.dart.visible = false; this.small = slot.size; this.mesh.scale.setScalar(this.small); }
  drop() { if (this.stage !== "none") { this.stage = calm ? "none" : "fall"; this.t = 0; this.vy = 5; if (calm) this.mesh.visible = false; } }
  send(to, done) { if (this.stage === "none" || calm) { this.mesh.visible = false; this.stage = "none"; done?.(); return; } this.stage = "fold"; this.t = 0; this.to = to; this.done = done; }
  bend(amount, wave) { const a = this.mesh.geometry.attributes.position, f = this.flat; for (let i = 0; i < a.count; i++) { const x = f[i * 3], y = f[i * 3 + 1]; a.setXYZ(i, x, y, (x * x * 0.06 - 0.25) * amount + Math.sin(x * 1.5 + y * 0.6 + this.t * 6) * wave); } a.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); }
  step(dt) {
    if (this.stage === "none") return false; this.t += dt; const m = this.mesh, t = this.t, cam = this.camera.quaternion;
    if (this.stage === "print") { // seven little pushes
      const n = 7, k = clamp(t / 1.05) * n, i = Math.floor(k), f = Math.min(1, (k - i) * 2.2), out = Math.min(1, (i + ease(f)) / n); m.scale.setScalar(this.small); m.position.set(this.slot.x + (Math.random() - 0.5) * 0.02, this.slot.y + (out - 0.5) * PASS.h * this.small, this.slot.z); m.rotation.set(-0.12, 0, 0); this.bend(0.2, 0.01);
      if (t > 1.2) { this.stage = "tear"; this.t = 0; } return true;
    }
    if (this.stage === "tear") { const k = clamp(t / 0.22); m.rotation.z = Math.sin(k * Math.PI) * 0.28; m.position.y += dt * 5 * k; this.bend(0.2 + k, 0.04); if (k >= 1) { this.from = m.position.clone(); this.fromQ = m.quaternion.clone(); this.stage = "flutter"; this.t = 0; } return true; }
    if (this.stage === "flutter") { // like a leaf: swing out, stall, swing back
      const k = clamp(t / 1.75), g = ease(k), left = 1 - k, swing = Math.sin(k * Math.PI * 3.2) * left; m.position.lerpVectors(this.from, this.rest(), smooth(k)); m.position.y += Math.sin(Math.min(1, k * 1.6) * Math.PI) * 1.9 * left + Math.abs(swing) * 0.7; m.position.x += swing * 2.3;
      this.q.copy(cam).multiply(new THREE.Quaternion().setFromEuler(this.e.set(swing * 0.75 + Math.sin(k * 9) * 0.3 * left, swing * 0.9, -swing * 0.85 - 0.045 * g))); m.quaternion.copy(this.fromQ).slerp(this.q, smooth(k, 0, 0.4)); m.scale.setScalar(lerp(this.small, 1, ease(clamp(k * 1.25)))); this.bend(swing * 2.4 + left * 0.8, 0.1 * left); if (k >= 1) { this.stage = "rest"; this.t = 0; this.onRest?.(); } return true;
    }
    if (this.stage === "rest") { m.position.copy(this.rest()); const s = calm ? 0 : 1; m.position.y += Math.sin(t * 1.5) * 0.05 * s; m.quaternion.copy(cam).multiply(this.q.setFromEuler(this.e.set(Math.sin(t * 1.2) * 0.02 * s, Math.sin(t * 0.9) * 0.03 * s, -0.045))); m.scale.setScalar(1); this.bend(0.16 * s, 0.012 * s); return true; }
    if (this.stage === "fall") { this.vy -= dt * 34; m.position.y += this.vy * dt; m.position.z += dt * 5; m.rotation.z += dt * 2.6; m.rotation.x += dt * 1.8; this.bend(1.2, 0.05); if (t > 1.1) { m.visible = false; this.stage = "none"; } return true; }
    if (this.stage === "fold") { const k = clamp(t / 0.42); m.scale.set(1 - 0.72 * smooth(k), 1 - 0.8 * smooth(k, 0.35, 1), 1); m.rotateY(dt * 9 * k); m.position.y += dt * 1.4; this.bend(k * 3.2, 0); if (k >= 1) { m.visible = false; this.dart.visible = true; this.a = m.position.clone(); this.stage = "glide"; this.t = 0; } return true; }
    if (this.stage === "glide") { const k = clamp(t / 1.25), to = this.to, at = (u, o) => { const w = 1 - u, bx = this.a.x + 1, by = this.a.y + 7.5; return o.set(w * w * this.a.x + 2 * w * u * bx + u * u * to.x, w * w * this.a.y + 2 * w * u * by + u * u * to.y + Math.sin(u * 14) * 0.18 * w, w * w * this.a.z + 2 * w * u * (this.a.z - 6) + u * u * to.z); }, u = k * k * (2 - k); at(u, this.dart.position); this.dart.lookAt(at(Math.min(1.02, u + 0.02), this.v)); this.dart.rotateZ(Math.sin(t * 7) * 0.35); this.dart.scale.setScalar(1.05 - 0.35 * k); if (k >= 1) { this.dart.visible = false; this.stage = "none"; this.done?.(); } return true; }
    return true;
  }
}
export function machine(scene, x, y, z, color, size = 1) { // the thing it prints from. The slot is on top.
  const p = new Parts(); p.box(2.3, 1.5, 1.1, color, [0, 0.75, 0], { r: 0.18 }).box(2.36, 0.14, 1.16, INK.cream, [0, 1.3, 0], { r: 0.05 }).box(1.9, 0.12, 0.14, INK.night, [0, 1.5, 0.05], { r: 0.03 }).box(2.0, 0.2, 0.1, INK.cream, [0, 1.56, -0.12], { r: 0.04 }).box(2.0, 0.12, 0.1, INK.cream, [0, 1.52, 0.2], { r: 0.04 });
  const g = new THREE.Group(); g.add(p.mesh()); g.position.set(x, y, z); g.scale.setScalar(size); g.slot = new THREE.Vector3(x, y + 1.35 * size, z + 0.04); g.slot.size = 0.36 * size; g.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: "#7a3a1c" })); g.lamp.position.set(0.93, 1.62, 0.1); g.add(g.lamp); scene.add(g); return g;
}
