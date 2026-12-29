// Every chest in the room: the shape, what it's made of, and the treasure heaped inside.
import * as THREE from "three";
import { Build, Spring, PI, TAU, ball, box, clamp, coinGeometry, cutGem, cyl, gear, lathe, lerp, material, materials, paintCanvas, place, rng, slab, softDot, star, torus, tube, M } from "./kit.js";

export const COIN = coinGeometry(0.2, 0.075, 16), LAID = coinGeometry(0.2, 0.075, 13, true), GEMS = [cutGem(0.17, 0.24, 6), cutGem(0.15, 0.22, 8)], PEARL = ball(0.11, 12, 8);
export const JEWELS = ["#ff2348", "#12d67c", "#2f6bff", "#b43cff", "#ff8a1f", "#18cfe0"];
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();

// Covers any curved surface in coins. at(u, v) gives a point, with u and v from -1 to 1.
export function heap(at, { coins = 80, gems = 6, seed = 1, nu = 22, nv = 16, size = 1, mats = M, keep = () => true, shadow = true }) {
  const out = new THREE.Group(), r = rng(seed), pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1, v = (j / nv) * 2 - 1; at(u, v, X); pos.push(X.x, X.y - 0.03, X.z); if (i < nu && j < nv) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute("color", new THREE.Float32BufferAttribute(pos.map((_, i) => [0.55, 0.2, 0.02][i % 3]), 3)); g.setAttribute("aK", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(4), 1));
  const base = new THREE.Mesh(g, mats.solid); base.receiveShadow = true; base.castShadow = shadow; out.add(base);
  const lay = (geo, mat, n, lift, wild, paint) => {
    const m = new THREE.InstancedMesh(geo, mat, n); let k = 0;
    for (let tries = 0; k < n && tries < n * 4; tries++) {
      const u = r() * 2 - 1, v = r() * 2 - 1; if (!keep(u, v)) continue;
      at(u, v, X); at(u + 0.03, v, Y).sub(X); at(u, v + 0.03, Z).sub(X); const nrm = Z.cross(Y).normalize(); if (nrm.y < -0.2) nrm.negate();
      nrm.x += (r() - 0.5) * wild; nrm.y += (r() - 0.5) * wild * 0.4; nrm.z += (r() - 0.5) * wild; nrm.normalize();
      Q.setFromUnitVectors(UP, nrm).multiply(new THREE.Quaternion().setFromAxisAngle(UP, r() * TAU)); const s = size * (0.85 + r() * 0.35);
      m.setMatrixAt(k, T.compose(X.addScaledVector(nrm, lift * size), Q, S.setScalar(s))); if (paint) m.setColorAt(k, paint(r)); k++;
    }
    m.count = k; m.castShadow = false; m.receiveShadow = true; out.add(m); return m;
  };
  const tone = new THREE.Color(); lay(LAID, mats.coin, coins, 0.02, 0.75, (r) => tone.set("#ffffff").offsetHSL(0, 0, -r() * 0.12));
  if (gems) { lay(GEMS[0], mats.jewel, Math.ceil(gems * 0.7), 0.09, 1.2, (r) => tone.set(JEWELS[(r() * 6) | 0])); lay(GEMS[1], mats.jewel, Math.ceil(gems * 0.5), 0.09, 1.2, (r) => tone.set(JEWELS[(r() * 6) | 0])); }
  return out;
}
const wob = (x, z, s) => Math.sin(x * 5.1 + s) * Math.cos(z * 4.3 + s * 2) * 0.5 + Math.sin(x * 9.7 + z * 8.1 + s * 3) * 0.25;
export const mound = (w, d, h, seed = 1, flat = 2.4) => (u, v, out) => out.set(u * w / 2, h * Math.max(0, 1 - Math.abs(u) ** flat) * Math.max(0, 1 - Math.abs(v) ** flat) + wob(u * w * 0.4, v * d * 0.4, seed) * 0.09, v * d / 2);
export function floorHeap(w, d, h, coins, gems, seed) { // a loose heap on the ground
  const at = (u, v, out) => { const r = Math.min(1, Math.hypot(u, v)), a = Math.atan2(v, u); if (r >= 1) return out.set(u * w / 2, -0.25, v * d / 2); return out.set(u * w / 2, h * (1 - r) ** 1.25 * (1 + 0.2 * Math.sin(a * 3 + seed)) + 0.02 + Math.max(0, wob(u * w * 0.5, v * d * 0.5, seed)) * 0.08 * (1 - r), v * d / 2); };
  return heap(at, { coins, gems, seed, keep: (u, v) => Math.hypot(u, v) < 1 });
}

/* ---- looks */

export const LOOK = {
  royal: { wood: ["#c4142e", "#b01027", "#d11d38"], kind: "wood", metal: "#ffc02e", lining: "#6b1fb0", gem: "#1fd0ff" },
  sapphire: { wood: ["#1e62d8", "#1a55c2", "#2a72ea"], kind: "wood", metal: "#ffcf5a", lining: "#c71f45", gem: "#ff2f55" },
  pirate: { wood: ["#8f4a22", "#7f3f1c", "#a05629"], kind: "wood", metal: "#e9a52b", lining: "#b3202f", gem: "#ff2f45" },
  candy: { wood: ["#ff6fa8", "#fff0f3"], kind: "paint", metal: "#ffd1e0", lining: "#6fe0d0", gem: "#52e3ff" },
  clockwork: { wood: ["#1f8f8c", "#1a7f7d", "#27a09b"], kind: "paint", metal: "#e58a45", lining: "#7a2f18", gem: "#ffb21f" },
  jungle: { wood: ["#5fa02f", "#528f28", "#6fb338"], kind: "wood", metal: "#d8a441", lining: "#f08a1c", gem: "#19e08c" },
};
const FRIENDS = { sam: "pirate", maya: "candy", leo: "clockwork", dad: "jungle" }, REST = ["jungle", "candy", "pirate", "clockwork"];
export const lookOf = (id, i = 0) => FRIENDS[id] ?? REST[i % 4];

const skull = (b, p, s) => { const at = (x, y, z) => [p[0] + x * s, p[1] + y * s, p[2] + z * s], bone = "#fff3dc", ink = "#331019";
  b.add("paint", ball(0.3 * s, 18, 14), bone, at(0, 0.1, 0), [0, 0, 0], [1.08, 1, 0.62]).add("paint", box(0.34 * s, 0.2 * s, 0.24 * s, 0.07 * s, 2), bone, at(0, -0.2, 0.02));
  b.add("paint", ball(0.085 * s, 12, 10), ink, at(-0.13, 0.06, 0.15), [0, 0, 0], [1, 1.15, 0.6]).add("paint", ball(0.03 * s, 6, 6), ink, at(0, -0.06, 0.18));
  b.add("paint", ball(0.12 * s, 12, 10), "#c21a34", at(0.13, 0.07, 0.14), [0, 0, 0], [1, 1, 0.45]).add("paint", torus(0.285 * s, 0.022 * s, 6, 28), "#c21a34", at(0, 0.12, 0.0), [0.18, 0.25, 0.5], [1.09, 1.02, 1]);
  for (const x of [-0.09, 0, 0.09]) b.add("paint", box(0.018 * s, 0.11 * s, 0.03 * s, 0.005), ink, at(x, -0.22, 0.14)); };
const leaf = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.2, 0.1, 0.22, 0.4, 0, 0.7); s.bezierCurveTo(-0.22, 0.4, -0.2, 0.1, 0, 0); const g = slab(s, 0.012, 0.012, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) ** 2 * 2.2 - (p.getY(i) - 0.3) ** 2 * 0.45); g.computeVertexNormals(); return g; })();

const DRESS = {
  royal(b, l, { w, h, d, lh, k }) {
    b.add("metal", slab(star(8, 0.62, 0.48), 0.1, 0.05), "#ffc02e", [0, h * 0.74, d / 2 * k + 0.1]).add("metal", torus(0.36, 0.05), "#ffe08a", [0, h * 0.74, d / 2 * k + 0.2]);
    b.add("paint", cyl(0.12, 0.12, 0.06), "#2a0a12", [0, h * 0.78, d / 2 * k + 0.2], [PI / 2, 0, 0]).add("paint", box(0.1, 0.26, 0.06, 0.02), "#2a0a12", [0, h * 0.66, d / 2 * k + 0.2]);
    for (const s of [-1, 1]) { b.add("gem", cutGem(0.26, 0.3, 8), "#1fd0ff", [s * w * 0.33, h * 0.46, d / 2 + 0.17], [PI / 2, 0, 0]).add("metal", torus(0.27, 0.055), "#ffd766", [s * w * 0.33, h * 0.46, d / 2 + 0.12]); }
    for (const s of [-1, 1]) b.add("metal", torus(0.3, 0.07, 10, 24), "#ffc02e", [s * (w / 2 * k + 0.16), h * 0.5, 0], [0, PI / 2, 0]).add("metal", ball(0.12), "#ffd766", [s * (w / 2 * k + 0.1), h * 0.62, 0]);
  },
  sapphire(b, l, { w, h, d, k }) {
    b.add("metal", slab(poly4(0.34, 0.42), 0.09, 0.05), "#ffcf5a", [0, h * 0.78, d / 2 * k + 0.09]).add("gem", cutGem(0.2, 0.24, 8), "#ff2f55", [0, h * 0.78, d / 2 * k + 0.19], [PI / 2, 0, 0]);
    for (const s of [-1, 1]) b.add("metal", torus(0.2, 0.05, 8, 20), "#ffcf5a", [s * (w / 2 * k + 0.12), h * 0.5, 0], [0, PI / 2, 0]);
  },
  pirate(b, l, { w, h, d, k, lh }) {
    skull(b, [0, h * 0.7, d / 2 * k + 0.14], 0.92);
    for (const r of [0.8, -0.8]) b.add("paint", cyl(0.045, 0.045, 0.95, 8), "#fff3dc", [0, h * 0.62, d / 2 * k + 0.06], [0, 0, r]);
    const rope = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU * 3; rope.push([-(w / 2) * k * 0.9 - 0.1 + Math.cos(a) * 0.2, h * 0.42 + Math.sin(a) * 0.24, d / 2 + 0.08 + i * 0.002]); }
    b.add("cloth", tube(rope, 0.04, 120, 6), "#e9c98a");
  },
  candy(b, l, { w, h, d, k, lh }) {
    for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * w * k * 0.96, drop = 0.16 + ((i * 7) % 5) * 0.075; b.add("paint", cyl(0.125, 0.125, drop, 14), "#ffffff", [x, h - drop / 2 + 0.02, d / 2 * k + 0.03]).add("paint", ball(0.125, 14, 10), "#ffffff", [x, h - drop + 0.02, d / 2 * k + 0.03]); }
    ["#ff3d5e", "#ffb21f", "#2fd67a", "#3da5ff", "#b45cff"].forEach((c, i) => { const x = (i - 2) * w * 0.21; b.add("jelly", lathe([[0, 0.22], [0.06, 0.21], [0.11, 0.14], [0.14, 0]].reverse(), 16), c, [x, h * 0.2, d / 2 + 0.05], [PI / 2, 0, 0]); });
    for (let i = 0; i < 6; i++) b.add("paint", new THREE.CylinderGeometry(0.27, 0.27, 0.09, 6, 1, false, (i / 6) * TAU, TAU / 6), i % 2 ? "#ffffff" : "#ff2d55", [0, h * 0.66, d / 2 * k + 0.12], [PI / 2, 0, 0]);
    b.add("paint", torus(0.27, 0.045, 8, 28), "#ffffff", [0, h * 0.66, d / 2 * k + 0.13]);
    const X0 = w / 2 * k + 0.1; b.add("paint", cyl(0.035, 0.035, 1.5, 8), "#ffffff", [X0, h * 0.75, d * 0.3], [0, 0, -0.16]);
    for (let i = 0; i < 4; i++) b.add("paint", torus(0.32 - i * 0.085, 0.055, 8, 26), i % 2 ? "#ffffff" : "#35c9ff", [X0 + 0.13, h * 0.75 + 0.9, d * 0.3], [0, 0, 0]);
    b.add("paint", cyl(0.33, 0.33, 0.06, 26), "#35c9ff", [X0 + 0.13, h * 0.75 + 0.9, d * 0.3], [PI / 2, 0, 0]);
  },
  clockwork(b, l, { w, h, d, k, lh }) {
    b.add("metal", cyl(0.3, 0.3, 0.1, 28), "#f0a050", [0, h * 0.7, d / 2 * k + 0.07], [PI / 2, 0, 0]).add("paint", cyl(0.24, 0.24, 0.12, 28), "#fff3dc", [0, h * 0.7, d / 2 * k + 0.075], [PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.add("paint", box(0.02, 0.05, 0.02, 0.005), "#3a1620", [Math.sin(a) * 0.19, h * 0.7 + Math.cos(a) * 0.19, d / 2 * k + 0.14], [0, 0, -a]); }
    const px = -w / 2 * k - 0.12; b.add("metal", tube([[px + 0.1, 0.3, 0.1], [px - 0.06, 0.34, 0.1], [px - 0.08, 0.6, 0.1], [px - 0.08, h + 0.5, 0.1]], 0.08, 24, 10), "#e58a45").add("metal", lathe([[0.08, 0], [0.16, 0.05], [0.2, 0.22], [0.13, 0.22], [0.1, 0.05]], 18), "#f0a050", [px - 0.08, h + 0.45, 0.1]);
  },
  jungle(b, l, { w, h, d, k, lh }) {
    const r = rng(5), greens = ["#2fae3a", "#58c93a", "#1b8f45", "#8bdc3c"];
    for (let i = 0; i < 13; i++) l.add("cloth", leaf, greens[i % 4], [(i / 12 - 0.5) * w * 1.02, lh * (0.98 + r() * 0.12), d * (0.5 + r() * 0.36)], [PI / 2 + 0.25 + r() * 0.5, 0, (r() - 0.5) * 1.1], 0.75 + r() * 0.4);
    for (const s of [-1, 1]) { const x = s * w / 2 * k; b.add("cloth", tube([[x - s * 0.1, h + 0.05, d / 2 * k], [x - s * 0.02, h * 0.7, d / 2 * k + 0.12], [x - s * 0.2, h * 0.4, d / 2 + 0.14], [x - s * 0.05, 0.12, d / 2 + 0.14]], 0.04, 24, 6), "#1b8f45"); for (let i = 0; i < 5; i++) b.add("cloth", leaf, greens[(i + 1) % 4], [x - s * 0.08, h * (0.95 - i * 0.2), d / 2 * k + 0.1], [0.3, 0, s * (i % 2 ? 1.2 : -1.6)], 0.42); }
    for (const [x, y, c] of [[-0.52, 0.86, "#ff4f86"], [0.55, 0.22, "#ffcf2e"]]) { for (let i = 0; i < 5; i++) b.add("paint", ball(0.085, 10, 8), c, [x * w + Math.cos(i / 5 * TAU) * 0.1, y * h + Math.sin(i / 5 * TAU) * 0.1, d / 2 * k + 0.14], [0, 0, i / 5 * TAU], [1.2, 0.85, 0.5]); b.add("paint", ball(0.06, 8, 8), "#fff3dc", [x * w, y * h, d / 2 * k + 0.19]); }
    b.add("metal", slab(star(6, 0.36, 0.25), 0.08, 0.04), "#d8a441", [0, h * 0.68, d / 2 * k + 0.09]).add("gem", cutGem(0.21, 0.26, 6), "#19e08c", [0, h * 0.68, d / 2 * k + 0.17], [PI / 2, 0, 0]);
  },
};
function poly4(w, h) { const s = new THREE.Shape(); s.moveTo(-w, h); s.lineTo(w, h); s.lineTo(w, -h * 0.3); s.quadraticCurveTo(w * 0.8, -h, 0, -h * 1.15); s.quadraticCurveTo(-w * 0.8, -h, -w, -h * 0.3); s.closePath(); return s; }

/* ---- the chest */

export class Chest {
  constructor({ look = "pirate", w = 1.9, h = 1.15, d = 1.35, lidH = 0.62, open = 1.8, coins = 75, gems = 8, over = false, seed = 1 }) {
    Object.assign(this, { w, h, d, lidH, open, over });
    const st = (this.look = LOOK[look]), mats = (this.mats = materials()), k = (this.k = 1.12), t = Math.max(0.1, h * 0.085), big = Math.sqrt(h / 1.15);
    this.shiny = Object.values(mats);
    const b = new Build(seed), rows = h > 2 ? 5 : 4, ph = (h - 0.06) / rows, pick = (i) => st.wood[i % st.wood.length], vary = look === "candy" ? 0 : 0.05;
    for (let i = 0; i < rows; i++) for (const s of [-1, 1]) {
      const y = 0.03 + ph * (i + 0.5); b.add(st.kind, box(w - 0.08, ph * 0.96, t, 0.045 * big), pick(i), [0, y, s * (d / 2 - t / 2)], [0, 0, 0], 1, vary);
      b.add(st.kind, box(t, ph * 0.96, d - 0.08, 0.045 * big), pick(i + 1), [s * (w / 2 - t / 2), y, 0], [0, 0, 0], 1, vary);
    }
    b.add("paint", box(w - 0.1, 0.08, d - 0.1, 0.02), "#5a2018", [0, 0.06, 0]);
    const m = st.metal, e = 0.17 * big;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.add("metal", box(e * 1.25, h, e * 1.25, 0.06 * big, 2), m, [sx * (w / 2 - e * 0.42), h / 2, sz * (d / 2 - e * 0.42)]); b.add("metal", ball(e * 0.8, 14, 10), m, [sx * (w / 2 - e * 0.5), 0.02, sz * (d / 2 - e * 0.5)], [0, 0, 0], [1.1, 0.8, 1.1]); }
    for (const [y, hh] of [[h - e * 0.45, e], [e * 0.55, e * 0.95]]) for (const s of [-1, 1]) { b.add("metal", box(w + 0.03, hh, e * 0.5, 0.04), m, [0, y, s * (d / 2 + 0.01)]).add("metal", box(e * 0.5, hh, d + 0.03, 0.04), m, [s * (w / 2 + 0.01), y, 0]); }
    const straps = h > 2 ? [-0.2, 0.2] : look === "candy" ? [] : [-0.27, 0.27];
    for (const x of straps) { b.add("metal", box(e * 1.1, h * 0.98, t * 0.7, 0.04), m, [x * w, h / 2, d / 2 + 0.02]); for (const y of [0.32, 0.55, 0.78]) b.add("metal", ball(e * 0.27, 10, 8), "#fff0c2", [x * w, h * y, d / 2 + 0.05], [0, 0, 0], [1, 1, 0.7]); }
    for (let i = 0; i < 7; i++) b.add("metal", ball(e * 0.22, 8, 6), "#fff0c2", [(i / 6 - 0.5) * w * 0.86, e * 0.55, d / 2 + e * 0.25]);

    const l = new Build(seed + 9), R = d / 2, n = h > 2 ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * PI, len = (PI * Math.sqrt((R * R + lidH * lidH) / 2) / n) * 1.04, ny = Math.sin(a) / lidH, nz = Math.cos(a) / R, th = Math.atan2(nz, ny);
      l.add(st.kind, box(w - 0.06, t, len, 0.045 * big), pick(i), [0, Math.sin(a) * (lidH - t / 2), R + Math.cos(a) * (R - t / 2)], [th, 0, 0], 1, vary);
      for (const x of [-0.5, 0.5, ...straps]) l.add("metal", box(e * (Math.abs(x) === 0.5 ? 1.2 : 1.1), t * 0.8, len * 1.08, 0.04), m, [x * w - Math.sign(x) * (Math.abs(x) === 0.5 ? e * 0.4 : 0), Math.sin(a) * (lidH + t * 0.12), R + Math.cos(a) * (R + t * 0.12)], [th, 0, 0]);
    }
    const cap = new THREE.Shape(); cap.moveTo(-R * 0.97, 0); cap.absellipse(0, 0, R * 0.95, lidH * 0.95, PI, 0, true); cap.closePath();
    for (const s of [-1, 1]) l.add(st.kind, slab(cap, t * 0.6, 0.02), pick(1), [s * (w / 2 - t * 0.6), 0, R], [0, PI / 2, 0]);
    for (const s of [0, 1]) l.add("metal", box(w + 0.03, e * 0.8, e * 0.55, 0.04), m, [0, 0.03, s * d]); for (const s of [-1, 1]) l.add("metal", box(e * 0.55, e * 0.8, d, 0.04), m, [s * w / 2, 0.03, R]);
    const line = new THREE.CylinderGeometry(1, 1, w - t * 2.4, 24, 1, true, 0, PI); line.rotateZ(PI / 2); l.add("cloth", line, st.lining, [0, 0, R], [0, 0, 0], [1, lidH - t * 1.1, R - t * 1.1]);

    b.shade((v) => (Math.abs(v.x) < w / 2 - t * 0.9 && Math.abs(v.z) < d / 2 - t * 0.9 ? 0.45 + 0.5 * clamp(v.y / h) : 0.72 + 0.28 * clamp(v.y / (h * 0.5))));
    b.each((v) => { const f = 1 + (k - 1) * clamp(v.y / h); v.x *= f; v.z *= f; });
    DRESS[look](b, l, { w, h, d, lh: lidH, k });
    this.group = new THREE.Group(); this.pivot = new THREE.Group(); this.group.add(this.pivot); this.pivot.add(b.group(mats));
    this.lid = new THREE.Group(); const top = l.group(mats); top.scale.set(k, 1, k); this.lid.add(top); this.lid.position.set(0, h, -d / 2 * k); this.pivot.add(this.lid);

    this.inW = (w - t * 2.2) * k; this.inD = (d - t * 2.2) * k;
    this.pile = heap(mound(this.inW, this.inD, over ? lidH * 1.75 : 0.42 * big, seed, over ? 2.1 : 2.6), { coins, gems, seed, mats, size: big ** 0.5, nu: 26, nv: 18 }); this.pivot.add(this.pile);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color: new THREE.Color("#ffb640").multiplyScalar(1.1), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.4 })); this.glow.scale.set(w * 1.7, h * 1.7, 1); this.glow.position.set(0, h * 1.12, 0); this.pivot.add(this.glow);
    if (look === "clockwork") { this.gears = [[0.34, 10, -0.6, 0.42, 1], [0.24, 8, -0.24, 0.24, -1.25], [0.28, 9, 0.62, 0.36, -1.1]].map(([r, teeth, x, y, dir]) => { const g = new Build().add("metal", gear(r, teeth, 0.07), dir > 0 ? "#ffb14f" : "#ffd98a").group(mats); g.position.set(x * w * 0.5 / 0.62 * 0.62, h * y, d / 2 * 1.06 + 0.09 + (dir > 0 ? 0 : 0.06)); g.dir = dir; this.pivot.add(g); return g; }); this.hand = new Build().add("paint", box(0.03, 0.18, 0.02, 0.01), "#d3162f", [0, 0.07, 0]).group(mats); this.hand.position.set(0, h * 0.7, d / 2 * k + 0.16); this.pivot.add(this.hand); }

    this.lift = new Spring(over ? open : 0, 190, 13); this.squash = new Spring(0, 260, 13); this.lean = new Spring(0, 150, 11); this.tilt = new Spring(0, 150, 11); this.hop = 0; this.hopV = 0; this.fill = new Spring(0, 60, 11); this.size = new Spring(1, 120, 10); this.dead = 0; this.flash = 0; this.shut = false; this.ajar = 0; this.lit = 0;
  }
  get top() { return this.h * this.size.x; }
  bump(v = 3) { this.squash.v -= v; }
  jump(v = 3) { this.hopV = Math.max(this.hopV, v); this.squash.v += v * 0.8; }
  step(dt, t) {
    this.lift.to = this.shut ? 0 : this.open + this.ajar; this.lift.step(dt); if (this.lift.x < 0) { this.lift.x = 0; this.lift.v *= -0.35; }
    this.hop += this.hopV * dt; this.hopV -= 26 * dt; if (this.hop <= 0) { if (this.hopV < -2) this.squash.v += this.hopV * 0.55; this.hop = 0; this.hopV = Math.max(0, this.hopV); }
    const s = clamp(this.squash.step(dt), -0.4, 0.5), k = this.size.step(dt), f = clamp(this.fill.step(dt), 0, 1.15);
    this.pivot.scale.set(k * (1 - s * 0.5), k * (1 + s), k * (1 - s * 0.5)); this.pivot.position.y = this.hop; this.pivot.rotation.z = this.lean.step(dt); this.pivot.rotation.x = this.tilt.step(dt);
    this.lid.rotation.x = -this.lift.x;
    if (this.over) { this.pile.position.y = this.h * 0.93; this.pile.scale.y = 1; } else { this.pile.position.y = lerp(this.h * 0.2, this.h * 0.97, f); this.pile.scale.y = lerp(0.35, 2.4, f); this.pile.visible = this.lift.x > 0.03 && f > 0.01; }
    this.flash = Math.max(0, this.flash - dt * 5); for (const m of this.shiny) { m.userData.u.uDead.value = this.dead; m.userData.u.uFlash.value = this.flash ** 1.5 * 0.55; }
    this.glow.material.opacity = ((this.over ? 0.03 : 0.1) + this.lit * 0.5 + this.flash * 0.6) * clamp(this.lift.x) * (1 - this.dead); this.glow.visible = this.glow.material.opacity > 0.01;
    if (this.gears && this.dead < 0.9) { for (const g of this.gears) g.rotation.z += dt * g.dir * (0.7 + this.lit * 4) * (1 - this.dead); this.hand.rotation.z -= dt * 1.2; }
  }
}

/* ---- chains and a padlock, for a friend whose PC is off */

const LINK = (() => { const g = torus(0.085, 0.034, 6, 12); g.scale(1, 1.5, 1); g.deleteAttribute("uv"); return g; })();
export class Chains {
  constructor(c) {
    const { w, h, d, k } = c, z = d / 2 * k + 0.2, x = w / 2 * k + 0.08, top = h + c.lidH;
    const runs = [[[-x, 0.18, z - 0.1], [-x * 0.5, h * 0.42, z + 0.02], [0, h * 0.7, z + 0.06]], [[x, 0.18, z - 0.1], [x * 0.5, h * 0.42, z + 0.02], [0, h * 0.7, z + 0.06]], [[-x - 0.04, h + 0.25, -0.2], [-x, h + 0.12, z - 0.12], [-x * 0.5, h * 0.92, z + 0.06], [0, h * 0.7, z + 0.06]], [[x + 0.04, h + 0.25, -0.2], [x, h + 0.12, z - 0.12], [x * 0.5, h * 0.92, z + 0.06], [0, h * 0.7, z + 0.06]],
      [[w * 0.0, top + 0.08, -0.35], [0, top + 0.09, 0.1], [0, h + c.lidH * 0.72, z * 0.78], [0, h + 0.15, z + 0.02], [0, h * 0.7, z + 0.08]]];
    this.links = []; for (const run of runs) { const curve = new THREE.CatmullRomCurve3(run.map((p) => new THREE.Vector3(...p))), n = Math.round(curve.getLength() / 0.19); for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), dir = curve.getTangentAt(i / n), q = new THREE.Quaternion().setFromUnitVectors(UP, dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, i % 2 ? PI / 2 + 0.3 : 0.3)); this.links.push({ p, q, at: i / n, out: new THREE.Vector3(p.x * 1.6, 0.9, 1.6), v: new THREE.Vector3(), w: new THREE.Vector3(), pos: p.clone(), rot: q.clone() }); } }
    const own = material("metal", { color: "#9aa0b8" }); this.mesh = new THREE.InstancedMesh(LINK, own, this.links.length); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    const b = new Build(); b.add("metal", box(0.52, 0.46, 0.2, 0.09, 3), "#ffc23a", [0, -0.3, 0]).add("metal", torus(0.17, 0.05, 10, 20, PI), "#c9cede", [0, -0.09, 0], [0, 0, 0], [1, 1.25, 1]).add("paint", cyl(0.07, 0.07, 0.04, 16), "#3a0f16", [0, -0.27, 0.1], [PI / 2, 0, 0]).add("paint", box(0.06, 0.15, 0.04, 0.015), "#3a0f16", [0, -0.36, 0.1]);
    this.lock = b.group(M); this.home = new THREE.Vector3(0, h * 0.7, z + 0.14); this.lock.position.copy(this.home); this.lockV = new THREE.Vector3(); this.swing = new Spring(0, 60, 3); this.group = new THREE.Group(); this.group.add(this.mesh, this.lock); this.t = 0; this.state = "gone"; this.group.visible = false;
  }
  show(now = false) { this.state = "on"; this.t = now ? 9 : 0; this.group.visible = true; for (const l of this.links) { l.pos.copy(l.p); l.rot.copy(l.q); } }
  burst() { this.state = "burst"; this.t = 0; const r = Math.random; for (const l of this.links) { l.v.set(l.p.x * (2 + r() * 3) + (r() - 0.5) * 3, 3 + r() * 5, 2 + r() * 4.5); l.w.set(r() * 20 - 10, r() * 20 - 10, r() * 20 - 10); } this.lockV.set((r() - 0.5) * 3, 6.5, 6); }
  hide() { this.state = "gone"; this.group.visible = false; }
  step(dt, shake = 0) {
    if (this.state === "gone") return; this.t += dt; const t = this.t; let i = 0;
    for (const l of this.links) {
      let s = 1; if (this.state === "on") { const a = clamp((t - l.at * 0.16) / 0.2), e = a < 1 ? 1 + 2.7 * (a - 1) ** 3 + 1.7 * (a - 1) ** 2 : 1; s = a ? 1 : 0; X.copy(l.out).lerp(l.p, e); if (shake) X.addScaledVector(l.out, Math.sin(t * 90 + l.at * 9) * 0.012 * shake); Q.copy(l.q); }
      else { l.v.y -= 20 * dt; l.pos.addScaledVector(l.v, dt); if (l.pos.y < -1.2 && l.v.y < 0) { l.v.y *= -0.35; l.v.multiplyScalar(0.7); } l.rot.multiply(Q.setFromEuler(new THREE.Euler(l.w.x * dt, l.w.y * dt, l.w.z * dt))); X.copy(l.pos); Q.copy(l.rot); s = 1 - clamp((t - 0.8) / 0.35); }
      this.mesh.setMatrixAt(i++, T.compose(X, Q, S.setScalar(s)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.state === "on") { const a = clamp((t - 0.3) / 0.16); this.lock.visible = a > 0; this.lock.position.copy(this.home); this.lock.position.y += (1 - a * a) * 1.6; this.lock.position.z += (1 - a) * 1.2; if (a >= 1 && !this.clack) { this.clack = true; this.swing.v = 5; } this.lock.scale.setScalar(1 + (1 - a) * 0.8); this.lock.rotation.set(0, 0, this.swing.step(dt) + shake * Math.sin(t * 60) * 0.3); }
    else { this.clack = false; this.lockV.y -= 20 * dt; this.lock.position.addScaledVector(this.lockV, dt); this.lock.rotation.x -= 9 * dt; this.lock.rotation.z += 5 * dt; this.lock.scale.setScalar(1 - clamp((t - 0.75) / 0.35)); if (t > 1.2) this.hide(); }
  }
}

/* ---- your spare chests: grab the side and stretch */

const PITCH = 0.17;
export class Stretch {
  constructor(id, look, seed) {
    this.h = 1.0; this.d = 1.25; this.lh = 0.58; this.edge = 0.12; const { h, d, lh } = this, st = LOOK[look], mats = (this.mats = materials()), N = (this.max = 40); this.look = look;
    this.group = new THREE.Group(); this.pivot = new THREE.Group(); this.group.add(this.pivot); this.lid = new THREE.Group(); this.lid.position.set(0, h, -d / 2); this.pivot.add(this.lid);
    const inst = (geo, mat, parent, n = N, cast = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.receiveShadow = true; m.castShadow = cast; m.frustumCulled = false; parent.add(m); return m; }, clean = (g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); return g; };
    const col = (g, c) => { g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(2), 1)); const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c), p = g.attributes.position; for (let i = 0; i < n; i++) { const f = 0.72 + 0.28 * clamp(p.getY(i) / h + 0.5); a.set([k.r * f, k.g * f, k.b * f], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
    const honey = "#ffb765"; this.front = inst(col(clean(box(PITCH * 0.97, h - 0.04, 0.1, 0.035)), honey), mats.solid, this.pivot, N, true); this.back = inst(col(clean(box(PITCH * 0.97, h - 0.04, 0.08, 0.03)), "#b9763a"), mats.solid, this.pivot);
    const hoop = new Build(3), R = d / 2; for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * PI, len = (PI * Math.sqrt((R * R + lh * lh) / 2) / 8) * 1.08; hoop.add("stave", box(PITCH * 0.97, 0.08, len, 0.03), i % 2 ? st.wood[1] : st.wood[0], [0, Math.sin(a) * (lh - 0.04), R + Math.cos(a) * (R - 0.04)], [Math.atan2(Math.cos(a) / R, Math.sin(a) / lh), 0, 0]); }
    this.hoops = inst(hoop.group(mats).children[0].geometry, mats.solid, this.lid, N, true); this.studs = inst(clean(ball(0.05, 10, 8)), mats.coin, this.pivot, N * 2);
    const tone = new THREE.Color(), r = rng(seed); for (let i = 0; i < N; i++) { tone.set("#fff").offsetHSL(0, 0, -r() * 0.16); this.front.setColorAt(i, tone); this.hoops.setColorAt(i, tone); }
    const steel = "#ffc23a", long = (b) => { const g = b.group(mats); return g; }, bar = () => box(1, 0.13, 0.07, 0.03);
    this.rails = long(new Build().add("metal", bar(), steel, [0.5, h - 0.05, d / 2 + 0.03]).add("metal", bar(), steel, [0.5, 0.09, d / 2 + 0.03]).add("metal", bar(), steel, [0.5, h - 0.05, -d / 2]).add("paint", box(1, 0.06, d - 0.1, 0.01), "#6b3220", [0.5, 0.06, 0])); this.pivot.add(this.rails); this.lip = long(new Build().add("metal", bar(), steel, [0.5, 0.03, d - 0.02])); this.lid.add(this.lip);
    const cap = new THREE.Shape(); cap.moveTo(-R, 0); cap.absellipse(0, 0, R, lh, PI, 0, true); cap.closePath();
    const end = (right) => { const b = new Build(4), q = right ? 1 : -1; b.add("wood", box(0.1, h, d, 0.04), "#e8934a", [0, h / 2, 0]); for (const s of [-1, 1]) b.add("metal", box(0.2, h + 0.02, 0.2, 0.05, 2), steel, [-q * 0.03, h / 2, s * (d / 2 - 0.03)]).add("metal", ball(0.12, 12, 8), steel, [-q * 0.04, 0.03, s * (d / 2 - 0.08)]); b.add("metal", box(0.14, 0.13, d + 0.04, 0.04), steel, [0, h - 0.05, 0]).add("metal", box(0.14, 0.13, d + 0.04, 0.04), steel, [0, 0.09, 0]);
      if (!right) for (const s of [-1, 1]) b.add("metal", ball(0.07, 10, 8), "#fff0c2", [-0.07, h / 2, s * 0.25]); const g = b.group(mats); this.pivot.add(g); return g; };
    this.left = end(false); this.right = end(true); const lidEnd = () => { const g = new Build().add("paint", slab(cap, 0.07, 0.02), st.wood[0], [0, 0, R], [0, PI / 2, 0]).add("metal", torus(1, 0.075, 8, 22, PI), steel, [0, 0, R], [0, PI / 2, 0], [R, lh, 1]).group(mats); this.lid.add(g); return g; }; this.lidL = lidEnd(); this.lidR = lidEnd();
    this.knob = new Build().add("metal", torus(0.27, 0.075, 12, 26, PI), "#ffd24d", [0.03, h * 0.5, 0.16], [0, 0, -PI / 2]).add("metal", ball(0.12, 14, 10), "#ffb21f", [0.05, h * 0.5 + 0.27, 0.16]).add("metal", ball(0.12, 14, 10), "#ffb21f", [0.05, h * 0.5 - 0.27, 0.16]).add("gem", cutGem(0.12, 0.16, 8), st.gem, [0.34, h * 0.5, 0.16], [PI / 2, 0, 0]).group(mats); this.right.add(this.knob); this.knob.children[0].castShadow = false;
    this.crest = new Build().add("metal", slab(star(8, 0.24, 0.19), 0.06, 0.03), steel).add("gem", cutGem(0.15, 0.2, 8), st.gem, [0, 0, 0.07], [PI / 2, 0, 0]).group(mats); this.pivot.add(this.crest);
    this.stuff = inst(GEMS[0], mats.jewel, this.pivot, 60); this.seat = Array.from({ length: 60 }, () => [r(), r() * 2 - 1, r(), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), 0.8 + r() * 0.5]); const c1 = new THREE.Color(st.gem); for (let i = 0; i < 60; i++) this.stuff.setColorAt(i, tone.copy(c1).offsetHSL((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.2));
    this.W = new Spring(0.9, 320, 22); this.x = new Spring(0, 200, 20); this.fill = new Spring(0, 60, 12); this.pop = Array.from({ length: N }, () => new Spring(0, 260, 13)); this.squash = new Spring(0, 260, 13); this.hot = 0; this.lift = new Spring(0, 120, 11); this.lift.to = 1.35; this.count = 0; this.onPop = null; this.drop = 0;
  }
  step(dt, t) {
    const W = Math.max(0.5, this.W.step(dt)), { h, d, edge } = this, inner = W - edge * 2, n = Math.max(2, Math.min(this.max, Math.round(inner / PITCH))), p = inner / n;
    if (n !== this.count) { if (n > this.count) for (let i = this.count; i < n; i++) { this.pop[i].x = 0.05; this.pop[i].v = 4; if (this.count) this.onPop?.(edge + (i + 0.5) * p, true); } else if (this.count) this.onPop?.(W, false); this.count = n; this.squash.v += 0.7; }
    const s = clamp(this.squash.step(dt), -0.3, 0.3); this.pivot.scale.set(1, 1 + s, 1 - s * 0.4); this.group.position.x = this.x.step(dt); this.pivot.position.y = this.drop;
    this.lid.rotation.x = -Math.max(0, this.lift.step(dt));
    for (let i = 0; i < n; i++) {
      const k = Math.max(0.001, i === n - 1 || Math.abs(this.pop[i].v) > 0.01 || this.pop[i].x < 0.99 ? ((this.pop[i].to = 1), this.pop[i].step(dt)) : 1), x = edge + (i + 0.5) * p, f = p / PITCH; Q.identity();
      this.front.setMatrixAt(i, T.compose(X.set(x, h / 2 + (1 - k) * 0.5, d / 2 - 0.05 + (1 - k) * 0.4), Q, S.set(f * k, k, k))); this.back.setMatrixAt(i, T.compose(X.set(x, h / 2, -d / 2 + 0.04), Q, S.set(f * k, k, 1))); this.hoops.setMatrixAt(i, T.compose(X.set(x, 0, 0), Q, S.set(f * k, k, k)));
      const g = Math.max(0.001, k * k); this.studs.setMatrixAt(i * 2, T.compose(X.set(x, h - 0.05, d / 2 + 0.07), Q, S.setScalar(g))); this.studs.setMatrixAt(i * 2 + 1, T.compose(X.set(x, 0.09, d / 2 + 0.07), Q, S.setScalar(g)));
    }
    for (const m of [this.front, this.back, this.hoops]) { m.count = n; m.instanceMatrix.needsUpdate = true; } this.studs.count = n * 2; this.studs.instanceMatrix.needsUpdate = true;
    this.rails.scale.x = this.lip.scale.x = W;
    this.left.position.x = 0.05; this.right.position.x = W - 0.05; this.lidL.position.x = 0.05; this.lidR.position.x = W - 0.05; this.crest.position.set(W / 2, h * 0.52, d / 2 + 0.06);
    const f = this.fill.step(dt), shown = f > 0.02 ? Math.min(60, Math.round(14 + inner * 16)) : 0; for (let i = 0; i < shown; i++) { const a = this.seat[i], u = a[0]; this.stuff.setMatrixAt(i, T.compose(X.set(edge + 0.1 + u * (inner - 0.2), lerp(h * 0.18, h * 0.92, clamp(f)) + (1 - (u * 2 - 1) ** 2) * (1 - a[1] * a[1]) * 0.22 * (0.4 + f) + (a[2] - 0.5) * 0.12, a[1] * (d / 2 - 0.2)), a[3], S.setScalar(a[4]))); } this.stuff.count = shown; this.stuff.instanceMatrix.needsUpdate = true;
    this.knob.scale.setScalar(1 + this.hot * 0.22); this.mats.solid.userData.u.uFlash.value = this.hot * 0.07;
  }
}
