// The world itself: where the islands are, and what happens on them.
import * as THREE from "three";
import { Vox, Build, Cubes, Dust, SEA, calm, clamp, hash, mix, newDay, paint, rand, ripple, shared, smooth, tickShared } from "./vox.js";
import * as make from "./models.js";
import { sea, SKY } from "./sea.js";
import { startUI } from "./ui.js";
import { makeFace } from "./face.js";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R2 = Math.SQRT1_2;
const CRATE = 1.3, GB_EACH = 2, BIG = 1.5, BIG_GB = 4, CELL = 1.55, DECK = 1.22, HANGAR = 11;

/* ---- the stage */

const canvas = document.getElementById("world"), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = SKY;
const PITCH = 0.615, camera = new THREE.PerspectiveCamera(15, 1.6, 60, 700), still = new THREE.PerspectiveCamera(15, 1.6, 60, 700);
const sun = new THREE.DirectionalLight("#fff0d2", 2.75), LIGHT = V3(-0.62, 0.84, 0.36).normalize();
sun.position.copy(LIGHT).multiplyScalar(160); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 74, bottom: -74, near: 20, far: 330 }); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004; sun.shadow.radius = 1.6;
scene.add(sun, new THREE.HemisphereLight("#d3f3ff", "#e9b58f", 1.75));

let W = 1, H = 1, unit = 1, VIEW = 84, sharp = 2, slow = 0; // sharp drops if this computer can't keep up
const turn = { yaw: 0, pitch: 0, vy: 0, vp: 0, drag: null, look: 0 };
function aim(cam, yaw, pitch) { const d = VIEW / 2 / Math.tan((cam.fov * Math.PI) / 360), a = Math.PI / 4 + yaw, p = PITCH + pitch; cam.position.set(Math.sin(a) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(a) * Math.cos(p) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); }
const ray = new THREE.Raycaster(), flat = new THREE.Plane(V3(0, 1, 0), 0);
function ground(nx, ny, y = 0, cam = still) { ray.setFromCamera({ x: nx, y: ny }, cam); flat.constant = -y; return ray.ray.intersectPlane(flat, V3()) ?? V3(); }

/* ---- islands. Each one floats by itself */

const isles = [], builds = [];
function isle(nx, ny, y, parts, delay, bob = 0.35) {
  const it = { g: new THREE.Group(), nx, ny, y, build: { value: calm ? 1 : 0 }, delay, day: null, sink: 0, sinkTo: 0, sv: 0, bob, at: isles.length * 1.7, ...parts };
  scene.add(it.g); isles.push(it); return it;
}
const jolt = (it, v) => { if (!calm) it.sv += v; };
const show = (it, b, day = it.day) => { const m = b.mesh(day ?? undefined, it.build); it.g.add(m); return m; };
const worldOf = (it, x, y, z) => V3(x + it.g.position.x, y + it.g.position.y, z + it.g.position.z);

const dust = new Dust(); scene.add(dust.mesh);
const seaBuild = { value: calm ? 1 : 0 }, water = sea(seaBuild); scene.add(water.mesh);
let lastDrop = 0; const splashAt = (it) => (c) => { const x = c.x + it.g.position.x, z = c.z + it.g.position.z; dust.splash(x, z, 5); if (shared.uTime.value - lastDrop > 0.12) { lastDrop = shared.uTime.value; water.drop(x, z, 0.55); } };

// your computer
const YARD = { x: -5, z: -6, w: 13, d: 10 }, TOWER = { x: -17, z: 7, w: 5, d: 5 };
const compModel = make.computer(YARD, TOWER), comp = isle(-0.58, 0.43, 0, {}, 0, 0.25);
show(comp, compModel.build);
const face = makeFace(), screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(compModel.screen.w, compModel.screen.h), new THREE.MeshBasicMaterial({ map: face.texture })); screenPlane.position.set(compModel.screen.x, compModel.screen.y, compModel.screen.z); comp.g.add(screenPlane);
const stacks = new Cubes(760, {}); comp.g.add(stacks.mesh);

// files
const dockIt = isle(-0.55, -0.55, 0, {}, 0.12, 0.25), dockModel = make.dock(); show(dockIt, dockModel.build);
const kept = new Cubes(160, {}); dockIt.g.add(kept.mesh);

// the land you give
const PITCHZ = 9.7, STRIP_Z = (i, n) => (i - (n - 1) / 2) * PITCHZ;
const nF = core.friends().length, headModel = make.headland(STRIP_Z(0, nF) - 3.6, STRIP_Z(nF - 1, nF) + 3.6), lend = isle(0.465, -0.43, 0, {}, 0.2, 0.2); show(lend, headModel.build);
const land = new Cubes(1500, { crate: false, bevel: 0.07, size: CELL * 0.985 }), stuff = new Cubes(400, { size: 1.12 }), spareCubes = new Cubes(90, { crate: false }); lend.g.add(land.mesh, stuff.mesh, spareCubes.mesh);

// the mailbox
const mail = isle(0.035, -0.8, 0, {}, 0.3, 0.5); show(mail, make.mailbox());

// friends
const PLOT = { x: 0, z: -6, w: 7 }, SLOTS = [[0.26, 0.225], [0.35, 0.665], [0.765, 0.675], [0.805, 0.135]], homes = new Map(), millParts = make.mill();
core.friends().forEach((f, i) => {
  const slot = SLOTS[i] ?? [0.2 + (i % 3) * 0.3, -0.05], day = newDay(), it = isle(slot[0], slot[1], 1, { day, id: f.id, i }, 0.08 + i * 0.08, 0.45), model = make.home(i, PLOT);
  show(it, model.build);
  it.pile = new Cubes(420, { day }); it.posts = new Cubes(160, { day, crate: false }); it.g.add(it.pile.mesh, it.posts.mesh);
  it.night = f.on ? 0 : 1; day.value.x = it.night; it.sink = it.sinkTo = f.on ? 0 : -3.2;
  it.buddy = new THREE.Group(); it.buddy.add(make.buddy(model.body, model.hat).mesh(day, it.build)); it.buddy.position.set(5.2, 1, 3.7); it.g.add(it.buddy); it.body = model.body; it.hopY = it.hopV = 0; it.yaw = Math.PI / 4;
  if (model.mill) { it.tower = millParts.tower.mesh(day, it.build); it.tower.position.set(-3.4, 1, -5.4); it.tower.scale.setScalar(1.15); it.sails = millParts.sails.mesh(day, it.build); it.sails.scale.setScalar(1.25); it.sails.position.set(-3.1, 7, -3.4); it.g.add(it.tower, it.sails); }
  it.roof = V3(...model.roof); it.flag = new Cubes(48, { day, crate: false }); it.g.add(it.flag.mesh);
  for (let q = 0; q < 5; q++) it.flag.add({ x: it.roof.x, y: it.roof.y + q * 0.9, z: it.roof.z, wx1: 0.3, wz1: 0.3, wy1: 0.95, color: "#fff4dd", pole: true });
  for (let x = 0; x < 7; x++) for (let y = 0; y < 4; y++) it.flag.add({ s: 0.52, ix: x, iy: y, color: "#fff" });
  it.cloud = make.rainCloud().mesh(); it.cloud.scale.setScalar(0.001); it.g.add(it.cloud);
  it.moon = make.sunOrMoon(true).mesh(); it.sun = make.sunOrMoon(false).mesh(); for (const m of [it.moon, it.sun]) { m.rotation.y = Math.PI / 4; m.castShadow = false; m.visible = false; m.material = paint({ bevel: 0.09, glow: 0 }); it.g.add(m); }
  homes.set(f.id, it);
});
const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 1.1, 0.13), new THREE.MeshBasicMaterial({ color: "#dff4ff", transparent: true, opacity: 0.85 }), 240); rain.frustumCulled = false; rain.count = 0; scene.add(rain);

// bridges between friends in the same group
const planks = new Cubes(140, { crate: false }); scene.add(planks.mesh); let bridges = [];
function layBridges() {
  planks.clear(() => true); bridges = [];
  for (const g of core.groups()) g.friends.slice(1).forEach((f, i) => { const a = homes.get(g.friends[i].id), b = homes.get(f.id), list = []; for (let q = 0; q < 15; q++) list.push(planks.add({ s: 1, wx1: 0.75, wy1: 0.3, wz1: 2, color: q % 2 ? make.GROUP[g.color] : "#fff4dd" })); for (let q = 0; q < 15; q++) for (const side of [-1, 1]) if (q % 3 === 1) list.push(planks.add({ s: 1, wx1: 0.25, wz1: 0.25, wy1: 1.2, color: "#a9683f", q, side })); bridges.push({ a, b, list }); });
}

/* ---- water falling off your island */

const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: "#ffffff" }), 170); drops.frustumCulled = false; drops.castShadow = true; scene.add(drops);
let lip = V3(12, 0, 8); { for (let z = -4; z < 24; z++) if (compModel.ground.top(12, z) !== null) lip.set(12.5, 0.6, z + 1.2); }
const dropList = Array.from({ length: 170 }, (_, i) => ({ x: (hash(i, 1) - 0.5) * 3.1, z: hash(i, 2) * 0.9, t: hash(i, 3), s: 0.55 + hash(i, 4) * 0.65 })); { const c = new THREE.Color(); dropList.forEach((d, i) => drops.setColorAt(i, c.set(["#ffffff", "#8cf0f2", "#4fdcea", "#c9fbfa"][i % 4]))); }

/* ---- clouds, birds and boats */

const clouds = [[-0.15, 0.93, -13, 1.05], [0.55, 0.42, -15, 0.8], [-0.95, -0.02, -14, 0.9], [-0.2, 0.3, -17, 0.7], [0.98, -0.15, -14, 0.85], [0.3, -0.95, -12, 0.8], [-0.3, -0.98, -15, 0.7]].map(([nx, ny, y, big], i) => { const m = make.cloud(i * 7 + 3, big).mesh(undefined, seaBuild); m.receiveShadow = true; scene.add(m); return { m, nx, ny, y, big, i }; });
const birdParts = make.bird(), birds = Array.from({ length: 5 }, (_, i) => { const g = new THREE.Group(), l = birdParts.wing.mesh(), r = l.clone(); r.scale.x = -1; r.material = l.material.clone ? paint({ side: THREE.DoubleSide }) : l.material; l.position.x = 0.28; r.position.x = -0.28; g.add(birdParts.body.mesh(), l, r); scene.add(g); return { g, l, r, i }; });
const whale = make.whale().mesh(); whale.visible = false; scene.add(whale); let whaleT = -9, whaleAt = V3();
const boats = [0, 1].map((i) => { const m = make.boat().mesh(); scene.add(m); return { m, i }; });

/* ---- crates: what's on your computer */

const groupColor = (f) => make.GROUP[f.color] ?? "#ff8427";
const towerCrates = [], yardCrates = [];
function towerSlot(n) { const l = Math.floor(n / 9), c = n % 9, j = l > 6 ? (l - 6) * 0.075 : 0.035; return { x: TOWER.x + 0.25 + (c % 3 + 0.5) * BIG + (hash(n, 1) - 0.5) * j * 3, y: 1 + l * BIG, z: TOWER.z + 0.25 + (Math.floor(c / 3) + 0.5) * BIG + (hash(n, 2) - 0.5) * j * 3, r: (hash(n, 3) - 0.5) * j * 2.4, l }; }
function yardList() { // your things from the back, then friends' things, then the empty floor at the front
  const d = core.computer().disks[1], out = []; if (!d) return out; const own = Math.round(d.own / BIG_GB);
  for (let i = 0; i < own; i++) out.push(make.CRATES[Math.floor(hash(i, 77) * make.CRATES.length)]);
  const rest = []; if (d.sharing) { for (const f of core.friends()) for (let i = 0; i < Math.round(f.gets / BIG_GB); i++) rest.push(groupColor(f)); for (let i = 0; i < Math.round(d.codes / BIG_GB); i++) rest.push("#ffffff"); }
  return [out, rest];
}
const COLS = 8, TALL = 5, colSlot = (n) => { const c = Math.floor(n / TALL), row = Math.floor(c / COLS); return [YARD.x + 0.5 + (c % COLS + 0.5) * BIG, 1 + (n % TALL) * BIG, YARD.z + 0.5 + (row + 0.5) * BIG]; };
function fillComputer(first) {
  const disks = core.computer().disks;
  if (first) {
    const n = Math.round((disks[0].size - disks[0].left) / BIG_GB);
    for (let i = 0; i < n + 3; i++) { const s = i < n ? towerSlot(i) : null; if (!s) continue; const c = stacks.add({ color: make.CRATES[Math.floor(hash(i, 5) * make.CRATES.length)], x: s.x, y: s.y, z: s.z, ry: s.r, bx: s.x, bz: s.z, l: s.l, tower: true }); towerCrates.push(c); if (!calm) stacks.fall(c, s.x, s.y, s.z, s.y + rand(18, 36), 0.3 + s.l * 0.07 + rand(0.15)); }
  }
  if (!disks[1]) return;
  const [own, rest] = yardList(), want = [...own, ...rest];
  while (yardCrates.length > want.length) { const c = yardCrates.pop(); if (calm) stacks.drop(c); else { stacks.tumble(c, rand(2, 6), rand(7, 12), rand(3, 7)); c.splash = splashAt(comp); } }
  want.forEach((color, i) => {
    const c = yardCrates[i]; if (c) { stacks.tint(c, color); return; }
    const [x, y, z] = colSlot(i), made = stacks.add({ color, x, y, z, ry: (hash(i, 8) - 0.5) * 0.08 }); if (!made) return; yardCrates.push(made);
    if (!calm) stacks.fall(made, x, y, z, y + (first ? rand(18, 36) : 9), first ? 0.4 + rand(0.6) : (i % 12) * 0.03);
  });
}

/* ---- crates: what friends hold for you */

const fileColor = new Map(); let nextColor = 0;
const colorOf = (name) => { if (!fileColor.has(name)) fileColor.set(name, make.FILE_COLORS[nextColor++ % make.FILE_COLORS.length]); return fileColor.get(name); };
core.files().forEach((f) => colorOf(f.name)); { const s = core.sending(); if (s) colorOf(s.name); }
const boxes = (size) => Math.max(1, Math.round(size / GB_EACH));
const pileSlot = (n) => { const l = Math.floor(n / 25), c = n % 25; return [PLOT.x + 0.25 + (c % 5 + 0.5) * CRATE, 1 + l * CRATE, PLOT.z + 0.25 + (Math.floor(c / 5) + 0.5) * CRATE]; };
const levels = (f) => Math.min(11, f.gives / (25 * GB_EACH));
function fillHome(it, first) {
  const f = core.friend(it.id);
  for (const file of core.files()) if (file.with.includes(it.id)) { const have = it.pile.list.filter((c) => c.name === file.name).length, coming = ships.reduce((n, s) => n + (s.job?.to === it.id && s.job.name === file.name ? s.cargo.list.length : 0), 0); for (let i = have + coming; i < boxes(file.size); i++) putCrate(it, file.name, first ? 0.55 + rand(0.7) : i * 0.03, first); }
  fillPosts(it, f, first);
}
function putCrate(it, name, wait = 0, first) { const n = it.pile.list.length, [x, y, z] = pileSlot(n), c = it.pile.add({ name, color: colorOf(name), x, y, z, ry: (hash(n, it.i) - 0.5) * 0.09 }); if (c && !calm) it.pile.fall(c, x, y, z, y + (first ? rand(22, 44) : 8), wait); return c; }
function fillPosts(it, f, first) { // striped corner posts as tall as the space they give you, with a rope round the top
  const top = levels(f), color = groupColor(f), a = PLOT.x - 0.1, b = PLOT.x + PLOT.w + 0.1, c = PLOT.z - 0.1, d = PLOT.z + PLOT.w + 0.1, corners = [[a, d], [b, d], [b, c], [a, c]], had = it.levels ?? 0;
  if (had === top) { if (it.postColor !== color) for (const p of it.posts.list) it.posts.tint(p, p.rope || (p.l * 2) % 2 === 0 ? color : "#ffffff"); it.postColor = color; return; }
  it.posts.clear((p) => p.rope || p.l >= top); for (const p of it.posts.list) it.posts.tint(p, p.l % 2 ? "#ffffff" : color);
  for (let l = 0; l < top; l += 0.5) for (const [x, z] of corners) { if (l < had) { continue; } const p = it.posts.add({ x, y: 1 + l * CRATE, z, wx1: 0.42, wz1: 0.42, wy1: CRATE * 0.5, l, color: (l * 2) % 2 ? "#ffffff" : color }); if (p && !calm) it.posts.fall(p, x, 1 + l * CRATE, z, 1 + l * CRATE + 16, first ? 1 + l * 0.12 : 0.9 + (l - had) * 0.18); }
  for (const p of it.posts.list) if (!p.rope) it.posts.tint(p, (p.l * 2) % 2 ? "#ffffff" : color);
  const y = 1 + top * CRATE - 0.1; corners.forEach(([x, z], i) => { const [x2, z2] = corners[(i + 1) % 4], p = it.posts.add({ rope: true, x: (x + x2) / 2, y, z: (z + z2) / 2, wx1: x === x2 ? 0.2 : PLOT.w + 0.2, wz1: z === z2 ? 0.2 : PLOT.w + 0.2, wy1: 0.2, color }); if (p && !calm) it.posts.fall(p, p.x, y, p.z, y + 14, first ? 1.45 : 1.3 + (top - had) * 0.18); });
  it.levels = top; it.postColor = color;
}
function paintFlag(it) { const f = core.friend(it.id), c = groupColor(f); for (const q of it.flag.list) if (!q.pole) it.flag.tint(q, (q.ix + q.iy) % 7 === 3 ? "#ffffff" : c); }

/* ---- your files, each on its own stand */

const plus = new THREE.Group(); { const v = new Vox(), p = new Vox(); v.box(-4, 0, -4, 8, 1, 8, "#fff4dd").box(-3, 1, -3, 6, 1, 6, "#ff6a55"); p.box(-2, 0, 0, 4, 10, 3, "#ffcb35").box(-5, 3, 0, 10, 4, 3, "#ffcb35"); const a = new Build().add(p, { size: 0.54, z: -0.8, all: true, jitter: 0.02 }).mesh(undefined, dockIt.build); a.rotation.y = Math.PI / 4; a.position.y = 2; plus.art = a; plus.add(new Build().add(v, { size: 0.55, all: true }).mesh(undefined, dockIt.build), a); dockIt.g.add(plus); }
const stands = new Map(); // name -> { g, art, plinth, s, sv, slot }
const standModel = new Map();
function plinth(color) { if (!standModel.has(color)) { const v = new Vox(); v.box(-4, 0, -4, 8, 1, 8, "#fff4dd").box(-3, 1, -3, 6, 1, 6, color); standModel.set(color, new Build().add(v, { size: 0.55, all: true })); } return standModel.get(color); }
let standCols = 4;
function standSpot(i, n) {
  const cols = n <= 8 ? 4 : n <= 10 ? 5 : 6, per = cols, rows = Math.ceil(n / per), row = Math.floor(i / per), col = i % per; standCols = cols;
  const u = (col - (cols - 1) / 2) * (cols === 4 ? 12.9 : cols === 5 ? 10.4 : 8.8), w = rows <= 2 ? (row ? 5.6 : -9) : [-9.5, 0.2, 10][row] ?? 10, x = (u + w) * R2, z = (w - u) * R2;
  return V3(x, (dockModel.ground.top(Math.floor(x), Math.floor(z)) ?? 0) + 1, z);
}
const standNames = () => { const s = core.sending(), list = core.files().map((f) => f.name); if (s) list.push(s.name); return list; };
function placeStands(first) {
  const names = standNames(), n = Math.max(8, names.length + 1);
  names.forEach((name, i) => {
    let st = stands.get(name); const to = standSpot(i, n);
    if (!st) {
      const g = new THREE.Group(), artG = new THREE.Group(); g.add(plinth(colorOf(name)).mesh(undefined, dockIt.build)); artG.add(make.art(make.artFor(name)).mesh(undefined, dockIt.build)); g.add(artG); artG.position.y = 1.5; artG.rotation.y = Math.PI / 4; dockIt.g.add(g);
      st = { name, g, art: artG, pos: to.clone(), s: calm ? 1 : 0, sv: 0, wait: first ? 0.7 + i * 0.09 : 0, hop: 0, hv: 0, spin: 0, tilt: 0 }; stands.set(name, st);
      if (!first && !calm) st.from = V3(compModel.screen.x, compModel.screen.y, compModel.screen.z + 3).add(comp.g.position).sub(dockIt.g.position), st.t = 0;
    }
    st.to = to; st.i = i; if (calm) st.pos.copy(to);
  });
  spare = standSpot(names.length, n); standScale = n <= 8 ? 1 : n <= 10 ? 0.84 : 0.72;
  layKept(first);
}
let spare = V3(), standScale = 1;
function layKept(first) { // crates by the stand mean a copy is still on this computer
  for (const f of core.files()) {
    const st = stands.get(f.name), want = f.original || f.here ? Math.min(12, boxes(f.size)) : 0, have = kept.list.filter((c) => c.name === f.name && c.state !== "tumble");
    if (!st) continue; const spot = (i) => [st.to.x + (2.9 + (i % 2) * 1.12) * standScale, st.to.y + Math.floor(i / 4) * 1.1, st.to.z + (-1.9 + (Math.floor(i / 2) % 2) * 1.12) * standScale];
    if (have.length <= want) have.forEach((c, i) => { const [x, y, z] = spot(i); if (Math.hypot(c.hx - x, c.hz - z) < 0.05) return; if (calm) Object.assign(c, { x, y, z, hx: x, hz: z, dirty: true }); else kept.fly(c, x, y, z, { time: 0.45, high: 3, turns: 0.3, wait: i * 0.02 }); });
    if (have.length === want) continue;
    if (have.length > want) { have.forEach((c, i) => { if (calm) kept.drop(c); else { c.splash = splashAt(dockIt); kept.tumble(c, rand(1, 7), rand(12, 19), rand(3, 9)); } }); continue; }
    for (let i = have.length; i < want; i++) { const [x, y, z] = spot(i), c = kept.add({ name: f.name, color: colorOf(f.name), x, y, z, hx: x, hz: z, ry: (hash(i, 3) - 0.5) * 0.12 }); if (c && !calm) { kept.fall(c, x, y, z, y + (first ? 26 : 9), first ? 1 + i * 0.06 : i * 0.04); } }
  }
}
kept.size = 1.1;

/* ---- airships: one for each copy */

const ships = [["#ff6a55", "#d9443a", [-0.135, -0.13]], ["#ffb92e", "#e58a1f", [-0.06, -0.47]]].map(([stripe, dark, park], i) => {
  const g = new THREE.Group(), model = make.airship(stripe, dark); g.add(model.body.mesh()); const props = [-3.4, 3.4].map((z) => { const p = model.prop.mesh(); p.position.set(-4.4, -3.1, z * 0.86); g.add(p); return p; });
  const cargo = new Cubes(24, {}); g.add(cargo.mesh); scene.add(g);
  return { i, g, props, cargo, park, home: V3(), pos: V3(), vel: V3(), yaw: 0.3, bank: 0, pitch: 0, job: null, spin: 0, wake: 0, s: calm ? 1 : 0, back: 1 };
});
const deckSlot = (n) => [-2.44 - DECK * 0.5 + 1.0 + (n % 5) * DECK * 1.06, -5.45 + Math.floor(n / 10) * DECK, (Math.floor(n / 5) % 2 ? 0.63 : -0.63)];
function startShip(s, first) {
  const ship = ships[s.copy - 1], n = boxes(s.size), st = stands.get(s.name);
  ship.job = { name: s.name, to: s.to, n, sent: 0, part: first ? s.part : 0, want: s.part }; ship.cargo.clear(() => true);
  if (calm) return;
  const flying = s.part > 0.2;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = deckSlot(i), c = ship.cargo.add({ color: colorOf(s.name), x, y, z, ry: (hash(i, 9) - 0.5) * 0.08 }); if (!c) break;
    if (!flying && st) { const from = st.to.clone().add(dockIt.g.position).sub(ship.pos).applyAxisAngle(V3(0, 1, 0), -ship.yaw); Object.assign(c, { x: from.x + rand(-1, 1), y: from.y + 1, z: from.z + rand(-1, 1), s: 0 }); ship.cargo.fly(c, x, y, z, { time: 0.5, high: 6, wait: 0.12 + i * 0.03, big: 1, turns: 1.5 }); }
  }
  if (first && flying) { const p = shipPath(ship, s.part); ship.pos.copy(p); }
  if (st) { st.hv = 9; }
}
const tmpA = V3(), tmpB = V3();
function over(it) { return worldOf(it, PLOT.x + PLOT.w / 2, 0, PLOT.z + PLOT.w / 2).setY(it.y + 1 + (it.levels ?? 4) * CRATE + 6.9); }
function shipPath(ship, part) {
  const to = over(homes.get(ship.job.to)), t = smooth(0.2, 0.7, part), a = ship.home, k = 1 - t, m = tmpA.copy(a).lerp(to, 0.42).add(tmpB.set(5, 11, 5)); // up and over
  return V3().addScaledVector(a, k * k).addScaledVector(m, 2 * k * t).addScaledVector(to, t * t);
}
function release(ship, count) {
  const job = ship.job, it = homes.get(job.to);
  while (job.sent < count && ship.cargo.list.length) {
    const c = ship.cargo.list[ship.cargo.list.length - 1]; ship.cargo.drop(c); job.sent++;
    const w = V3(c.x, c.y, c.z).applyAxisAngle(V3(0, 1, 0), ship.yaw).add(ship.pos).sub(it.g.position), n = it.pile.list.length, [x, y, z] = pileSlot(n), made = it.pile.add({ name: job.name, color: colorOf(job.name), x: w.x, y: w.y, z: w.z, ry: 0, hr: (hash(n, it.i) - 0.5) * 0.09 }); if (!made) continue;
    it.pile.plunge(made, x, y, z, 0.42, (q) => { const at = worldOf(it, x, y, z); dust.puff(at.x, at.y + 0.2, at.z, { n: 6, color: ["#fff4dd", "#f1d29c", colorOf(job.name)], speed: 7, up: 5, size: 0.55, spread: 0.8 }); jolt(it, -1.6); ripple(at.x, at.z, 0.35); for (const near of it.pile.list) if (near !== q && near.state === "rest" && Math.hypot(near.x - x, near.z - z) < 2.2) near.sv -= 2.5, near.dirty = true; });
  }
}
Cubes.prototype.plunge = function (c, x, y, z, time, land) { this.fly(c, x, y, z, { time, high: 0, big: 1, turns: 0.5, land: (q, hit) => { q.y = y; q.vy = 8.5; q.state = "fall"; q.n = 1; q.sv -= 4; land?.(q, hit); } }); c.dropping = true; };

/* ---- the land you lend: rows of five, 5 GB a row, one crate per GB they've used */

const fences = fenceModel(), strips = core.friends().map((f, i) => {
  const g = new THREE.Group(); g.add(fences.fence.mesh(undefined, lend.build)); const arrow = fences.arrow.mesh(undefined, lend.build); g.add(arrow); lend.g.add(g);
  const b = new THREE.Group(); b.add(make.buddy(homes.get(f.id).body, ["crown", "flower", "cap", "tie"][i % 4]).mesh(undefined, lend.build)); b.position.set(-2, 1, STRIP_Z(i, nF)); b.scale.setScalar(1.2); b.rotation.y = Math.PI / 4; lend.g.add(b);
  return { id: f.id, i, z: STRIP_Z(i, nF), fence: g, arrow, buddy: b, hopY: 0, hopV: 0, rows: [], x: 0, v: 0, hold: null, hot: 0, used: 0, shake: 0 };
});
function fenceModel() {
  const v = new Vox(), h = new Vox(); for (let i = -7; i <= 6; i += 3) v.box(0, 0, i, 1, 4, 1, "#fff4dd"); v.box(0, 1, -7, 1, 1, 14, "#f3dcae").box(0, 3, -7, 1, 1, 14, "#fff4dd");
  // an arrow lying flat over the fence, pointing both ways
  for (let q = 0; q < 2; q++) { const c = q ? "#ffcb35" : "#dd8412"; for (let i = 0; i < 5; i++) for (let k = -i; k <= i; k++) h.set(8 - i, q, k, c).set(-8 + i, q, k, c); h.box(-3, q, -1, 7, 1, 3, c); }
  return { fence: new Build().add(v, { size: 0.55, x: -0.27, all: true }), arrow: new Build().add(h, { size: 0.4, x: -0.2, z: -0.2, all: true, jitter: 0.01 }) };
}
const FLOWER = ["#ff6a55", "#ffd23f", "#ffffff", "#ff86a8"];
function addRow(st, r, first, late = 0) {
  const row = [], x = (r + 0.5) * CELL;
  for (let i = 0; i < 5; i++) {
    const z = st.z + (i - 2) * CELL, wait = first ? 0.85 + r * 0.03 + i * 0.02 : late * 0.05 + Math.abs(i - 2) * 0.03, top = land.add({ x, z, y: 1 - CELL, color: ["#a6e04f", "#97d847"][(r + i) % 2] }), low = land.add({ x, z, y: 1 - CELL * 2, color: (r + i) % 2 ? "#e8955c" : "#f3b872" }), under = hash(r, i, st.i) < 0.6 ? land.add({ x, z, y: 1 - CELL * 3, color: "#c5635c" }) : null, cell = [top, low, under].filter(Boolean);
    if (hash(r, i, st.i + 9) < 0.5) cell.push(land.add({ x: x + (hash(r, i, 1) - 0.5) * 0.4, z: z + (hash(r, i, 2) - 0.5) * 0.4, y: 1, s: 0.24, color: FLOWER[Math.floor(hash(r, i, 5) * 4)], tuft: true }));
    if (!calm) for (const c of cell.filter(Boolean)) { const y = c.y, big = c.s; Object.assign(c, { y: y - 7, s: 0 }); land.fly(c, c.x, y, c.z, { time: c.tuft ? 0.5 : 0.34, high: 2.6, wait: wait + (c.tuft ? 0.12 : 0), big, turns: c.tuft ? 0 : 0.25 }); }
    for (const c of cell.filter(Boolean)) { c.r = r; c.off = c.x - x; row.push(c); }
  }
  st.rows.push(row);
}
function dropRow(st) { const row = st.rows.pop(); for (const c of row) { if (calm) { land.drop(c); continue; } c.splash = splashAt(lend); land.tumble(c, rand(4, 11), rand(3, 9), rand(-4, 4)); } }
function fillStrip(st, first) {
  const f = core.friend(st.id), rows = Math.round(f.gets / core.STEP); for (let late = 0; st.rows.length < rows; late++) addRow(st, st.rows.length, first, late); while (st.rows.length > rows) dropRow(st);
  for (; st.used < f.using; st.used++) { const n = st.used, r = Math.floor(n / 5), c = stuff.add({ color: groupColor(f), s: 0.86, id: f.id, r, x: (r + 0.5) * CELL, z: st.z + (n % 5 - 2) * CELL, y: 1, ry: (hash(n, st.i) - 0.5) * 0.16 }); if (c && !calm) { c.s = 0.86; const y = 1; Object.assign(c, { hx: c.x, hy: y, hz: c.z, y: y + rand(18, 34), vy: 0, state: "fall", wait: 1.15 + rand(0.5), big: 0.86, s: 0 }); } }
  squeeze(st);
}
function squeeze(st) { // a very long plot gets narrower rows so it stays on screen
  const pitch = CELL * Math.min(1, 19 / Math.max(1, st.rows.length)); if (pitch === st.pitch) return; st.pitch = pitch; const k = pitch / CELL;
  const put = (c, off = 0) => { c.x = c.hx = (c.r + 0.5) * pitch + off * k; if (c.state === "fly") c.fx = c.x; c.wx1 = c.tuft ? 1 : k; c.dirty = true; };
  for (const row of st.rows) for (const c of row) put(c, c.off); for (const c of stuff.list) if (c.id === st.id) put(c);
}
let turfs = [];
function fillSpare(first) { // each block of turf is 5 GB nobody has yet
  const n = Math.min(80, Math.round(core.giving().spare / core.STEP)); while (turfs.length > n) { const c = turfs.pop(); if (calm) spareCubes.drop(c); else { spareCubes.drop(c); const w = worldOf(lend, c.x, c.y, c.z); dust.puff(w.x, w.y, w.z, { n: 7, color: ["#97d847", "#e8955c"], speed: 6, up: 8, size: 0.6 }); } }
  while (turfs.length < n) { const i = turfs.length, l = Math.floor(i / 6), c = i % 6, x = -8.8 + (c % 2) * 1.75, z = -4.6 + Math.floor(c / 2) * 1.75, y = 1 + l * 1.62, q = spareCubes.add({ x, y, z, s: 1, ry: (hash(i, 4) - 0.5) * 0.12, color: (i + l) % 2 ? "#7fcb3d" : "#b4e85c" }); if (!q) break; turfs.push(q); if (!calm) spareCubes.fall(q, x, y, z, y + (first ? 24 : 6), first ? 1 + i * 0.04 : (i % 5) * 0.03); }
}
spareCubes.size = 1.62;

// codes waiting for someone: a present each
const gifts = new Map(); let presentModel;
function fillGifts(first) {
  const codes = core.codes(); for (const [code, g] of gifts) if (!codes.some((c) => c.code === code)) { g.gone = 1; gifts.delete(code); const w = g.g.getWorldPosition(V3()); dust.puff(w.x, w.y + 1, w.z, { n: 22, color: ["#ff6a55", "#ffc22e", "#fff4dd"], speed: 9, up: 11, size: 0.6 }); lend.g.remove(g.g); }
  codes.forEach((c, i) => {
    let g = gifts.get(c.code);
    if (!g) { if (!presentModel) { const v = new Vox(); v.box(-3, 0, -3, 6, 5, 6, (x, y, z) => (x === 0 || x === -1 || z === 0 || z === -1 ? "#ffc22e" : "#ff6a55")).box(-3, 5, -3, 6, 1, 6, (x, y, z) => (x === 0 || x === -1 || z === 0 || z === -1 ? "#ffd35c" : "#ff8069")).box(-3, 6, -1, 2, 2, 2, "#ffc22e").box(1, 6, -1, 2, 2, 2, "#ffc22e").box(-1, 6, -1, 2, 1, 2, "#ffd35c"); presentModel = new Build().add(v, { size: 0.5, all: true }); }
      g = { g: new THREE.Group(), y: calm ? 1 : 30, v: 0, sq: 0, sv: 0, wait: first ? 1.1 : 0, code: c.code }; g.g.add(presentModel.mesh()); lend.g.add(g.g); gifts.set(c.code, g); }
    g.to = V3(-7.2, 1, STRIP_Z(nF - 1, nF) - 1 - i * 4.6); if (g.x === undefined) { g.x = g.to.x; g.z = g.to.z; } g.i = i;
  });
}

/* ---- asking for space: a balloon goes up with your code on it */

const ballooon = { g: new THREE.Group(), state: "gone", t: 0, pos: V3(), v: V3(), s: 0 }; ballooon.g.add(make.balloon().mesh()); ballooon.g.visible = false; scene.add(ballooon.g);
const balloonHome = () => ground(-0.085, 0.79, 12);

/* ---- a rainbow, laid block by block, when a friend says yes */

const bow = new Cubes(420, { crate: false, glow: 0.35, cast: true }); scene.add(bow.mesh); const RAINBOW = ["#ff5f4c", "#ff9838", "#ffd23f", "#5cc548", "#3d8df5"]; let bowT = -1;
function rainbow(it) {
  if (calm) return; bow.clear(() => true); bowT = 0; const a = over(it).setY(it.y + 3), b = worldOf(comp, 5, 8, 0), N = 44, side = tmpA.copy(b).sub(a).setY(0).normalize().cross(V3(0, 1, 0)).clone();
  for (let i = 0; i <= N; i++) for (let k = 0; k < 5; k++) { const t = i / N, up = Math.sin(t * Math.PI) * (15 - k * 1.05) , x = mix(a.x, b.x, t), z = mix(a.z, b.z, t), y = mix(a.y, b.y, t) + up - k * 0.75, c = bow.add({ color: RAINBOW[k], x: x + side.x * (k - 2) * 0.9, z: z + side.z * (k - 2) * 0.9, y, s: 0 }); if (!c) return; c.bowAt = t; c.hy = y; }
}

/* ---- pointing at a file lights up its crates and draws a trail of cubes to both friends */

const trail = new Cubes(80, { crate: false, glow: 0.6, cast: false }); scene.add(trail.mesh); let lit = null;
function point(name) {
  if (lit === name) return; lit = name; trail.clear(() => true);
  const f = name && core.files().find((x) => x.name === name), who = f ? f.with : name && core.sending()?.name === name ? core.sending().both : [];
  for (const it of homes.values()) { for (const c of it.pile.list) { const on = !name || c.name === name; c.dimTo = on ? 0 : 1; if (name && c.name === name) { c.flash = 0.9; if (!calm) it.pile.hop(c, rand(7, 11), rand(0.22)); } } if (name && who.includes(it.id) && !calm) { it.hopV = it.night > 0.5 ? 0 : 9; } }
  for (const id of who) for (let i = 0; i < 26; i++) trail.add({ color: i % 3 ? colorOf(name) : "#ffffff", id, k: i / 26, s: 0 });
}

/* ---- things that happen */

let mood = { kind: "", until: 0 }; const feel = (kind, sec = 3) => { mood = { kind, until: shared.uTime.value + sec }; };
const at = (it, x = 0, y = 2, z = 0) => worldOf(it, x, y, z);
core.on("send", (s) => { placeStands(); startShip(s); feel("wow", 2); });
core.on("progress", (s) => { const ship = ships[s.copy - 1]; if (!ship.job) startShip(s); ship.job.want = s.part; });
core.on("copied", ({ name, to, copy }) => { const ship = ships[copy - 1], it = homes.get(to); if (ship.job && !calm) { ship.job.want = 1; ship.job.part = Math.max(ship.job.part, 0.97); release(ship, 99); } ship.job = null; ship.back = 0; for (let i = it.pile.list.filter((c) => c.name === name).length; i < boxes(core.files().find((f) => f.name === name)?.size ?? core.sending()?.size ?? 2); i++) putCrate(it, name, i * 0.03); it.hopV = 12; });
core.on("sent", ({ name, with: both }) => { placeStands(); feel("happy", 3); const st = stands.get(name); if (st) { st.sv += 6; st.spin = 6.283; } for (const id of both) { const it = homes.get(id); it.hopV = 13; for (const c of it.pile.list) if (c.name === name) c.flash = 1; } if (st) { const p = st.to.clone().add(dockIt.g.position); dust.puff(p.x, p.y + 5, p.z, { n: 34, color: [colorOf(name), "#ffffff", "#ffd23f"], speed: 11, up: 14, size: 0.6, life: 1.3 }); } });
core.on("off", ({ id }) => { const it = homes.get(id); it.nightTo = 1; it.sinkTo = -3.2; jolt(it, -9); const p = at(it, -4, 6, 3); dust.puff(p.x, p.y, p.z, { n: 16, color: ["#ffdf7a", "#ffffff"], speed: 6, up: 6, size: 0.45 }); feel("wow", 2.4); });
core.on("on", ({ id }) => { const it = homes.get(id); it.nightTo = 0; it.dawn = 0; it.sinkTo = 0; jolt(it, 10); const p = at(it, 0, 11, 0); dust.puff(p.x, p.y, p.z, { n: 40, color: ["#a4bbd2", "#dfe9f2", "#ffffff"], speed: 12, up: 6, size: 0.9, life: 1 }); it.pile.list.forEach((c, i) => it.pile.hop(c, rand(8, 12), 0.7 + (c.x - c.z) * 0.05 + 0.3)); it.hopLater = 1.1; feel("happy", 2.6); });
core.on("give", ({ id, why }) => { const st = strips.find((s) => s.id === id), was = st.rows.length; fillStrip(st); fillSpare(); fillComputer(); if (why) st.shake = 1; if (st.rows.length !== was) { const p = worldOf(lend, st.rows.length * st.pitch, 0.6, st.z); dust.puff(p.x, p.y, p.z, { n: 7, color: ['#b8ea63', '#97d847', '#f3b872'], speed: 6, up: 9, size: 0.5, spread: 2.2 }); } });
core.on("takeback", ({ id }) => { const st = strips.find((s) => s.id === id); fillStrip(st); fillSpare(); fillComputer(); stuff.list.filter((c) => c.id === id).forEach((c, i) => stuff.hop(c, 9, i * 0.03)); });
core.on("code", () => { fillGifts(); fillSpare(); fillComputer(); }); core.on("code-cancel", () => { fillGifts(); fillSpare(); fillComputer(); });
core.on("request", () => { ballooon.state = "up"; ballooon.t = 0; ballooon.g.visible = true; ballooon.pos.copy(worldOf(comp, -2, 6, 4)); ballooon.v.set(0, 0, 0); ballooon.s = calm ? 1 : 0; feel("hope", 9e9); jolt(comp, -5); let n = 0; for (const it of homes.values()) if (it.night < 0.5) it.hopLater = 0.7 + n++ * 0.16; });
core.on("request-cancel", () => { if (ballooon.state !== "gone") { ballooon.state = "away"; ballooon.t = 0; } feel("", 0); });
core.on("gift", ({ id }) => {
  const it = homes.get(id), go = () => { fillHome(it); rainbow(it); it.hopV = 15; jolt(it, 8); jolt(comp, 4); feel("love", 4); const p = over(it); dust.puff(p.x, p.y - 4, p.z, { n: 70, color: RAINBOW, speed: 15, up: 17, size: 0.7, life: 1.5 }); it.pile.list.forEach((c) => it.pile.hop(c, rand(5, 9), rand(0.3))); };
  if (ballooon.state === "up" && !calm) { ballooon.state = "to"; ballooon.t = 0; ballooon.from = ballooon.pos.clone(); ballooon.goal = over(it).add(V3(0, 2, 0)); ballooon.then = go; } else { ballooon.state = "gone"; ballooon.g.visible = false; go(); }
});
core.on("keep", () => layKept()); core.on("free-up", () => layKept()); core.on("delete-original", ({ name }) => { layKept(); const st = stands.get(name), p = st.to.clone().add(dockIt.g.position); dust.puff(p.x + 3, p.y + 1, p.z, { n: 26, color: [colorOf(name), "#ffffff"], speed: 9, up: 10, size: 0.6 }); st.hv = 8; feel("happy", 2); });
core.on("open", ({ name, from }) => { const st = stands.get(name); st.hv = 13; st.spin = 6.283; if (from) homes.get(from).hopV = 11; });
core.on("recolor", () => { for (const it of homes.values()) { fillHome(it); paintFlag(it); } layBridges(); for (const c of stuff.list) stuff.tint(c, groupColor(core.friend(c.id))); fillComputer(); });
core.on("share-from", () => fillComputer());

/* ---- fences you can pull */

const hold = { st: null };
const stripAxis = (st) => { const a = project(worldOf(lend, 0, 1, st.z)), b = project(worldOf(lend, 10, 1, st.z)); return { x: (b.x - a.x) / 10, y: (b.y - a.y) / 10 }; };
const fenceHandlers = {
  start(id, e) { const st = strips.find((s) => s.id === id); hold.st = st; st.hold = { x: e.clientX, y: e.clientY, rows: st.rows.length, at: st.rows.length, pitch: st.pitch }; jolt(lend, -1.5); },
  move(e) { const st = hold.st; if (!st) return; const a = stripAxis(st), d = (e.clientX - st.hold.x) * a.x + (e.clientY - st.hold.y) * a.y, rows = st.hold.rows + d / (a.x * a.x + a.y * a.y) / st.hold.pitch; st.hold.at = rows; const f = core.friend(st.id), want = Math.round(rows) * core.STEP; if (want !== f.gets || Math.abs(rows - st.rows.length) > 1.2) { const was = f.gets; const { size, why } = core.give(st.id, Math.max(0, want)); st.why = why; if (size === was && !why) return; } else st.why = ""; },
  end() { if (hold.st) { hold.st.hold = null; hold.st.why = ""; hold.st = null; } },
};

/* ---- the mouse */

const mouse = { x: -1, y: -1, nx: 0, ny: 0, in: false, world: V3() };
addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = (e.clientX / W) * 2 - 1; mouse.ny = 1 - (e.clientY / H) * 2; mouse.in = true; if (hold.st) fenceHandlers.move(e); else if (turn.drag) { turn.yaw = clamp(turn.drag.yaw - (e.clientX - turn.drag.x) * 0.0016, -0.34, 0.34); turn.pitch = clamp(turn.drag.pitch + (e.clientY - turn.drag.y) * 0.0009, -0.12, 0.2); } });
document.documentElement.addEventListener("pointerleave", () => { mouse.in = false; });
addEventListener("pointerdown", (e) => { if (e.button || e.target.closest("[data-solid]")) return; if (e.target === canvas) canvas.setPointerCapture(e.pointerId); turn.drag = { x: e.clientX, y: e.clientY, yaw: turn.yaw, pitch: turn.pitch }; const p = ground(mouse.nx, mouse.ny, 1, camera); ripple(p.x, p.z, 1.1); if (!calm) { const q = ground(mouse.nx, mouse.ny, SEA, camera); water.drop(q.x, q.z, 1.1); } document.body.classList.add("turning"); });
for (const what of ["pointerup", "pointercancel", "blur"]) addEventListener(what, () => { turn.drag = null; fenceHandlers.end(); document.body.classList.remove("turning"); });

/* ---- size */

const pv = V3(); function project(p) { pv.copy(p).project(camera); return { x: (pv.x + 1) / 2 * W, y: (1 - pv.y) / 2 * H }; }
function fit() {
  W = innerWidth; H = innerHeight; const aspect = W / H; VIEW = Math.max(84, 133 / aspect); unit = H / VIEW;
  const ratio = Math.min(sharp, devicePixelRatio || 1); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); water.uRes.value.set(W * ratio, H * ratio);
  for (const c of [camera, still]) { c.aspect = aspect; c.updateProjectionMatrix(); } aim(still, 0, 0); aim(camera, turn.yaw, turn.pitch);
  for (const it of isles) { const p = ground(it.nx, it.ny, it.y); it.g.position.copy(p); if (it.day) { it.day.value.y = (p.x - p.z) * R2; it.day.value.z = 12; it.day.value.w = 1; } }
  for (const s of ships) { s.home.copy(ground(s.park[0], s.park[1], HANGAR)); if (!s.placed) { s.pos.copy(s.home); s.placed = true; } }
  ballooon.home = null; for (const c of clouds) c.at = ground(c.nx, c.ny, c.y);
}
addEventListener("resize", fit); fit();

/* ---- every frame */

const M = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const spring = (o, k, v, to, stiff, damp, dt) => { o[v] += ((to - o[k]) * stiff - o[v] * damp) * dt; o[k] += o[v] * dt; };
let T = 0, last = 0, ui, foamT = 0;
function step(dt, now) {
  T += dt; tickShared(dt); const t = shared.uTime.value;
  seaBuild.value = calm ? 1 : clamp(T / 1.5);
  // camera
  if (!turn.drag) { spring(turn, "yaw", "vy", 0, 26, 8, dt); spring(turn, "pitch", "vp", 0, 26, 8, dt); } else turn.vy = turn.vp = 0;
  turn.look = mix(turn.look, mouse.in && !calm && !hold.st ? mouse.nx * 0.018 : 0, 1 - Math.exp(-dt * 3)); const arrive = calm ? 0 : (1 - smooth(0, 2.1, T)) ** 2; aim(camera, turn.yaw + turn.look - arrive * 0.5, turn.pitch + arrive * 0.12);
  // the ground bulges up under the mouse
  const cur = shared.uCursor.value; if (mouse.in) { const p = ground(mouse.nx, mouse.ny, 1, camera); cur.x = mix(cur.x, p.x, 1 - Math.exp(-dt * 22)); cur.z = mix(cur.z, p.z, 1 - Math.exp(-dt * 22)); } cur.w = mix(cur.w, mouse.in && !calm && !hold.st ? 1 : 0, 1 - Math.exp(-dt * 8));
  { const c = water.touch, p = mouse.in ? ground(mouse.nx, mouse.ny, SEA, camera) : c, k = 1 - Math.exp(-dt * 14); c.x = mix(c.x, p.x, k); c.z = mix(c.z, p.z, k); c.w = mix(c.w, mouse.in && !calm ? 1 : 0, 1 - Math.exp(-dt * 5)); water.tick(dt); }
  for (const it of isles) {
    it.build.value = calm ? 1 : clamp((T - it.delay) / 1.55);
    spring(it, "sink", "sv", it.sinkTo, 46, 6.5, dt); it.g.position.y = it.y + it.sink + (calm ? 0 : Math.sin(t * 0.8 + it.at) * it.bob * smooth(1.5, 3, T));
    if (it.id) stepHome(it, dt, t);
  }
  stepComputer(dt, t); stepDock(dt, t); stepLend(dt, t); stepShips(dt, t); stepSky(dt, t); stepRain(dt, t); stepBridges(); stepBow(dt); stepTrail(dt, t); stepBalloon(dt, t);
  stacks.update(dt, comp.g.position); kept.update(dt, dockIt.g.position); land.update(dt, lend.g.position); stuff.update(dt); spareCubes.update(dt); planks.update(dt); bow.update(dt); trail.update(dt);
  for (const it of homes.values()) { it.pile.update(dt); it.posts.update(dt); it.flag.update(dt); } for (const s of ships) s.cargo.update(dt);
  dust.update(dt);
}
function stepHome(it, dt, t) {
  if (it.nightTo !== undefined && it.night !== it.nightTo) { it.night = it.nightTo > it.night ? Math.min(1, it.night + dt / (calm ? 0.01 : 1.3)) : Math.max(0, it.night - dt / (calm ? 0.01 : 1.9)); } const n = it.night, e = n * n * (3 - 2 * n); it.day.value.x = e;
  it.cl = mix(it.cl ?? n, it.nightTo === 0 ? 0 : n, 1 - Math.exp(-dt * 5)); const cs = Math.max(0.001, it.cl); it.cloud.visible = cs > 0.02; it.cloud.scale.set(cs, cs * (1 + Math.sin(t * 2.3) * 0.03), cs); it.cloud.position.set(-3 + Math.sin(t * 0.5) * 0.8, 14.5 + Math.sin(t * 1.1) * 0.35, 2.4);
  it.moon.visible = n > 0.3; it.moon.position.set(5, mix(2, 11.5, smooth(0.3, 1, n)), -7); it.moon.scale.setScalar(smooth(0.3, 0.8, n) * 0.85); it.moon.rotation.z = Math.sin(t * 0.7) * 0.12;
  if (it.dawn !== undefined) { it.dawn += dt; const k = clamp(it.dawn / 2.8); it.sun.visible = !calm && k < 1; const a = k * Math.PI; it.sun.position.set(-Math.cos(a) * 8.5 - 4, 2 + Math.sin(a) * 9, Math.cos(a) * 8.5 - 4); it.sun.scale.setScalar(Math.min(smooth(0, 0.12, k), 1 - smooth(0.82, 1, k)) * 1.15); it.sun.rotation.z = -it.dawn * 1.6; if (k >= 1) it.dawn = undefined; }
  if (it.hopLater > 0 && (it.hopLater -= dt) <= 0) it.hopV = 14;
  it.hopV -= 44 * dt; it.hopY += it.hopV * dt; if (it.hopY < 0) { it.hopY = 0; it.hopV = it.hopV < -6 ? -it.hopV * 0.35 : 0; }
  const asleep = smooth(0.4, 1, n), b = worldOf(it, it.buddy.position.x, 0, it.buddy.position.z), want = mouse.in && asleep < 0.5 ? Math.atan2(cur().x - b.x, cur().z - b.z) : Math.PI / 4; it.yaw = mix(it.yaw, clamp(want, Math.PI / 4 - 1, Math.PI / 4 + 1), 1 - Math.exp(-dt * 5));
  it.buddy.rotation.set(asleep * -0.0, it.yaw, asleep * 0.12); it.buddy.position.y = 1 + it.hopY; const breathe = Math.sin(t * (asleep ? 1.6 : 3.4) + it.at) * (asleep ? 0.05 : 0.03), sq = clamp(-it.hopV * 0.012, -0.15, 0.18); it.buddy.scale.set(1 + sq * 0.6 + asleep * 0.12, 1 - sq + breathe - asleep * 0.35, 1 + sq * 0.6 + asleep * 0.12);
  if (!calm && (!asleep) && Math.random() < dt * 0.12) it.hopV = 7;
  if (it.sails) { it.spin = (it.spin ?? 1.4) + ((1 - e) * 1.5 - (it.spin ?? 1.4)) * dt * 1.2; it.sails.rotation.z -= calm ? 0 : it.spin * dt; }
  const grown = clamp((T - 1.1 - it.i * 0.05) / 0.5), droop = e; it.flag.list.forEach((q) => { if (q.pole) { q.s = calm ? 1 : grown; } else { const x = q.ix * 0.52 + 0.35, amp = (0.12 + q.ix * 0.07) * (1 - droop); q.x = it.roof.x + x * (1 - droop * 0.55) * R2; q.z = it.roof.z - x * (1 - droop * 0.55) * R2; const s = Math.sin(t * 5 - q.ix * 0.85 + it.at) * amp; q.x += s * R2; q.z += s * R2; q.y = it.roof.y + 2.3 + q.iy * 0.52 - q.ix * (0.04 + droop * 0.36) + Math.cos(t * 5 - q.ix * 0.85) * amp * 0.25; q.s = 0.55 * (calm ? 1 : grown); q.ry = Math.PI / 4; } q.dirty = true; });
}
const cur = () => shared.uCursor.value;
let wobble = 0, wobV = 0, poke = 0;
function stepComputer(dt, t) {
  wobV += (-wobble * 38 - wobV * 2.2) * dt; wobble += wobV * dt; const live = T > 2.4 && !calm;
  if (live) for (const c of towerCrates) { if (c.state !== "rest" && c.state !== "wait-hop") continue; const k = (c.l / 12) ** 1.8 * 2.2, sway = Math.sin(t * 1.25) * 0.24 + Math.sin(t * 2.9 + 1) * 0.06 + wobble; c.x = c.bx - k * (0.75 + sway); c.z = c.bz + k * (0.5 + sway * 0.55); c.rz = k * (0.035 + sway * 0.06); c.dirty = true; }
  // a crate at the very top that slips off now and then
  if (live && (poke += dt) > 7.5) { poke = 0; const c = towerCrates[towerCrates.length - 1 - Math.floor(rand(3))]; const p = worldOf(comp, c.x, c.y, c.z), k = stacks.add({ color: "#fff", x: c.x, y: c.y + BIG, z: c.z }); if (k) { k.color.copy(c.color); stacks.fresh = true; stacks.tumble(k, -6, 9, 7); k.splash = splashAt(comp); wobV += 1.6; } }
  screenPlane.visible = comp.build.value > 0.7; drops.count = dropList.length; const b = smooth(1.2, 2, T);
  dropList.forEach((d, i) => { const k = calm ? d.t : (d.t + t * 0.62) % 1, fall = k * k * (lip.y + comp.g.position.y - SEA + 2), s = d.s * b * Math.min(1, k * 6 + 0.3); M.makeScale(s, s * (1 + k * 1.5), s); M.setPosition(comp.g.position.x + lip.x + d.x * (1 + k * 0.35), comp.g.position.y + lip.y - fall, comp.g.position.z + lip.z + d.z + k * 1.5); drops.setMatrixAt(i, M); }); drops.instanceMatrix.needsUpdate = true;
  water.foam[0].set(comp.g.position.x + lip.x, b * 4.2, comp.g.position.z + lip.z + 1.6); if (!calm && b > 0.9 && (foamT += dt) > 0.09) { foamT = 0; dust.puff(water.foam[0].x, SEA + 1, water.foam[0].z, { n: 2, color: ["#fff", "#d8fbfa"], speed: 4, up: 8, size: 0.7, fall: 22, spread: 1.8 }); }
  const kind = t < mood.until ? mood.kind : core.computer().disks.some((d) => d.full) ? "worry" : "", ship = ships.find((s) => s.job), eye = ship ? project(ship.pos) : mouse.in ? mouse : { x: W * 0.55, y: H * 0.6 }, me = project(worldOf(comp, compModel.screen.x, compModel.screen.y, compModel.screen.z)); face.draw(kind, clamp((eye.x - me.x) / 420, -1, 1), clamp((eye.y - me.y) / 320, -1, 1), t, dt);
}
function stepDock(dt, t) {
  plus.at ??= spare.clone(); plus.at.lerp(spare, 1 - Math.exp(-dt * 7)); plus.position.copy(plus.at); plus.over = mix(plus.over ?? 0, plus.hot ? 1 : 0, 1 - Math.exp(-dt * 10)); plus.scale.setScalar(standScale); plus.art.position.y = 2.5 + plus.over * 0.8 + (calm ? 0 : Math.sin(t * 1.9) * 0.12 + 0.12); plus.art.rotation.y = Math.PI / 4 + (calm ? 0 : Math.sin(t * 0.8) * 0.2) + plus.over * Math.sin(t * 6) * 0.15;
  for (const st of stands.values()) {
    if (st.wait > 0) { st.wait -= dt; st.g.scale.setScalar(0.001); continue; }
    if (st.from) { st.t += dt / 0.62; const k = Math.min(1, st.t), e = k * k * (3 - 2 * k); st.pos.lerpVectors(st.from, st.to, e); st.pos.y += Math.sin(k * Math.PI) * 9; st.s = 0.35 + 0.65 * e; st.sv = 0; st.art.rotation.y = Math.PI / 4 + (1 - e) * 9; if (k >= 1) { st.from = null; st.sv = -5; const p = st.to.clone().add(dockIt.g.position); ripple(p.x, p.z, 1.2); dust.puff(p.x, p.y, p.z, { n: 14, color: ["#ffeab6", "#fff"], speed: 9, up: 5 }); } }
    else { spring(st, "s", "sv", standScale, 190, 13, dt); st.pos.lerp(st.to, 1 - Math.exp(-dt * 7)); }
    st.hv -= 50 * dt; st.hop += st.hv * dt; if (st.hop < 0) { st.hop = 0; st.hv = st.hv < -7 ? -st.hv * 0.35 : 0; }
    st.spin = st.spin > 0.01 ? st.spin * Math.exp(-dt * 3.2) : 0; const hot = lit === st.name; st.tilt = mix(st.tilt, hot ? 1 : 0, 1 - Math.exp(-dt * 9)); const s = core.sending(), busy = s?.name === st.name;
    st.g.position.copy(st.pos); st.g.scale.setScalar(Math.max(0.001, st.s)); st.art.position.y = 1.35 + st.hop + st.tilt * 0.9 + (calm ? 0 : Math.sin(t * 1.7 + st.i) * 0.14 + 0.14); const face = mouse.in && !calm ? clamp((mouse.x - project(worldOf(dockIt, st.pos.x, 3, st.pos.z)).x) / 500, -0.5, 0.5) : 0; if (!st.from) st.art.rotation.y = Math.PI / 4 + st.spin + face * 0.8 + (calm ? 0 : Math.sin(t * 0.9 + st.i * 1.3) * 0.16); st.art.scale.setScalar(1 + st.tilt * 0.14);
  }
}
function stepLend(dt, t) {
  for (const st of strips) {
    const rows = st.rows.length, to = (st.hold ? clamp(st.hold.at, rows - 0.6, rows + 0.6) : rows) * st.pitch + 0.45; spring(st, "x", "v", to, 340, 22, dt); st.shake = Math.max(0, st.shake - dt * 2.6);
    st.fence.position.set(st.x + Math.sin(t * 60) * st.shake * 0.22, 1, st.z); st.hot = mix(st.hot, st.hold || st.over ? 1 : 0, 1 - Math.exp(-dt * 12)); st.fence.rotation.z = clamp(-st.v * 0.012, -0.3, 0.3); st.arrow.position.set(st.hot * 0.3 * Math.sin(t * 9), 3.4 + (calm ? 0 : Math.sin(t * 2.2 + st.i * 1.1) * 0.22) - (st.hold ? 0.7 : 0), 0); st.arrow.scale.setScalar(1 + st.hot * 0.22);
    st.hopV -= 44 * dt; st.hopY += st.hopV * dt; if (st.hopY < 0) { st.hopY = 0; st.hopV = 0; if (Math.abs(st.v) > 6) st.hopV = 8; else if (!calm && Math.random() < dt * 0.1) st.hopV = 6; } st.buddy.position.y = 1 + st.hopY; const sq = clamp(-st.hopV * 0.012, -0.15, 0.18); st.buddy.scale.set(1.15 + sq * 0.6, 1.15 - sq + Math.sin(t * 3 + st.i) * 0.03, 1.15 + sq * 0.6);
  }
  for (const g of gifts.values()) { if (g.wait > 0) { g.wait -= dt; g.g.visible = false; continue; } g.g.visible = true; g.v -= 62 * dt; g.y += g.v * dt; if (g.y < 1) { if (g.v < -8) { const p = worldOf(lend, g.x, 1, g.z); ripple(p.x, p.z, 1); dust.puff(p.x, p.y, p.z, { n: 14, color: ["#b8ea63", "#fff"], speed: 9, up: 5 }); } g.sv -= Math.min(9, -g.v * 0.3); g.v = g.v < -8 ? -g.v * 0.3 : 0; g.y = 1; } g.sv += (-g.sq * 300 - g.sv * 13) * dt; g.sq = clamp(g.sq + g.sv * dt, -0.5, 0.5); g.x = mix(g.x, g.to.x, 1 - Math.exp(-dt * 8)); g.z = mix(g.z, g.to.z, 1 - Math.exp(-dt * 8)); g.g.position.set(g.x, g.y, g.z); g.g.scale.set(1 - g.sq * 0.5, 1 + g.sq, 1 - g.sq * 0.5); g.g.rotation.z = calm ? 0 : Math.max(0, Math.sin(t * 1.3 + g.i) - 0.92) * Math.sin(t * 30) * 1.4; }
}
function stepShips(dt, t) {
  for (const s of ships) {
    s.s = calm ? 1 : mix(s.s, T > 1.1 + s.i * 0.15 ? 1 : 0, 1 - Math.exp(-dt * 6)); let to;
    if (s.job && !calm) {
      const job = s.job; job.part = Math.max(job.part, mix(job.part, job.want, 1 - Math.exp(-dt * 8))); to = shipPath(s, job.part); if (job.part > 0.7) release(s, Math.floor(((job.part - 0.7) / 0.27) * job.n));
    } else to = s.home.clone();
    const gap = tmpA.copy(to).sub(s.pos), stiff = s.job ? 60 : 3.2, damp = s.job ? 14 : 3.4; s.vel.addScaledVector(gap, stiff * dt).multiplyScalar(Math.exp(-damp * dt)); if (!s.job && s.vel.length() > 34) s.vel.setLength(34); s.pos.addScaledVector(s.vel, dt);
    const fast = Math.hypot(s.vel.x, s.vel.z), want = fast > 3 ? Math.atan2(-s.vel.z, s.vel.x) : s.yaw; let d = ((want - s.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; s.yaw += d * (1 - Math.exp(-dt * (fast > 3 ? 4.5 : 0))); if (fast <= 3 && !s.job) { const r = ((0.75 - s.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; s.yaw += r * (1 - Math.exp(-dt * 1.4)); }
    s.bank = mix(s.bank, clamp(d * fast * 0.03, -0.35, 0.35), 1 - Math.exp(-dt * 4)); s.pitch = mix(s.pitch, clamp(s.vel.y * 0.018, -0.25, 0.25), 1 - Math.exp(-dt * 4));
    s.g.position.copy(s.pos); s.g.position.y += calm ? 0 : Math.sin(t * 1.4 + s.i * 2) * 0.4; s.g.rotation.set(s.bank, s.yaw, s.pitch + (calm ? 0 : Math.sin(t * 1.1 + s.i) * 0.02), "YXZ"); s.g.scale.setScalar(Math.max(0.001, s.s));
    s.spin += dt * (5 + fast * 1.3); for (const p of s.props) p.rotation.x = calm ? 0 : s.spin;
    if (fast > 7 && !calm) { s.wake += dt * fast; while (s.wake > 0.62) { s.wake -= 0.62; const back = V3(-6.5, -2.6, rand(-3, 3)).applyAxisAngle(V3(0, 1, 0), s.yaw).add(s.pos); dust.puff(back.x, back.y, back.z, { n: 1, color: s.job ? ["#ffffff", colorOf(s.job.name), "#d8fbfa"] : ["#ffffff", "#d8fbfa"], speed: 1.2, up: 1.5, size: 0.95, life: 1.35, fall: 2.5, spread: 0.7 }); } }
  }
}
function stepSky(dt, t) {
  for (const c of clouds) { const drift = calm ? 0 : Math.sin(t * 0.05 + c.i * 1.9) * 9; c.m.position.set(c.at.x + drift * R2, c.y + Math.sin(t * 0.4 + c.i) * 0.5, c.at.z - drift * R2); }
  for (const b of birds) { const a = t * 0.24 - b.i * 0.13, r = 34 + (b.i % 2) * 2.5, cx = 3 + Math.cos(a) * r, cz = 2 + Math.sin(a) * r * 0.72; b.g.position.set(cx, 17 + Math.sin(t * 0.7 + b.i) * 1.5 + b.i * 0.4, cz); b.g.rotation.y = Math.atan2(-Math.sin(a) * r, Math.cos(a) * r * 0.72); const f = Math.sin(t * 8 + b.i * 1.4) * 0.7 * (Math.sin(t * 0.9 + b.i) > -0.3 ? 1 : 0.15); b.l.rotation.z = f; b.r.rotation.z = -f; b.g.visible = !calm && T > 2.2; }
  whaleT += dt; if (whaleT > 0 && !calm) { // someone lives down there
    if (!whale.visible) { whale.visible = true; const [nx, ny] = [[0.0, 0.0], [0.9, -0.9], [-0.1, 0.5]][whale.n = ((whale.n ?? -1) + 1) % 3]; whaleAt = ground(nx, ny, SEA); whale.wet = 0; }
    const k = whaleT / 5.2, a = (k * 1.5 - 0.25) * Math.PI, up = Math.sin(clamp(k) * Math.PI); whale.position.set(whaleAt.x + (k - 0.5) * 17, SEA - 7.5 + up * 9.4, whaleAt.z - (k - 0.5) * 17); whale.rotation.set(0, Math.PI / 4, clamp(Math.cos(clamp(k) * Math.PI) * 0.62, -0.62, 0.62), "YXZ");
    const spots = [0.2, 0.5, 0.86]; if (whale.wet < 3 && k > spots[whale.wet]) { if (whale.wet === 1) for (let i = 0; i < 3; i++) dust.puff(whale.position.x + 2, whale.position.y + 5, whale.position.z - 2, { n: 12, color: ["#fff", "#d8fbfa"], speed: 2.5 + i, up: 13 + i * 5, size: 0.8, life: 1.1, fall: 26 }); else { water.drop(whale.position.x, whale.position.z, 1.1); dust.splash(whale.position.x + (whale.wet ? 5 : 0), whale.position.z - (whale.wet ? 5 : 0), 26); } whale.wet++; }
    if (k > 1) { whale.visible = false; whaleT = -rand(16, 26); } }
  for (const b of boats) { const a = calm ? b.i * 3 + 1 : t * 0.045 + b.i * 3.3, p = b.i ? ground(-0.02 + Math.sin(a) * 0.1, 0.55 + Math.cos(a) * 0.12, SEA) : ground(0.16 + Math.sin(a) * 0.12, -0.12 + Math.cos(a) * 0.08, SEA); b.m.position.set(p.x, SEA - 0.4 + Math.sin(t * 0.9 + b.i) * 0.6, p.z); b.m.rotation.set(Math.sin(t * 1.1 + b.i) * 0.07, a + (b.i ? 0.6 : 0), Math.sin(t * 0.8) * 0.05); b.m.scale.setScalar(smooth(1.2, 2, calm ? 9 : T)); }
}
function stepRain(dt, t) {
  let n = 0; for (const it of homes.values()) { if (it.cl < 0.1) continue; for (let i = 0; i < 56 && n < 240; i++) { const k = calm ? hash(i, 5) : (hash(i, 5) + t * (1.1 + hash(i, 6) * 0.3)) % 1, a = hash(i, 7) * 6.283, r = Math.sqrt(hash(i, 8)) * 5.6, s = it.cl; M.makeScale(s, s, s); M.setPosition(it.g.position.x - 3 + Math.cos(a) * r * 1.2, it.g.position.y + 13.4 - k * 12.6, it.g.position.z + 2.4 + Math.sin(a) * r); rain.setMatrixAt(n++, M); } } rain.count = n; rain.instanceMatrix.needsUpdate = true;
}
function stepBridges() {
  for (const { a, b, list } of bridges) {
    const A = a.g.position, B = b.g.position, dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, reach = (u, w) => 1 / Math.sqrt((u / 11.6) ** 2 + (w / 8.3) ** 2), ra = reach((ux - uz) * R2, (ux + uz) * R2), x0 = A.x + ux * ra, z0 = A.z + uz * ra, x1 = B.x - ux * ra, z1 = B.z - uz * ra, yaw = Math.atan2(-uz, ux), grown = calm ? 1 : clamp((T - 1.5) / 0.6);
    list.forEach((c, i) => { const q = c.q ?? i, k = (q + 0.5) / 15, side = c.side ?? 0; c.x = mix(x0, x1, k) - uz * side * 0.95; c.z = mix(z0, z1, k) + ux * side * 0.95; c.y = mix(A.y, B.y, k) + 0.7 - Math.sin(k * Math.PI) * 1.8 + (side ? 0.25 : 0) + (calm ? 0 : Math.sin(shared.uTime.value * 2 + q * 0.5) * 0.08); c.ry = yaw; c.s = clamp(grown * 2.4 - Math.abs(k - 0.5) * 2); c.wx1 = side ? 0.25 : (Math.hypot(x1 - x0, z1 - z0) / 15) * 0.82; c.dirty = true; });
  }
}
function stepBow(dt) {
  if (bowT < 0) return; bowT += dt; if (bowT > 4.6) { bowT = -1; bow.clear(() => true); return; }
  for (const c of bow.list) { const a = clamp((bowT - c.bowAt * 1.1) / 0.28), z = clamp((bowT - 3.1 - c.bowAt * 0.9) / 0.35); c.s = (a < 1 ? a * (1.7 - 0.7 * a) : 1) * (1 - z) * 0.98; c.y = c.hy + (1 - a) * 3 - z * z * 9 + Math.sin(bowT * 5 - c.bowAt * 9) * 0.18; c.ry = (1 - a) * 2; c.dirty = true; }
}
function stepTrail(dt, t) {
  if (!lit || !trail.list.length) return; const st = stands.get(lit); if (!st) return; const a = worldOf(dockIt, st.pos.x, st.pos.y + 5, st.pos.z);
  for (const c of trail.list) { const it = homes.get(c.id), b = worldOf(it, PLOT.x + 3.5, 1 + Math.min(it.levels ?? 4, 6) * CRATE * 0.9, PLOT.z + 3.5), k = calm ? c.k : (c.k + t * 0.24) % 1; c.x = mix(a.x, b.x, k); c.z = mix(a.z, b.z, k); c.y = mix(a.y, b.y, k) + Math.sin(k * Math.PI) * 12; c.sIn = mix(c.sIn ?? 0, 1, 1 - Math.exp(-dt * 9)); c.s = 0.78 * c.sIn * Math.min(1, k * 8, (1 - k) * 8); c.rx = c.ry = t * 2 + c.k * 9; c.dirty = true; }
}
function stepBalloon(dt, t) {
  const b = ballooon; if (b.state === "gone") return; b.t += dt; const home = (b.home ??= balloonHome()).clone().add(tmpB.set(Math.sin(t * 0.7) * 0.5, Math.sin(t * 1.2) * 0.5, 0));
  if (b.state === "up") { b.s = calm ? 1 : mix(b.s, 1, 1 - Math.exp(-dt * 5)); if (calm) b.pos.copy(home); else { b.v.addScaledVector(tmpA.copy(home).sub(b.pos), 16 * dt).multiplyScalar(Math.exp(-4.6 * dt)); b.pos.addScaledVector(b.v, dt); } }
  if (b.state === "to") { const k = Math.min(1, b.t / 1.05), e = k * k * (3 - 2 * k); b.pos.lerpVectors(b.from, b.goal, e); b.pos.y += Math.sin(k * Math.PI) * 6; if (Math.random() < dt * 40) dust.puff(b.pos.x, b.pos.y - 6, b.pos.z, { n: 1, color: ["#fff", "#ffc22e", "#ff6a55"], speed: 1, up: 1, size: 0.8, fall: 3 }); if (k >= 1) { dust.puff(b.pos.x, b.pos.y, b.pos.z, { n: 60, color: ["#ff6a55", "#fff4dd", "#ffc22e"], speed: 17, up: 10, size: 1, life: 1.2 }); b.state = "gone"; b.g.visible = false; b.then?.(); b.then = null; } }
  if (b.state === "away") { b.v.y += 30 * dt; b.pos.addScaledVector(b.v, dt); b.s = calm ? 0 : Math.max(0, 1 - b.t / 1.1); if (b.s <= 0.02) { b.state = "gone"; b.g.visible = false; } }
  b.g.position.copy(b.pos); b.g.scale.setScalar(Math.max(0.001, b.s)); b.g.rotation.set(calm ? 0 : Math.sin(t * 0.9) * 0.04, t * 0.25, calm ? 0 : Math.cos(t * 0.8) * 0.04);
}

/* ---- begin */

fillComputer(true); placeStands(true); for (const it of homes.values()) { fillHome(it, true); paintFlag(it); } strips.forEach((s) => { fillStrip(s, true); s.x = calm ? s.rows.length * CELL + 0.45 : 0; }); fillSpare(true); fillGifts(true); layBridges();
{ const s = core.sending(); if (s) startShip(s, true); }

ui = startUI({ core, project, worldOf, comp, dockIt, lend, mail, homes, stands, strips, gifts, ships, ballooon, screen: compModel.screen, YARD, TOWER, PLOT, CRATE, CELL, BIG, colorOf, GROUP: make.GROUP, point, fence: fenceHandlers, levels, spareStand: () => plus.at ?? spare, plus, unit: () => unit, stripShake: (id) => { strips.find((s) => s.id === id).shake = 1; }, calm, poke: () => { wobV += 3.2; }, pet: (id) => { const it = homes.get(id); if (it.night < 0.5) it.hopV = 13; const p = at(it, 0, 1, 0); ripple(p.x, p.z, 1.3); it.pile.list.forEach((c) => it.pile.hop(c, rand(5, 9), rand(0.2))); }, clock: () => T });
renderer.setAnimationLoop(null);
function frame(now) {
  requestAnimationFrame(frame); const real = (now - last) / 1000 || 0.016, dt = Math.min(0.045, real); last = now;
  if (T > 5 && real < 0.3) { slow = clamp(slow + (real > 0.021 ? 1 : -1.5), 0, 150); if (slow >= 150 && sharp > 1.25) { slow = 0; sharp -= 0.35; fit(); } }
  step(dt, now); renderer.render(scene, camera); ui.track(); }
document.addEventListener("visibilitychange", () => { last = performance.now(); });
renderer.compileAsync(scene, camera).then(() => { renderer.render(scene, camera); last = performance.now(); requestAnimationFrame(frame); });
window.world = { step, whale: () => { whaleT = 0; }, draw: () => { renderer.render(scene, camera); ui.track(); }, scene, camera, sun, homes, ships, strips, renderer, turn, mouse };
