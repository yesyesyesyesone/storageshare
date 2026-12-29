// Squishy friends that eat your files. Everything shown here comes from core, and every move starts from a core event.
import * as THREE from "three";
import { Creature, Spring, clamp, lerp, ease, bump } from "./creature.js";
import { ORDER, FAMILY, YOU, PLUG } from "./cast.js";
import * as Set3 from "./set.js";
import { snack, thing, crumbsOf, geo, snackMat } from "./snacks.js";
import { hud } from "./hud.js";

const { gb } = core, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), canvas = document.getElementById("world");
document.body.classList.add("opening");
await Promise.all([document.fonts.load("20px Lilita"), document.fonts.load("700 15px Schibsted")]);

const world = Set3.stage(canvas), { renderer, scene, camera, spots } = world; Creature.prototype.camera = camera;
const crumbs = new Set3.Crumbs(scene), all = [], state = { hover: null, holding: null, drag: null };
const room = (g) => clamp(1.7 * (Math.cbrt(g / 165) - 1), -0.5, 0.62), small = (g) => clamp(1.9 * (Math.cbrt(Math.max(g, 1) / 62) - 1), -0.55, 1.05); // belly size from gigabytes

/* ---- who's on stage */
const make = (kind, skin, o) => { const c = new Creature(kind, skin, o); all.push(c); return c; };
const you = make("big", YOU, { size: 1.64 }); scene.add(you.group);
const plugs = core.computer().disks.slice(1).map(() => { const c = make("usb", PLUG, { size: 1.18 }); scene.add(c.group); return c; });
const SEAT = 1.64, pals = {}, minis = {}, seats = [];
const saw = Set3.seesaw(5.7), tray = Set3.carton(), spoon = Set3.spoon(), rug = Set3.blanket(6.6, 4.9, spots), board = Set3.sign(); scene.add(saw.group, tray.group, spoon.group, rug, board.group); board.group.visible = false;
core.groups().forEach((g) => {
  const s = Set3.sofa(g.friends.length, SEAT); s.id = g.id; seats.push(s); scene.add(s.group);
  g.friends.forEach((f, i) => { const kind = ORDER[core.friends().findIndex((x) => x.id === f.id) % 4], c = make(kind, FAMILY[g.color].skins[i % 4], { size: 1.0 }); Object.assign(c, { id: f.id, sofa: s, pad: s.pads[i], at: i }); scene.add(c.group); pals[f.id] = c;
    const m = make(kind, FAMILY[g.color].skins[i % 4], { size: 0.56, mini: true }); m.id = f.id; saw.arm.add(m.group); minis[f.id] = m; });
});
const friendIds = Object.keys(pals), eaten = {}; for (const id of friendIds) eaten[id] = new Map();

// the lead that plugs the USB drive into you
const lead = new THREE.Mesh(new THREE.BufferGeometry(), Set3.vinyl("#f4478f", { roughness: 0.35 })); lead.castShadow = lead.receiveShadow = true; const plugEnd = new THREE.Group();
{ const a = Set3.solid(new THREE.Mesh(Set3.rbox(0.42, 0.34, 0.34, 0.09), lead.material)), b = Set3.solid(new THREE.Mesh(Set3.rbox(0.26, 0.2, 0.22, 0.03), Set3.vinyl("#fff3dc", { metalness: 0.3, roughness: 0.25 }))); b.position.x = -0.3; plugEnd.add(a, b); scene.add(lead, plugEnd); }

/* ---- where everything stands: picked as spots on the screen, then dropped onto the floor */
const ray = new THREE.Raycaster(), flat = new THREE.Plane(V(0, 1, 0), 0), glassPane = new THREE.Plane(), ndc = new THREE.Vector2(); let W = 1, H = 1;
const spot = (x, y, out = V()) => { ray.setFromCamera(ndc.set(x, y), camera); return ray.ray.intersectPlane(flat, out); };
const place = {};
function arrange() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(W, H, false);
  const A = W / H, tilt = 0.43, half = Math.max(5, 7.75 / A), D = 27; camera.aspect = A; camera.fov = (Math.atan(half / D) * 360) / Math.PI; camera.position.set(0, 1 + Math.sin(tilt) * D, Math.cos(tilt) * D); camera.lookAt(0, 1, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); place.cam = camera.position.clone();
  you.group.position.copy(spot(-0.645, 0.205)); you.group.rotation.y = 0.1;
  plugs.forEach((c, i) => { c.group.position.copy(spot(-0.25 + i * 0.12, 0.09)); c.group.rotation.y = 0.02; });
  let x = 0.948 - seats.reduce((sum, k) => sum + (k.W * 0.98) / (half * A) + 0.008, -0.008); 
  seats.forEach((s) => { const w = (s.W * 0.98) / (half * A); s.group.position.copy(spot(x + w / 2, 0.165)); s.group.position.y = 0; s.group.rotation.y = -0.05 * (x + w / 2); x += w + 0.008; s.group.updateMatrixWorld(true); });
  for (const id of friendIds) { const c = pals[id], p = c.pad.position.clone().setY(0).applyMatrix4(c.sofa.group.matrixWorld); c.group.position.set(p.x, 0, p.z + 0.09); c.group.rotation.y = c.sofa.group.rotation.y; c.base = c.sofa.top; }
  rug.position.copy(spot(-0.6, -0.595)); rug.rotation.y = 0.05; spoon.group.position.copy(spot(-0.12, -0.62)); spoon.group.rotation.y = 0.32; saw.group.position.copy(spot(0.47, -0.5)); saw.group.rotation.y = -0.04; tray.group.position.copy(spot(0.765, -0.86)); tray.group.rotation.y = -0.1;
  board.home = spot(-0.25, 0.09).add(V(0.1, 3.6, 0.1)); lay(true); glassPane.setFromNormalAndCoplanarPoint(V(0, Math.sin(tilt), Math.cos(tilt)), V(0, 1.4, 2.4)); ui?.resize();
}
friendIds.forEach((id, i) => { const n = friendIds.length; minis[id].group.position.set(n < 2 ? 0 : lerp(-2.18, 2.18, i / (n - 1)), 0, 0); minis[id].base = 0.1; });

/* ---- your snacks on the blanket */
const food = new Map();
function lay(now) {
  const list = [...food.values()], many = list.length > 8, rows = many ? 3 : 2, wide = Math.ceil(list.length / rows), low = H < 790, ys = many ? [-0.37, -0.6, low ? -0.79 : -0.83] : [-0.41, low ? -0.755 : -0.8];
  document.body.classList.toggle("crowded", list.length > 7);
  list.forEach((one, i) => { const row = Math.floor(i / wide), n = Math.min(wide, list.length - row * wide), k = i - row * wide, q = n < 2 ? 0.5 : k / (n - 1); one.spot = spot(lerp(row ? -0.845 : -0.888, many ? (row ? -0.42 : -0.36) : row ? -0.36 : -0.325, q), ys[row]); one.big = many ? 0.72 : 1; if (now) one.at.copy(one.spot); });
}
function shelf() { // match the blanket to core
  const s = core.sending(), list = [...core.files(), ...(s ? [{ name: s.name, size: s.size, coming: true, original: true }] : [])];
  for (const [name, one] of food) if (!list.some((f) => f.name === name)) { scene.remove(one.g); food.delete(name); }
  for (const f of list) {
    let one = food.get(f.name);
    if (!one) { const g = new THREE.Group(), mesh = Set3.solid(snack(f.name)); g.add(mesh); scene.add(g); one = { name: f.name, g, mesh, at: V(), spot: V(), sq: new Spring(1, 240, 9), up: 0, upV: 0, seed: food.size * 1.7, r: 0.44 * Math.cbrt(f.size / 22), born: ui ? 0 : 1 }; food.set(f.name, one); lay(!ui); one.at.copy(one.spot); if (ui && !calm) { one.up = 5; one.upV = 0; } }
    one.f = f; const bagged = Boolean(f.original && !f.coming); if (bagged && !one.bag) { one.bag = Set3.bag(); one.bagUp = ui ? 0 : 1; one.g.add(one.bag); one.crush = 0; } if (!bagged && one.bag && !one.crush) one.crush = 0.001;
  }
  lay();
}

/* ---- bellies */
const YOURS = ["#ffd23e", "#4fd1c5", "#ff6a4d", "#fff4e4", "#8a6cf0", "#7ed957", "#3f9bff"], SHAPES = ["gum", "block", "bean", "drop"];
function bellies() {
  const pc = core.computer().disks; [you, ...plugs].forEach((c, i) => {
    const d = pc[i]; if (!d) return; const n = i ? 9 : 17, list = Array.from({ length: n }, (_, k) => ({ name: `own${k}`, size: d.own / n, make: () => thing(SHAPES[k % 4], YOURS[(k * 3 + i) % YOURS.length]) }));
    if (d.sharing) { for (const f of core.friends()) if (f.gets) list.push({ name: `for ${f.id}`, size: f.gets, make: () => thing("gum", FAMILY[f.color].skins[pals[f.id].at % 4].c1) }); for (const k of core.codes()) list.push({ name: k.code, size: k.size * 1.4, make: () => thing("egg") }); }
    c.fill(list, d.size * (i ? 0.95 : 0.6)); c.level = null;
  });
  for (const f of core.friends()) {
    const have = new Map(f.files.map((n) => [n, core.files().find((x) => x.name === n).size])); for (const [n, size] of eaten[f.id]) have.has(n) ? eaten[f.id].delete(n) : have.set(n, size);
    const c = pals[f.id], used = [...have.values()].reduce((a, b) => a + b, 0); c.fill([...have].map(([name, size]) => ({ name, size, make: () => snack(name, true), drop: Boolean(ui) })), f.gives); c.bellyTo = room(f.gives); c.level = clamp(used / Math.max(1, f.gives), 0, 1); c.used = used; c.wantSleep = f.on ? 0 : 1;
    const m = minis[f.id]; if (state.drag?.id !== f.id) m.bellyTo = small(f.gets); const bits = Math.max(f.using ? 1 : 0, Math.round(f.using / 9)); m.fill(Array.from({ length: bits }, (_, k) => ({ name: `bit${k}`, size: f.using / bits, make: () => thing(SHAPES[(k + 1) % 4], YOURS[(k * 2 + f.name.length) % YOURS.length]) })), Math.max(f.gets, 8)); m.level = null; m.wantSleep = f.on ? 0 : 1; m.gets = f.gets;
  }
}
const eggs = new Map();
function nest() {
  const list = core.codes().slice(-3); for (const [k, e] of eggs) if (!list.some((c) => c.code === k)) { scene.remove(e.mesh); eggs.delete(k); }
  list.forEach((c, i) => { let e = eggs.get(c.code); if (!e) { e = { mesh: Set3.solid(new THREE.Mesh(geo("egg", ...[["#fff0d2", "#ff8ac0"], ["#d6fff0", "#ff9a5a"], ["#ffe6f1", "#4fd1c5"]][eggs.size % 3]), snackMat)), y: ui && !calm ? 4.5 : 0, v: 0, sq: new Spring(1, 230, 8), t: Math.random() * 9 }; eggs.set(c.code, e); scene.add(e.mesh); } e.i = i; e.c = c; });
}
const paint = () => core.groups().forEach((g) => { const s = seats.find((x) => x.id === g.id); s?.paint(FAMILY[g.color]); g.friends.forEach((f, i) => { pals[f.id].paint(FAMILY[g.color].skins[i % 4]); minis[f.id].paint(FAMILY[g.color].skins[i % 4]); }); });

/* ---- sending: wind up, fling, chomp, chew, gulp */
const flights = []; let hold = !calm;
const enqueue = (s) => s.both.forEach((to, k) => flights.push({ name: s.name, size: s.size, to, copy: k + 1, t: 0 }));
const spin = new Spring(0.2, 300, 13); let shake = 0, freeze = 0;
const cup = (out = V()) => spoon.arm.localToWorld(out.copy(spoon.cup));
function fly(dt) {
  const f = flights[0]; spin.t = 0.2; if (!f) return; const s = core.sending(), mine = s?.name === f.name, limit = !mine  ? 1 : f.copy < s.copy ? 1 : f.copy === s.copy ? s.part + 0.02 : 0;
  if (hold) return; const c = pals[f.to], was = f.t; f.t = Math.min(limit, f.t + (dt / 3.2) * (limit - f.t > 0.12 ? 1.5 : 1)); if (!mine) f.t = Math.min(1, f.t + (dt / 3.2) * 0.4); const t = f.t, at = (k) => was < k && t >= k;
  if (calm) { if (t >= 1 || (mine && f.copy < s.copy)) { eaten[f.to].set(f.name, f.size); bellies(); flights.shift(); } return; }
  if (!f.mesh) { f.mesh = Set3.solid(snack(f.name)); scene.add(f.mesh); f.r = food.get(f.name)?.r ?? 0.5; const m = food.get(f.name); if (m) { m.sq.u -= 4; } }
  const m = f.mesh, r = f.r; m.visible = t < 0.505;
  if (t < 0.21) { // hop onto the spoon and wind up
    const from = food.get(f.name)?.at ?? spoon.group.position, k = ease(clamp(t / 0.11, 0, 1)); cup(m.position).y += r * 0.62; m.position.lerp(V(from.x, 0.5, from.z), 1 - k); m.position.y += Math.sin(k * Math.PI) * 1.9; const w = bump(t, 0.12, 0.185, 0.4, 0.5); spin.t = 0.2 + 0.13 * w; const q = 1 - 0.24 * w + 0.05 * Math.sin(t * 160) * w; m.scale.set((r * lerp(0.6, 1, k)) / Math.sqrt(q), r * q * lerp(0.6, 1, k), (r * lerp(0.6, 1, k)) / Math.sqrt(q)); m.rotation.set(0.2, 0.3, (1 - k) * -5 + 0.12);
  } else if (t < 0.505) { // in the air
    if (at(0.21) || !f.from) { f.from = cup().add(V(0, r * 0.7, 0)); spin.x = 0.3; spin.u = -34; crumbs.burst(f.from, crumbsOf(f.name), 14, { speed: 1.6, up: 3.4, size: 0.1 }); shake = Math.max(shake, 0.12); }
    if (t < 0.25) spin.t = -0.95; const q = clamp((t - 0.21) / 0.295, 0, 1), to = c.mouthAt(V()); to.z += lerp(0.5, 0.0, ease(clamp((q - 0.8) / 0.2, 0, 1))); const y = lerp(f.from.y, to.y, q) + 4 * 3.1 * q * (1 - q); const old = m.position.clone(); m.position.set(lerp(f.from.x, to.x, q), y, lerp(f.from.z, to.z, q ** 1.15)); const dy = 3.1 * 4 * (1 - 2 * q); m.rotation.set(0.35 * Math.sin(q * 5), 0.4 - q * 2.2, 0.12 - q * Math.PI * 4); const st = 1 + 0.28 * (1 - q) ** 6 + 0.12 * q ** 8; m.scale.set(r / Math.sqrt(st), r * st, r / Math.sqrt(st)); if (q > 0.93) m.scale.multiplyScalar(lerp(1, 0.72, (q - 0.93) / 0.07));
    f.trail = (f.trail ?? 0) + dt; if (f.trail > 0.035 && limit > t) { f.trail = 0; crumbs.burst(m.position, crumbsOf(f.name), 1, { speed: 0.5, up: 0.3, size: 0.075, life: 1.1, spread: 0.4 }); }
    f.pos = m.position; f.q = q; if (dy < 0 && old) c.s.lx.t = 0;
  }
  if (t > 0.3 && t < 0.505 && !c.busy("gape")) c.act("gape", 9, () => { if (!flights[0] || flights[0] !== f || f.t > 0.505) return; const k = ease(clamp((f.t - 0.31) / 0.13, 0, 1)); c.s.open.t = 1.18 * k; c.s.lid.t = lerp(0.05, -0.05, k); c.s.sq.t = 1 + 0.05 * k; c.s.al.t = c.s.ar.t = lerp(c.c.arm.rest, 1.9, k); c.s.af.t = 0.7 * k; c.s.lz.t = -0.12 * k; });
  if (at(0.505)) { // CHOMP
    c.acts = c.acts.filter((a) => a.name !== "gape"); const p = c.mouthAt(V()); p.z += 0.15; crumbs.burst(p, crumbsOf(f.name), 34, { speed: 3.1, up: 3.6, size: 0.12, spread: 0.3 }); c.s.open.x = 0.5; c.s.open.u = -9; c.s.sq.u -= 6.2; c.wob = 0.11; c.slosh(0, 0.012, 0); shake = Math.max(shake, 0.3); c.pad.userData.v = -2.2;
    neighbours(c).forEach((n) => { n.jiggle(0.7); n.s.lx.u += Math.sign(n.group.position.x - c.group.position.x) * 1.6; });
    c.act("chew", 9, (tt) => { if (f.t >= 0.74 || f !== flights[0]) return; const k = clamp((f.t - 0.505) / 0.03, 0, 1), w = Math.sin(tt * 17); c.s.cheek.t = 0.27 * k + 0.05 * w; c.s.wide.t = 0.66 + 0.16 * w; c.s.open.t = 0.05 + 0.05 * Math.max(0, w); c.s.low.t = 0.68; c.s.lid.t = 0.45; c.s.sq.t = 1 + 0.055 * w; c.s.tw.t = 0.13 * Math.sin(tt * 8.5); c.s.al.t = c.s.ar.t = 0.9; c.s.af.t = 0.9; });
  }
  if (at(0.74)) { c.acts = c.acts.filter((a) => a.name !== "chew"); c.act("gulp", 0.95, (tt) => { const k = clamp(tt / 0.52, 0, 1), my = c.c.mouth.y; c.U.uLump.value.set(lerp(my - 0.05, c.c.tum.c[1] + c.c.tum.r[1] * 0.6, ease(k)), 0.21 * bump(tt, 0, 0.12, 0.42, 0.6), 0.23); c.s.lid.t = 0.95 * bump(tt, 0, 0.1, 0.4, 0.55); c.s.sq.t = 1 + 0.17 * bump(tt, 0, 0.14, 0.3, 0.5) - 0.07 * bump(tt, 0.5, 0.58, 0.62, 0.8); c.s.wide.t = 0.6; c.s.low.t = 0.4; }, () => c.U.uLump.value.setY(0)); }
  if (at(0.9)) { eaten[f.to].set(f.name, f.size); bellies(); c.s.belly.u += 4.6; c.jiggle(1.25); }
  if (t >= 1) { scene.remove(f.mesh); flights.shift(); c.act("yum", 1.3, (tt) => { const k = bump(tt, 0, 0.12, 0.9, 1.3); c.s.low.t = 0.7 * k; c.s.lid.t = 0.08; c.s.smile.t += 0.12 * k; c.s.open.t = 0.2 * k; c.s.ar.t = lerp(c.c.arm.rest, 0.75 + 0.2 * Math.sin(tt * 12), k); c.s.af.t = 1.25 * k; c.s.lx.t += 0.05 * Math.sin(tt * 12) * k; }); c.jump(2.2); }
}
const neighbours = (c) => friendIds.map((id) => pals[id]).filter((n) => n !== c && n.sofa === c.sofa && Math.abs(n.at - c.at) === 1);

/* ---- what the app says happened */
const burstAt = (c, colors, n, o) => { const p = c.mouthAt(V()); p.z += 0.4; crumbs.burst(p, colors, n, o); };
const PARTY = ["#ff5a5f", "#ffd23e", "#4fd1c5", "#ff8ac0", "#ffffff"];
core.on("send", (s) => { shelf(); enqueue(s); });
core.on("sent", () => { shelf(); });
core.on("off", ({ id }) => { pals[id].wantSleep = minis[id].wantSleep = 1; if (!calm) { pals[id].doze(); minis[id].doze(); } });
core.on("on", ({ id }) => { const c = pals[id]; c.wantSleep = minis[id].wantSleep = 0; if (calm) return; const p = c.bubble.getWorldPosition(V()); crumbs.burst(p, ["#ffffff", "#d8f6ff"], 12, { speed: 2.2, up: 1.6, size: 0.06, life: 0.6 }); c.wake(); minis[id].wake(); setTimeout(() => neighbours(c).forEach((n) => { n.jiggle(0.8); n.s.lx.u += Math.sign(n.group.position.x - c.group.position.x) * 2.4; }), 1500); });
const signUp = new Spring(0, 95, 9), signTilt = new Spring(0, 60, 5); let served = null;
core.on("request", (r) => { board.write(r.code, gb(r.size)); served = null; signUp.x = 0; if (!calm) { you.jiggle(1.6); you.s.sq.u -= 3; signTilt.u = 5; } });
core.on("gift", ({ id, size }) => {
  bellies(); const c = pals[id]; if (calm) return;
  if (board.group.visible && signUp.x > 0.5) served = { t: 0, to: c, from: board.group.position.clone(), rot: board.group.rotation.clone() }; else swell(c);
});
function swell(c) { // someone just gave you more room
  c.s.belly.u += 9; c.wob = 0.13; c.s.sq.u += 3; c.cheer(3); burstAt(c, PARTY, 46, { speed: 4.2, up: 5.4, size: 0.12, life: 2 }); neighbours(c).forEach((n) => { n.jiggle(1); n.s.lx.u += Math.sign(n.group.position.x - c.group.position.x) * 3; if (!n.wantSleep) n.act("look", 1.4, () => { n.s.low.t = 0.5; }); });
  you.act("phew", 1.8, (t) => { const k = bump(t, 0, 0.2, 1.2, 1.8); you.s.al.t = you.s.ar.t = lerp(0.6, 2.2 + 0.3 * Math.sin(t * 22), k); you.s.open.t = 0.7 * k; you.s.low.t = 0.6; you.s.smile.t = 0.14 * k; you.s.lid.t = 0.2; you.s.tilt.t = 0.1; }); you.jump(2.4); shake = 0.25;
}
core.on("give", ({ id }) => { bellies(); nest(); if (!calm && state.drag?.id !== id) minis[id].jiggle(0.7); plugs[0]?.jiggle(0.25); });
core.on("takeback", ({ id }) => { bellies(); minis[id].jiggle(1); });
core.on("code", () => { nest(); bellies(); }); core.on("code-cancel", () => { nest(); bellies(); });
core.on("delete-original", ({ name }) => { shelf(); const one = food.get(name); if (one && calm) { one.g.remove(one.bag); one.bag = null; } });
core.on("open", ({ name, from }) => { const one = food.get(name); if (one && !calm) { one.upV = 5; one.sq.u -= 3; } if (from && !calm) pals[from].cheer(1); });
core.on("recolor", paint); core.on("change", () => { shelf(); ui.words(); });

/* ---- pointing */
const mouse = { x: 0, y: 0, at: V(0, 2, 6), idle: 9 }, eyesOn = V();
addEventListener("pointermove", (e) => { mouse.x = (e.clientX / W) * 2 - 1; mouse.y = 1 - (e.clientY / H) * 2; mouse.idle = 0; });
const look = (c, to) => { c.mouthAt(eyesOn); const p = c.group.parent === scene ? c.group.rotation.y : 0, dx = to.x - eyesOn.x, dy = to.y - eyesOn.y - 0.3, dz = Math.max(1.6, to.z - eyesOn.z), l = Math.hypot(dx, dz); c.look = { x: (Math.atan2(dx, dz) - p) * 1.15, y: (dy / l) * 1.1 }; };
function pokeAt(c, e) { // where on the body did you press
  ray.setFromCamera(ndc.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2), camera); const inv = c.U.uWi.value, o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv), p = V(); let t = Math.max(0, o.length() - 4);
  for (let i = 0; i < 70; i++) { p.copy(o).addScaledVector(d, t); const k = c.c.sdf(p.x, p.y, p.z); if (k < 0.02) return p; t += Math.max(0.01, k * 0.7); if (t > o.length() + 4) break; } return null;
}

/* ---- pulling a belly bigger or smaller */
const grip = V();
function pull(id, e, start) {
  const m = minis[id], c = m.point(0, m.c.tum.c[1], undefined, V()).project(camera), cx = ((c.x + 1) / 2) * W, cy = ((1 - c.y) / 2) * H, far = Math.hypot(e.clientX - cx, e.clientY - cy);
  if (start) { state.drag = { id, far, from: m.gets, size: m.gets, dx: 0, dy: 0 }; m.jiggle(0.5); return; }
  const d = state.drag, want = d.from + (far - d.far) * (150 / Math.max(110, W * 0.1)), got = core.give(id, clamp(want, 0, core.MOST)); d.why = got.why; d.size = got.size; const over = want - got.size, soft = got.size + (Math.abs(over) > 5 ? Math.sign(over) * Math.min(14, Math.sqrt(Math.abs(over)) * 1.6) : over); m.bellyTo = small(soft); d.over = over; d.dx = (e.clientX - cx) / Math.max(40, far); d.dy = (cy - e.clientY) / Math.max(40, far); d.k = clamp(far / (W * 0.045), 0, 1.6);
}
function letGo() { const d = state.drag; if (!d) return; state.drag = null; const m = minis[d.id]; m.bellyTo = small(core.friend(d.id).gets); m.s.belly.u += 1.4 * Math.sign(d.size - d.from || 1); m.wob = 0.12; m.s.sq.u -= 3; m.act("giggle", 0.9, (t) => { const k = bump(t, 0, 0.1, 0.5, 0.9); m.s.low.t = 0.75 * k; m.s.open.t = 0.4 * k; m.s.smile.t += 0.1; }); }

/* ---- showing who has a file */
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), Set3.vinyl("#fff6e6", { emissive: "#fff0d0", emissiveIntensity: 0.25 }), 48); dots.frustumCulled = false; dots.castShadow = true; scene.add(dots); const DM = new THREE.Matrix4(), DQ = new THREE.Quaternion(); let dotsOn = 0, dotsFor = null;
function point(name) { const same = state.hover === name; state.hover = name; if (!name || same) return; dotsFor = name; dotsOn = 0; const f = core.files().find((x) => x.name === name); for (const id of f?.with ?? []) { const c = pals[id]; if (!c.wantSleep && !calm) { c.jump(1.9); c.act("mine", 1.1, (t) => { const k = bump(t, 0, 0.15, 0.8, 1.1); c.s.ar.t = lerp(c.c.arm.rest, 2.5 + 0.25 * Math.sin(t * 20), k); c.s.low.t = 0.6 * k; c.s.smile.t += 0.1; }); } else c.jiggle(0.4); } }
function trail(dt) {
  const f = state.hover && core.files().find((x) => x.name === state.hover); dotsOn = clamp(dotsOn + dt * (f ? 1.7 : -5), 0, 1); const src = core.files().find((x) => x.name === dotsFor), one = food.get(dotsFor); let i = 0;
  if (src && one && dotsOn > 0) src.with.forEach((id) => { const c = pals[id], a = V(one.at.x, one.r * 1.6, one.at.z), b = c.point(0, c.c.tum.c[1], undefined, V()); b.z += 0.1; for (let k = 0; k < 24; k++, i++) { const q = (k + 0.5) / 24, s = 0.062 * bump(dotsOn * 1.35 - q, 0, 0.12, 9, 10) * (1 + 0.45 * Math.sin(clock * 7 - q * 16)); DM.compose(V(lerp(a.x, b.x, q), lerp(a.y, b.y, q) + 4 * 1.5 * q * (1 - q), lerp(a.z, b.z, q)), DQ, V(s, s, s)); dots.setMatrixAt(i, DM); } });
  for (; i < 48; i++) { DM.makeScale(0, 0, 0); dots.setMatrixAt(i, DM); } dots.visible = dotsOn > 0; dots.instanceMatrix.needsUpdate = true;
  for (const id of friendIds) for (const s of pals[id].snacks) s.lit += ((f && s.name === f.name ? 1 : 0) - s.lit) * Math.min(1, dt * 9);
}

/* ---- every frame */
let clock = 0, last = 0, nextIdle = 5, opened = calm ? 9 : 0, thud = calm; const tiltSaw = new Spring(0, 34, 3.4), tmp = V(), up = V(0, 1, 0), cable = { a: V(), b: V() };
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden ) { last = now; return; } const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; tick(dt); ui.place(dt); steady(dt); renderer.render(scene, camera);
}
let slow = 0, seen = 0; function steady(dt) { // if a computer can't keep up, draw a bit softer instead of stuttering
  slow += dt; if (++seen < 120) return; const each = slow / seen, now = renderer.getPixelRatio(); slow = seen = 0; if (each > 1 / 45 && now > 1) renderer.setPixelRatio(Math.max(1, now * 0.8));
}
function tick(dt) {
  clock += dt; opened += dt; mouse.idle += dt;
  if (!calm) opening();
  // eyes: the snack in the air wins, then your mouse, then each other
  ray.setFromCamera(ndc.set(mouse.x, mouse.y), camera); ray.ray.intersectPlane(glassPane, tmp); if (mouse.idle > 6) tmp.set(Math.sin(clock * 0.5) * 5, 2.2, 9); mouse.at.lerp(tmp, Math.min(1, dt * 9));
  const air = flights[0]?.pos && flights[0].t < 0.6 && !hold ? flights[0].pos : null; for (const c of all) look(c, air && !c.mini ? air : mouse.at);
  if (state.drag) { const m = minis[state.drag.id], d = state.drag; m.U.uPullAt.value.set(d.dx * m.c.tum.r[0] * 0.8, m.c.tum.c[1] + d.dy * 0.4, m.sh.z(0, m.c.tum.c[1]) * 0.8); m.pose = (s) => { s.px.t = d.dx * 0.34 * (d.k ?? 0); s.py.t = d.dy * 0.26 * (d.k ?? 0); s.pz.t = 0.12; s.lid.t = 0; s.open.t = Math.abs(d.over ?? 0) > 8 ? 0.55 : 0.18; s.lx.t = d.dx * 0.12; s.al.t = s.ar.t = 1.3; if (Math.abs(d.over ?? 0) > 8) { s.lid.t = 0.9; s.lx.t += Math.sin(clock * 60) * 0.03; } }; } else for (const id of friendIds) minis[id].pose = null;
  nextIdle -= dt; if (nextIdle < 0 && !calm && !flights.length) { nextIdle = 3.5 + Math.random() * 4; const c = pals[friendIds[(Math.random() * friendIds.length) | 0]], n = neighbours(c)[0]; if (!c.wantSleep && !c.busy()) { if (n && Math.random() < 0.65) { const dir = Math.sign(n.group.position.x - c.group.position.x); c.nudge(dir); setTimeout(() => { n.s.lx.u += dir * 2.6; n.jiggle(0.5); if (!n.wantSleep) n.act("huh", 0.9, (t) => { n.s.gx.t = -dir * 0.9; n.s.low.t = 0.4 * bump(t, 0, 0.2, 0.6, 0.9); }); }, 230); } else c.jump(2.1); } }
  if (state.hungry) for (const id of friendIds) { const c = pals[id]; if (!c.wantSleep && !c.busy("beg")) c.act("beg", 0.3, () => { c.s.open.t = 0.75 + 0.12 * Math.sin(clock * 14 + c.at); c.s.al.t = c.s.ar.t = 1.9 + 0.3 * Math.sin(clock * 18 + c.at * 2); c.s.af.t = 0.9; c.s.lz.t = 0.15; }); }
  fly(dt); { const n = Math.ceil(dt / 0.006); for (let i = 0; i < n; i++) { spin.step(dt / n); tiltSaw.step(dt / n); signUp.step(dt / n); signTilt.step(dt / n); } } spoon.arm.rotation.z = spin.x;
  // a growing belly shoves everyone else along the plank, and the seesaw leans toward whoever got more
  { const r = friendIds.map((id) => 0.5 + 0.36 * Math.max(-0.45, minis[id].s.belly.x)), gap = (5.0 - 2 * r.reduce((a, b) => a + b, 0)) / Math.max(1, friendIds.length - 1); let x = -2.5; friendIds.forEach((id, i) => { x += r[i]; minis[id].group.position.x = friendIds.length < 2 ? 0 : x; x += r[i] + gap; }); }
  let lean = 0; for (const id of friendIds) lean -= minis[id].group.position.x * (minis[id].gets ?? 0); tiltSaw.t = clamp(lean * 0.0015, -0.13, 0.13); saw.arm.rotation.z = tiltSaw.x; saw.arm.position.x = 0; saw.ball.rotation.y = tiltSaw.x * 5; saw.group.updateMatrixWorld(true);
  for (const s of seats) for (const p of s.pads) { const u = p.userData; u.v = (u.v ?? 0) + (-(u.x ?? 0) * 260 - (u.v ?? 0) * 13) * dt; u.x = (u.x ?? 0) + u.v * dt; p.scale.y = clamp(1 + u.x * 1.6, 0.6, 1.3); p.scale.x = p.scale.z = 1 - u.x * 0.18; }
  for (const c of all) { if (c.pad) c.base = c.sofa.top + (c.pad.userData.x ?? 0) * 0.5; c.update(dt, clock, calm); }
  snacks(dt); signs(dt); wire(); trail(dt); crumbs.step(calm ? 1 : dt);
  world.twigs.forEach((t, i) => { if (!calm) t.rotation.z += Math.sin(clock * 0.8 + i * 2) * 0.0007; });
  let i = 0; for (const c of all) if (!c.mini && !c.sofa) { const p = c.group.position; spots.value[i++].set(p.x, c.size * 0.95, p.z, c.size * (c.kind === "big" ? 1.35 : 0.85)); } for (const s of seats) for (let k = 0; k < s.pads.length + 1; k++) { const p = s.group.position; spots.value[i++].set(p.x + (k / s.pads.length - 0.5) * (s.W - 0.9), 0.75, p.z, 1.0); } for (const [, f] of food) if (i < 19) spots.value[i++].set(f.at.x, f.r + f.up, f.at.z, f.r * 1.05); friendIds.forEach((id, k) => { const c = pals[id], p = c.group.position; if (k < 8) Set3.seatSpots.value[k].set(p.x, c.base + 0.62 + c.hop, p.z, 0.78); }); spots.value[i % 20].set(saw.group.position.x, 0.4, saw.group.position.z, 0.5);
  shake *= Math.exp(-dt * 5.5); camera.position.copy(place.cam).add(tmp.set(mouse.x * (calm ? 0 : 0.35) + Math.sin(clock * 47) * shake * 0.4, mouse.y * (calm ? 0 : 0.2) + Math.sin(clock * 59) * shake * 0.5, 0)); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
}
function snacks(dt) {
  for (const one of food.values()) {
    one.at.lerp(one.spot, Math.min(1, dt * 7)); one.upV -= 19 * dt; one.up += one.upV * dt; if (one.up < 0) { const hit = -one.upV; one.up = 0; one.upV = hit > 2.2 ? hit * 0.32 : 0; if (hit > 0.6) one.sq.u -= hit * 0.85; } const n = Math.ceil(dt / 0.006); for (let i = 0; i < n; i++) one.sq.step(dt / n);
    const on = state.hover === one.name, r = one.r; one.g.scale.setScalar(one.big); if (on && !calm && one.up === 0 && one.upV === 0) one.upV = 3; const q = clamp(one.sq.x, 0.5, 1.5) + (calm ? 0 : 0.012 * Math.sin(clock * 2 + one.seed)); one.mesh.scale.set(r / Math.sqrt(q), r * q, r / Math.sqrt(q)); one.mesh.geometry.boundingBox ?? one.mesh.geometry.computeBoundingBox(); one.mesh.position.set(one.bag ? r * 0.3 + 0.26 : 0, -one.mesh.geometry.boundingBox.min.y * r * q + 0.06, one.bag ? 0.25 : 0); one.mesh.rotation.set(0, 0.35 * Math.sin(one.seed * 3) + (on ? Math.sin(clock * 3) * 0.3 : 0), 0); one.g.position.set(one.at.x, one.up, one.at.z);
    if (one.bag) { one.bagUp = Math.min(1, one.bagUp + dt * 2.4); const b = one.bag, e = 1 + 2.7 * (one.bagUp - 1) ** 3 + 1.7 * (one.bagUp - 1) ** 2, k = Math.max(0.001, e); b.position.set(-0.42, 0.55 * 0.8 * k, -0.2); b.rotation.set(0, 0.32, 0.03 * Math.sin(clock * 1.4)); b.scale.setScalar(0.8 * k);
      if (one.crush) { one.crush += dt / (calm ? 0.01 : 1.1); const c = one.crush, s = c < 0.4 ? lerp(1, 0.34, ease(c / 0.4)) : 0.34 * (1 - ease(clamp((c - 0.85) / 0.15, 0, 1))); b.scale.set(s * (1 + 0.25 * Math.sin(c * 40) * (c < 0.4)), s, s * (1 - 0.2 * Math.sin(c * 47) * (c < 0.4))); b.rotation.set(c * 7, c * 5, c * 9 * (c > 0.4)); const j = clamp((c - 0.4) / 0.6, 0, 1); b.position.set(-0.4 - j * 1.2, 0.3 + Math.sin(j * Math.PI) * 2.3, -0.18 + j * 0.5); if (c >= 1) { one.g.remove(b); one.bag = null; one.crush = 0; crumbs.burst(one.at.clone().add(V(-1.6, 0.4, 0.3)), ["#d9a066", "#f0c48f"], 16, { speed: 1.8, up: 2, size: 0.09 }); } } }
  }
  for (const e of eggs.values()) { const at = tray.group.localToWorld(tray.at(e.i)); e.v -= 20 * dt; e.y += e.v * dt; if (e.y < 0) { const hit = -e.v; e.y = 0; e.v = hit > 2 ? hit * 0.3 : 0; if (hit > 0.7) e.sq.u -= hit * 0.7; } const n = Math.ceil(dt / 0.006); for (let i = 0; i < n; i++) e.sq.step(dt / n); e.t += dt; const wig = calm ? 0 : Math.max(0, Math.sin(e.t * 0.9 + e.i * 2) - 0.86) * 7 * Math.sin(e.t * 32) * 0.14, q = clamp(e.sq.x, 0.6, 1.4), r = 0.47 * (e.grow ?? 1); e.mesh.position.set(at.x, at.y + e.y, at.z); e.mesh.rotation.set(0.15, 0.5 + e.i, wig); e.mesh.scale.set(r / Math.sqrt(q), r * q, r / Math.sqrt(q)); }
}
function signs(dt) {
  const r = core.request(), g = board.group; signUp.t = r ? 1 : 0;
  if (served) { served.t += dt; const q = clamp(served.t / 0.85, 0, 1), to = served.to.mouthAt(V()); to.z += 0.3; g.visible = true; g.position.lerpVectors(served.from, to, ease(q)); g.position.y += 4 * 1.5 * q * (1 - q); g.rotation.set(-0.2, 0, -q * 12.6); g.scale.setScalar(lerp(1, 0.3, q * q)); if (!served.to.busy("gape2")) served.to.act("gape2", 0.86, (t) => { served && (served.to.s.open.t = 1.2 * ease(clamp(t / 0.5, 0, 1))); }); if (q >= 1) { const c = served.to; served = null; signUp.x = signUp.u = 0; g.visible = false; g.scale.setScalar(1); c.s.open.x = 0.3; c.s.open.u = -8; c.s.sq.u -= 5; swell(c); } return; }
  g.visible = signUp.x > 0.02 || Boolean(r); const k = signUp.x, h = board.home; g.position.set(lerp(you.group.position.x + 1.6, h.x, clamp(k, 0, 1.2)), lerp(-1.2, h.y, k), h.z - (1 - Math.min(1, k)) * 1.2); g.rotation.set(-0.3, 0.05, -0.05 + signTilt.x * 0.1 + (calm ? 0 : 0.025 * Math.sin(clock * 2.3))); g.scale.setScalar(clamp(k, 0.01, 1.1));
  you.pose = r ? (s) => { s.ar.t = 1.92 + 0.05 * Math.sin(clock * 2.3); s.af.t = 0.3; s.lx.t += 0.07; s.lid.t = Math.min(s.lid.t, 0.3); } : null;
}
function wire() {
  const c = plugs[0]; if (!c) return; lead.visible = plugEnd.visible = thud; if (!thud) return; const a = you.point(1.16, 0.75, 0.55, cable.a), b = c.point(-0.9, 0.45, 0.1, cable.b); plugEnd.position.copy(a).add(tmp.set(0.12, 0, 0.05)); plugEnd.rotation.set(0, 0.25, -0.15);
  if (wire.a && wire.a.distanceTo(a) + wire.b.distanceTo(b) < 0.012) return; wire.a = a.clone(); wire.b = b.clone(); // only rebuild it when an end has moved
  const p = [V(a.x + 0.3, a.y - 0.03, a.z + 0.06), V(lerp(a.x, b.x, 0.42), Math.min(a.y, b.y) * 0.34, lerp(a.z, b.z, 0.5) + 0.3), V(lerp(a.x, b.x, 0.75), Math.min(a.y, b.y) * 0.24, lerp(a.z, b.z, 0.7) + 0.3), V(b.x, b.y, b.z)]; lead.geometry.dispose(); lead.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 36, 0.085, 12);
}

/* ---- the opening: everyone drops in, you land last, and that's what launches the first file */
const drops = []; function opening() {
  for (const d of drops) if (!d.done && opened > d.at) { d.done = true; d.go(); }
}
if (!calm) {
  const fall = (c, at, h) => { c.group.visible = false; drops.push({ at, go() { c.group.visible = true; c.hop = h; c.hopV = -5; } }); };
  friendIds.forEach((id, i) => { fall(pals[id], 0.02 + i * 0.11, 6.5); pals[id].landed = (hit) => { if (hit > 5) { pals[id].pad.userData.v = -hit * 0.42; } }; fall(minis[id], 0.2 + i * 0.08, 7); }); plugs.forEach((c) => fall(c, 0.36, 7)); fall(you, 0.86, 8.5);
  for (const m of friendIds.map((id) => minis[id])) m.landed = (hit) => { if (hit > 4) tiltSaw.u -= m.group.position.x * 0.35; };
  you.landed = (hit) => { if (hit < 6 || thud) return; thud = true; hold = false; shake = 0.75; const p = you.group.position; for (let k = 0; k < 40; k++) crumbs.burst(V(p.x + Math.cos(k) * 2.1, 0.1, p.z + Math.sin(k) * 2), ["#fff0cf", "#ffdb8a"], 1, { speed: 2.6, up: 1.8, size: 0.16, life: 0.9 }); for (const c of all) if (c !== you) c.jump(c.mini ? 3.4 : 4.4 - Math.abs(c.group.position.x - p.x) * 0.12); for (const one of food.values()) one.upV = 4.6; document.body.classList.remove("opening"); };
}

let ui; shelf(); paint(); bellies(); nest(); if (core.sending()) enqueue(core.sending());
ui = hud({ core, camera, scene, you, plugs, pals, minis, seats, food, eggs, tray, board, saw, state, point, pokeAt, pull, letGo, calm, V, nest, signUp, served: () => served });
arrange(); ui.words(); addEventListener("resize", arrange); if (calm) document.body.classList.remove("opening");
await renderer.compileAsync(scene, camera); renderer.render(scene, camera); document.getElementById("peek").classList.add("gone");
requestAnimationFrame((t) => { last = t; opened = calm ? 9 : 0; frame(t); });
