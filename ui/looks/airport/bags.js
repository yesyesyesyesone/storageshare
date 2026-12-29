// Suitcases. Each of your files gets its own, with its name on a sticker. Small plain ones are drawn in one go.
import * as THREE from "three";
import { INK, BAGS, Parts, toy, print, fit, twoLines, round, FONT, seeded, Spring } from "./kit.js";

const LEATHER = "#7d4526";
/* kind 0: leather straps. 1: ridged hard shell. 2: trunk with wooden ribs. 3: round hat box. */
function shape(parts, kind, w, h, d, color, body) {
  const dark = body ? "#d9d4cf" : new THREE.Color(color).multiplyScalar(0.8).getStyle(), o = { body };
  if (kind === 0) {
    parts.box(w, h, d, color, [0, 0, 0], { r: 0.09, ...o }).box(w + 0.015, h + 0.015, 0.045, INK.cream, [0, 0, 0], { r: 0.02 });
    for (const s of [-1, 1]) { parts.box(w * 0.075, h + 0.05, d + 0.05, LEATHER, [s * w * 0.31, 0, 0], { r: 0.02 }).box(w * 0.1, 0.09, 0.03, INK.brass, [s * w * 0.31, h * 0.36, d / 2 + 0.03], { r: 0.012 }); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) parts.box(0.2, 0.2, d + 0.03, INK.brass, [x * (w / 2 - 0.085), y * (h / 2 - 0.085), 0], { r: 0.08 });
    parts.ring(0.19, 0.045, LEATHER, [0, h / 2 + 0.02, 0], { arc: Math.PI });
  } else if (kind === 1) {
    parts.box(w, h, d, color, [0, 0, 0], { r: 0.15, ...o }).box(w + 0.02, h + 0.02, 0.05, INK.navy, [0, 0, 0], { r: 0.02 });
    for (const y of [-0.36, -0.22, 0.22, 0.36]) parts.box(w * 0.9, h * 0.05, d + 0.05, dark, [0, y * h, 0], { r: 0.02, ...o });
    parts.box(0.44, 0.07, 0.12, INK.navy, [0, h / 2 + 0.13, 0], { r: 0.03 }); for (const s of [-1, 1]) parts.box(0.07, 0.15, 0.1, INK.navy, [s * 0.18, h / 2 + 0.06, 0], { r: 0.02 }).box(0.13, 0.09, 0.06, INK.brass, [s * w * 0.33, h / 2 + 0.02, 0], { r: 0.02 });
  } else if (kind === 2) {
    parts.box(w, h, d, color, [0, 0, 0], { r: 0.05, ...o });
    for (const y of [-0.42, 0.42]) parts.box(w + 0.04, h * 0.1, d + 0.05, INK.tan, [0, y * h, 0], { r: 0.02 }); for (const s of [-1, 1]) parts.box(w * 0.07, h + 0.05, d + 0.04, INK.tan, [s * (w / 2 - w * 0.03), 0, 0], { r: 0.02 });
    for (const x of [-1, 1]) for (const y of [-1, 1]) parts.box(0.19, 0.19, d + 0.08, INK.brass, [x * (w / 2 - 0.06), y * (h / 2 - 0.06), 0], { r: 0.04 });
    parts.ring(0.17, 0.045, LEATHER, [0, h / 2 + 0.03, 0], { arc: Math.PI });
  } else {
    parts.cyl(h / 2, h / 2, d, color, [0, 0, 0], { turn: [Math.PI / 2, 0, 0], seg: 36, ...o }).cyl(h / 2 + 0.03, h / 2 + 0.03, d * 0.2, INK.cream, [0, 0, d * 0.28], { turn: [Math.PI / 2, 0, 0], seg: 36 });
    parts.ring(0.18, 0.04, LEATHER, [0, h / 2 + 0.02, 0], { arc: Math.PI });
  }
  return parts;
}

/* ---- small plain bags, drawn all together. A few of these make every pile, load and queue. */

const SMALL = [[1, 0.72, 0.36], [1, 0.68, 0.38], [1, 0.7, 0.42]], small = SMALL.map(([w, h, d], kind) => { // simpler than the big ones, so a heap of them still reads as color
  const p = new Parts(), o = { body: 1 }, handle = (color, r = 0.13) => p.ring(r, 0.035, color, [0, h / 2 + 0.01, 0], { arc: Math.PI });
  if (kind === 0) { p.box(w, h, d, "#ffffff", [0, 0, 0], { r: 0.09, ...o }); for (const s of [-1, 1]) p.box(0.075, h + 0.035, d + 0.035, LEATHER, [s * 0.28, 0, 0], { r: 0.015 }); handle(LEATHER); }
  else if (kind === 1) { p.box(w, h, d, "#ffffff", [0, 0, 0], { r: 0.15, ...o }).box(w + 0.02, h + 0.02, 0.045, INK.navy, [0, 0, 0], { r: 0.02 }); for (const y of [-0.2, 0, 0.2]) p.box(w * 0.8, 0.03, d + 0.025, "#d2cdc8", [0, y, 0], { r: 0.012, ...o }); handle(INK.navy); }
  else { p.box(w, h, d, "#ffffff", [0, 0, 0], { r: 0.05, ...o }); for (const x of [-1, 1]) for (const y of [-1, 1]) p.box(0.16, 0.16, d + 0.03, "#9a5a33", [x * (w / 2 - 0.066), y * (h / 2 - 0.066), 0], { r: 0.05 }); p.box(0.12, 0.1, 0.03, INK.brass, [0, h * 0.28, d / 2 + 0.015], { r: 0.01 }); handle(LEATHER); }
  return p.geo(); });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), GONE = new THREE.Matrix4().makeScale(0, 0, 0);
export class Pool {
  constructor(scene, most, { cast = true } = {}) {
    this.mesh = small.map((g) => { const m = new THREE.InstancedMesh(g, toy, most); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set("#fff")); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; });
    this.n = [0, 0, 0];
  }
  start() { this.n.fill(0); }
  put(kind, color, x, y, z, rx = 0, ry = 0, rz = 0, w = 1, h = w, d = w) { // w, h, d: how big, next to a normal small bag
    const m = this.mesh[kind], i = this.n[kind]++; if (i >= m.instanceMatrix.count) { this.n[kind]--; return; }
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(w, h, d)); if (this.base) { _m.premultiply(this.base); this.base = null; } m.setMatrixAt(i, _m); m.setColorAt(i, _c.set(color));
  }
  under(matrix) { this.base = matrix; return this; } // the next bag sits inside something that moves
  end() { this.mesh.forEach((m, k) => { m.count = this.n[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); }
}
export const smallSize = (kind) => SMALL[kind];

/* ---- stickers from the places your files have been */

const STICKERS = [
  (p) => { p.fillStyle = INK.sky2; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); p.fillStyle = INK.yellow; p.beginPath(); p.arc(0.25, -0.3, 0.32, 0, 7); p.fill(); p.fillStyle = INK.cream; p.beginPath(); p.moveTo(-0.9, 0.45); p.lineTo(-0.3, -0.35); p.lineTo(0.1, 0.1); p.lineTo(0.35, -0.15); p.lineTo(0.88, 0.45); p.lineTo(0.5, 0.86); p.lineTo(-0.5, 0.86); p.fill(); },
  (p) => { p.fillStyle = INK.yellow; for (let i = 0; i < 12; i++) { p.rotate(Math.PI / 6); p.beginPath(); p.moveTo(-0.2, 0.55); p.lineTo(0, 1.05); p.lineTo(0.2, 0.55); p.fill(); } p.fillStyle = INK.tomato; p.beginPath(); p.arc(0, 0, 0.58, 0, 7); p.fill(); },
  (p) => { p.fillStyle = INK.navy; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); p.fillStyle = INK.cream; p.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.32 : 0.78, a = i * Math.PI / 5 - Math.PI / 2; p.lineTo(Math.cos(a) * r, Math.sin(a) * r); } p.fill(); },
  (p) => { p.fillStyle = INK.cream; p.beginPath(); p.moveTo(-1, -0.65); p.lineTo(1.1, 0); p.lineTo(-1, 0.65); p.fill(); p.fillStyle = INK.tomato; p.beginPath(); p.moveTo(-0.85, -0.42); p.lineTo(0.6, 0); p.lineTo(-0.85, 0.42); p.fill(); },
  (p) => { p.fillStyle = INK.tomato; round(p, -1, -0.7, 2, 1.4, 0.2); p.fill(); p.strokeStyle = INK.cream; p.lineWidth = 0.16; for (let i = 0; i < 3; i++) { p.beginPath(); p.arc(-0.45 + i * 0.45, 0.62, 0.44, Math.PI, 0); p.stroke(); } },
  (p) => { p.fillStyle = INK.leaf; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); p.strokeStyle = INK.cream; p.lineWidth = 0.13; p.beginPath(); p.moveTo(0, 0.8); p.quadraticCurveTo(0.1, 0, -0.1, -0.35); p.stroke(); for (const a of [-2.7, -2.1, -1.2, -0.5]) { p.beginPath(); p.moveTo(-0.1, -0.35); p.quadraticCurveTo(-0.1 + Math.cos(a) * 0.4, -0.55 + Math.sin(a) * 0.3, -0.1 + Math.cos(a) * 0.7, -0.15 + Math.sin(a) * 0.3); p.stroke(); } },
];

const RAY = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }", fragmentShader: "varying vec3 n, v; void main(){ float e = pow(1.0 - abs(dot(n, v)), 1.6); gl_FragColor = vec4(mix(vec3(0.03, 0.35, 0.75), vec3(0.55, 1.0, 1.0), e), 0.35 + 0.6 * e); }" });
function packed(p, w, h, i) { // a camera, a disk, a game pad and a photo, as the scanner sees them
  p.lineWidth = 0.05; p.lineJoin = p.lineCap = "round"; p.strokeStyle = "#d8ffff"; p.fillStyle = "rgb(190 255 255 / 0.4)"; const at = (x, y, a, s, f) => { p.save(); p.translate(w * x, h * y); p.rotate(a); p.scale(s, s); f(); p.restore(); }, box = (x, y, a, b, r) => { round(p, x, y, a, b, r); p.fill(); p.stroke(); }, dot = (x, y, r) => { p.beginPath(); p.arc(x, y, r, 0, 7); p.fill(); p.stroke(); };
  const things = [() => { box(-0.34, -0.2, 0.68, 0.46, 0.07); dot(0, 0.03, 0.15); box(-0.12, -0.3, 0.24, 0.1, 0.03); }, () => { box(-0.27, -0.27, 0.54, 0.54, 0.05); box(-0.14, -0.27, 0.28, 0.17, 0.01); box(-0.18, 0.03, 0.36, 0.24, 0.01); }, () => { box(-0.4, -0.18, 0.8, 0.36, 0.17); dot(0.2, 0, 0.06); p.beginPath(); p.moveTo(-0.28, 0); p.lineTo(-0.1, 0); p.moveTo(-0.19, -0.09); p.lineTo(-0.19, 0.09); p.stroke(); }, () => { box(-0.32, -0.24, 0.64, 0.48, 0.03); p.beginPath(); p.moveTo(-0.26, 0.16); p.lineTo(-0.06, -0.06); p.lineTo(0.08, 0.08); p.lineTo(0.17, 0); p.lineTo(0.27, 0.16); p.stroke(); dot(0.17, -0.12, 0.04); }];
  [[0.25, 0.32, -0.2], [0.74, 0.3, 0.25], [0.3, 0.74, 0.15], [0.74, 0.74, -0.12]].forEach(([x, y, a], k) => at(x, y, a, Math.min(w, h) * 0.62, things[(k + i) % 4]));
}

/* ---- the bag that is a file */

const looks = new Map(), KINDS = [0, 2, 1, 0, 1, 2];
export function lookOf(name, size) { // the same file always gets the same bag
  if (!looks.has(name)) { const i = looks.size, lines = twoLines(name), long = Math.max(...lines.map((l) => l.length)), w = Math.max(1.75 + size * 0.021, long * 0.232 + 0.4); looks.set(name, { i, color: BAGS[i % BAGS.length], kind: KINDS[i % KINDS.length], lines, w, h: 1.42 + size * 0.013, d: 0.62 + size * 0.006, name }); }
  return looks.get(name);
}
export const forget = (name) => looks.delete(name);
export class Bag extends THREE.Group {
  constructor(name, size) {
    super(); const l = this.look = lookOf(name, size), { w, h, d } = l; this.name = name;
    this.body = new THREE.Group(); this.add(this.body); this.squash = new Spring(1, 260, 13); this.lean = new Spring(0, 140, 9);
    const mesh = shape(new Parts(), l.kind, w, h, d, l.color, 0).mesh(); mesh.position.y = h / 2; this.body.add(mesh);
    const rand = seeded(l.i * 7919 + 11); for (let i = 0; i < 3; i++) rand();
    const front = print(w, h, (p) => {
      const picks = [Math.floor(rand() * 6)]; picks.push((picks[0] + 1 + Math.floor(rand() * 5)) % 6);
      [[0.79, 0.75], [0.2, 0.8]].forEach(([x, y], i) => { p.save(); p.translate(w * x, h * y); p.rotate(rand() - 0.5); const r = 0.21 + rand() * 0.05; p.scale(r, r); STICKERS[picks[i]](p); p.restore(); });
      p.save(); p.translate(w * 0.5, h * 0.4); p.rotate((rand() - 0.5) * 0.09); const lw = w * 0.86, lh = l.lines.length > 1 ? 0.95 : 0.6;
      p.fillStyle = "rgb(14 33 69 / 0.25)"; round(p, -lw / 2 + 0.02, -lh / 2 + 0.035, lw, lh, 0.1); p.fill();
      p.fillStyle = INK.cream; round(p, -lw / 2, -lh / 2, lw, lh, 0.1); p.fill(); p.fillStyle = l.color === INK.cream ? INK.tomato : l.color; p.fillRect(-lw / 2, -lh / 2 + 0.05, lw, 0.045); p.fillRect(-lw / 2, lh / 2 - 0.095, lw, 0.045);
      p.fillStyle = INK.navy; p.textAlign = "center"; p.textBaseline = "middle"; const fs = Math.min(...l.lines.map((t) => fit(p, t, 0.41, lw - 0.16))); p.font = `600 ${fs}px ${FONT}`;
      l.lines.forEach((t, i) => p.fillText(t, 0, (i - (l.lines.length - 1) / 2) * 0.36 + 0.015)); p.restore();
    }, { dpi: 150, clear: true });
    this.front = front; front.redraw(1); front.position.set(0, h / 2, d / 2 + (l.kind === 1 ? 0.035 : 0.055)); front.material.polygonOffset = true; front.material.polygonOffsetFactor = -1; this.body.add(front);
  }
  tag() { // the paper tag it gets before it flies
    if (this.tagged) return this.tagged; const g = new THREE.Group(), t = print(0.62, 0.95, (p, w, h) => { p.fillStyle = INK.cream; p.beginPath(); p.moveTo(w * 0.25, 0); p.lineTo(w * 0.75, 0); p.lineTo(w, h * 0.2); p.lineTo(w, h); p.lineTo(0, h); p.lineTo(0, h * 0.2); p.fill(); p.fillStyle = INK.tomato; p.fillRect(0, h * 0.42, w, h * 0.3); p.fillStyle = INK.navy; p.beginPath(); p.arc(w / 2, h * 0.14, 0.05, 0, 7); p.fill(); for (let i = 0; i < 9; i++) p.fillRect(0.08 + i * 0.052, h * 0.8, i % 3 ? 0.02 : 0.034, 0.13); }, { clear: true, dpi: 120 });
    t.redraw(1); t.material.side = THREE.DoubleSide; t.position.set(0, -0.5, 0); g.add(t); g.position.set(-this.look.w * 0.47, this.look.h + 0.1, this.look.d / 2 + 0.12); this.body.add(g); this.tagged = g; g.swing = new Spring(0, 90, 5); return g;
  }
  xray(on) { // seen through the scanner: a glowing outline with what's packed inside
    this.body.traverse((o) => { if (!o.isMesh || o === this.inside) return; o.userData.mat ??= o.material; o.material = on ? RAY : o.userData.mat; o.castShadow = !on && o.userData.mat === toy; if (o === this.front) o.visible = !on; });
    if (!this.inside) { const { w, h, d } = this.look; this.inside = print(w * 0.92, h * 0.86, packed, { clear: true, lit: false, dpi: 130 }); this.inside.redraw(this.look.i); this.inside.position.set(0, h / 2, d / 2 + 0.09); this.inside.renderOrder = 4; this.body.add(this.inside); } this.inside.visible = on;
  }
  step(dt) { const q = this.squash.step(dt); this.body.scale.set(1 + (1 - q) * 0.55, q, 1 + (1 - q) * 0.55); this.body.rotation.z = this.lean.step(dt); if (this.tagged) this.tagged.rotation.z = this.tagged.swing.step(dt); }
  dispose() { this.removeFromParent(); this.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== toy) { o.material.map?.dispose(); o.material.dispose(); } } }); }
}
