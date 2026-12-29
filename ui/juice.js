// Juice in a glass. Each <canvas class="juice"> gets one Juice: set how full it is and it pours, sloshes and settles.
// It takes its two colors from --a and --b on the element around it.
const Juice = (() => {
  "use strict";
  const COLS = 40, SPEED = (1.4 * COLS) ** 2; // a wave crosses any glass in about 0.7 seconds
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const all = new Set();
  let running = 0, last = 0, window_x = screenX, window_y = screenY;

  class Glass {
    constructor() {
      this.canvas = Object.assign(document.createElement("canvas"), { className: "juice" });
      this.canvas.setAttribute("aria-hidden", "true");
      this.pen = this.canvas.getContext("2d");
      this.h = new Float32Array(COLS + 1);
      this.v = new Float32Array(COLS + 1);
      this.w = this.t = this.level = this.want = this.rise = this.stream = 0;
      this.pouring = false;
      this.seed = Math.random() * 9;
      this.bubbles = Array.from({ length: 9 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random(), s: 0.5 + Math.random() }));
      this.watch = new ResizeObserver(() => this.fit());
      this.watch.observe(this.canvas);
      this.canvas.addEventListener("pointermove", (e) => {
        const r = this.canvas.getBoundingClientRect();
        this.poke((e.clientX - r.left) / r.width, Math.max(-46, Math.min(46, e.movementX * 3 + e.movementY * 2)));
      });
      all.add(this);
    }
    fit() {
      const sharp = devicePixelRatio || 1;
      this.w = this.canvas.clientWidth; this.t = this.canvas.clientHeight;
      if (!this.w || !this.t) return;
      this.canvas.width = this.w * sharp; this.canvas.height = this.t * sharp;
      this.pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      this.colors();
      this.draw(last / 1000);
      wake();
    }
    colors() { const css = getComputedStyle(this.canvas); this.a = css.getPropertyValue("--a"); this.b = css.getPropertyValue("--b"); wake(); }
    fill(level) { this.want = Math.min(1, Math.max(0, level)); if (still.matches) this.level = this.want; wake(); }
    pour(on) { this.pouring = on; wake(); }
    poke(at, power) { if (still.matches) return; for (let i = 0; i <= COLS; i++) this.v[i] += power * Math.exp(-(((i / COLS - at) * 9) ** 2)); wake(); }
    tip(power) { if (still.matches) return; for (let i = 0; i <= COLS; i++) this.v[i] += (i / COLS - 0.5) * power; wake(); }
    step(dt, time) {
      const { h, v } = this;
      this.rise += ((this.want - this.level) * 34 - this.rise * 10) * dt;
      this.level = Math.max(0, this.level + this.rise * dt);
      this.stream += ((this.pouring ? 1 : 0) - this.stream) * Math.min(1, dt * 7);
      if (this.stream > 0.5) this.poke(0.5 + Math.sin(time * 3) * 0.03, -170 * dt * (1 + Math.sin(time * 23) * 0.8));
      if (Math.abs(this.rise) > 0.05) this.poke(0.5 + Math.sin(time * 5 + this.seed) * 0.4, this.rise * 160 * dt * Math.sin(time * 9));
      const turns = Math.ceil(dt / 0.009), st = dt / turns, drag = Math.exp(-st * 1.9), most = Math.min(26, this.t * 0.13);
      for (let n = 0; n < turns; n++) {
        let mean = 0;
        for (let i = 0; i <= COLS; i++) v[i] = (v[i] + ((h[i - 1] ?? h[i]) + (h[i + 1] ?? h[i]) - 2 * h[i]) * SPEED * st) * drag;
        for (let i = 0; i <= COLS; i++) { h[i] = Math.max(-most, Math.min(most, h[i] + v[i] * st)); mean += h[i]; }
        mean /= COLS + 1;
        for (let i = 0; i <= COLS; i++) h[i] -= mean;
      }
      for (const b of this.bubbles) { b.y += (dt * b.s * (18 + this.stream * 40)) / Math.max(40, this.t * this.level); if (b.y > 1) { b.y = 0; b.x = Math.random(); } }
    }
    // How high the juice is at one spot, from 0 to 1 across. The slow swell keeps it from ever looking frozen.
    top(x, time, off = 0) {
      const at = x * COLS, i = Math.min(COLS - 1, Math.floor(at)), swell = still.matches ? 0 : Math.min(3.2, this.t * 0.014);
      return this.t * (1 - this.level) - (this.h[i] + (this.h[i + 1] - this.h[i]) * (at - i)) * (off ? 0.6 : 1) + Math.sin(time * 1.3 + x * 5.2 + this.seed + off) * swell + Math.sin(time * 0.8 - x * 3.1 + off * 2) * swell * 0.6;
    }
    line(time, off, lift) { const { pen, w } = this; pen.beginPath(); for (let i = 0; i <= COLS; i++) pen.lineTo((i / COLS) * w, this.top(i / COLS, time, off) - lift); }
    draw(time) {
      const { pen, w, t } = this;
      if (!w || !t || !this.a) return;
      pen.clearRect(0, 0, w, t);
      if (this.stream > 0.02) { // what's being poured in
        const x = w * (0.5 + Math.sin(time * 3) * 0.012), wide = Math.min(9, w * 0.07) * this.stream;
        pen.fillStyle = this.a; pen.fillRect(x - wide / 2, 0, wide, this.top(0.5, time) + 6);
      }
      if (this.level < 0.002) return;
      const high = t * (1 - this.level), body = () => { pen.lineTo(w, t); pen.lineTo(0, t); pen.closePath(); pen.fill(); };
      this.line(time, 2.2, Math.min(6, t * 0.024)); pen.globalAlpha = 0.45; pen.fillStyle = this.b; body(); pen.globalAlpha = 1; // the far side of the glass
      this.line(time, 0, 0);
      const color = pen.createLinearGradient(0, high, w * 0.35, t); color.addColorStop(0, this.a); color.addColorStop(1, this.b); pen.fillStyle = color; body();
      this.line(time, 0, -1); pen.strokeStyle = "#ffffffa6"; pen.lineWidth = 1.5; pen.stroke();
      pen.fillStyle = "#ffffff52";
      for (const b of this.bubbles.slice(0, Math.max(3, Math.round(w / 34)))) { const y = t - b.y * (t - this.top(b.x, time) - 6); if (y < t - 2) { pen.beginPath(); pen.arc(b.x * w, y, b.r * Math.min(2.6, 1 + w / 160), 0, 7); pen.fill(); } }
    }
  }

  function frame(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016), quiet = still.matches || !document.hasFocus();
    last = now;
    const dx = screenX - window_x, dy = screenY - window_y; window_x = screenX; window_y = screenY; // drag the window and it sloshes
    let busy = false;
    for (const g of all) {
      if (!g.canvas.isConnected || !g.t) continue; // not on screen, or not measured yet
      if (dx || dy) g.tip(Math.max(-500, Math.min(500, -dx * 14)) + dy * 3);
      if (!still.matches) g.step(dt, now / 1000);
      g.draw(now / 1000);
      busy ||= g.pouring || Math.abs(g.want - g.level) > 0.001 || Math.abs(g.v[8]) + Math.abs(g.v[30]) > 1.5;
    }
    // Rests when nobody's looking at the window, so it doesn't use up battery.
    running = quiet && !busy ? 0 : requestAnimationFrame(frame);
  }
  function wake() { if (!running && !document.hidden) { last = performance.now(); running = requestAnimationFrame(frame); } }
  addEventListener("focus", wake);
  document.addEventListener("visibilitychange", () => { cancelAnimationFrame(running); running = 0; wake(); });
  for (const change of [matchMedia("(prefers-color-scheme: dark)"), still]) change.addEventListener("change", () => all.forEach((g) => { g.fill(g.want); g.colors(); }));
  return Glass;
})();
