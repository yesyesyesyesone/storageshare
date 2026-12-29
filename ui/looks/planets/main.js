// Storage Share as tiny planets. Everything here is drawn from core, and moves when core says something happened.
import * as THREE from "three";
import { FREE, U, bubblePaint, duskPaint, rainbowPaint, ringPaint, bannerPaint } from "./paint.js";
import { spots, BUILDINGS, CRAFTS, INK, CREAM, RASP, APRICOT, TURQ, LEAF, SUN, PLUM, SKY } from "./kit.js";
import { calm, v3, clamp, mix, smooth, UP, canvas, scene, camera, camIn, view, onResize, at, toPage, Toy, Planet, planets, mouse, run, sharp } from "./engine.js";

const GROUPS = { orange: "#FF9F45", green: "#86CF52", blue: "#66BEE9", pink: "#FF9DBB", gold: "#FFCF45" };
const HUES = [RASP, TURQ, SUN, PLUM, APRICOT, SKY, "#E85D3D", "#2E9E6B"];
const { gb, names } = core, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), pick = (list) => list[(Math.random() * list.length) | 0];
const over = document.querySelector("#over"), heard = document.querySelector("#heard");
const m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = v3(), b = v3(), c = v3(), d = v3(), one = v3(), o = { x: 0, y: 0, k: 1 };
let now = 0;
const later = []; // little things to do soon, on the scene's own clock
const soon = (wait, fn) => (calm ? fn() : later.push({ at: now + wait, fn }));

function el(tag, cls, text, more = {}) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; for (const [k, v] of Object.entries(more)) k in e ? (e[k] = v) : e.setAttribute(k, v); if (tag === "button") e.type = "button"; return e; }
const add = (...args) => over.appendChild(el(...args));
function pin(e, x, y, ax = 0.5, ay = 0.5) { e.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(${-ax * 100}%, ${-ay * 100}%)`; }
function words(e, text) { if (e.textContent !== text) e.textContent = text; }

/* ============ smoke, confetti, dotted lines ============ */
const puffs = [], bits = [], beads = [];
function puff(p, v, size, life, color = "#FFF6EA") {
  if (calm) return; let f = puffs.find((x) => x.age > x.life); if (!f) { if (puffs.length > 400) return; puffs.push(f = { toy: new Toy("puff"), p: v3(), v: v3() }); }
  f.p.copy(p); f.v.copy(v); f.size = size; f.life = life; f.age = 0; f.toy.tint(color); f.toy.pop = 1; f.turn = Math.random() * 6;
}
function confetti(p, n, power = 3, colors = HUES) {
  if (calm) return; for (let i = 0; i < n; i++) { let f = bits.find((x) => x.age > x.life); if (!f) { if (bits.length > 230) return; bits.push(f = { toy: new Toy("confetti"), p: v3(), v: v3(), spin: v3() }); }
    f.p.copy(p); f.v.set(rand(-1, 1), rand(0.2, 1.5), rand(-0.2, 1)).multiplyScalar(power * rand(0.5, 1)); f.spin.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); f.age = 0; f.life = rand(1.1, 2); f.size = rand(0.05, 0.09); f.toy.tint(pick(colors)); f.toy.pop = 1; }
}
function fling(p) { // spin a planet hard enough and leaves come off
  const n = bits.length; confetti(p.pos, 1, 1, ["#7CC94B", "#4FA83B", "#FFCF45", "#FF9DBB", CREAM]); const f = bits.length > n ? bits.at(-1) : bits.find((x) => x.age === 0); if (!f) return;
  a.set(rand(-1, 1), rand(-1, 1), rand(-0.3, 1)).normalize().multiplyScalar(p.r * 1.25); f.p.copy(p.pos).add(a); f.v.crossVectors(p.spin, a).multiplyScalar(0.5).addScaledVector(a, 0.9); f.size = rand(0.045, 0.08);
}
function flying(dt) {
  for (const f of puffs) { if (f.age > f.life) continue; f.age += dt; const k = f.age / f.life; if (k >= 1) { f.age = f.life + 1; f.toy.pop = 0; continue; }
    f.v.multiplyScalar(Math.exp(-dt * 2.4)); f.p.addScaledVector(f.v, dt); const s = f.size * (0.35 + 0.65 * Math.min(1, k * 7)) * (1 - smooth(0.42, 1, k)); f.toy.put(m.compose(f.p, q.setFromAxisAngle(UP, f.turn), one.setScalar(Math.max(0.0001, s)))); }
  for (const f of bits) { if (f.age > f.life) continue; f.age += dt; const k = f.age / f.life; if (k >= 1) { f.age = f.life + 1; f.toy.pop = 0; continue; }
    f.v.y -= 4.6 * dt; f.v.multiplyScalar(Math.exp(-dt * 1.5)); f.p.addScaledVector(f.v, dt); q.setFromEuler(new THREE.Euler(f.spin.x * f.age, f.spin.y * f.age, f.spin.z * f.age)); f.toy.put(m.compose(f.p, q, one.setScalar(f.size * (1 - k * k)))); }
}

/* ============ your computer: a planet with too much on it, and a moon ============ */
const mine = [], WARM = [RASP, APRICOT, TURQ, SUN, "#F2705A", "#2B8FA8", PLUM];
function settle(p, dirs, make, wait) { dirs.forEach((dir, i) => { const t = make(dir, i); if (t && !calm) { t.pop = 0; t.grow(1, wait + i * 0.006 + Math.random() * 0.15); } }); }
{
  const [first, second] = core.computer().disks;
  const home = new Planet({ kind: "home", colors: ["#F6B978", "#9CCB5C", "#F9D39A", "#FFE9C9", "#fff"], seed: 3, detail: 24, bumps: 0.05, r: 1.2, idle: 0.055 });
  home.disk = 0; home.bob = 0.05; home.open = [];
  const all = spots(104, 5), full = first.own / first.size, n = Math.round(full * all.length);
  settle(home, all.slice(0, n), (dir, i) => home.add(pick(["block", "tall", "tower", "cottage", "silo", "stack", "tall", "block", "pile", "crate"]), dir, rand(0.36, 0.46), { color: WARM[i % WARM.length] }), 0.45);
  home.open = all.slice(n);
  if (first.full) settle(home, spots(26, 11), (dir, i) => { const t = home.add(i % 3 ? "pile" : "tall", dir, i % 3 ? rand(0.4, 0.55) : 0.52, { color: WARM[(i * 3) % WARM.length], sink: i % 3 ? -0.22 : 0.03 }); return t; }, 0.75);
  settle(home, home.open, (dir) => home.add("bush", dir, 0.3), 0.6);
  mine.push(home);
  if (second) {
    const moon = new Planet({ kind: "moon", colors: ["#A8D65C", "#8CC74D", "#C6E07C", "#FFE7B8", "#4FC0C4"], seed: 8, detail: 17, bumps: 0.05, r: 0.62, idle: 0.0 });
    moon.disk = 1; const list = spots(58, 9), axis = v3(-0.72, -0.42, -0.35).normalize(); list.sort((x, y) => y.dot(axis) - x.dot(axis)); // the town is on one side, the fields on the other
    const town = Math.round((second.own / second.size) * list.length);
    settle(moon, list.slice(0, town), (dir, i) => moon.add(pick(["cottage", "cottage", "silo", "stack", "tower"]), dir, rand(0.2, 0.25), { color: WARM[(i * 2) % WARM.length] }), 0.5);
    moon.field = list.slice(town).sort((x, y) => x.z * 0.6 + x.x - y.x - y.z * 0.6); moon.camp = [];
    settle(moon, spots(46, 21).filter((x) => x.dot(axis) < -0.25), (dir, i) => (i % 5 === 0 ? (moon.sheep ??= []) && moon.sheep[moon.sheep.push(moon.add("sheep", dir, 0.2)) - 1] : moon.add(i % 3 ? "grass" : "flower", dir, 0.2, { color: pick([CREAM, RASP, SUN]) })), 0.7);
    mine.push(moon);
  }
}
function camp() { // the tents on your moon are the pieces of it you've lent out
  const moon = mine.find((p) => core.computer().disks[p.disk].sharing && p.field); if (!moon) return;
  const want = core.friends().flatMap((f) => Array(Math.round(f.gets / 20)).fill(GROUPS[f.color])).concat(core.codes().map(() => CREAM));
  want.forEach((color, i) => { const t = moon.camp[i], dir = moon.field[moon.field.length - 1 - i]; if (!dir) return; if (t) t.tint(color).grow(1); else { moon.camp[i] = moon.add("tent", dir, 0.24, { color, pop: 0 }); moon.camp[i].grow(1, 0.7 * !now + i * 0.04); } });
  moon.camp.forEach((t, i) => { if (i >= want.length) t.grow(0); });
}

/* ============ what files look like: a craft of its own, and a neighborhood in its color ============ */
const looks = new Map();
function look(name) {
  if (!looks.has(name)) { const k = looks.size; looks.set(name, { name, k, color: HUES[k % HUES.length], craft: CRAFTS[k % CRAFTS.length], house: BUILDINGS[k % BUILDINGS.length], hop: 0, hv: 0, sq: 0, sqv: 0, away: false, near: 0 }); }
  return looks.get(name);
}
for (const f of core.files()) look(f.name);

/* ============ friends: a planet each, and a string of flags for each group ============ */
const LANDS = [
  { kind: "desert", colors: ["#FFC078", "#F79A56", "#F6B45E", "#FFE4A8", "#35B7B9"], decor: ["cactus", "barrel", "bone", "cactus"], cover: ["rock", "bone", "grass"], bird: "#FFF3DC" },
  { kind: "jungle", colors: ["#3FA552", "#62BE4A", "#2C8A4E", "#F5D48A", "#27AEB2"], decor: ["palm", "leafy", "tree", "palm"], cover: ["leafy", "flower", "mushroom", "grass"], bird: RASP },
  { kind: "ice", colors: ["#FF9DB4", "#FFC1CB", "#E9A35C", "#FFF3E0", "#2BB3B5"], decor: ["scoop", "wafer", "lolly", "scoop"], cover: ["cherry", "wafer"], bird: "#FFF3DC" },
  { kind: "city", colors: ["#A9D77B", "#8CC765", "#EBD9CC", "#8A7793", "#FFE9B8"], decor: ["topiary", "lamp", "tree", "topiary"], cover: ["bush", "lamp"], bird: SKY },
];
const EACH = 6; // GB in one building
const size = (gives) => 0.19 + 0.35 * Math.cbrt(gives / 200);
class Place {
  constructor(f, k) {
    const land = LANDS[k % LANDS.length]; this.id = f.id; this.land = land; this.dirs = spots(90, k + 31); this.on = this.dirs.map(() => null); this.wild = []; this.files = new Map();
    this.p = new Planet({ kind: land.kind, colors: land.colors, seed: k * 3 + 2, bumps: 0.075, detail: 16, r: size(f.gives), idle: 0.13 }); this.p.nightTo = f.on ? 0 : 1; this.p.lamps = f.on ? 1 : 0;
    spots(30, k + 71).forEach((dir) => { const t = this.p.add(pick(land.cover), dir, rand(0.13, 0.2), { color: pick([RASP, SUN, CREAM]), pop: calm ? 1 : 0 }); t.grow(1, 0.8 + Math.random() * 0.5); });
    this.grounds(f, 0.6);
    for (const name of f.files) this.build(name, core.files().find((x) => x.name === name).size, 0.75);
    if (land.kind === "city") this.cars = [0, 1, 2, 3, 4].map((i) => ({ toy: new Toy("car", this.p.i, [RASP, SUN, TURQ, CREAM, APRICOT][i]), way: i % 3, a: i * 1.7, go: i % 2 ? 0.34 : -0.3 }));
    this.cloud = new Toy("cloudA", FREE, "#fff", 1, 0.3); this.stars = Array.from({ length: 7 }, (_, i) => new Toy("star", FREE, "#fff", 0, i / 7)); this.crescent = new Toy("moon", FREE, "#fff", 0); this.asleep = f.on ? 0 : 1; this.asleepv = 0;
    this.dusk = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), duskPaint()); this.dusk.renderOrder = -5; scene.add(this.dusk);
  }
  room(f) { return Math.round(f.gives / EACH); }
  grounds(f, wait = 0) { for (let i = 0; i < Math.min(this.dirs.length, this.room(f)); i++) if (!this.on[i] && !this.wild[i]) { const t = (this.wild[i] = this.p.add(this.land.decor[i % 4], this.dirs[i], rand(0.23, 0.3), { color: [RASP, "#7ED0C6", "#FFB3C4", SUN][i % 4], pop: 0 })); t.grow(1, wait + Math.random() * 0.4); } }
  free() { const n = this.room(core.friend(this.id)), list = this.dirs.map((_, i) => i).filter((i) => !this.on[i]); return list.filter((i) => i < n).length ? list.filter((i) => i < n) : list; }
  front() { let best = 0, far = -9; const to = v3(-0.22, 0.62, 0.75).normalize(); for (const i of this.free()) { const k = a.copy(this.dirs[i]).applyQuaternion(this.p.q).dot(to); if (k > far) { far = k; best = i; } } return best; }
  build(name, gbs, wait = 0, first) {
    const l = look(name), n = Math.max(1, Math.round(gbs / EACH));
    if (first === undefined) { const taken = this.dirs.filter((_, i) => this.on[i]); first = this.free().map((i) => [i, taken.length ? Math.min(...taken.map((t) => t.distanceTo(this.dirs[i]))) : 0]).sort((x, y) => y[1] - x[1])[0][0]; }
    const list = this.free().sort((x, y) => this.dirs[x].distanceTo(this.dirs[first]) - this.dirs[y].distanceTo(this.dirs[first])).slice(0, n);
    const toys = list.map((i, k) => { this.wild[i]?.grow(0); this.wild[i] = null; const t = this.p.add(k === 0 || k % 3 === 0 ? l.house : k % 3 === 1 ? "cottage" : "stack", this.dirs[i], k ? rand(0.23, 0.28) : 0.4, { color: l.color, pop: 0, turn: rand(-0.6, 0.6) }); t.grow(1, wait + k * (wait ? 0.03 : 0.09)); this.on[i] = t; return t; });
    this.files.set(name, { toys, dir: this.dirs[list[0]] });
  }
}
const places = new Map(); core.friends().forEach((f, k) => places.set(f.id, new Place(f, k)));

class Ring { // one group
  constructor(g) { this.id = g.id; this.p = new Planet({ r: 1 }); planets.delete(this.p); this.hoop = new Toy("hoop", FREE); this.flags = []; this.r = 0; this.rv = 0; this.a = 0.5; this.at = v3(); this.color = null; this.flag = add("button", "group", g.name); this.flag.addEventListener("click", () => { const list = core.COLORS; core.recolor(g.id, list[(list.indexOf(core.groups().find((x) => x.id === g.id).color) + 1) % list.length]); }); }
  hang(n) { while (this.flags.length < n) this.flags.push(new Toy("pennant", this.p.i)); this.flags.forEach((t, i) => { if (i >= n) return t.grow(0); const w = (i / n) * TAU; t.put(m.compose(a.set(Math.cos(w), 0, Math.sin(w)), q.setFromAxisAngle(UP, Math.PI / 2 - w), one.setScalar(0.2))); t.grow(1); }); this.n = n; }
  paint(color) { if (color === this.color) return; const was = this.color; this.color = color; const hex = GROUPS[color]; this.flag.style.setProperty("--c", hex); this.flag.setAttribute("aria-label", `${this.flag.textContent}. Change its color`); this.hoop.tint(hex); this.flags.forEach((t, i) => { const set = () => { t.tint(i % 2 ? hex : CREAM); if (was) t.kick(5); }; was ? soon(i * 0.03, set) : set(); }); }
}
const rings = new Map();
const SPOTS = [[990, 226], [1342, 356], [1180, 70], [780, 420]]; // where groups float, measured from the right
function arrange(dt) {
  core.groups().forEach((g, k) => {
    let ring = rings.get(g.id); if (!ring) rings.set(g.id, (ring = new Ring(g)));
    const n = g.friends.length, alone = n < 2, one0 = places.get(g.friends[0]?.id), want = alone ? (one0 ? one0.p.want + 0.42 : 0.5) : 2.05, count = Math.round((want * TAU) / 0.3); if (ring.n !== count) { ring.color = null; ring.hang(count); } ring.paint(g.color);
    const spot = SPOTS[k % SPOTS.length]; ring.at.copy(at(view.W - 1440 + spot[0], spot[1], 0)); if (!calm) { ring.at.y += Math.sin(now * 0.6 + k) * 0.03; if (alone) ring.a -= dt * 0.16; else { const w = now / 19, step = Math.floor(w); ring.a = Math.PI / 2 + (Math.PI / n) * (n + 1) + (step + smooth(0.76, 1, w - step)) * (TAU / n); } }
    if (calm && !alone) ring.a = Math.PI / 2 + (Math.PI / n) * (n + 1);
    if (now > ring.start || calm) { ring.rv += ((want - ring.r) * 60 - ring.rv * 9) * dt; ring.r = calm ? want : Math.max(0.001, ring.r + ring.rv * dt); } else ring.start ??= 0.35 + k * 0.15;
    q.setFromEuler(new THREE.Euler(alone ? 0.42 : 0.49, 0, alone ? 0.2 : -0.07)); q2.setFromAxisAngle(UP, ring.a); q.multiply(q2);
    if (alone && one0) ring.at.copy(one0.p.pos);
    const M = ring.p.matrix(); M.compose(ring.at, q, one.setScalar(ring.r)); U.uBend.value[ring.p.i].set(0, 0, 0, 1 / ring.r); ring.hoop.put(M);
    g.friends.forEach((f, i) => { const w = (i / n) * TAU, h = places.get(f.id).p.home; if (alone) h.copy(at(view.W - 1440 + spot[0], spot[1], 0)); else h.set(Math.cos(w), 0, Math.sin(w)).applyMatrix4(M); });
    const mid = alone ? a.copy(ring.at).add(b.set(0, one0 ? 1.03 : 0, 0)) : a.copy(ring.at).add(b.set(0, -0.98, 1.6)); toPage(mid, o); pin(ring.flag, o.x, o.y); ring.flag.style.opacity = smooth(0.4, 0.8, ring.r / want);
  });
}
function sleeping(place, dt) { // night, a cloud for a blanket, and stars for just that planet
  const { p } = place, want = p.nightTo; if (calm) place.asleep = want; else { place.asleepv += ((want - place.asleep) * 26 - place.asleepv * 7.5) * dt; place.asleep += place.asleepv * dt; }
  const k = place.asleep, r = p.want; a.copy(p.pos); const side = (1 - k) * 3.4;
  place.cloud.pop = smooth(0.02, 0.3, k); place.cloud.put(m.compose(b.set(a.x + side * 0.55, a.y - r * 0.80 - (1 - k) * 0.25, a.z + r + 0.44), q.identity(), one.set(r * 1.12, r * 0.86, r * 0.8)));
  const n = p.night; place.dusk.visible = n > 0.01; place.dusk.material.uniforms.uOn.value = n; place.dusk.position.set(a.x, a.y + r * 0.35, a.z - r - 0.5); place.dusk.scale.setScalar(r * 2.6);
  place.stars.forEach((t, i) => { const w = 0.35 + (i / 7) * 2.6, far = r * (1.65 + ((i * 7) % 3) * 0.24), on = smooth(0.55 + i * 0.05, 0.75 + i * 0.05, n); t.pop = on * (calm ? 1 : 0.8 + 0.25 * Math.sin(now * 2.2 + i * 2)); t.put(m.compose(b.set(a.x + Math.cos(w) * far, a.y + Math.sin(w) * far * 0.9, a.z - 0.4), q.setFromAxisAngle(c.set(0, 0, 1), i + now * 0.1), one.setScalar(0.045 + (i % 3) * 0.018))); t.glow = 0.5; });
  place.crescent.pop = smooth(0.4, 0.9, n); place.crescent.glow = 0.4; place.crescent.put(m.compose(b.set(a.x + r * 1.05, a.y + r * 1.38, a.z - 0.3), q.setFromAxisAngle(c.set(0, 0, 1), 0.5 + Math.sin(now * 0.7) * 0.08), one.setScalar(0.15)));
  if (place.cars) for (const car of place.cars) { car.a += car.go * dt * (1 - n); const w = car.a, x = Math.cos(w), y = Math.sin(w), off = car.go > 0 ? 0.05 : -0.05; if (car.way === 0) a.set(off, x, y), b.set(0, -y, x); else if (car.way === 1) a.set(x, 0.6 * y, -0.8 * y).addScaledVector(d.set(0, 0.8, 0.6), off), b.set(-y, 0.6 * x, -0.8 * x); else a.set(x, 0.8 * y, 0.6 * y).addScaledVector(d.set(0, -0.6, 0.8), off), b.set(-y, 0.8 * x, 0.6 * x); a.normalize(); b.multiplyScalar(Math.sign(car.go)); c.crossVectors(a, b).normalize(); m.makeBasis(c, a, b.crossVectors(c, a)); m.scale(one.setScalar(0.23)).setPosition(d.copy(a).multiplyScalar(p.rise(a) - 0.01)); car.toy.put(m); }
}

/* ============ little things that fly around planets ============ */
const birds = [];
function flock(p, n, color, scale = 0.2) { for (let i = 0; i < n; i++) birds.push({ p, toy: new Toy("bird", FREE, color, 1), a: Math.random() * TAU, tilt: rand(-0.75, 0.75), turn: Math.random() * TAU, far: rand(0.3, 0.55), go: rand(0.5, 0.85) * (i % 2 ? 1 : -1), scale: scale * rand(0.8, 1.15), v: 0 }); }
flock(mine[0], 6, "#FFF6E6", 0.3); if (mine[1]) flock(mine[1], 2, "#FFF6E6", 0.18); for (const pl of places.values()) flock(pl.p, 3, pl.land.bird, 0.2);
const wisps = [0, 1, 2].map((i) => ({ toy: new Toy("cloudC", FREE, "#fff", 1, i * 0.3), a: i * 2.1 + 0.6, y: [-0.3, 0.62, 0.15][i], s: [0.24, 0.2, 0.28][i] }));
function flock2(dt) {
  for (const f of birds) { const { p } = f; f.v += (p.spin.y * 0.8 - f.v) * dt * 1.2; f.a += (f.go + f.v) * dt * (1 - p.night); const r = p.r + f.far * (p.r > 1 ? 1.9 : 1) + Math.sin(now * 1.7 + f.turn) * 0.05;
    q.setFromAxisAngle(a.set(Math.cos(f.turn), 0, Math.sin(f.turn)), f.tilt); const dir = Math.sign(f.go + f.v) || 1; b.set(Math.cos(f.a), 0, Math.sin(f.a)).applyQuaternion(q); c.set(-Math.sin(f.a) * dir, 0, Math.cos(f.a) * dir).applyQuaternion(q); const up = d.copy(UP).lerp(b, 0.35).normalize();
    m.lookAt(c, one.set(0, 0, 0), up); m.scale(one.setScalar(f.scale)).setPosition(b.multiplyScalar(r).add(p.pos)); f.toy.put(m); f.toy.pop = smooth(0.7, 0.1, p.night) * smooth(1.2, 1.7, now + (calm ? 9 : 0)); }
  const h = mine[0]; for (const w of wisps) { w.a += dt * (0.16 + h.lag.y * 0.35); const r = h.r * 1.55; w.toy.put(m.compose(a.set(h.pos.x + Math.cos(w.a) * r, h.pos.y + w.y * h.r + Math.sin(now * 0.7 + w.a) * 0.05, h.pos.z + Math.sin(w.a) * r), q.identity(), one.setScalar(w.s * Math.min(1, h.r)))); }
}

/* ============ the launch hill: your files, ready to fly ============ */
const GAP = 0.252, WIDE = 0.76, LANE = Math.asin(0.255), HILL = 4.1;
const hill = new Planet({ kind: "hill", colors: ["#93D154", "#7FC447", "#B5DE6A", "#FFD9A0", "#FFF4E2"], seed: 12, detail: 42, bumps: 0, r: HILL, idle: 0 }); hill.bob = 0; hill.held = true; hill.soft = 44;
const roll = { a: 0, v: 0, to: null, held: false };
const slot = (angle, up = LANE, out = v3()) => out.set(Math.sin(angle) * Math.cos(up), Math.cos(angle) * Math.cos(up), Math.sin(up)); // where on the hill
{
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) { const w = r() * TAU, z = r() < 0.6 ? 0.36 + r() * 0.5 : 0.12 - r() * 0.32; if (Math.abs(z - LANE) < 0.08) continue; hill.add(r() < 0.72 ? "grass" : "flower", slot(w, z), 0.24 + r() * 0.12, { color: pick([RASP, CREAM, SUN, "#FF9DBB"]), sink: 0.004 }); }
  for (let i = 0; i < 44; i++) { const w = (i / 44) * TAU + r() * 0.08, z = -0.03 - r() * 0.12; hill.add(["tree", "orchard", "pine", "bush", "tree"][(r() * 5) | 0], slot(w, z), 0.42 + r() * 0.28, { sink: 0.006 }); }
}
function span() { const n = looks.size; const w = (n - 1) * GAP; return w / 2 <= WIDE ? [w / 2, w / 2] : [WIDE, w - WIDE]; }
const SMALL = { rocket: 0.78, balloon: 0.68, dart: 0.82, twin: 0.74, bunch: 0.7, gyro: 0.86 };
function ready(l) { // give a file its pad, its craft, its button and its words
  if (l.toy) return; const angle = l.k * GAP;
  l.pad = hill.add("pad", slot(angle), 0.72, { color: l.color, sink: 0.004, pop: calm ? 1 : 0, turn: 0 }).grow(1, now ? 0 : 0.85 + l.k * 0.05); l.toy = new Toy(l.craft, FREE, l.color, 0, l.k * 0.17); l.toy.grow(1, now ? 0.12 : 0.95 + l.k * 0.06);
  l.button = add("button", "craft", undefined); l.label = add("div", "name"); l.text = l.label.appendChild(el("span", "", l.name)); l.extra = null;
  l.button.addEventListener("pointerenter", () => point(l)); l.button.addEventListener("pointerleave", () => point(null)); l.button.addEventListener("focus", () => { point(l); roll.to = clamp(angle, ...span()); }); l.button.addEventListener("blur", () => point(null));
  l.button.addEventListener("click", () => { l.hv += 3.2; l.sqv -= 6; point(l); });
}
function toyAt(l, pos, quat, sy = 1, big = 1) { const s = SMALL[l.craft] * big, sx = 1 / Math.sqrt(sy); l.toy.put(m.compose(pos, quat, one.set(s * sx, s * sy, s * sx))); }
const pq = new THREE.Quaternion(), pp = v3(), NOSE = v3(0.80, 0.46, 0.30).normalize(), DART = new THREE.Quaternion().setFromRotationMatrix(((z) => new THREE.Matrix4().makeBasis(v3().crossVectors(NOSE, z), NOSE, z))(v3(-0.25, 0.75, 0.75).addScaledVector(NOSE, -v3(-0.25, 0.75, 0.75).dot(NOSE)).normalize()));
function pads(dt) {
  const [lo, hi] = span(); if (roll.held) { roll.v *= Math.exp(-dt * 14); } else { roll.a += roll.v * dt; roll.v *= Math.exp(-dt * 1.5); if (roll.to !== null) { roll.v += ((roll.to - roll.a) * 40 - roll.v * 11) * dt; if (Math.abs(roll.to - roll.a) < 0.004 && Math.abs(roll.v) < 0.01) roll.to = null; } else { const back = roll.a < lo ? lo - roll.a : roll.a > hi ? hi - roll.a : 0; roll.v += (back * 26 - (back ? roll.v * 5 : 0)) * dt; } }
  if (calm && !roll.held) { roll.a = clamp(roll.to ?? roll.a, lo, hi); roll.v = 0; }
  hill.q.setFromAxisAngle(a.set(0, 0, 1), roll.a); hill.spin.set(0, 0, roll.v * 1.2); hill.home.copy(at(350, view.H + 118, -2.4));
  for (const l of looks.values()) {
    if (!l.toy) continue; const angle = l.k * GAP, dir = slot(angle, LANE, a), seen = angle - roll.a; hill.point(dir, 0.075, pp); d.copy(dir).applyQuaternion(hill.q);
    const floats = l.craft !== "rocket" && l.craft !== "twin"; l.hv += (-l.hop * 160 - l.hv * 6) * dt; l.hop += l.hv * dt; if (l.hop < 0 && !floats) { l.hop = 0; if (l.hv < -0.8) { l.sqv += l.hv * 2.4; l.hv *= -0.35; } else l.hv = 0; }
    l.sqv += (-l.sq * 260 - l.sqv * 10) * dt; l.sq = clamp(l.sq + l.sqv * dt, -0.45, 0.45);
    pq.setFromUnitVectors(UP, d); toPage(pp, o); const look2 = calm ? 0 : clamp((mouse.sx * 0.5 + 0.5) * view.w - o.x, -300, 300) / 300; q2.setFromAxisAngle(b.set(0, 0, 1), -look2 * 0.09 - hill.lag.z * 0.35 + (calm ? 0 : Math.sin(now * 1.1 + l.k) * (floats ? 0.05 : 0.015))); pq.premultiply(q2); q2.setFromAxisAngle(UP, 0.35 + look2 * 0.5 + (l.craft === "balloon" ? now * 0.2 : 0)); pq.multiply(q2); if (l.craft === "dart") { pq.multiply(q2.setFromAxisAngle(UP, -0.35)).multiply(DART); pp.addScaledVector(d, 0.2).addScaledVector(a.set(0, 1, 0).applyQuaternion(pq), -0.42); }
    l.near += ((l === pointed ? 1 : 0) - l.near) * Math.min(1, dt * 14); const lift = (floats ? 0.09 + (calm ? 0 : Math.sin(now * 1.6 + l.k * 2) * 0.035) : 0) + l.hop + l.near * 0.09; pp.addScaledVector(d, lift);
    if (!l.away) toyAt(l, pp, pq, 1 + l.sq + (calm ? 0 : Math.sin(now * 2.1 + l.k * 1.7) * 0.012)); l.toy.glow = l.near * 0.35; l.pad.glow = l.near * 0.3;
    l.at = (l.at ?? v3()).copy(pp); l.upw = (l.upw ?? v3()).copy(d);
    const show = smooth(1.06, 0.9, Math.abs(seen)) * smooth(0.6, 1.2, now + (calm ? 9 : 0)); b.copy(pp).addScaledVector(d, 0.42); toPage(b, o); l.button.style.width = `${o.k * 0.86}px`; l.button.style.height = `${o.k * 1.05}px`; pin(l.button, o.x, o.y); l.button.style.visibility = show > 0.1 ? "" : "hidden"; l.px = o.x; l.py = o.y - o.k * 0.55;
    hill.point(slot(angle, LANE + 0.075, a), 0, b); toPage(b, o); pin(l.label, o.x, o.y + 4 * view.s, 0.5, 0); if (l.extra) l.extra.style.left = `${-Math.max(0, seen) * 26 * view.s}px`; l.label.style.opacity = show; l.label.style.visibility = show > 0.05 ? "" : "hidden";
  }
}

/* ============ pointing at a file: dotted flight lines to the two friends who have it ============ */
let pointed = null, lines = 0, saw = null; const noteBox = add("div"), note = noteBox.appendChild(el("div", "say"));
function point(l) {
  pointed = l; if (l) { saw = l; lines = calm ? 1 : 0; l.label.classList.add("open"); } else if (saw) { const was = saw; setTimeout(() => { if (pointed !== was && !was.extra?.matches(":hover, :focus")) was.label.classList.remove("open"); }, 600); }
  for (const pl of places.values()) for (const [name, f] of pl.files) for (const [i, t] of f.toys.entries()) { t.glow = l && l.name === name ? 0.55 : 0; if (l && l.name === name) { t.v += 3; t.grow(1, i * 0.025); } }
  for (const [name, t] of originals) t.glow = l && l.name === name ? 0.55 : 0;
  for (const pl of places.values()) if (!pl.flight) pl.p.face = null;
  if (l) { const f = core.files().find((x) => x.name === l.name), s = core.sending(); for (const id of f?.with ?? []) { const pl = places.get(id), x = pl.files.get(l.name); if (x && !pl.flight) pl.p.face = { dir: x.dir, to: v3(-0.1, 0.5, 0.85).normalize() }; }
    const who = (f?.with ?? s?.both ?? []).map((id) => core.friend(id).name); words(note, f ? `${gb(f.size)}, with ${names(who)}${f.stuck ? ". Both PCs are off" : ""}` : `${gb(s?.size ?? 0)}, going to ${names(who)}`); note.classList.add("on"); } else note.classList.remove("on");
}
function dots(dt) {
  lines = clamp(lines + (pointed ? dt * 3.4 : -dt * 6), 0, 1); const l = saw, f = l && core.files().find((x) => x.name === l.name); let n = 0;
  if (l && lines > 0 && l.at) { const ends = (f?.with ?? []).map((id) => places.get(id)).map((pl) => pl.p.point(pl.files.get(l.name)?.dir ?? UP, 0.42)); if (originals.has(l.name)) ends.push(mine[0].point(originals.get(l.name).dir, 0.4));
    a.copy(l.at).addScaledVector(l.upw, 0.9);
    for (const end of ends) { const N = Math.round(a.distanceTo(end) / 0.2); for (let i = 0; i < N; i++) { const t = (i + ((now * 2.2) % 1)) / N; if (n >= 108) break; const bead = (beads[n] ??= new Toy("bead")); n++; const y = 1.1; const at2 = (t, out) => { out.lerpVectors(a, end, t); out.y += y * 4 * t * (1 - t) * 0.55; out.z += 1.3 * Math.sin(t * Math.PI); return out; }; at2(t, b); at2(t + 0.01, c); q.setFromUnitVectors(UP, c.sub(b).normalize()); bead.tint(l.color); bead.pop = 1; const s = 0.05 * smooth(t - 0.06, t, lines * 1.06) * smooth(0, 0.05, t) * smooth(1, 0.96, t); bead.put(m.compose(b, q, one.set(s, s * 1.15, s))); } } }
  for (let i = n; i < beads.length; i++) if (beads[i].pop) beads[i].pop = 0;
  if (l?.px) { pin(noteBox, clamp(l.px, 130, view.w - 130), Math.max(60, l.py - 12), 0.5, 1); }
}

/* ============ originals still on this computer are crates on your planet ============ */
const originals = new Map();
function crates() {
  const want = core.files().filter((f) => f.original || f.here), home = mine[0];
  for (const f of want) if (!originals.has(f.name)) { const list = [...home.open, ...spots(20, 77)].filter((x) => ![...originals.values()].some((t) => t.dir === x)); list.sort((x, y) => { const to = b.set(0.25, 0.35, 0.9); return a.copy(y).applyQuaternion(home.q).dot(to) - a.copy(x).applyQuaternion(home.q).dot(to); }); const dir = list[0], t = home.add("crate", dir, 0.46, { color: look(f.name).color, pop: 0, sink: -0.02 }); t.dir = dir; t.grow(1, now ? 0.2 : 1.3); originals.set(f.name, t); }
  for (const [name, t] of originals) if (!want.some((f) => f.name === name)) { originals.delete(name); home.point(t.dir, 0.3, a); confetti(a, 40, 3.4, [look(name).color, CREAM, "#E9AE74"]); for (let i = 0; i < 9; i++) puff(a, b.set(rand(-1, 1), rand(-0.4, 1), rand(0, 1)).multiplyScalar(1.6), rand(0.2, 0.34), 1.1); t.drop(); home.poke(1.2); home.relief = 1; }
}

/* ============ sending: count down, launch, loop, land, and a neighborhood pops up ============ */
let trip = null; const digitBox = add("div"), digits = digitBox.appendChild(el("div", "count"));
function board(s) {
  const l = look(s.name); ready(l); const place = places.get(s.to); trip = { l, copy: s.copy, part: s.part, place, first: place.front(), digit: 0, launched: s.part > 0.2, last: null, dist: 0, slow: 0 }; for (const pl of places.values()) pl.flight = pl === place;
  place.p.face = { dir: place.dirs[trip.first], to: v3(-0.22, 0.62, 0.75).normalize() };
}
const curve = new THREE.CatmullRomCurve3([], false, "centripetal"); curve.arcLengthDivisions = 70;
function route(t) { // worked out again every frame, because the planet it's going to keeps moving
  const { l, place } = t, P = place.p, C = P.pos, R = P.r, dir = place.dirs[t.first], N = d.copy(dir).applyQuaternion(P.q).normalize().clone(), side = v3(-N.y, N.x, 0).normalize(); if (side.x > 0) side.negate();
  const mid = at(mix(740, view.W - 720, 0.5) - 20, 452, 1.4), r = 0.78, off = (x, y, z) => mid.clone().add(b.set(x, y, z)), by = (s, n, f) => C.clone().addScaledVector(v3().addScaledVector(side, s).addScaledVector(N, n).normalize(), f).add(b.set(0, 0, 0.35)).clone();
  curve.points = [l.at.clone(), l.at.clone().addScaledVector(l.upw, 0.9), off(-r * 1.7, -r * 1.05, -0.3), off(0, -r, 0), off(r, 0, 0.1), off(0, r, 0.2), off(-r, 0, 0.3), off(0.05, -r * 0.9, 0.45), by(1, -0.55, R + 0.85), by(1, 0.6, R + 0.95), by(-0.25, 1, R + 1.0), P.point(dir, 0.34), P.point(dir, 0.02)]; curve.needsUpdate = true; return N;
}
function sending(dt) {
  const s = core.sending(); if (!s) return; if (!trip || trip.l.name !== s.name || trip.copy !== s.copy) board(s);
  const t = trip, { l } = t; if (calm) { l.away = false; return; }
  if (!s.paused) t.part += dt / 3.2; t.part = clamp(t.part + (s.part - t.part) * Math.min(1, dt * 5), 0, 0.995); if (now < 1.1) return;
  if (t.part < 0.2) { // three squashes, each one deeper
    const n = Math.min(2, Math.floor(t.part / 0.0667)), k = (t.part - n * 0.0667) / 0.0667; if (t.digit !== n + 1) { t.digit = n + 1; words(digits, String(3 - n)); digits.animate([{ opacity: 1, scale: 0.3 }, { opacity: 1, scale: 1.25, offset: 0.35 }, { opacity: 1, scale: 1, offset: 0.7 }, { opacity: 0, scale: 0.9 }], { duration: 235 + (n === 2 ? 120 : 0), easing: "ease-out" }); for (let i = 0; i < 3 + n * 2; i++) puff(l.at, b.set(rand(-1, 1), rand(0, 0.3), rand(0, 0.8)).multiplyScalar(0.9 + n * 0.5), rand(0.07, 0.12) + n * 0.03, 0.6); }
    l.away = false; l.sq = -(0.1 + n * 0.1) * Math.sin(Math.min(1, k * 1.15) * Math.PI) - n * 0.05; l.sqv = 0; l.hop = 0; pin(digitBox, l.px, l.py - 26 * view.s, 0.5, 1); return;
  }
  const N = route(t), u = clamp((t.part - 0.2) / 0.77, 0, 1), e = mix(u * u * (3 - 2 * u), u, 0.32) * smooth(-0.02, 0.1, u); curve.getPointAt(e, a); curve.getTangentAt(Math.min(0.999, e + 0.004), c);
  if (!t.launched) { t.launched = true; for (let i = 0; i < 20; i++) { const w = (i / 20) * TAU; puff(b.copy(l.at).add(d.set(Math.cos(w) * 0.12, 0, Math.sin(w) * 0.12)), d.set(Math.cos(w) * 2.3, rand(0, 0.5), Math.sin(w) * 1.8), rand(0.17, 0.3), rand(0.9, 1.5)); } hill.hit(slot(l.k * GAP), 0.25); hill.vel.y = -0.5; for (const x of looks.values()) if (x !== l && x.toy) { const far = Math.abs(x.k - l.k); soon(0.05 * far, () => { x.hv += 2.4 / far; }); } confetti(l.at, 14, 3, [l.color, CREAM]); }
  l.away = true; const upright = { balloon: 0.86, bunch: 0.86, gyro: 0.8, rocket: 0, twin: 0, dart: 0 }[l.craft], land = smooth(0.86, 0.97, u); c.lerp(UP, upright).normalize(); q.setFromUnitVectors(UP, c); q2.setFromAxisAngle(UP, now * (l.craft === "dart" ? 0 : 3)); q.multiply(q2); q2.setFromUnitVectors(UP, N); if (l.craft !== "dart") q.slerp(q2, land); else { d.set(0, 0.75, 0.8).addScaledVector(c, -c.dot(d)).normalize(); one.crossVectors(c, d); q.setFromRotationMatrix(m.makeBasis(one, c, d)); }
  if (s.paused) a.y += Math.sin(now * 3) * 0.05; const speed = t.last ? a.distanceTo(t.last) / Math.max(dt, 0.004) : 0; toyAt(l, a, q, 1 + clamp(speed * 0.022, 0, 0.24) * (1 - land) - land * 0.05, 1 + 0.3 * smooth(0.04, 0.2, u) * (1 - land * 0.8)); l.toy.glow = 0;
  if (!t.last) t.last = a.clone(); const gone = a.distanceTo(t.last); t.dist += gone; const step = 0.085, land0 = smooth(0.62, 0.92, u); while (t.dist > step) { t.dist -= step; b.copy(a).lerp(t.last, clamp(t.dist / Math.max(gone, 0.001), 0, 1)).addScaledVector(c, -0.06); const fat = l.craft === "dart" ? 0.75 : 1; puff(b.add(d.set(rand(-1, 1), rand(-1, 1), rand(-1, 0.4)).multiplyScalar(0.035)), d.set(rand(-1, 1), rand(-0.6, 0.9), rand(-1, 0)).multiplyScalar(0.18), rand(0.16, 0.27) * fat * (1 - 0.62 * land0), rand(1.1, 2.1) * (1 - 0.65 * land0), Math.random() < 0.42 ? mixed(l.color) : "#FFF7EC"); }
  t.last.copy(a);
}
const mixer = new THREE.Color(), mixed = (color) => mixer.set(color).lerp(new THREE.Color("#FFF7EC"), 0.55);
core.on("copied", ({ name, to, copy }) => {
  const l = look(name), place = places.get(to), first = trip?.place === place ? trip.first : place.front(), f = core.files().find((x) => x.name === name) ?? core.sending(); place.build(name, f.size, 0, first); const dir = place.dirs[first];
  place.p.hit(dir, 1); place.p.point(dir, 0.08, a); const N = b.copy(dir).applyQuaternion(place.p.q).clone(); for (let i = 0; i < 18; i++) { const w = (i / 18) * TAU, out = v3(Math.cos(w), 0, Math.sin(w)).applyQuaternion(q.setFromUnitVectors(UP, N)); puff(a, out.multiplyScalar(rand(1.1, 1.9)).addScaledVector(N, 0.35), rand(0.1, 0.19), rand(0.6, 1)); } confetti(a, 16, 2.2, [l.color, CREAM]);
  l.away = false; l.toy.pop = calm ? 1 : 0; l.toy.v = 0; l.toy.grow(1, copy === 1 ? 0 : 0.25); l.hop = 0; l.hv = 0; trip = null; place.flight = false; const { p } = place; soon(1.5, () => { if (!place.flight && !pointed) p.face = null; });
});
core.on("send", () => { roll.to = span()[1]; const s = core.sending(); board(s); roll.to = clamp(look(s.name).k * GAP, ...span()); });
core.on("sent", ({ name }) => { const l = look(name); say("file", () => [l.px, l.py - 8], `Saved with ${names(core.files().find((f) => f.name === name).with.map((id) => core.friend(id).name))}`); });

/* ============ the space you give: pull on a little world to make it bigger ============ */
const grow = (g) => 0.17 + 0.74 * Math.sqrt(Math.max(0, g) / 200), shrink = (r) => 200 * Math.max(0, (r - 0.17) / 0.74) ** 2;
const LENT = [[826, 606], [998, 668], [1172, 606], [1342, 668]], CODES = [[796, 796], [946, 806], [1096, 798], [1226, 790]];
const FIELDS = ["#8FD35A", "#6DBF48", "#B6E07A", "#FFE1A6", "#3DBBBE"], ARROWS = '<svg viewBox="0 0 16 16" fill="none" stroke="#47183c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 12 4M12 9V4H7M4 7v5h5"/></svg>', CROSS = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="m2 2 8 8M10 2l-8 8"/></svg>';
const lands = []; let landSeed = 0;
class Land {
  constructor({ id, code, size: gbs, spot }) {
    const k = landSeed++; Object.assign(this, { id, code, gb: gbs, spot, pull: 0, x: 0, y: 0, vx: 0, vy: 0 }); this.p = new Planet({ kind: "meadow", colors: FIELDS, seed: k * 5 + 40, detail: 15, bumps: 0.07, r: 0.02, idle: k % 2 ? 0.12 : -0.12 }); this.p.want = grow(gbs); this.p.bob = 0.035;
    const big = code ? 0.72 : 1, dirs = spots(64, k + 101), using = id ? core.friend(id).using : 0, tents = Math.ceil(using / 8), color = id ? GROUPS[core.friend(id).color] : CREAM; let left = 0;
    this.items = dirs.map((dir, i) => { if (i < tents) return { at: 0, toy: this.p.add(i % 2 ? "cottage" : "tent", dir, 0.34, { color, pop: 0 }), theirs: true }; left++; const kind = ["tree", "flower", "grass", "orchard", "flower", "pine", "grass", "mushroom", "bush", "flower"][left % 10]; return { at: (tents + left) * 2.3, toy: this.p.add(kind, dir, (/tree|pine|orchard/.test(kind) ? rand(0.32, 0.44) : kind === "bush" ? 0.32 : rand(0.26, 0.36)) * big, { color: pick([RASP, CREAM, SUN, "#FF9DBB"]), pop: 0 }) }; });
    this.sprout(now ? 0 : 1.1);
    if (code) { this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), bubblePaint()); this.bubble.renderOrder = 5; scene.add(this.bubble); }
    this.x = spot[0] + view.W - 1440; this.y = spot[1] + view.H - 900; this.p.pos.copy(at(this.x, this.y + 40, 0.4)); lands.push(this);
  }
  sprout(wait = 0) { for (const x of this.items) { const on = x.at <= this.gb && this.gb > 0; if (on !== x.on) { x.on = on; x.toy.grow(on ? 1 : 0, wait + (on ? Math.random() * 0.08 : 0)); } } }
  set(gbs) { if (gbs === this.gb) return; const up = gbs > this.gb; this.gb = gbs; this.p.want = grow(gbs); if (!this.held) { this.p.rv += up ? 1.4 : -1; this.p.poke(up ? -0.6 : 0.5); } this.sprout(); }
  gone(fly) { const { p } = this; if (this.bubble) { this.bubble.visible = false; toPage(p.pos, o); if (fly) for (let i = 0; i < 12; i++) { const w = (i / 12) * TAU; puff(a.copy(p.pos).add(b.set(Math.cos(w), Math.sin(w), 0).multiplyScalar(p.r * 1.25)), b.multiplyScalar(2), 0.07, 0.5); } } lands.splice(lands.indexOf(this), 1); for (const x of this.items) x.toy.drop(); for (const e of this.dom ?? []) e.remove(); p.gone(); }
}
function lentDom(land) {
  const f = core.friend(land.id), input = add("input", "orb land"); Object.assign(input, { type: "range", step: core.STEP }); input.setAttribute("aria-label", `Space ${f.name} gets, in GB`); const tag = add("div", "tag always"), name = tag.appendChild(el("b", "", f.name)), amount = tag.appendChild(el("span")), back = add("button", "push small calm", "Take it back"), grip = add("div", "grip"); grip.innerHTML = ARROWS; back.hidden = true; void name;
  land.dom = [input, tag, back, grip]; land.input = input; land.tag = tag; land.amount = amount; land.back = back; land.grip = grip; back.addEventListener("click", () => { core.takeBack(land.id); back.hidden = true; say(land.id + "x", () => over2(land.p), `${f.name}'s stuff is moving out`); land.items.forEach((x, i) => x.theirs && soon(i * 0.12, () => x.toy.kick(7))); });
  input.addEventListener("pointerenter", () => { if (!calm && !start) land.p.sv += 0.9; });
  input.addEventListener("input", () => given(land, core.give(land.id, Number(input.value)))); let start = null;
  input.addEventListener("keydown", ({ key }) => { // the slider stops at its ends, so say why and offer to take it back
    const v = Number(input.value); if (v <= Number(input.min) && /^(ArrowLeft|ArrowDown|PageDown|Home)$/.test(key)) given(land, core.give(land.id, 0)); else if (v >= Number(input.max) && /^(ArrowRight|ArrowUp|PageUp|End)$/.test(key)) given(land, core.give(land.id, v + core.STEP));
  });
  input.addEventListener("pointerdown", (e) => { if (start || e.button) return; e.preventDefault(); input.focus({ focusVisible: false, preventScroll: true }); input.setPointerCapture(e.pointerId); toPage(land.p.pos, o); start = { x: o.x, y: o.y, d: Math.hypot(e.clientX - o.x, e.clientY - o.y), r: grow(land.gb), k: o.k }; land.held = true; land.p.sv += 1.2; });
  input.addEventListener("pointermove", (e) => { if (!start) return; const far = Math.hypot(e.clientX - start.x, e.clientY - start.y), r = start.r + (far - start.d) / start.k, got = core.give(land.id, shrink(r)), over = r - grow(got.size); land.pull = Math.abs(over) > 0.05 ? Math.sign(over) * (1 - 1 / (1 + Math.abs(over) * 1.4)) * 0.22 : 0; given(land, got); });
  const stop = () => { if (!start) return; start = null; land.held = false; if (land.pull) land.p.sv += land.pull * 9; land.pull = 0; }; input.addEventListener("pointerup", stop); input.addEventListener("pointercancel", stop); input.addEventListener("click", (e) => e.preventDefault());
}
function given(land, { why }) { if (why) say(land.id + "x", () => over2(land.p), why, 2600); land.back.hidden = !(why && /using/.test(why)) || core.friend(land.id).leaving; if (!land.back.hidden) { clearTimeout(land.timer); land.timer = setTimeout(() => { if (document.activeElement !== land.back) land.back.hidden = true; }, 7000); } }
function codeDom(land) {
  const box = add("div", "code"), copy = box.appendChild(el("button", "push small calm", land.code)), x = box.appendChild(el("button", "push small calm x")); x.innerHTML = CROSS; x.setAttribute("aria-label", `Cancel code ${land.code}`); const tag = add("div", "tag always"), amount = tag.appendChild(el("span")); land.dom = [box, tag]; land.box = box; land.tag = tag; land.amount = amount; copy.setAttribute("aria-label", `Copy code ${land.code}, ${gb(land.gb)}`);
  copy.addEventListener("click", () => { copyText(land.code); say(land.code, () => over2(land.p), "Copied. Send it to a friend"); land.p.poke(1); }); x.addEventListener("click", () => { core.cancelCode(land.code); }); x.addEventListener("pointerenter", () => land.p.poke(0.4));
  const more = (on) => words(amount, on ? `${gb(land.gb)}, ${core.codes().find((c) => c.code === land.code)?.left ?? ""}` : gb(land.gb)); for (const [e, on] of [["pointerenter", true], ["focus", true], ["pointerleave", false], ["blur", false]]) copy.addEventListener(e, () => more(on));
}
const over2 = (p) => { toPage(a.copy(p.pos).add(b.set(0, p.r + 0.34, 0)), o); return [o.x, o.y]; };
core.friends().forEach((f, k) => { const land = new Land({ id: f.id, size: f.gets, spot: LENT[k % LENT.length] }); lentDom(land); });
function codes() {
  const list = core.codes(); for (const land of [...lands]) if (land.code && land !== blowing && !list.some((x) => x.code === land.code)) land.gone(true);
  for (const x of list) if (!lands.some((l) => l.code === x.code)) { const taken = lands.filter((l) => l.code).map((l) => l.spot), spot = CODES.find((s) => !taken.includes(s)) ?? CODES[3]; let land = blowing; if (land) { blowing = null; land.code = x.code; land.gb = x.size; land.p.want = grow(x.size); land.p.poke(1); } else land = new Land({ code: x.code, size: x.size, spot }); codeDom(land); }
}
const make = add("button", "push", "Make a code"); let blowing = null, blow = null;
make.setAttribute("aria-label", "Make a code for 20 GB of your space. Hold to make it bigger");
make.addEventListener("pointerdown", (e) => { if (e.button) return; const spare = core.giving().spare; if (spare < 10) return; make.setPointerCapture(e.pointerId); const taken = lands.filter((l) => l.code).map((l) => l.spot); blow = { t: now, spare }; blowing = new Land({ code: "new", size: 10, spot: CODES.find((s) => !taken.includes(s)) ?? CODES[3] }); });
const blown = () => { if (!blow) return; const held = now - blow.t, land = blowing; blow = null; const got = core.giveCode(held < 0.3 ? 20 : land.gb); if (got.no) { land.gone(); blowing = null; } };
make.addEventListener("pointerup", blown); make.addEventListener("pointercancel", blown);
make.addEventListener("click", (e) => { if (e.detail) { if (core.giving().spare < 10 && !blowing) say("make", () => { const r = make.getBoundingClientRect(); return [r.x + r.width / 2, r.y - 6]; }, "You don't have any space to spare"); return; } const got = core.giveCode(20); if (got.no) say("make", () => { const r = make.getBoundingClientRect(); return [r.x + r.width / 2, r.y - 6]; }, got.no); });
function lent(dt) {
  if (blow) { const g = clamp(Math.round((10 + (now - blow.t - 0.3) * 24) / 5) * 5, 10, blow.spare); if (g > blowing.gb) blowing.set(g); }
  for (const l of lands) { const left = view.W - 1440, down = view.H - 900; let fx = (l.spot[0] + left - l.x) * 60, fy = (l.spot[1] + down - l.y) * 60; if (!l.x) { l.x = l.spot[0] + left; l.y = l.spot[1] + down; fx = fy = 0; } const R = (x) => x.p.r * 100 * (x.bubble ? 1.25 : 1) + 24;
    for (const x of lands) if (x !== l && x.x) { const dx = l.x - x.x, dy = l.y - x.y, far = Math.hypot(dx, dy) || 1, gap = R(l) + R(x) - far; if (gap > 0) { fx += (dx / far) * gap * 90; fy += (dy / far) * gap * 90; } }
    const wall = view.W - 26 - l.p.r * 100 - l.x; if (wall < 0) fx += wall * 200; l.vx = (l.vx + fx * dt) * Math.exp(-dt * 11); l.vy = (l.vy + fy * dt) * Math.exp(-dt * 11); l.x += l.vx * dt; l.y += l.vy * dt; l.p.home.copy(at(l.x, l.y, 0.4)); l.p.want = grow(l.gb) + l.pull; if (l.pull && !calm) l.p.pos.x += Math.sin(now * 46) * 0.012 * Math.min(1, Math.abs(l.pull) * 9);
    toPage(l.p.pos, o); const r = l.p.r * o.k; if (l.bubble) { l.bubble.position.copy(l.p.pos); l.bubble.scale.setScalar(Math.max(0.001, l.p.r * 1.1 + 0.2)); }
    if (l.input) { const hit = r + 30 * view.s; l.input.style.width = l.input.style.height = `${hit * 2}px`; pin(l.input, o.x, o.y); pin(l.grip, o.x + (r + 10 * view.s) * 0.76, o.y - (r + 10 * view.s) * 0.76); pin(l.tag, o.x, o.y + r + 14 * view.s, 0.5, 0); if (!l.back.hidden) pin(l.back, o.x, o.y + r + 62 * view.s, 0.5, 0); }
    else if (l.box) { const low = Math.min(o.y + r * 1.1 + 0.2 * o.k - 4, view.h - 42); pin(l.box, o.x, low, 0.5, 0); pin(l.tag, o.x, low - Math.max(18, 19 * view.s), 0.5, 0); } }
}

/* ============ asking for space: a signal goes up, and a small plane pulls the code across the sky ============ */
const plane = new Toy("plane", FREE, "#fff", 0), N = 30, LONG = 3.1, TALL = 0.62, rope = Array.from({ length: N + 1 }, () => v3()), signals = [0, 1, 2].map(() => { const x = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.05, 64), ringPaint(RASP)); x.visible = false; x.renderOrder = 6; scene.add(x); return x; });
const paper = document.createElement("canvas"); paper.width = 1280; paper.height = 256; const pen = paper.getContext("2d"), map = new THREE.CanvasTexture(paper); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
const cloth = new THREE.Mesh(new THREE.BufferGeometry(), bannerPaint(map)); { const uv = [], idx = []; for (let i = 0; i <= N; i++) uv.push(1 - i / N, 1, 1 - i / N, 0); for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); cloth.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); cloth.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); cloth.geometry.setIndex(idx); cloth.frustumCulled = false; cloth.visible = false; scene.add(cloth); }
function write(code) { pen.clearRect(0, 0, 1280, 256); pen.fillStyle = CREAM; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(1280, 0); pen.lineTo(1280, 256); pen.lineTo(0, 256); pen.lineTo(80, 128); pen.fill(); pen.fillStyle = RASP; pen.fillRect(0, 0, 1280, 22); pen.fillRect(0, 234, 1280, 22); pen.globalCompositeOperation = "destination-out"; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(80, 128); pen.lineTo(0, 256); pen.fill(); pen.globalCompositeOperation = "source-over"; pen.fillStyle = INK; pen.font = '172px "Lilita One"'; pen.textAlign = "center"; pen.textBaseline = "middle"; if ("letterSpacing" in pen) pen.letterSpacing = "8px"; pen.fillText(code, 690, 134); map.needsUpdate = true; }
const signal = add("div", "signal"), signalText = signal.appendChild(el("p")), signalRow = signal.appendChild(el("div")), copyIt = signalRow.appendChild(el("button", "push small", "Copy code")), never = signalRow.appendChild(el("button", "push small calm", "Cancel"));
copyIt.addEventListener("click", () => { copyText(core.request().code); words(copyIt, "Copied"); setTimeout(() => words(copyIt, "Copy code"), 1600); }); never.addEventListener("click", () => core.cancelRequest());
let tow = null; const HOLD = () => at(mix(812, view.W - 640, 0.2), 414, 1.6);
const course = new THREE.CatmullRomCurve3([], false, "centripetal"); course.arcLengthDivisions = 80;
function hail(req) {
  write(req.code); words(signalText, `Send this code to a friend to get ${gb(req.size)}`); const from = mine[0].pos.clone().add(b.set(0.1, mine[0].r + 0.5, 0.4)); signals.forEach((x) => { x.visible = !calm; }); tow = { t: 0, long: 3.9, mode: "in", from, ring: 0 };
  tow.path = () => [from, from.clone().add(b.set(0.7, 0.5, 0.5)), at(700, 90, 0.4), at(view.W - 520, 210, 1.2), at(view.W - 330, 420, 2.6), at(view.W * 0.55, 560, 4.4), at(430, 500, 3.8), at(395, 425, 2.4), at(560, 408, 1.7), HOLD()];
  for (const p of rope) p.copy(from); if (calm) { tow.t = 9; const h = HOLD(); rope.forEach((p, i) => p.set(h.x - i * (LONG / N), h.y, h.z)); } plane.pop = calm ? 1 : 0; plane.grow(1, 0.35); mine[0].poke(1.4); confetti(from, 10, 2, [RASP, CREAM]);
}
function leave(to) { if (!tow) return; const h = plane.last?.clone() ?? HOLD(); tow = { t: 0, long: to ? 2.3 : 1.5, mode: "out", path: () => (to ? [h, h.clone().add(b.set(0.8, 0.1, 0.2)), to.pos.clone().add(b.set(1.0, -0.3, 1.4)), to.pos.clone().add(b.set(0.5, to.r + 0.7, 0.8)), to.pos.clone().add(b.set(-1.2, to.r + 0.9, 0.3)), at(-420, -120, 0)] : [h, h.clone().add(b.set(1.2, 0.2, 0.2)), at(view.W - 200, 120, 1), at(view.W + 460, -160, 0)]) }; if (calm) { tow = null; plane.pop = 0; cloth.visible = false; } }
function towing(dt) {
  signal.classList.toggle("on", Boolean(tow && tow.mode === "in" && tow.t > tow.long * 0.86)); toPage(d.copy(HOLD()).add(b.set(-1.42, -0.52, 0)), o); pin(signal, clamp(o.x, 200, view.w - 200), o.y, 0.5, 0); if (!tow) return; tow.t += dt;
  if (tow.mode === "in") signals.forEach((x, i) => { const k = (tow.t - i * 0.3) / 1.25; x.visible = !calm && k > 0 && k < 1; if (!x.visible) return; x.position.copy(mine[0].pos).add(b.set(0, mine[0].r + 0.55, 0.9)); x.scale.setScalar(0.2 + (1 - (1 - k) ** 2) * 2.1); x.material.uniforms.uK.value = k; });
  const u = clamp(tow.t / tow.long, 0, 1), e = tow.mode === "in" ? 1 - (1 - u) ** 1.4 : u * (0.35 + 0.65 * u); course.points = tow.path(); course.needsUpdate = true; course.getPointAt(e, a); course.getTangentAt(Math.min(0.999, e + 0.002), c); const still = tow.mode === "in" ? smooth(0.9, 1, u) : 0; if (calm) a.copy(HOLD()); else { a.y += Math.sin(now * 1.9) * 0.05 * still; a.x += Math.sin(now * 0.9) * 0.05 * still; } c.lerp(b.set(1, Math.cos(now * 1.9) * 0.06, 0), still).normalize();
  const up = d.set(0, 1, 0.12).addScaledVector(c, -c.dot(d)).normalize(); one.crossVectors(c, up).normalize(); m.makeBasis(one, c, up); m.multiply(m2.makeRotationY(Math.sin(now * 1.3) * 0.1 - (plane.turn ?? 0))); m.scale(one.setScalar(0.72)).setPosition(a); plane.put(m); plane.last = (plane.last ?? v3()).copy(a);
  // the banner follows wherever the plane has been, and the wind keeps it straight
  rope[0].copy(a).addScaledVector(c, -0.22); const seg = LONG / N; for (let i = 1; i <= N; i++) { const p = rope[i]; if (!calm) { p.x -= dt * 2.6 * still; p.y += ((Math.sin(now * 3.1 - i * 0.33) * 0.05 * (i / N) + rope[0].y) - p.y) * dt * 3 * still; p.z += (rope[0].z - p.z) * dt * 3 * still; } b.copy(p).sub(rope[i - 1]); const len = b.length(); if (len > (i === 1 ? 0.34 : seg)) p.copy(rope[i - 1]).addScaledVector(b, (i === 1 ? 0.34 : seg) / len); }
  cloth.visible = tow.mode === "out" || tow.t > 0.5 || calm; const pos = cloth.geometry.attributes.position; for (let i = 0; i <= N; i++) { const p = rope[Math.max(1, i)], n = rope[Math.min(N, i + 1)], w = rope[Math.max(1, i - 1)]; b.copy(w).sub(n); if (b.lengthSq() < 1e-6) b.set(1, 0, 0); b.normalize(); one.set(0, 1, 0).addScaledVector(b, -b.y).normalize(); c.crossVectors(b, one); const wave = calm ? 0 : Math.sin(now * 6.4 - i * 0.55) * 0.075 * Math.min(1, i / 8); const h = TALL / 2; pos.setXYZ(i * 2, p.x + one.x * h + c.x * wave, p.y + one.y * h + c.y * wave, p.z + one.z * h + c.z * wave); pos.setXYZ(i * 2 + 1, p.x - one.x * h + c.x * wave * 0.6, p.y - one.y * h + c.y * wave * 0.6, p.z - one.z * h + c.z * wave * 0.6); } pos.needsUpdate = true;
  if (tow.mode === "out" && tow.t > tow.long) { tow = null; plane.pop = 0; cloth.visible = false; }
}
core.on("request", hail); core.on("request-cancel", () => leave());

/* ---- a friend says yes: their planet swells, and a rainbow comes over to yours */
const bow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 90, 1).translate(0.5, 0.5, 0), rainbowPaint()); { const u = bow.geometry.attributes.position, t = bow.geometry.attributes.uv; for (let i = 0; i < u.count; i++) t.setXY(i, u.getX(i), u.getY(i)); } bow.frustumCulled = false; bow.visible = false; bow.renderOrder = 4; scene.add(bow); let bowing = null;
core.on("gift", ({ id, name, size: more }) => {
  const place = places.get(id), f = core.friend(id), { p } = place; if (tow) leave(p); soon(tow ? 1.1 : 0.05, () => { p.want = size(f.gives); p.rv += 2.6; p.sv += 2.4; p.spin.y += 5; place.grounds(f, 0.15); a.copy(p.pos).add(b.set(0, p.r, 0.3)); confetti(a, 60, 4.2); say(id, () => over2(p), `${name} gave you ${gb(more)}`, 4600); }); soon(tow ? 1.5 : 0.4, () => { bowing = { t: 0, p }; });
});
function rainbow(dt) {
  if (!bowing) return; const T = (bowing.t += dt), x = bow.material.uniforms, home = mine[0]; bow.visible = true; x.uFrom.value.copy(bowing.p.pos).add(b.set(-0.1, bowing.p.r * 0.6, -0.4)); x.uTo.value.copy(home.pos).add(b.set(home.r * 0.55, home.r * 0.86, -0.7)); x.uRise.value = 0.42; const head = calm ? 1.1 : 1.1 * smooth(0, 1.05, T); x.uHead.value = head; x.uTail.value = 1.1 * smooth(calm ? 5 : 4.4, calm ? 5.1 : 5.6, T) - 0.04;
  if (head > 0.97 && !bowing.hit) { bowing.hit = true; home.poke(-1.5); home.relief = 1; home.spin.y -= 2; a.copy(x.uTo.value); a.z += 1; confetti(a, 40, 3.4); for (let i = 0; i < 12; i++) puff(a, b.set(rand(-1.4, 1.4), rand(-0.2, 1), rand(0, 0.6)), rand(0.14, 0.26), 1.3); } if (T > 6) { bowing = null; bow.visible = false; }
}

/* ============ PCs turning off and on ============ */
core.on("off", ({ id, name }) => { const { p } = places.get(id); p.nightTo = 1; p.poke(0.6); soon(0.5, () => say(id, () => over2(p), `${name}'s PC shut off`, 3400)); });
core.on("on", ({ id, name }) => { const place = places.get(id), { p } = place; p.nightTo = 0; soon(0.9, () => { p.vel.y += 1.6; p.sv += 3; p.spin.y += 2.6; for (const t of [...place.on, ...place.wild]) t?.kick(rand(3, 6)); say(id, () => over2(p), `${name}'s PC is back on`, 3400); }); });
core.on("recolor", ({ id, color }) => { for (const land of lands) if (land.id && core.friend(land.id).group === id) for (const x of land.items) if (x.theirs) { x.toy.tint(GROUPS[color]); x.toy.kick(5); } });
core.on("give", ({ id, size: g }) => { lands.find((l) => l.id === id)?.set(g); });

/* ============ the blimp: enter a code ============ */
const blimp = { toy: new Toy("blimp", FREE, "#fff", calm ? 1 : 0), k: 0, v: 0, open: false, button: add("button", "blimp", "Enter a code"), form: add("form", "redeem") }; blimp.toy.grow(1, 1.4);
blimp.form.innerHTML = '<label for="code">Got a code from a friend?</label><div><input id="code" maxlength="9" autocomplete="off" spellcheck="false" placeholder="ABCD-1234"><button class="push small">Use it</button></div><p role="status"></p>'; const codeIn = blimp.form.querySelector("input"), codeSay = blimp.form.querySelector("p");
const flap = (open) => { blimp.open = open; blimp.form.classList.toggle("on", open); over.classList.toggle("asking", open); blimp.button.style.visibility = open ? "hidden" : ""; if (open) { words(codeSay, ""); codeIn.value = ""; codeIn.focus({ preventScroll: true }); } else if (blimp.form.contains(document.activeElement)) blimp.button.focus({ focusVisible: false }); };
blimp.button.addEventListener("click", () => flap(true)); addEventListener("keydown", (e) => { if (e.key === "Escape" && blimp.open) flap(false); }); addEventListener("pointerdown", (e) => { if (blimp.open && !blimp.form.contains(e.target)) flap(false); });
codeIn.addEventListener("input", () => { const t = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); codeIn.value = t.length > 4 ? `${t.slice(0, 4)}-${t.slice(4, 8)}` : t; });
blimp.form.addEventListener("submit", (e) => { e.preventDefault(); const got = core.redeem(codeIn.value); words(codeSay, got.ok ?? got.no); if (got.ok) setTimeout(() => flap(false), 900); else blimp.v += 5; });
function blimps(dt) {
  blimp.v += (((blimp.open ? 1 : 0) - blimp.k) * 90 - blimp.v * 12) * dt; blimp.k = calm ? Number(blimp.open) : blimp.k + blimp.v * dt; const k = blimp.k, sway = calm ? 0 : Math.sin(now * 0.7); a.lerpVectors(at(view.W / 2 + 22, 58, 0.8), at(view.W / 2 + 40, view.H / 2 + 30, 4), k); a.x += sway * 0.06 * (1 - k); a.y += (calm ? 0 : Math.sin(now * 1.1) * 0.03); const s = mix(0.50, 1.66, k); blimp.toy.put(m.compose(a, q.setFromEuler(new THREE.Euler(0, 0, sway * 0.02)), one.set(s, s * mix(1, 1.15, k), s)));
  toPage(a.setZ(a.z + s * 0.7), o); blimp.button.style.width = `${o.k * s * 2.5}px`; blimp.button.style.height = `${o.k * s * 1.3}px`; pin(blimp.button, o.x, o.y); pin(blimp.form, o.x, o.y);
}

/* ============ the sky's furniture ============ */
const clouds = [["cloudB", 1290, 60, -7, 1.5, 0.05], ["cloudA", 640, 330, -9, 1.7, 0.03], ["cloudC", 60, 470, -4, 0.9, 0.05], ["cloudA", 1120, 505, -8, 2.0, -0.04], ["cloudC", 800, 60, -5, 0.7, 0.06], ["cloudB", 700, 640, -6, 1.1, 0.04], ["cloudA", 1010, 960, -1.6, 2.3, -0.05], ["cloudB", 1400, 950, 0.2, 1.9, 0.04], ["cloudB", 740, 985, 0.4, 1.5, 0.05], ["cloudC", 1440, 560, -5, 1.2, -0.05], ["cloudC", 400, 20, -6, 1.1, -0.04]].map(([kind, x, y, z, s, go], i) => ({ toy: new Toy(kind, FREE, "#fff", 1, i * 0.13), x, y, z, s, go, i }));
function skies() { for (const w of clouds) { const x = w.x > 720 ? view.W - 1440 + w.x : w.x, y = w.y > 450 ? view.H - 900 + w.y : w.y, p = at(x, y, w.z); if (!calm) p.x += Math.sin(now * w.go + w.i * 2) * 0.9; w.toy.put(m.compose(p, q.setFromAxisAngle(UP, (w.i % 2) * Math.PI + (w.i % 3) * 0.2), one.setScalar(w.s))); } }

/* ============ words and hands ============ */
const said = new Map();
function say(key, where, text, ms = 3000) { let s = said.get(key); if (!s) said.set(key, (s = { box: add("div") })), (s.e = s.box.appendChild(el("div", "say"))); s.where = where; words(s.e, text); s.e.classList.add("on"); clearTimeout(s.t); s.t = setTimeout(() => s.e.classList.remove("on"), ms); words(heard, text); }
function copyText(text) { navigator.clipboard?.writeText(text).catch(() => {}); }

const me = add("div", "me"); me.append(el("h1", "", core.computer().name)); const status = me.appendChild(el("p", "status")), askButton = me.appendChild(el("button", "push", "Request storage")); askButton.addEventListener("click", () => core.ask(100));
const heading = add("div", "heading", "Space you give"), sendButton = add("button", "push", "Send a file"); sendButton.addEventListener("click", () => { const got = core.send(); if (got.no) say("send", () => { const r = sendButton.getBoundingClientRect(); return [r.x + r.width / 2, r.y - 8]; }, got.no); });
const pause = el("button", "push small calm", "Pause"); pause.addEventListener("click", () => core.pause());

// Grab any planet and spin it. Arrow keys do the same.
function grab(p, e, { poke = true } = {}) {
  let held = null; const ball = (ev, out) => { toPage(p.pos, o); const x = (ev.clientX - o.x) / o.k / p.r, y = (o.y - ev.clientY) / o.k / p.r, r2 = x * x + y * y; return r2 < 0.96 ? out.set(x, y, Math.sqrt(1 - r2)) : out.set(x, y, 0.2).normalize(); };
  e.addEventListener("pointerdown", (ev) => { if (held || ev.button) return; e.setPointerCapture(ev.pointerId); held = { from: ball(ev, v3()), t: performance.now(), moved: 0 }; p.held = true; p.spin.multiplyScalar(0.2); if (poke) p.sv -= 1; });
  e.addEventListener("pointermove", (ev) => { if (!held) return; const to = ball(ev, a), t = performance.now(), gap = Math.max(0.006, (t - held.t) / 1000), w = Math.acos(clamp(held.from.dot(to), -1, 1)); if (w < 1e-4) return; b.crossVectors(held.from, to).normalize(); p.q.premultiply(q.setFromAxisAngle(b, w)); p.spin.lerp(b.multiplyScalar(Math.min(12, w / gap)), 0.4); held.from.copy(to); held.t = t; held.moved += w; });
  const stop = () => { if (!held) return; if (performance.now() - held.t > 90) p.spin.multiplyScalar(0.15); if (held.moved < 0.05) { p.poke(1); p.spin.y += 1.4; } held = null; p.held = false; }; e.addEventListener("pointerup", stop); e.addEventListener("pointercancel", stop);
  e.addEventListener("keydown", (ev) => { const w = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key]; if (w) { ev.preventDefault(); if (calm) p.q.premultiply(q.setFromAxisAngle(a.set(w[0], w[1], 0), 0.5)); else { p.spin.x += w[0] * 2.4; p.spin.y += w[1] * 2.4; } } });
  p.settleHeld = (dt) => { if (held && performance.now() - held.t > 40) p.spin.multiplyScalar(Math.exp(-dt * 16)); };
}
const tags = [];
function tagFor(p, always) { const e = add("button", "orb"), tag = add("div", "tag"), name = tag.appendChild(el("b")), line = tag.appendChild(el("span")); grab(p, e); const show = (on) => tag.classList.toggle("on", on); e.addEventListener("pointerenter", () => show(true)); e.addEventListener("pointerleave", () => show(false)); e.addEventListener("focus", () => show(true)); e.addEventListener("blur", () => show(false)); if (always) tag.classList.add("always"); const x = { p, e, tag, name, line }; tags.push(x); return x; }
const diskTags = mine.map((p) => tagFor(p)), friendTags = core.friends().map((f) => ({ id: f.id, ...tagFor(places.get(f.id).p) }));
const hillGrab = add("div", "orb"); hillGrab.tabIndex = 0; hillGrab.setAttribute("role", "group"); hillGrab.setAttribute("aria-label", "Your files. Left and right arrows roll the hill"); over.prepend(hillGrab);
{ let held = null; const angle = (e) => { toPage(hill.pos, o); return Math.atan2(e.clientX - o.x, o.y - e.clientY); }; hillGrab.addEventListener("pointerdown", (e) => { if (e.button) return; hillGrab.setPointerCapture(e.pointerId); held = { w: angle(e), t: performance.now() }; roll.held = true; roll.to = null; }); hillGrab.addEventListener("pointermove", (e) => { if (!held) return; const w = angle(e), t = performance.now(), [lo, hi] = span(); let by = held.w - w; if ((roll.a < lo && by < 0) || (roll.a > hi && by > 0)) by *= 0.45; roll.a += by; roll.v = mix(roll.v, clamp(by / Math.max(0.006, (t - held.t) / 1000), -5, 5), 0.4); held.w = w; held.t = t; }); const stop = () => { held = null; roll.held = false; }; hillGrab.addEventListener("pointerup", stop); hillGrab.addEventListener("pointercancel", stop); hillGrab.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") roll.v -= 1.3; if (e.key === "ArrowRight") roll.v += 1.3; }); }

function refresh() { // the words
  const pc = core.computer(), full = pc.disks.find((x) => x.full); words(status, full ? `${full.name} is almost full` : "Plenty of room"); askButton.style.display = full ? "" : "none"; me.classList.toggle("away", Boolean(core.request()));
  diskTags.forEach((t, i) => { const x = pc.disks[i], used = x.size - x.left; words(t.name, x.name); words(t.line, `${Math.round(used).toLocaleString()} of ${gb(x.size)}`); t.e.setAttribute("aria-label", `${x.name}, ${gb(used)} of ${gb(x.size)} used. Arrow keys spin it`); });
  for (const t of friendTags) { const f = core.friend(t.id); words(t.name, f.name); words(t.line, f.on ? `${Math.round(f.used)} of ${gb(f.gives)}` : "PC is off"); t.tag.classList.toggle("always", !f.on); t.e.setAttribute("aria-label", `${f.name}'s ${f.pc}, ${f.on ? "on" : "off"}. You've used ${gb(f.used)} of ${gb(f.gives)}. Arrow keys spin it`); }
  for (const land of lands) { if (land.id) { const f = core.friend(land.id); Object.assign(land.input, { min: Math.ceil(f.using / 5) * 5, max: Math.max(f.gets, f.gets + core.giving().spare) }); land.input.value = f.gets; words(land.amount, f.leaving ? "moving out" : `gets ${gb(f.gets)}`); land.input.setAttribute("aria-valuetext", gb(f.gets)); } else if (land.amount) words(land.amount, gb(land.gb)); }
  const s = core.sending(); for (const f of core.files()) ready(look(f.name)); if (s) ready(look(s.name));
  for (const l of looks.values()) { if (!l.label) continue; const f = core.files().find((x) => x.name === l.name), mode = s?.name === l.name ? "send" : f?.original ? "original" : ""; if (mode !== l.mode) { l.mode = mode; l.extra?.remove(); l.extra = null; if (mode === "original") { l.extra = l.label.appendChild(el("button", "push small", "Delete original")); l.extra.addEventListener("click", () => { core.deleteOriginal(l.name); l.button.focus({ focusVisible: false }); }); l.extra.addEventListener("pointerenter", () => point(l)); l.extra.addEventListener("pointerleave", () => point(null)); } if (mode === "send") l.extra = l.label.appendChild(pause); } l.button.setAttribute("aria-label", f ? `${l.name}, ${gb(f.size)}, with ${names(f.with.map((id) => core.friend(id).name))}` : `${l.name}, sending`); }
  const kept = core.files().filter((f) => f.original).slice(-1).slice(s && view.s < 0.9 ? 1 : 0).map((f) => f.name); for (const l of looks.values()) l.label?.classList.toggle("latest", l.mode === "send" || kept.includes(l.name));
  if (s) words(pause, s.paused ? "Keep going" : "Pause"); crates(); codes(); camp();
}
core.on("change", refresh);

/* ---- drop a real file anywhere to send it (only its name and size are used) */
const drop = add("div", "drop", "Let go to launch it"); let inside = 0;
addEventListener("dragenter", (e) => { e.preventDefault(); inside++; drop.classList.add("on"); }); addEventListener("dragover", (e) => e.preventDefault()); addEventListener("dragleave", () => { if (--inside <= 0) { inside = 0; drop.classList.remove("on"); } });
addEventListener("drop", (e) => { e.preventDefault(); inside = 0; drop.classList.remove("on"); const f = e.dataTransfer?.files?.[0]; if (!f) return; const got = core.send(f.name.replace(/\.[^.]+$/, "").slice(0, 40), Math.max(1, Math.round(f.size / 1e9))); if (got.no) say("send", () => { const r = sendButton.getBoundingClientRect(); return [r.x + r.width / 2, r.y - 8]; }, got.no); });

/* ============ go ============ */
onResize(() => { document.documentElement.style.setProperty("--gap", `${GAP * HILL * 100 * view.s}px`); mine[0].home.copy(at(262, 246, 0)); mine[1]?.home.copy(at(556, 138, -0.4)); });
refresh(); if (core.sending()) board(core.sending());
if (!calm) { // the opening: every world bursts out of the middle, spinning, and settles
  const all = [...planets].filter((p) => p !== hill); all.forEach((p, i) => { p.big = p.want; p.want = 0.02; p.r = 0.02; p.pos.set(rand(-0.6, 0.6), rand(-0.6, 0.4), 1.5); p.spin.set(rand(-2, 2), (i % 2 ? 1 : -1) * rand(7, 9), rand(-1, 1)); p.start = 0.12 + i * 0.055; }); hill.pos.copy(at(350, view.H + 560, -2.4));
} else for (const p of planets) p.pos.copy(p.home);
let started = calm;
let first = 0;
run((dt, t) => {
  now = t; if (!started) { started = true; for (const p of planets) if (p.big) { if (t > p.start) { p.want = p.big; p.rv = 3; p.big = 0; } else { started = false; p.pos.lerp(a.set(0, 0, 1.5), 0.1); } } } camIn.z = calm ? 0 : 3.2 * (1 - smooth(0, 1.7, t)) ** 2;
  for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= t) later.splice(i, 1)[0].fn();
  for (const p of planets) p.settleHeld?.(dt);
  if (calm || t > 1.15) over.classList.add("ready");
  for (const { p } of tags) { const w = p.spin.length(); if (!calm && t > 3 && w > 5 && Math.random() < dt * w * 3.2) fling(p); }
  const home = mine[0]; home.relief = Math.max(0, (home.relief ?? 0) - dt * 0.12); const heavy = core.computer().disks[0].full && !calm ? 1 - smooth(0, 0.5, home.relief) * 0.85 : 0; home.tip.set(Math.sin(t * 1.15) * 0.05 * heavy, 0, (Math.sin(t * 0.93) * 0.085 + Math.sin(t * 2.3) * 0.028 - 0.04) * heavy); home.lean = Math.sin(t * 0.93 + 0.9) * 0.16 * heavy;
  if (mine[1]) { mine[1].spin.y += Math.cos(t * 0.35) * 0.035 * dt * (calm ? 0 : 1); if (mine[1].sheep && !calm && Math.random() < dt * 0.9) pick(mine[1].sheep).kick(6); }
  arrange(dt); for (const pl of places.values()) sleeping(pl, dt); flock2(dt); pads(dt); sending(dt); dots(dt); lent(dt); towing(dt); rainbow(dt); blimps(dt); skies(); flying(dt);
  for (const x of tags) { toPage(x.p.pos, o); const r = x.p.r * o.k, big = Math.max(24, r * (x.p.r > 1 ? 1.22 : 1.18)); x.e.style.width = x.e.style.height = `${big * 2}px`; pin(x.e, o.x, o.y); pin(x.tag, o.x, o.y + r + o.k * (x.p.r > 1 ? 0.74 : 0.3), 0.5, 0); }
  toPage(hill.pos, o); hillGrab.style.width = hillGrab.style.height = `${hill.r * o.k * 2.02}px`; pin(hillGrab, o.x, o.y);
  const { s } = view; pin(me, 486 * s, 300 * s, 0, 0); pin(heading, view.w - 24 * s, view.h - 402 * s, 1, 0.5); pin(sendButton, 350 * s, view.h - 42 * s, 0.5, 0.5); pin(make, view.w - 98 * s, view.h - 46 * s, 0.5, 0.5);
  for (const x of said.values()) { const [px, py] = x.where(); pin(x.box, clamp(px, 130, view.w - 130), Math.max(56, py), 0.5, 1); }
});
window.planets = { places, mine, lands, looks, roll, sharp }; // for poking at it from the console
document.fonts.load('40px "Lilita One"').then(() => { const r = core.request(); if (r) write(r.code); });
