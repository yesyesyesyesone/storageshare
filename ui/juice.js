// A drinking glass with juice in it. Say how full it is, and it pours, sloshes and settles.
// Colors come from --a and --b on the element around it. Give it a float and that rides on top of the juice.
const Juice = (() => {
  "use strict";
  const COLS = 40, SPEED = (1.4 * COLS) ** 2; // a wave crosses any glass in about 0.7 seconds
  const RIM = 10, WALL = 5, BASE = 11; // how thick the glass is, in pixels
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const all = new Set();
  let running = 0, last = 0, atX = screenX, atY = screenY;

  class Glass {
    constructor() {
      this.canvas = Object.assign(document.createElement("canvas"), { className: "juice" });
      this.canvas.setAttribute("aria-hidden", "true");
      this.pen = this.canvas.getContext("2d");
      this.h = new Float32Array(COLS + 1);
      this.v = new Float32Array(COLS + 1);
      this.w = this.t = this.level = this.want = this.rise = this.stream = this.foam = this.foamWant = 0;
      this.pouring = this.frozen = false;
      this.float = null;
      this.seed = Math.random() * 9;
      this.bubbles = Array.from({ length: 9 }, () => ({ x: 0.1 + Math.random() * 0.8, y: Math.random(), r: 0.6 + Math.random(), s: 0.5 + Math.random() }));
      new ResizeObserver(() => this.fit()).observe(this.canvas);
      all.add(this);
    }
    fit() {
      const sharp = devicePixelRatio || 1;
      this.w = this.canvas.clientWidth; this.t = this.canvas.clientHeight;
      if (!this.w || !this.t) return;
      this.canvas.width = this.w * sharp; this.canvas.height = this.t * sharp;
      this.pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      this.lean = Math.min(16, this.w * 0.07); // narrower at the bottom, like a real one
      this.outside = this.shape(0, 0); this.inside = this.shape(WALL, BASE);
      this.colors();
      this.draw(last / 1000);
    }
    shape(wall, base) {
      const { w, t, lean } = this, low = t - base, r = Math.min(26, w * 0.2) - wall * 0.6, p = new Path2D(), slope = lean / t, x = (y) => slope * y + wall;
      p.moveTo(x(0), 0); p.lineTo(x(low - r), low - r); p.quadraticCurveTo(x(low), low, x(low) + r, low);
      p.lineTo(w - x(low) - r, low); p.quadraticCurveTo(w - x(low), low, w - x(low - r), low - r); p.lineTo(w - x(0), 0);
      return p;
    }
    colors() { const css = getComputedStyle(this.canvas); this.a = css.getPropertyValue("--a").trim(); this.b = css.getPropertyValue("--b").trim(); wake(); }
    fill(level) { this.want = Math.min(1, Math.max(0, level)); if (still.matches) this.level = this.want; wake(); }
    jump(level) { this.fill(level); this.level = this.want; this.rise = 0; } // stays right under your hand while you pull
    froths(foam) { this.foamWant = foam; if (still.matches) this.foam = foam; wake(); } // foam floats on top: the part you could do without
    pour(on) { this.pouring = on; wake(); }
    poke(at, power) { if (still.matches || this.frozen) return; for (let i = 0; i <= COLS; i++) this.v[i] += power * Math.exp(-(((i / COLS - at) * 9) ** 2)); wake(); }
    tip(power) { if (still.matches || this.frozen) return; for (let i = 0; i <= COLS; i++) this.v[i] += (i / COLS - 0.5) * power; wake(); }
    step(dt, time) {
      const { h, v } = this;
      this.rise += ((this.want - this.level) * 34 - this.rise * 10) * dt;
      this.level = Math.max(0, this.level + this.rise * dt);
      this.foam += (this.foamWant - this.foam) * Math.min(1, dt * 4);
      this.stream += ((this.pouring ? 1 : 0) - this.stream) * Math.min(1, dt * 7);
      if (this.stream > 0.5) this.poke(0.5 + Math.sin(time * 3) * 0.03, -170 * dt * (1 + Math.sin(time * 23) * 0.8));
      if (Math.abs(this.rise) > 0.05) this.poke(0.5 + Math.sin(time * 5 + this.seed) * 0.4, this.rise * 160 * dt * Math.sin(time * 9));
      const turns = Math.ceil(dt / 0.009), st = dt / turns, drag = Math.exp(-st * (this.frozen ? 14 : 1.9)), most = Math.min(26, this.t * 0.13);
      for (let n = 0; n < turns; n++) {
        let mean = 0;
        for (let i = 0; i <= COLS; i++) v[i] = (v[i] + ((h[i - 1] ?? h[i]) + (h[i + 1] ?? h[i]) - 2 * h[i]) * SPEED * st) * drag;
        for (let i = 0; i <= COLS; i++) { h[i] = Math.max(-most, Math.min(most, h[i] + v[i] * st)); mean += h[i]; }
        mean /= COLS + 1;
        for (let i = 0; i <= COLS; i++) h[i] -= mean;
      }
      if (!this.frozen) for (const b of this.bubbles) { b.y += (dt * b.s * (16 + this.stream * 40)) / Math.max(40, this.t * this.level); if (b.y > 1) { b.y = 0; b.x = 0.1 + Math.random() * 0.8; } }
    }
    // How high the juice is at one spot, from 0 to 1 across. The slow swell keeps it from ever looking stuck.
    top(x, time, off = 0) {
      const at = x * COLS, i = Math.min(COLS - 1, Math.floor(at)), swell = still.matches || this.frozen ? 0 : Math.min(3, this.t * 0.014);
      return RIM + (this.t - RIM - BASE) * (1 - this.level) - (this.h[i] + (this.h[i + 1] - this.h[i]) * (at - i)) * (off ? 0.6 : 1) + Math.sin(time * 1.3 + x * 5.2 + this.seed + off) * swell + Math.sin(time * 0.8 - x * 3.1 + off * 2) * swell * 0.6;
    }
    line(time, off, lift) { const { pen, w } = this; pen.beginPath(); for (let i = 0; i <= COLS; i++) pen.lineTo((i / COLS) * w, this.top(i / COLS, time, off) - lift); }
    froth(time) {
      const { pen, w } = this, deep = this.foam * (this.t - RIM - BASE), r = Math.max(5, Math.min(11, deep * 0.2)), n = Math.ceil(w / (r * 1.5));
      this.line(time, 0, 0);
      for (let i = n; i >= 0; i--) { const x = (i / n) * w; pen.arc(x, this.top(Math.min(1, x / w), time) + deep - r, r * (0.8 + 0.35 * Math.abs(Math.sin(i * 2.4 + this.seed))), 0, Math.PI); }
      pen.closePath(); pen.fillStyle = "#ffffffb8"; pen.fill();
      pen.fillStyle = "#ffffff96";
      for (let i = 0; i < w / 9; i++) { const x = (Math.sin(i * 12.9 + this.seed) * 0.5 + 0.5) * w, y = this.top(x / w, time) + (0.12 + 0.7 * Math.abs(Math.sin(i * 7.7))) * deep; pen.beginPath(); pen.arc(x, y, r * (0.2 + 0.35 * Math.abs(Math.sin(i * 3.3))), 0, 7); pen.fill(); }
    }
    draw(time) {
      const { pen, w, t } = this;
      if (!w || !t || !this.a) return;
      const y = this.top(0.5, time);
      this.float?.classList.toggle("high", this.level > 0.72);
      if (this.float) this.float.style.transform = `translate(-50%, ${y.toFixed(1)}px) rotate(${(Math.atan2(this.top(0.62, time) - this.top(0.38, time), w * 0.24) * 0.8).toFixed(3)}rad)`;
      pen.clearRect(0, 0, w, t);
      pen.fillStyle = this.b; pen.globalAlpha = 0.17; pen.fill(this.outside); pen.globalAlpha = 1; // the glass is tinted by what's in it
      pen.save(); pen.clip(this.inside);
      pen.fillStyle = "#ffffff9e"; pen.fillRect(0, 0, w, t);
      if (this.stream > 0.02) { const x = w * (0.5 + Math.sin(time * 3) * 0.012), wide = Math.min(11, w * 0.09) * this.stream; pen.fillStyle = this.a; pen.fillRect(x - wide / 2, 0, wide, y + 6); } // what's being poured in
      if (this.level > 0.002) {
        const body = () => { pen.lineTo(w, t); pen.lineTo(0, t); pen.closePath(); pen.fill(); };
        this.line(time, 2.2, this.frozen ? 0 : Math.min(7, t * 0.026)); pen.globalAlpha = 0.42; pen.fillStyle = this.a; body(); pen.globalAlpha = 1; // the far side
        this.line(time, 0, 0);
        const color = pen.createLinearGradient(0, y, w * 0.3, t); color.addColorStop(0, this.a); color.addColorStop(1, this.b); pen.fillStyle = color; body();
        if (this.foam > 0.004) this.froth(time);
        this.line(time, 0, -1.5); pen.strokeStyle = "#ffffffb3"; pen.lineWidth = 2; pen.stroke();
        pen.fillStyle = "#ffffff66";
        if (!this.frozen) for (const b of this.bubbles.slice(0, Math.max(3, Math.round(w / 40)))) { const at = t - BASE - b.y * (t - BASE - this.top(b.x, time) - 6); pen.beginPath(); pen.arc(b.x * w, at, b.r * Math.min(3, 1 + w / 150), 0, 7); pen.fill(); }
      }
      const gleam = WALL + this.lean * 0.5 + Math.min(12, w * 0.07); // the light on the side of the glass
      pen.lineCap = "round"; pen.strokeStyle = "#ffffff85"; pen.lineWidth = Math.min(7, Math.max(3, w * 0.03));
      pen.beginPath(); pen.moveTo(gleam, RIM + 14); pen.lineTo(gleam + this.lean * 0.34, RIM + 14 + Math.min(120, t * 0.34)); pen.stroke();
      pen.restore();
    }
  }

  function frame(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016), dx = screenX - atX, dy = screenY - atY;
    last = now; atX = screenX; atY = screenY;
    let busy = false;
    for (const g of all) {
      if (!g.canvas.isConnected || !g.t) continue; // not on screen, or not measured yet
      if (dx || dy) g.tip(Math.max(-500, Math.min(500, -dx * 14)) + dy * 3); // move the window and it sloshes
      if (!still.matches) g.step(dt, now / 1000);
      g.draw(now / 1000);
      busy ||= g.pouring || Math.abs(g.want - g.level) > 0.001 || Math.abs(g.foamWant - g.foam) > 0.001 || Math.abs(g.v[8]) + Math.abs(g.v[30]) > 1.5;
    }
    // Rests when nobody's looking at the window, so it doesn't use up battery.
    running = (still.matches || !document.hasFocus()) && !busy ? 0 : requestAnimationFrame(frame);
  }
  function wake() { if (!running && !document.hidden) { last = performance.now(); running = requestAnimationFrame(frame); } }
  addEventListener("focus", wake);
  document.addEventListener("visibilitychange", () => { cancelAnimationFrame(running); running = 0; wake(); });
  still.addEventListener("change", () => all.forEach((g) => g.fill(g.want)));
  document.addEventListener("pointermove", (e) => { // wave your mouse through it
    for (const g of all) {
      if (!g.canvas.isConnected) continue;
      const r = g.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x >= 0 && x <= 1 && e.clientY > r.top && e.clientY < r.bottom) g.poke(x, Math.max(-46, Math.min(46, e.movementX * 3 + e.movementY * 2)));
    }
  });
  Object.assign(Glass, { RIM, BASE });
  return Glass;
})();
