// One treasure for each file. They all stand on y = 0 and are about 1 tall, then get scaled by how big the file is.
import * as THREE from "three";
import { Build, M, PI, TAU, ball, box, cutGem, cyl, lathe, paintCanvas, poly, slab, star, torus, tube } from "./kit.js";
import { floorHeap } from "./chest.js";

const GOLD = "#ffc02e", PALE = "#ffe08a", DEEP = "#f09a12";
const heart = (k) => { const s = new THREE.Shape(); s.moveTo(0, -0.42 * k); s.bezierCurveTo(-0.2 * k, -0.2 * k, -0.5 * k, -0.02 * k, -0.46 * k, 0.2 * k); s.bezierCurveTo(-0.42 * k, 0.44 * k, -0.1 * k, 0.46 * k, 0, 0.22 * k); s.bezierCurveTo(0.1 * k, 0.46 * k, 0.42 * k, 0.44 * k, 0.46 * k, 0.2 * k); s.bezierCurveTo(0.5 * k, -0.02 * k, 0.2 * k, -0.2 * k, 0, -0.42 * k); return s; };
const sheet = (tex, w, h, curl = 0) => { const g = new THREE.PlaneGeometry(w, h, 24, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, curl * (p.getX(i) / (w / 2)) ** 4); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m; };
let scene1, scene2, mapTex;
const picture = (n) => n ? (scene2 ??= paintCanvas(256, 200, (g, w, h) => { g.fillStyle = "#5fd0f5"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; for (const [x, y, r] of [[60, 50, 18], [80, 46, 24], [104, 52, 18]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.fillStyle = "#1d9fd8"; g.fillRect(0, 105, w, 40); g.fillStyle = "#ffe08f"; g.beginPath(); g.ellipse(120, 210, 190, 78, 0, 0, TAU); g.fill(); g.fillStyle = "#ff4d6d"; g.beginPath(); g.moveTo(150, 88); g.arc(190, 98, 44, PI, 0); g.fill(); g.fillStyle = "#7a3b20"; g.fillRect(187, 96, 6, 70); }))
  : (scene1 ??= paintCanvas(256, 200, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#ff5f7e"); s.addColorStop(0.6, "#ffc15e"); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = "#fff6cf"; g.beginPath(); g.arc(170, 96, 30, 0, TAU); g.fill(); g.fillStyle = "#8b3f9e"; g.beginPath(); g.moveTo(0, 150); g.lineTo(62, 62); g.lineTo(120, 140); g.lineTo(160, 100); g.lineTo(256, 160); g.lineTo(256, 200); g.lineTo(0, 200); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(62, 62); g.lineTo(80, 88); g.lineTo(66, 82); g.lineTo(56, 92); g.lineTo(46, 84); g.fill(); g.fillStyle = "#1f8f6b"; g.beginPath(); g.ellipse(120, 214, 200, 52, 0, 0, TAU); g.fill(); }));
const chart = () => (mapTex ??= paintCanvas(360, 240, (g, w, h) => { g.fillStyle = "#f7dca0"; g.fillRect(0, 0, w, h); g.fillStyle = "#e4b968"; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.18; g.beginPath(); g.arc((i * 97) % w, (i * 61) % h, 8 + (i % 5) * 7, 0, TAU); g.fill(); } g.globalAlpha = 1; g.fillStyle = "#5cc48b"; g.strokeStyle = "#8a4b1f"; g.lineWidth = 5; g.beginPath(); g.moveTo(40, 150); g.bezierCurveTo(30, 60, 120, 30, 170, 60); g.bezierCurveTo(250, 20, 340, 70, 322, 140); g.bezierCurveTo(320, 210, 220, 190, 180, 200); g.bezierCurveTo(120, 220, 50, 210, 40, 150); g.fill(); g.stroke(); g.setLineDash([14, 11]); g.strokeStyle = "#7a2f18"; g.lineWidth = 7; g.beginPath(); g.moveTo(80, 160); g.bezierCurveTo(120, 90, 180, 170, 252, 108); g.stroke(); g.setLineDash([]); g.strokeStyle = "#e01f3d"; g.lineWidth = 14; g.lineCap = "round"; g.beginPath(); g.moveTo(248, 84); g.lineTo(284, 120); g.moveTo(284, 84); g.lineTo(248, 120); g.stroke(); }));

const MAKE = {
  cartridge(b) {
    const s = poly([[-0.42, 0.08], [0.42, 0.08], [0.42, 0.22], [0.52, 0.22], [0.52, 1.12], [0.4, 1.22], [-0.4, 1.22], [-0.52, 1.12], [-0.52, 0.22], [-0.42, 0.22]]); b.add("metal", slab(s, 0.24, 0.05, 3), GOLD);
    b.add("paint", box(0.76, 0.56, 0.06, 0.05, 2), "#d3162f", [0, 0.7, 0.16]).add("metal", torus(0.215, 0.03, 8, 30), PALE, [0, 0.7, 0.2]).add("gem", cutGem(0.18, 0.2, 8), "#1fd0ff", [0, 0.7, 0.2], [PI / 2, 0, 0]);
    for (const x of [-0.29, 0.29]) b.add("metal", slab(star(4, 0.07, 0.03), 0.03, 0.01), PALE, [x, 0.7, 0.2]);
    for (let i = 0; i < 3; i++) b.add("metal", box(0.74, 0.035, 0.05, 0.015), DEEP, [0, 1.04 + i * 0.06, 0.16]); for (let i = 0; i < 6; i++) b.add("metal", box(0.085, 0.13, 0.2, 0.02), PALE, [(i - 2.5) * 0.13, 0.07, 0]);
  },
  crystal(b) {
    b.add("stone", lathe([[0, 0], [0.5, 0], [0.56, 0.08], [0.44, 0.2], [0, 0.24]], 9), "#8b5a73").add("metal", torus(0.5, 0.06, 8, 30), GOLD, [0, 0.08, 0], [PI / 2, 0, 0]);
    for (const [x, z, h, r, rx, rz, c] of [[0, 0, 1.25, 0.2, 0, 0.04, "#12d67c"], [0.24, 0.08, 0.86, 0.15, 0.1, -0.36, "#2ff0a0"], [-0.25, 0.06, 0.95, 0.16, 0.05, 0.38, "#0fc48a"], [0.08, 0.26, 0.6, 0.13, 0.5, -0.1, "#5cf5b4"], [-0.12, -0.22, 0.75, 0.13, -0.4, 0.12, "#0fb87a"], [0.36, -0.1, 0.5, 0.1, -0.1, -0.7, "#5cf5b4"], [-0.4, 0.14, 0.46, 0.1, 0.25, 0.75, "#2ff0a0"]]) b.add("gem", lathe([[0.001, 0], [r * 0.82, 0], [r, h * 0.7], [0.001, h]].map((p) => p), 6), c, [x, 0.12, z], [rx, 0.3, rz]);
  },
  frame(b, g, n) {
    b.add("metal", box(1.3, 1.06, 0.1, 0.06, 2), DEEP, [0, 0.62, 0]);
    for (const s of [-1, 1]) { b.add("metal", cyl(0.085, 0.085, 1.2, 12), GOLD, [0, 0.62 + s * 0.5, 0.04], [0, 0, PI / 2]).add("metal", cyl(0.085, 0.085, 1.0, 12), GOLD, [s * 0.62, 0.62, 0.04]); for (const y of [-1, 1]) b.add("metal", ball(0.15, 14, 10), PALE, [s * 0.62, 0.62 + y * 0.5, 0.04]).add("gem", cutGem(0.09, 0.12, 6), n ? "#1fd0ff" : "#ff2348", [s * 0.62, 0.62 + y * 0.5, 0.18], [PI / 2, 0, 0]); }
    b.add("metal", slab(star(8, 0.2, 0.14), 0.08, 0.03), GOLD, [0, 1.2, 0.05]).add("metal", box(0.1, 0.9, 0.06, 0.02), DEEP, [0, 0.42, -0.22], [0.42, 0, 0]);
    const p = sheet(picture(n), 1.1, 0.86); p.position.set(0, 0.62, 0.065); g.add(p);
  },
  locket(b) {
    b.add("metal", slab(heart(1.05), 0.16, 0.09, 4), GOLD, [0, 0.52, 0]).add("jelly", slab(heart(0.66), 0.1, 0.1, 4), "#ff1f4b", [0, 0.53, 0.14]);
    for (let i = 0; i < 18; i++) { const p = heart(0.92).getSpacedPoints(18)[i]; b.add("paint", ball(0.045, 8, 6), "#fff6e6", [p.x, p.y + 0.52, 0.17]); }
    b.add("metal", torus(0.09, 0.035, 8, 16), PALE, [0, 0.93, 0]); for (let i = 0; i < 24; i++) { const a = PI * 0.5 + (i / 24) * TAU, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.32; b.add("metal", torus(0.06, 0.022, 6, 10), PALE, [x, 0.06 + Math.max(0, 0.95 - Math.abs(i - (i > 12 ? 24 : 0)) * 0.24), z + 0.0], [i % 2 ? PI / 2 : 0.3, a, 0]); }
  },
  scroll(b) {
    const roll = (p, r, c) => { b.add("cloth", cyl(0.17, 0.17, 1.0, 20), "#ffe9bd", p, r).add("cloth", torus(0.172, 0.05, 8, 24), c, p, [r[0] + PI / 2, r[1], r[2]].map((v, i) => v)); };
    for (const [y, z, rz, c, q] of [[0.17, 0.12, PI / 2, "#e01f3d", 0], [0.17, -0.22, PI / 2, "#1e62d8", 0.12], [0.46, -0.04, PI / 2, "#12a865", -0.1]]) { const m = new THREE.Matrix4().makeRotationY(q).setPosition(0, y, z), side = new THREE.Matrix4().makeRotationZ(PI / 2); b.add("cloth", cyl(0.17, 0.17, 1.0, 20), "#ffe9bd", m.clone().multiply(side)).add("cloth", cyl(0.182, 0.182, 0.2, 20), c, m.clone().multiply(side)); for (const s of [-1, 1]) b.add("metal", ball(0.09, 12, 8), GOLD, m.clone().multiply(new THREE.Matrix4().makeTranslation(s * 0.55, 0, 0))).add("metal", cyl(0.125, 0.125, 0.06, 16), PALE, m.clone().multiply(new THREE.Matrix4().makeTranslation(s * 0.49, 0, 0)).multiply(side)); b.add("metal", ball(0.075, 10, 8), PALE, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.06, 0.17))); }
  },
  gem(b) {
    b.add("metal", lathe([[0, 0], [0.36, 0], [0.38, 0.06], [0.2, 0.12], [0.12, 0.26], [0.2, 0.36], [0, 0.36]].reverse().reverse(), 24), GOLD); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; b.add("metal", tube([[Math.cos(a) * 0.12, 0.26, Math.sin(a) * 0.12], [Math.cos(a) * 0.4, 0.48, Math.sin(a) * 0.4], [Math.cos(a) * 0.47, 0.82, Math.sin(a) * 0.47]], 0.04, 12, 8), PALE).add("metal", ball(0.06, 10, 8), GOLD, [Math.cos(a) * 0.47, 0.84, Math.sin(a) * 0.47]); }
    b.add("gem", cutGem(0.56, 0.78, 8), "#2f6bff", [0, 0.8, 0]);
  },
  tome(b) {
    const c = "#7b2fd0"; b.add("cloth", box(0.84, 1.08, 0.26, 0.02), "#fff0cf", [0.03, 0.6, 0]); for (const s of [-1, 1]) b.add("paint", box(0.98, 1.2, 0.07, 0.03, 2), c, [0, 0.6, s * 0.17]); b.add("paint", cyl(0.2, 0.2, 1.2, 18), "#6a24ba", [-0.47, 0.6, 0], [0, 0, 0], [0.55, 1, 1]);
    for (const y of [0.25, 0.6, 0.95]) b.add("metal", cyl(0.215, 0.215, 0.07, 18), GOLD, [-0.47, y, 0], [0, 0, 0], [0.55, 1, 1]);
    for (const x of [-0.36, 0.42]) for (const y of [0.08, 1.12]) b.add("metal", box(0.2, 0.2, 0.44, 0.04, 2), GOLD, [x, y, 0]);
    b.add("metal", slab(star(8, 0.27, 0.19), 0.05, 0.03), GOLD, [0.03, 0.6, 0.22]).add("gem", cutGem(0.17, 0.2, 8), "#12d67c", [0.03, 0.6, 0.28], [PI / 2, 0, 0]).add("metal", box(0.2, 0.2, 0.48, 0.05, 2), PALE, [0.46, 0.6, 0]);
  },
  map(b, g) {
    const m = sheet(chart(), 1.36, 0.9, 0.16); m.position.set(0, 0.56, 0); g.add(m); for (const s of [-1, 1]) { b.add("cloth", cyl(0.075, 0.075, 0.94, 14), "#f2cf87", [s * 0.68, 0.56, 0.14]); for (const y of [-1, 1]) b.add("metal", ball(0.085, 12, 8), GOLD, [s * 0.68, 0.56 + y * 0.5, 0.14]); }
    b.add("metal", box(0.08, 0.8, 0.05, 0.02), DEEP, [0, 0.38, -0.18], [0.4, 0, 0]);
  },
  trophy(b) {
    b.add("metal", lathe([[0.001, 0], [0.36, 0], [0.38, 0.08], [0.2, 0.16], [0.09, 0.3], [0.13, 0.4], [0.32, 0.55], [0.43, 0.85], [0.45, 1.14], [0.39, 1.14], [0.36, 0.86], [0.001, 0.62]], 32), GOLD); for (const s of [-1, 1]) b.add("metal", torus(0.22, 0.05, 10, 20, PI * 1.25), PALE, [s * 0.47, 0.84, 0], [0, s > 0 ? 0 : PI, -PI * 0.62]);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + PI / 2; b.add("gem", cutGem(0.09, 0.12, 6), ["#ff2348", "#12d67c", "#2f6bff"][i % 3], [Math.cos(a) * 0.43, 0.86, Math.sin(a) * 0.43], [PI / 2, 0, PI / 2 - a]); } b.add("metal", torus(0.45, 0.035, 8, 32), PALE, [0, 1.14, 0], [PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) b.add("gem", cutGem(0.13, 0.18, 6), ["#ff2348", "#12d67c", "#ffb21f", "#b43cff"][i % 4], [Math.cos(i * 2.4) * 0.2, 1.13 + (i % 3) * 0.05, Math.sin(i * 2.4) * 0.2], [i, i * 2, i]);
  },
  lyre(b) {
    b.add("metal", lathe([[0.001, 0], [0.32, 0], [0.33, 0.07], [0.14, 0.14], [0.1, 0.24], [0.001, 0.24]], 24), GOLD); for (const s of [-1, 1]) b.add("metal", tube([[0, 0.24, 0], [s * 0.36, 0.34, 0], [s * 0.46, 0.64, 0], [s * 0.28, 0.94, 0], [s * 0.42, 1.2, 0], [s * 0.6, 1.14, 0]], 0.065, 30, 10), GOLD).add("metal", ball(0.095, 12, 8), PALE, [s * 0.6, 1.13, 0]).add("gem", cutGem(0.1, 0.13, 6), "#ff2348", [s * 0.46, 0.62, 0.08], [PI / 2, 0, 0]);
    b.add("metal", cyl(0.045, 0.045, 0.72, 10), PALE, [0, 1.0, 0], [0, 0, PI / 2]); for (let i = 0; i < 5; i++) b.add("metal", cyl(0.012, 0.012, 0.72, 6), "#fff3cf", [(i - 2) * 0.09, 0.64, 0]); b.add("metal", slab(star(8, 0.17, 0.12), 0.06, 0.02), PALE, [0, 0.32, 0.06]);
  },
  potion(b) {
    b.add("jelly", lathe([[0.001, 0.02], [0.3, 0.02], [0.44, 0.2], [0.46, 0.42], [0.34, 0.62], [0.16, 0.74], [0.13, 0.98], [0.001, 0.98]], 30), "#ff3fa0").add("wood", cyl(0.14, 0.11, 0.2, 16), "#b9763a", [0, 1.06, 0]).add("metal", torus(0.16, 0.045, 8, 22), GOLD, [0, 0.93, 0], [PI / 2, 0, 0]).add("metal", torus(0.455, 0.035, 8, 34), GOLD, [0, 0.36, 0], [PI / 2, 0, 0]).add("metal", torus(0.31, 0.05, 8, 26), GOLD, [0, 0.05, 0], [PI / 2, 0, 0]);
    b.add("metal", slab(star(4, 0.17, 0.07), 0.05, 0.02), PALE, [0, 0.36, 0.48]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.add("metal", tube([[Math.cos(a) * 0.46, 0.36, Math.sin(a) * 0.46], [Math.cos(a) * 0.36, 0.61, Math.sin(a) * 0.36], [Math.cos(a) * 0.16, 0.9, Math.sin(a) * 0.16]], 0.02, 10, 6), GOLD); }
  },
  crown(b) {
    b.add("metal", new THREE.CylinderGeometry(0.5, 0.45, 0.3, 40, 1, true), GOLD, [0, 0.2, 0]).add("metal", torus(0.45, 0.055, 8, 36), PALE, [0, 0.06, 0], [PI / 2, 0, 0]).add("metal", torus(0.5, 0.045, 8, 36), PALE, [0, 0.35, 0], [PI / 2, 0, 0]).add("cloth", ball(0.42, 20, 12), "#a01038", [0, 0.36, 0], [0, 0, 0], [1, 0.85, 1]);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + PI / 2, c = Math.cos(a), s = Math.sin(a), tri = poly([[-0.19, 0], [0.19, 0], [0, 0.5]]); b.add("metal", slab(tri, 0.05, 0.02), GOLD, [c * 0.5, 0.32, s * 0.5], [0, PI / 2 - a, 0]).add("metal", ball(0.08, 12, 8), PALE, [c * 0.5, 0.88, s * 0.5]).add("gem", cutGem(0.09, 0.12, 6), ["#1fd0ff", "#ff2348", "#12d67c"][i % 3], [c * 0.52, 0.2, s * 0.52], [PI / 2, 0, PI / 2 - a]); }
  },
};
const KIND = { "Game installers": "cartridge", "Minecraft worlds": "crystal", "Photos 2025": "frame", "Family photos": "locket", "Old school projects": "scroll", "3D models": "gem", "Old laptop backup": "tome", "Summer trip": "map", "Old homework": "scroll", "Game clips": "trophy", Music: "lyre", Wallpapers: "potion", "School photos": "frame", "Mod packs": "crown" };
const TYPES = [[/photo|pic|img|jpe?g|png|heic/i, "frame"], [/music|song|mp3|wav/i, "lyre"], [/video|clip|movie|mp4|mov/i, "trophy"], [/game|install|dmg|exe/i, "cartridge"], [/map|trip|travel/i, "map"], [/doc|pdf|school|home|note|txt/i, "scroll"], [/back|zip/i, "tome"], [/world|3d|blend/i, "crystal"]], ANY = ["crown", "potion", "gem", "trophy", "map", "tome", "crystal"];
export function kindOf(name) { const base = name.replace(/ \d+$/, ""); if (KIND[name] ?? KIND[base]) return KIND[name] ?? KIND[base]; const hit = TYPES.find(([re]) => re.test(name)); if (hit) return hit[1]; let n = 0; for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0; return ANY[n % ANY.length]; }
export const sizeOf = (gb) => 0.5 + 0.9 * Math.sqrt(Math.min(gb, 60) / 38);
export function treasure(kind, mats, variant = 0) { const g = new THREE.Group(), b = new Build(3); MAKE[kind](b, g, variant); g.add(b.group(mats)); return g; }
const clayMat = new THREE.MeshStandardMaterial({ color: "#d98f6c", roughness: 0.95 });
export function clay(kind) { const g = treasure(kind, M); g.traverse((o) => { if (o.isMesh) o.material = clayMat; }); return g; } // the plain original, still on this computer
