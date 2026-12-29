// Every vessel is a line spun around its middle: [height 0 to 1, radius 0 to 1].
const LINES = {
  tank: [[0, .66], [.015, .73], [.07, .83], [.2, .95], [.42, 1], [.64, .965], [.8, .885], [.875, .862], [.93, .875], [.975, .92], [1, .955]],
  jar: [[0, .84], [.02, .92], [.07, .985], [.14, 1], [.7, 1], [.8, .97], [.87, .88], [.905, .83], [.94, .83], [1, .89]],
  flask: [[0, .84], [.03, .95], [.09, 1], [.17, .97], [.4, .68], [.58, .45], [.68, .36], [.8, .33], [.93, .34], [1, .44]],
  teapot: [[0, .52], [.03, .6], [.12, .82], [.28, .97], [.42, 1], [.58, .95], [.74, .78], [.84, .6], [.89, .55], [.95, .56], [1, .64]],
  mason: [[0, .8], [.025, .9], [.08, .97], [.17, .93], [.26, .985], [.35, .93], [.44, .985], [.53, .93], [.62, .985], [.72, .93], [.8, .79], [.85, .72], [.94, .73], [1, .8]],
  wobbly: [[0, .7], [.03, .84], [.12, .99], [.18, 1], [.27, .84], [.33, .74], [.41, .82], [.47, .86], [.55, .68], [.61, .55], [.68, .6], [.73, .6], [.8, .42], [.87, .33], [.95, .33], [1, .43]],
  pear: [[0, .1], [.03, .16], [.08, .27], [.18, .44], [.36, .67], [.56, .87], [.72, .98], [.8, 1], [.88, .95], [.94, .8], [.975, .66], [1, .64]],
  bulb: [[0, .16], [.03, .36], [.12, .7], [.27, .95], [.41, 1], [.56, .94], [.7, .7], [.78, .46], [.86, .3], [1, .27]],
  funnel: [[0, .2], [.2, .21], [.34, .24], [.48, .42], [.7, .72], [.9, .97], [1, 1.06]],
  milk: [[0, .86], [.03, .96], [.08, 1], [.5, 1], [.62, .87], [.72, .6], [.79, .46], [.92, .43], [1, .54]],
  round: [[0, .46], [.03, .6], [.12, .84], [.3, 1], [.46, .95], [.6, .7], [.7, .43], [.78, .35], [.92, .34], [1, .45]],
  tall: [[0, .85], [.02, .95], [.06, 1], [.56, .98], [.67, .84], [.76, .56], [.82, .46], [.93, .44], [1, .56]],
  waist: [[0, .88], [.03, .97], [.1, 1], [.22, .88], [.32, .8], [.43, .88], [.54, .96], [.64, .84], [.74, .54], [.8, .44], [.93, .42], [1, .54]],
  cone: [[0, .9], [.03, .99], [.08, 1], [.22, .92], [.5, .64], [.7, .44], [.8, .38], [.93, .38], [1, .5]],
};
export const NAMES = Object.keys(LINES), N = 256;
export const BOTTLES = ["milk", "round", "tall", "cone", "waist"];
function smooth(points) { // Catmull-Rom through the points, so the glass has no corners
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    let k = 0; while (k < points.length - 2 && points[k + 1][0] < t) k++;
    const p0 = points[Math.max(0, k - 1)], p1 = points[k], p2 = points[k + 1], p3 = points[Math.min(points.length - 1, k + 2)], w = p2[0] - p1[0], f = (t - p1[0]) / w;
    const m1 = p2 === p0 ? 0 : ((p2[1] - p0[1]) / (p2[0] - p0[0])) * w, m2 = p3 === p1 ? 0 : ((p3[1] - p1[1]) / (p3[0] - p1[0])) * w, f2 = f * f, f3 = f2 * f;
    out[i] = (2 * f3 - 3 * f2 + 1) * p1[1] + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * p2[1] + (f3 - f2) * m2;
  }
  return out;
}
export const SHAPES = Object.fromEntries(NAMES.map((name, row) => [name, { row, r: smooth(LINES[name]) }]));
export function profileData() {
  const data = new Float32Array(N * NAMES.length * 2);
  NAMES.forEach((name, row) => { const r = SHAPES[name].r; for (let i = 0; i < N; i++) { const a = r[Math.max(0, i - 1)], b = r[Math.min(N - 1, i + 1)], span = (Math.min(N - 1, i + 1) - Math.max(0, i - 1)) / (N - 1); data[(row * N + i) * 2] = r[i]; data[(row * N + i) * 2 + 1] = (b - a) / span; } });
  return data;
}
// How high the juice stands for a given amount, by true volume, and the other way around.
export class Measure {
  constructor(shape, R, H, T, B, brim = 1) { // brim over 1: the juice may stand a little proud of the lip
    Object.assign(this, { r: SHAPES[shape].r, R, H, T, B, V: H * brim, C: Math.min(R * .5, H * .12) });
    this.table = new Float32Array(161);
    for (let i = 1; i <= 160; i++) { const y = B + ((this.V - B) * (i - .5)) / 160; this.table[i] = this.table[i - 1] + this.inner(y) ** 2; }
    this.total = this.table[160];
  }
  outer(y) { const f = Math.min(1, Math.max(0, y / this.H)) * (N - 1), i = Math.min(N - 2, Math.floor(f)); return (this.r[i] + (this.r[i + 1] - this.r[i]) * (f - i)) * this.R; }
  inner(y) { const q = (y - this.B) / this.C; if (q <= 0) return 0; const r = this.outer(y) - this.T; return Math.max(0, q < 1 ? r * Math.sqrt(1 - (1 - q) ** 2) : r); }
  height(part) {
    const want = Math.max(0, part) * this.total; if (part >= 1) return this.V + (part - 1) * this.H;
    let a = 0, b = 160; while (b - a > 1) { const m = (a + b) >> 1; if (this.table[m] < want) a = m; else b = m; }
    return this.B + ((this.V - this.B) * (a + (want - this.table[a]) / Math.max(1e-6, this.table[b] - this.table[a]))) / 160;
  }
  part(y) { const f = Math.min(160, Math.max(0, ((y - this.B) / (this.V - this.B)) * 160)), i = Math.min(159, Math.floor(f)); return (this.table[i] + (this.table[i + 1] - this.table[i]) * (f - i)) / this.total; }
  // The flat top of the juice when the vessel is tipped far over: { c height, xc middle, wc half width }, all level with the ground.
  tipped(part, phi) {
    const cos = Math.cos(phi), sin = Math.sin(phi), spots = [];
    let all = 0;
    for (let i = 0; i < 44; i++) { const y = this.B + ((this.H - this.B) * (i + .5)) / 44, r = this.inner(y); for (let k = -7; k <= 7; k++) { const f = k / 7.5, w = Math.sqrt(1 - f * f) * r * r; spots.push([-sin * f * r + cos * y, w]); all += w; } }
    spots.sort((a, b) => a[0] - b[0]);
    let sum = 0, c = spots[0][0]; for (const [h, w] of spots) { sum += w; c = h; if (sum >= all * part) break; }
    let lo = 1e9, hi = -1e9; const reach = this.H + this.R;
    for (let k = -80; k <= 80; k++) { const X = (k / 80) * reach, x = cos * X - sin * c, y = sin * X + cos * c; if (y > this.B && y < this.H && Math.abs(x) < this.inner(y)) { lo = Math.min(lo, X); hi = Math.max(hi, X); } }
    return hi < lo ? { c, xc: 0, wc: 1 } : { c, xc: (lo + hi) / 2, wc: Math.max(2, (hi - lo) / 2) };
  }
}
