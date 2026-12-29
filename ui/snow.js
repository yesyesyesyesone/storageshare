// The snow: it falls, piles up on the panels, and you can roll it into snowballs. Only for looks, nothing in the app depends on it.
"use strict";

const snow = (() => {
  const sheets = ["snow", "balls"].map((id) => document.getElementById(id)); // behind the panels, and in front of them
  const [back, front] = sheets.map((canvas) => canvas.getContext("2d"));
  const yard = document.getElementById("yard");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const STEP = 4; // px between two heights in a pile
  const BIGGEST = 38; // px, half the width of the biggest snowball
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  let width = 0, height = 0, falling = true, frame = 0, last = 0, held = null, shown = "";
  let piles = new Map(), flakes = [], balls = [], puffs = [];

  /* ---- piles: a row of heights along the top of something */

  // Snow drifts, so a pile never fills up flat.
  const drift = (i) => 0.74 + 0.16 * Math.sin(i * 0.09 + 1) + 0.1 * Math.sin(i * 0.23);
  function room(pile, i) {
    const edge = Math.min(i, pile.h.length - 1 - i) * STEP;
    return pile.deep * drift(i + pile.seed) * (pile.floor ? 1 : Math.sqrt(clamp(edge / 26, 0, 1)));
  }
  function measure() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    for (const canvas of sheets) {
      const [w, tall] = [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
      if (canvas.width !== w || canvas.height !== tall) [canvas.width, canvas.height] = [w, tall];
    }
    for (const pen of [back, front]) pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    shown = ""; // resizing wipes the sheets
    [width, height] = [innerWidth, innerHeight];
    const next = new Map();
    const add = (key, box, deep, floor) => {
      const inset = floor ? 0 : 6;
      const size = Math.max(2, Math.floor((box.width - inset * 2) / STEP) + 2);
      const old = piles.get(key);
      const pile = { x: box.left + inset, y: floor ? box.bottom : box.top + 1, deep, floor, seed: next.size * 37, h: new Float32Array(size) };
      for (let i = 0; i < size; i++) pile.h[i] = old ? Math.min(old.h[Math.round((i / (size - 1)) * (old.h.length - 1))], deep * 1.3) : room(pile, i) * 0.8;
      next.set(key, pile);
    };
    for (const el of document.querySelectorAll(".part")) add(el.id, el.getBoundingClientRect(), 17);
    for (const el of document.querySelectorAll(".bar .btn")) add(el.id, el.getBoundingClientRect(), 7);
    const box = yard.getBoundingClientRect();
    add("yard", box, box.height * 0.62, true);
    piles = next;
    while (flakes.length < clamp(width / 7, 60, 190)) flakes.push(flake(Math.random() * height));
    wake();
  }
  const within = (pile, x) => x >= pile.x && x <= pile.x + (pile.h.length - 1) * STEP;
  function depth(pile, x) {
    const at = clamp((x - pile.x) / STEP, 0, pile.h.length - 1.001);
    return mix(pile.h[Math.floor(at)], pile.h[Math.floor(at) + 1], at % 1);
  }
  const holds = () => [...piles.values()].filter((pile) => pile.deep > 10); // buttons are too small for a snowball

  // Steep snow slides down until it's a gentle heap.
  function settle({ h }) {
    for (let i = 1; i < h.length; i++) {
      const over = Math.abs(h[i] - h[i - 1]) - STEP * 0.8;
      if (over > 0) { const slide = Math.sign(h[i] - h[i - 1]) * over * 0.3; h[i] -= slide; h[i - 1] += slide; }
    }
  }

  /* ---- falling */

  function flake(y = -8) {
    const size = 0.7 + Math.random() ** 2 * 2.8;
    return { x: Math.random() * (width + 80) - 40, y, size, speed: 16 + size * 17, sway: Math.random() * 6.3 };
  }
  function fall(dt, now) {
    const wind = Math.sin(now / 5200) * 13;
    flakes = flakes.map((f) => {
      const was = f.y;
      f.y += f.speed * dt;
      f.x += (wind + Math.sin(now / 900 + f.sway) * 9) * dt;
      if (f.size > 1.2) for (const pile of piles.values()) { // the tiny ones are far away and never land
        if (!within(pile, f.x)) continue;
        const top = pile.y - depth(pile, f.x);
        if (was > top || f.y < top) continue;
        const i = Math.round((f.x - pile.x) / STEP);
        for (const [by, much] of [[-1, 0.6], [0, 1], [1, 0.6]]) if (pile.h[i + by] < room(pile, i + by)) pile.h[i + by] += f.size * much * 0.8;
        return flake();
      }
      return f.y > height + 8 ? flake() : f;
    });
  }

  /* ---- snowballs */

  // Rolling takes snow off the ground and puts it on the ball.
  function gather(ball, pile, moved) {
    let got = 0;
    const from = Math.max(0, Math.ceil((ball.x - ball.r * 0.75 - pile.x) / STEP));
    const to = Math.min(pile.h.length - 1, Math.floor((ball.x + ball.r * 0.75 - pile.x) / STEP));
    for (let i = from; i <= to; i++) { const take = pile.h[i] * Math.min(0.5, Math.abs(moved) * 0.045); pile.h[i] -= take; got += take * STEP; }
    ball.r = Math.sqrt(ball.r ** 2 + (got * 0.75 * (1 - ball.r / BIGGEST)) / Math.PI);
  }
  function smash(ball, pile) {
    const spread = ball.r * 1.7;
    for (let i = 0; i < pile.h.length; i++) {
      const off = Math.abs(pile.x + i * STEP - ball.x) / spread;
      if (off < 1) pile.h[i] = Math.min(pile.h[i] + ball.r * 0.8 * (1 - off), Math.max(pile.h[i], pile.deep * 1.25));
    }
    puff(ball, 22);
    balls = balls.filter((one) => one !== ball);
  }
  function puff(ball, count) {
    for (let i = 0; i < count; i++) puffs.push({ x: ball.x + (Math.random() - 0.5) * ball.r, y: ball.y + ball.r * 0.5, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 330, size: 1.5 + Math.random() * ball.r * 0.16, life: 1 });
  }
  function rollOn(ball, pile, moved) {
    ball.sunk = true;
    ball.y = pile.y - depth(pile, ball.x) - ball.r + Math.min(ball.r * 0.3, depth(pile, ball.x) * 0.5);
    ball.turn += moved / ball.r;
    if (Math.abs(moved) > 0.2) gather(ball, pile, moved);
  }
  function carry(ball, dt) {
    const was = ball.x;
    ball.sunk = false;
    ball.x = clamp(mix(ball.x, held.x, Math.min(1, dt * 20)), ball.r, width - ball.r);
    // The nearest snow under your pointer. You can be a bit too low and it still rolls.
    const under = holds().filter((pile) => within(pile, ball.x) && pile.y - depth(pile, ball.x) > held.y - 44).sort((a, b) => a.y - b.y)[0];
    const lifted = !under || held.y + ball.r < under.y - depth(under, ball.x) - 10;
    if (lifted) ball.y = mix(ball.y, held.y, Math.min(1, dt * 20));
    else rollOn(ball, under, ball.x - was);
    ball.vx = mix(ball.vx, (ball.x - was) / dt, 0.3);
    ball.vy = lifted ? mix(ball.vy, (held.y - held.was) / dt, 0.3) : 0;
    held.was = held.y;
  }
  function move(ball, dt) {
    const bottom = ball.y + ball.r;
    ball.sunk = false;
    ball.vy += 1500 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < ball.r || ball.x > width - ball.r) { ball.x = clamp(ball.x, ball.r, width - ball.r); ball.vx *= -0.4; }
    if (ball.y > height + 200) { balls = balls.filter((one) => one !== ball); return; }
    for (const pile of holds()) {
      if (!within(pile, ball.x) || ball.vy < 0) continue;
      const deep = depth(pile, ball.x), top = pile.y - deep;
      if (ball.y + ball.r < top || bottom > (pile.floor ? Infinity : top + ball.r * 0.6 + 4)) continue;
      if (ball.vy > 980) return smash(ball, pile);
      const slope = (depth(pile, ball.x + 8) - depth(pile, ball.x - 8)) / 16;
      ball.vx = (ball.vx - slope * 420 * dt) * Math.exp(-dt * 1.9);
      if (Math.abs(ball.vx) < 7) ball.vx = 0;
      ball.vy = 0;
      rollOn(ball, pile, ball.vx * dt);
    }
  }
  // Two balls push each other apart, and one set gently on top of another sticks. That's how you build a snowman.
  function touch() {
    for (const ball of balls) ball.on = null;
    for (const a of balls) for (const b of balls) {
      if (a.y >= b.y || a === b) continue; // a is the upper one
      const dx = a.x - b.x, dy = a.y - b.y, apart = Math.hypot(dx, dy) || 1, over = a.r * 0.96 + b.r * 0.9 - apart;
      if (over <= 0) continue;
      const nx = dx / apart, ny = dy / apart;
      const lean = held?.ball === a ? 0 : held?.ball === b ? 1 : ny < -0.6 ? 1 : b.r ** 2 / (a.r ** 2 + b.r ** 2);
      a.x += nx * over * lean; a.y += ny * over * lean;
      b.x -= nx * over * (1 - lean);
      if (ny < -0.6 && held?.ball !== a) { a.on = b; a.vy = Math.min(a.vy, 0); a.vx = b.vx; a.x = mix(a.x, b.x, 0.12); a.turn *= 0.9; }
      else if (ny > -0.6) { const swap = (a.vx + b.vx) / 2; if (held?.ball !== a) a.vx = swap; if (held?.ball !== b) b.vx = swap; }
    }
  }

  /* ---- drawing */

  function drawPile(pile) {
    const pen = back;
    const { x, y, h } = pile;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x, y - h[0]);
    for (let i = 0; i < h.length - 1; i++) pen.quadraticCurveTo(x + i * STEP, y - h[i], x + (i + 0.5) * STEP, y - (h[i] + h[i + 1]) / 2);
    pen.lineTo(x + (h.length - 1) * STEP, y);
    pen.closePath();
    const shade = pen.createLinearGradient(0, y - pile.deep, 0, y);
    shade.addColorStop(0, "#FFFFFF");
    shade.addColorStop(1, pile.floor ? "#B9CDF2" : "#DCE8FB");
    pen.fillStyle = shade;
    pen.fill();
  }
  const DENTS = [[0.1, 0.62, 0.2], [2, 0.5, 0.15], [3.3, 0.68, 0.17], [4.4, 0.35, 0.22], [5.4, 0.72, 0.12]];
  function drawBall(ball, pen) {
    const { x, y, r } = ball;
    const shade = pen.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    shade.addColorStop(0, "#FFFFFF"); shade.addColorStop(0.6, "#EAF2FE"); shade.addColorStop(1, "#A9C1EA");
    pen.fillStyle = shade;
    pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
    pen.fillStyle = "rgb(110 145 205 / 0.2)";
    for (const [at, far, size] of DENTS) { pen.beginPath(); pen.ellipse(x + Math.cos(at + ball.turn) * r * far, y + Math.sin(at + ball.turn) * r * far, r * size, r * size * 0.7, at + ball.turn, 0, 7); pen.fill(); }
    if (ball.on && !balls.some((one) => one.on === ball)) { // the top of a stack gets a face
      pen.fillStyle = "#1B2340";
      for (const side of [-0.3, 0.3]) { pen.beginPath(); pen.arc(x + side * r, y - r * 0.2, r * 0.1, 0, 7); pen.fill(); }
      pen.fillStyle = "#FF7A1F";
      pen.beginPath(); pen.moveTo(x, y - r * 0.04); pen.lineTo(x + r * 0.75, y + r * 0.12); pen.lineTo(x, y + r * 0.2); pen.fill();
    }
  }
  function draw() {
    back.clearRect(0, 0, width, height);
    back.fillStyle = "#FFF";
    if (falls()) for (const f of flakes) { back.globalAlpha = 0.45 + f.size * 0.17; back.beginPath(); back.arc(f.x, f.y, f.size, 0, 7); back.fill(); }
    back.globalAlpha = 1;
    for (const pile of piles.values()) if (!pile.floor) drawPile(pile);
    for (const ball of balls) drawBall(ball, back);
    drawPile(piles.get("yard"));
    const look = [width, height, puffs.length, ...puffs.slice(0, 1).map((p) => p.life), ...balls.map((b) => [b.x, b.y, b.r, b.turn * b.r, b.on ? 1 : 0].map(Math.round))].join();
    if (look === shown) return; // nothing up front moved
    shown = look;
    front.clearRect(0, 0, width, height);
    for (const ball of balls) { // a ball sitting in snow keeps its bottom edge under it
      front.save(); front.beginPath(); front.rect(0, 0, width, ball.sunk ? ball.y + ball.r * 0.72 : height); front.clip(); drawBall(ball, front); front.restore();
    }
    front.fillStyle = "#FFF";
    for (const p of puffs) { front.globalAlpha = p.life; front.beginPath(); front.arc(p.x, p.y, p.size, 0, 7); front.fill(); }
    front.globalAlpha = 1;
  }

  /* ---- running it */

  const falls = () => falling && !calm.matches;
  const busy = () => falls() || held || puffs.length || balls.some((ball) => ball.vx || Math.abs(ball.vy) > 30);
  function tick(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.033);
    last = now;
    if (falls()) fall(dt, now);
    else for (const pile of piles.values()) for (let i = 0; i < pile.h.length; i++) if (pile.h[i] < room(pile, i)) pile.h[i] += dt * 3; // no snowfall, so it grows back while you play
    for (const ball of [...balls]) if (ball === held?.ball) carry(ball, dt); else move(ball, dt);
    touch();
    for (const pile of piles.values()) settle(pile);
    puffs = puffs.filter((p) => { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.7; return p.life > 0; });
    draw();
    frame = busy() ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  /* ---- your pointer */

  // Anything you can click in the app always wins over the snow.
  const over = (e, what) => Boolean(e.target.closest?.(what));
  const ballAt = (e) => !over(e, "a, button, input, label, dialog, [popover]") && balls.findLast((ball) => Math.hypot(ball.x - e.clientX, ball.y - e.clientY) < ball.r + 5);
  const pileAt = (e, x = e.clientX, y = e.clientY) => !over(e, ".part, a, button, input, dialog, [popover]") && holds().find((pile) => within(pile, x) && y > pile.y - depth(pile, x) - (pile.floor ? 30 : 12) && y < pile.y + 6);

  addEventListener("pointerdown", (e) => {
    if (e.button) return;
    let ball = ballAt(e);
    const pile = !ball && pileAt(e);
    if (!ball && !pile) return;
    e.preventDefault();
    if (!ball) {
      ball = { x: e.clientX, y: pile.y - depth(pile, e.clientX) - 5, r: 6, vx: 0, vy: 0, turn: 0, on: null };
      balls.push(ball);
      if (balls.length > 8) { puff(balls[0], 14); balls.shift(); }
    }
    held = { ball, x: e.clientX, y: e.clientY, was: e.clientY, id: e.pointerId };
    document.documentElement.classList.add("rolling");
    yard.classList.add("played");
    wake();
  });
  addEventListener("pointermove", (e) => {
    if (held) { if (e.pointerId === held.id) { held.x = e.clientX; held.y = e.clientY; } return; }
    document.documentElement.classList.toggle("snowy", Boolean(ballAt(e) || pileAt(e)));
  });
  function letGo(e) {
    if (!held || e.pointerId !== held.id) return;
    held.ball.vx = clamp(held.ball.vx, -1300, 1300);
    held.ball.vy = clamp(held.ball.vy, -1300, 1300);
    held = null;
    document.documentElement.classList.remove("rolling");
    wake();
  }
  addEventListener("pointerup", letGo);
  addEventListener("pointercancel", letGo);
  addEventListener("resize", measure);
  addEventListener("scroll", measure, { passive: true });
  calm.addEventListener("change", wake);
  const watch = new ResizeObserver(measure);
  for (const el of document.querySelectorAll("main, .bar .btn")) watch.observe(el);

  return { fall: (on) => { falling = on; measure(); } };
})();
