// Storage Share, made of nothing but letters. The window is packed full of words; when one grows, the rest get squeezed.
import { setWeight } from "./rubber.js";
import { Sheet, Word, stepWord, trace, pathOf, hit, breakLines, clamp, mix } from "./sheet.js";

const LEMON = "#ffd92e", RED = "#d9260a", FOREST = "#0b5239", COBALT = "#2340f2", PINK = "#ffafd8", ORANGE = "#ff5220", WHITE = "#fff9f0", INK = "#08231a";
// Each group's color, everywhere it's used: the wall, a wall whose PC is off, the empty part of a name, the used part, a thin name, and small words.
const TINT = {
  orange: { wall: ORANGE, night: "#c93406", empty: "#7a1700", full: WHITE, thin: "#ffc0a3", text: INK, nightText: WHITE },
  green: { wall: "#0e7a4f", night: "#0a5a3a", empty: "#04301f", full: WHITE, thin: "#a5dcc2", text: WHITE, nightText: WHITE },
  blue: { wall: "#3b7cff", night: "#235ad0", empty: "#0b2a7a", full: WHITE, thin: "#bcd3ff", text: INK, nightText: WHITE },
  pink: { wall: "#f2559f", night: "#b82f73", empty: "#6e0c3c", full: WHITE, thin: "#ffc9e2", text: INK, nightText: WHITE },
  gold: { wall: "#f5a300", night: "#b87400", empty: "#6b3f00", full: WHITE, thin: "#ffe2a8", text: INK, nightText: INK },
};
const THIN = 240; // how skinny a name gets when its PC is off
const INKS = { orange: RED, green: "#0a5f3d", blue: "#1d3fd0", pink: "#a80f5c", gold: "#8a4b00" }; // names over the pink, in their group's color
const $ = (id) => document.getElementById(id), canvas = $("c"), ctx = canvas.getContext("2d", { alpha: false });
const still = matchMedia("(prefers-reduced-motion: reduce)"), { gb, names } = core;
const sheet = new Sheet(); sheet.calm = still.matches;
const pointer = { x: -999, y: -999, on: 0, goal: 0 }; sheet.lens = { x: 0, y: 0, r: 230, on: 0 };
still.addEventListener("change", () => { sheet.calm = still.matches; dirty = true; });

let W = innerWidth, H = innerHeight, now = 0, dirty = true, snap = true, grab = null;
const view = { mode: still.matches ? "rest" : "intro", hover: null, focus: null, ask: 100, make: 20, relief: null, live: null, code: null, typed: "", drop: false, says: {}, sag: 10, sagV: 0, sagGoal: 10 };

/* ---- words, colored areas and page elements. Ask for one by name while laying out; ones nobody asks for go away. */

const words = new Map(), areas = new Map(), els = new Map(); let seen = new Set();
function word(key, text, opts = {}) {
  let w = words.get(key);
  if (!w) { w = new Word(text, opts); w.key = key; w.born = now; words.set(key, w); }
  Object.assign(w, opts); w.setText(text); w.leaving = 0; seen.add(key); return w;
}
function area(key, x0, y0, x1, y1, color) {
  let a = areas.get(key); if (!a) areas.set(key, (a = { rect: [x0, y0, x1, y1], vel: [0, 0, 0, 0] }));
  a.goal = [x0, y0, x1, y1]; a.color = color; if (snap) { a.rect = [...a.goal]; a.vel.fill(0); } seen.add("a:" + key); return a;
}
function el(key, home, tag, cls, setup) {
  let e = els.get(key);
  if (!e) { const node = document.createElement(tag); node.className = cls; e = { node, x: null, vx: 0, vy: 0, home }; if (tag === "button") node.type = "button"; setup?.(node); $(home).append(node); els.set(key, e); }
  seen.add("e:" + key); return e;
}
const say = (e, text) => { const spot = e.node.querySelector(":scope > span") ?? e.node; if (spot.textContent !== text) { spot.textContent = text; e.size = null; } return e; };
const seat = (e, x, y, w, h) => { e.goal = [x, y, w, h]; e.follow = null; return e; };
const pill = (key, home, text, press, colors) => { const e = el(key, home, "button", "pill", (n) => { n.append(document.createElement("span")); n.onclick = () => els.get(key)?.press(); }); e.press = press; for (const [k, v] of Object.entries(colors)) e.node.style.setProperty("--" + k, v); return say(e, text); };
const wide = (e) => (e.size ??= e.node.offsetWidth);
/** Lays pills and short texts side by side from the left, or from the right. */
function rowOf(items, x, y, right) { let at = x; for (const e of right ? [...items].reverse() : items) { const w = wide(e); if (right) at -= w; seat(e, at, y); at += right ? -(e.gap ?? 8) : w + (e.gap ?? 8); } return at; }

function tell(where, text) { clearTimeout(view.says[where]?.timer); view.says[where] = { text, timer: setTimeout(() => { delete view.says[where]; dirty = true; }, 5200) }; $("news").textContent = text; dirty = true; }

/* ---- where everything goes */

const pointed = () => { const k = view.hover ?? view.focus; return k?.startsWith("file:") ? k.slice(5) : null; };
const active = (key) => view.hover === key || (!view.hover && view.focus === key);
const parts = (text) => text.split(" ").map((w) => [...w].length);

function layout() {
  seen = new Set();
  const big = view.mode !== "rest", busy = view.mode === "enter" || view.mode === "request", sending = core.sending();
  const cut = { rest: [0.46, 0.54, 0.47, 0.585], intro: [0, 1, 0, 1], request: [0.2, 0.79, 0.27, 0.775], enter: [0.22, 0.78, 0.29, 0.75] }[view.mode];
  let [xB, xT, yL, yR] = [cut[0] * W, cut[1] * W, cut[2] * H, cut[3] * H];
  if (view.mode === "rest") { const half = Math.max(48, W * 0.04); xB = W / 2 - half; xT = W / 2 + half; if (yR - yL < 88) { yL -= (88 - yR + yL) / 2; yR = yL + 88; } if (view.hover === "enter" || view.focus === "enter") { xB -= 14; xT += 14; yL -= 12; yR += 12; } if (view.drop) { yL -= H * 0.08; xB += W * 0.02; } }
  const early = view.mode === "intro", pad = early ? 0 : clamp(H * 0.011, 8, 13), gap = clamp(H * 0.009, 6, 10), sp = early ? 0 : clamp(H * 0.046, 30, 50) * (busy ? 0.75 : 1), strip = big ? 0 : 46;
  Object.assign(view, { xB, xT, yL, yR });

  topLeft(xT, yL, pad, gap, sp, strip);
  topRight(xT, yR, pad, gap, sp, sending);
  bottomLeft(xB, yL, pad, gap, sp, strip, sending);
  bottomRight(xB, yR, pad, gap, sp, strip);
  center(xB, xT, yL, yR, pad, gap);

  for (const [key, w] of words) if (!seen.has(key)) { // squeezed out by its neighbors
    if (!w.leaving) { w.leaving = now; const r = w.goal ?? w.rect; if (r) w.goal = w.turn || key.startsWith("give:") ? [r[0], r[1], r[0], r[3]] : [r[0], r[3], r[2], r[3]]; }
    if (snap || now - w.leaving > 0.5) words.delete(key);
  }
  for (const key of areas.keys()) if (!seen.has("a:" + key)) areas.delete(key);
  for (const [key, e] of els) if (!seen.has("e:" + key)) { if (view.focus === e.key) view.focus = null; e.node.remove(); els.delete(key); }
  if (snap) for (const w of words.values()) if (w.goal) w.put(...w.goal, true);
  snap = false; dirty = false;
}

/** A button over a word that isn't seen but can be tabbed to, plus the small line that opens under the word. */
function cover(key, home, label, caption, color) {
  const h = el("hit:" + key, home, "button", "hit", (n) => { n.onfocus = () => { if (n.matches(":focus-visible")) { view.focus = key; dirty = true; } }; n.onblur = () => { if (view.focus === key) { view.focus = null; dirty = true; } }; n.onclick = () => tap(key); });
  h.key = key; h.follow = key; h.node.style.setProperty("--ring", color); if (h.label !== label) h.node.setAttribute("aria-label", (h.label = label));
  if (caption) { const c = el("cap:" + key, home, "span", "cap", (n) => n.setAttribute("aria-hidden", "true")); c.under = key; c.node.style.color = color; say(c, caption); c.node.classList.toggle("show", active(key)); }
  return h;
}
const CAP = 23;

function topLeft(X, Y, pad, gap, sp, strip) {
  const pc = core.computer(), disks = pc.disks, full = disks.filter((d) => d.full), roomy = disks.filter((d) => !d.full);
  area("tl", 0, 0, X, Y, LEMON);
  word("device", pc.name, { turn: -1, color: INK, oneLine: true, magnify: 0, q: 0.2 }).put(pad, pad, pad + sp, Y - pad);
  const x0 = pad * 2 + sp, x1 = X - pad, A = Math.max(1, Y - pad * 2), per = A * 0.0019, extra = view.relief ? view.relief.size * view.relief.lift : 0, lifted = view.relief?.lift === 1, able = full.length && strip ? strip : 0;
  const low = Math.min(26, A * 0.12), leftH = (d) => clamp((d.left + extra) * per, low, A * 0.36), rowH = (d) => clamp(d.left * per, Math.min(44, A * 0.2), A * 0.36);
  const capped = disks.filter((d) => active("disk:" + d.name)).length * CAP;
  let slab = full.length ? (A - able - capped - full.reduce((n, d) => n + leftH(d) + gap, 0) - roomy.reduce((n, d) => n + rowH(d) + gap, 0) - (full.length - 1) * gap) / full.length : 0, y = pad;
  const share = full.length ? 0 : (A - capped - gap * (roomy.length - 1)) / roomy.length;
  disks.forEach((d) => {
    const key = "disk:" + d.name, tone = d.full && !lifted ? RED : FOREST, cap = active(key) ? CAP : 0;
    cover(key, "tl", `${d.name}: ${gb(d.left)} left of ${gb(d.size)}${d.full ? ". Almost full" : ""}`, d.sharing ? `${gb(d.size - d.left)} of ${gb(d.size)} used. Friends get ${gb(d.friends)} of that.` : `${gb(d.size - d.left)} of ${gb(d.size)} used`, INK);
    const name = word(key, d.name, { level: 1 - d.left / d.size, empty: d.full && !lifted ? "#ff9d00" : "#a9b81c", full: tone, oneLine: true }), left = word("left:" + d.name, `${Math.round(d.left)} GB left`, { color: tone, oneLine: true });
    if (d.full) {
      name.put(x0, y, x1, y + slab); y += slab + cap + gap * 0.6; const h = leftH(d); left.crushed = !lifted; name.heavy = true;
      if (view.relief) { const cutX = mix(x0, x1, 0.54); left.put(x0, y, cutX - gap * 1.5, y + h); word("relief", `+${Math.round(view.relief.size)} GB`, { color: view.relief.color, oneLine: true, q: 0.45 }).put(cutX + gap * 0.5, y, x1, y + h); }
      else left.put(x0, y, x1, y + h);
      y += h + gap * 1.4;
      if (able && d === full[0]) {
        const colors = { back: lifted ? FOREST : RED, text: WHITE, ring: INK }, step = (n) => () => { view.ask = clamp(view.ask + n, 10, 500); dirty = true; };
        const items = [pill("request", "tl", "Request storage", () => core.ask(view.ask, disks.indexOf(d)), colors), stepper("less", "tl", "−", "Ask for less", step(-10), { back: INK, text: LEMON, ring: INK }), amount("ask", "tl", gb(view.ask), INK), stepper("more", "tl", "+", "Ask for more", step(10), { back: INK, text: LEMON, ring: INK })];
        items[0].gap = 16; items[1].gap = items[2].gap = 2; const end = rowOf(items, x0, y + 1);
        const said = view.says.tl; if (said) line("tlsay", "tl", said.text, INK, end + 12, y + 1, x1 - end - 12, 38);
        y += able;
      }
    } else { const h = share || rowH(d), cutX = mix(x0, x1, 0.41); name.put(x0, y, cutX - gap * 1.6, y + h); left.crushed = false; left.put(cutX + gap * 1.2, y, x1, y + h); y += h + cap + gap; }
  });
}
const stepper = (key, home, text, label, press, colors) => { const e = pill(key, home, text, press, colors); e.node.classList.add("round"); e.node.setAttribute("aria-label", label); return e; };
const amount = (key, home, text, color) => { const e = say(el("amount:" + key, home, "span", "amount"), text); e.node.style.color = color; e.node.style.minWidth = "76px"; return e; };
function line(key, home, text, color, x, y, w, h) { const e = say(el(key, home, "p", "line wrap"), text); e.node.style.color = color; seat(e, x, y, Math.max(0, w), h); return e; }

const hold = (id) => { const s = core.sending(); return s && !s.paused && s.to === id; };
function topRight(X, Y, pad, gap, sp, sending) {
  const groups = core.groups().filter((g) => g.friends.length || core.groups().length < 6), aim = pointed(), file = aim && core.files().find((f) => f.name === aim);
  const heft = (f) => Math.max(40, f.gives) * (f.on ? 1 : 0.72) * (hold(f.id) ? 1.45 : 1) * (file?.with.includes(f.id) ? 1.22 : 1) * (view.hover === "friend:" + f.id ? 1.1 : 1);
  const total = groups.reduce((n, g) => n + (g.friends.reduce((m, f) => m + heft(f), 0) || 30), 0), x0 = X + pad, x1 = W - pad * 2 - sp;
  const caps = groups.flatMap((g) => g.friends).filter((f) => active("friend:" + f.id)).length * CAP, rows = groups.reduce((n, g) => n + Math.max(1, g.friends.length), 0);
  const room = Y - caps - groups.length * pad * 2 - (rows - groups.length) * gap; let y = 0;
  groups.forEach((g, gi) => {
    const tint = TINT[g.color] ?? TINT.orange, top = y; y += pad; let split = [];
    g.friends.forEach((f, i) => {
      const key = "friend:" + f.id, h = (heft(f) / total) * room, cap = active(key) ? CAP : 0, sent = sending && sending.copy === 2 && sending.both[0] === f.id ? sending.size : sending?.to === f.id ? sending.sent : 0;
      if (i) y += gap;
      const w = word(key, f.name, { level: clamp((f.used + sent) / Math.max(1, f.gives), 0, 1), empty: f.on ? tint.empty : tint.thin, full: tint.full, oneLine: true, friend: f.id, q: 0.42 });
      w.bandGoal = file?.with.includes(f.id) ? file.size / f.gives : 0; w.put(x0, y, x1, y + h);
      if (w.off === undefined) { w.off = w.limp = !f.on; if (w.off) for (const l of w.letters) { l.fall = 1; l.weight = l.goal = THIN; } }
      cover(key, "tr", `${f.name}, ${f.on ? "on" : "off"}. ${Math.round(f.used)} of ${gb(f.gives)} used`, `${Math.round(f.used)} of ${gb(f.gives)} used${f.on ? "" : `. ${f.name}'s PC is off`}`, f.on ? tint.text : tint.nightText);
      split.push([f, y - (i ? gap / 2 : pad), y + h + cap + gap / 2]); y += h + cap;
    });
    if (!g.friends.length) y += (30 / total) * room;
    y += pad; if (gi === groups.length - 1) y = Y;
    area("zone:" + g.id, X, top, W, y, tint.wall).group = true;
    for (const [f, a, b] of split) if (!f.on) area("night:" + f.id, X, a, W, f === split.at(-1)[0] ? y : b, tint.night).group = true;
    word("group:" + g.id, g.name, { turn: 1, color: tint.text, oneLine: true, magnify: 0, q: 0.2 }).put(W - pad - sp, top + pad, W - pad, y - pad);
  });
}

/** Packs the files into rows so each name gets space for how big the file is and still reads well. Two stacked names side by side read as one, so it avoids those. */
function packRows(items, w, h, gap) {
  const n = items.length, sum = items.reduce((a, f) => a + f.heft, 0), best = [{ cost: 0, from: -1 }];
  for (let to = 1; to <= n; to++) { best[to] = { cost: 1e9 }; for (let from = Math.max(0, to - 4); from < to; from++) { const row = items.slice(from, to), part = row.reduce((a, f) => a + f.heft, 0), rh = (part / sum) * h - gap; let cost = best[from].cost, tall = 0; for (const f of row) { const cw = (f.heft / part) * w - gap * 1.5, side = f.foot && cw > BESIDE, fit = breakLines(f.parts, side ? cw - 170 : cw, side ? rh : rh - f.foot); cost += fit.cost * (0.6 + f.heft / sum) + (f.foot && (f.heft / part) * w < 165 ? 3 : 0); if (fit.lines.length > 1) tall++; } if (tall > 1) cost += 0.7 * tall; if (cost < best[to].cost) best[to] = { cost, from }; } }
  const rows = []; for (let to = n; to > 0; to = best[to].from) rows.unshift(items.slice(best[to].from, to)); return rows;
}
const BESIDE = 390; // a name this wide has its button next to it, not under it
function bottomLeft(X, Y, pad, gap, sp, strip, sending) {
  area("bl", 0, Y, X, H, COBALT);
  word("files", "Your files", { turn: -1, color: LEMON, oneLine: true, magnify: 0, q: 0.2 }).put(pad, Y + pad, pad + sp, H - pad);
  const x0 = pad * 2 + sp, x1 = X - pad, w = Math.max(1, x1 - x0), y0 = Y + pad, foot = view.mode === "rest" ? 42 : 0, colors = { back: LEMON, text: INK, ring: WHITE };
  const newest = sending ? null : core.files().findLast((f) => f.original)?.name, list = core.files().map((f) => ({ ...f, foot: f.original && (f.name === newest || active("file:" + f.name)) ? foot : 0 })); if (sending) list.push({ name: sending.name, size: sending.size, with: sending.both, sending: true, foot: 0 });
  for (const f of list) { f.heft = Math.max(5, f.size) ** 0.82 + (f.foot ? 7 : 0); f.parts = parts(f.name); } list.sort((a, b) => b.size - a.size);
  const h = Math.max(1, H - pad - strip - y0), rows = view.rows?.key === `${list.map((f) => f.name)}|${newest}|${w | 0}|${h | 0}` ? view.rows.rows.map((r) => r.map((name) => list.find((f) => f.name === name))) : packRows(list.map((f) => ({ ...f, foot: f.name === newest ? foot : 0 })), w, h, gap);
  view.rows = { key: `${list.map((f) => f.name)}|${newest}|${w | 0}|${h | 0}`, rows: rows.map((r) => r.map((f) => f.name)) };
  const lift = (f) => f.heft * (active("file:" + f.name) ? 1.3 : 1), sums = rows.map((r) => r.reduce((a, f) => a + f.heft, 0) * (r.some((f) => active("file:" + f.name)) ? 1.18 : 1)), all = sums.reduce((a, b) => a + b, 0);
  let y = y0;
  rows.forEach((row, i) => {
    const rh = (sums[i] / all) * (h - gap * (rows.length - 1)), part = row.reduce((a, f) => a + lift(f), 0); let x = x0;
    for (const f of row) {
      const key = "file:" + f.name, cw = (lift(f) / part) * (w - gap * 3 * (row.length - 1)), on = active(key), cap = on ? CAP : 0, side = f.foot && cw > BESIDE, bottom = y + rh - cap - (side ? 0 : f.foot), end = x + cw - (side ? 170 : 0);
      const name = word(key, f.name, { color: on ? LEMON : WHITE, ghost: f.original || f.here, q: 0.3 }); name.put(x, y, end, bottom); for (const l of name.letters) if (!l.away) l.goal = f.stuck ? THIN : 900; // thin means you can't reach it
      const who = names(f.with.map((id) => core.friend(id).name));
      cover(key, "bl", f.sending ? `${f.name}, ${gb(f.size)}, sending to ${who}` : `${f.name}, ${gb(f.size)}, with ${who}${f.stuck ? ". Can't open right now" : ""}`, f.sending ? `${gb(f.size)}, going to ${who}` : `${gb(f.size)}, with ${who}`, on ? LEMON : WHITE);
      if (f.original && f.foot) { const e = pill("del:" + f.name, "bl", "Delete original", () => core.deleteOriginal(f.name), { back: PINK, text: INK, ring: WHITE }); e.node.setAttribute("aria-label", `Delete original of ${f.name}`); if (side) seat(e, x + cw - wide(e), (y + bottom) / 2 - 19); else seat(e, x, bottom + cap + 4); }
      x += cw + gap * 3;
    }
    y += rh + gap;
  });
  if (strip) {
    const sy = H - pad - 38, items = [pill("send", "bl", "Send a file", () => { const r = core.send(); if (r.no) tell("bl", r.no); }, colors)]; if (sending) items.push(pill("pause", "bl", sending.paused ? "Resume" : "Pause", () => core.pause(), { back: WHITE, text: INK, ring: LEMON }));
    const end = rowOf(items, x0, sy), d = core.drive();
    line("blsay", "bl", view.says.bl?.text ?? (view.drop ? "Drop it and two friends get a copy" : sending ? `${sending.paused ? "Paused" : "Sending"} copy ${sending.copy} of 2 to ${core.friend(sending.to).name}` : `${gb(d.free)} free with friends`), WHITE, end + 8, sy, x1 - end - 8, 38);
  }
}

function bottomRight(X, Y, pad, gap, sp, strip) {
  area("br", X, Y, W, H, PINK);
  word("giving", "You give", { turn: 1, color: RED, oneLine: true, magnify: 0, q: 0.2 }).put(W - pad - sp, Y + pad, W - pad, H - pad);
  const x0 = X + pad, x1 = W - pad * 2 - sp, y0 = Y + pad, label = strip ? 24 : 0, y1 = H - pad - strip - label, friends = core.friends(), codes = core.codes(), g = core.giving(), step = clamp(gap * 2.6, 14, 26);
  const count = friends.length + codes.length, avail = Math.max(1, x1 - x0 - step * count), base = clamp(avail * 0.075, 20, 60), all = g.friends + g.codes + g.spare, per = Math.max(0.05, (avail - base * (friends.length + codes.length * 0.7)) / Math.max(1, all));
  view.per = per; let size = friends.map((f) => base + per * (view.live?.id === f.id ? view.live.gb : f.gets)), rest = codes.map((c) => base * 0.7 + per * c.size), spare = avail - [...size, ...rest].reduce((a, b) => a + b, 0);
  if (spare < 0) { const me = friends.findIndex((f) => f.id === view.live?.id), mine = me < 0 ? 0 : size[me], k = (avail - mine) / (avail - spare - mine); size = size.map((s, i) => (i === me ? s : s * k)); rest = rest.map((s) => s * k); spare = 0; }
  let x = x0; const tight = Boolean(view.live);
  friends.forEach((f, i) => {
    const key = "give:" + f.id, w = word(key, f.name, { color: RED, oneLine: true, q: 0.36, tight }); w.put(x, y0, x + size[i], y1); w.color = view.live?.id === f.id ? COBALT : (INKS[f.color] ?? RED);
    const h = el("hit:" + key, "br", "label", "hit", (n) => { const r = document.createElement("input"); r.type = "range"; r.min = 0; r.step = core.STEP; r.setAttribute("aria-label", `Space for ${f.name}`); r.oninput = () => give(f.id, Number(r.value)); r.onfocus = () => { view.focus = key; dirty = true; }; r.onblur = () => { if (view.focus === key) view.focus = null; dirty = true; }; n.append(r); });
    const r = h.node.firstChild; r.max = core.MOST; r.value = f.gets; r.setAttribute("aria-valuetext", gb(f.gets)); h.follow = key; h.key = key; h.node.style.setProperty("--ring", INK);
    if (label) { const t = say(el("gb:" + key, "br", "span", "gb", (n) => n.setAttribute("aria-hidden", "true")), f.leaving ? "Leaving" : gb(f.gets)); t.below = key; t.node.style.color = INK; }
    x += size[i] + step;
  });
  codes.forEach((c, i) => {
    const key = "code:" + c.code; word(key, c.code, { turn: 1, color: active(key) || view.code === c.code ? COBALT : INK, oneLine: true, magnify: 0, q: 0.25, tight }).put(x, y0, x + rest[i], y1);
    cover(key, "br", `Code ${c.code} gives ${gb(c.size)}. ${c.left}`, null, INK);
    if (label) { const t = say(el("gb:" + key, "br", "span", "gb", (n) => n.setAttribute("aria-hidden", "true")), gb(c.size)); t.below = key; t.node.style.color = INK; }
    x += rest[i] + step;
  });
  if (spare > 26 || view.live) { word("spare", "spare", { color: RED, weight: THIN, oneLine: true, magnify: 0.4, tight }).put(x, y0, x1, y1); if (label && spare > 50) { const t = say(el("gb:spare", "br", "span", "gb"), gb(g.spare)); t.below = "spare"; t.node.style.color = INK; } }
  if (!strip) return;
  const sy = H - pad - 38, open = codes.find((c) => c.code === view.code), colors = { back: RED, text: WHITE, ring: INK }, dark = { back: INK, text: PINK, ring: RED };
  if (open && !view.says.br) {
    const items = [pill("copycode", "br", "Copy", () => copy(open.code, "br"), colors), pill("dropcode", "br", "Cancel code", () => { core.cancelCode(open.code); view.code = null; }, dark)], end = rowOf(items, x0, sy);
    line("brsay", "br", `${open.code} gives ${gb(open.size)}. ${open.left}.`, INK, end + 8, sy, x1 - end - 8, 38); return;
  }
  const said = view.says.br;
  if (said) { let at = x0; if (said.act) at = rowOf([pill("act", "br", said.act[0], said.act[1], colors)], x0, sy); line("brsay", "br", said.text, INK, at + (said.act ? 8 : 0), sy, x1 - at - 8, 38); return; }
  const change = (n) => () => { view.make = clamp(view.make + n, 10, Math.max(10, core.giving().spare)); dirty = true; }; view.make = clamp(view.make, 10, Math.max(10, g.spare));
  const items = [pill("make", "br", "Make a code", () => { const r = core.giveCode(view.make); if (r.no) tell("br", r.no); }, colors), stepper("mless", "br", "−", "Smaller code", change(-5), dark), amount("make", "br", gb(view.make), INK), stepper("mmore", "br", "+", "Bigger code", change(5), dark)];
  items[0].gap = 16; items[1].gap = items[2].gap = 2; rowOf(items, x0, sy);
}
function copy(code, where) { navigator.clipboard?.writeText(code).catch(() => {}); tell(where, `Copied ${code}. Send it to a friend.`); }

function center(X0, X1, Y0, Y1, pad, gap) {
  area("mid", X0, Y0, X1, Y1, WHITE);
  const x0 = X0 + pad, x1 = X1 - pad, y0 = Y0 + pad, m = view.mode, sy = Y1 - pad - 40, colors = { back: COBALT, text: WHITE, ring: INK }, dark = { back: INK, text: WHITE, ring: COBALT };
  if (m === "intro") { word("title", "Storage Share", { color: RED, magnify: 0 }).put(x0 + 26, y0 + 26, x1 - 26, Y1 - 26); return; }
  if (m === "rest") { word("enter", "Enter a code", { color: COBALT, magnify: 0.5 }).put(x0, y0, x1, Y1 - pad); cover("enter", "mid", "Enter a code", null, INK); return; }
  const req = core.request(), code = m === "request" ? req?.code.replace("-", "") ?? "" : view.typed, bottom = sy - gap * 1.5;
  if (m === "request") {
    word("code1", code.slice(0, 4), { color: COBALT, magnify: 0.6, q: 0.5 }).put(x0, y0, x1, (y0 + bottom - gap) / 2); word("code2", code.slice(4), { color: COBALT, magnify: 0.6, q: 0.5 }).put(x0, (y0 + bottom + gap) / 2, x1, bottom);
    const end = rowOf([pill("copy", "mid", "Copy code", () => copy(req.code, "mid"), colors), pill("cancel", "mid", "Cancel", () => core.cancelRequest(), dark)], x0, sy);
    line("midsay", "mid", view.says.mid?.text ?? `Send ${req?.code} to a friend. It asks for ${gb(req?.size ?? 0)}.`, INK, end + 8, sy, x1 - end - 8, 38);
  } else {
    const a = code.slice(0, 4), b = code.slice(4), half = b ? (y0 + bottom - gap) / 2 : bottom, tone = view.bad ? RED : COBALT;
    if (a) word("typed1", a, { color: tone, magnify: 0.6, q: 0.5 }).put(x0, y0, x1, half); else word("hint", "code", { color: COBALT, weight: THIN, magnify: 0.6, q: 0.5 }).put(x0, y0, x1, bottom);
    if (b) word("typed2", b, { color: tone, magnify: 0.6, q: 0.5 }).put(x0, half + gap, x1, bottom);
    const box = el("code", "mid", "input", "", (n) => { n.id = "code"; n.setAttribute("aria-label", "Your friend's code"); n.autocomplete = "off"; n.spellcheck = false; n.oninput = type; n.onkeydown = (e) => { if (e.key === "Enter") use(); }; setTimeout(() => n.focus(), 30); }); seat(box, x0, y0, x1 - x0, Math.max(10, bottom - y0));
    const end = rowOf([pill("use", "mid", "Use code", use, colors), pill("close", "mid", "Close", () => mode("rest"), dark)], x0, sy);
    line("midsay", "mid", view.says.mid?.text ?? "Type the code your friend sent you", INK, end + 8, sy, x1 - end - 8, 38);
  }
}
function settle() { document.body.classList.remove("early"); }
function mode(m) {
  const keys = document.activeElement?.closest?.("#ui"), from = view.mode; view.mode = m; view.bad = false; view.hover = null; if (m !== "enter") view.typed = ""; delete view.says.mid; layout();
  if (keys) (els.get(m === "request" ? "copy" : m === "enter" ? "code" : from === "request" ? "request" : "hit:enter"))?.node.focus({ preventScroll: true }); // keep the keyboard where the action went
}

/* ---- what you do */

function type(e) {
  const before = view.typed.length, text = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  e.target.value = text; view.typed = text; view.bad = false; delete view.says.mid; layout();
  for (let i = before; i < text.length; i++) slam(words.get(i < 4 ? "typed1" : "typed2"), i % 4, (i - before) * 0.07, 1.9, 0.12);
}
function use() {
  const r = core.redeem(view.typed);
  if (r.no) { tell("mid", r.no); view.bad = view.typed.length > 0; for (const k of ["typed1", "typed2", "hint"]) words.get(k)?.shake(1); dirty = true; return; }
  mode("rest"); $("news").textContent = r.ok;
}
function give(id, wanted) {
  const r = core.give(id, wanted), f = core.friend(id);
  if (r.why) { if (view.says.br?.text !== r.why) { tell("br", r.why); if (wanted < r.size && f.using && !f.leaving) view.says.br.act = ["Take it back", () => { core.takeBack(id); delete view.says.br; tell("br", `${f.name}'s files are moving out`); }]; complain(id); } }
  else if (view.says.br) { delete view.says.br; dirty = true; }
  return r;
}
function complain(id) { for (const w of words.values()) if (/^(give|code):|^spare$/.test(w.key) && w.key !== "give:" + id) w.shake(0.55); const w = words.get("give:" + id); if (w) { w.punch(0.6); sheet.kick(w.cx, w.cy, 340); } }
function tap(key) {
  const w = words.get(key); if (!w) return;
  if (key === "enter") return mode("enter");
  if (/^(typed|hint)/.test(key)) return w.gulp(0.6);
  if (key.startsWith("file:") && !(core.sending()?.name === key.slice(5))) { const r = core.open(key.slice(5)); if (r.no) { tell("bl", r.no); w.shake(1); } return; }
  if (key.startsWith("code:")) { view.code = view.code === key.slice(5) ? null : key.slice(5); delete view.says.br; dirty = true; }
  w.gulp(0.8); sheet.kick(w.cx, w.cy, 260);
}

addEventListener("pointermove", (e) => {
  const t = performance.now(); if (grab) { grab.px = e.clientX; grab.py = e.clientY; if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 5) grab.moved = true; }
  pointer.x = e.clientX; pointer.y = e.clientY; pointer.goal = 1; pointer.free = !e.target.closest?.(".pill"); pointer.t = t;
  if (view.live && grab) drag();
});
document.documentElement.addEventListener("pointerleave", () => { pointer.goal = 0; });
addEventListener("pointerdown", (e) => {
  if (e.button || e.target.closest?.(".pill, #code")) return;
  let found = null; for (const w of [...words.values()].reverse()) { const h = !w.leaving && hit(w, e.clientX, e.clientY); if (h) { found = h; break; } }
  if (view.code && !found?.word.key.startsWith("code:")) { view.code = null; dirty = true; }
  if (!found) return;
  grab = { ...found, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, tx: e.clientX, ty: e.clientY, moved: false }; pointer.x = e.clientX; pointer.y = e.clientY;
  const id = found.word.key.startsWith("give:") && found.word.key.slice(5); if (id) { const f = core.friend(id); view.live = { id, from: f.gets, gb: f.gets }; delete view.says.br; dirty = true; }
});
function drag() {
  const { id, from } = view.live, wanted = from + (grab.px - grab.x) / view.per, r = give(id, wanted), over = wanted - r.size;
  view.live.gb = r.why ? r.size + (Math.sign(over) * 26 * (1 - Math.exp(-Math.abs(over) / 60))) / view.per : wanted; dirty = true;
}
function drop(e) {
  if (view.mode === "enter" && !e.target.closest?.(".pill")) els.get("code")?.node.focus({ preventScroll: true });
  if (!grab) return; const g = grab; grab = null;
  if (view.live) { const w = words.get("give:" + view.live.id); view.live = null; if (g.moved) w?.gulp(0.7); for (const x of words.values()) x.tight = false; dirty = true; return; }
  if (!g.moved) tap(g.word.key); else if (sheet.calm) for (const l of g.word.letters) { l.d.fill(0); l.v.fill(0); }
}
addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
addEventListener("keydown", (e) => { if (e.key === "Escape" && view.mode === "enter") mode("rest"); });
addEventListener("dragover", (e) => { e.preventDefault(); if (!view.drop) { view.drop = true; dirty = true; } });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) { view.drop = false; dirty = true; } });
addEventListener("drop", (e) => { e.preventDefault(); view.drop = false; dirty = true; const f = e.dataTransfer?.files?.[0]; if (f) { const r = core.send(f.name.replace(/\.[^.]+$/, "").slice(0, 40), Math.max(1, Math.round(f.size / 1e9))); if (r.no) tell("bl", r.no); } });

/* ---- what happens */

/** A letter falls out of the sky onto its spot, hard. */
function slam(w, i, delay, from = 3.2, time = 0.2) { const l = w?.letters[i]; if (!l || sheet.calm) return; l.hide = true; l.slam = { at: now + delay, from, time }; }
function land(w, l) {
  const p = l.pose; l.scale = 1; l.slam = null; const cx = p[0] + (p[2] + p[4]) / 2, cy = p[1] + (p[3] + p[5]) / 2, big = Math.hypot(p[2], p[5]);
  for (let n = 0; n < 16; n++) { l.v[n * 2] += ((n & 3) / 3 - 0.5) * big * 9; l.v[n * 2 + 1] -= ((n >> 2) / 3 - 1) * big * 5; } l.sv += 7;
  sheet.kick(cx, cy, (420 + big * 2.2) * (view.mode === "intro" ? 0.35 : 1), 150 + big * 0.4);
}
core.on("change", () => { dirty = true; });
core.on("progress", () => { dirty = true; });
core.on("request", () => { mode("request"); $("news").textContent = `Your code is ${core.request().code}`; layout(); let i = 0; for (const k of ["code1", "code2"]) words.get(k).letters.forEach((_, n) => slam(words.get(k), n, 0.32 + i++ * 0.115)); });
core.on("request-cancel", () => { if (view.mode === "request") mode("rest"); });
core.on("off", ({ id, name }) => { const w = words.get("friend:" + id); tell("bl", `${name}'s PC shut off`); if (!w) return; w.off = true; w.letters.forEach((l, i) => { l.tip = { at: now + 0.12 + i * 0.13, up: false }; l.goal = THIN; l.sv += 3; }); });
core.on("on", ({ id, name }) => { const w = words.get("friend:" + id); tell("bl", `${name}'s PC is back on`); if (!w) return; w.off = false; w.limp = false; w.letters.forEach((l, i) => { l.tip = { at: now + i * 0.09, up: true }; }); });
core.on("gift", ({ id, name, size }) => {
  if (view.mode !== "rest" && view.mode !== "intro") mode("rest");
  const f = core.friend(id), tint = TINT[f.color], old = view.relief; tell("tl", `${name} gave you ${gb(size)}`);
  if (!core.computer().disks.some((d) => d.full)) return;
  view.pending = { size: (old?.size ?? 0) + size, color: COBALT, lift: old ? old.size / (old.size + size) : 0 }; if (sheet.calm) { view.relief = { ...view.pending, lift: 1 }; dirty = true; return; }
  setTimeout(() => { view.relief = view.pending; view.relief.base = view.relief.lift; layout(); const w = words.get("relief"); for (const l of w.letters) l.away = 1; flights.push({ kind: "gift", from: "relief", to: "friend:" + id, p: 1, goal: 0, color: tint.wall, ink: tint.empty, letter: WHITE }); }, 380);
});
core.on("sent", ({ name, with: who }) => { words.get("file:" + name)?.punch(1.4); for (const id of who) words.get("friend:" + id)?.gulp(1); });
core.on("open", ({ name }) => { const w = words.get("file:" + name); if (w) { w.gulp(1.3); sheet.kick(w.cx, w.cy, 420); } });
core.on("delete-original", ({ name, size }) => { const w = words.get("file:" + name); tell("bl", `Deleted. That's ${gb(size)} back on this computer.`); if (!w?.rect || sheet.calm) return; scraps.push({ path: ghostOf(w), x: w.cx, y: w.cy, t: 0 }); w.punch(1); });
core.on("give", ({ id }) => { if (!view.live) words.get("give:" + id)?.gulp(0.6); });
core.on("code", ({ code }) => { view.code = null; layout(); words.get("code:" + code)?.letters.forEach((_, i) => slam(words.get("code:" + code), i, 0.15 + i * 0.05, 2.4, 0.13)); });

/* ---- letters on the move: a ribbon runs from one word to another, and the letters race along it */

const flights = [], scraps = [];
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10));
function road(f) {
  const a = words.get(f.from), b = words.get(f.to); if (!a?.rect || !b?.rect) return null;
  const ay = a.cy, by = b.cy, x0 = a.rect[0], x1 = a.rect[2] + 6, x2 = b.rect[0] - 14, tube = clamp(H * 0.092, 58, 100), x3 = b.rect[0] + Math.min((b.w / b.letters.length) * 0.3, 60), far = Math.hypot(x2 - x1, by - ay), hold = clamp(far * 0.8, 120, W * 0.4), pts = [];
  for (let i = 0; i < 6; i++) pts.push([mix(x0, x1, i / 6), ay]);
  if (f.kind === "gift") { // the long way round: down the middle, back under itself, and up
    const mx = (x1 + x2) / 2 - W * 0.03, my = Math.min(H - tube, Math.max(ay, by) + H * 0.5), h = clamp(W * 0.19, 170, 380), sway = Math.sin(now * 5) * 14;
    for (const [p0, p1, p2, p3] of [[[x1, ay], [x1 + h * 1.1, ay], [mx + h * 1.15, my + sway], [mx, my]], [[mx, my], [mx - h * 1.15, my - sway], [x2 - h * 1.1, by], [x2, by]]]) for (let i = 0; i <= 26; i++) { const t = i / 26, s = 1 - t, k0 = s * s * s, k1 = 3 * s * s * t, k2 = 3 * s * t * t, k3 = t * t * t; pts.push([0, 1].map((o) => k0 * p0[o] + k1 * p1[o] + k2 * p2[o] + k3 * p3[o])); }
  } else for (let i = 0; i <= 40; i++) { const t = i / 40, s = 1 - t, k0 = s * s * s, k1 = 3 * s * s * t, k2 = 3 * s * t * t, k3 = t * t * t, wave = Math.sin(t * 13 - now * 6.5) * 20 * Math.sin(Math.PI * t) ** 1.2; pts.push([k0 * x1 + k1 * (x1 + hold) + k2 * (x2 - hold) + k3 * x2 + wave * 0.5, k0 * ay + k1 * ay + k2 * by + k3 * by + wave]); }
  pts.push([mix(x2, x3, 0.5), by], [x3, by]);
  const run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = run.at(-1), n = 120, even = new Float32Array((n + 1) * 2); for (let i = 0, j = 0; i <= n; i++) { const d = (i / n) * len; while (j < pts.length - 2 && run[j + 1] < d) j++; const t = (d - run[j]) / (run[j + 1] - run[j] || 1); even[i * 2] = mix(pts[j][0], pts[j + 1][0], t); even[i * 2 + 1] = mix(pts[j][1], pts[j + 1][1], t); }
  const home = x1 - x0;
  const thick = (d) => { const out = ease((d - home * 0.75) / 190), into = ease((d - (len - 330)) / 330); return mix(mix(a.h, tube, out), tube * 0.8, into); };
  const at = (d, o) => { const q = clamp((d / len) * n, 0, n - 0.001), i = q | 0, t = q - i, x = even[i * 2], y = even[i * 2 + 1], dx = even[i * 2 + 2] - x, dy = even[i * 2 + 3] - y, l = Math.hypot(dx, dy) || 1; o[0] = x + dx * t; o[1] = y + dy * t; o[2] = dx / l; o[3] = dy / l; return o; };
  return { a, b, len, home, thick, at };
}
/** Where one letter is along the road: the back and front of it. The last letter leaves first, so the word still reads on the way. */
const roll = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : mix(t, t * t * (3 - 2 * t), 0.8));
/** When a letter sets off. A space between words leaves a space on the ribbon too. */
function leaves(w, i) { let past = 0, before = 0; for (const c of w.words) { before += c; if (i >= before) past++; } const all = w.letters.length + (w.words.length - 1) * 0.7; return ((all - 1 - i - past * 0.7) / all) * w.spread; }
function legs(f, r, i, n) { const go = leaves(r.a, i), late = (r.a.spread / n) * 0.86, trip = 1 - r.a.spread; return [mix((i / n) * r.home, r.len, roll((f.p - go - late) / (trip - late))), mix(((i + 0.94) / n) * r.home, r.len, roll((f.p - go) / (trip - late)))]; }

function stepFlights(dt) {
  const s = core.sending();
  if (s && !sheet.calm && now > 1.7) { const key = `${s.name}|${s.copy}`; if (!flights.some((f) => f.key === key) && !flights.some((f) => f.kind === "send") && s.part < 0.9) flights.push({ kind: "send", key, from: "file:" + s.name, to: "friend:" + s.to, p: 0, goal: s.part, color: COBALT, ink: "#0d1f96", letter: WHITE, name: s.name, copy: s.copy }); }
  for (const f of [...flights]) {
    if (f.kind === "send") { const mine = s && `${s.name}|${s.copy}` === f.key; f.goal = mine ? s.part : 1; f.p = mine && s.paused ? f.p + (f.goal - f.p) * (1 - Math.exp(-dt * 10)) : Math.min(1, f.p + clamp((f.goal - f.p) * 9, mine ? 0 : 0.6, 1.4) * dt); }
    else f.p = Math.max(0, f.p - dt / 1.9);
    const a = words.get(f.from), b = words.get(f.to); if (!a || !b || a.leaving) { flights.splice(flights.indexOf(f), 1); continue; }
    const n = a.letters.length;
    if (!f.done) { f.done = new Set(); const r = road(f), each = (1.3 * clamp(H * 0.092, 58, 100) * n) / (1.4 * (r?.len ?? 1000)); a.spread = clamp(each / (1 + each), 0.1, 0.5); } // so letters end up about as long as they're tall
    a.letters.forEach((l, i) => { const go = leaves(a, i), off = f.p > go + 0.004, there = f.p > go + (1 - a.spread) * 0.93; l.away = off ? 1 : 0; if (f.kind === "send") { l.goal = off ? 200 : 900; if (there && !f.done.has(i)) { f.done.add(i); b.gulp(0.75); sheet.kick(b.rect[0] + 30, b.cy, 230); b.slv += 0.25; } } else if (!off && !f.done.has(i)) { f.done.add(i); l.sv += 5; sheet.kick(a.rect[0] + l.box[0], a.cy, 380); if (view.relief) view.relief.lift = mix(view.relief.base, 0.999, f.done.size / n); dirty = true; } });
    if (f.kind === "send" ? f.p >= 1 : f.p <= 0) { flights.splice(flights.indexOf(f), 1); a.letters.forEach((l) => { l.away = 0; l.goal = 900; }); if (f.kind === "gift") { view.relief.lift = 1; dirty = true; a.punch(1.2); sheet.kick(a.cx, a.cy, 900, 260); } }
  }
}
function drawFlight(f) {
  const r = road(f); if (!r) return; const n = r.a.letters.length, spans = r.a.letters.map((l, i) => [l, ...legs(f, r, i, n), i]).filter((s) => s[0].pose && s[0].away && s[1] < r.len - 2); if (!spans.length) return;
  const waiting = r.a.letters.some((l) => !l.away), tail = waiting ? r.home * 0.6 : Math.max(0, Math.min(...spans.map((s) => s[1])) - 46), arrived = f.p > (1 - r.a.spread) * 0.94, head = arrived ? r.len : Math.min(r.len, Math.max(...spans.map((s) => s[2])) + 64);
  if (head - tail < 8) return;
  // A looping ribbon crosses over itself, so it's painted in two halves, the far half first.
  const cut = f.kind === "gift" ? r.home + (r.len - r.home) / 2 : -1, o = [0, 0, 0, 0];
  for (const [from, to] of cut > 0 ? [[cut, r.len], [0, cut]] : [[0, r.len]]) {
    const t0 = Math.max(tail, from), t1 = Math.min(head, to), left = [], right = [], steps = Math.max(8, Math.round((t1 - t0) / 12)); if (t1 - t0 < 2) continue;
    for (let i = 0; i <= steps; i++) { const d = mix(t0, t1, i / steps); r.at(d, o); let w = r.thick(d) / 2 + 13; const a = (d - tail) / w, b = (head - d) / w; if (a < 1) w *= Math.sqrt(Math.max(0, 1 - (1 - a) ** 2)); if (b < 1) w *= Math.sqrt(Math.max(0, 1 - (1 - b) ** 2)); left.push(o[0] - o[3] * w, o[1] + o[2] * w); right.push(o[0] + o[3] * w, o[1] - o[2] * w); }
    const body = new Path2D(), edge = new Path2D(); body.moveTo(left[0], left[1]); edge.moveTo(left[0], left[1]); for (let i = 2; i < left.length; i += 2) { body.lineTo(left[i], left[i + 1]); edge.lineTo(left[i], left[i + 1]); } edge.moveTo(right[0], right[1]); for (let i = 2; i < right.length; i += 2) edge.lineTo(right[i], right[i + 1]); for (let i = right.length - 2; i >= 0; i -= 2) body.lineTo(right[i], right[i + 1]); body.closePath();
    ctx.fillStyle = f.color; ctx.fill(body); if (cut > 0) { ctx.strokeStyle = f.ink; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke(edge); }
    const path = new Path2D();
    for (const [l, back, front, i] of spans) {
      if (front < t0 || back > t1) continue; if (!l.solid) setWeight((l.solid = {}), l.g, 900);
      const th = r.thick((back + front) / 2), flyer = { g: l.g, out: l.solid, d: l.d, pose: l.pose, lw: Math.max(5, front - back), lh: th }, small = Math.min(flyer.lw, th) / 760, big = Math.max(flyer.lw, th) / 760, fat = small ** 0.6 * big ** 0.4, p = l.pose, home = 1 - ease((f.p - leaves(r.a, i)) / 0.13);
      trace(path, flyer, flyer.lw > th ? fat : small, flyer.lw > th ? small : fat, (u, v, s) => { const d = back + (front - back) * u; r.at(d, o); const h = (v - 0.5) * r.thick(d); s[0] = o[0] - o[3] * h; s[1] = o[1] + o[2] * h; if (home > 0) { s[0] = mix(s[0], p[0] + p[2] * u + p[4] * v, home); s[1] = mix(s[1], p[1] + p[3] * u + p[5] * v, home); } });
    }
    ctx.fillStyle = f.letter; ctx.fill(path);
  }
}

/* ---- drawing */

const q = [0, 0];
function patch(a, x0, y0, x1, y1, color) {
  const path = new Path2D(), side = (ax, ay, bx, by, first) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 34)); for (let i = first ? 0 : 1; i <= n; i++) { const x = mix(ax, bx, i / n), y = mix(ay, by, i / n); sheet.at(x, y, q); path[first && !i ? "moveTo" : "lineTo"](x + q[0], y + q[1]); } };
  side(x0, y0, x1, y0, true); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0); path.closePath(); ctx.fillStyle = color; ctx.fill(path);
}
function paint(w) {
  if (w.level === null || w.level === undefined) return w.color;
  const [, y0, , y1] = w.rect, h = y1 - y0, lean = clamp(w.slosh, -0.06, 0.06) * w.w * 0.5, g = ctx.createLinearGradient(w.cx - lean * (h / w.w), y0, w.cx + lean * (h / w.w), y1), at = clamp(1 - w.fill, 0, 0.9999), band = clamp(at + w.band, at, 1), e = 1 / Math.max(60, h);
  g.addColorStop(0, w.empty); g.addColorStop(at, w.empty); g.addColorStop(Math.min(1, at + e * 0.8), w.band > 0.004 ? LEMON : w.full); if (w.band > 0.004) { g.addColorStop(band, LEMON); g.addColorStop(Math.min(1, band + e * 0.8), w.full); } g.addColorStop(1, w.full); return g;
}
function ghostOf(w, path = pathOf(w)) { const p = new Path2D(), s = clamp(w.LH * 0.065, 2, 7); p.addPath(path, new DOMMatrix([1, 0, 0, 1, s, s])); return p; }
function drawWord(w) {
  if (!w.rect) return; const flying = w.letters.some((l) => l.scale !== 1); const path = pathOf(w, (l) => !l.hide && l.scale === 1 && !(l.away && w.key === "relief"));
  if (w.ghost) { ctx.fillStyle = PINK; ctx.fill(ghostOf(w, path)); ctx.strokeStyle = COBALT; ctx.lineWidth = clamp(w.LH * 0.05, 2, 5); ctx.lineJoin = "round"; ctx.stroke(path); } // a second copy underneath, with a sliver of blue between
  ctx.fillStyle = paint(w); ctx.fill(path); if (flying) late.push(w);
}
let late = [];
function draw() {
  const dpr = Math.min(2, devicePixelRatio || 1), bw = Math.round(W * dpr), bh = Math.round(H * dpr); if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = LEMON; ctx.fillRect(0, 0, W, H); late = [];
  const get = (k) => areas.get(k).rect, bl = get("bl"), br = get("br"), mid = get("mid"), O = 70;
  patch(0, -O, bl[1], bl[2] + 9, H + O, areas.get("bl").color); patch(0, br[0], br[1] - 9, W + O, H + O, areas.get("br").color);
  for (const [k, a] of areas) if (a.group) { const r = a.rect; patch(0, r[0], r[1] < 1 ? -O : r[1], W + O, r[3] + (k.startsWith("zone") && r[3] < view.yR - 2 ? 9 : 0), a.color); }
  if (mid[2] - mid[0] > 1) patch(0, mid[0], mid[1], mid[2], mid[3], WHITE);
  const friends = []; for (const w of words.values()) if (w.friend && flights.some((f) => f.to === w.key)) friends.push(w); else drawWord(w);
  for (const f of flights) drawFlight(f);
  for (const w of friends) drawWord(w);
  for (const s of scraps) { ctx.save(); ctx.translate(s.x, s.y + 1500 * s.t * s.t - 260 * s.t); ctx.rotate(s.t * 0.7); ctx.translate(-s.x, -s.y); ctx.fillStyle = PINK; ctx.fill(s.path); ctx.restore(); }
  for (const w of late) { ctx.fillStyle = w.color; ctx.fill(pathOf(w, (l) => !l.hide && l.scale !== 1)); }
}

/* ---- the clock */

function placeEls(dt) {
  for (const e of els.values()) {
    const s = e.node.style, f = e.follow ?? e.under ?? e.below; let x, y, w, h;
    if (f) { const r = words.get(f)?.rect; if (!r) continue; const pad = words.get(f).turn ? 4 : 3; if (e.follow) { x = r[0] - pad; y = r[1] - pad; w = r[2] - r[0] + pad * 2; h = r[3] - r[1] + pad * 2; } else if (e.under) { x = r[0]; y = r[3] + 2; w = r[2] - r[0]; } else { x = r[0] - 14; y = r[3] + 3; w = r[2] - r[0] + 28; } }
    else { const g = e.goal; if (!g) continue; if (e.x === null || sheet.calm) { e.x = g[0]; e.y = g[1]; e.vx = e.vy = 0; } else { e.vx += ((g[0] - e.x) * 105 - e.vx * 14.5) * dt; e.vy += ((g[1] - e.y) * 105 - e.vy * 14.5) * dt; e.x += e.vx * dt; e.y += e.vy * dt; } x = e.x; y = e.y; w = g[2]; h = g[3]; }
    const t = `${x.toFixed(1)}px ${y.toFixed(1)}px`; if (e.t !== t) s.translate = e.t = t; if (w !== undefined && Math.abs((e.w ?? -9) - w) > 0.6) s.width = `${(e.w = w).toFixed(0)}px`; if (h !== undefined && Math.abs((e.h ?? -9) - h) > 0.6) s.height = `${(e.h = h).toFixed(0)}px`;
  }
}
function tick(dt) {
  // The full drive groans: it gives a little, tries to push the weight back up, and gets flattened again.
  const cycle = now % 5.2, trying = cycle > 3.7 && cycle < 4.3; view.sagGoal = view.relief?.lift > 0.3 ? 0 : trying ? -5 : 9 + Math.sin(now * 23) * 0.7 * (cycle > 3 ? 1 : 0.3); view.sagV += ((view.sagGoal - view.sag) * 160 - view.sagV * 11) * dt; view.sag += view.sagV * dt;
  if (view.groan !== trying) { view.groan = trying; if (!trying && !view.relief && !sheet.calm) for (const w of words.values()) if (w.crushed) for (const l of w.letters) l.sv += 2; }
  if (now > (view.blip ?? 4)) { view.blip = now + 0.5 + Math.random() * 1.1; const all = [...words.values()], w = all[(Math.random() * all.length) | 0], l = w?.letters[(Math.random() * w.letters.length) | 0]; if (l && !l.away) l.sv += w.turn ? 3 : 5; } // someone fidgets
  const k = sheet.calm ? 0 : clamp(H / 900, 0.7, 1.3);
  for (const w of words.values()) {
    if (w.heavy) w.bow = w.level !== null ? [0, view.sag * k - (view.relief?.lift === 1 ? 6 * k : 0)] : null;
    if (w.key.startsWith("left:")) w.bow = w.crushed ? [view.sag * k, 0] : null;
    w.breathe = w.crushed ? 1.6 : 1;
    for (const l of w.letters) {
      if (l.slam) { const t = (now - l.slam.at) / l.slam.time; if (t >= 0) { l.hide = false; l.scale = Math.max(1.0001, 1 + (l.slam.from - 1) * (1 - t * t * t)); if (t >= 1) land(w, l); } }
      const tip = l.tip; if (tip && now >= tip.at) {
        if (sheet.calm) { l.fall = tip.up ? 0 : 1; l.goal = tip.up ? 900 : THIN; l.tip = null; }
        else if (tip.up) { l.goal = 900; if (!tip.sprung) { tip.sprung = true; l.fv = -3; l.wv += 2600; for (let n = 0; n < 16; n++) l.v[n * 2 + 1] -= (3 - (n >> 2)) * 420; } l.fv += (-l.fall * 210 - l.fv * 13) * dt; l.fall += l.fv * dt; if (Math.abs(l.fall) < 0.004 && Math.abs(l.fv) < 0.05) { l.fall = 0; l.fv = 0; l.tip = null; } if (l.fall < 0 && !tip.hit) { tip.hit = true; sheet.kick(l.pose[0], l.pose[1] + 40, 760, 220); l.sv += 9; } }
        else { l.fv += (2.2 + 17 * Math.sin(Math.min(1, Math.max(0, l.fall)) * 1.5)) * dt; l.fall += l.fv * dt; if (l.fall >= 1) { l.fall = 1; if (l.fv > 0.6) { sheet.kick(l.pose[0], l.pose[1] + 60, 160 * l.fv); l.fv *= -0.3; for (let n = 0; n < 16; n++) l.v[n * 2 + 1] += (n % 3) * 90; } else { l.fv = 0; l.tip = null; w.limp = true; } } }
      }
    }
  }
}
function hover() {
  let key = null; if (pointer.goal && pointer.free !== false && !grab && view.mode !== "intro") for (const w of words.values()) { const r = w.rect; if (!r || w.leaving || !/^(file|friend|disk|code|enter)/.test(w.key)) continue; const under = active(w.key) ? CAP + 4 : 3; if (pointer.x > r[0] - 4 && pointer.x < r[2] + 4 && pointer.y > r[1] - 3 && pointer.y < r[3] + under) { key = w.key; break; } }
  if (key !== view.hover && !grab) { view.hover = key; dirty = true; }
  let c = "default"; if (pointer.goal) { const g = grab?.word.key ?? [...words.values()].find((w) => w.rect && !w.leaving && pointer.x > w.rect[0] && pointer.x < w.rect[2] && pointer.y > w.rect[1] && pointer.y < w.rect[3])?.key ?? ""; c = g.startsWith("give:") ? "ew-resize" : /^(enter|code:|file:)/.test(g) && !grab ? "pointer" : grab ? "grabbing" : g ? "grab" : "default"; }
  if (canvas.style.cursor !== c) canvas.style.cursor = c;
}
let last = 0, spare = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms;
  if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; sheet.size(W, H); snap = dirty = true; for (const e of els.values()) e.x = null; }
  pointer.on += (pointer.goal - pointer.on) * (1 - Math.exp(-dt * 9)); const L = sheet.lens; L.x = pointer.x; L.y = pointer.y; L.on = sheet.calm || grab ? 0 : pointer.on;
  if (grab) { const x = grab.px - grab.x, y = grab.py - grab.y, far = Math.hypot(x, y), most = 120 + Math.min(W, H) * 0.22, k = view.live ? 0.25 : far ? (most * (1 - Math.exp(-far / most))) / far : 1; grab.tx = grab.x + x * k; grab.ty = grab.y + y * k * (view.live ? 0.4 : 1); if (view.live) grab.tx = grab.px; }
  if (view.mode === "intro" && now > 1.02) { mode("rest"); setTimeout(settle, 1500); }
  hover(); if (dirty) layout();
  spare += dt; const step = 1 / 120; let n = 0;
  while (spare >= step && n++ < 5) {
    spare -= step; now += step; tick(step);
    if (grab?.moved && !view.live && !sheet.calm) sheet.pull(grab.x, grab.y, (grab.tx - grab.x) * 0.5, (grab.ty - grab.y) * 0.5, step);
    sheet.step(step);
    for (const a of areas.values()) for (let i = 0; i < 4; i++) { if (sheet.calm) a.rect[i] = a.goal[i]; else { a.vel[i] += ((a.goal[i] - a.rect[i]) * 105 - a.vel[i] * 14.5) * step; a.rect[i] += a.vel[i] * step; } }
    for (const w of words.values()) stepWord(w, step, sheet.calm ? 0 : now, sheet, pointer, view.live ? null : grab?.moved ? grab : null);
  }
  if (spare > 0.1) spare = 0;
  stepFlights(dt); for (const s of scraps) s.t += dt; if (scraps[0]?.t > 1.6) scraps.shift();
  placeEls(dt); draw();
}

sheet.size(W, H); layout();
if (view.mode === "intro") words.get("title").letters.forEach((l, i) => slam(words.get("title"), i, 0.05 + i * 0.042, 2.6, 0.15));
Promise.all([document.fonts.load("700 14px Unbounded"), document.fonts.load("600 16px Outfit")]).finally(() => { for (const e of els.values()) e.size = null; dirty = true; });
requestAnimationFrame(frame);
