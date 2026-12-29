// The toy box: every house, tree, rocket and cloud, built from simple shapes.
// Each one stands on y = 0 and is about one unit wide. "tint" parts take the color of whoever owns them.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export const INK = "#47183C", CREAM = "#FFF1DA", RASP = "#CF2059", APRICOT = "#FF9147", PEACH = "#FFC79E", TURQ = "#17A9AE", LEAF = "#63B83F", SUN = "#FFC330", PLUM = "#7B3E86", SKY = "#3C97DA";
const WOOD = "#C98350", WOOD2 = "#A55F3A", GLASS = "#5FB9C9", STONE = "#E9D5C4", DEEP = "#2F8A4A", PINE = "#2A9A6B";

/* ---- gluing shapes together */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
function p(geo, color, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, tint = 0, lit = 0, move = 0 } = {}) {
  M.compose(V.set(...at), Q.setFromEuler(E.set(...turn)), Array.isArray(size) ? S.set(...size) : S.setScalar(size));
  geo.applyMatrix4(M);
  return { geo, color, tint, lit, move };
}
function glue(parts) {
  let n = 0, k = 0;
  for (const { geo } of parts) { n += geo.attributes.position.count; k += geo.index ? geo.index.count : geo.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mask = new Float32Array(n * 3), idx = new Uint32Array(k);
  let v = 0, t = 0;
  for (const { geo, color, tint, lit, move } of parts) {
    const gp = geo.attributes.position, gn = geo.attributes.normal, c = gp.count;
    pos.set(gp.array, v * 3); nor.set(gn.array, v * 3);
    for (let i = 0; i < c; i++) {
      const got = typeof color === "function" ? color(gp.getX(i), gp.getY(i), gp.getZ(i), i) : color, isTint = Array.isArray(got) ? got[1] : tint;
      C.set(Array.isArray(got) ? got[0] : got);
      col.set([C.r, C.g, C.b], (v + i) * 3); mask.set([isTint, lit, move], (v + i) * 3);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) idx[t++] = geo.index.getX(i) + v; else for (let i = 0; i < c; i++) idx[t++] = v + i;
    v += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("aColor", new THREE.BufferAttribute(col, 3)); out.setAttribute("aMask", new THREE.BufferAttribute(mask, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
const box = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) > 0.4 ? 2 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(0, h / 2, 0);
const flat = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0); // small things nobody sees the corners of
const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0);
const cone = (r, h, n = 16) => new THREE.LatheGeometry([[0, h], [r * 0.08, h * 0.93], [r * 0.92, h * 0.1], [r, h * 0.02], [r * 0.94, -0.02], [0, 0.02]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), n);
const ball = (r, d = 2) => { const g = new THREE.IcosahedronGeometry(r, d); g.deleteAttribute("uv"); g.deleteAttribute("normal"); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; };
const lathe = (points, n = 20) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(points.length * 4).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), n);
const rod = (r, h) => new THREE.CapsuleGeometry(r, h, 2, 7).translate(0, h / 2, 0);
function slab(points, depth, bevel = 0.03) { // a flat cut-out with soft edges, standing up in x and y
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  return g.translate(0, 0, -depth / 2);
}
const lump = (r, d, amt, seed) => { const g = ball(r, d), a = g.attributes.position; for (let i = 0; i < a.count; i++) { V.fromBufferAttribute(a, i); const k = 1 + amt * Math.sin(V.x * 5 / r + seed) * Math.cos(V.y * 4 / r + seed * 2) * Math.sin(V.z * 4.5 / r + seed * 3); a.setXYZ(i, V.x * k, V.y * k, V.z * k); } g.computeVertexNormals(); return g; };
const windowAt = (x, y, z, turn = 0, w = 0.17, h = 0.2) => [p(flat(w + 0.07, h + 0.07, 0.05), "#FFFFFF", { at: [x, y - 0.035, z], turn: [0, turn, 0] }), p(flat(w, h, 0.05), GLASS, { at: [x + Math.sin(turn) * 0.02, y, z + Math.cos(turn) * 0.02], turn: [0, turn, 0], lit: 1 })];

/* ---- buildings: every file you store is a little neighborhood of these */
const roof = (w, h, d) => slab([[-w / 2, 0], [w / 2, 0], [w / 2 - 0.02, 0.07], [0.06, h], [-0.06, h], [-w / 2 + 0.02, 0.07]], d, 0.035);
const buildings = {
  cottage: () => [p(box(0.78, 0.56, 0.7), CREAM), p(roof(1.04, 0.5, 0.82), "#fff", { at: [0, 0.54, 0], tint: 1 }), p(box(0.13, 0.42, 0.13, 0.03), "#fff", { at: [0.24, 0.66, 0.1], tint: 0.8 }), p(box(0.22, 0.36, 0.05, 0.03), INK, { at: [0.16, 0, 0.35] }), ...windowAt(-0.18, 0.2, 0.35), ...windowAt(0, 0.2, -0.35, Math.PI), ...windowAt(0.39, 0.2, 0, Math.PI / 2), ...windowAt(-0.39, 0.2, 0, -Math.PI / 2)],
  tower: () => [p(cyl(0.27, 0.33, 1.3, 18), CREAM), p(cyl(0.35, 0.33, 0.13, 18), "#fff", { at: [0, 1.2, 0], tint: 1 }), p(cone(0.46, 0.72, 18), "#fff", { at: [0, 1.3, 0], tint: 1 }), p(ball(0.07, 1), SUN, { at: [0, 2.04, 0] }), p(box(0.2, 0.34, 0.08, 0.04), INK, { at: [0, 0, 0.3] }), ...windowAt(0, 0.62, 0.29, 0, 0.13, 0.2), ...windowAt(0.29, 0.86, 0, Math.PI / 2, 0.13, 0.2), ...windowAt(-0.29, 0.7, 0, -Math.PI / 2, 0.13, 0.2), ...windowAt(0, 0.8, -0.29, Math.PI, 0.13, 0.2)],
  silo: () => [p(cyl(0.36, 0.38, 0.82, 20), "#fff", { tint: 0.85 }), p(cyl(0.395, 0.395, 0.07, 20), CREAM, { at: [0, 0.3, 0] }), p(cyl(0.40, 0.40, 0.07, 20), CREAM, { at: [0, 0.74, 0] }), p(new THREE.SphereGeometry(0.37, 20, 10, 0, 6.3, 0, 1.6), CREAM, { at: [0, 0.8, 0] }), p(ball(0.08, 1), "#fff", { at: [0, 1.2, 0], tint: 1 }), p(box(0.24, 0.3, 0.06, 0.03), INK, { at: [0, 0, 0.36] })],
  block: () => [p(box(0.66, 1.25, 0.62, 0.07), CREAM), p(box(0.76, 0.13, 0.72, 0.05), "#fff", { at: [0, 1.2, 0], tint: 1 }), p(box(0.3, 0.2, 0.26, 0.04), "#fff", { at: [0.1, 1.32, 0], tint: 0.8 }), p(box(0.72, 0.09, 0.16, 0.03), "#fff", { at: [0, 0.36, 0.36], tint: 1 }), p(box(0.2, 0.3, 0.05, 0.03), INK, { at: [0, 0, 0.31] }), ...[0.52, 0.86].flatMap((y) => [...windowAt(-0.16, y, 0.31), ...windowAt(0.16, y, 0.31), ...windowAt(0.33, y, 0, Math.PI / 2), ...windowAt(-0.33, y, 0, -Math.PI / 2)])],
  stack: () => [p(box(0.74, 0.58, 0.68, 0.08), "#fff", { tint: 1 }), p(box(0.6, 0.5, 0.56, 0.08), CREAM, { at: [0.05, 0.57, 0], turn: [0, 0.35, 0] }), p(new THREE.SphereGeometry(0.27, 16, 8, 0, 6.3, 0, 1.6), "#fff", { at: [0.05, 1.05, 0], tint: 1 }), ...windowAt(-0.17, 0.2, 0.34), ...windowAt(0.17, 0.2, 0.34), ...windowAt(0.37, 0.2, 0, Math.PI / 2), p(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), GLASS, { at: [0.15, 0.82, 0.27], turn: [Math.PI / 2, 0, -0.35], lit: 1 })],
  tall: () => [p(box(0.62, 1.3, 0.58, 0.06), "#fff", { tint: 0.95 }), p(box(0.48, 0.62, 0.46, 0.05), CREAM, { at: [0, 1.28, 0] }), p(box(0.54, 0.1, 0.52, 0.04), "#fff", { at: [0, 1.88, 0], tint: 1 }), p(rod(0.025, 0.2), INK, { at: [0.08, 1.95, 0] }), p(ball(0.07, 1), RASP, { at: [0.08, 2.2, 0] }), ...[0.34, 0.66, 0.98].flatMap((y) => [...windowAt(-0.14, y, 0.29, 0, 0.13, 0.15), ...windowAt(0.14, y, 0.28, 0, 0.13, 0.15), ...windowAt(0.3, y, 0, Math.PI / 2, 0.2, 0.15), ...windowAt(-0.3, y, 0, -Math.PI / 2, 0.2, 0.15)]), ...[1.38, 1.64].flatMap((y) => windowAt(0, y, 0.23, 0, 0.2, 0.14))],
  crate: () => [p(box(0.62, 0.62, 0.62, 0.04), "#E9AE74"), ...[0, 0.54].map((y) => p(box(0.68, 0.1, 0.68, 0.03), "#fff", { at: [0, y - 0.01, 0], tint: 1 })), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => p(box(0.1, 0.62, 0.1, 0.03), "#fff", { at: [x * 0.29, 0, z * 0.29], tint: 0.85 })), p(box(0.09, 0.66, 0.03, 0.01), WOOD, { at: [0.22, 0.07, 0.31], turn: [0, 0, 0.75] })],
  pile: () => [p(box(0.6, 0.5, 0.56, 0.05), "#fff", { at: [-0.16, 0, 0], turn: [0, 0.2, 0], tint: 1 }), p(box(0.5, 0.44, 0.5, 0.05), "#EDB880", { at: [0.36, 0, 0.08], turn: [0, -0.3, 0] }), p(box(0.5, 0.44, 0.48, 0.05), "#F4C58F", { at: [0.02, 0.49, 0.02], turn: [0, 0.5, 0.05] }), p(box(0.38, 0.34, 0.38, 0.05), "#fff", { at: [0.06, 0.92, 0.02], turn: [0, -0.2, -0.09], tint: 0.8 }), p(box(0.62, 0.06, 0.1, 0.02), CREAM, { at: [-0.16, 0.24, 0.27], turn: [0, 0.2, 0] })],
  tent: () => [p(new THREE.ConeGeometry(0.56, 0.72, 8, 1).toNonIndexed().translate(0, 0.36, 0), (x, y, z, i) => (Math.floor(i / 3) % 2 ? [CREAM, 0] : ["#fff", 1])), p(slab([[-0.13, 0], [0.13, 0], [0, 0.4]], 0.02, 0), INK, { at: [0, 0, 0.47], turn: [-0.62, 0, 0] }), p(rod(0.025, 0.36), WOOD, { at: [0, 0.66, 0] }), p(slab([[0, 0], [0.3, 0.1], [0, 0.2]], 0.02, 0.008), "#fff", { at: [0.02, 0.86, 0], tint: 1 })],
};
buildings.tent = ((make) => () => { const parts = make(); parts[0].geo.computeVertexNormals(); return parts; })(buildings.tent);

/* ---- things that grow, and small stuff lying around */
const nature = {
  tree: () => [p(rod(0.07, 0.4), WOOD2), p(lump(0.36, 3, 0.12, 1), LEAF, { at: [0, 0.72, 0] }), p(lump(0.25, 2, 0.12, 2), "#8ACB4B", { at: [0.2, 0.92, 0.12] }), p(lump(0.22, 2, 0.1, 3), "#4FA83B", { at: [-0.2, 0.58, 0.14] })],
  orchard: () => [p(rod(0.07, 0.34), WOOD2), p(lump(0.4, 3, 0.1, 4), "#7CC443", { at: [0, 0.7, 0] }), ...[[0.3, 0.7, 0.2], [-0.2, 0.62, 0.32], [0.05, 0.96, 0.28], [-0.33, 0.85, 0.02], [0.2, 0.6, -0.3], [0.02, 0.5, 0.38]].map((at) => p(ball(0.075, 1), RASP, { at }))],
  pine: () => [p(rod(0.06, 0.2), WOOD2), p(cone(0.4, 0.52, 14), PINE, { at: [0, 0.2, 0] }), p(cone(0.32, 0.46, 14), "#35AD74", { at: [0, 0.5, 0] }), p(cone(0.22, 0.42, 14), "#58C484", { at: [0, 0.8, 0] })],
  palm: () => [...[0, 1, 2, 3].map((i) => p(cyl(0.07 - i * 0.006, 0.085 - i * 0.006, 0.27, 9), i % 2 ? WOOD : "#B87245", { at: [i * i * 0.018, i * 0.25, 0], turn: [0, 0, -i * 0.07] })), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const g = new THREE.SphereGeometry(0.5, 10, 5).scale(1, 0.09, 0.27).translate(0.42, 0, 0), a = g.attributes.position; for (let k = 0; k < a.count; k++) a.setY(k, a.getY(k) - a.getX(k) ** 2 * 0.42); g.computeVertexNormals(); return p(g, i % 2 ? "#3FA84A" : "#6CC24A", { at: [0.17, 1.02 + (i % 2) * 0.04, 0], turn: [0, i * 0.9, 0.22] }); }), p(ball(0.08, 1), WOOD2, { at: [0.24, 0.95, 0.09] }), p(ball(0.08, 1), WOOD2, { at: [0.12, 0.95, 0.12] })],
  leafy: () => [0, 1, 2, 3, 4].map((i) => { const g = new THREE.SphereGeometry(0.5, 8, 6).scale(0.34, 1, 0.08).translate(0, 0.45, 0), a = g.attributes.position; for (let k = 0; k < a.count; k++) a.setZ(k, a.getZ(k) + a.getY(k) ** 2 * 0.5); g.computeVertexNormals(); return p(g, ["#2F9A48", "#58B843", "#3FA94E"][i % 3], { turn: [0, i * 1.26, 0], size: 0.8 }); }),
  cactus: () => [p(rod(0.16, 0.86), "#3FA66B", { at: [0, 0.08, 0] }), p(new THREE.TorusGeometry(0.2, 0.085, 8, 10, Math.PI / 2), "#3FA66B", { at: [0.18, 0.56, 0], turn: [0, 0, -Math.PI / 2] }), p(rod(0.085, 0.24), "#4DB87A", { at: [0.38, 0.56, 0] }), p(new THREE.TorusGeometry(0.17, 0.075, 8, 10, Math.PI / 2), "#3FA66B", { at: [-0.17, 0.42, 0], turn: [0, 0, Math.PI] }), p(rod(0.075, 0.2), "#4DB87A", { at: [-0.34, 0.42, 0] }), p(lump(0.1, 1, 0.1, 1), "#FF5C8A", { at: [0.02, 1.13, 0] }), p(ball(0.05, 1), SUN, { at: [0.38, 0.93, 0] })],
  barrel: () => [p(new THREE.SphereGeometry(0.3, 16, 10).scale(1, 0.85, 1), (x, y, z) => (Math.sin(Math.atan2(x, z) * 8) > 0 ? "#4DB87A" : "#2F935C"), { at: [0, 0.2, 0] }), p(lump(0.12, 1, 0.1, 2), "#FF7FA5", { at: [0, 0.47, 0] })],
  bone: () => [p(lump(0.3, 2, 0.14, 5), "#E08A55", { at: [0, 0.13, 0], size: [1.2, 0.8, 0.9] }), p(lump(0.18, 2, 0.14, 6), "#F0A36B", { at: [0.28, 0.08, 0.12] })],
  scoop: () => [p(lathe([[0.5, -0.05], [0.52, 0.1], [0.4, 0.4], [0.22, 0.72], [0.04, 0.95], [0, 0.96]], 18), "#fff", { tint: 1 }), p(lathe([[0.36, 0.40], [0.40, 0.43], [0.33, 0.58], [0.21, 0.8], [0.05, 1.0], [0, 1.01]], 18), CREAM), p(ball(0.1, 2), RASP, { at: [0, 1.06, 0] })],
  wafer: () => [p(box(0.17, 0.95, 0.17, 0.03), "#E9A860", { turn: [0.1, 0.3, 0.14] }), p(box(0.19, 0.06, 0.19, 0.02), "#C77E3E", { at: [-0.04, 0.3, 0.03], turn: [0.1, 0.3, 0.14] }), p(box(0.19, 0.06, 0.19, 0.02), "#C77E3E", { at: [-0.08, 0.6, 0.06], turn: [0.1, 0.3, 0.14] })],
  lolly: () => [p(rod(0.035, 0.6), CREAM), p(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 22), (x, y) => (Math.sin(Math.atan2(x, y - 0.8) * 3 + Math.hypot(x, y - 0.8) * 16) > 0 ? ["#fff", 1] : [CREAM, 0]), { at: [0, 0.8, 0], turn: [Math.PI / 2, 0, 0] })],
  lamp: () => [p(cyl(0.1, 0.12, 0.08, 10), INK), p(rod(0.035, 0.78), INK), p(ball(0.12, 2), "#FFE9B0", { at: [0, 0.94, 0], lit: 1 }), p(cone(0.13, 0.1, 10), INK, { at: [0, 1.01, 0] })],
  topiary: () => [p(cyl(0.16, 0.12, 0.2, 12), "#E77B4F"), p(rod(0.04, 0.28), WOOD2, { at: [0, 0.18, 0] }), p(ball(0.22, 3), "#58B843", { at: [0, 0.6, 0] }), p(ball(0.14, 2), "#7CC94B", { at: [0, 0.88, 0] })],
  bush: () => [p(lump(0.26, 2, 0.12, 7), "#5DB643", { at: [0, 0.14, 0] }), p(lump(0.2, 2, 0.12, 8), "#7DC94B", { at: [0.24, 0.1, 0.06] }), p(lump(0.17, 2, 0.12, 9), "#4AA53F", { at: [-0.2, 0.08, 0.1] })],
  flower: () => [p(new THREE.CylinderGeometry(0.02, 0.026, 0.4, 5).translate(0, 0.2, 0), "#4FA83B"), ...[0, 1, 2, 3, 4].map((i) => p(ball(0.1, 0), "#fff", { at: [Math.cos(i * 1.257) * 0.11, 0.4 + Math.sin(i * 1.257) * 0.03, Math.sin(i * 1.257) * 0.11], tint: 1, size: [1, 0.6, 1] })), p(ball(0.08, 1), SUN, { at: [0, 0.44, 0] })],
  grass: () => [-0.5, -0.2, 0.1, 0.4, 0.7].map((a, i) => p(new THREE.ConeGeometry(0.06, 0.34 + (i % 2) * 0.12, 5).translate(0, 0.16, 0), i % 2 ? "#8BD04E" : "#57AE3E", { at: [a * 0.24, 0, (i % 2) * 0.09 - 0.04], turn: [((i % 3) - 1) * 0.25, 0, -a * 0.6] })),
  rock: () => [p(lump(0.2, 1, 0.2, 3), STONE, { at: [0, 0.06, 0], size: [1.2, 0.75, 1] }), p(lump(0.12, 1, 0.2, 5), "#D9BFAE", { at: [0.2, 0.03, 0.08] })],
  mushroom: () => [p(cyl(0.08, 0.11, 0.26, 10), CREAM), p(new THREE.SphereGeometry(0.24, 16, 7, 0, 6.3, 0, 1.65), "#fff", { at: [0, 0.2, 0], tint: 1 }), ...[[0.1, 0.4, 0.09], [-0.1, 0.38, 0.12], [0.02, 0.36, -0.17], [-0.03, 0.44, 0]].map((at) => p(ball(0.04, 1), CREAM, { at }))],
  sheep: () => [p(lump(0.24, 2, 0.16, 6), "#FFF8EC", { at: [0, 0.32, 0], size: [1, 0.9, 1.25] }), p(ball(0.12, 2), INK, { at: [0, 0.42, 0.3], size: [0.85, 1, 1.1] }), p(ball(0.1, 1), "#FFF8EC", { at: [0, 0.54, 0.24] }), ...[[-0.1, 0.13], [0.1, 0.13], [-0.1, -0.15], [0.1, -0.15]].map(([x, z]) => p(rod(0.035, 0.14), INK, { at: [x, 0, z] }))],
  fence: () => [-0.32, 0, 0.32].map((x) => p(box(0.09, 0.32, 0.06, 0.03), CREAM, { at: [x, 0, 0] })).concat([0.09, 0.21].map((y) => p(box(0.86, 0.05, 0.04, 0.02), CREAM, { at: [0, y, -0.03] }))),
  car: () => [p(box(0.34, 0.17, 0.62, 0.07), "#fff", { at: [0, 0.07, 0], tint: 1 }), p(box(0.28, 0.17, 0.3, 0.06), CREAM, { at: [0, 0.21, -0.04] }), p(box(0.3, 0.1, 0.22, 0.03), GLASS, { at: [0, 0.23, -0.04], lit: 1 }), ...[[-0.17, 0.19], [0.17, 0.19], [-0.17, -0.19], [0.17, -0.19]].map(([x, z]) => p(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 12), INK, { at: [x, 0.08, z], turn: [0, 0, Math.PI / 2] }))],
  pad: () => [p(new THREE.CylinderGeometry(0.5, 0.56, 0.12, 28).translate(0, 0.05, 0), "#fff", { tint: 1 }), p(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 28).translate(0, 0.115, 0), CREAM), p(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 28).translate(0, 0.122, 0), "#fff", { tint: 1 })],
};

/* ---- what files fly in. All of them point up. */
const fin = (tint = 1) => [0, 1, 2, 3].map((i) => p(slab([[0.16, 0.34], [0.2, 0.05], [0.42, -0.08], [0.43, 0.1], [0.3, 0.42]], 0.05, 0.025), "#fff", { turn: [0, (i * Math.PI) / 2 + 0.78, 0], tint }));
const porthole = (y, z) => [p(new THREE.TorusGeometry(0.1, 0.035, 8, 18), SUN, { at: [0, y, z] }), p(new THREE.SphereGeometry(0.1, 14, 8).scale(1, 1, 0.4), GLASS, { at: [0, y, z], lit: 1 })];
const crafts = {
  rocket: () => [p(lathe([[0.17, 0.07], [0.25, 0.2], [0.31, 0.5], [0.27, 0.82], [0.19, 1.0]], 24), CREAM), p(lathe([[0.2, 0.96], [0.16, 1.07], [0.08, 1.2], [0.015, 1.28], [0, 1.28]], 24), "#fff", { tint: 1 }), p(lathe([[0.3, 0.36], [0.32, 0.4], [0.32, 0.46], [0.31, 0.5]], 24), "#fff", { tint: 1 }), ...fin(), p(cyl(0.13, 0.19, 0.11, 16), INK), ...porthole(0.7, 0.275), ...porthole(0.7, 0.275).map((o) => ({ ...o, geo: o.geo.clone().rotateY(Math.PI) }))],
  balloon: () => [p(lathe([[0, 1.62], [0.2, 1.58], [0.42, 1.38], [0.47, 1.12], [0.34, 0.8], [0.16, 0.58], [0.12, 0.55]].reverse(), 32), (x, y, z) => { const k = Math.floor(((Math.atan2(x, z) + Math.PI) / (Math.PI * 2)) * 8 + 0.01) % 2; return Math.abs(y - 1.1) < 0.05 ? [SUN, 0] : k ? ["#fff", 1] : [CREAM, 0]; }), p(cyl(0.15, 0.12, 0.2, 14), WOOD), p(new THREE.TorusGeometry(0.15, 0.028, 8, 18), WOOD2, { at: [0, 0.2, 0], turn: [Math.PI / 2, 0, 0] }), ...[0, 1, 2, 3].map((i) => p(cyl(0.01, 0.01, 0.4, 5), INK, { at: [Math.cos(i * 1.57 + 0.78) * 0.13, 0.19, Math.sin(i * 1.57 + 0.78) * 0.13] }))],
  dart: () => { const t = (a, b, c) => [...a, ...b, ...c, ...a, ...c, ...b]; const make = (tris) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals(); return g; }; const nose = [0, 1.25, 0], l = [-0.52, 0.06, 0.1], r = [0.52, 0.06, 0.1], il = [-0.09, 0.02, 0.12], ir = [0.09, 0.02, 0.12], k = [0, 0.1, -0.26], ml = [-0.31, 0.04, 0.11], mr = [0.31, 0.04, 0.11]; return [p(make([t(nose, ml, il), t(nose, mr, ir)]), "#FFFFFF"), p(make([t(nose, l, ml), t(nose, r, mr)]), "#fff", { tint: 1 }), p(make([t(nose, il, k), t(nose, ir, k)]), "#F3DCC8")]; },
  twin: () => [p(lathe([[0.13, 0.06], [0.17, 0.2], [0.18, 0.7], [0.17, 1.05], [0.12, 1.25], [0.02, 1.44], [0, 1.44]], 20), (x, y) => (y > 1.08 || (y > 0.5 && y < 0.66) ? ["#fff", 1] : [CREAM, 0])), ...[-1, 1].flatMap((s) => [p(lathe([[0.09, 0.02], [0.115, 0.12], [0.115, 0.5], [0.07, 0.68], [0, 0.76]], 16), "#fff", { at: [s * 0.27, 0, 0], tint: 1 }), p(cyl(0.07, 0.1, 0.07, 12), INK, { at: [s * 0.27, -0.03, 0] }), p(box(0.2, 0.08, 0.06, 0.02), SUN, { at: [s * 0.16, 0.24, 0] })]), p(cyl(0.09, 0.14, 0.08, 14), INK), ...porthole(0.86, 0.155)],
  bunch: () => [p(box(0.36, 0.32, 0.36, 0.04), "#E9AE74"), p(box(0.4, 0.07, 0.4, 0.02), "#fff", { at: [0, 0.27, 0], tint: 1 }), ...[[0, 1.35, 0, 1], [-0.24, 1.1, 0.08, 0], [0.25, 1.08, 0.05, 0.75], [0.02, 1.06, 0.26, 1], [-0.02, 1.12, -0.26, 0], [-0.2, 1.42, -0.1, 0.8], [0.2, 1.4, -0.08, 0]].flatMap(([x, y, z, t], i) => { const len = Math.hypot(x, y - 0.5, z), g = cyl(0.007, 0.007, len, 4); M.makeRotationFromQuaternion(Q.setFromUnitVectors(V.set(0, 1, 0), S.set(x, y - 0.5, z).normalize())); g.applyMatrix4(M).translate(0, 0.3, 0); return [p(lathe([[0, -0.2], [0.09, -0.15], [0.185, 0.02], [0.15, 0.16], [0, 0.22]], 16), t ? "#fff" : [CREAM, SUN][i % 2], { at: [x, y, z], tint: t }), p(g, INK)]; })],
  gyro: () => [p(lathe([[0, 0.08], [0.2, 0.12], [0.29, 0.34], [0.24, 0.58], [0.1, 0.7], [0, 0.72]], 22), "#fff", { tint: 1 }), p(new THREE.SphereGeometry(0.22, 16, 12).scale(1, 1, 0.8), GLASS, { at: [0, 0.42, 0.13], lit: 1 }), p(rod(0.03, 0.3), INK, { at: [0, 0.68, 0] }), p(ball(0.06, 1), SUN, { at: [0, 1.02, 0], move: 1 }), ...[0, 1, 2].map((i) => p(box(0.56, 0.03, 0.13, 0.012), CREAM, { at: [Math.cos(i * 2.09) * 0.3, 0.98, -Math.sin(i * 2.09) * 0.3], turn: [0.12, i * 2.09, 0], move: 1 })), p(cyl(0.05, 0.08, 0.5, 10), CREAM, { at: [0, 0.4, -0.2], turn: [-1.35, 0, 0] }), p(slab([[-0.02, 0], [0.16, 0.02], [0.1, 0.26], [-0.02, 0.24]], 0.04, 0.02), "#fff", { at: [0, 0.44, -0.62], turn: [0, Math.PI / 2, 0], tint: 1 }), ...[-1, 1].map((s) => p(rod(0.03, 0.5), INK, { at: [s * 0.17, 0.02, -0.25], turn: [Math.PI / 2, 0, 0] })), ...[-1, 1].map((s) => p(rod(0.022, 0.14), INK, { at: [s * 0.17, 0.02, 0.05] }))],
  plane: () => [p(lathe([[0.03, 0], [0.1, 0.2], [0.19, 0.62], [0.2, 0.95], [0.15, 1.14], [0, 1.18]], 20), RASP), p(slab([[-0.78, -0.13], [0.78, -0.13], [0.84, 0], [0.78, 0.13], [-0.78, 0.13], [-0.84, 0]], 0.045, 0.02), CREAM, { at: [0, 0.8, 0.19] }), p(slab([[-0.7, -0.12], [0.7, -0.12], [0.76, 0], [0.7, 0.12], [-0.7, 0.12], [-0.76, 0]], 0.045, 0.02), CREAM, { at: [0, 0.76, -0.17] }), ...[-0.55, 0.55].map((x) => p(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), INK, { at: [x, 0.78, 0.01], turn: [Math.PI / 2, 0, 0] })), p(slab([[-0.3, -0.07], [0.3, -0.07], [0.26, 0.09], [-0.26, 0.09]], 0.035, 0.02), CREAM, { at: [0, 0.1, 0] }), p(slab([[0, -0.06], [0.25, -0.04], [0.23, 0.1], [0.02, 0.2]], 0.035, 0.02), SUN, { at: [0, 0.07, 0.02], turn: [0, -Math.PI / 2, 0] }), p(ball(0.075, 2), SUN, { at: [0, 1.2, 0], move: 1 }), ...[0, 1].map((i) => p(box(0.34, 0.03, 0.085, 0.012), INK, { at: [i ? 0.18 : -0.18, 1.19, 0], move: 1 })), p(ball(0.105, 2), CREAM, { at: [0, 0.66, 0.24] }), p(new THREE.SphereGeometry(0.108, 14, 8, 0, 6.3, 0, 1.4), INK, { at: [0, 0.665, 0.245], turn: [0.4, 0, 0] })],
};

/* ---- smoke, birds, flags, confetti */
const bits = {
  puff: () => [p(lump(1, 3, 0.09, 2), "#fff", { tint: 1, lit: 2 })],
  bead: () => [p(new THREE.CapsuleGeometry(0.5, 0.9, 4, 10), "#fff", { tint: 1 })],
  bird: () => [p(ball(0.13, 2), "#fff", { size: [0.8, 0.8, 1.7], tint: 1 }), p(new THREE.ConeGeometry(0.05, 0.13, 6), SUN, { at: [0, 0, 0.27], turn: [Math.PI / 2, 0, 0] }), ...[-1, 1].map((s) => { const g = new THREE.SphereGeometry(0.3, 10, 4).scale(1, 0.1, 0.42).translate(s * 0.3, 0, -0.02); return p(g, "#fff", { tint: 1, move: 2 }); }), p(box(0.12, 0.03, 0.2, 0.01), "#fff", { at: [0, 0, -0.28], tint: 0.8 })],
  pennant: () => [p(slab([[-0.42, 0], [0.42, 0], [0, -0.95]], 0.03, 0.02), "#fff", { tint: 1, move: 3 }), p(slab([[-0.42, 0.02], [0.42, 0.02], [0.42, -0.1], [-0.42, -0.1]], 0.05, 0.02), CREAM, { move: 3 })],
  confetti: () => [p(new THREE.BoxGeometry(1, 0.14, 0.6), "#fff", { tint: 1 })],
  star: () => [p(slab(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.44 : 1, a = (i * Math.PI) / 5; return [Math.sin(a) * r, Math.cos(a) * r]; }), 0.2, 0.12), "#FFE59A", { lit: 0 })],
  moon: () => { const s = new THREE.Shape(); s.absarc(0, 0, 1, 0.914, Math.PI * 2 - 0.914, false); s.absarc(0.5, 0, 0.8, Math.PI * 2 - 1.433, 1.433, true); return [p(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, -0.1), "#FFE59A")]; },
  blimp: () => [...[[0, 0.948, RASP], [0.948, 0.115, SUN], [1.063, 1.0156, CREAM], [2.0786, 0.115, SUN], [2.1936, 0.948, RASP]].map(([from, long, color]) => p(new THREE.SphereGeometry(1, 44, 10, 0, Math.PI * 2, from, long).scale(1.5, 0.72, 0.72), color)), ...[[0, 1], [Math.PI / 2, 1], [Math.PI, 1], [-Math.PI / 2, 1]].map(([a]) => p(slab([[0, 0.12], [0.5, 0.3], [0.62, 0.74], [0.3, 0.74], [-0.1, 0.42]], 0.06, 0.03), RASP, { at: [-1.02, 0, 0], turn: [a, Math.PI, 0] })), p(box(0.62, 0.24, 0.32, 0.1), WOOD, { at: [0.12, -0.98, 0] }), p(box(0.5, 0.09, 0.34, 0.03), GLASS, { at: [0.14, -0.87, 0], lit: 1 }), p(ball(0.07, 1), SUN, { at: [1.52, 0, 0] })],
  hoop: () => [p(new THREE.TorusGeometry(1, 0.011, 8, 120).rotateX(Math.PI / 2), "#fff", { tint: 1 })],
  cherry: () => [p(ball(0.5, 3), RASP)],
};

/* ---- clouds: a few soft balls melted into one shape */
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };
function cloud(balls, detail) {
  const g = ball(1, detail), a = g.attributes.position, n = g.attributes.normal, d = new THREE.Vector3(), q = new THREE.Vector3();
  const far = (v) => { let r = 9; for (const [x, y, z, s] of balls) r = melt(r, Math.hypot(v.x - x, (v.y - y) * 1.04, v.z - z) - s, 0.15); return melt(r, 9, 0.1) + Math.max(0, -v.y - 0.12) * 1.1; };
  for (let i = 0; i < a.count; i++) {
    d.fromBufferAttribute(a, i).normalize(); let t = 3.4;
    for (let k = 0; k < 40; k++) { const s = far(q.copy(d).multiplyScalar(t)); if (s < 0.002) break; t -= s * 0.8; if (t < 0.05) { t = 0.05; break; } }
    q.copy(d).multiplyScalar(t); a.setXYZ(i, q.x, q.y, q.z);
    const e = 0.012, f = far(q); n.setXYZ(i, far(d.copy(q).setX(q.x + e)) - f, far(d.copy(q).setY(q.y + e)) - f, far(d.copy(q).setZ(q.z + e)) - f);
    d.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, d.x, d.y, d.z);
  }
  return [p(g, (x, y) => (y < -0.05 ? "#FFE9DC" : "#FFFAF0"), { lit: 2 })];
}
const clouds = {
  cloudA: () => cloud([[0, 0.14, 0, 0.5], [-0.62, 0.02, 0.1, 0.4], [0.62, 0.06, 0.05, 0.42], [0.3, 0.5, 0.05, 0.38], [-0.28, 0.42, 0.12, 0.36], [1.08, -0.02, 0.05, 0.3], [-1.06, -0.04, 0.05, 0.27], [0.05, 0.05, 0.42, 0.34], [0.78, 0.36, -0.05, 0.27], [-0.5, 0.28, 0.3, 0.2], [0.42, 0.06, 0.42, 0.26], [0.02, 0.72, 0, 0.24]], 19),
  cloudB: () => cloud([[0, 0.02, 0, 0.42], [-0.46, 0.2, 0, 0.36], [0.46, 0.22, 0.05, 0.42], [0.88, 0, 0.1, 0.32], [-0.9, -0.02, 0, 0.3], [0.08, 0.46, -0.05, 0.3], [-0.2, 0.05, 0.36, 0.28], [0.66, 0.52, 0, 0.22], [0.3, 0.05, 0.36, 0.24], [-0.62, 0.0, 0.26, 0.22]], 17),
  cloudC: () => cloud([[0, 0.08, 0, 0.42], [0.5, 0, 0.05, 0.33], [-0.46, 0, 0.05, 0.34], [0.14, 0.42, 0, 0.3], [0.25, 0, 0.3, 0.28], [-0.24, 0.3, 0.1, 0.24]], 13),
};

export const KINDS = { ...buildings, ...nature, ...crafts, ...bits, ...clouds };
export const BUILDINGS = ["cottage", "tower", "silo", "block", "stack"];
export const CRAFTS = ["rocket", "balloon", "dart", "twin", "bunch", "gyro"];
export const build = (kind) => glue(KINDS[kind]());

/* ---- a round world: a ball with gentle hills. rise() says how high the ground is in any direction. */
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
const noise = new ImprovedNoise();
export function world(detail, bumps, seed) {
  const rise = (d) => 1 + bumps * (noise.noise(d.x * 1.7 + seed, d.y * 1.7, d.z * 1.7) + 0.45 * noise.noise(d.x * 4 + seed, d.y * 4 + 9, d.z * 4));
  const g = ball(1, detail), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { V.fromBufferAttribute(a, i).normalize(); const r = rise(V); a.setXYZ(i, V.x * r, V.y * r, V.z * r); }
  g.computeVertexNormals();
  return { geometry: g, rise };
}
// Points spread over a ball so that the first few are always far apart, however many you use.
export function spots(n, seed) {
  let s = seed * 7919 + 13; const random = () => ((s = (s * 16807) % 2147483647) / 2147483647), out = [];
  const any = () => { const z = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - z * z); return new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a)); };
  while (out.length < n) { let best, far = -1; for (let i = 0; i < 26; i++) { const v = any(); let near = 9; for (const o of out) near = Math.min(near, v.distanceToSquared(o)); if (near > far) { far = near; best = v; } } out.push(best); }
  return out;
}
