// The scroll that unrolls in front of you, with the code stamped in wax.
import * as THREE from "three";
import { Build, M, PI, TAU, ball, clamp, cyl, ease, lathe, lerp, paintCanvas, rng } from "./kit.js";

const W = 4.3, L = 2.9, FAR = 8.4, INK = "#5a1c22";
const paper = () => paintCanvas(1290, 870, (g, w, h) => {
  const s = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 760); s.addColorStop(0, "#fff1cc"); s.addColorStop(0.7, "#fbe0a6"); s.addColorStop(1, "#e9b86a"); g.fillStyle = s; g.fillRect(0, 0, w, h);
  const r = rng(9); for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + r() * 0.06; g.fillStyle = r() > 0.5 ? "#b9783a" : "#fffbe8"; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 60, 2 + r() * 9, r() * 0.4, 0, TAU); g.fill(); } g.globalAlpha = 1;
  g.strokeStyle = "#c9862f"; g.lineWidth = 7; g.strokeRect(46, 62, w - 92, h - 124); g.lineWidth = 3; g.strokeRect(62, 78, w - 124, h - 156);
  for (const [x, y] of [[46, 62], [w - 46, 62], [46, h - 62], [w - 46, h - 62]]) { g.fillStyle = "#c22a3f"; g.save(); g.translate(x, y); g.rotate(PI / 4); g.fillRect(-21, -21, 42, 42); g.fillStyle = "#ffd25e"; g.fillRect(-9, -9, 18, 18); g.restore(); }
});
const wax = (seed) => { const r = rng(seed), a = [r() * 6, r() * 6, r() * 6], g = lathe([[0.001, 0], [0.225, 0], [0.245, 0.03], [0.235, 0.07], [0.19, 0.095], [0.175, 0.068], [0.001, 0.068]].reverse(), 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), t = Math.atan2(z, x), k = d > 0.2 ? 1 + 0.07 * Math.sin(t * 3 + a[0]) + 0.05 * Math.sin(t * 5 + a[1]) + 0.03 * Math.sin(t * 9 + a[2]) : 1; p.setX(i, x * k); p.setZ(i, z * k); } g.rotateX(PI / 2); g.computeVertexNormals(); return g; };

export class Scroll {
  constructor(camera) {
    this.camera = camera; this.group = new THREE.Group(); this.group.visible = false; camera.add(this.group);
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ color: "#3a0d2a", transparent: true, opacity: 0, depthWrite: false })); this.shade.position.z = -FAR - 1.2; this.shade.renderOrder = 20; this.shade.visible = false; camera.add(this.shade);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, L, 1, 36), new THREE.MeshStandardMaterial({ map: paper(), roughness: 0.85, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: null, emissiveIntensity: 0 })); this.sheet.material.emissiveMap = this.sheet.material.map; this.sheet.material.emissiveIntensity = 0.24; this.home = this.sheet.geometry.attributes.position.array.slice(); this.uv = this.sheet.geometry.attributes.uv.array.slice(); this.group.add(this.sheet);
    const bar = () => { const g = new THREE.Group(), b = new Build(), side = [0, 0, PI / 2]; b.add("cloth", cyl(1, 1, W + 0.04, 26), "#f6d591", [0, 0, 0], side); const roll = b.group(M, { receive: false }); g.add(roll); const k = new Build(); k.add("wood", cyl(0.075, 0.075, W + 0.5, 14), "#a3481f", [0, 0, 0], side); for (const s of [-1, 1]) k.add("metal", ball(0.15, 18, 12), "#ffc62e", [s * (W / 2 + 0.33), 0, 0]).add("metal", cyl(0.14, 0.14, 0.07, 20), "#ffe08a", [s * (W / 2 + 0.17), 0, 0], side).add("metal", ball(0.07, 12, 8), "#ffe08a", [s * (W / 2 + 0.49), 0, 0]); g.add(k.group(M, { receive: false })); g.roll = roll; this.group.add(g); return g; };
    this.top = bar(); this.bottom = bar();
    this.seals = Array.from({ length: 8 }, (_, i) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: "#b80f28", roughness: 0.24, envMap: M.solid.envMap, envMapIntensity: 0.9 }), tex = paintCanvas(128, 128, () => {}), blob = new THREE.Mesh(wax(i + 3), m), face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); face.position.z = 0.074; g.add(blob, face); g.position.set((i - 3.5) * 0.44 + (i > 3 ? 0.1 : -0.1), 0.2, 0.02); g.rotation.z = Math.sin(i * 7) * 0.1; g.visible = false; this.group.add(g); return { g, m, tex, letter: "", t: 0 }; });
    this.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); this.open = 0; this.fly = 0; this.want = false; this.shake = 0; this.from = new THREE.Vector3(0, 0, -20); this.p = new THREE.Vector3();
  }
  get unit() { return innerHeight / (2 * FAR * Math.tan((this.camera.fov * PI) / 360)); } // pixels for one unit of paper
  letters(text, tint = "#b80f28", now = false) {
    const chars = text.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 8); let n = 0;
    this.seals.forEach((s, i) => { const c = chars[i] ?? ""; s.m.color.set(tint); if (c === s.letter && !now) return; s.letter = c; s.wait = now ? -1 : n++ * 0.055 + (this.open > 0.9 ? 0 : 0.42); s.t = 0; s.hit = now; s.g.visible = false; if (!c) return; const x = s.tex.image.getContext("2d"); x.clearRect(0, 0, 128, 128); x.font = "98px Lilita"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "rgba(60,0,14,.75)"; x.fillText(c, 64, 72); x.fillStyle = "#ffe9a8"; x.fillText(c, 64, 67); s.tex.needsUpdate = true; });
  }
  start(worldFrom) { this.want = true; this.group.visible = this.shade.visible = true; if (this.fly < 0.02) { this.from.copy(worldFrom); this.camera.worldToLocal(this.from); } }
  stop() { this.want = false; }
  step(dt, still, onHit) {
    if (!this.group.visible) return; const go = still ? 1 : dt;
    if (this.want) { this.fly = clamp(this.fly + go / 0.42); if (this.fly > 0.8) this.open = clamp(this.open + go / 0.5); } else { this.open = clamp(this.open - go / 0.22); if (this.open < 0.3) this.fly = clamp(this.fly - go / 0.28); if (this.fly <= 0) { this.group.visible = this.shade.visible = false; return; } }
    const f = ease.inOut(this.fly), o = this.want ? ease.back(this.open) : this.open ** 2, g = this.group; this.shake = Math.max(0, this.shake - dt * 2.2);
    this.p.set(0, 0, -FAR); g.position.lerpVectors(this.from, this.p, f); g.position.y += Math.sin(f * PI) * 0.9; g.position.x += Math.sin(this.shake * 40) * this.shake * 0.12; g.rotation.set(-0.02, 0, (1 - f) * -5.4); g.scale.setScalar(lerp(0.35, 1, f)); this.shade.material.opacity = 0.56 * clamp(this.fly * 1.4 - 0.2);
    const half = (L / 2) * Math.max(0.02, o), p = this.sheet.geometry.attributes.position, uv = this.sheet.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { const v = this.home[i * 3 + 1] / (L / 2); p.setY(i, v * half); p.setZ(i, 0.05 * Math.cos(v * PI * 1.5) - 0.05); uv.setY(i, 0.5 + (this.uv[i * 2 + 1] - 0.5) * clamp(o, 0, 1)); } p.needsUpdate = uv.needsUpdate = true; this.sheet.geometry.computeVertexNormals();
    const r = 0.11 + 0.13 * (1 - clamp(o)); for (const [b, s] of [[this.top, 1], [this.bottom, -1]]) { b.position.set(0, s * half, 0.02); b.roll.scale.set(1, r, r); b.rotation.x = s * o * 5; }
    for (const s of this.seals) { if (!s.letter || this.open < 0.55) { s.g.visible = false; if (!s.letter) continue; if (this.open < 0.55) { s.t = 0; continue; } } s.t += still ? 9 : dt; const a = clamp((s.t - (s.wait < 0 ? -1 : s.wait)) / 0.11); s.g.visible = a > 0; const k = s.wait < 0 ? 1 : 1 + (1 - a) ** 2 * 2.2; s.g.scale.setScalar(k * 0.92); s.g.position.z = 0.02 + (1 - a) * 1.4; if (a >= 1 && !s.hit) { s.hit = true; if (!still) onHit?.(s.g); } }
  }
}
