// Who's who. Each one is a shape, a material and a face. Sizes are in body units: most stand about 2.5 tall.
import * as THREE from "three";
import { smin, ell, cap, box } from "./sdf.js";

export const CAST = {
  // You. So full that sitting up straight is the most you can do.
  big: {
    H: 2.35, span: 1.7, step: 0.05, coat: 0.85, rough: 0.34,
    sdf(x, y, z) {
      const a = Math.abs(x);
      let d = smin(ell(x, y, z, 0, 1.0, 0, 1.34, 1.03, 1.08), ell(x, y, z, 0, 1.66, 0.1, 0.92, 0.66, 0.8), 0.5);
      d = smin(d, ell(a, y, z, 0.6, 1.42, 0.6, 0.38, 0.31, 0.38), 0.22); // cheeks, packed
      d = smin(d, ell(a, y, z, 0.6, 2.2, 0.0, 0.2, 0.27, 0.13), 0.2); // ears
      return smin(d, ell(a, y, z, 0.66, 0.15, 0.92, 0.32, 0.18, 0.36), 0.12);
    },
    mouth: { y: 1.42, w: 0.17, smile: -0.05, gape: 0.35, teeth: [0, 0.07, 0.06] }, eyes: { x: 0.31, y: 1.8, r: 0.215 }, blush: [0.62, 1.42, 0.26, 0.75], cheek: [0.6, 1.4, 0.75],
    win: [0.82, 0.76, 0.37, 3.4], tum: { c: [0, 0.79, 0.44], r: [0.95, 0.47, 0.6] }, arm: { x: 1.2, y: 1.16, z: 0.45, size: 0.95, rest: 0.5 }, belt: 0.4,
  },
  // The drive that's plugged into you: a chunky little brick on a lead.
  usb: {
    H: 1.62, span: 1.2, step: 0.042, coat: 0.5, rough: 0.5,
    sdf(x, y, z) {
      const a = Math.abs(x);
      let d = box(x, y, z, 0, 0.8, 0, 0.86, 0.74, 0.56, 0.34);
      d = smin(d, ell(a, y, z, 0.42, 0.12, 0.52, 0.26, 0.15, 0.28), 0.1);
      return d;
    },
    mouth: { y: 1.1, w: 0.16, smile: 0.09, gape: 0.4, teeth: [2, 0.07, 0.075] }, eyes: { x: 0.38, y: 1.27, r: 0.15 }, blush: [0.6, 1.06, 0.14, 0.6], cheek: [0.55, 1.05, 0.5],
    win: [0.58, 0.6, 0.31, 3.2], tum: { c: [0, 0.54, 0.06], r: [0.74, 0.42, 0.46] }, arm: { x: 0.84, y: 0.72, z: 0.12, size: 0.6, rest: 0.4 },
  },
  // Furry, two little horns, one tooth that never learned.
  furry: {
    H: 2.5, cap: [0, 2.24, 0.02, 0.4], span: 1.15, step: 0.045, coat: 0, rough: 0.9, fur: 0.2,
    sdf(x, y, z) {
      const a = Math.abs(x);
      let d = smin(ell(x, y, z, 0, 0.88, 0, 0.8, 0.86, 0.68), ell(x, y, z, 0, 1.72, 0.03, 0.66, 0.62, 0.58), 0.45);
      return smin(d, ell(a, y, z, 0.4, 0.13, 0.56, 0.25, 0.15, 0.32), 0.1);
    },
    mouth: { y: 1.42, w: 0.33, smile: 0.1, gape: 0.6, teeth: [0, 0.08, 0.07] }, eyes: { x: 0.235, y: 1.8, r: 0.215 }, blush: [0.46, 1.5, 0.14, 0.4], cheek: [0.42, 1.42, 0.45],
    win: [0.8, 0.47, 0.43, 2.2], tum: { c: [0, 0.75, 0.14], r: [0.62, 0.56, 0.5] }, arm: { x: 0.68, y: 1.28, z: 0.1, size: 0.86, rest: 0.32 },
    extras(add) {
      for (const s of [-1, 1]) add(horn(0.13, 0.42), "#ffe9c4", [s * 0.34, 2.2, 0.02], [0, 0, -s * 0.38], { rough: 0.35, coat: 0.8 });
      add(tooth(), "#fff3cf", [0.15, 1.4, 0], [0.1, 0, -0.12], { rough: 0.25, coat: 1, name: "tooth", size: 1.25 });
    },
  },
  // See-through jelly with one enormous eye. Everything they've eaten is on show.
  jelly: {
    H: 2.75, cap: [0.05, 2.5, 0.02, 0.36], span: 1.1, step: 0.045, whole: true, coat: 1, rough: 0.12,
    sdf(x, y, z) {
      const t = Math.atan2(z, x), ripple = Math.max(0, 0.42 - y) * 0.16 * Math.cos(t * 7);
      const s = 1 / (1 + ripple * 1.4 + Math.max(0, 0.3 - y) * 0.25);
      return smin(ell(x * s, y, z * s, 0, 0.78, 0, 0.77, 0.82, 0.68), ell(x, y, z, 0, 1.75, 0.02, 0.6, 0.94, 0.55), 0.55) ;
    },
    mouth: { y: 1.42, w: 0.24, smile: 0.09, gape: 0.62, teeth: [2, 0.075, 0.075] }, eyes: { x: 0, y: 1.92, r: 0.33 }, blush: [0.4, 1.5, 0.13, 0.35], cheek: [0.36, 1.42, 0.42],
    win: [0.75, 0, 0, 2], tum: { c: [0, 0.74, 0.02], r: [0.62, 0.62, 0.52] }, arm: { x: 0.66, y: 1.16, z: 0.12, size: 0.74, rest: 0.4 },
    extras(add) {
      const lead = new THREE.CatmullRomCurve3([[0, 0, 0], [0.02, 0.2, 0], [-0.03, 0.38, 0.03]].map((p) => new THREE.Vector3(...p)));
      add(new THREE.TubeGeometry(lead, 12, 0.028, 8), "c3", [0, 2.62, 0.02], [0, 0, 0], { rough: 0.3 });
      add(new THREE.SphereGeometry(0.1, 24, 18), "c3", [-0.03, 3.06, 0.05], [0, 0, 0], { rough: 0.15, coat: 1 });
    },
  },
  // Rubbery old toad. Eyes on top, underbite, dozes off if you look away.
  toad: {
    H: 2.0, cap: [0.36, 1.9, 0.12, 0.25], span: 1.2, step: 0.045, coat: 0.35, rough: 0.5, spots: 0.85,
    sdf(x, y, z) {
      const a = Math.abs(x);
      let d = smin(ell(x, y, z, 0, 0.72, 0, 0.86, 0.74, 0.7), ell(x, y, z, 0, 1.3, 0.06, 0.8, 0.5, 0.6), 0.35);
      d = smin(d, ell(a, y, z, 0.38, 1.72, 0.14, 0.28, 0.28, 0.27), 0.14);
      return smin(d, ell(a, y, z, 0.5, 0.13, 0.56, 0.3, 0.14, 0.3), 0.1);
    },
    mouth: { y: 1.26, w: 0.46, smile: 0.02, gape: 0.55, teeth: [0, 0.08, 0.07] }, eyes: { x: 0.38, y: 1.76, r: 0.215 }, blush: [0.56, 1.28, 0.15, 0.6], cheek: [0.5, 1.24, 0.45],
    win: [0.68, 0.5, 0.36, 2.3], tum: { c: [0, 0.63, 0.14], r: [0.66, 0.48, 0.5] }, arm: { x: 0.8, y: 0.98, z: 0.14, size: 0.76, rest: 0.42 },
    extras(add) { for (const s of [-1, 1]) add(tooth(), "#fff3cf", [s * 0.24, 1.25, 0], [0.1, 0, -s * 0.1], { rough: 0.25, coat: 1, name: "tooth", size: 1.05 }); },
  },
  // Soft-touch rubber. Glasses, moustache, three hairs combed over with hope.
  dad: {
    H: 2.45, cap: [0, 2.27, 0, 0.36], span: 1.1, step: 0.045, coat: 0.18, rough: 0.6,
    sdf(x, y, z) {
      const a = Math.abs(x);
      let d = smin(ell(x, y, z, 0, 0.9, 0, 0.78, 0.9, 0.66), ell(x, y, z, 0, 1.72, 0.03, 0.62, 0.68, 0.55), 0.5);
      d = smin(d, ell(a, y, z, 0.62, 1.72, 0, 0.13, 0.17, 0.09), 0.08); // ears
      return smin(d, ell(a, y, z, 0.4, 0.13, 0.54, 0.26, 0.15, 0.32), 0.1);
    },
    mouth: { y: 1.36, w: 0.22, smile: 0.09, gape: 0.5, teeth: [4, 0.07, 0.06] }, eyes: { x: 0.225, y: 1.86, r: 0.17 }, blush: [0.44, 1.56, 0.14, 0.45], cheek: [0.4, 1.4, 0.44],
    win: [0.76, 0.46, 0.41, 2.2], tum: { c: [0, 0.71, 0.12], r: [0.6, 0.54, 0.48] }, arm: { x: 0.68, y: 1.24, z: 0.1, size: 0.84, rest: 0.3 },
    extras(add, z) {
      add(new THREE.SphereGeometry(0.15, 28, 20), "c2", [0, 1.655, z(0, 1.655) + 0.03], [0, 0, 0], { rough: 0.5, coat: 0.4, scale: [1.1, 0.9, 0.85] });
      add(moustache(), "#7a4220", [0, 1.51, z(0, 1.5) + 0.05], [0.1, 0, 0], { rough: 0.6, coat: 0.2 });
      for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.235, 0.028, 12, 40), "#3b1a34", [s * 0.255, 1.86, z(s * 0.23, 1.86) + 0.135], [-0.06, s * 0.16, 0], { rough: 0.25, coat: 1 });
      add(new THREE.CapsuleGeometry(0.022, 0.08, 6, 10), "#3b1a34", [0, 1.89, z(0, 1.88) + 0.17], [0, 0, Math.PI / 2], { rough: 0.25, coat: 1 });
      for (const [x, r] of [[-0.12, 0.5], [0, 0.15], [0.11, -0.3]]) {
        const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.02 + r * 0.1, 0.13, 0.02], [0.14 + r * 0.12, 0.2, 0.05]].map((p) => new THREE.Vector3(...p)));
        add(new THREE.TubeGeometry(c, 14, 0.02, 8), "#7a4220", [x, 2.36, 0.02], [0, 0, 0], { rough: 0.5 });
      }
    },
  },
};
export const ORDER = ["furry", "jelly", "toad", "dad"];

const DIR = new THREE.Vector3();
function horn(r, h) { // a little curl
  const g = new THREE.ConeGeometry(r, h, 24, 14, false), p = g.attributes.position; g.translate(0, h / 2, 0);
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h, k = 1 + 0.35 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 26); p.setXYZ(i, p.getX(i) * k - t * t * 0.08, p.getY(i), p.getZ(i) * k); }
  const tip = new THREE.Vector3(-0.08, h, 0); for (let i = 0; i < p.count; i++) { DIR.fromBufferAttribute(p, i); if (DIR.distanceTo(tip) < 0.02) p.setXYZ(i, DIR.x, DIR.y - 0.01, DIR.z); }
  g.computeVertexNormals(); return g;
}
function tooth() { const g = new THREE.SphereGeometry(1, 24, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.38 * Math.max(0, y); p.setXYZ(i, Math.sign(p.getX(i)) * Math.abs(p.getX(i)) ** 0.8 * 0.082 * k, y > 0 ? y * 0.125 : y * 0.03, p.getZ(i) * 0.05 * k); } g.computeVertexNormals(); return g; }
export function nightcap() { // for friends whose PC is off
  const g = new THREE.ConeGeometry(1, 2.5, 40, 40, true), p = g.attributes.position, col = [], a = new THREE.Color("#5b7fe0"), b = new THREE.Color("#fff3dc"); g.translate(0, 1.25, 0);
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 2.5, r = 1 + 0.12 * Math.sin(t * 3), bend = Math.max(0, t - 0.25); const c = t < 0.09 ? b : Math.sin(t * 34) > 0 ? a : b; col.push(c.r, c.g, c.b); p.setXYZ(i, p.getX(i) * r * (t < 0.09 ? 1.1 : 1) + bend * bend * 2.6, p.getY(i) * 0.8 - bend * bend * 1.75, p.getZ(i) * r * (t < 0.09 ? 1.1 : 1) + bend * 0.5); }
  g.deleteAttribute("uv"); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export const CAPTIP = [0.75 * 0.75 * 2.6, 2.5 * 0.8 - 0.75 * 0.75 * 1.75, 0.375];
function moustache() {
  const g = new THREE.SphereGeometry(1, 48, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), a = Math.abs(x), fat = 0.55 + 0.6 * Math.sin(Math.min(1, a * 1.25) * Math.PI) * (1 - a * 0.3); p.setXYZ(i, x * 0.34, p.getY(i) * 0.085 * fat - a * a * 0.05 + Math.max(0, a - 0.75) * 0.2, p.getZ(i) * 0.075 * fat - a * a * 0.1); }
  g.computeVertexNormals(); return g;
}
export { cap };

// A group's color turns into a family of skins plus the thing they sit on.
const T = (c1, c2, c3, in1, in2, juice, rim) => ({ c1, c2, c3, in1, in2, juice, rim });
export const FAMILY = {
  orange: { seat: "#f26a21", dark: "#a93a0d", skins: [T("#ff5a3c", "#ec3524", "#ffa45c", "#ffd9a8", "#ff8a5c", "#ffb13d", "#ffcf9e"), T("#ff6f8e", "#ff4b76", "#ff3d6e", "#ffe0d6", "#ff9aa5", "#ff9d3c", "#ffd3cf"), T("#ffb12e", "#ff8f1f", "#f06b1a", "#fff0b8", "#ffb45a", "#ff7a4a", "#ffe9a3"), T("#ff8a4a", "#f26a2c", "#ffc46b", "#ffe2bd", "#ff9a66", "#ffc13d", "#ffd7ad")] },
  green: { seat: "#38bd69", dark: "#0c6236", skins: [T("#5fe0b0", "#2fc795", "#1c9c78", "#eafcc9", "#8fe6a8", "#ffe05a", "#d6ffe6"), T("#a5e34f", "#79c92f", "#4da32a", "#fbffd0", "#c4ea7a", "#ffcf4a", "#f0ffc4"), T("#38c9a6", "#1ca888", "#127a68", "#d8fff0", "#7fdcc0", "#ffe05a", "#c6fff0"), T("#8be07a", "#58c25a", "#2f9b4a", "#f0ffd8", "#aeeb9a", "#ffd84a", "#e2ffd6")] },
  blue: { seat: "#4f9df5", dark: "#0c3f8a", skins: [T("#4db2ff", "#2a8bf2", "#1a63cf", "#e0f6ff", "#93d2ff", "#ffd84a", "#d2efff"), T("#6fd8f2", "#38b8e0", "#1f93c4", "#e6fcff", "#a4e6f5", "#ffb84a", "#dcfaff"), T("#7f9dff", "#5a78f0", "#3c55cc", "#e8edff", "#b3c3ff", "#ffd84a", "#dde5ff"), T("#46cfd0", "#22aab4", "#12828f", "#d9fffb", "#8fe5e2", "#ffc84a", "#cffff8")] },
  pink: { seat: "#ff6aa8", dark: "#94144f", skins: [T("#ff7ab8", "#f2509a", "#d42f7f", "#ffe6f1", "#ffabd0", "#ffd84a", "#ffdcec"), T("#ff94a8", "#f8697f", "#dd4560", "#ffeaea", "#ffbcc6", "#ffc24a", "#ffe2e4"), T("#f58ae0", "#dc5cc4", "#b53aa0", "#ffe6fb", "#f8b8ec", "#ffd84a", "#ffdcf8"), T("#ff6f8e", "#ef4268", "#c9264c", "#ffe2e4", "#ff9fb2", "#ffd84a", "#ffd6de")] },
  gold: { seat: "#efa91a", dark: "#865400", skins: [T("#ffcf3a", "#f7ab1a", "#dd8412", "#fffbd2", "#ffdf7a", "#ff8f5a", "#fff3b4"), T("#ffb84a", "#f2932a", "#d06f18", "#fff0cf", "#ffce85", "#ff7a5a", "#ffe8bd"), T("#f2e04a", "#d8bd22", "#b09312", "#ffffd6", "#f5ea8c", "#ff9a5a", "#fffbc0"), T("#ffc27a", "#f09c4a", "#cf742a", "#fff2df", "#ffd9ab", "#ff8a5a", "#ffecd2")] },
};
export const YOU = T("#ff74b1", "#f4478f", "#ffa8cf", "#fff0d8", "#ff9fb8", "#ffb84a", "#ffd9ea"), PLUG = T("#ff9cc6", "#f76aa6", "#ffc4dd", "#fff3dd", "#ffb3c4", "#ffb84a", "#ffe6f1");
