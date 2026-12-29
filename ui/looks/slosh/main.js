import { createRenderer } from "./gl.js";
import { JUICE, GROUP, FLAVORS } from "./juice.js";
import { BOTTLES } from "./shapes.js";
import { Vessel } from "./vessel.js";
import { rounded, finish, long, at, lengthOf, lay, toUniforms } from "./pipes.js";

const $ = (s) => document.querySelector(s), ui = $("#ui"), lab = $("#lab"), said = $("#said"), strings = $("#strings");
const calmly = matchMedia("(prefers-reduced-motion: reduce)"); let calm = calmly.matches; calmly.onchange = () => { calm = calmly.matches; };
const el = (tag, cls = "", text = "", parent = ui) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === "button") e.type = "button"; parent?.append(e); return e; };
const put = (e, x, y, mid = true) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${mid ? " translateX(-50%)" : ""}`; };
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), rand = (a, b) => a + Math.random() * (b - a);
const gb = core.gb, renderer = createRenderer($("#glass"));
const S = .17, TOP_GB = core.MOST;

/* ---------- where everything stands ---------- */

let W = 0, H = 0, u = 1, G = {}, meshes = [], now = 0;
const vessels = new Map(), files = new Map(), flavorOf = new Map(); // friends, drives, chambers by key; bottles by file name
let flavorNext = 0;
const flavor = (name) => flavorOf.get(name) ?? (flavorOf.set(name, FLAVORS[flavorNext++ % FLAVORS.length]), flavorOf.get(name));
const FRIEND = { // each friend gets a different funny shape
  0: { shape: "flask", R: 63, H: 196, room: 128 }, 1: { shape: "teapot", R: 56, H: 150, room: 152, teapot: true }, 2: { shape: "mason", R: 47, H: 160, room: 112 }, 3: { shape: "wobbly", R: 48, H: 196, room: 112 },
};
const make = (key, o) => { let v = vessels.get(key); if (!v) { v = new Vessel({ key, ...o }); vessels.set(key, v); } return v; };

function layout() {
  W = innerWidth; H = innerHeight; u = Math.min(W / 1440, H / 900); document.documentElement.style.setProperty("--u", u.toFixed(4));
  const extra = W - 1440 * u, tall = H - 900 * u, L = (x) => x * u + extra * .1, C = (x) => x * u + extra * .5, Q = (x) => x * u + extra * .9, T = (y) => y * u + tall * .45, D = (y) => y * u + tall * .9;
  renderer?.resize(W, H, Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (W * H))) * quality, u); strings.setAttribute("viewBox", `0 0 ${W} ${H}`);
  meshes.forEach((m) => m.mesh.free()); meshes = [];
  G = { L, C, Q, T, D, left: T(505), right: T(418), table: D(752), foot: D(808), man: T(80), give: T(512) };

  const hero = make("disk0", { shape: "tank", brim: 1.05, beat: .82, rip: 2, ticks: 20, stiff: 70, loose: 3.2, pulp: .7, seed: 1.3, foc: [.62, .20], juices: ["cherry"] }), usb = make("disk1", { shape: "jar", beat: 1.15, rip: 1, ticks: 10, seed: 4.1, juices: ["mango", "lemon"] });
  hero.fit({ x: L(222), y: G.left, R: 182 * u, H: 388 * u, T: 6.5 * u, B: 21 * u, u }); hero.onlip = lip;
  usb.fit({ x: L(560), y: G.left, R: 86 * u, H: 244 * u, T: 5 * u, B: 13 * u, u });

  // friends on the right, each with your gift to them hanging right below
  const groups = core.groups().filter((g) => g.friends.length); let x = 800; G.boards = []; G.cols = []; let nth = 0;
  const total = groups.reduce((n, g) => n + g.friends.reduce((m, f, i) => m + FRIEND[(nth + i) % 4].room, 0), 0), squeeze = Math.min(1, 504 / total);
  for (const g of groups) {
    const x0 = x; for (const f of g.friends) {
      const kind = FRIEND[nth++ % 4], room = kind.room * squeeze, cx = Q(x + room / 2); x += room; const k = squeeze * Math.min(1, Math.cbrt(f.gives / 200) * 1.04 + .06);
      const v = make("pal:" + f.id, { shape: kind.shape, beat: 1.5, rip: .8, stiff: 120, wantGrow: 1, base: f.gives, seed: nth * 1.7, juices: [GROUP[g.color] ?? "mango"] });
      v.baseK ??= k; v.fit({ x: cx, y: G.right, R: kind.R * v.baseK * u, H: kind.H * v.baseK * u, T: 3.6 * u, B: 9 * u, u }); v.teapot = kind.teapot; v.id = f.id;
      const c = make("give:" + f.id, { shape: "pear", beat: 1.7, rip: .7, seed: nth * 2.9, juices: [GROUP[g.color] ?? "mango", "lemon"], stiff: 150 });
      c.fit({ x: cx, y: T(738), R: 46 * squeeze * u, H: 196 * u, T: 3.4 * u, B: 9 * u, u }); c.id = f.id;
      G.cols.push({ id: f.id, x: cx, group: g.id });
    }
    G.boards.push({ id: g.id, x0: Q(x0) + 3 * u, x1: Q(x) - 3 * u, color: GROUP[g.color] ?? "mango" });
  }
  G.codeX = Q(1366);
  const c = make("give:code", { shape: "pear", beat: 1.7, rip: .7, seed: 8.8, juices: ["lemon", "water"], stiff: 150 }); c.fit({ x: G.codeX, y: T(738), R: 46 * u, H: 196 * u, T: 3.4 * u, B: 9 * u, u });

  // the crazy straw: from the funnel, around the loops, along the top and down to each friend
  const r = 10.5 * u, fx = C(676), rise = C(786), coilX = C(738), RC = rise - coilX, y0 = T(600), y1 = T(190), turns = 3, KC = 62 * u;
  G.funnel = { x: fx, y: T(676) }; const fun = make("funnel", { shape: "funnel", beat: 2, rip: .4, seed: 3.3, juices: ["blueberry"], stiff: 160 }); fun.fit({ x: fx, y: G.funnel.y, R: 38 * u, H: 66 * u, T: 3 * u, B: 1 * u, u });
  const last = G.cols.at(-1).x, spoutY = (id) => { const v = vessels.get("pal:" + id); return G.right - v.H0 * 1.0 - 26 * u; };
  const low = rounded([[fx, G.funnel.y - 6 * u], [fx, T(722)], [rise, T(722)], [rise, y0]], 26 * u); low.pop();
  const steps = turns * 72, climb = (y0 - y1) / turns; for (let i = 0; i <= steps; i++) { const a = Math.PI + (i / steps) * turns * Math.PI * 2; low.push([coilX - RC * Math.cos(a), y0 - (climb * i) / 72 + KC * Math.sin(a), Math.sin(a) > .02 ? 1 : -1]); }
  low.push(...rounded([[rise, y1 - 4 * u], [rise, G.man], [last, G.man], [last, spoutY(G.cols.at(-1).id)]], 32 * u));
  const main = pipe("main", low, r), M = main.path, along = (px) => M.find((p) => p.y < G.man + 1 && p.x >= px)?.s ?? long(M);
  G.routes = {}; G.spout = {};
  for (const col of G.cols) {
    const yEnd = spoutY(col.id); G.spout[col.id] = [col.x, yEnd];
    if (col.x === last) { G.routes[col.id] = [{ pipe: "main", from: 0, to: long(M) }]; continue; }
    const b = pipe("to:" + col.id, rounded([[col.x, G.man], [col.x, yEnd]], 1), r); G.routes[col.id] = [{ pipe: "main", from: 0, to: along(col.x) }, { pipe: "to:" + col.id, from: 0, to: long(b.path) }];
  }
  // a branch back to this computer, for space a friend gives you
  G.bulb = [L(466), T(128)]; const back = pipe("mac", rounded([[rise, G.man + 40 * u], [rise, G.man], [G.bulb[0], G.man], [G.bulb[0], G.bulb[1]]], 32 * u), r); const joinY = G.man + 40 * u;
  G.join = M.find((p) => p.s > long(M) * .3 && Math.abs(p.x - rise) < 1 && p.y <= joinY)?.s ?? 0; G.macLength = long(back.path);
  const bulb = make("bulb", { shape: "bulb", beat: 1.6, rip: .7, grow: .02, wantGrow: .02, alpha: 0, seed: 6.1, stiff: 60, loose: 2.6 }); bulb.fit({ x: G.bulb[0], y: G.bulb[1] + 90 * u, R: 43 * u, H: 96 * u, T: 3.2 * u, B: 5 * u, u });
  // your drive feeds the chambers you lend out
  const gx = C(664), usbSide = [usb.x + usb.R * .97, G.left - 34 * u]; pipe("give", rounded([usbSide, [gx, usbSide[1]], [gx, G.give], [G.codeX, G.give], [G.codeX, T(538)]], 16 * u), 7 * u, 0);
  for (const col of G.cols) pipe("give:" + col.id, rounded([[col.x, G.give], [col.x, T(540)]], 1), 7 * u);
  // teapot parts
  for (const v of vessels.values()) if (v.teapot) { const { R0: R, H0: h } = v, one = (p, w) => renderer?.mesh(finish(p, w)); const spout = rounded([[-R * .82, -h * .30], [-R * 1.28, -h * .42], [-R * 1.16, -h * .72], [-R * 1.52, -h * .86]], R * .5); v.parts2 = { spout: { mesh: one(spout, (t) => mix(12.5, 6, ease(t)) * u), path: finish(spout, 1) }, handle: { mesh: one(rounded([[R * .72, -h * .74], [R * 1.42, -h * .82], [R * 1.42, -h * .30], [R * .86, -h * .26]], R * .52), 6.5 * u) } }; meshes.push(v.parts2.spout, v.parts2.handle); }
  placeFiles(); place(); words();
}
function pipe(key, points, r) { const path = finish(points, r), one = { key, path, mesh: renderer?.mesh(path) }; meshes.push(one); return one; }

/* ---------- bottles, one per file ---------- */

const SIZES = { milk: [33, 146], round: [42, 150], tall: [29, 176], cone: [42, 158], waist: [32, 164] };
function placeFiles() {
  const list = [...core.files()], s = core.sending(); if (s && !list.some((f) => f.name === s.name)) list.push({ name: s.name, size: s.size, with: s.both, original: true, sending: true });
  for (const [name, b] of files) if (!list.some((f) => f.name === name)) { b.v.drop(); b.hit.remove(); b.word.remove(); files.delete(name); }
  const slots = Math.max(7, list.length), step = 562 / (slots - 1), fit = Math.min(1, step / 90);
  list.forEach((f, i) => {
    const juice = flavor(f.name); let b = files.get(f.name);
    if (!b) {
      const shape = BOTTLES[(files.size * 2 + (files.size > 4 ? 1 : 0)) % 5], j = JUICE[juice];
      b = { name: f.name, shape, juice, v: new Vessel({ shape, juices: [juice], beat: 2, rip: .5, stiff: 130, loose: 6, tint: [...j.mid.map((c) => .28 + c * .74), .62], pulp: .35 }), cork: { x: 0, y: 0, phi: 0, on: 1 }, job: null, born: now };
      b.hit = el("button", "hit file"); b.word = el("div", "label filename", f.name);
      b.hit.addEventListener("click", (e) => { point(b.name); if (!e.detail) (D.popOpen.hidden ? D.popDelete : D.popOpen).focus(); }); // Enter goes on to its buttons
      b.hit.addEventListener("pointerenter", () => point(b.name)); b.hit.addEventListener("pointerleave", () => point(null)); b.hit.addEventListener("focus", () => point(b.name)); b.hit.addEventListener("blur", () => point(null));
      files.set(f.name, b); if (booted) b.v.alpha = 1;
    }
    b.file = f; b.index = i; const k = clamp(Math.cbrt(f.size / 30), .66, 1.08) * fit, [R, h] = SIZES[b.shape];
    b.home = { x: G.L(68 + i * step), y: G.foot + (i % 2 ? 7 : -7) * u }; b.v.fit({ x: b.home.x, y: b.home.y, R: R * k * u, H: h * k * u, T: 3.4 * u, B: 8 * u, u });
    b.full = Boolean(f.here || f.original); if (!b.job) b.v.want = b.full ? .93 : .12; 
  });
}

/* ---------- words and things you can press ---------- */

const D = {}; let active = null, pending = 20, booted = false;
function build() {
  D.mac = el("div", "label name sign"); D.mac.textContent = core.computer().name;
  D.hero = el("div", "label onglass"); D.heroName = el("div", "name", "", D.hero); D.heroSize = el("small", "", "", D.hero);
  D.usb = el("div", "label onglass dark"); D.usbName = el("div", "name", "", D.usb); D.usbSize = el("small", "", "", D.usb);
  D.ask = el("button", "pill label", "Request storage"); D.ask.onclick = () => core.ask(100);
  D.bulb = el("div", "label"); D.bulb.classList.add("gone");
  for (const key of ["disk0", "disk1"]) { const h = el("div", "hit"); h.dataset.v = key; D[key] = h; ui.prepend(h); }
  D.groups = new Map(); D.pals = new Map(); D.gives = new Map();
  for (const g of core.groups()) { const b = el("button", "label name sign"), dot = el("i", "", "", b), t = el("span", "", g.name, b); b.setAttribute("aria-label", `${g.name}. Change its color`); b.title = "Change color"; b.onclick = () => { const now = core.groups().find((o) => o.id === g.id).color; core.recolor(g.id, core.COLORS[(core.COLORS.indexOf(now) + 1) % core.COLORS.length]); }; D.groups.set(g.id, { b, dot, t }); }
  for (const f of core.friends()) {
    const hit = el("button", "hit"), word = el("div", "label"), name = el("div", "name", f.name, word), more = el("small", "", "", word); hit.dataset.v = "pal:" + f.id; ui.prepend(hit); const o = { hit, word, name, more }; D.pals.set(f.id, o);
    for (const [on, off] of [["pointerenter", "pointerleave"], ["focus", "blur"]]) { hit.addEventListener(on, () => { o.show = true; words(); }); hit.addEventListener(off, () => { o.show = false; words(); }); }
  }
  for (const key of [...core.friends().map((f) => f.id), "code"]) chamber(key);
  D.make = el("button", "pill label", ""); D.make.onclick = makeCode;
  D.giveSign = el("div", "label name sign", "Space you give");
  D.send = el("button", "pill label", "Send a file"); D.send.onclick = () => { const r = core.send(); if (r.no) note(r.no, G.funnel.x, G.funnel.y + 30 * u); };
  D.room = el("div", "label filename"); D.going = el("div", "label filename going"); D.pause = el("button", "plain label", "Pause"); D.pause.onclick = () => core.pause();
  // the request tag, tied around the neck of the big one
  D.tag = el("div", "tag hole"); const p = el("div", "paper", "", D.tag); el("p", "", "Send this to a friend", p); D.code = el("span", "code", "", p); D.tagSize = el("p", "", "", p); const row = el("div", "row", "", p); D.copy = el("button", "pill small", "Copy", row); D.copy.onclick = () => copy(core.request().code, D.copy); D.cancel = el("button", "plain", "Cancel", row); D.cancel.onclick = () => { core.cancelRequest(); D.ask.focus(); }; D.tag.hidden = true;
  // enter a code
  D.enter = el("div", "tag hole"); const e = el("div", "paper", "", D.enter); D.open = el("button", "plain", "Enter a code", e); D.form = el("form", "", "", e); D.form.hidden = true;
  const lab = el("label", "", "", D.form); el("p", "", "Code from a friend", lab); D.typed = el("input", "", "", lab); D.typed.maxLength = 9; D.typed.placeholder = "XXXX-XXXX"; D.typed.autocomplete = "off"; D.typed.spellcheck = false; D.bad = el("p", "bad", "", D.form); D.bad.setAttribute("role", "alert"); const r2 = el("div", "row", "", D.form); const use = el("button", "pill small", "Use it", r2); use.type = "submit"; const no = el("button", "plain", "Close", r2);
  const openForm = (yes) => { D.form.hidden = !yes; D.open.hidden = yes; D.bad.textContent = ""; tags.enter.v += yes ? 5 : -4; place(); (yes ? D.typed : D.open).focus(); }; D.open.onclick = () => openForm(true); no.onclick = () => openForm(false);
  D.typed.oninput = () => { D.bad.textContent = ""; const t = D.typed.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); D.typed.value = t.length > 4 ? `${t.slice(0, 4)}-${t.slice(4)}` : t; };
  D.form.onsubmit = (ev) => { ev.preventDefault(); const r = core.redeem(D.typed.value); if (r.no) { D.bad.textContent = r.no; tags.enter.v += 6; place(); } else { D.typed.value = ""; openForm(false); note(r.ok, G.codeX - 60 * u, G.man + 90 * u); } };
  D.form.onkeydown = (ev) => { if (ev.key === "Escape") openForm(false); };
  D.codes = new Map();
  // what you get when you point at a file
  D.pop = el("div", "tag hole pop"); const pp = el("div", "paper", "", D.pop); D.popText = el("p", "", "", pp); const r3 = el("div", "row", "", pp); D.popOpen = el("button", "plain", "Open", r3); D.popKeep = el("button", "plain", "", r3); D.popDelete = el("button", "pill small", "Delete original", r3); D.pop.hidden = true;
  D.popOpen.onclick = () => { const b = files.get(active), r = core.open(active); if (r.no) note(r.no, b.home.x, b.v.top - 30 * u); }; D.popKeep.onclick = () => core.keep(active, !files.get(active).file.here); D.popDelete.onclick = () => { const b = files.get(active); core.deleteOriginal(active); b.hit.focus(); };
  D.pop.addEventListener("pointerenter", () => point(active)); D.pop.addEventListener("pointerleave", () => point(null)); D.pop.addEventListener("focusin", () => point(active)); D.pop.addEventListener("focusout", () => point(null));
  D.pop.onkeydown = (e) => { if (e.key === "Escape") files.get(active)?.hit.focus(); };
  // the file whose original is still here keeps its button out
  D.original = el("div", "tag hole"); const op = el("div", "paper", "", D.original); D.deleteNow = el("button", "plain", "Delete original", op); D.deleteNow.onclick = () => core.deleteOriginal(D.original.dataset.name);
  
  D.note = el("div", "note"); D.noteText = el("div", "", "", D.note); D.noteDo = el("button", "plain", "", D.note);
}
async function copy(text, b) { try { await navigator.clipboard.writeText(text); } catch {} const was = b.textContent; b.textContent = "Copied"; setTimeout(() => { b.textContent = was; }, 1400); }
let noteOff = 0;
function note(text, x, y, act) { D.noteText.textContent = text; D.noteDo.hidden = !act; if (act) { D.noteDo.textContent = act[0]; D.noteDo.onclick = () => { act[1](); D.note.classList.remove("on"); }; } said.textContent = text; D.note.classList.add("on"); const w = D.note.offsetWidth, h = D.note.offsetHeight; D.note.style.transform = `translate(${clamp(x - w / 2, 12, W - w - 12)}px, ${clamp(y - h, 12, H - h - 12)}px)`; clearTimeout(noteOff); noteOff = setTimeout(() => D.note.classList.remove("on"), act ? 6000 : 3800); }

// Turn a chamber's level into GB: drag the juice itself, or use the arrow keys.
function chamber(key) {
  const box = el("div", "chamber"), input = el("input", "", "", box), amount = el("div", "label"), n = el("div", "amount", "", amount), more = el("small", "", "", amount); ui.prepend(box);
  input.type = "range"; input.min = 0; input.max = TOP_GB; input.step = core.STEP; box.dataset.v = "give:" + key;
  const o = { box, input, amount, n, more, drag: null }; D.gives.set(key, o);
  const v = () => vessels.get("give:" + key), send = (want, dragging) => {
    if (key === "code") { const have = codesTotal(), spare = core.giving().spare; pending = clamp(Math.round((want - have) / 5) * 5, Math.min(10, spare), Math.max(0, spare)); if (want - have > spare + 4 && dragging) hold("That's all you can spare"); return void words(); }
    const r = core.give(key, want); if (r.why && dragging) hold(r.why, core.friend(key).using && want < core.friend(key).using);
  };
  const hold = (why, take) => { if (o.told === why) return; o.told = why; if (!calm) { v().vphi += .5; v().shove(.25); } note(why, v().x, G.D(889), take ? ["Take it back", () => core.takeBack(key)] : null); };
  const toGB = (y) => v().m.part(clamp(v().y - y, 0, v().H * .985)) * TOP_GB;
  box.addEventListener("pointerdown", (e) => { box.setPointerCapture(e.pointerId); o.drag = { off: e.clientY - v().surface(), y: e.clientY }; o.told = ""; e.preventDefault(); box.classList.add("bymouse"); input.focus({ preventScroll: true }); });
  for (const back of ["keydown", "blur"]) input.addEventListener(back, () => box.classList.remove("bymouse"));
  box.addEventListener("pointermove", (e) => { if (!o.drag) return; const want = toGB(e.clientY - o.drag.off); o.drag.want = want; if (o.drag.sent !== Math.round(want / 5)) { o.drag.sent = Math.round(want / 5); send(want, true); } levels(); });
  const stop = () => { if (!o.drag) return; o.drag = null; if (!calm) v().poke(0, 90); levels(); }; box.addEventListener("pointerup", stop); box.addEventListener("pointercancel", stop);
  input.oninput = () => { o.told = ""; send(Number(input.value), true); };
  for (const [on, off] of [["pointerenter", "pointerleave"], ["focusin", "focusout"]]) { box.addEventListener(on, () => { o.show = true; words(); }); box.addEventListener(off, () => { o.show = false; words(); }); }
}
const codesTotal = () => core.codes().reduce((n, c) => n + c.size, 0);
function makeCode() { const r = core.giveCode(pending); if (r.no) note(r.no, G.codeX - 40 * u, G.D(700)); else { pending = Math.min(20, core.giving().spare); words(); levels(); } }

function point(name) {
  clearTimeout(point.t); if (name === null) { point.t = setTimeout(() => { if (!D.pop.matches(":hover, :focus-within") && ![...files.values()].some((b) => b.hit.matches(":hover, :focus-visible"))) { active = null; words(); glow(); } }, 160); return; }
  if (active === name) return; active = name; const b = files.get(name); if (b && !calm) { b.v.vphi += rand(.6, .9) * (Math.random() < .5 ? -1 : 1); b.v.shove(.35); } words(); glow();
}
function glow() { // the file's color shows up inside the two friends who have it
  const f = active && files.get(active)?.file;
  for (const p of core.friends()) { const v = vessels.get("pal:" + p.id), b = v.blob; if (f && f.with.includes(p.id) && !f.sending) { const y = v.m.height(v.fill); Object.assign(b, { x: 0, y: Math.max(v.B + 8, y * .46), r: Math.max(15 * u, v.R * .92 * Math.cbrt(clamp(f.size / Math.max(1, p.used), .04, 1))), want: 1, juice: flavor(f.name) }); if (!calm && p.on) { v.poke(rand(-.5, .5), 70); } } else if (!v.pouring) b.want = 0; }
  const had = ghosts[0]?.of; if (had === active && f) return; ghosts.length = 0; if (f && !f.sending) for (const id of f.with) ghosts.push({ of: active, id, juice: flavor(f.name), p: calm ? 1 : 0, on: core.friend(id).on });
}
const ghosts = [];

function words() {
  if (!D.hero) return; const { disks } = core.computer(), [a, b] = disks, req = core.request();
  D.heroName.textContent = a.name; D.heroSize.textContent = `${(a.size - a.left).toLocaleString()} of ${gb(a.size)}`; D.usbName.textContent = b.name; D.usbSize.textContent = `${(b.size - b.left).toLocaleString()} of ${gb(b.size)}`;
  D.ask.classList.toggle("gone", Boolean(req) || !a.full);
  if (req) { D.code.textContent = req.code; D.tagSize.textContent = `Asking for ${gb(req.size)}`; }
  for (const g of core.groups()) { const o = D.groups.get(g.id); if (!o) continue; const j = JUICE[GROUP[g.color] ?? "mango"].css; o.t.textContent = g.name; o.b.style.color = j.ink; for (const k of ["deep", "mid", "glow"]) o.dot.style.setProperty("--" + k, j[k]); }
  const near = active && files.get(active)?.file.with;
  for (const f of core.friends()) {
    const o = D.pals.get(f.id), has = near?.includes(f.id); o.more.textContent = !f.on ? "PC is off" : o.show ? `${f.used} of ${gb(f.gives)}` : ""; o.word.style.setProperty("--has", has ? 1 : 0); o.hit.setAttribute("aria-label", `${f.name}'s ${f.pc}, ${f.on ? "on" : "off"}. You're using ${f.used} of ${gb(f.gives)}`);
    if (o.show && !f.on) o.more.textContent = `PC is off, ${f.used} of ${gb(f.gives)}`;
    const c = D.gives.get(f.id); c.n.textContent = gb(f.gets); c.more.textContent = f.leaving ? "Moving out" : c.show || c.drag ? (f.using ? `${f.using} GB used` : "Not used yet") : ""; c.input.value = f.gets; c.input.setAttribute("aria-label", `Space you give ${f.name}`); c.input.setAttribute("aria-valuetext", gb(f.gets));
  }
  const c = D.gives.get("code"), total = codesTotal(), spare = core.giving().spare; if (spare) pending = clamp(pending, Math.min(10, spare), spare); c.n.textContent = ""; c.more.textContent = ""; c.input.value = total + (spare >= 10 ? pending : 0); c.input.setAttribute("aria-label", "Size of your next code"); c.input.setAttribute("aria-valuetext", gb(pending));
  D.make.disabled = spare < 10; D.make.textContent = spare < 10 ? "Nothing to spare" : `Make a ${pending} GB code`;
  // paper tags for codes nobody has used yet
  const codes = core.codes(); for (const [k, t] of D.codes) if (!codes.some((o) => o.code === k)) { t.tag.remove(); D.codes.delete(k); }
  codes.forEach((o, i) => { let t = D.codes.get(o.code); if (!t) { const tag = el("div", "tag hole codetag"), p = el("div", "paper", "", tag), b = el("button", "code", o.code, p), r = el("div", "row", "", p); el("p", "", gb(o.size), r); b.title = `Copy. ${o.left}`; b.setAttribute("aria-label", `Copy ${o.code}, ${gb(o.size)}, ${o.left}`); b.onclick = async () => { await copy(o.code, b); }; const x = el("button", "plain", "Cancel", r); x.setAttribute("aria-label", `Cancel ${o.code}`); x.onclick = () => { const undo = core.cancelCode(o.code); note("Code canceled", G.codeX - 60 * u, G.D(700), ["Undo", undo]); }; t = { tag, cancel: x, swing: { a: calm ? 0 : .5, v: 0 }, born: now }; D.codes.set(o.code, t); } t.i = codes.length - 1 - i; });
  const s = core.sending(), who = s && core.friend(s.to); D.send.classList.toggle("gone", Boolean(s)); D.room.classList.toggle("gone", Boolean(s)); D.room.textContent = `Room for ${gb(core.drive().free)}`; D.going.classList.toggle("gone", !s); D.pause.classList.toggle("gone", !s);
  if (s) { D.going.textContent = `Sending to ${who.name},\ncopy ${s.copy} of 2`; D.pause.textContent = s.paused ? "Keep going" : "Pause"; }
  for (const [name, o] of files) { const f = o.file; o.word.classList.toggle("on", active === name); o.hit.setAttribute("aria-label", `${name}, ${gb(f.size)}, ${f.sending ? "sending now" : "with " + core.names(f.with.map((id) => core.friend(id).name))}`); }
  const originals = [...files.values()].filter((o) => o.file.original && !o.file.sending), one = originals.at(-1), f = active && files.get(active)?.file;
  D.original.hidden = !one || Boolean(core.sending()) || Boolean(active && files.has(active)); if (one) { D.original.dataset.name = one.name; D.deleteNow.setAttribute("aria-label", `Delete original of ${one.name}`); }
  D.pop.hidden = !f; if (f) { const fr = core.names(f.with.map((id) => core.friend(id).name)); D.popText.textContent = (files.get(f.name).short ? `${f.name}, ` : "") + (f.sending ? `${gb(f.size)}, going to ${fr}` : `${gb(f.size)}, with ${fr}${f.here ? " and on this computer" : f.original ? ". Your original is still here." : ""}`); D.popOpen.hidden = Boolean(f.sending); D.popKeep.hidden = Boolean(f.sending || f.original); D.popKeep.textContent = f.here ? "Free up space" : "Keep a copy here"; D.popDelete.hidden = !f.original || Boolean(f.sending); }
  place();
}

/* ---------- putting the words in their spots ---------- */

const tags = { ask: { a: 0, v: 0 }, enter: { a: .05, v: 0 }, original: { a: 0, v: 0 }, pop: { a: 0, v: 0 } };
function box(e, v, padX = 8, up = 0) { const R = v.R0 * v.wantGrow || v.R, h = v.H0; e.style.width = `${(R + padX * u) * 2}px`; e.style.height = `${h + (up + R * S + 8 * u)}px`; e.style.transform = `translate(${v.x - R - padX * u}px, ${v.y - h - up}px)`; }
function place() {
  if (!D.hero || !G.L) return; const { L, T, D: B } = G, hero = vessels.get("disk0"), usb = vessels.get("disk1");
  put(D.mac, L(26), T(24), false); put(D.hero, hero.x + 4 * u, T(core.request() ? 392 : 330), false); put(D.usb, usb.x, T(382), false); put(D.ask, hero.x + 4 * u, T(404));
  box(D.disk0, hero, 4); box(D.disk1, usb, 4);
  for (const b of G.boards) { const o = D.groups.get(b.id); if (o) put(o.b, b.x0 + 12 * u, T(24), false); }
  for (const col of G.cols) { const o = D.pals.get(col.id), g = D.gives.get(col.id), v = vessels.get("pal:" + col.id), c = vessels.get("give:" + col.id); box(o.hit, v, v.teapot ? 26 : 6, 4 * u); o.name.style.fontSize = `${17 * u}px`; put(o.word, col.x, G.right + (o.more.textContent ? 32 : 42) * u - (o.more.textContent && u < .95 ? 3 : 0)); box(g.box, c, 10, 4 * u); put(g.amount, col.x, B(764)); }
  const c = vessels.get("give:code"); box(D.gives.get("code").box, c, 10, 4 * u); put(D.gives.get("code").amount, G.codeX, B(764));
  put(D.giveSign, G.cols[0].x - 44 * u, B(846), false); put(D.make, Math.min(G.codeX - 12 * u, W - 12 - D.make.offsetWidth / 2), B(842));
  put(D.going, G.C(738), B(790)); D.going.style.width = `${Math.max(120, 128 * u)}px`; put(D.pause, G.C(738), B(790) + 38 * Math.max(1, u));
  const slot = files.size > 1 ? (562 * u) / (Math.max(7, files.size) - 1) : 90 * u;
  const tight = slot < 82 * Math.max(1, u); // lots of files: names take turns on two lines
  const pill = D.send.offsetHeight, up = tight ? G.foot + 24 * u - 5 - pill : B(790); // the names need the space under the button
  put(D.send, G.C(737), up); put(D.room, G.C(737), tight ? up - 23 : up + pill + 7);
  const lines = [[], []];
  for (const b of files.values()) {
    b.word.classList.toggle("tight", tight); b.word.style.width = tight ? "auto" : `${Math.min(slot - 2, 82 * Math.max(1, u))}px`;
    box(b.hit, { ...b.v, x: b.home.x, y: b.home.y, R0: Math.min(b.v.R0, slot / 2 - 2), wantGrow: 1 }, 3);
    if (tight) lines[b.index % 2].push({ b, x: b.home.x }); else put(b.word, b.home.x, G.foot + 24 * u);
  }
  // Nudge the names on each line sideways until none touch, and shorten them only if they still can't fit.
  const from = 8, to = G.C(738) - Math.max(120, 128 * u) / 2 - 6, gap = 10;
  lines.forEach((line, k) => {
    line.sort((a, b) => a.x - b.x); for (const o of line) o.w = o.b.word.offsetWidth;
    const most = line.reduce((n, o) => n + o.w + gap, -gap) > to - from ? (to - from + gap) / line.length - gap : Infinity;
    for (const o of line) { o.b.short = o.w > most; if (o.b.short) { o.w = most; o.b.word.style.width = `${most}px`; } }
    line.forEach((o, i) => { const p = line[i - 1]; o.x = Math.max(o.x, p ? p.x + (p.w + o.w) / 2 + gap : from + o.w / 2); });
    for (let i = line.length - 1; i >= 0; i--) { const o = line[i], q = line[i + 1]; o.x = Math.min(o.x, q ? q.x - (q.w + o.w) / 2 - gap : to - o.w / 2); put(o.b.word, o.x, G.foot + 24 * u + k * 19 * Math.max(1, u)); }
  });
}
function hang(e, t, x, y, scale = 1, w = e.offsetWidth) { e.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${y.toFixed(1)}px) rotate(${t.a.toFixed(4)}rad) scale(${scale.toFixed(3)})`; }

/* ---------- how full everything should be ---------- */

function levels() {
  const { disks } = core.computer(), [a, b] = disks, s = core.sending(), v = (k) => vessels.get(k);
  v("disk0").want = (a.size - a.left) / a.size; if (a.sharing) v("disk0").parts = [a.own / a.size];
  v("disk1").want = (b.size - b.left) / b.size; v("disk1").parts = b.sharing ? [b.own / b.size] : [];
  for (const g of core.groups()) for (const f of g.friends) {
    const p = v("pal:" + f.id), coming = s && s.both.includes(f.id) ? (s.both[0] === f.id ? (s.copy === 1 ? landed(0) : 1) : s.copy === 2 ? landed(1) : 0) * s.size : 0;
    if (p.goOff === undefined) { p.goOff = p.off = p.frost = f.on ? 0 : 1; } p.want = (f.used + coming) / f.gives; p.wantGrow = Math.min(1.13, Math.cbrt(f.gives / p.base));
    const c = v("give:" + f.id), o = D.gives?.get(f.id), show = o?.drag?.want === undefined ? f.gets : clamp(o.drag.want, f.gets - 2.4, f.gets + 2.4); c.want = show / TOP_GB; c.parts = [Math.max(0, f.using / TOP_GB) || -1];
    const juice = GROUP[g.color] ?? "mango"; if (p.juices[0] !== juice) { p.colors([juice]); c.colors([juice, "lemon"]); }
  }
  const c = v("give:code"), total = codesTotal(), spare = core.giving().spare; c.want = (total + (spare >= 10 ? pending : 0)) / TOP_GB; c.parts = [total / TOP_GB || -1];
}
const landed = (copy) => { const r = runs.findLast((o) => o.copy === copy + 1 && !o.gift); return r ? clamp((r.p - HEAD_IN) / (1 - HEAD_IN - .03)) : 0; };

/* ---------- juice on the move ---------- */

const HEAD_OUT = .11, HEAD_IN = .40, TAIL_OUT = .76; // when the front leaves the funnel, reaches the friend, and when the pouring stops
let told = ""; const runs = [], drops = [], streams = []; let lastSend = null;
const race = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t) * .75 + t * .25);
function startRun(s, copy) { const id = s.both[copy - 1], r = { id, copy, name: s.name, juice: flavor(s.name), p: 0, want: 0, flow: 0, route: () => G.routes[id] }; runs.push(r); return r; }
core.on("send", (s) => { lastSend = s; placeFiles(); const b = files.get(s.name); if (b) { b.job = { kind: "send", t: 0 }; if (!calm) { b.v.dy = -260 * u; b.v.vdy = 0; } b.v.fill = .93; b.v.want = .93; } for (const r of runs) if (!r.gift) { r.finished = true; r.want = 1; } startRun(s, 1); levels(); });
core.on("progress", (s) => { const r = runs.find((o) => o.copy === s.copy && !o.gift && !o.finished); if (r) r.want = s.part; if (told !== s.to) { told = s.to; words(); } levels(); });
core.on("copied", (c) => { const r = runs.find((o) => o.copy === c.copy && !o.gift && !o.finished); if (r) { r.finished = true; r.want = 1; } const s = core.sending(); if (c.copy === 1 && s) startRun(s, 2); });
core.on("sent", (f) => { placeFiles(); levels(); const b = files.get(f.name); if (b) b.job = { kind: "home", t: 0 }; });

function splash(x, y, juice, n, power, floor, layer = 1, walls = null, up = 1) { if (calm) return; const rgb = JUICE[juice].mid, g = JUICE[juice].glow; for (let i = 0; i < n && drops.length < 700; i++) { const a = -Math.PI / 2 + rand(-1, 1) * 1.05, s = rand(.25, 1) * power * u; drops.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * up, r: rand(1.4, 4.6) * u * (Math.random() < .18 ? 1.5 : 1), rgb: Math.random() < .3 ? g : rgb, floor, layer, walls, life: 2.5, juice }); } }
function lip(side, over) { const v = vessels.get("disk0"); if (calm || now - (v.lipAt ?? 0) < .28) return; v.lipAt = now; const y = v.y - v.H, x = v.x + side * v.m.outer(v.H) * .985; if (over > 4 * u) splash(x, y - over, "cherry", Math.min(7, 2 + over / (2 * u)), 190 + over * 12, v.y + rand(8, 30) * u, 1); if (runners.length < 9) runners.push({ v, side, a: rand(.72, .985), h: v.H - 2 * u, r: rand(3, 5.2) * u, pace: rand(26, 60), t: 0 }); }
const runners = []; // drips crawling down the outside of the glass

core.on("off", ({ id }) => { const v = vessels.get("pal:" + id); v.goOff = 1; if (!calm) { v.shiver = 1; v.vphi += .9; } levels(); });
core.on("on", ({ id }) => { const v = vessels.get("pal:" + id); v.goOff = 0; v.burst = calm ? 0 : .75; if (!calm) { v.vphi -= 1.6; v.vdy = -150 * u; } levels(); });
core.on("request", () => { const v = vessels.get("disk0"); v.shake = calm ? 0 : 1; v.rip = 2; D.tag.hidden = false; Object.assign(tags.ask, { a: calm ? 0 : .75, v: calm ? 0 : -2, s: calm ? 1 : .05, sv: 0, on: true }); words(); });
core.on("request-cancel", () => { tags.ask.on = false; tags.ask.v += 3; });
core.on("gift", ({ id, name, size }) => {
  const b = vessels.get("bulb"), v = vessels.get("pal:" + id), juice = v.juices[0]; tags.ask.on = false;
  gifts.size += size; gifts.names.add(name); vessels.get("disk0").rip = 1.1; b.colors([juice]); b.alpha = 1; if (calm) { b.wantGrow = 1; b.want = giftFill(); showGift(); levels(); return; }
  const back = [...G.routes[id]].reverse().map((o) => ({ pipe: o.pipe, from: o.to, to: o.pipe === "main" ? G.join : o.from })); back.push({ pipe: "mac", from: 0, to: G.macLength });
  runs.push({ id, gift: true, juice, p: 0, want: 1, flow: 0, clock: 2.7, route: () => back, onIn: () => { b.want = giftFill(); showGift(); } }); v.shove(.8); v.vphi += 1.4; v.vdy = -120 * u; setTimeout(() => { b.wantGrow = 1; b.vgrow = 2; }, 420); levels();
});
const gifts = { size: 0, names: new Set() }, giftFill = () => clamp(.3 + gifts.size / 420, .3, .86);
function showGift() { D.bulb.replaceChildren(); el("div", "name", `+${gb(gifts.size)}`, D.bulb).style.fontSize = `${15.5 * u}px`; el("small", "", `from ${gifts.names.size > 1 ? "friends" : [...gifts.names][0]}`, D.bulb); D.bulb.classList.remove("gone"); put(D.bulb, G.bulb[0], G.bulb[1] + 97 * u); }
core.on("give", ({ id }) => { const v = vessels.get("give:" + id); v.move = 1; vessels.get("disk1").poke(1, 40); });
core.on("takeback", ({ id }) => { vessels.get("give:" + id).move = 1; });
core.on("code", () => { if (!calm) { const v = vessels.get("give:code"); v.vphi += 1; v.poke(0, 160); } });
core.on("recolor", ({ id }) => { for (const c of G.cols) if (c.group === id) { const v = vessels.get("pal:" + c.id); if (!calm) { v.shove(.7); v.vdy = -170 * u; v.vphi += rand(-1, 1); v.fizz = 1; } } for (const b of G.boards) if (b.id === id) b.color = GROUP[core.groups().find((g) => g.id === id).color]; levels(); });
core.on("delete-original", ({ name }) => { const b = files.get(name); b.job = { kind: "empty", t: 0 }; placeFiles(); });
core.on("free-up", ({ name }) => { files.get(name).job = { kind: "empty", t: 0 }; placeFiles(); });
const fetchTo = (name, stay) => { const b = files.get(name), f = b.file, from = f.with.find((id) => core.friend(id).on); placeFiles(); if (!from || b.full && !stay) { b.v.shove(1); b.v.vdy = -200 * u; b.v.fizz = 1; return; } if (calm) { b.v.want = .93; if (!stay) setTimeout(() => placeFiles(), 3000); return; } b.job = { kind: "fetch", t: 0, stay }; b.v.want = .12; const route = [...G.routes[from]].reverse().map((o) => ({ pipe: o.pipe, from: o.to, to: o.from })); runs.push({ id: from, gift: true, fetch: b, juice: b.juice, p: 0, want: 1, flow: 0, clock: 2.4, route: () => route }); };
core.on("keep", ({ name }) => fetchTo(name, true)); core.on("open", ({ name }) => fetchTo(name, false));
core.on("change", () => { if (booted) { placeFiles(); levels(); words(); } });

/* ---------- mouse: move fast and the juice rocks, grab one and shake it ---------- */

const mouse = { x: -1e4, y: -1e4, vx: 0, t: 0, px: 0, py: 0 }; let grab = null;
addEventListener("pointermove", (e) => {
  const t = performance.now(), dt = Math.max(4, t - mouse.t), vx = clamp(((e.clientX - mouse.x) / dt) * 1000, -5200, 5200), vy = ((e.clientY - mouse.y) / dt) * 1000; const jumped = mouse.t === 0 || dt > 160; Object.assign(mouse, { x: e.clientX, y: e.clientY, t });
  if (jumped || calm || grab) return; const power = clamp(dt / 16, .2, 2);
  for (const v of [...vessels.values(), ...[...files.values()].filter((b) => !b.job).map((b) => b.v)]) { if (v.key === "bulb" && v.alpha < .5) continue; const dx = (e.clientX - v.x) / (v.R + 14 * u); if (Math.abs(dx) > 1 || e.clientY > v.y + 10 * u || e.clientY < v.top - 10 * u) continue; const k = clamp((v.y - e.clientY) / v.H); v.kick = clamp(v.kick + (vx / 9000) * power, -.85, .85); v.vphi += (vx / 5200) * (.25 + k * .6) * power * (v.key === "disk0" ? .18 : .42); if (Math.abs(vy) > 700) v.poke(dx, clamp(vy * .03, -60, 60)); if (v.frost > .5) v.shiver = Math.max(v.shiver ?? 0, .25); }
});
addEventListener("pointerdown", (e) => { const key = e.target.closest?.(".hit:not(.file)")?.dataset.v; if (!key || calm) return; const v = vessels.get(key); grab = { v, x: e.clientX, last: e.clientX }; });
addEventListener("pointermove", (e) => { if (!grab) return; const d = e.clientX - grab.x, big = grab.v.key === "disk0"; grab.v.wantPhi = clamp(d / (900 * u), -1, 1) * (big ? .22 : .3) * 1.4; grab.v.wantPhi = clamp(grab.v.wantPhi, big ? -.12 : -.24, big ? .12 : .24); grab.v.kick = clamp(grab.v.kick + (e.clientX - grab.last) / (240 * u), -.9, .9); grab.last = e.clientX; });
for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, () => { if (grab) { grab.v.wantPhi = 0; grab = null; } });

// Drop a real file on the window: only its name and size are used.
addEventListener("dragover", (e) => { e.preventDefault(); const v = vessels.get("funnel"); if (!calm) v.vphi += Math.sin(now * 20) * .06; });
addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (!f) return; const r = core.send(f.name.replace(/\.[^.]+$/, "").slice(0, 40) || "New file", Math.max(1, Math.round(f.size / 1e9))); if (r.no) note(r.no, G.funnel.x, G.funnel.y + 30 * u); });

/* ---------- every frame ---------- */

const solids = []; const solid = (x, y, w, h, rot, rad, mat, rgb, layer = 1, a = 1) => solids.push({ layer, a: [x, y, w / 2, h / 2, Math.cos(rot), Math.sin(rot), rad, mat, ...rgb, a] });
const WHITE = [.965, .98, 1], CORK = [.90, .68, .44], STEEL = [.80, .86, .91];
const lever = {}; // how far each tap is turned
function tap(key, x, y, want, rgb, dt, size = 1) { const t = lever[key] ??= { a: want, v: 0 }; if (calm) t.a = want; else { t.v += ((want - t.a) * 210 - t.v * 13) * dt; t.a += t.v * dt; } const s = u * size; solid(x, y, 30 * s, 17 * s, 0, 6 * s, 2, WHITE); solid(x, y, 9 * s, 40 * s, t.a, 4.5 * s, 2, rgb); const ex = -Math.sin(t.a) * -20 * s, ey = -Math.cos(t.a) * 20 * s; solid(x + ex * 1, y + ey, 14 * s, 14 * s, 0, 7 * s, 2, rgb); solid(x, y, 12 * s, 12 * s, 0, 6 * s, 2, WHITE); }

function moveBottles(dt) {
  const all = core.files();
  for (const b of files.values()) {
    const v = b.v, f = b.file, j = b.job; v.x = b.home.x; v.y = b.home.y; let corkOn = 1; b.late = false; const stuck = all.find((o) => o.name === b.name)?.stuck; v.frost += ((stuck ? .8 : 0) - v.frost) * Math.min(1, dt * 2);
    if (j) {
      j.t += dt;
      if (j.kind === "send") {
        const hop = calm ? 1 : clamp(j.t / .52), p = runs.findLast((r) => r.name === b.name && !r.gift)?.p ?? 1, second = runs.some((r) => r.name === b.name && r.copy === 2);
        const pour = calm ? 0 : p < TAIL_OUT ? ease(clamp((p - (second ? .0 : .10)) / .07)) : 1 - ease(clamp((p - TAIL_OUT) / .1)); const restPhi = .95, wantPhi = hop < .8 ? .15 : mix(restPhi, 1.98, pour); v.wantPhi = wantPhi; v.stiff = 120; v.loose = 12;
        const mx = G.funnel.x + mix(-46, -9, ease(clamp((v.phi - .9) / 1))) * u, my = G.funnel.y - mix(92, 72, ease(clamp((v.phi - .9) / 1))) * u + Math.sin(now * 3) * 2 * u; const tx = mx - Math.sin(v.phi) * v.H, ty = my + Math.cos(v.phi) * v.H, k = ease(hop); v.x = mix(b.home.x, tx, k); v.y = mix(b.home.y, ty, k) - Math.sin(k * Math.PI) * 60 * u; if (calm) { v.x = b.home.x; v.y = b.home.y; v.wantPhi = 0; }
        if (hop > .55 && !j.pop && !calm) { j.pop = true; const [cx, cy] = v.mouth(); corks.push({ x: cx, y: cy, vx: rand(-120, -40) * u, vy: -520 * u, a: v.phi, va: rand(-16, 16), t: 0, w: v.m.outer(v.H) * 1.5 }); splash(cx, cy, b.juice, 9, 240, G.foot + 20 * u); }
        corkOn = j.pop || calm ? 0 : 1; b.late = hop > .1; const flowing = pour > .75 && p < TAIL_OUT + .02 && !core.sending()?.paused; if (!calm) v.want = p < TAIL_OUT ? mix(.93, .34, clamp((p - .12) / (TAIL_OUT - .12))) : mix(.34, .93, clamp((p - TAIL_OUT) / .2)); if (pour > .5) { v.fizz = Math.max(v.fizz, .7); v.vphi += Math.sin(now * 26) * .05 * (flowing ? 1 : 0); }
        if (flowing) { const [mx2, my2] = v.mouth(), F = vessels.get("funnel"); streams.push({ layer: 2, u: { uLine: [mx2 + 1 * u, my2 - 1 * u, G.funnel.x + 1 * u, F.y - F.m.height(F.fill) + 3 * u], uWide: 7.5 * u, uSeed: 2, uEnds: [0, 0], uDeep: JUICE[b.juice].deep, uMid: JUICE[b.juice].mid, uGlow: JUICE[b.juice].glow } }); if (Math.random() < dt * 22) splash(G.funnel.x, F.y - F.m.height(F.fill), b.juice, 1, 150, F.y - F.H * .3, 1, F); }
      } else if (j.kind === "home") {
        const from = j.from ??= { x: v.lx ?? v.x, y: v.ly ?? v.y, phi: v.phi }, k = calm ? 1 : ease(clamp((j.t - .1) / .55)); v.wantPhi = mix(from.phi, 0, Math.min(1, k * 1.3)); v.stiff = 160; v.x = mix(from.x, b.home.x, k); v.y = mix(from.y, b.home.y, k) - Math.sin(k * Math.PI) * 80 * u; v.want = .93; corkOn = k >= 1 ? 1 : 0; b.late = k < 1; if (k >= 1) { b.job = null; v.wantPhi = 0; v.loose = 6; if (!calm) { v.vdy = 90 * u; v.shove(.5); b.cork.on = 0; } }
      } else if (j.kind === "empty") {
        corkOn = j.t < 1.15 && !calm ? 0 : 1; if (!j.pop && !calm) { j.pop = true; const [cx, cy] = v.mouth(); corks.push({ x: cx, y: cy, vx: rand(-60, 60) * u, vy: -560 * u, a: 0, va: rand(-14, 14), t: 0, w: v.m.outer(v.H) * 1.5 }); v.vdy = 160 * u; }
        const k = clamp((j.t - .12) / .75); v.want = mix(.93, .12, ease(k)); v.speed = 2.4; if (k > 0 && k < .9 && !calm) { const [cx, cy] = v.mouth(); v.fizz = 1; if (Math.random() < dt * 70) splash(cx, cy + 4 * u, b.juice, 2, 420, G.foot + rand(6, 40) * u); v.vphi += Math.sin(now * 40) * .12; } if (j.t > 1.3 || calm) { b.job = null; v.speed = 1; v.want = .12; }
      } else if (j.kind === "fetch") { const r = runs.find((o) => o.fetch === b); corkOn = 0; if (!j.pop) { j.pop = true; const [cx, cy] = v.mouth(); corks.push({ x: cx, y: cy, vx: -50 * u, vy: -460 * u, a: 0, va: 10, t: 0, w: v.m.outer(v.H) * 1.5 }); } if (!r && (j.stay || j.t > 6)) { b.job = null; placeFiles(); } else v.want = j.got ? .93 : v.want; }
    } else { v.wantPhi = 0; v.stiff = 130; }
    v.lx = v.x; v.ly = v.y; b.cork.on += (corkOn - b.cork.on) * Math.min(1, dt * (corkOn ? 14 : 60)); v.step(dt, calm);
    if (corkOn) { const s = Math.sin(v.phi), c = Math.cos(v.phi), w = v.m.outer(v.H) * 1.62, lift = (1 - b.cork.on) * 26 * u, h = 23 * u; solid(v.x + s * (v.H + lift), v.y + v.dy - c * (v.H + lift), w, h, v.phi, 3.5 * u, 1, CORK, b.late ? 2 : 0, v.alpha); if (!b.late) solid(v.x + s * (v.H + lift + 5.5 * u), v.y + v.dy - c * (v.H + lift + 5.5 * u), w * 1.02, 12 * u, v.phi, 3.5 * u, 1, CORK, 1, v.alpha); }
  }
}
const corks = [];

function moveRuns(dt, fills) {
  let again = false;
  for (let i = runs.length - 1; i >= 0; i--) {
    const r = runs[i], paused = !r.gift && core.sending()?.paused && !r.finished;
    if (r.clock) r.p = Math.min(1.001, r.p + dt / r.clock); else if (r.want > r.p) r.p = calm ? r.want : Math.min(r.want, r.p + Math.min((r.want - r.p) * 12 * dt + dt * .04, dt * .75));
    if (!paused) r.flow += dt * 620 * u;
    const route = r.route(), full = lengthOf(route), a = r.gift ? .04 : HEAD_OUT, b = r.gift ? .46 : HEAD_IN, c = r.gift ? .55 : TAIL_OUT, head = calm ? (r.p > .02 ? full : 0) : full * race((r.p - a) / (b - a)), tail = calm ? 0 : full * ease(clamp((r.p - c) / (1 - c)));
    if (head > 0 && r.p < 1) lay(fills, route, tail, head, { juice: r.juice, flow: r.flow, gurgle: 1 });
    // where the front is, it spits a little
    const end = !r.gift ? vessels.get("pal:" + r.id) : r.fetch ? null : vessels.get("bulb");
    if (end && r.p >= b && r.p < 1 && !calm && !paused) {
      if (!r.hit) { r.hit = true; r.onIn?.(); end.poke(0, -260); end.vdy += 60 * u; splash(end.x, end.surface(), r.juice, 28, 430, end.y, 0, end); end.hit = { x: 0, amp: 6 * u, phase: 0, wide: 26 * u }; }
      const tailGone = clamp((r.p - .965) / .035), [sx, sy] = r.gift ? [G.bulb[0], G.bulb[1]] : G.spout[r.id], y0 = sy + tailGone * tailGone * (end.surface() - sy), wide = (r.gift ? 6 : 7) * u; r.fall = Math.min(1, (r.fall ?? 0) + dt * 6);
      streams.push({ layer: 0, u: { uLine: [sx, y0 - 2, sx, mix(sy, end.surface() + 3 * u, r.fall)], uWide: wide, uSeed: 5, uEnds: [tailGone > 0 ? 1 : 0, r.fall < 1 ? 1 : 0], uDeep: JUICE[r.juice].deep, uMid: JUICE[r.juice].mid, uGlow: JUICE[r.juice].glow } });
      end.flow = 1; end.pouring = true; end.poke(rand(-.12, .12), -26 - Math.random() * 30); end.hit.amp = Math.max(end.hit.amp, 2.6 * u); if (Math.random() < dt * 34) splash(end.x, end.surface(), r.juice, 1, 210, end.y, 0, end);
      if (!r.gift) { const y = end.m.height(end.fill); Object.assign(end.blob, { x: Math.sin(now * 2.3) * end.R * .12, y: y * .62, r: end.R * .75, want: .92, juice: r.juice }); }
    } else if (end && calm && !r.gift) { end.blob.want = 0; }
    if (r.fetch && r.p >= b && r.p < 1) { const F = r.fetch, f0 = [G.funnel.x, G.funnel.y - 60 * u], f1 = F.v.mouth(); if (Math.random() < dt * 90) { const T = .62, g = 1500 * u; drops.push({ x: f0[0], y: f0[1], vx: (f1[0] - f0[0]) / T + rand(-8, 8), vy: (f1[1] - f0[1] - .5 * g * T * T) / T, r: rand(3, 6) * u, rgb: JUICE[r.juice].mid, floor: f1[1] + 6 * u, layer: 1, walls: null, life: T, juice: r.juice, into: F }); } }
    if (r.p >= 1) { if (end) { end.flow = 0; end.pouring = false; end.blob.want = 0; if (!r.hit) r.onIn?.(); if (active) again = true; } if (!r.gift && r.copy === 1 && core.sending()?.name === r.name) { r.done = true; } runs.splice(i, 1); }
  }
  if (again) glow();
  const run = runs.findLast((r) => !r.gift), F = vessels.get("funnel"); if (run) F.colors([run.juice]); const fr = runs.find((r) => r.fetch); if (fr) F.colors([fr.juice]);
  F.want = fr && fr.p > .4 ? .8 : run && !calm && run.p > .1 && run.p < TAIL_OUT ? .62 : 0; F.speed = 2; F.flow = F.want ? 1 : 0; if (F.want && !calm) F.poke(rand(-1, 1), rand(-40, 40));
}

function moveDrops(dt) {
  const g = 1500 * u;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.life -= dt; if (d.kind === 2) { d.a = Math.min(.8, d.life * .8); d.wide = Math.min(2.3, d.wide + dt * 3); if (d.life <= 0) drops.splice(i, 1); continue; }
    d.vy += g * dt; d.x += d.vx * dt; d.y += d.vy * dt; let gone = d.life <= 0;
    if (d.walls) { const v = d.walls, y = v.y - d.y, r = v.m.inner(clamp(y, v.B, v.H)) - d.r; if (y < v.H && Math.abs(d.x - v.x) > r) { d.x = v.x + Math.sign(d.x - v.x) * r; d.vx *= -.3; } if (d.vy > 0 && d.y > v.surface(clamp((d.x - v.x) / Math.max(1, r), -1, 1))) { gone = true; v.poke(clamp((d.x - v.x) / Math.max(1, r), -1, 1), -9 * (d.r / u)); } }
    else if (d.vy > 0 && d.y > d.floor) { if (d.into) { d.into.job && (d.into.job.got = true); d.into.v.poke(0, -20); gone = true; } else { Object.assign(d, { kind: 2, y: d.floor, vx: 0, vy: 0, r: d.r * 1.25, wide: 1.5, life: rand(.7, 1.5) }); continue; } }
    if (gone) drops.splice(i, 1);
  }
  for (let i = runners.length - 1; i >= 0; i--) { const r = runners[i]; r.t += dt; const slip = Math.max(.08, Math.sin(r.t * 2.1 + r.a * 40)); r.h -= r.pace * u * slip * dt * (1 + r.t * .25); r.r = Math.max(2 * u, r.r - dt * .25 * u); const x = r.v.x + r.side * r.v.m.outer(r.h) * r.a, z = Math.sqrt(Math.max(0, 1 - r.a * r.a)) * r.v.m.outer(r.h); if (r.h <= 2 * u) { runners.splice(i, 1); drops.push({ x, y: r.v.y + z * S, vx: 0, vy: 0, r: r.r * 1.3, rgb: JUICE.cherry.mid, kind: 2, wide: 1.5, a: .8, life: 1.6, layer: 1 }); continue; } drawn.push({ x, y: r.v.y - r.h + z * S, vx: 0, vy: 90 + slip * 260, r: r.r, rgb: JUICE.cherry.mid, layer: 1, kind: 0 }); }
  for (let i = corks.length - 1; i >= 0; i--) { const c = corks[i]; c.t += dt; c.vy += g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; const fl = G.foot + 34 * u; if (c.y > fl) { c.y = fl; c.vy *= -.42; c.va *= -.5; c.vx *= .6; } solid(c.x, c.y, c.w, 23 * u, c.a, 3.5 * u, 1, CORK, 2, clamp((1.7 - c.t) * 4)); if (c.t > 1.7) corks.splice(i, 1); }
}
const drawn = [];

function swing(t, dt, length = 1, push = 0) { if (calm) { t.a = 0; t.v = 0; return; } t.v += (-Math.sin(t.a) * (52 / length) - t.v * 1.7 + push) * dt; t.a += t.v * dt; }
const cord = (() => { const all = []; let n = 0; return { start() { n = 0; }, add(d, w = 2.2, color = "#c98a4b") { let p = all[n++]; if (!p) { p = document.createElementNS("http://www.w3.org/2000/svg", "path"); strings.append(p); all.push(p); } if (p.d !== d) { p.setAttribute("d", d); p.d = d; } p.setAttribute("stroke", color); p.setAttribute("stroke-width", w); p.style.display = ""; }, end() { for (let i = n; i < all.length; i++) all[i].style.display = "none"; } }; })();
const f1 = (n) => n.toFixed(1);

function hangTags(dt) {
  cord.start(); const hero = vessels.get("disk0"), t = tags.ask, wind = calm ? 0 : Math.sin(now * 1.1) * .5;
  if (!D.tag.hidden) {
    const want = t.on ? 1 : 0; if (calm) t.s = want; else { t.sv = (t.sv ?? 0) + ((want - t.s) * 170 - (t.sv ?? 0) * 15) * dt; t.s += t.sv * dt; } swing(t, dt, 1.4, -hero.vphi * 14 + wind);
    const nh = hero.H * .888, nr = hero.m.outer(nh), nx = hero.x + Math.sin(hero.phi) * nh, ny = hero.y - nh; const k = clamp(t.s * 1.4); cord.add(`M${f1(nx - nr)} ${f1(ny)} A${f1(nr)} ${f1(nr * S)} 0 0 0 ${f1(nx - nr + 2 * nr * k)} ${f1(ny + Math.sin(k * Math.PI) * 0)}`, 4.2 * u, "#b9773a"); cord.add(`M${f1(nx - nr)} ${f1(ny + 1)} A${f1(nr)} ${f1(nr * S)} 0 0 0 ${f1(nx - nr + 2 * nr * k)} ${f1(ny + 1)}`, 1.6 * u, "#f0c08a");
    const kx = nx + 34 * u, ky = ny + nr * S * Math.sqrt(1 - (34 * u / nr) ** 2), len = 22 * u, tx = kx, ty = ky + len * clamp(t.s); cord.add(`M${f1(kx)} ${f1(ky)} L${f1(tx + 0)} ${f1(ty + 12)}`, 2.4 * u); cord.add(`M${f1(kx)} ${f1(ky)} q${f1(-16 * u)} ${f1(-13 * u)} ${f1(-19 * u)} ${f1(2 * u)} q${f1(4 * u)} ${f1(8 * u)} ${f1(19 * u)} ${f1(-2 * u)} q${f1(16 * u)} ${f1(-13 * u)} ${f1(19 * u)} ${f1(2 * u)} q${f1(-4 * u)} ${f1(8 * u)} ${f1(-19 * u)} ${f1(-2 * u)}`, 2.4 * u);
    hang(D.tag, t, tx, ty, Math.max(.01, t.s)); if (!t.on && t.s < .04) { D.tag.hidden = true; }
  }
  const e = tags.enter; swing(e, dt, 1.2, wind * .7); const ex = Math.min(G.codeX, W - D.enter.offsetWidth / 2 - 14), ey = G.man; cord.add(`M${f1(G.codeX)} ${f1(ey)} L${f1(ex)} ${f1(ey + 34 * u + 12)}`, 2.2 * u); solid(G.codeX, ey, 17 * u, 17 * u, 0, 8.5 * u, 2, WHITE); hang(D.enter, e, ex, ey + 34 * u);
  const cv = vessels.get("give:code"); for (const c of D.codes.values()) { swing(c.swing, dt, 1, -cv.vphi * 8 + wind * .6); const w = c.tag.offsetWidth, h = c.tag.offsetHeight, room = (G.D(838) - G.T(604) - h) / Math.max(1, D.codes.size - 1), x = Math.min(G.codeX, W - w / 2 - 5), y = G.T(604) + c.i * Math.min(h - 12, room); c.tag.style.zIndex = 3 + c.i; // more codes hang in a chain
    const nh = cv.H * .965, ny = cv.y - nh, nr = cv.m.outer(nh); if (!c.i) { cord.add(`M${f1(G.codeX - nr)} ${f1(ny)} A${f1(nr)} ${f1(nr * S)} 0 0 0 ${f1(G.codeX + nr)} ${f1(ny)}`, 3 * u, "#b9773a"); cord.add(`M${f1(G.codeX - nr * .5)} ${f1(ny + nr * S * .86)} L${f1(x)} ${f1(y + 12)}`, 2.2 * u); } hang(c.tag, c.swing, x, y, 1, w); }
  if (!D.original.hidden) { const b = files.get(D.original.dataset.name), o = tags.original; if (b) { swing(o, dt, 1, -b.v.vphi * 6 + wind * .8); const [mx, my] = [b.v.x, b.v.y + b.v.dy - b.v.H * .86], w = D.original.offsetWidth, h = D.original.offsetHeight, y = my - h - 34 * u; cord.add(`M${f1(mx)} ${f1(my)} C${f1(mx + 16 * u)} ${f1(my - 26 * u)} ${f1(mx - 12 * u)} ${f1(y + h * .7)} ${f1(mx)} ${f1(y + 12)}`, 2.2 * u); hang(D.original, { a: o.a * .4 }, mx, y, 1, w); } }
  if (!D.pop.hidden) { const b = files.get(active); if (b) { const p = tags.pop; if (p.of !== active) { p.of = active; p.a = calm ? 0 : .12; p.v = 0; } swing(p, dt, .6); const w = D.pop.offsetWidth, h = D.pop.offsetHeight, x = clamp(b.home.x, w / 2 + 10, W - w / 2 - 10), y = b.home.y - b.v.H0 - h - 16 * u; const cy = b.v.y + b.v.dy - b.v.H * .86; cord.add(`M${f1(b.home.x)} ${f1(cy)} Q${f1(b.home.x + 12 * u)} ${f1((cy + y + h) / 2)} ${f1(x)} ${f1(y + 14)}`, 2.2 * u); hang(D.pop, p, x, y, 1, w); } }
  cord.end();
}

let boot = -1, last = 0, slow = 0, quality = 1, raf = 0; const shelfData = new Float32Array(24), bandData = new Float32Array(18), frontData = new Float32Array(6);
function intro() { // glass drops in, then the juice comes rushing up
  let i = 0; const all = ["disk0", "disk1", ...G.cols.map((c) => "pal:" + c.id), ...G.cols.map((c) => "give:" + c.id), "give:code"];
  for (const key of all) { const v = vessels.get(key), wait = .05 + i++ * .055; v.boot = wait; v.hold = true; v.fill = 0; v.alpha = calm ? 1 : 0; }
  for (const b of files.values()) { b.v.boot = .15 + b.index * .06; b.v.hold = true; b.v.fill = 0; b.v.alpha = calm ? 1 : 0; }
  if (calm) for (const v of [...vessels.values(), ...[...files.values()].map((b) => b.v)]) { v.hold = false; v.fill = v.want; }
}
function frame(t) {
  raf = requestAnimationFrame(frame); const real = (t - last) / 1000; last = t; if (real > .5) return; const dt = clamp(real, .001, .034); now += dt; if (boot < 0) { boot = now; } const age = now - boot;
  if (real > .021 && age > 3) { if (++slow > 90 && quality > .6) { quality -= .2; slow = 0; layout(); } } else slow = Math.max(0, slow - .5); // slower computer: draw fewer pixels
  solids.length = 0; streams.length = 0; drawn.length = 0; const fills = new Map();
  for (const v of [...vessels.values(), ...[...files.values()].map((b) => b.v)]) if (v.hold && age > v.boot) { v.hold = false; v.dy = -120 * u; v.vdy = 260 * u; v.go = age + .22; v.alpha = 1; v.fizz = 1; v.speed = v.key === "disk0" ? .8 : 1; }
  if (age > (calm ? 0 : 1.15)) lab.classList.add("ready");
  moveRuns(dt, fills);
  for (const v of vessels.values()) {
    if (v.hold || v.go > age) { const w = v.want; v.want = 0; v.step(dt, calm); v.want = w; continue; } if (v.go && !v.went) { v.went = true; if (!calm) { v.poke(rand(-1, 1), -340); v.shove(rand(.4, .8) * (Math.random() < .5 ? -1 : 1)); } }
    if (v.goOff !== undefined) { v.off = calm ? v.goOff : clamp(v.off + (v.goOff ? dt / .9 : -dt / .5)); v.frost = calm ? v.goOff : clamp(v.frost + (v.goOff ? dt / 1.5 : -dt / .8)); if (!v.goOff && v.frost > .05 && v.frost < .9 && !calm && Math.random() < dt * 30) { const a = rand(-1, 1), h = rand(.1, .8) * v.H; drops.push({ x: v.x + a * v.m.outer(h), y: v.y - h, vx: a * 40, vy: 0, r: rand(1.2, 3) * u, rgb: [.78, .92, 1], floor: v.y + rand(4, 20) * u, layer: 1, life: 2, juice: "water" }); } }
    if (v.shiver > 0) { v.shiver -= dt; v.vphi += Math.sin(now * 74) * 1.5 * v.shiver; }
    if (v.shake > 0) { v.shake -= dt / 1.15; const k = Math.max(0, v.shake); v.vphi += Math.sin(now * 33) * .42 * k; v.kick = clamp(v.kick + Math.sin(now * 5.6) * .05 * k * 2, -.5, .5); if (Math.random() < dt * 12 * k) v.poke(Math.random() < .5 ? -1 : 1, 190); }
    if (v.burst > 0) { v.burst -= dt; const [sx, sy] = G.spout[v.id], j = JUICE[v.juices[0]]; streams.push({ layer: 0, u: { uLine: [sx, sy + (v.burst < .2 ? (1 - v.burst / .2) * (v.surface() - sy) : 0), sx, v.surface() + 3 * u], uWide: 6.5 * u, uSeed: 1, uEnds: [v.burst < .2 ? 1 : 0, 0], uDeep: j.deep, uMid: j.mid, uGlow: j.glow } }); v.poke(rand(-.2, .2), -70); v.fizz = 1; if (Math.random() < dt * 60) splash(v.x, v.surface(), v.juices[0], 2, 260, v.y, 0, v); }
    if (v.move > 0 && !calm && v.want - v.fill > .004) v.pourIn = .16; // more for them: it runs in from your drive
    if (v.pourIn > 0) { v.pourIn -= dt; const sy = G.T(541), j = JUICE.lemon; streams.push({ layer: 0, u: { uLine: [v.x, sy, v.x, v.surface() + 3 * u], uWide: 5.5 * u, uSeed: v.seed, uEnds: [0, 0], uDeep: j.deep, uMid: j.mid, uGlow: j.glow } }); v.poke(rand(-.2, .2), -46); if (Math.random() < dt * 40) splash(v.x, v.surface(), "lemon", 2, 230, v.y, 0, v); }
    if (v.key === "disk0" && !calm) { v.nudge = (v.nudge ?? 1.2) - dt; if (v.nudge < 0) { v.nudge = rand(1.6, 3.2); v.shove(rand(.10, .2) * (Math.random() < .5 ? -1 : 1)); } }
    v.step(dt, calm);
  }
  moveBottles(dt); moveDrops(dt); hangTags(dt);
  mouse.px += ((mouse.x < 0 ? 0 : (mouse.x / W - .5) * -16 * u) - mouse.px) * Math.min(1, dt * 4); mouse.py += ((mouse.y < 0 ? 0 : (mouse.y / H - .5) * -9 * u) - mouse.py) * Math.min(1, dt * 4);
  if (renderer) draw(age, fills, dt);
}

function draw(age, fills, dt) {
  // hover: a file's color runs down the straw to both friends
  for (const g of ghosts) { g.p = Math.min(1, g.p + dt / .55); if (runs.some((r) => !r.gift)) continue; const route = G.routes[g.id]; lay(fills, route, 0, lengthOf(route) * race(g.p), { juice: g.juice, flow: now * 90 * u, gurgle: .2, alpha: g.on ? .92 : .5 }); }
  const usb = vessels.get("disk1"), giveOn = [...vessels.values()].reduce((n, v) => { if (v.move) v.move = Math.max(0, v.move - dt * 1.4); return n + (v.move ?? 0); }, 0); giveFlow += dt * (12 + giveOn * 420) * u; const fed = usb.fill > .1 || calm;
  const pipes = meshes.filter((m) => m.key && m.key !== "main").map((m) => { const isGive = m.key.startsWith("give"); const list = isGive ? (fed ? [{ lo: -90, hi: age < 1.4 && !calm ? 1500 * u * Math.max(0, age - .55) - (m.key === "give" ? 0 : 420 * u) : 1e5, flow: giveFlow, alpha: 1, capA: 0, capB: 1, gurgle: .25, juice: "lemon" }] : []) : fills.get(m.key) ?? []; return { mesh: m.mesh, layer: 0, fill: toUniforms(list) }; });
  const main = meshes.find((m) => m.key === "main"); pipes.push({ mesh: main.mesh, layer: 0, fill: toUniforms(fills.get("main") ?? []) });
  // fittings, taps and floats
  const rise = G.C(786); solid(rise, G.man + 34 * u, 28 * u, 13 * u, 0, 5 * u, 2, WHITE, 0); solid(rise + 36 * u, G.man, 13 * u, 28 * u, 0, 5 * u, 2, WHITE, 0); solid(rise - 36 * u, G.man, 13 * u, 28 * u, 0, 5 * u, 2, WHITE, 0);
  for (const y of [T0(628), T0(166)]) solid(rise, y, 28 * u, 13 * u, 0, 5 * u, 2, WHITE, 0);
  const held = core.sending();
  for (const c of G.cols) { const f = core.friend(c.id), v = vessels.get("pal:" + c.id), [sx, sy] = G.spout[c.id], rgb = JUICE[v.juices[0]].mid; if (c !== G.cols.at(-1)) solid(c.x, G.man, 34 * u, 27 * u, 0, 8 * u, 2, WHITE, 0); tap("pal:" + c.id, sx, Math.min(sy - 20 * u, G.man + 42 * u), f.on && !(held?.paused && held.to === c.id) ? 0 : Math.PI / 2, f.on ? rgb : STEEL, dt); solid(sx, sy - 3 * u, 27 * u, 8 * u, 0, 4 * u, 2, WHITE, 0); }
  tap("mac", G.bulb[0], G.man + 34 * u, core.request() || gifts.size ? 0 : Math.PI / 2, JUICE.cherry.mid, dt, .9);
  for (const key of [...G.cols.map((c) => c.id), "code"]) { const v = vessels.get("give:" + key), x = v.x; tap("give:" + key, x, G.give + 11 * u, Math.PI / 2 - clamp(v.fill * 3.2) * Math.PI * .5, key === "code" ? JUICE.lemon.mid : JUICE[v.juices[0]].mid, dt, .68); if (v.alpha > .5) { const o = D.gives.get(key), y = v.surface() - 2 * u, big = o?.show || o?.drag ? 1.14 : 1; v.big = mix(v.big ?? 1, big, .2); const w = Math.min(v.m.inner(Math.min(v.H, v.level())) * 1.5, 44 * u) * v.big, tilt = clamp((v.h[20] - v.h[11]) * -.03, -.3, .3); solid(x, y, w, 12 * u * v.big, tilt, 6 * u, 1, CORK); solid(x + tilt * 9 * u, y - 10 * u, 15 * u * v.big, 15 * u * v.big, 0, 7.5 * u * v.big, 2, [1, .36, .27]); } }
  const vs = [], late = [], lights = [];
  const wall = (v, clip) => lights.push({ ...v.onWall(clip), uGain: v.alpha * sunUp });
  for (const v of vessels.values()) if (v.alpha > .01 && v.key !== "funnel") wall(v, v.key.startsWith("give") || v.key === "bulb" ? 1e4 : -20 * u);
  for (const b of files.values()) if (!b.late) wall(b.v, G.table - b.v.y);
  const add = (v, extra) => { if (v.alpha <= 0) return; (extra ? late : vs).push(v.draw(renderer.waveData)); };
  for (const v of vessels.values()) {
    if (v.key === "bulb" && v.alpha < .01) continue; add(v);
    if (v.teapot && v.alpha > 0) { const rot = [Math.cos(v.phi), Math.sin(v.phi)], at0 = [v.x, v.y + v.dy], y = -v.level(), sp = v.parts2.spout.path, s = y < sp[0].y ? sp.find((p) => p.y < y)?.s ?? 1e4 : 0, list = v.fill > .02 ? [{ lo: -50, hi: s, flow: 0, alpha: 1 - v.off * .6, capA: 0, capB: 1, gurgle: 0, juice: v.juices[0] }] : []; pipes.push({ mesh: v.parts2.spout.mesh, at: at0, rot, layer: 0, ice: v.frost, fill: toUniforms(list) }, { mesh: v.parts2.handle.mesh, at: at0, rot, layer: 0, ice: v.frost }); }
    const key = v.key; if (key.startsWith("disk")) lights.push(v.light({ uClip: 34 * u, uGain: v.alpha * sunUp })); else if (key.startsWith("pal")) lights.push(v.light({ uClip: 30 * u, uGain: v.alpha * sunUp })); else if (key.startsWith("give")) lights.push(v.light({ uAt: [v.x - 14 * u, G.foot + 14 * u], uSoft: .75, uGain: .8 * v.alpha * sunUp }));
  }
  for (const b of files.values()) { add(b.v, b.late); lights.push(b.v.light({ uAt: [b.late ? b.v.x : b.home.x, b.home.y], uGain: (b.late ? .25 : 1) * b.v.alpha * sunUp, uSoft: b.late ? 1 : 0 })); }
  sunUp = calm ? 1 : clamp((age - .1) / 1.2); const boards = [{ x0: -40, x1: G.C(652), y: G.left, color: null, front: 26 }, ...G.boards.map((b) => ({ ...b, y: G.right, front: 44 }))].slice(0, 6);
  boards.forEach((b, i) => { shelfData.set([b.x0, b.x1, b.y - 20 * u, b.y + (b.color ? 30 : 34) * u], i * 4); frontData[i] = b.front * u; bandData.set(b.color ? JUICE[b.color].mid : [0, 0, 0], i * 3); });
  renderer.render({ time: calm ? 3 : now, room: { uPar: [mouse.px, mouse.py], uSun: ease(sunUp), uTable: G.table, uShelf: shelfData, uShelves: boards.length, uBand: bandData, uFront: frontData }, lights, pipes, solids, streams, drops: [...drops, ...drawn], vessels: vs, late });
}
const T0 = (y) => G.T(y); let giveFlow = 0, sunUp = 0;

/* ---------- start ---------- */

build(); layout();
const first = core.sending(); if (first) { const r = startRun(first, first.copy); r.want = first.part; const b = files.get(first.name); b.job = { kind: "send", t: 0 }; }
levels(); intro(); booted = true; words(); addEventListener("resize", () => { layout(); levels(); });
document.fonts?.ready.then(place);
document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } });
last = performance.now(); raf = requestAnimationFrame(frame);
