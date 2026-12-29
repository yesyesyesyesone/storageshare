// The physics. The window is one rubber sheet, and every letter on it is its own little block of rubber.
import { glyph, setWeight, fit, newMap, along } from "./rubber.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
export { clamp, mix };

/* ---- the sheet: a stretchy net over the whole window. Pull it anywhere and everything nearby gets dragged along. */

export class Sheet {
  size(w, h) { this.w = w; this.h = h; this.nx = Math.max(8, Math.round(w / 60)) + 1; this.ny = Math.max(6, Math.round(h / 60)) + 1; this.gx = w / (this.nx - 1); this.gy = h / (this.ny - 1); const n = this.nx * this.ny * 2; this.d = new Float32Array(n); this.v = new Float32Array(n); this.f = new Float32Array(n); this.busy = false; }
  /** A thump: shoves everything away from a point, and the wave runs out from there. */
  kick(x, y, power, reach = 170) {
    if (this.calm) return;
    for (let j = 1; j < this.ny - 1; j++) for (let i = 1; i < this.nx - 1; i++) {
      const dx = i * this.gx - x, dy = j * this.gy - y, r = Math.hypot(dx, dy) || 1, push = (power * (r / reach) * Math.exp(0.5 - (r * r) / (2 * reach * reach))) / r, n = (j * this.nx + i) * 2;
      this.v[n] += dx * push; this.v[n + 1] += dy * push;
    }
    this.busy = true;
  }
  /** Holds the sheet near a point to where a finger has pulled it. */
  pull(x, y, tx, ty, dt, reach = 130) {
    for (let j = 1; j < this.ny - 1; j++) for (let i = 1; i < this.nx - 1; i++) {
      const dx = i * this.gx - x, dy = j * this.gy - y, g = Math.exp(-(dx * dx + dy * dy) / (2 * reach * reach)); if (g < 0.02) continue;
      const n = (j * this.nx + i) * 2; this.v[n] += (tx * g - this.d[n]) * 900 * g * dt; this.v[n + 1] += (ty * g - this.d[n + 1]) * 900 * g * dt;
    }
    this.busy = true;
  }
  step(dt) {
    if (!this.busy) return;
    const { d, v, nx, ny } = this; let most = 0;
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let o = 0; o < 2; o++) {
      const n = (j * nx + i) * 2 + o; v[n] += ((d[n - 2] + d[n + 2] + d[n - nx * 2] + d[n + nx * 2] - 4 * d[n]) * 420 - d[n] * 70 - v[n] * 5.5) * dt;
    }
    for (let n = 0; n < d.length; n++) { d[n] += v[n] * dt; most = Math.max(most, Math.abs(d[n]), Math.abs(v[n]) * 0.05); }
    if (most < 0.03) { d.fill(0); v.fill(0); this.busy = false; }
  }
  /** How far the sheet is stretched at a point, plus the swell under the mouse. */
  at(x, y, out) {
    let ox = 0, oy = 0;
    if (this.busy) {
      const px = clamp(x / this.gx, 0, this.nx - 1.001), py = clamp(y / this.gy, 0, this.ny - 1.001), i = px | 0, j = py | 0, fx = px - i, fy = py - j, n = (j * this.nx + i) * 2, m = n + this.nx * 2, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, e = fx * fy, d = this.d;
      ox = d[n] * a + d[n + 2] * b + d[m] * c + d[m + 2] * e; oy = d[n + 1] * a + d[n + 3] * b + d[m + 1] * c + d[m + 3] * e;
    }
    const L = this.lens;
    if (L && L.on > 0.01) { const dx = x - L.x, dy = y - L.y, q = (dx * dx + dy * dy) / (L.r * L.r); if (q < 1) { const s = (1 - q) * (1 - q) * L.on * 0.17; ox += dx * s; oy += dy * s; } }
    out[0] = ox; out[1] = oy;
  }
}

/* ---- letters */

const N = 4, NODES = N * N, spot = [0, 0], bu = new Float32Array(4), bv = new Float32Array(4), mapX = newMap(), mapY = newMap(), P = new Float32Array(1200), push = new Float32Array(NODES * 2);
const EDGE = [0, 1 / 3, 2 / 3, 1];

class Letter {
  constructor(ch) {
    this.ch = ch; this.g = glyph(ch); this.out = {}; this.d = new Float32Array(NODES * 2); this.v = new Float32Array(NODES * 2);
    this.weight = 900; this.wv = 0; this.goal = 900; this.shown = 0; // shown: the weight its outline was last built at
    this.box = [0, 0, 1, 1]; this.pose = null; this.fall = 0; this.fv = 0; this.swell = 0; this.sv = 0; this.scale = 1; this.hide = false; this.away = 0; this.seed = Math.random() * 9;
    setWeight(this.out, this.g, 900);
  }
}

let serial = 0;
export class Word {
  constructor(text, opts = {}) {
    Object.assign(this, { turn: 0, color: "#000", weight: 900, level: null, band: 0, bandGoal: 0, bow: null, magnify: 1, limp: false, breathe: 1, slosh: 0, slv: 0, q: 0.34, id: serial++ }, opts);
    this.rect = null; this.vel = [0, 0, 0, 0]; this.goal = null; this.fill = this.level; this.setText(text);
  }
  setText(text) {
    if (text === this.text) return;
    const old = this.letters ?? [], fresh = [...text].filter((c) => c !== " ");
    this.text = text; this.words = text.split(" ").map((w) => [...w].length);
    this.letters = fresh.map((ch, i) => { if (old[i]?.ch === ch) return old[i]; const l = new Letter(ch); l.weight = l.goal = this.weight; if (old[i]) { l.d.set(old[i].d); l.pose = old[i].pose; } return l; });
    this.lines = null;
  }
  /** Where this word should be. It springs there, and a new word pops up from the middle. `now` puts it there right away. */
  put(x0, y0, x1, y1, now) { this.goal = [x0, y0, Math.max(x0, x1), Math.max(y0, y1)]; if (now || !this.rect) { const [a, b, c, d] = this.goal, e = now ? 0 : 0.42; this.rect = [mix(a, c, e), mix(b, d, e), mix(c, a, e), mix(d, b, e)]; this.vel = [0, 0, 0, 0]; if (now) for (const l of this.letters) { l.pose = null; l.d.fill(0); l.v.fill(0); } } }
  get w() { return this.rect[2] - this.rect[0]; } get h() { return this.rect[3] - this.rect[1]; }
  get cx() { return (this.rect[0] + this.rect[2]) / 2; } get cy() { return (this.rect[1] + this.rect[3]) / 2; }
  punch(power = 1) { for (const l of this.letters) l.sv += power * 6; }
  /** A swallowed lump travelling through the word. */
  gulp(power = 1) { this.letters.forEach((l, i) => setTimeout(() => { l.sv += 9 * power; const s = Math.min(this.h, 160) * 3 * power; for (let n = 0; n < NODES; n++) { l.v[n * 2] += (EDGE[n % N] - 0.5) * s; l.v[n * 2 + 1] += (EDGE[(n / N) | 0] - 0.5) * s; } }, i * 85)); }
  shake(power = 1) { for (const l of this.letters) for (let n = 0; n < NODES; n++) l.v[n * 2] += (l.seed > 4.5 ? 1 : 0.6) * 900 * power; }
}

/** The best way to break some words into lines for a box, and how badly it still fits. */
export function breakLines(words, w, h) {
  let best = null; const n = words.length, most = Math.min(3, n);
  const go = (from, lines, left) => {
    if (left === 1) { const all = [...lines, [from, n]]; let cost = all.length * 0.05; for (const [a, b] of all) { let c = (b - a - 1) * 0.3; for (let i = a; i < b; i++) c += words[i]; const cw = w / c, ch = h / all.length, r = Math.log(cw / (ch * 0.62)); cost += (r * r + (cw < 13 ? (13 - cw) * 0.5 : 0) + (ch < 24 ? (24 - ch) * 0.3 : 0)) / all.length; } if (!best || cost < best.cost) best = { cost, lines: all }; return; }
    for (let to = from + 1; to <= n - left + 1; to++) go(to, [...lines, [from, to]], left - 1);
  };
  for (let k = 1; k <= most; k++) go(0, [], k);
  return best;
}

/** Splits a word's box into one box per letter. Bigger letters squeeze the rest, so the word is always packed full. */
function pack(word, t, pointer) {
  const [x0, y0, x1, y1] = word.rect, W = word.turn ? y1 - y0 : x1 - x0, H = word.turn ? x1 - x0 : y1 - y0;
  if (word.goal) { const gw = word.turn ? word.goal[3] - word.goal[1] : word.goal[2] - word.goal[0], gh = word.turn ? word.goal[2] - word.goal[0] : word.goal[3] - word.goal[1], key = `${Math.round(gw / 12)},${Math.round(gh / 12)}`; if (!word.lines || word.linesFor !== key) { word.lines = word.oneLine ? [[0, word.words.length]] : breakLines(word.words, gw, gh).lines; word.linesFor = key; } }
  const near = pointer.on > 0.05 && word.magnify && !word.turn && pointer.x > x0 - 40 && pointer.x < x1 + 40 && pointer.y > y0 - 30 && pointer.y < y1 + 30;
  const lineGap = clamp(H * 0.03, 2, 7), LH = (H - lineGap * (word.lines.length - 1)) / word.lines.length;
  let index = 0, em = 0, cellSum = 0;
  word.lines.forEach(([a, b], row) => {
    let count = 0; for (let i = a; i < b; i++) count += word.words[i];
    const gap = clamp(LH * 0.035, 1.2, 7), space = 330; let total = space * (b - a - 1);
    for (let k = 0; k < count; k++) { const l = word.letters[index + k]; let f = l.out.wide + 30; f *= 1 + 0.05 * word.breathe * Math.sin(t * 0.9 + l.seed * 3 + k * 0.8); f *= clamp(1 + l.swell, 0.35, 3); if (near && !l.fall) { const c = x0 + (l.box[0] + l.box[2]) / 2, e = (pointer.x - c) / Math.max(60, (W / count) * 1.4); f *= 1 + 0.55 * word.magnify * pointer.on * Math.exp(-e * e); } l.flex = f; total += f; }
    const k = Math.max(0, W - gap * (count - 1 - (b - a - 1)) ) / total; let x = 0, y = row * (LH + lineGap), at = index;
    for (let i = a; i < b; i++) { for (let j = 0; j < word.words[i]; j++) { const l = word.letters[at++], w = l.flex * k; l.box[0] = x; l.box[1] = y; l.box[2] = x + w; l.box[3] = y + LH; l.row = row; x += w + (j < word.words[i] - 1 ? gap : 0); } x += space * k; }
    index = at; em = Math.max(em, k); cellSum += (W / Math.max(1, count + (b - a - 1) * 0.3)) / word.lines.length;
  });
  // Stroke thickness for the whole word, from the shape of its average letter.
  const short = Math.min(cellSum, LH) / 760, long = Math.max(cellSum, LH) / 760, big = short ** (1 - word.q) * long ** word.q;
  word.sx = cellSum < LH ? short : big; word.sy = cellSum < LH ? big : short; word.LW = W; word.LH = H;
}

/** Turns a letter's box into a real place: an origin and two arrows, along the letter and down it. */
function poseOf(word, l, out) {
  const [x0, y0, x1, y1] = word.rect, [a, b, c, d] = l.box; let w = c - a, h = d - b;
  if (word.turn === 1) { out[0] = x1 - b; out[1] = y0 + a; out[2] = 0; out[3] = w; out[4] = -h; out[5] = 0; }
  else if (word.turn === -1) { out[0] = x0 + b; out[1] = y1 - a; out[2] = 0; out[3] = -w; out[4] = h; out[5] = 0; }
  else if (l.fall > 0.001) { // tipping over onto its side, always resting on the floor
    const f = l.fall, th = f * Math.PI * (0.5 + (l.seed - 4.5) * 0.008), s = Math.sin(th), k = Math.cos(th), W = mix(w, h * 0.92, f), H = mix(h, w * 0.94, f), cx = x0 + (a + c) / 2, cy = y0 + d - (W * Math.abs(s) + H * Math.abs(k)) / 2;
    w = W; h = H; out[2] = k * W; out[3] = s * W; out[4] = -s * H; out[5] = k * H; out[0] = cx - (out[2] + out[4]) / 2; out[1] = cy - (out[3] + out[5]) / 2;
  } else { out[0] = x0 + a; out[1] = y0 + b; out[2] = w; out[3] = 0; out[4] = 0; out[5] = h; }
  if (l.scale !== 1) { const mx = out[0] + (out[2] + out[4]) / 2, my = out[1] + (out[3] + out[5]) / 2; for (const i of [0, 2, 4]) out[i] *= l.scale; for (const i of [1, 3, 5]) out[i] *= l.scale; out[0] += mx * (1 - l.scale); out[1] += my * (1 - l.scale); }
  l.lw = w; l.lh = h; return out;
}

const next = new Float32Array(6);
export function stepWord(word, dt, t, sheet, pointer, grab) {
  if (!word.rect) return;
  const k = word.tight ? 620 : 105, c = word.tight ? 46 : 14.5; // tight: following a finger
  for (let i = 0; i < 4; i++) { if (sheet.calm) { word.rect[i] = word.goal[i]; continue; } word.vel[i] += ((word.goal[i] - word.rect[i]) * k - word.vel[i] * c) * dt; word.rect[i] += word.vel[i] * dt; }
  if (word.rect[2] < word.rect[0] + 1) word.rect[2] = word.rect[0] + 1; if (word.rect[3] < word.rect[1] + 1) word.rect[3] = word.rect[1] + 1;
  if (word.level !== null) { word.fill += (word.level - word.fill) * (1 - Math.exp(-dt * 7)); word.slv += (-word.slosh * 60 - word.slv * 2.6 + (word.vel[0] + word.vel[2]) * 0.004) * dt; word.slosh += word.slv * dt; }
  word.band += (word.bandGoal - word.band) * (1 - Math.exp(-dt * 12));
  pack(word, t, pointer);
  const bow = word.bow, K = word.limp ? 190 : 430, C = word.limp ? 9 : 15.5, JOIN = word.limp ? 260 : 520, lag = sheet.calm ? 0 : 0.6;
  word.letters.forEach((l, li) => {
    if (sheet.calm) { l.weight = l.goal; l.swell = l.sv = 0; }
    else { l.wv += ((l.goal - l.weight) * 230 - l.wv * 17) * dt; l.weight += l.wv * dt; l.sv += (-l.swell * 190 - l.sv * 11) * dt; l.swell += l.sv * dt; }
    const wt = clamp(l.weight, 200, 900); if (Math.abs(wt - l.shown) > 2) { setWeight(l.out, l.g, wt); l.shown = wt; }
    poseOf(word, l, next);
    const d = l.d, v = l.v;
    if (!l.pose) l.pose = Float32Array.from(next);
    else {
      const p = l.pose, a0 = (next[0] - p[0]) * lag, a1 = (next[1] - p[1]) * lag, a2 = (next[2] - p[2]) * lag, a3 = (next[3] - p[3]) * lag, a4 = (next[4] - p[4]) * lag, a5 = (next[5] - p[5]) * lag;
      if (Math.abs(a0) + Math.abs(a1) + Math.abs(a2) + Math.abs(a3) + Math.abs(a4) + Math.abs(a5) > 0.001) for (let n = 0; n < NODES; n++) { const u = EDGE[n & 3], q = EDGE[n >> 2]; d[n * 2] -= a0 + a2 * u + a4 * q; d[n * 2 + 1] -= a1 + a3 * u + a5 * q; }
      p.set(next);
    }
    const before = word.letters[li - 1]?.row === l.row ? word.letters[li - 1] : null, after = word.letters[li + 1]?.row === l.row ? word.letters[li + 1] : null, p = l.pose, tall = word.LH;
    for (let n = 0; n < NODES; n++) {
      const i = n & 3, j = n >> 2, u = EDGE[i], q = EDGE[j], x = p[0] + p[2] * u + p[4] * q, y = p[1] + p[3] * u + p[5] * q;
      sheet.at(x, y, spot); let rx = spot[0], ry = spot[1];
      if (bow) { const e = clamp((x - word.rect[0]) / word.w, 0, 1), f = clamp((y - word.rect[1]) / word.h, 0, 1), arch = 4 * e * (1 - e); ry += arch * (bow[0] * (1 - f) + bow[1] * f); }
      if (l.fall > 0.9 && word.limp) { const s = Math.min(word.LH * 0.1, 11); ry += Math.sin(q * 5 + l.seed * 2 + t * 0.7) * s; rx += Math.sin(u * 4 + l.seed + t * 0.5) * s * 0.8; } // slack, like a loose shoelace
      for (let o = 0; o < 2; o++) {
        const m = n * 2 + o, here = d[m]; let pull = 0, joins = 0;
        if (i > 0) { pull += d[m - 2]; joins++; } else if (before && !before.fall) { pull += before.d[m + 6]; joins++; }
        if (i < 3) { pull += d[m + 2]; joins++; } else if (after && !after.fall) { pull += after.d[m - 6]; joins++; }
        if (j > 0) { pull += d[m - 8]; joins++; } if (j < 3) { pull += d[m + 8]; joins++; }
        push[m] = ((o ? ry : rx) - here) * K + (pull - joins * here) * JOIN - v[m] * C;
      }
    }
    if (grab?.letter === l) { // the pinched spot follows the finger, and the rest of the letter stretches after it
      weights(grab.u, grab.v); let sum = 0; for (let n = 0; n < NODES; n++) { const w = bu[n & 3] * bv[n >> 2]; sum += w * w; }
      const ax = p[0] + p[2] * grab.u + p[4] * grab.v, ay = p[1] + p[3] * grab.u + p[5] * grab.v; let hx = 0, hy = 0; for (let n = 0; n < NODES; n++) { const w = bu[n & 3] * bv[n >> 2]; hx += d[n * 2] * w; hy += d[n * 2 + 1] * w; }
      const ex = grab.tx - ax - hx, ey = grab.ty - ay - hy; for (let n = 0; n < NODES; n++) { const w = (bu[n & 3] * bv[n >> 2]) / sum; push[n * 2] += ex * w * 5200 - v[n * 2] * 34; push[n * 2 + 1] += ey * w * 5200 - v[n * 2 + 1] * 34; }
    }
    for (let m = 0; m < NODES * 2; m++) { if (sheet.calm && !grab) { d[m] = 0; v[m] = 0; continue; } v[m] += push[m] * dt; d[m] += v[m] * dt; }
  });
}

function weights(u, v) { const a = 1 - u, b = 1 - v; bu[0] = a * a * a; bu[1] = 3 * a * a * u; bu[2] = 3 * a * u * u; bu[3] = u * u * u; bv[0] = b * b * b; bv[1] = 3 * b * b * v; bv[2] = 3 * b * v * v; bv[3] = v * v * v; }

/** Adds a letter's outline to a path. `bend` can send every point somewhere else, like along a ribbon. */
export function trace(path, l, sx, sy, bend) {
  const { out, g, d, pose: p } = l, uv = out.uv, n = g.count;
  fit(mapX, out.stiffX, out.sumX, out.wide, Math.max(1, l.lw), sx); fit(mapY, out.stiffY, out.sumY, out.high, Math.max(1, l.lh), sy);
  for (let i = 0; i < n; i++) {
    const u = along(mapX, uv[i * 2]), v = along(mapY, uv[i * 2 + 1]);
    if (bend) { bend(u, v, spot); P[i * 2] = spot[0]; P[i * 2 + 1] = spot[1]; continue; }
    const a = 1 - u, b = 1 - v, u0 = a * a * a, u1 = 3 * a * a * u, u2 = 3 * a * u * u, u3 = u * u * u, v0 = b * b * b, v1 = 3 * b * b * v, v2 = 3 * b * v * v, v3 = v * v * v;
    P[i * 2] = p[0] + p[2] * u + p[4] * v + v0 * (u0 * d[0] + u1 * d[2] + u2 * d[4] + u3 * d[6]) + v1 * (u0 * d[8] + u1 * d[10] + u2 * d[12] + u3 * d[14]) + v2 * (u0 * d[16] + u1 * d[18] + u2 * d[20] + u3 * d[22]) + v3 * (u0 * d[24] + u1 * d[26] + u2 * d[28] + u3 * d[30]);
    P[i * 2 + 1] = p[1] + p[3] * u + p[5] * v + v0 * (u0 * d[1] + u1 * d[3] + u2 * d[5] + u3 * d[7]) + v1 * (u0 * d[9] + u1 * d[11] + u2 * d[13] + u3 * d[15]) + v2 * (u0 * d[17] + u1 * d[19] + u2 * d[21] + u3 * d[23]) + v3 * (u0 * d[25] + u1 * d[27] + u2 * d[29] + u3 * d[31]);
  }
  for (let c = 0; c + 1 < g.starts.length; c++) {
    let i = g.starts[c], ax = P[i * 2], ay = P[i * 2 + 1]; path.moveTo(ax, ay);
    for (i++; i < g.starts[c + 1]; i += 2) { const mx = P[i * 2], my = P[i * 2 + 1], ex = P[i * 2 + 2], ey = P[i * 2 + 3]; path.quadraticCurveTo(2 * mx - (ax + ex) / 2, 2 * my - (ay + ey) / 2, ex, ey); ax = ex; ay = ey; }
    path.closePath();
  }
}

/** Every letter of a word as one path. */
export function pathOf(word, which = (l) => !l.hide) { const path = new Path2D(); if (word.rect && word.w > 3 && word.h > 3) for (const l of word.letters) if (l.pose && which(l)) trace(path, l, word.sx, word.sy); return path; }

/** The letter under a point, and where on it. */
export function hit(word, x, y) {
  if (!word.rect || x < word.rect[0] - 3 || x > word.rect[2] + 3 || y < word.rect[1] - 3 || y > word.rect[3] + 3) return null;
  let best = null, close = 1e9;
  for (const l of word.letters) { if (!l.pose || l.hide) continue; const p = l.pose, cx = p[0] + (p[2] + p[4]) / 2, cy = p[1] + (p[3] + p[5]) / 2, hw = (Math.abs(p[2]) + Math.abs(p[4])) / 2, hh = (Math.abs(p[3]) + Math.abs(p[5])) / 2, far = Math.max(0, Math.abs(x - cx) - hw) + Math.max(0, Math.abs(y - cy) - hh); if (far < close) { close = far; const det = p[2] * p[5] - p[3] * p[4], rx = x - p[0], ry = y - p[1]; best = { letter: l, u: clamp((rx * p[5] - ry * p[4]) / det, 0, 1), v: clamp((ry * p[2] - rx * p[3]) / det, 0, 1) }; } }
  return best && { word, ...best };
}
