// Bends straight runs into glass pipe, and works out where the juice in it is.
import { JUICE } from "./juice.js";
export function rounded(points, bend, r) { // a line with soft corners, sampled every few pixels
  const out = []; let from = points[0];
  const line = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 5)); for (let i = 0; i < n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 1]); };
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], next = points[i + 1], a = Math.hypot(p[0] - from[0], p[1] - from[1]), b = Math.hypot(next[0] - p[0], next[1] - p[1]), k = Math.min(points[i][2] ?? bend, a, i === points.length - 2 ? b : b / 2);
    const s = [p[0] + ((from[0] - p[0]) * k) / a, p[1] + ((from[1] - p[1]) * k) / a], e = [p[0] + ((next[0] - p[0]) * k) / b, p[1] + ((next[1] - p[1]) * k) / b];
    line(from, s); for (let n = 0; n < 14; n++) { const t = n / 14, q = 1 - t, c = .55228; const c1 = [s[0] + (p[0] - s[0]) * c, s[1] + (p[1] - s[1]) * c], c2 = [e[0] + (p[0] - e[0]) * c, e[1] + (p[1] - e[1]) * c]; out.push([q ** 3 * s[0] + 3 * q * q * t * c1[0] + 3 * q * t * t * c2[0] + t ** 3 * e[0], q ** 3 * s[1] + 3 * q * q * t * c1[1] + 3 * q * t * t * c2[1] + t ** 3 * e[1], 1]); } from = e;
  }
  line(from, points.at(-1)); out.push([...points.at(-1).slice(0, 2), 1]); return out;
}
export function finish(points, r) {
  let s = 0; const n = points.length;
  return points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (i) s += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]); return { x: p[0], y: p[1], z: p[2], nx: -(b[1] - a[1]) / d, ny: (b[0] - a[0]) / d, s, r: typeof r === "function" ? r(i / (n - 1)) : r }; });
}
export const long = (path) => path.at(-1).s;
export function at(path, s) { let a = 0, b = path.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (path[m].s < s) a = m; else b = m; } return path[a]; }
export const lengthOf = (route) => route.reduce((sum, one) => sum + Math.abs(one.to - one.from), 0);

// A run of juice goes along a route made of pieces of pipe. Lay it onto each one.
export function lay(fills, route, tail, head, look) {
  let done = 0; const total = lengthOf(route);
  for (const { pipe, from, to } of route) {
    const n = Math.abs(to - from), a = Math.max(0, tail - done), b = Math.min(n, head - done), dir = Math.sign(to - from); done += n;
    if (b <= a) continue;
    const headCap = head - (done - n) <= n ? 1 : 0, tailCap = tail - (done - n) >= 0 && tail > 0 ? 1 : 0, s0 = from + dir * a, s1 = from + dir * b, ext = 10;
    const lo = dir > 0 ? s0 - (tailCap ? 0 : ext) : s1 - (headCap ? 0 : ext), hi = dir > 0 ? s1 + (headCap ? 0 : ext) : s0 + (tailCap ? 0 : ext);
    const list = fills.get(pipe) ?? fills.set(pipe, []).get(pipe);
    if (list.length < 4) list.push({ swell: headCap && look.gurgle && head < total - 1 ? s1 : -1e4, lo: Math.max(lo, Math.min(from, to) - (Math.min(from, to) === 0 ? ext : 0)), hi, flow: dir * look.flow, alpha: look.alpha ?? 1, capA: dir > 0 ? tailCap : headCap, capB: dir > 0 ? headCap : tailCap, gurgle: look.gurgle ?? 1, juice: look.juice });
  }
}
export function toUniforms(list) {
  const u = { uSlugs: list.length, uSlug: new Float32Array(16), uMeta: new Float32Array(16), uDeep: new Float32Array(12), uMid: new Float32Array(12), uGlow: new Float32Array(12), uSwell: new Float32Array(4).fill(-1e4), uGulp: new Float32Array(4) };
  list.forEach((f, i) => { u.uSwell[i] = f.swell ?? -1e4; if (f.gurgle >= 1) u.uGulp.set([f.lo, f.hi, f.flow, 1]); u.uSlug.set([f.lo, f.hi, f.flow, f.alpha], i * 4); u.uMeta.set([f.capA, f.capB, 1, f.gurgle], i * 4); const j = JUICE[f.juice]; u.uDeep.set(j.deep, i * 3); u.uMid.set(j.mid, i * 3); u.uGlow.set(j.glow, i * 3); });
  return u;
}
