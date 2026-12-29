// Every file is a snack. Each one is a single mesh with painted-on colors, about one unit across.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
// one painted part: geometry, color (or a function of the point), then where it goes
export function part(geo, color, at = [0, 0, 0], turn = [0, 0, 0], size = 1, bend) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute("uv"); g.deleteAttribute("uv1");
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
  if (bend) { g.dispose(); g = geo.clone(); g.deleteAttribute("uv"); const b = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < b.count; i++) { v.fromBufferAttribute(b, i); bend(v); b.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); g = g.index ? g.toNonIndexed() : g; }
  const w = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(w, i); C.set(typeof color === "function" ? color(v) : color); col.set([C.r, C.g, C.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.applyMatrix4(M.compose(new THREE.Vector3(...at), Q.setFromEuler(E.set(...turn)), typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size)));
  return g;
}
const sphere = (a = 28, b = 20) => new THREE.SphereGeometry(1, a, b), rbox = (x, y, z, r) => new RoundedBoxGeometry(x, y, z, 5, r), tube = (r, h, n = 32) => new THREE.CylinderGeometry(r, r, h, n), ring = (r, t, a = 14, b = 48) => new THREE.TorusGeometry(r, t, a, b);
const puck = (r, h, e) => { const pts = [[0, -h / 2], [r - e, -h / 2]]; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI; pts.push([r - e + Math.cos(a) * e, Math.sin(a) * (h / 2)]); } pts.push([0, h / 2]); return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 44); };
const PI = Math.PI, rnd = (i) => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5; return x - Math.floor(x); };

const MAKE = {
  burger: () => [
    part(puck(0.78, 0.34, 0.16), (v) => (v.y < 0.05 ? "#e79a45" : "#ffe3ad"), [0, -0.5, 0]),
    part(puck(0.86, 0.13, 0.06), "#5fc13c", [0, -0.28, 0], [0, 0, 0], 1, (v) => { const r = Math.hypot(v.x, v.z); if (r > 0.5) v.y += Math.sin(Math.atan2(v.z, v.x) * 11) * 0.07 * (r - 0.4); }),
    part(puck(0.82, 0.24, 0.12), "#7a3518", [0, -0.12, 0]), part(rbox(1.24, 0.06, 1.24, 0.03), "#ffc021", [0, 0.03, 0], [0, 0.6, 0], 1, (v) => { const r = Math.hypot(v.x, v.z); if (r > 0.7) v.y -= (r - 0.7) * 0.75; }),
    part(puck(0.74, 0.12, 0.05), "#f04a3a", [0, 0.11, 0]),
    part(sphere(40, 24), (v) => (v.y < 0.03 ? "#ffe3ad" : "#eda24c"), [0, 0.17, 0], [0, 0, 0], [0.84, 0.62, 0.84], (v) => { if (v.y < 0) v.y *= 0.08; }),
    ...Array.from({ length: 20 }, (_, i) => { const a = i * 2.4, r = 0.12 + 0.58 * Math.sqrt(i / 20), y = Math.sqrt(Math.max(0, 1 - (r / 0.84) ** 2)) * 0.62; return part(sphere(8, 6), "#fff3d0", [Math.cos(a) * r, 0.18 + y, Math.sin(a) * r], [0, -a, 0.3], [0.06, 0.022, 0.034]); }),
  ],
  cake: () => [ // a square one, for worlds made of blocks
    part(rbox(1.3, 0.5, 1.3, 0.07), "#a9683a", [0, -0.42, 0]), part(rbox(1.27, 0.12, 1.27, 0.04), "#fff0d2", [0, -0.13, 0]), part(rbox(1.3, 0.3, 1.3, 0.07), "#a9683a", [0, 0.06, 0]), part(rbox(1.38, 0.28, 1.38, 0.08), "#6fd044", [0, 0.33, 0]),
    ...[-0.5, -0.17, 0.17, 0.5].flatMap((x, i) => [0, 1, 2, 3].map((s) => { const h = 0.16 + 0.26 * rnd(i + s * 5), a = (s * PI) / 2; return part(rbox(0.33, h, 0.1, 0.035), "#6fd044", [Math.cos(a) * x + Math.sin(a) * 0.655, 0.24 - h / 2, -Math.sin(a) * x + Math.cos(a) * 0.655], [0, a, 0]); })),
    part(rbox(0.3, 0.3, 0.3, 0.06), "#ff5a5f", [0.18, 0.6, 0.1], [0, 0.4, 0]), part(rbox(0.2, 0.2, 0.2, 0.04), "#ffd23e", [-0.28, 0.56, -0.2], [0, -0.3, 0]),
  ],
  candy: (a = "#ff4f8b", b = "#fff4e4") => [
    part(sphere(48, 28), (v) => (Math.sin(Math.atan2(v.z, v.y) * 4 + v.x * 3.4) > 0 ? a : b), [0, 0, 0], [0, 0, 0], [0.66, 0.6, 0.6]),
    ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.5, 0.62, 40, 8, true), (v) => (Math.sin(Math.atan2(v.z, v.x) * 5) > 0 ? a : b), [s * 0.88, 0, 0], [0, 0, (s * PI) / 2], 1, (v) => { const t = (0.31 - v.y) / 0.62, w = Math.sin(Math.atan2(v.z, v.x) * 10); v.y += w * 0.07 * t; v.x *= 1 + w * 0.12 * t; v.z *= (1 + w * 0.12 * t) * 0.7; })),
    ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.47, 0.58, 40, 8, true).scale(-1, 1, 1), a, [s * 0.88, 0, 0], [0, 0, (s * PI) / 2], 1, (v) => { const t = (0.31 - v.y) / 0.62, w = Math.sin(Math.atan2(v.z, v.x) * 10); v.y += w * 0.07 * t; v.z *= 0.7; })),
    ...[-1, 1].map((s) => part(ring(0.13, 0.05, 8, 20), "#ffd23e", [s * 0.62, 0, 0], [0, PI / 2, 0])),
  ],
  donut: (icing = "#ff8ac0") => [
    part(ring(0.56, 0.34, 24, 56), "#eda24c", [0, 0, 0], [PI / 2, 0, 0], [1, 1, 0.92]),
    part(ring(0.56, 0.355, 26, 90), icing, [0, 0.035, 0], [PI / 2, 0, 0], [1, 1, 0.92], (v) => { const a = Math.atan2(v.y, v.x), r = Math.hypot(v.x, v.y) - 0.56, cut = 0.02 + 0.075 * Math.sin(a * 7) + 0.04 * Math.sin(a * 3 + 1); if (v.z > cut * (r > 0 ? 1 : 0.4)) { const k = 0.9; v.z = cut * (r > 0 ? 1 : 0.4) + (v.z - cut) * 0.05; v.x = Math.cos(a) * (0.56 + r * k); v.y = Math.sin(a) * (0.56 + r * k); } }),
    ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, t = 0.6 + rnd(i) * 1.95, r = 0.56 + Math.cos(t) * 0.36; return part(new THREE.CapsuleGeometry(0.026, 0.09, 4, 8), ["#ffffff", "#ffd23e", "#4fd1c5", "#ff4f5e", "#7ed957"][i % 5], [Math.cos(a) * r, 0.03 + Math.sin(t) * 0.335, Math.sin(a) * r], [rnd(i + 9) * 0.5 + PI / 2, 0, rnd(i + 3) * 6]); }),
  ],
  apple: () => [
    part(sphere(40, 28), (v) => (v.y > 0.55 && Math.hypot(v.x, v.z) < 0.35 ? "#d9b53a" : "#ef3b34"), [0, -0.06, 0], [0, 0, 0], [0.8, 0.76, 0.8], (v) => { const r = Math.hypot(v.x, v.z), d = Math.exp(-r * r * 9); v.y -= Math.sign(v.y) * d * (v.y > 0 ? 0.4 : 0.22); const k = 1 + 0.1 * v.y + 0.03 * Math.cos(Math.atan2(v.z, v.x) * 5) * (v.y < 0 ? -v.y : 0); v.x *= k; v.z *= k; }),
    part(tube(0.045, 0.42, 10), "#6b3a1c", [0.05, 0.62, 0], [0, 0, -0.25]), part(sphere(20, 12), "#66bd3a", [0.32, 0.74, 0.05], [0.4, 0, 0.45], [0.3, 0.05, 0.15]),
  ],
  lolly: (a = "#ff5a5f", b = "#ffe06a", c = "#4fd1c5") => [
    part(new THREE.CylinderGeometry(0.68, 0.68, 0.26, 72, 1), "#fff4e4", [0, 0.26, 0], [PI / 2, 0, 0], 1),
    part(new THREE.SphereGeometry(1, 72, 40), (v) => { const t = ((Math.atan2(v.y, v.x) / (2 * PI) + Math.hypot(v.x, v.y) * 1.9) * 3 + 90) % 3; return t < 1 ? a : t < 2 ? b : c; }, [0, 0.26, 0], [0, 0, 0], [0.72, 0.72, 0.25]),
    part(tube(0.055, 0.95, 14), "#fff4e4", [0, -0.72, 0]),
  ],
  fish: () => [
    part(sphere(48, 28), (v) => (v.y < -0.18 ? "#fff0cf" : Math.sin(v.x * 13) > 0.55 && v.x < 0.4 && v.x > -0.75 ? "#1f9fb5" : "#35c3cf"), [0.08, 0, 0], [0, 0, 0], [0.86, 0.48, 0.34], (v) => { v.y *= 1 - 0.3 * Math.max(0, -v.x); }),
    ...[-1, 1].map((s) => part(sphere(24, 14), "#ff8a3c", [-0.92, s * 0.2, 0], [0, 0, s * -0.65], [0.36, 0.17, 0.07])), part(sphere(24, 14), "#ff8a3c", [0.02, 0.46, 0], [0, 0, -0.3], [0.36, 0.2, 0.06]), part(sphere(20, 12), "#ff8a3c", [0.1, -0.12, 0.33], [0.4, 0.2, -0.6], [0.24, 0.11, 0.05]), part(sphere(20, 12), "#ff8a3c", [0.1, -0.12, -0.33], [-0.4, -0.2, -0.6], [0.24, 0.11, 0.05]),
    ...[-1, 1].flatMap((s) => [part(sphere(20, 14), "#fffaf0", [0.56, 0.12, s * 0.24], [0, 0, 0], 0.15), part(sphere(16, 12), "#2a0f1f", [0.62, 0.13, s * 0.33], [0, 0, 0], 0.085)]), part(ring(0.09, 0.045, 10, 20), "#ff6b6b", [0.93, -0.06, 0], [0, PI / 2, 0]),
  ],
  melon: () => [
    part(new THREE.SphereGeometry(1, 80, 48), (v) => { const r = Math.hypot(v.x, v.y); return r > 0.9 ? "#2f9b4a" : r > 0.8 ? "#eaf7c0" : "#ff4f5e"; }, [0, 0.45, 0], [0, 0, 0], [0.98, 0.98, 1], (v) => { const r = Math.hypot(v.x, v.y); v.z = Math.sign(v.z) * 0.24 * Math.min(1, (1 - r * r) * 9 + 0.02) ** 0.5; if (v.y > 0) v.y *= 0.05; }),
    ...[[-0.45, 0.2], [0, 0.22], [0.45, 0.2], [-0.23, -0.08], [0.23, -0.08]].flatMap(([a, b]) => [-1, 1].map((k) => part(sphere(10, 8), "#2a0f1f", [a, b, k * 0.235], [0, 0, 0], [0.045, 0.08, 0.025])))],
  cookie: () => [part(puck(0.84, 0.36, 0.16), "#d98e45", [0, 0, 0]), ...Array.from({ length: 15 }, (_, i) => { const a = i * 2.4, r = 0.68 * Math.sqrt((i + 0.5) / 15); return part(rbox(0.2, 0.16, 0.18, 0.05), "#4a220f", [Math.cos(a) * r, 0.17, Math.sin(a) * r], [rnd(i) * 0.5, i, 0.2]); })],
  pop: () => [part(new THREE.CapsuleGeometry(0.44, 0.62, 12, 32), (v) => (v.y > 0.28 ? "#ff5a7d" : v.y > -0.12 ? "#ffd23e" : "#4fd1c5"), [0, 0.26, 0], [0, 0, 0], [1, 1, 0.56]), part(rbox(0.17, 0.62, 0.08, 0.04), "#f3cf95", [0, -0.72, 0])],
  cone: () => [part(new THREE.ConeGeometry(0.46, 1.0, 36, 12), (v) => ((Math.floor((Math.atan2(v.z, v.x) / (2 * PI)) * 14 + v.y * 5) + Math.floor((Math.atan2(v.z, v.x) / (2 * PI)) * 14 - v.y * 5 + 50)) % 2 ? "#e39a4a" : "#f3bd72"), [0, -0.42, 0], [PI, 0, 0]), part(sphere(32, 22), "#ffb3d1", [0, 0.24, 0], [0, 0, 0], [0.54, 0.48, 0.54]), part(sphere(32, 22), "#fff4d6", [0.03, 0.66, 0], [0, 0, 0], 0.42), part(sphere(20, 14), "#ef3b34", [0.05, 1.08, 0], [0, 0, 0], 0.14)],
  sushi: () => [part(puck(0.74, 0.8, 0.08), "#1f3a34", [0, 0, 0], [PI / 2 - 0.5, 0, 0]), part(puck(0.66, 0.88, 0.1), "#fffaf0", [0, 0, 0], [PI / 2 - 0.5, 0, 0]), part(puck(0.3, 0.94, 0.06), "#ff7a4a", [-0.08, 0.05, 0], [PI / 2 - 0.5, 0, 0]), part(puck(0.17, 0.95, 0.05), "#7ed957", [0.22, -0.1, 0.05], [PI / 2 - 0.5, 0, 0])],
  toast: () => [part(rbox(1.35, 1.25, 0.32, 0.13), "#d98e45", [0, 0, 0]), part(rbox(1.16, 1.06, 0.34, 0.12), "#ffe3ad", [0, 0, 0.02]), part(sphere(36, 18), "#fffdf6", [0.02, -0.02, 0.2], [0, 0, 0], [0.48, 0.43, 0.07], (v) => { const a = Math.atan2(v.y, v.x); const k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5); v.x *= k; v.y *= k; }), part(sphere(28, 18), "#ffb31f", [0.05, 0, 0.24], [0, 0, 0], [0.2, 0.2, 0.13])],
  // not files: the odds and ends a full computer is stuffed with, and a friend's things
  bean: (c = "#ff5a5f") => [part(sphere(28, 20), c, [0, 0, 0], [0, 0, 0], [0.98, 0.72, 0.72], (v) => { v.y += v.x * v.x * 0.22 - 0.1; })],
  gum: (c = "#4fd1c5") => [part(sphere(28, 20), c, [0, 0, 0], [0, 0, 0], 0.86)],
  block: (c = "#ffd23e") => [part(rbox(1.3, 1.3, 1.3, 0.24), c)],
  drop: (c = "#7ed957") => [part(sphere(28, 20), c, [0, -0.1, 0], [0, 0, 0], [0.8, 0.8, 0.8], (v) => { if (v.y > 0) { const k = 1 - v.y * 0.72; v.x *= k; v.z *= k; v.y *= 1.35; } })],
  egg: (c = "#fff0d2", spot = "#ff8ac0") => [part(sphere(48, 34), (v) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 1 - (2 * (i + 0.5)) / 14, r = Math.sqrt(1 - y * y); if (Math.hypot(v.x - Math.cos(a) * r, v.y - y, v.z - Math.sin(a) * r) < 0.17 + 0.12 * rnd(i)) return spot; } return c; }, [0, 0, 0], [0, 0, 0], [0.76, 0.98, 0.76], (v) => { const k = v.y > 0 ? 1 - 0.2 * v.y * v.y : 1; v.x *= k; v.z *= k; })],
};
const CRUMBS = { burger: ["#eda24c", "#5fc13c", "#ffc021", "#7a3518"], cake: ["#6fd044", "#a9683a", "#fff0d2"], candy: ["#ff4f8b", "#fff4e4", "#ffd23e"], donut: ["#ff8ac0", "#eda24c", "#4fd1c5"], apple: ["#ef3b34", "#fff0cf", "#66bd3a"], lolly: ["#ff5a5f", "#ffe06a", "#4fd1c5"], fish: ["#35c3cf", "#ff8a3c", "#fff0cf"], melon: ["#ff4f5e", "#2f9b4a", "#eaf7c0"], cookie: ["#d98e45", "#4a220f"], pop: ["#ff5a7d", "#ffd23e", "#4fd1c5"], cone: ["#ffb3d1", "#fff4d6", "#e39a4a"], sushi: ["#fffaf0", "#ff7a4a", "#1f3a34"], toast: ["#ffe3ad", "#ffb31f", "#d98e45"] };
const NAMED = { "Game installers": "burger", "Minecraft worlds": "cake", "Photos 2025": "candy", "Family photos": "donut", "Old school projects": "apple", "3D models": "lolly", "Old laptop backup": "fish", "Summer trip": "melon", "Old homework": "cookie", "Game clips": "pop", Music: "cone", Wallpapers: "toast", "School photos": "candy2", "Mod packs": "sushi" };
const REST = ["cookie", "melon", "pop", "cone", "toast", "sushi", "donut", "apple"];
export const kindOf = (name) => NAMED[name] ?? NAMED[name.replace(/ \d+$/, "")] ?? REST[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % REST.length];
export const crumbsOf = (name) => CRUMBS[kindOf(name).replace(/\d/, "")] ?? CRUMBS.cookie;

export const snackMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.8 });
const bellyMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.15, emissive: "#ffffff", emissiveIntensity: 0.0 });
const made = {};
export function geo(kind, ...colors) { const key = kind + colors.join(); if (kind === "candy2") return geo("candy", "#3f9bff", "#ffffff"); return (made[key] ??= mergeGeometries(MAKE[kind](...colors))); }
export const snack = (name, inside) => new THREE.Mesh(geo(kindOf(name)), inside ? bellyMat : snackMat);
export const thing = (kind, color, inside = true) => new THREE.Mesh(geo(kind, color), inside ? bellyMat : snackMat);
