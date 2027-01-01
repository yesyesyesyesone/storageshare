// Plays the pour as you scroll: 180 pictures, and the one you see depends on how far down the page you are.
// There are two sets, one made for the white page and one for the black.
"use strict";
(async () => {
  const COUNT = 180, FOCUS = 0.635; // the cups sit this far across each picture
  const root = document.documentElement, pour = document.getElementById("top"), canvas = document.getElementById("film"), pen = canvas.getContext("2d");
  const tags = { sam: document.getElementById("sam"), you: document.getElementById("you") };
  const stops = [...document.querySelectorAll("section")].map((one) => +one.style.getPropertyValue("--at"));
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), night = matchMedia("(prefers-color-scheme: dark)");
  const look = () => root.dataset.look || (night.matches ? "dark" : "light");
  const sets = { light: [], dark: [] };
  const track = await fetch("pour/track.json").then((r) => r.json()).catch(() => []);
  let at = 0, moved = false, shown = null, running = 0, last = 0, box = {};

  const scrolled = () => Math.min(1, Math.max(0, scrollY / Math.max(1, pour.offsetHeight - innerHeight)));
  const nearest = (p) => stops.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
  const target = () => (calm.matches ? nearest(scrolled()) : scrolled()); // calm: the picture only changes when the next words arrive

  function measure() {
    const sharp = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, size = Math.max(w / 1600, h / 900), middle = w > 760 && innerWidth > innerHeight ? FOCUS : 0.5;
    canvas.width = w * sharp; canvas.height = h * sharp;
    box = { w, h, sharp, wide: 1600 * size, tall: 900 * size, x: Math.min(0, Math.max(w - 1600 * size, middle * w - FOCUS * 1600 * size)), y: (h - 900 * size) / 2, top: canvas.offsetTop };
    shown = null; draw();
  }
  function label(tag, [x, y], down, size, on) {
    tag.style.visibility = on ? "visible" : "hidden";
    tag.lastElementChild.textContent = on ? `${size} GB` : "";
    if (on) tag.style.transform = `translate(${box.x + x * box.wide}px, ${box.top + box.y + (1 - y + down) * box.tall}px) translate(-50%, -50%)`;
  }
  // Unpacks the next few pictures before they're needed, so none of them holds up the scroll.
  function ready(set, now) { for (let d = -6; d <= 6; d++) { const one = set[now + d]; if (one && !one.unpacked) { one.unpacked = true; one.decode().catch(() => {}); } } }
  function draw() {
    window.pour = at;
    const set = sets[look()], now = Math.round(at * (COUNT - 1));
    let best = -1;
    for (let d = 0; d < COUNT && best < 0; d++) best = set[now - d] ? now - d : set[now + d] ? now + d : -1;
    if (best < 0) return;
    ready(set, now);
    if (set[best] === shown) return;
    shown = set[best];
    pen.setTransform(box.sharp, 0, 0, box.sharp, 0, 0); pen.clearRect(0, 0, box.w, box.h);
    pen.drawImage(shown, box.x, box.y, box.wide, box.tall);
    const t = track[best];
    if (t) { label(tags.sam, t.samAt, 0.36, t.sam, t.samAt[1] > 0 && t.samAt[1] < 1); label(tags.you, t.youAt, 0.69, t.you, t.youAt[1] > 0.5); }
    dispatchEvent(new Event("poured"));
  }
  function frame(time) {
    const gap = target() - at, dt = Math.min(0.05, (time - last) / 1000); last = time;
    at = calm.matches || Math.abs(gap) < 0.0004 ? at + gap : at + gap * (1 - Math.exp(-dt * 17)); // catches up softly, so a mouse wheel doesn't jerk it
    draw();
    running = at === target() ? 0 : requestAnimationFrame(frame);
  }
  const wake = () => { if (!running) { last = performance.now(); running = requestAnimationFrame(frame); } };

  const load = (name, i, again = true) => new Promise((done) => {
    if (sets[name][i]) return done();
    const picture = new Image();
    picture.onload = () => { sets[name][i] = picture; draw(); done(); };
    picture.onerror = () => (again ? setTimeout(() => load(name, i, false).then(done), 600) : done()); // one more try if the connection drops
    picture.src = `pour/${name}/${String(i).padStart(3, "0")}.webp`;
  });
  // What you're looking at comes first, then the ending, then a rough set so scrolling works right away, then the ones in between.
  async function fill() {
    // Phones get every second picture. So does anyone saving data. The fine ones wait until you start to scroll.
    const light = matchMedia("(pointer: coarse) and (max-width: 760px)").matches || navigator.connection?.saveData, steps = [16, 8, 4, 2, 1].filter((step) => step >= (light ? 2 : 1) && (moved || step >= 4));
    const name = look(), order = new Set([Math.round(at * (COUNT - 1)), COUNT - 1]);
    for (const step of steps) for (let i = 0; i < COUNT; i += step) order.add(i);
    const list = [...order];
    await load(name, list.shift());
    await Promise.all(Array.from({ length: 6 }, async () => { while (list.length && name === look()) await load(name, list.shift()); }));
  }

  addEventListener("scroll", () => { wake(); if (!moved) { moved = true; fill(); } }, { passive: true });
  addEventListener("resize", () => { measure(); wake(); });
  addEventListener("look", () => { draw(); fill(); });
  calm.addEventListener("change", wake);
  at = target(); measure(); fill();
})();
