// The toy box: colors, springs, merged geometry, printed signs and belt paths. Everything in the airport is made from these.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const INK = {
  sky: "#8fd3ee", sky2: "#5fb7dc", apron: "#58aacd", floor: "#d3ebec", yellow: "#ffc425", tomato: "#e5432d", navy: "#17305c", night: "#0e2145",
  cream: "#fff4df", tan: "#c98d55", wood: "#a9683a", brass: "#efbf55", grass: "#7dbb5c", leaf: "#2f8f5b", steel: "#a9c3d2", belt: "#2a4270",
};
export const GROUP = { orange: "#f7842a", green: "#2fae6c", blue: "#3b86dc", pink: "#f0719f", gold: "#e8ab1c" };
export const BAGS = ["#e5432d", "#1f9a94", "#ffc425", "#3b86dc", "#f28fb0", "#4c9f5a", "#7a58b5", "#f7842a", "#9fd4e8", "#e8637c"];

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (x, a = 0, b = 1) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const near = (a, b, rate, dt) => lerp(b, a, Math.exp(-rate * dt)); // move a toward b, same speed at any frame rate
export const seeded = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };

export class Spring {
  constructor(at = 0, pull = 180, drag = 16) { this.x = at; this.to = at; this.v = 0; this.pull = pull; this.drag = drag; }
  step(dt) { if (calm) { this.x = this.to; this.v = 0; return this.x; } for (let i = 0; i < 2; i++) { this.v += ((this.to - this.x) * this.pull - this.v * this.drag) * dt * 0.5; this.x += this.v * dt * 0.5; } return this.x; }
  set(x) { this.x = this.to = x; this.v = 0; }
  kick(v) { if (!calm) this.v += v; }
}

/* ---- one material for every painted toy, with the colors in the geometry */

export function paint(options = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0, envMapIntensity: 0.55, ...options });
  mat.sleep = { value: 0 }; // 1 drains the color out, for things that are switched off
  mat.onBeforeCompile = (s) => {
    s.uniforms.sleep = mat.sleep; s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float sleep;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, ( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) * 0.75 + 0.03 ) * vec3( 0.72, 0.9, 1.15 ), sleep );");
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aBody;")
      .replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = mix( color.rgb, color.rgb * instanceColor.rgb, aBody );\n#endif");
  };
  return mat;
}
export const toy = paint();

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4();
const kept = new Map(), keep = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
export class Parts {
  list = [];
  add(geo, color, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], body = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const key of Object.keys(g.attributes)) if (key !== "position" && key !== "normal") g.deleteAttribute(key);
    g.applyMatrix4(_m.compose(_p.set(...at), _q.setFromEuler(_e.set(...turn)), _s.set(...size)));
    const n = g.attributes.position.count, tint = new Float32Array(n * 3), mine = new Float32Array(n).fill(body);
    _c.set(color); for (let i = 0; i < n; i++) _c.toArray(tint, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(tint, 3)); g.setAttribute("aBody", new THREE.BufferAttribute(mine, 1));
    g.morphAttributes = {}; this.list.push(g); return this;
  }
  box(w, h, d, color, at, { r = 0.06, turn, body } = {}) { const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01); return this.add(keep(`b${w},${h},${d},${rr}`, () => new RoundedBoxGeometry(w, h, d, rr < 0.03 ? 1 : 3, rr)), color, at, turn, undefined, body); }
  cyl(top, low, h, color, at, { turn, seg = 24, body } = {}) { return this.add(keep(`c${top},${low},${h},${seg}`, () => new THREE.CylinderGeometry(top, low, h, seg)), color, at, turn, undefined, body); }
  ball(r, color, at, { size, body } = {}) { return this.add(keep(`s${r}`, () => new THREE.SphereGeometry(r, 20, 14)), color, at, undefined, size, body); }
  ring(r, tube, color, at, { turn, arc = Math.PI * 2, body } = {}) { return this.add(keep(`t${r},${tube},${arc}`, () => new THREE.TorusGeometry(r, tube, 10, 28, arc)), color, at, turn, undefined, body); }
  slab(shape, deep, color, at, { turn, body, bevel = 0.03 } = {}) { return this.add(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }), color, at, turn, undefined, body); }
  flat(shape, color, y) { return this.add(new THREE.ShapeGeometry(shape, 28), color, [0, y, 0], [-Math.PI / 2, 0, 0]); } // painted on the ground: shape y is -z
  geo() { const g = mergeGeometries(this.list); this.list = []; return g; }
  mesh(mat = toy, { cast = true, take = true } = {}) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = take; return m; }
}

/* ---- words printed on things. Drawn on a canvas, then stuck on a flat mesh. */

export const FONT = "Outfit, system-ui, sans-serif";
export function print(w, h, draw, { dpi = 110, lit = true, clear = false, cast = false } = {}) {
  const canvas = document.createElement("canvas"); canvas.width = Math.ceil(w * dpi); canvas.height = Math.ceil(h * dpi);
  const pen = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mat = lit ? new THREE.MeshStandardMaterial({ map, transparent: clear, depthWrite: !clear || cast, roughness: 0.6, envMapIntensity: 0.4 }) : new THREE.MeshBasicMaterial({ map, transparent: clear, depthWrite: !clear });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.receiveShadow = lit; mesh.castShadow = cast; let last;
  mesh.redraw = (...about) => { const key = JSON.stringify(about); if (key === last) return; last = key; pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height); pen.scale(dpi, dpi); draw(pen, w, h, ...about); map.needsUpdate = true; };
  return mesh;
}
export function fit(pen, text, size, wide, weight = 600) { do pen.font = `${weight} ${size}px ${FONT}`; while (pen.measureText(text).width > wide && (size *= 0.95) > 0.05); return size; }
export function twoLines(name) { // split a name in the most even place
  const words = name.split(" "); if (words.length === 1) return [name];
  let best = [name], most = Infinity;
  for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), long = Math.max(a.length, b.length); if (long < most) { most = long; best = [a, b]; } }
  return best;
}
export const round = (pen, x, y, w, h, r) => { pen.beginPath(); pen.roundRect(x, y, w, h, r); };

/* ---- belts: a path with round corners, and strips swept along it */

export class Path {
  constructor(points, { closed = false, step = 0.12 } = {}) { // points: [x, z, corner radius, height]
    const raw = []; const put = (x, z, y) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-4) raw.push([x, z, y]); };
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const [x, z, r = 0, y = 0.9] = points[i];
      if (!r || (!closed && (i === 0 || i === n - 1))) { put(x, z, y); continue; }
      const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
      let ax = a[0] - x, az = a[1] - z, bx = b[0] - x, bz = b[1] - z; const al = Math.hypot(ax, az), bl = Math.hypot(bx, bz); ax /= al; az /= al; bx /= bl; bz /= bl;
      const half = Math.acos(clamp(ax * bx + az * bz, -1, 1)) / 2, t = Math.min(r / Math.tan(half), al * 0.5, bl * 0.5), rr = t * Math.tan(half);
      let mx = ax + bx, mz = az + bz; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      const cx = x + mx * rr / Math.sin(half), cz = z + mz * rr / Math.sin(half);
      let from = Math.atan2(z + az * t - cz, x + ax * t - cx), to = Math.atan2(z + bz * t - cz, x + bx * t - cx); while (to - from > Math.PI) to -= Math.PI * 2; while (from - to > Math.PI) to += Math.PI * 2;
      for (let k = 0; k <= 20; k++) { const w = lerp(from, to, k / 20); put(cx + Math.cos(w) * rr, cz + Math.sin(w) * rr, y); }
    }
    if (closed) put(raw[0][0], raw[0][1], raw[0][2]);
    let len = 0; const at = [0]; for (let i = 1; i < raw.length; i++) at.push(len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    this.len = len; this.closed = closed; this.count = Math.max(2, Math.round(len / step)); this.step = len / this.count; this.data = new Float32Array((this.count + 1) * 3);
    for (let i = 0, j = 0; i <= this.count; i++) { const s = i * this.step; while (j < raw.length - 2 && at[j + 1] < s) j++; const k = clamp((s - at[j]) / (at[j + 1] - at[j] || 1)); for (let c = 0; c < 3; c++) this.data[i * 3 + c] = lerp(raw[j][c], raw[j + 1][c], k); }
  }
  at(s, out = {}) {
    if (this.closed) s = ((s % this.len) + this.len) % this.len;
    const f = clamp(s / this.step, 0, this.count - 1e-4), i = Math.floor(f), k = f - i, d = this.data, a = i * 3, b = a + 3;
    out.x = lerp(d[a], d[b], k); out.z = lerp(d[a + 1], d[b + 1], k); out.y = lerp(d[a + 2], d[b + 2], k);
    const dx = d[b] - d[a], dz = d[b + 1] - d[a + 1], l = Math.hypot(dx, dz) || 1; out.tx = dx / l; out.tz = dz / l; if (s > this.len && !this.closed) { out.x += out.tx * (s - this.len); out.z += out.tz * (s - this.len); }
    return out;
  }
  sweep(profile) { // profile: [sideways, up] points, joined in order with hard edges
    const pos = [], uv = [], idx = [], p = {}; let base = 0;
    for (let e = 0; e < profile.length - 1; e++) {
      for (let i = 0; i <= this.count; i++) { this.at(i * this.step, p); if (this.closed && i === this.count) this.at(0, p); for (const k of [0, 1]) { const [o, u] = profile[e + k]; pos.push(p.x - p.tz * o, p.y + u, p.z + p.tx * o); uv.push(i * this.step, k); } }
      for (let i = 0; i < this.count; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      base += (this.count + 1) * 2;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
}

let slats;
function slatMap() {
  if (slats) return slats; const c = document.createElement("canvas"); c.width = 256; c.height = 128; const p = c.getContext("2d");
  p.fillStyle = "#2c4778"; p.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 4; i++) { p.fillStyle = "#1d3361"; p.fillRect(i * 64, 0, 7, 128); p.fillStyle = "#3b5a90"; p.fillRect(i * 64 + 7, 0, 5, 128); }
  p.strokeStyle = "#ffc425"; p.lineWidth = 9; p.lineCap = p.lineJoin = "round"; p.beginPath(); p.moveTo(26, 46); p.lineTo(44, 64); p.lineTo(26, 82); p.stroke();
  return (slats = c);
}
export class Belt {
  constructor(path, wide = 1.3, every = 2.4) {
    this.path = path; this.speed = 0; this.moved = 0; this.every = every;
    const map = new THREE.CanvasTexture(slatMap()); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / every, 1); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; this.map = map;
    this.mesh = new THREE.Mesh(path.sweep([[-wide / 2, 0], [wide / 2, 0]]), new THREE.MeshStandardMaterial({ map, roughness: 0.65, envMapIntensity: 0.4 })); this.mesh.receiveShadow = true;
  }
  static frame(parts, path, wide, color = INK.yellow, legs = true) {
    const w = wide / 2;
    for (const s of [-1, 1]) { const a = s * (w - 0.02), b = s * (w + 0.13), pts = [[a, -0.05], [a, 0.13], [b, 0.13], [b, -0.26], [a, -0.26]]; parts.add(path.sweep(s > 0 ? pts : pts.reverse()), color); }
    if (!legs) return; const p = {}; const n = Math.max(1, Math.round(path.len / 2.2));
    for (let i = 0; i < n; i++) { path.at((i + 0.5) * path.len / n, p); for (const s of [-1, 1]) parts.cyl(0.07, 0.07, p.y - 0.1, INK.steel, [p.x - p.tz * w * s, (p.y - 0.1) / 2, p.z + p.tx * w * s], { seg: 10 }); }
  }
  run(dt) { if (!calm) { this.moved += this.speed * dt; this.map.offset.x = -(this.moved / this.every) % 1; } }
}
