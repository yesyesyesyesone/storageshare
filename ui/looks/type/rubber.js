// Rubber letters. Takes real letter outlines and fits them into any box without fattening or thinning the strokes:
// the parts of a letter that are strokes keep their thickness, and only the parts between them stretch.
import RAW from "./glyphs.js";

const BINS = 30, LONG = 170; // slices per letter, and the longest straight piece before it's split so it can bend
const SIT = new Set([..."-–—.,'\"‘’“”•…·:;*+=~^`´¨¯°"]); // marks that keep their own height instead of filling the box
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = new Map();

/** Every segment becomes a curve, so one loop can draw everything. Points go: start, then (halfway along, end) for each curve. */
function parse([shape, ...weights]) {
  const cells = weights.map((w) => w.split(" ").map((n) => parseInt(n, 36)));
  const starts = [], out = [[], [], []];
  let at = 0, count = 0;
  const line = (from, to) => {
    const len = Math.max(...cells.map((c) => Math.hypot(c[to] - c[from], c[to + 1] - c[from + 1]))), n = Math.max(1, Math.ceil(len / LONG));
    if (!len) return;
    for (let i = 0; i < n; i++) { count += 2; cells.forEach((c, m) => { for (const t of [(i + 0.5) / n, (i + 1) / n]) out[m].push(c[from] + (c[to] - c[from]) * t, c[from + 1] + (c[to + 1] - c[from + 1]) * t); }); }
  };
  let home = 0, last = 0;
  for (const op of shape) {
    if (op === "M") { starts.push(count); home = last = at; cells.forEach((c, m) => out[m].push(c[at], c[at + 1])); count++; at += 2; }
    else if (op === "L") { line(last, at); last = at; at += 2; }
    else if (op === "Q") {
      const n = Math.hypot(cells[2][at + 2] - cells[2][last], cells[2][at + 3] - cells[2][last + 1]) > 110 ? 2 : 1;
      cells.forEach((c, m) => { for (let i = 1; i <= n * 2; i++) { const t = i / (n * 2), r = 1 - t; for (const o of [0, 1]) out[m].push(r * r * c[last + o] + 2 * r * t * c[at + o] + t * t * c[at + 2 + o]); } });
      count += n * 2; last = at + 2; at += 4;
    }
    else line(last, home);
  }
  starts.push(count);
  return { starts: Int16Array.from(starts), count, masters: out.map((o) => Float32Array.from(o)) };
}

/** Flat polygons of one weight, for measuring. */
function polygons(shape, pts) {
  const all = [];
  for (let c = 0; c + 1 < shape.starts.length; c++) {
    const from = shape.starts[c], to = shape.starts[c + 1], poly = [[pts[from * 2], pts[from * 2 + 1]]];
    for (let i = from + 1; i < to; i += 2) {
      poly.push([pts[i * 2], pts[i * 2 + 1]], [pts[i * 2 + 2], pts[i * 2 + 3]]);
    }
    all.push(poly);
  }
  return all;
}

/** How stroke-like each slice is, 0 to 1: does ink cross it in short runs (a stroke seen end on)? */
function stiffness(polys, axis, low, high, crossLow, crossHigh, stroke) {
  const rows = 48, hits = new Float32Array(BINS), ink = new Float32Array(BINS), size = (high - low) / BINS; let stacked = 0; // stacked: how often three strokes sit on top of each other, like in an s
  for (let r = 0; r < rows; r++) {
    const y = crossLow + ((r + 0.5) / rows) * (crossHigh - crossLow), marks = [];
    for (const p of polys) for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], ay = a[1 - axis], by = b[1 - axis];
      if (ay <= y !== by <= y) marks.push([a[axis] + ((y - ay) / (by - ay)) * (b[axis] - a[axis]), by > ay ? 1 : -1]);
    }
    marks.sort((a, b) => a[0] - b[0]);
    let strokes = 0; for (let i = 0, wind = 0, from = 0; i < marks.length; i++) {
      if (!wind) from = marks[i][0];
      wind += marks[i][1];
      if (!wind) for (let b = 0; b < BINS; b++) { const mid = low + (b + 0.5) * size; if (mid > from && mid < marks[i][0]) { ink[b]++; if (marks[i][0] - from < stroke * 1.45) hits[b]++; } }
      if (!wind) strokes++;
    }
    if (strokes > 2) stacked++;
  }
  // Slices where the outline is turning stay firm too. Straight sides do the stretching, so round letters stay round.
  const turn = new Float32Array(BINS), run = new Float32Array(BINS);
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], from = Math.min(a[axis], b[axis]), to = Math.max(a[axis], b[axis]), across = Math.abs(b[1 - axis] - a[1 - axis]);
    for (let k = Math.max(0, Math.floor((from - low) / size)); k < BINS && low + k * size <= to; k++) { const part = Math.min(to, low + (k + 1) * size) - Math.max(from, low + k * size), share = to - from < 1e-6 ? 1 : Math.max(0, part) / (to - from); run[k] += Math.max(0, part); turn[k] += across * share; }
  }
  const tower = smooth(0.15, 0.4, stacked / rows), firm = 1 - tower * 0.88, outer = (i) => firm * (1 - smooth(0.2, 0.36, Math.min(i + 0.5, BINS - i - 0.5) / BINS)); // only near the ends, so the openings inside an s or an e can still stretch
  const raw = [...hits].map((h, i) => 1 - (1 - Math.max(smooth(0.2, 0.55, h / rows), tower * smooth(0.5, 0.72, ink[i] / rows))) / (1 + outer(i) * ((turn[i] / (run[i] || 1)) / 0.6) ** 1.4));
  return Float32Array.from(raw.map((v, i) => (v * 2 + (raw[i - 1] ?? v) + (raw[i + 1] ?? v)) / 4));
}

const THICK = [[62, 52], [118, 100], [245, 198]]; // stroke thickness at each weight: upright, flat

export function glyph(ch) {
  if (cache.has(ch)) return cache.get(ch);
  const raw = RAW[ch] ?? RAW[ch.normalize("NFD")[0]] ?? RAW["•"], shape = parse(raw), sit = SIT.has(ch);
  shape.info = shape.masters.map((pts, m) => {
    const polys = polygons(shape, pts); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const inkY0 = y0, inkY1 = y1;
    if (sit) { y0 = Math.min(0, y0); y1 = Math.max(750, y1); }
    return { x0, x1, y0, y1, stiffX: stiffness(polys, 0, x0, x1, inkY0, inkY1, THICK[m][0]), stiffY: stiffness(polys, 1, y0, y1, x0, x1, THICK[m][1]) };
  });
  shape.sit = sit;
  cache.set(ch, shape);
  return shape;
}

/** One letter at one weight: its outline as slice numbers, ready to stretch. Only rebuilt when the weight changes. */
export function setWeight(out, g, weight) {
  const hi = weight >= 400, a = hi ? 1 : 0, t = hi ? (weight - 400) / 500 : (weight - 200) / 200, A = g.masters[a], B = g.masters[a + 1], ia = g.info[a], ib = g.info[a + 1], mix = (p, q) => p + (q - p) * t;
  const x0 = mix(ia.x0, ib.x0), x1 = mix(ia.x1, ib.x1), y0 = mix(ia.y0, ib.y0), y1 = mix(ia.y1, ib.y1), kx = BINS / (x1 - x0), ky = BINS / (y1 - y0), n = g.count * 2;
  if (!out.uv || out.uv.length !== n) { out.uv = new Float32Array(n); out.stiffX = new Float32Array(BINS); out.stiffY = new Float32Array(BINS); }
  for (let i = 0; i < n; i += 2) { out.uv[i] = (A[i] + (B[i] - A[i]) * t - x0) * kx; out.uv[i + 1] = (y1 - A[i + 1] - (B[i + 1] - A[i + 1]) * t) * ky; }
  let rx = 0, ry = 0;
  for (let b = 0; b < BINS; b++) { rx += out.stiffX[b] = mix(ia.stiffX[b], ib.stiffX[b]); ry += out.stiffY[b] = mix(ia.stiffY[BINS - 1 - b], ib.stiffY[BINS - 1 - b]); }
  out.wide = x1 - x0; out.high = y1 - y0; out.sumX = rx / BINS; out.sumY = ry / BINS; out.weight = weight;
}

/** Fits a letter into `size` pixels with its strokes kept at `scale`. Fills in where each slice edge lands and how fast it's moving there. */
export function fit(map, stiff, sum, em, size, scale) {
  const R = sum * em, F = (1 - sum) * em, LOW = 0.42;
  let s = scale, l = F > 1 ? (size - s * R) / F : s;
  if (l < LOW * s) { s = size / (R + LOW * F); l = LOW * s; }
  const step = em / BINS, rate = (b) => (s * stiff[b] + l * (1 - stiff[b])) * step;
  let at = 0, d = rate(0); map[0] = 0; map[1] = d;
  for (let b = 1; b <= BINS; b++) { const e = b === BINS ? rate(BINS - 1) : (rate(b - 1) + rate(b)) / 2; at += (d + e) / 2; map[b * 2] = at; map[b * 2 + 1] = d = e; }
  const fix = 1 / at; for (let b = 0; b < map.length; b++) map[b] *= fix; // 0 to 1 across the box
}
export const newMap = () => new Float32Array(BINS * 2 + 2);
export function along(map, v) { const b = v <= 0 ? 0 : v >= BINS ? BINS - 1 : v | 0, f = v - b, d = map[b * 2 + 1]; return map[b * 2] + f * (d + f * (map[b * 2 + 3] - d) * 0.5); }
export { BINS };
