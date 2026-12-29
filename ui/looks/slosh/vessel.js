// One glass of juice: how it tips, sloshes, fills and freezes.
import { Measure, SHAPES, NAMES } from "./shapes.js";
import { JUICE } from "./juice.js";
import { COLS, ROWS } from "./gl.js";

const flat = (list, key) => { const out = new Float32Array(9); for (let i = 0; i < 3; i++) out.set(JUICE[list[Math.min(i, list.length - 1)]][key], i * 3); return out; };
let rows = 0; const spare = [];
export class Vessel {
  constructor(o) {
    Object.assign(this, { x: 0, y: 0, phi: 0, vphi: 0, wantPhi: 0, stiff: 95, loose: 4.2, dy: 0, vdy: 0, fill: 0, vfill: 0, want: 0, speed: 1, kick: 0, grow: 1, vgrow: 0, wantGrow: 1, fizz: 0, calmFizz: .12, frost: 0, off: 0, rip: .8, beat: 1.35, ticks: 0, alpha: 1, tint: [1, 1, 1, 0], juices: ["mango"], parts: [], hit: { x: 0, amp: 0, phase: 0, wide: 30 }, blob: { x: 0, y: 0, r: 1, a: 0, want: 0, juice: "mango" }, seed: Math.random() * 6, shine: 1, onlip: null, flow: 0 }, o);
    this.h = new Float32Array(COLS); this.v = new Float32Array(COLS); this.row = spare.pop() ?? rows++ % ROWS; this.colors();
  }
  drop() { spare.push(this.row); }
  colors(list) { if (list) this.juices = list; this.deep = flat(this.juices, "deep"); this.mid = flat(this.juices, "mid"); this.glow = flat(this.juices, "glow"); }
  fit({ x, y, R, H, T, B, u }) { Object.assign(this, { x, y, R0: R, H0: H, T, B, u }); this.measure(); }
  measure() { this.R = this.R0 * this.grow; this.H = this.H0 * this.grow; this.m = new Measure(this.shape, this.R, this.H, this.T, this.B, this.brim ?? 1); }
  get top() { return this.y + this.dy - this.H; }
  level() { return this.m.height(this.fill); }
  surface(side = 0) { const c = this.level(); return this.y + this.dy - c - this.h[Math.round((side * .5 + .5) * (COLS - 1))]; } // where the juice is on screen
  mouth() { const s = Math.sin(this.phi), c = Math.cos(this.phi); return [this.x + s * this.H, this.y + this.dy - c * this.H]; }
  poke(side, power) { const at = (side * .5 + .5) * (COLS - 1); for (let i = 0; i < COLS; i++) this.v[i] += power * this.u * Math.exp(-(((i - at) / 3.2) ** 2)); }
  shove(power) { this.kick += power; }
  step(dt, calm) {
    const { h, v } = this;
    if (Math.abs(this.wantGrow - this.grow) > .0005 || Math.abs(this.vgrow) > .002) { if (calm) { this.grow = this.wantGrow; this.vgrow = 0; } else { this.vgrow += ((this.wantGrow - this.grow) * 120 - this.vgrow * 9) * dt; this.grow = Math.max(.02, this.grow + this.vgrow * dt); } this.measure(); }
    const live = 1 - this.off;
    const turn = (this.wantPhi - this.phi) * this.stiff - this.vphi * this.loose; this.vphi += turn * dt; this.phi += this.vphi * dt;
    this.vdy += (-this.dy * 260 - this.vdy * 15) * dt; this.dy += this.vdy * dt;
    const pull = (this.want - this.fill) * 30 * this.speed - this.vfill * 7.4 * Math.sqrt(this.speed); this.vfill += pull * dt; this.fill = Math.max(0, this.fill + this.vfill * dt);
    if (calm) { this.phi = this.wantPhi; this.vphi = 0; this.dy = 0; this.vdy = 0; this.fill += (this.want - this.fill) * Math.min(1, dt * 14); this.vfill = 0; h.fill(0); v.fill(0); this.kick = 0; }
    this.kick *= Math.exp(-dt * 7.5);
    this.fizz += (this.calmFizz + Math.min(.7, Math.abs(this.vfill) * 1.3) + this.flow * .8 - this.fizz) * Math.min(1, dt * 1.6);
    this.hit.phase += dt * 17; this.hit.amp *= Math.exp(-dt * 2.6);
    this.blob.a += (this.blob.want - this.blob.a) * Math.min(1, dt * (this.blob.want > this.blob.a ? 6 : 2.2));
    if (calm) return;
    // waves: 32 columns of juice pushing on each other
    const tilt = Math.max(-.7, Math.min(.7, this.kick - turn * .006)) * live, wide = Math.max(4, this.m.inner(Math.min(this.H, this.level()))), dx = (2 * wide) / COLS, k = (2 * COLS * this.beat) ** 2, turns = Math.max(1, Math.ceil(dt * 420)), st = dt / turns, drag = Math.exp(-st * (.95 + this.off * 9)), smear = Math.min(.24, st * 9);
    for (let n = 0; n < turns; n++) {
      let left = 0;
      for (let i = 0; i < COLS; i++) { const right = i < COLS - 1 ? h[i + 1] - h[i] - tilt * dx : 0; v[i] += k * (right - left) * st; left = right; }
      let before = v[0]; for (let i = 1; i < COLS - 1; i++) { const now = v[i]; v[i] += (before + v[i + 1] - 2 * now) * smear; before = now; }
      let mean = 0; for (let i = 0; i < COLS; i++) { v[i] *= drag; h[i] += v[i] * st; mean += h[i]; } mean /= COLS;
      const cap = Math.min(wide * .75, this.level() * .8 + 1), lid = this.onlip ? this.H - this.level() + 17 * this.u : 1e9; for (let i = 0; i < COLS; i++) { h[i] -= mean; if (Math.abs(h[i]) > cap) { h[i] = Math.sign(h[i]) * cap; v[i] *= .5; } if (h[i] > lid) { h[i] += (lid - h[i]) * Math.min(1, st * 40); if (v[i] > 0) v[i] *= .9; } }
    }
    if (this.onlip) { const over = this.level() - this.H; const l = h[1] + over, r = h[COLS - 2] + over; if (l > 1.5 * this.u) this.onlip(-1, l); if (r > 1.5 * this.u) this.onlip(1, r); }
  }
  draw(waves) {
    const { m, phi } = this, cos = Math.cos(phi), sin = Math.sin(phi); waves.set(this.h, this.row * COLS);
    let c, xc, wc;
    if (Math.abs(phi) < .3) { const y = m.height(this.fill); c = y * cos; xc = y * sin; wc = Math.max(1, m.inner(Math.min(y, this.H)) / cos); } else ({ c, xc, wc } = m.tipped(this.fill, phi));
    if (this.fill < .004) { c = -999; wc = 1; }
    const lay = [0, 1].map((i) => (this.parts[i] === undefined ? 1e5 : m.height(this.parts[i]) * cos)), b = this.blob, j = JUICE[b.juice], pad = 8 * this.u;
    return { uAt: [this.x, this.y + this.dy], uRot: [cos, sin], uBox: [-this.R - pad, -this.R * .19 - pad, this.R + pad, this.H + this.R * .19 + pad + 26 * this.u], uGeo: [this.R, this.H, this.T, this.B], uRow: (SHAPES[this.shape].row + .5) / NAMES.length, uWRow: (this.row + .5) / ROWS, uPl: [c, xc, wc], uLay: lay, uDeep: this.pale("deep"), uMid: this.pale("mid"), uGlow: this.pale("glow"), uBlob: [b.x, b.y, Math.max(1, b.r), b.a], uBD: j.deep, uBM: j.mid, uBG: j.glow, uTint: this.tint, uHit: [this.hit.x, this.hit.amp, this.hit.phase, Math.max(1, this.hit.wide)], uSeed: this.seed, uFizz: this.fizz * (1 - this.off), uFrost: this.frost, uOff: this.off, uRip: this.rip * (1 - this.off), uTicks: this.ticks, uOpen: this.alpha, uPulp: this.pulp ?? .5, uFoc: this.foc ?? [.44, .30], uAlpha: this.shine };
  }
  pale(key) { // juice goes milky and cold when the PC behind it is off
    if (this.off < .002) return this[key]; const cold = { deep: [.88, .93, .98], mid: [.96, .98, 1], glow: [1, 1, 1] }[key], t = this.off * .56, out = new Float32Array(9);
    for (let i = 0; i < 9; i++) out[i] = this[key][i] + (cold[i % 3] - this[key][i]) * t; return out;
  }
  onWall(clip = 0) { // and the colored shadow it leaves on the tiles
    const u = this.u; return this.light({ uAt: [this.x + (26 + this.R * .16) * u, this.y + 16 * u], uBox: [-this.R - 14 * u, -this.H - 14 * u, this.R + 14 * u, 14 * u], uWallOn: 1, uClip: clip - 16 * u });
  }
  light(extra = {}) { // colored light on whatever it stands on
    const y = this.fill < .004 ? 0 : this.m.height(this.fill), R = this.R, H = this.H;
    return { uAt: [this.x, this.y], uBox: [-R * 1.15, -R * .3 - 6, H * .62 + R * 1.3, H * .40], uRow: (SHAPES[this.shape].row + .5) / NAMES.length, uSize: [R, H], uLevel: y, uLay: [0, 1].map((i) => (this.parts[i] === undefined ? 1e5 : this.m.height(this.parts[i]))), uMid: this.pale("mid"), uGlow: this.pale("glow"), uSeed: this.seed, uClip: 1e5, uSoft: 0, uWallOn: 0, uGain: this.alpha, ...extra };
  }
}
