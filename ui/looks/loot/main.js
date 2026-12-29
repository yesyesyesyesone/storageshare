// The treasure room. Everything you see is drawn from core, and moves when core says something happened.
import * as THREE from "three";
import { Build, GROUP, M, PI, rng, Spring, clamp, damp, ease, lerp, materials, box, ball, cyl, torus, slab, star, shadowBlob, smooth, sweep, time } from "./kit.js";
import { Chains, Chest, Stretch, floorHeap, heap, lookOf } from "./chest.js";
import { clay, kindOf, sizeOf, treasure } from "./treasures.js";
import { makeLedge, makeRoom, makeTorch } from "./room.js";
import { Beam, Comet, Loot, March, Sparks, arc } from "./fx.js";
import { Scroll } from "./scroll.js";
import { EYE, LOOK, makeStage } from "./stage.js";
import { button, el, float, follow, layer, pin, say } from "./ui.js";

await Promise.all(["16px Lilita", "600 16px Outfit"].map((f) => document.fonts.load(f)));
const canvas = document.querySelector("#view"), stage = makeStage(canvas), { scene, camera } = stage, calmed = matchMedia("(prefers-reduced-motion: reduce)"), calm = () => calmed.matches;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (n) => (Math.random() - 0.5) * 2 * n, gb = core.gb;
scene.add(camera); makeRoom(scene).rug.position.set(-4.95, 0, 4.15);
const sparks = new Sparks(scene), loot = new Loot(scene), comet = new Comet(scene), march = new March(scene), beams = [new Beam(scene), new Beam(scene)], scroll = new Scroll(camera);

/* ---- time: little animations, a freeze for big hits, and the shake */

const plays = new Set(); let frozen = 0, slow = 1, shake = 0;
function play(dur, fn, { delay = 0, ease: e = ease.line, done } = {}) { if (calm()) { fn?.(1); done?.(); return; } plays.add({ t: -delay, dur, fn, e, done }); }
const after = (s, fn) => play(0.001, null, { delay: s, done: fn });
function runPlays(dt) { for (const p of [...plays]) { p.t += dt; if (p.t < 0) continue; const k = clamp(p.t / p.dur); p.fn?.(p.e(k), k); if (k >= 1) { plays.delete(p); p.done?.(); } } }
const freeze = (s) => { if (!calm()) { frozen = Math.max(frozen, s); slow = 0.25; } }, kick = (k) => { if (!calm()) shake = Math.min(1, shake + k); };

/* ---- your two chests */

const ground = (parent, w, d, k = 0.6, y = 0.02) => { const b = shadowBlob(w, d, k); b.position.y = y; parent.add(b); return b; };
const DAIS = 0.6, big = new Chest({ look: "royal", w: 5.5, h: 2.45, d: 3.0, lidH: 1.3, open: 0.74, over: true, coins: 470, gems: 36, seed: 4 }), usb = new Chest({ look: "sapphire", w: 2.7, h: 1.55, d: 1.95, lidH: 0.86, coins: 130, gems: 9, seed: 8 });
big.group.position.set(-8.05, DAIS, -4.35); usb.group.position.set(-2.55, DAIS, -4.35); const mine = [big, usb]; for (const c of mine) scene.add(c.group), ground(c.group, c.w * 1.55, c.d * 1.75, 0.75);
const spill = new THREE.Group(); { // coins pouring over the front, and heaps where they land
  const run = new THREE.CatmullRomCurve3([[0, 3.7, -1.0], [0, 3.05, 0.95], [0, 2.72, 1.82], [0, 1.9, 2.05], [0, 0.8, 2.12], [0, 0.18, 2.6], [0, 0.02, 3.15]].map((p) => V(...p))), a = V(), b = V();
  const at = (u, v, out) => { const k = clamp((v + 1) / 2, 0, 0.998); run.getPoint(k, a); run.getPoint(Math.min(1, k + 0.02), b).sub(a).normalize(); const wide = lerp(0.62, 1.35, k ** 1.5) * (1 + 0.1 * Math.sin(k * 14)), thick = 0.34 * (1 - u * u) + 0.03 * Math.sin(u * 9 + k * 25); return out.set(u * wide, a.y - b.z * 0 + thick * Math.max(0.2, b.z), a.z + thick * -b.y); };
  const s = heap(at, { coins: 210, gems: 14, seed: 6, nu: 12, nv: 34, mats: big.mats }); s.position.set(-2.0, 0, 0); spill.add(s);
  for (const [x, z, w, d, h, n, sd] of [[2.35, 1.95, 2.3, 1.5, 0.62, 60, 9], [-2.9, 2.2, 1.9, 1.5, 0.5, 44, 12]]) { const g = floorHeap(w, d, h, n, 6, sd); g.position.set(x, 0, z); spill.add(g); } spill.position.copy(big.group.position); scene.add(spill); }

/* ---- friends, on their group's ledge */

let ledges = [], friends = new Map();
function buildFriends() {
  for (const l of ledges) scene.remove(l.group), l.solid && loot.drop(l.solid); for (const f of friends.values()) { scene.remove(f.chest.group, f.torch.group); f.tag.off(); f.hit.off(); loot.drop(f.solid); } ledges = []; friends = new Map();
  const groups = core.groups(), slots = groups.reduce((n, g) => n + Math.max(1, g.friends.length), 0), gap = 0.32, room = 10.45 - gap * (groups.length - 1), pad = 0.35, step = Math.min(2.62, (room - pad * groups.length) / slots); let x = 0.35, n = 0;
  groups.forEach((g, gi) => {
    const w = Math.max(1, g.friends.length) * step + pad, L = makeLedge(g, w, g.name); L.group.position.set(x + w / 2, 0, -2.55); L.id = g.id; L.paint(g.name, g.color); L.flag.position.set(0, 5.05, -4.3); L.flag.scale.setScalar(Math.min(1, step / 2.4)); scene.add(L.group); L.solid = loot.solid([x + w / 2, L.H / 2, -3.8], [w / 2, L.H / 2, 1.3]); ledges.push(L);
    g.friends.forEach((f, i) => {
      const s = Math.min(1, step / 2.62), chest = new Chest({ look: lookOf(f.id, n), seed: 20 + n }), at = V(x + pad / 2 + step * (i + 0.5) - 0.2, L.H, -3.75); chest.group.position.copy(at); chest.group.scale.setScalar(s); scene.add(chest.group); ground(chest.group, 3.1, 2.5, 0.75, 0.06);
      const torch = makeTorch(n); torch.group.position.set(at.x + 1.4 * s, L.H, -4.35); scene.add(torch.group); const chains = new Chains(chest); chest.pivot.add(chains.group);
      const word = el("div", "word friend"), nm = el("b", "", f.name), sm = el("small"); word.append(nm, sm); const spot = V(at.x, 0.98, -2.28);
      const v = { id: f.id, chest, torch, chains, at, L, sm, word, solid: loot.solid([at.x, L.H + 0.6, at.z], [1.0, 0.62, 0.72]), rattle: 0, extra: 0, dim: 0 };
      v.tag = pin(word, (o) => o.copy(spot)); v.hit = pin(button("hit", "", () => pick({ type: "friend", id: f.id })), (o) => o.set(at.x, L.H + 1.15, at.z + 0.4), { ay: 0.5, edge: null }); v.hit.e.style.cssText = "width:9.4vw;height:11vw"; wire(v.hit.e, { type: "friend", id: f.id });
      chest.fill.set(level(f)); chest.size.set(grown(f)); if (!f.on) { chest.shut = true; chest.dead = 1; torch.lit = 0; chains.show(true); } friends.set(f.id, v); n++;
    }); x += w + gap;
  });
}
const level = (f) => { const s = core.sending(), landed = s?.copy === 2 && s.both[0] === f.id ? s.size : 0; return f.gives ? clamp((f.used + landed) / f.gives) : 0; }, grown = (f) => clamp(0.95 + f.gives / 2200, 0.95, 1.2);

/* ---- your files, on the rug */

const files = new Map();
class Treasure {
  constructor(f, i) {
    this.name = f.name; this.kind = kindOf(f.name); this.mats = materials(); this.s = sizeOf(f.size); this.obj = treasure(this.kind, this.mats, /school/i.test(f.name) ? 1 : 0); const b = new THREE.Box3().setFromObject(this.obj); this.H = b.max.y * this.s; this.wide = (b.max.x - b.min.x) * this.s;
    this.root = new THREE.Group(); this.hang = new THREE.Group(); this.root.add(this.hang); this.hang.position.y = this.H; this.obj.position.y = -this.H; this.hang.add(this.obj); scene.add(this.root); this.blob = shadowBlob(1, 1, 0.6); scene.add(this.blob); this.blob.scale.set(this.wide * 1.7, this.wide * 1.15, 1); this.pos = V(); this.home = V(); this.vel = V(); this.mode = "home"; this.up = new Spring(0, 170, 14); this.grow = new Spring(1, 210, 13); this.rx = new Spring(0, 60, 2.6); this.rz = new Spring(0, 60, 2.6); this.yaw = Math.sin(i * 2.3) * 0.16; this.turn = new Spring(this.yaw, 60, 9); this.hot = 0; this.flash = 0; this.k = 1; this.fit = 1; this.seed = i;
    const w = el("div", "word file"); this.b = el("b", "", f.name); this.sm = el("small"); w.append(this.b, this.sm); this.tag = pin(w, (o) => o.set(this.home.x, 0.05, this.home.z + 0.42)); this.word = w;
    this.hit = pin(button("hit", "", () => pick({ type: "file", name: this.name })), (o) => o.set(this.home.x, this.H * 0.5, this.home.z), { ay: 0.5, edge: null }); this.hit.e.style.cssText = "width:9vw;height:8.5vw"; wire(this.hit.e, { type: "file", name: this.name });
  }
  get top() { return V(this.pos.x, this.pos.y + this.H * 0.75 * this.fit, this.pos.z); }
  twin(on) { if (on && !this.clay) { this.clay = clay(this.kind); this.clay.scale.setScalar(this.s * 0.62); this.clay.rotation.y = -0.35; scene.add(this.clay); this.clayY = calm() || !ready ? 0 : 3; this.clayV = 0; } if (!on && this.clay) { const p = this.clay.position.clone(); scene.remove(this.clay); this.clay = null; crumble(p.setY(0.4)); } }
  step(dt, t) {
    const p = this.pos;
    if (this.mode === "home") { p.x = damp(p.x, this.home.x, 12, dt); p.z = damp(p.z, this.home.z, 12, dt); p.y = this.up.step(dt) + 0.06; this.up.to = this.lift ?? (this.hot > 0.5 ? 0.3 : 0); if (p.y < 0.03) { p.y = 0.03; this.up.v = Math.abs(this.up.v) * 0.3; } this.rx.to = -0.07; this.rz.to = 0; }
    else if (this.mode === "held") { const a = held.to, vx = this.vel.x, vy = this.vel.y; const nx = damp(p.x, a.x, 22, dt), ny = damp(p.y, a.y - this.H, 22, dt), nz = damp(p.z, a.z, 22, dt); this.vel.set((nx - p.x) / dt, (ny - p.y) / dt, (nz - p.z) / dt); p.set(nx, ny, nz); this.rz.v += clamp(this.vel.x - vx, -9, 9) * 0.42; this.rx.v += clamp(vy - this.vel.y, -9, 9) * 0.12; this.rx.to = 0; }
    else if (this.mode === "loose") { this.vel.y -= 26 * dt; p.addScaledVector(this.vel, dt); p.x = clamp(p.x, -11, 10); p.z = clamp(p.z, -1, 8.2); if (p.y < 0.06) { p.y = 0.06; if (this.vel.y < -3) { sparks.dust(p, 6, 0.7); this.grow.v -= 3; kick(0.08); } this.vel.set(this.vel.x * 0.55, -this.vel.y * 0.36, this.vel.z * 0.55); this.rz.v += this.vel.x * 0.5; } this.wait -= dt; if (this.wait < 0 && p.y < 0.3) { this.mode = "hop"; this.hopT = 0; this.a = p.clone(); } }
    else if (this.mode === "hop") { this.hopT += dt / 0.42; const k = Math.min(1, this.hopT); p.lerpVectors(this.a, this.home, ease.inOut(k)); p.y = 0.06 + Math.sin(k * PI) * 1.5; if (k >= 1) { this.mode = "home"; this.up.set(0); this.grow.v -= 4; sparks.dust(p, 6, 0.6); } }
    this.hot = damp(this.hot, this.want ? 1 : 0, 14, dt); this.turn.to = this.yaw + (this.hot > 0.4 ? Math.sin(t * 1.6) * 0.45 : 0); this.rz.x = clamp(this.rz.step(dt), -1.1, 1.1); this.rx.x = clamp(this.rx.step(dt), -0.9, 0.9); this.hang.rotation.set(this.rx.x, this.turn.step(dt), -this.rz.x); this.root.position.copy(p); this.root.position.x += this.jit ? Math.sin(t * 71) * this.jit : 0;
    const g = this.grow.step(dt), s = this.s * this.fit * this.k; this.hang.position.y = this.H * this.fit; this.obj.position.y = -this.H * this.fit; this.obj.scale.set(s * (1 - (g - 1) * 0.5), s * g, s * (1 - (g - 1) * 0.5)); this.flash = Math.max(0, this.flash - dt * 2.5);
    const u = Math.max(this.flash, this.heat ?? 0); for (const m of Object.values(this.mats)) { m.userData.u.uFlash.value = u * 0.5 + this.hot * 0.05; m.userData.u.uDead.value = this.stuck ? 0.85 : this.faded ?? 0; }
    this.blob.position.set(p.x, 0.13, p.z); this.blob.material.opacity = 0.62 * clamp(1 - (p.y - 0.06) / 3) * clamp(this.k); this.blob.visible = p.z > 1.6;
    if (this.clay) { this.clay.visible = this.mode !== "wait"; this.clayV -= 24 * dt; this.clayY += this.clayV * dt; if (this.clayY < 0) { this.clayY = 0; this.clayV = this.clayV < -2 ? -this.clayV * 0.35 : 0; } this.clay.position.set(Math.min(-0.72, this.home.x + this.wide * this.fit * 0.42 + 0.3), 0.06 + this.clayY, this.home.z - 0.42); }
  }
  remove() { this.twin(false); scene.remove(this.root, this.blob); this.tag.off(); this.hit.off(); this.del?.off(); }
}
function crumble(p) { for (let i = 0; i < 16; i++) sparks.add(sparks.color({ x: p.x + rnd(0.3), y: p.y + rnd(0.3), z: p.z + 0.2, vx: rnd(3), vy: 2 + Math.random() * 3, vz: rnd(2), g: 13, life: 0.7, size: 0.16 + Math.random() * 0.2, kind: 2, add: 0 }, ["#d98f6c", "#c27a58", "#eaa988"][i % 3], 0.9)); sparks.dust(p, 8, 0.6, "#ecc0a8"); }
function layRug() {
  const list = [...core.files(), ...(core.sending() ? [core.sending()] : [])], n = list.length, top = Math.max(4, Math.ceil(n / 2)), wide = 8.6;
  for (const [name, f] of files) if (!list.some((o) => o.name === name)) { f.remove(); files.delete(name); }
  list.forEach((f, i) => { let o = files.get(f.name); const fresh = !o; if (fresh) files.set(f.name, (o = new Treasure(f, i))); const row = i < top ? 0 : 1, gap = wide / top, k = row ? i - top : i; o.home.set(-4.95 - wide / 2 + gap * (k + (row ? (n - top === top ? 0.72 : 0.98) : 0.5)), 0.06, row ? 5.15 + 0.1 * (k % 2) : 2.4 + 0.42 * (k % 2)); o.fit = Math.min(1, 4.4 / top); o.word.classList.toggle("tight", top > 4); if (fresh) { o.pos.copy(o.home); if (ready && !calm()) { o.pos.y = 5; o.mode = "loose"; o.vel.set(0, -15, 0); o.wait = 0.12; o.grow.v = 5; } } });
}

/* ---- the space you give: chests that stretch, on a wooden stage as long as what you can spare */

const X0 = 0.72, X1 = 9.1, GAP = 0.36, BASE = 0.95, STAGE = 0.26, GZ = 4.15; let gives = [], per = 0.014; const post = new THREE.Group(); let postX = X1, codes = new Map();
{ const b = new Build(17), n = 13, w = (X1 - X0 + 0.75) / n; for (let i = 0; i < n; i++) b.add("paint", box(w - 0.04, 0.16, 2.3, 0.05, 2), "#a85a34", [X0 - 0.37 + w * (i + 0.5), STAGE - 0.08, GZ], [0, 0, 0], 1, 0.08); for (const z of [-1.16, 1.16]) b.add("metal", box(X1 - X0 + 0.95, 0.2, 0.1, 0.04), "#ffc02e", [(X0 + X1) / 2, STAGE - 0.09, GZ + z]); for (const x of [X0 - 0.25, X1 + 0.25]) for (const z of [-0.9, 0.9]) b.add("metal", ball(0.17, 14, 10), "#ffd24d", [x, 0.06, GZ + z]); scene.add(b.group(M)); const s = shadowBlob(11, 4.2, 0.5); s.position.set((X0 + X1) / 2, 0.012, GZ + 0.15); scene.add(s);
  const p = new Build(5); p.add("stone", box(0.42, 0.74, 0.5, 0.12, 2), "#f4c0b4", [0, 0.37, 0]).add("metal", torus(0.17, 0.05, 8, 20), "#ffc02e", [0, 0.72, 0], [PI / 2, 0, 0]).add("gem", ball(0.19, 8, 6), "#ff2348", [0, 0.86, 0]); post.add(p.group(M)); post.position.set(X1, STAGE, GZ + 0.35); scene.add(post); loot.solid([(X0 + X1) / 2, STAGE / 2, GZ], [(X1 - X0) / 2 + 0.4, STAGE / 2, 1.15]); }
const given = el("div", "word given"), freeWord = pin(el("div", "word"), (o) => o.set(post.position.x, STAGE + 1.25, GZ + 0.35), { ay: 1, edge: 14 });
function buildGives() {
  const list = core.friends(); if (gives.length !== list.length) { for (const g of gives) scene.remove(g.s.group); gives = list.map((f, i) => { const s = new Stretch(f.id, lookOf(f.id, i), 30 + i); s.group.position.set(0, STAGE, GZ); scene.add(s.group); const g = { id: f.id, s, blob: ground(s.group, 1, 2.3, 0.7, 0.012), solid: loot.solid([0, 0.8, GZ], [0.5, 0.5, 0.6]) };
    const w = el("div", "word"); g.b = el("b", "", f.name); g.sm = el("small"); w.append(g.b, g.sm); g.word = w; g.tag = pin(w, (o) => o.set(s.x.x + s.W.x / 2, 0, GZ + 1.25), { ay: 0.12 });
    const r = el("input", "hit"); r.type = "range"; r.min = 0; r.max = core.MOST; r.step = core.STEP; r.setAttribute("aria-label", `Space for ${f.name}, in GB`); r.oninput = () => { const got = core.give(f.id, Number(r.value)); r.value = got.size; tell(got.why); }; g.range = r; g.hit = pin(r, (o) => o.set(s.x.x + s.W.x / 2, STAGE + 0.75, GZ), { ay: 0.5, edge: null }); wire(r, { type: "give", id: f.id });
    s.onPop = (x, grew) => { if (!ready || calm()) return; const p = V(s.x.x + x, STAGE + (grew ? 1.05 : 0.5), GZ + 0.7); if (grew) { sparks.stars(p, 7, 3, 0.34); sparks.dust(V(p.x, STAGE + 0.05, GZ + 0.75), 3, 0.22, "#f6dcb4"); } else sparks.dust(V(p.x, STAGE + 0.05, GZ + 0.75), 3, 0.22, "#f6dcb4"); }; return g; }); }
  sizeGives(!ready);
}
const giveW = (size) => BASE + size * per;
function sizeGives(now) { const list = core.friends(), g = core.giving(), whole = g.friends + g.codes + g.spare; per = (X1 - X0 - 0.2 - list.length * BASE - (list.length - 1) * GAP) / Math.max(120, whole); for (const o of gives) { const f = core.friend(o.id); if (drag?.id !== o.id) { o.s.W.to = giveW(f.gets); if (now) o.s.W.set(o.s.W.to); } o.s.fill.to = f.gets ? clamp(f.using / f.gets) : 0; o.b.textContent = f.name; o.sm.textContent = f.leaving ? "Moving out" : f.gets ? gb(f.gets) : "Nothing yet"; o.range.value = f.gets; o.range.setAttribute("aria-valuetext", `${gb(f.gets)}, using ${gb(f.using)}`); o.range.disabled = Boolean(f.leaving); } postX = X0 + list.length * BASE + (list.length - 1) * GAP + per * (g.friends + g.spare) + 0.36; freeWord.e.textContent = g.spare ? `${gb(g.spare)} left` : "No room left"; given.textContent = `You give ${gb(g.friends)}`; given.hidden = core.codes().length > 1; }
function buildCodes() { // little sealed boxes for codes nobody has used yet
  const list = core.codes().slice(-4); for (const [c, o] of codes) if (!list.some((x) => x.code === c)) { scene.remove(o.g); o.tag.off(); codes.delete(c); if (ready && !core.codes().some((x) => x.code === c)) crumble(o.g.position.clone()); }
  list.forEach((c, i) => { let o = codes.get(c.code); if (!o) { const b = new Build(8), g = new THREE.Group(); b.add("wood", box(1.0, 0.62, 0.8, 0.08, 2), "#e8934a", [0, 0.31, 0]).add("cloth", box(0.2, 0.64, 0.83, 0.03), "#1f5fd6", [0, 0.315, 0]).add("cloth", box(1.03, 0.64, 0.2, 0.03), "#1f5fd6", [0, 0.315, 0]).add("paint", cyl(0.2, 0.22, 0.09, 18), "#d3122f", [0, 0.36, 0.42], [PI / 2, 0, 0]).add("paint", slab(star(5, 0.11, 0.05), 0.03, 0.01), "#ff6a7e", [0, 0.36, 0.475]); g.add(b.group(M)); scene.add(g); o = { g, y: ready && !calm() ? 7 : 0, v: 0, q: new Spring(0, 260, 12) }; codes.set(c.code, o); o.tag = pin(button("go blue small", `${gb(c.size)} code`, () => openCode(c.code)), (v) => (o.tight ? v.set(o.g.position.x, 0.2, 7.45) : v.set(o.g.position.x + 0.6, 0.3, 7.1)), { ax: 0, ay: 0.5 }); } o.tight = list.length > 2; o.tag.ax = o.tight ? 0.5 : 0; o.tag.e.textContent = o.tight ? gb(c.size) : `${gb(c.size)} code`; o.tag.e.setAttribute("aria-label", `${gb(c.size)} code`); o.x = 0.9 + i * (o.tight ? 0.98 : 2.3); o.g.position.x = o.x; o.g.position.z = 7.0; o.g.rotation.y = -0.12; });
}

/* ---- words that don't move much */

const diskWords = core.computer().disks.map((d, i) => { const w = el("div", "word big"), b = el("b", "", d.name), sm = el("small"); w.append(b, sm); const c = mine[i], x = i ? -2.55 : -9.35; const o = { w, sm, c }; pin(w, (v) => v.set(x, 0.3, -1.55), { ay: 0.3 }); o.hit = pin(button("hit", d.name, () => pick({ type: "disk", i })), (v) => v.set(c.group.position.x, DAIS + 1.5, -4), { ay: 0.5, edge: null }); o.hit.e.style.cssText = i ? "width:13vw;height:16vw" : "width:28vw;height:20vw"; wire(o.hit.e, { type: "disk", i }); return o; });
const askBtn = button("go", "Request storage", () => (core.request() ? openAsk() : core.ask(100))); pin(askBtn, (v) => v.set(-6.15, 0.3, -1.55), { ay: 0.3 });
const rugSide = el("div", "side"), addBtn = button("go green", "Add a file", () => tell(core.send()?.no)), room = el("div", "word"); rugSide.append(addBtn, room); pin(rugSide, (v) => v.set(-9.2, 0, 7.5), { ax: 0, ay: 1, edge: 14 });
const giveSide = el("div", "side"), codeBtn = button("go blue", "Make a code", () => makeCode()), enterBtn = button("go wood", "Enter a code", () => openEnter()); giveSide.append(given, enterBtn, codeBtn); pin(giveSide, (v) => v.set(9.2, 0, 7.5), { ax: 1, ay: 1, edge: 14 });
const pauseBtn = button("go wood small", "Pause", () => core.pause()); pauseBtn.hidden = true; const pausePin = pin(pauseBtn, (v) => { const f = files.get(core.sending()?.name); f ? v.set(f.home.x, 0.05, f.home.z + 0.42) : v.set(0, -9, 0); }, { dy: 46 });

function refresh() {
  const ds = core.computer().disks; diskWords.forEach((o, i) => { const d = ds[i]; if (!d) return; o.sm.textContent = d.full ? "Almost full" : `${gb(d.left)} free`; o.sm.className = d.full ? "warn" : ""; o.hit.e.setAttribute("aria-label", `${d.name}, ${gb(d.size - d.left)} of ${gb(d.size)} full`); if (i) o.c.fill.to = clamp((d.size - d.left) / d.size); });
  askBtn.textContent = core.request() ? "Show your code" : "Request storage"; note.want = Boolean(core.request());
  for (const f of core.friends()) { const v = friends.get(f.id); if (!v) continue; v.chest.fill.to = level(f); v.chest.size.to = grown(f); v.sm.textContent = f.on ? "" : "Off"; v.word.classList.toggle("off", !f.on); v.hit.e.setAttribute("aria-label", `${f.name}, ${f.on ? "on" : "off"}, ${gb(f.used)} of ${gb(f.gives)} used`); }
  const s = core.sending(), newest = core.files().filter((f) => f.original).at(-1)?.name; for (const f of core.files()) { const o = files.get(f.name); if (!o) continue; o.stuck = f.stuck; o.twin(Boolean(f.original)); o.sm.textContent = ""; if (f.original && !o.del) o.del = pin(button("go small", "Delete original", () => core.deleteOriginal(f.name)), (v) => v.set(o.home.x, 0.05, o.home.z + 0.42), { dy: 0 }); if (o.del) { o.del.dy = o.tag.h + 7; o.del.e.hidden = files.size > 8 && f.name !== newest; if (!f.original) { o.del.off(); o.del = null; } } o.hit.e.setAttribute("aria-label", `${f.name}, ${gb(f.size)}, with ${core.names(f.with.map((id) => core.friend(id).name))}`); }
  if (s) { const o = files.get(s.name); if (o) { o.sm.textContent = s.paused ? "Paused" : `Sending to ${core.friend(s.to).name}`; o.hit.e.setAttribute("aria-label", `${s.name}, sending`); pausePin.dy = o.tag.h + 5; } pauseBtn.textContent = s.paused ? "Resume" : "Pause"; } pauseBtn.hidden = !s; addBtn.disabled = Boolean(s);
  room.textContent = `${gb(core.drive().free)} free with friends`; codeBtn.disabled = core.giving().spare < 10; sizeGives(false); drawTip();
}
const note = new THREE.Group(); { const b = new Build(2), side = [0, 0, PI / 2]; b.add("cloth", cyl(0.17, 0.17, 1.15, 20), "#ffe9bd", [0, 0.2, 0], side).add("paint", cyl(0.185, 0.185, 0.2, 20), "#d3122f", [0, 0.2, 0], side).add("paint", ball(0.12, 12, 10), "#d3122f", [0, 0.24, 0.17], [0, 0, 0], [1, 1, 0.5]); for (const s of [-1, 1]) b.add("metal", ball(0.11, 12, 10), "#ffc02e", [s * 0.65, 0.2, 0]); note.add(b.group(M)); note.position.set(-5.35, 0.62, -2.15); note.rotation.y = 0.25; note.scale.setScalar(0.001); scene.add(note); }

/* ---- the tip: what you're pointing at, in one line, with its buttons once you click */

const tip = el("div"), tipText = el("p"), tipRow = el("div", "row"); tip.id = "tip"; tip.append(tipText, tipRow); tip.hidden = true; let hover = null, chosen = null, noteText = "", noteTimer = 0; const tipSpot = V(0, 0, 0); pin(tip, (v) => v.copy(tipSpot), { ay: 1, edge: 12 });
const same = (a, b) => a === b || (a && b && a.type === b.type && a.id === b.id && a.name === b.name && a.i === b.i);
function wire(e, what) { e.addEventListener("focus", () => { if (e.matches(":focus-visible")) point(what); }); e.addEventListener("blur", () => { if (same(hover, what)) point(null); }); }
function tell(text) { if (!text) return; noteText = text; clearTimeout(noteTimer); noteTimer = setTimeout(() => { noteText = ""; drawTip(); }, 3200); say(text); drawTip(); }
function pick(what) { chosen = same(chosen, what) ? null : what; if (what?.type === "friend") { const v = friends.get(what.id); if (core.friend(what.id).on) { v.chest.jump(4); if (!calm()) loot.burst(v.at.clone().setY(v.at.y + 1.6), 4, 4.5); } else { v.rattle = 0.5; } } if (what?.type === "disk") { mine[what.i].squash.v -= 3; heave(what.i ? 2 : 7, mine[what.i]); } if (what?.type === "file") { const f = files.get(what.name); if (f) { f.grow.v += 3; f.flash = 0.5; sparks.stars(f.top, 6, 2.5, 0.3); } } drawTip(); light(); }
function point(what) { if (same(hover, what)) return; hover = what; drawTip(); light(); }
function drawTip() {
  const w = chosen ?? hover; tipRow.replaceChildren(); let text = "";
  if (w?.type === "file") { const f = core.files().find((o) => o.name === w.name), o = files.get(w.name); if (f && o) { text = `${gb(f.size)} with ${core.names(f.with.map((id) => core.friend(id).name))}${f.here || f.original ? ", and on this computer" : ""}`; if (chosen) { const act = (cls, t, go) => tipRow.append(button("go small " + cls, t, go)); act("green", "Open", () => { const got = core.open(f.name); tell(got.no); }); if (f.original && o.del?.e.hidden) act("", "Delete original", () => { core.deleteOriginal(f.name); chosen = null; drawTip(); }); if (!f.original) act("blue", f.here ? "Remove from here" : "Keep a copy here", () => core.keep(f.name, !f.here)); } tipSpot.set(o.home.x, o.H * o.fit + (o.home.z > 4 ? 0.75 : 0.5), o.home.z); } else if (o) { const s = core.sending(); text = `${gb(s?.size ?? 0)}, going to ${core.names((s?.both ?? []).map((id) => core.friend(id).name))}`; tipSpot.set(o.home.x, o.H * o.fit + 0.9, o.home.z); } }
  if (w?.type === "friend") { const f = core.friend(w.id), v = friends.get(w.id); text = f.on ? `${gb(f.used)} of ${gb(f.gives)} used` : `${f.name}'s PC is off. ${gb(f.used)} of yours is safe inside.`; tipSpot.set(v.at.x, v.at.y + 2.35, v.at.z); }
  if (w?.type === "disk") { const d = core.computer().disks[w.i]; text = `${gb(d.size - d.left)} of ${gb(d.size)} full`; tipSpot.set(mine[w.i].group.position.x, w.i ? 4.3 : 5.0, -3.6); }
  if (w?.type === "give") { const f = core.friend(w.id), o = gives.find((g) => g.id === w.id); text = f.leaving ? `${f.name} is moving ${gb(f.using)} out` : `${f.name} is using ${gb(f.using)} of ${gb(f.gets)}`; if (chosen && f.using && !f.leaving) tipRow.append(button("go small", "Take it back", () => core.takeBack(f.id))); tipSpot.set(o.s.x.x + o.s.W.to / 2, STAGE + 2.0, GZ - 0.4); }
  if (noteText) { text = noteText; if (!w) tipSpot.set(lastNote.x, lastNote.y, lastNote.z); } if (tipText.textContent !== text || tip.hidden) { tip.style.animation = "none"; tip.offsetWidth; tip.style.animation = ""; } tipText.textContent = text; tip.hidden = !text;
}
const lastNote = V(-4.95, 1.4, 6);
function light() { // coins march from a file to whoever has it
  const w = hover ?? chosen, lines = []; const f = w?.type === "file" && core.files().find((o) => o.name === w.name), who = new Set(f ? f.with : []), top = (v) => V(v.at.x, v.at.y + 1.35, v.at.z + 0.2);
  if (f && files.has(f.name)) { const a = files.get(f.name).home.clone(); a.y = files.get(f.name).H + 0.2; for (const id of f.with) lines.push(arc(a, top(friends.get(id)), 2.6)); if (f.here || f.original) lines.push(arc(a, V(-7.4, 4.6, -3.4), 1.8)); }
  if (w?.type === "friend") for (const n of core.friend(w.id).files) { const o = files.get(n); if (o && lines.length < 3) lines.push(arc(top(friends.get(w.id)), V(o.home.x, o.H * o.fit + 0.15, o.home.z), 2.2)); }
  march.to(lines.length ? lines : null); for (const v of friends.values()) { v.glow = f ? who.has(v.id) : w?.type === "friend" && w.id === v.id; v.fade = f && !who.has(v.id); if (v.glow && f) v.chest.jump(2.6); }
  for (const o of files.values()) { o.want = w?.type === "file" ? w.name === o.name : w?.type === "friend" && core.friend(w.id).files.includes(o.name); }
  for (const g of gives) g.want = w?.type === "give" && w.id === g.id;
}

/* ---- the scroll */

const sheet = el("div"); sheet.id = "scroll"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); document.body.append(sheet); let mode = null, back = null;
function unroll(kind, from, tint, code) { if (!mode) back = document.activeElement; mode = kind; sheet.replaceChildren(); sheet.classList.add("on"); layer.classList.add("quiet"); chosen = hover = null; drawTip(); light(); sheet.style.setProperty("--u", scroll.unit + "px"); scroll.start(from); scroll.letters(code, tint); }
function rollUp() { if (!mode) return; mode = null; sheet.classList.remove("on"); layer.classList.remove("quiet"); scroll.stop(); if (back?.isConnected) back.focus({ preventScroll: true }); }
function codeSheet({ title, size, code, hint, tint, from, step, cancel, kind }) {
  unroll(kind, from, tint, code); const head = el("div", "head"), h = el("h2", "", title), less = button("go wood", "−", () => step(size - 10)), more = button("go wood", "+", () => step(size + 10)); less.setAttribute("aria-label", "Less space"); more.setAttribute("aria-label", "More space"); less.disabled = size <= 10; head.append(...(step ? [less, h, more] : [h]));
  const w = el("div", "wax"), t = el("span", "copy", code); w.append(t); const p = el("p", "hint", hint), row = el("div", "row"), copy = button("go green", "Copy code", async () => { try { await navigator.clipboard.writeText(code); } catch { const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand("copy"); getSelection().removeAllRanges(); } copy.textContent = "Copied"; say("Copied"); setTimeout(() => (copy.textContent = "Copy code"), 1600); });
  row.append(copy, button("go", cancel.text, cancel.go), button("go wood", "Done", rollUp)); sheet.setAttribute("aria-label", title); sheet.append(head, w, p, row); copy.focus({ preventScroll: true }); return { less, more };
}
const bigMouth = V(-8, 4.6, -3), giveSpot = V(8, 1, 3);
function openAsk() { const r = core.request(); if (!r) return; const { more } = codeSheet({ kind: "ask", title: `Ask for ${gb(r.size)}`, size: r.size, code: r.code, hint: "Send this code to a friend. When they say yes, their chest shows up here.", tint: "#b80f28", from: bigMouth, step: (n) => core.ask(clamp(n, 10, 500), r.disk), cancel: { text: "Cancel request", go: () => core.cancelRequest() } }); more.disabled = r.size >= 500; }
function openCode(code) { const c = core.codes().find((o) => o.code === code); if (!c) return; const spare = core.giving().spare + c.size, { more } = codeSheet({ kind: "code", title: `Give ${gb(c.size)}`, size: c.size, code: c.code, hint: `Send this code to a friend and they can keep files with you. ${c.left}.`, tint: "#1546b4", from: giveSpot, step: (n) => { core.cancelCode(c.code); const got = core.giveCode(clamp(n, 10, spare)); if (got.code) openCode(got.code); }, cancel: { text: "Cancel code", go: () => { core.cancelCode(c.code); rollUp(); } } }); more.disabled = c.size + 10 > spare; }
function makeCode() { const got = core.giveCode(Math.min(50, core.giving().spare)); if (got.no) return lastNote.set(6, 1, 6), tell(got.no); openCode(got.code); }
function openEnter() {
  unroll("enter", V(4, 0.5, 6), "#0b7a40", ""); sheet.setAttribute("aria-label", "Enter a code"); const head = el("div", "head"); head.append(el("h2", "", "Enter a code")); const w = el("div", "wax"), input = el("input"), slots = el("div", "slots"), p = el("p", "hint", "Type or paste the code your friend sent you."), row = el("div", "row"); input.setAttribute("aria-label", "Code"); input.autocomplete = "off"; input.spellcheck = false; input.maxLength = 12;
  const dots = Array.from({ length: 8 }, (_, i) => { const d = el("i"); d.style.setProperty("--x", (i - 3.5) * 0.44 + (i > 3 ? 0.1 : -0.1)); slots.append(d); return d; }), clean = () => input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const mark = () => { const n = clean().length; dots.forEach((d, i) => { d.style.visibility = i < n ? "hidden" : ""; d.classList.toggle("next", i === n); }); scroll.letters(clean(), "#0b7a40"); }; input.oninput = () => { mark(); p.textContent = "Type or paste the code your friend sent you."; p.classList.remove("bad"); };
  const use = () => { const got = core.redeem(clean()); if (got.no) { p.textContent = got.no; p.classList.add("bad"); say(got.no); scroll.shake = calm() ? 0 : 1; input.focus(); return; } const gave = !/gave you/.test(got.ok); rollUp(); if (gave) { lastNote.set(5, 2.4, GZ); tell(got.ok); } }; input.onkeydown = (e) => { if (e.key === "Enter") use(); };
  w.append(slots, input, el("span", "ring")); row.append(button("go green", "Use code", use), button("go wood", "Cancel", rollUp)); sheet.append(head, w, p, row); mark(); input.focus({ preventScroll: true });
}
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (mode) rollUp(); else { chosen = null; point(null); drawTip(); light(); } } if (e.key === "Tab" && mode) { const all = [...sheet.querySelectorAll("button:not([disabled]), input")], i = all.indexOf(document.activeElement); e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus(); } });

/* ---- sending: wind up, leap, fly, land */

const flight = { on: false }, WIND = 0.34;
function takeOff(s) {
  let item = files.get(s.name); if (!item) { layRug(); item = files.get(s.name); } if (flight.ghost) scene.remove(flight.ghost);
  const v = friends.get(s.to); Object.assign(flight, { on: true, name: s.name, to: s.to, copy: s.copy, p: s.part, item, v, gone: false }); flight.ghost = treasure(item.kind, item.mats, 0); flight.ghost.visible = false; scene.add(flight.ghost); refresh();
}
function chart(item, v) { const a = item.top, b = V(v.at.x, v.at.y + 1.1, v.at.z); const q = lerp(0.6, 2.6, clamp((b.x + 1) / 11)); return new THREE.CatmullRomCurve3([a, V(a.x - 0.3, a.y + 2.6, a.z + 0.5), V(lerp(a.x, q, 0.6), 6.6, 7.8), V(q + 0.5, 6.1, 8.3), V(q + 2.0, 7.5, 7.6), V(q + 0.7, 8.85, 6.7), V(q - 0.7, 7.5, 6.1), V(q + 0.4, 6.35, 5.2), V(lerp(q, b.x, 0.62), 6.9, 1.4), V(b.x - 0.05, b.y + 2.4, b.z + 0.4), b], false, "centripetal"); }
function fly(dt, t) {
  const s = core.sending(), f = flight; if (!f.on) return; if (s && s.copy === f.copy && s.name === f.name && !f.rush) { if (!s.paused) f.p += dt / 3.2; f.p = Math.max(0, f.p + (s.part - f.p) * Math.min(1, dt * 7)); }
  if (f.rush) f.p = Math.min(1, f.p + dt * 7); if (calm()) { f.item.heat = 0.25; comet.hide(); if (f.rush) f.rush(); return; }
  const it = f.item, q = clamp(f.p / WIND);
  if (f.p < WIND) { // wind up: sink, shake, pull in sparks
    it.lift = 0.25 + q * 0.35; it.grow.to = 1 - 0.34 * q ** 2; it.jit = 0.05 * q ** 2; it.heat = q ** 2 * 0.75; if (Math.random() < dt * (20 + q * 90)) { const a = Math.random() * 6.3, r = 1.5 + Math.random(), c = it.top; sparks.add(sparks.color({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.7, z: c.z + 0.4, vx: -Math.cos(a) * r * 2.4, vy: -Math.sin(a) * r * 1.7, vz: -0.6, life: 0.4, size: 0.34, spin: 5 }, "#ffd24d", 1.8)); }
    f.v.chest.ajar = damp(f.v.chest.ajar, 0, 6, dt); return; }
  if (!f.gone) { f.gone = true; it.grow.to = 1; it.grow.v = 9; it.up.v = 7; it.jit = 0; it.heat = 0; it.lift = 0; it.flash = 1; f.curve = chart(it, f.v); f.ghost.visible = true; sparks.ring(it.top, 5); sparks.stars(it.top, 22, 6, 0.55); sparks.dust(it.home, 12, 1); loot.burst(it.top, 7, 6); kick(0.16); }
  const k = clamp((f.p - WIND) / (1 - WIND)), u = clamp(k + 0.06 * Math.sin(k * PI * 2)), g = f.ghost, base = it.s * it.fit; f.curve.getPoint(u, g.position); const near = Math.sin(clamp(u * 1.1) * PI), end = smooth(0.86, 1, u); g.scale.setScalar(base * lerp(1 + near * 0.35, 0.5, end)); g.position.y -= it.H * 0.4 * (1 - end * 0.5); g.rotation.set(Math.sin(u * 9) * 0.35, u * PI * 6, Math.sin(u * PI * 2) * -0.45); comet.draw(f.curve, u, t);
  if (Math.random() < dt * 60) sparks.add(sparks.color({ x: g.position.x + rnd(0.4), y: g.position.y + 0.5 + rnd(0.4), z: g.position.z + rnd(0.3), g: 2, life: 0.7, size: 0.4, spin: rnd(5) }, Math.random() < 0.5 ? "#fff0b0" : "#ffc53a", 1.7));
  const c = f.v.chest, near2 = smooth(0.45, 0.95, u); c.ajar = near2 * 0.28; c.lean.to = (g.position.x < f.v.at.x ? 1 : -1) * near2 * 0.1 * (1 - end); c.squash.to = near2 * 0.09; c.lit = Math.max(c.lit, near2); if (u > 0.7 && !f.hop) { f.hop = true; c.jump(3.4); }
  if (f.rush && f.p >= 1) f.rush();
}
function land(to, size, last) {
  const f = flight, v = f.v, c = v.chest; f.rush = null; f.hop = false; f.on = false; scene.remove(f.ghost); f.ghost = null; f.item.heat = 0; f.item.jit = 0; f.item.lift = null; f.item.grow.to = 1; comet.hide(); c.ajar = 0; c.lean.to = 0; c.squash.to = 0; refresh();
  const mouth = V(v.at.x, v.at.y + 1.5, v.at.z + 0.3); c.flash = 1; c.lit = 1.6; float(`+${gb(size)}`, V(v.at.x, v.at.y + 2.9, v.at.z + 0.4)); say(`${f.name} reached ${core.friend(to).name}`); if (calm()) return;
  freeze(0.085); kick(0.42); c.squash.v = -8.5; c.lift.v -= 5; c.lean.v = 1.6; sparks.ring(mouth, 7); sparks.stars(mouth, 30, 7.5, 0.6); sparks.dust(v.at, 14, 1.2);
  for (const [id, o] of friends) if (id !== to && core.friend(id).on) o.chest.squash.v -= 1.6; after(0.17, () => { c.squash.v = 10; c.lift.v = 8; c.flash = 0.7; loot.burst(mouth, last ? 26 : 18, 7.5, { up: 1.15 }); sparks.stars(mouth, 22, 9, 0.5); play(0.9, (k) => (v.beam = 1 - k)); });
}

/* ---- a friend's PC shutting off, and coming back */

function shutOff(id) {
  const v = friends.get(id), c = v.chest; c.shut = true; c.ajar = 0; v.beam = 0; if (calm()) { c.lift.set(0); c.dead = 1; v.torch.lit = 0; v.chains.show(true); return; }
  c.squash.v += 4; c.lift.v = 5; after(0.1, () => { c.lift.v = -17; }); after(0.2, () => { kick(0.34); c.squash.v = -8; sparks.dust(V(v.at.x, v.at.y + 1, v.at.z + 0.6), 14, 1.3); loot.burst(V(v.at.x, v.at.y + 1.4, v.at.z + 0.8), 5, 4); }); after(0.34, () => v.chains.show()); after(0.52, () => { c.squash.v = -5; c.lean.v = 1.4; });
  after(0.76, () => { kick(0.2); c.squash.v = -4; sparks.stars(V(v.at.x, v.at.y + 0.85, v.at.z + 1), 9, 3.5, 0.35, ["#ffffff", "#dfe6ff"]); }); play(0.55, (k) => (c.dead = k), { delay: 0.6 }); play(0.3, (k) => (v.torch.lit = 1 - k), { delay: 0.78, done: () => (v.smoke = 1.1) });
}
function comeBack(id) {
  const v = friends.get(id), c = v.chest; if (calm()) { c.shut = false; c.lift.set(c.open); c.dead = 0; v.torch.lit = 1; v.chains.hide(); return; }
  v.rattle = 0.55; play(0.5, (k) => { c.dead = 1 - k * 0.4; v.crack = k; }); after(0.56, () => {
    v.crack = 0; v.rattle = 0; v.chains.burst(); c.shut = false; c.lift.v = 17; c.flash = 1; c.dead = 0; c.lit = 2; freeze(0.08); kick(0.5); const m = V(v.at.x, v.at.y + 1.3, v.at.z + 0.4); sparks.ring(m, 8); sparks.stars(m, 34, 8, 0.6); c.jump(5.5); loot.burst(m, 15, 7.5); play(1.7, (k) => (v.beam = 1.5 * (1 - k)), { ease: ease.in });
    after(0.16, () => { play(0.45, (k) => (v.torch.lit = k), { ease: ease.back }); sparks.stars(V(v.torch.group.position.x, v.at.y + 1.9, -4.2), 12, 3.5, 0.4, ["#ff9d2e", "#ffd24d"]); }); });
}

/* ---- a friend says yes: a new chest drops in */

const heroes = new Map(), hero = (id) => { const look = lookOf(id); if (!heroes.has(look)) { const c = new Chest({ look, w: 2.7, h: 1.6, d: 1.9, lidH: 0.88, coins: 120, gems: 14, seed: 3 }); c.group.visible = false; c.fill.set(1); scene.add(c.group); heroes.set(look, c); } return heroes.get(look); };
const blob = shadowBlob(5, 3.6, 0); blob.position.set(-0.45, 0.05, 0.95); scene.add(blob); let gifts = [], giving = false, star1 = null;
function gift(g) { gifts.push(g); if (!giving) nextGift(); }
function nextGift() {
  const g = gifts.shift(); if (!g) return; const v = friends.get(g.id), words = `${g.name} gave you ${gb(g.size)}`; say(words); if (calm()) { v.chest.flash = 1; float(words, V(0.2, 5, 0.6), "wow"); return nextGift(); }
  giving = true; const c = hero(g.id), at = V(-0.45, 0, 0.9); play(0.6, (k) => (focus = k), { ease: ease.inOut }); star1 = { c, beam: 0, fan: 0 }; Object.assign(c, { shut: true, dead: 0, flash: 0, ajar: 0 }); c.lift.set(0); c.squash.set(0); c.lean.set(0); c.group.visible = true; c.group.scale.setScalar(1.12); c.group.rotation.set(0, 0, 0);
  play(0.52, (k, r) => { c.group.position.set(at.x, 13 * (1 - k), at.z); c.group.rotation.z = (1 - r) * 0.5; blob.material.opacity = r * 0.62; star1.beam = 0.5; if (Math.random() < 0.7) sparks.add(sparks.color({ x: at.x + rnd(1.1), y: 13 * (1 - k) + 2, z: at.z, vy: 3, life: 0.5, size: 0.5 }, "#ffe28a", 1.8)); }, { ease: ease.in, done: () => {
    freeze(0.1); kick(0.85); c.squash.v = -11; sparks.dust(at, 24, 2.4); sparks.ring(V(at.x, 0.6, at.z), 11); sparks.stars(V(at.x, 0.8, at.z), 18, 7, 0.5); star1.beam = 0; for (const o of [...mine, ...[...friends.values()].map((f) => f.chest)]) o.squash.v -= 2.4; for (const f of files.values()) f.up.v += 2 + Math.random() * 2.5; for (const s of gives) s.s.squash.v -= 2.5;
    for (const d of [0.28, 0.46, 0.62]) after(d, () => { c.lean.v = rnd(1) > 0 ? 3.2 : -3.2; c.squash.v += 4; c.flash = 0.45; sparks.stars(V(at.x, 1.8, at.z + 0.9), 7, 4, 0.35); });
    after(0.86, () => { c.shut = false; c.lift.v = 20; c.flash = 1; c.lit = 2.5; freeze(0.07); kick(0.5); c.jump(4); const m = V(at.x, 2, at.z + 0.2); sparks.ring(m, 10); sparks.stars(m, 60, 11, 0.7, ["#ffd24d", "#fff3c0", "#ff6f91", "#5fe0ff", "#7dffb0"]); loot.burst(m, 34, 9.5, { up: 1.2, gem: 0.25 }); float(words, V(-0.45, 4.5, 0.9), "wow"); play(1.25, (k) => { star1.beam = 1.7 * (1 - k ** 3); star1.fan = 0.75 * Math.min(1, k * 6) * (1 - k ** 4); }); });
    after(2.05, () => { play(0.75, (k) => (focus = 1 - k), { delay: 0.1, ease: ease.inOut }); c.shut = true; c.lift.v = -14; c.squash.v = -6; const a = at.clone(), b = V(v.at.x, v.at.y + 0.9, v.at.z), path = new THREE.QuadraticBezierCurve3(a, V(lerp(a.x, b.x, 0.45), 8, 1), b); play(0.55, (k, r) => { path.getPoint(k, c.group.position); c.group.scale.setScalar(lerp(1.12, 0.25, ease.in(r))); c.group.rotation.y = k * PI * 4; blob.material.opacity = 0.62 * (1 - r); if (Math.random() < 0.8) sparks.add(sparks.color({ x: c.group.position.x + rnd(0.5), y: c.group.position.y + 0.8 + rnd(0.5), z: c.group.position.z, g: 3, life: 0.6, size: 0.45, spin: 4 }, "#ffd24d", 1.8)); }, { delay: 0.2, ease: ease.inOut, done: () => { c.group.visible = false; star1 = null; const m = V(v.at.x, v.at.y + 1.5, v.at.z + 0.3); holdSize.delete(g.id); refresh(); v.chest.flash = 1; v.chest.lit = 2; v.chest.jump(4.5); v.chest.size.v = 3; freeze(0.06); kick(0.35); sparks.ring(m, 7); sparks.stars(m, 26, 7, 0.5); loot.burst(m, 14, 7); giving = false; nextGift(); } }); });
  } });
}
const holdSize = new Map();

/* ---- your chest never stops spilling */

function heave(n = 5, c = big) { if (calm()) return; c.squash.v += 4; c.lift.v += c === big ? 1.6 : 2; const p = c.group.position; for (let i = 0; i < n; i++) loot.pop(V(p.x + rnd(c === big ? 1.9 : 0.8), p.y + c.h + (c === big ? 1.75 : 0.7), p.z + 0.5), V(rnd(1.6), 2.5 + Math.random() * 2.5, 2.4 + Math.random() * 1.6), Math.random() < 0.16, 5); }
loot.solid([0, -0.5, 1], [20, 0.5, 10]); loot.solid([0, 5, -7.7], [20, 6, 0.5]); loot.solid([-6.9, 0.15, -4.2], [6.55, 0.15, 2.85]); loot.solid([-7.1, 0.45, -4.4], [6.35, 0.15, 2.55]); loot.solid([-8.05, 1.8, -4.35], [2.95, 1.25, 1.6]); loot.solid([-8.05, 3.75, -3.6], [2.5, 0.12, 1.35], { tilt: [0.72, 0, 0], rub: 0.12 }); loot.solid([-2.55, 1.35, -4.35], [1.5, 0.78, 1.08]);
let spillIn = 1, heaveIn = 5;
function overflow(dt) { if (calm() || !ready) return; if ((spillIn -= dt) < 0) { spillIn = 0.28 + Math.random() * 0.5; loot.pop(V(-8.05 + rnd(2.1), 4.75, -3.7), V(rnd(0.5), 0.6, 1.2), Math.random() < 0.13, 5.5); } if ((heaveIn -= dt) < 0) { heaveIn = 5 + Math.random() * 3; heave(6); } big.lift.v += rnd(0.5) * Math.min(1, dt * 40); }

/* ---- hands: point, click, pick up, stretch */

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(9, 9), plane = new THREE.Plane(), hitAt = V(), boxes = new THREE.Box3(), look2 = new THREE.Vector2(); let drag = null, held = { to: V() }, inside = false;
const aim = (e) => { mouse.set((e.clientX / stage.W) * 2 - 1, 1 - (e.clientY / stage.H) * 2); ray.setFromCamera(mouse, camera); };
function under() {
  let best = null, near = 1e9; const test = (what, x0, y0, z0, x1, y1, z1) => { boxes.min.set(x0, y0, z0); boxes.max.set(x1, y1, z1); if (ray.ray.intersectBox(boxes, hitAt)) { const d = hitAt.distanceTo(ray.ray.origin); if (d < near) { near = d; best = what; } } };
  for (const o of files.values()) { const w = Math.max(0.55, (o.wide * o.fit) / 2); test({ type: "file", name: o.name }, o.home.x - w, 0, o.home.z - 0.5, o.home.x + w, o.H * o.fit + 0.1, o.home.z + 0.45); }
  for (const g of gives) test({ type: "give", id: g.id }, g.s.x.x - 0.05, STAGE, GZ - 0.6, g.s.x.x + g.s.W.x + 0.5, STAGE + 1.5, GZ + 0.7);
  for (const v of friends.values()) test({ type: "friend", id: v.id }, v.at.x - 1.05, v.at.y, v.at.z - 0.75, v.at.x + 1.05, v.at.y + 1.9, v.at.z + 0.8);
  test({ type: "disk", i: 0 }, -11, DAIS, -5.9, -5.1, 5, -2.7); test({ type: "disk", i: 1 }, -4.1, DAIS, -5.4, -1.05, 3.4, -3.2); return best;
}
canvas.addEventListener("pointermove", (e) => {
  aim(e); inside = true; look2.copy(mouse);
  if (drag?.type === "file") { if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.moved = true; chosen = null; point(null); const o = drag.o; o.mode = "held"; o.flash = 0.4; o.vel.set(0, 0, 0); sparks.stars(o.top, 8, 3, 0.35); plane.setFromNormalAndCoplanarPoint(V(0, 0.32, 0.95).normalize(), o.top.setZ(Math.min(5.4, o.home.z + 1.2))); canvas.style.cursor = "grabbing"; } if (drag.moved && ray.ray.intersectPlane(plane, hitAt)) held.to.copy(hitAt); overWhat(); return; }
  if (drag?.type === "give") { stretch(); return; }
  const w = under(); point(w); canvas.style.cursor = w?.type === "give" ? "ew-resize" : w?.type === "file" ? "grab" : w ? "pointer" : ""; plane.set(V(0, 1, 0), -0.25); loot.point(!w && ray.ray.intersectPlane(plane, hitAt) && hitAt.z > -1.2 && hitAt.z < 9 ? { x: hitAt.x, y: 0.28, z: hitAt.z } : null);
});
canvas.addEventListener("pointerleave", () => { inside = false; look2.set(0, 0); loot.point(null); if (!drag) point(null); });
canvas.addEventListener("pointerdown", (e) => {
  if (e.button || !ready) return; if (mode) return rollUp(); aim(e); const w = under(); if (!w) { chosen = null; drawTip(); light(); plane.set(V(0, 1, 0), 0); if (ray.ray.intersectPlane(plane, hitAt) && !calm()) { sparks.stars(hitAt.setY(0.3), 6, 3, 0.3); loot.burst(hitAt.setY(0.4), 2, 5); } return; }
  try { canvas.setPointerCapture(e.pointerId); } catch {} if (w.type === "file") { drag = { ...w, o: files.get(w.name), x: e.clientX, y: e.clientY }; if (core.sending()?.name === w.name) drag = null, pick(w); }
  else if (w.type === "give") { const g = gives.find((o) => o.id === w.id); if (core.friend(w.id).leaving) return pick(w); grab(); drag = { ...w, g, x0: hitAt.x, w0: g.s.W.x, x: e.clientX, was: core.friend(w.id).gets }; g.s.W.k = 900; g.s.W.c = 48; chosen = null; } else pick(w);
});
const grab = () => { plane.set(V(0, 0, 1), -(GZ + 0.6)); ray.ray.intersectPlane(plane, hitAt); };
function stretch() {
  grab(); const g = drag.g, want = drag.w0 + hitAt.x - drag.x0, size = (want - BASE) / per; if (Math.abs(hitAt.x - drag.x0) > 0.06) drag.moved = true; if (!drag.moved) return; const got = core.give(drag.id, size); const lim = giveW(got.size), over = got.why ? want - lim : 0; g.s.W.to = Math.max(0.6, got.why ? lim + Math.atan(over * 0.8) * 0.2 : want); g.range.value = got.size;
  if (got.why && !drag.stuck) { drag.stuck = true; tell(got.why); if (over > 0 && !calm()) { postV = 3; kick(0.15); sparks.dust(V(post.position.x, 0.8, GZ + 0.6), 6, 0.5); } } if (!got.why) { if (drag.stuck) { noteText = ""; } drag.stuck = false; } if (got.why && over > 0) postLean = Math.min(0.3, over * 0.1); else postLean = 0; drawTip();
}
let postLean = 0, postV = 0, postA = 0;
const drop = () => { const d = drag; drag = null; canvas.style.cursor = ""; if (!d) return; if (d.type === "give") { d.g.s.W.k = 320; d.g.s.W.c = 15; postLean = 0; if (!d.moved) pick({ type: "give", id: d.id }); sizeGives(false); return; }
  if (!d.moved) return pick({ type: "file", name: d.name }); const o = d.o, w = d.over; mine[0].ajar = 0; for (const v of friends.values()) v.chest.ajar = 0;
  const jump = (to, then) => { o.mode = "tween"; const a = o.pos.clone(), c = new THREE.QuadraticBezierCurve3(a, V((a.x + to.x) / 2, Math.max(a.y, to.y) + 1.6, (a.z + to.z) / 2), to); play(0.36, (k) => { c.getPoint(k, o.pos); o.k = 1 - k * 0.55; }, { ease: ease.in, done: then }); };
  const spit = (from) => { o.k = 1; o.pos.copy(from); o.mode = "loose"; o.vel.set((o.home.x - from.x) * 1.15, 8, (o.home.z - from.z) * 1.15); o.wait = 0.35; o.rz.v = 9; };
  if (w?.type === "disk" && w.i === 0) { const f = core.files().find((x) => x.name === d.name); jump(V(-8, 4.4, -3.8), () => { big.squash.v = -6; kick(0.2); heave(9); sparks.stars(V(-8, 4.8, -3), 16, 6, 0.5); spit(V(-8, 5, -3)); if (f && !f.here && !f.original) core.keep(d.name, true); lastNote.set(-4.95, 3, 4); tell(f?.here || f?.original ? "It's already on this computer" : `${d.name} is kept on this computer too`); }); }
  else if (w?.type === "friend") { const v = friends.get(w.id), f = core.friend(w.id), m = V(v.at.x, v.at.y + 1.5, v.at.z); if (!f.on) { v.rattle = 0.5; spit(o.pos.clone()); lastNote.set(v.at.x, v.at.y + 2.6, v.at.z); return tell(`${f.name}'s PC is off right now`); } jump(m, () => { v.chest.squash.v = -7; v.chest.lift.v = -6; v.chest.flash = 0.5; kick(0.15); after(0.22, () => { v.chest.squash.v = 9; v.chest.lift.v = 8; sparks.stars(m, 12, 6, 0.4); spit(m); }); }); if (core.files().find((x) => x.name === d.name)?.with.includes(w.id)) { lastNote.set(v.at.x, v.at.y + 2.6, v.at.z); tell(`${f.name} already has this one`); } else { lastNote.set(v.at.x, v.at.y + 2.6, v.at.z); tell("Two friends already have this one"); } }
  else { o.mode = "loose"; o.wait = 0.45; o.vel.multiplyScalar(0.7).clampLength(0, 16); } };
function overWhat() { const w = under(), t = w?.type === "friend" || (w?.type === "disk" && w.i === 0) ? w : null; if (same(drag.over, t)) return; drag.over = t; for (const v of friends.values()) v.chest.ajar = t?.id === v.id && !v.chest.shut ? 0.25 : 0; big.ajar = t?.type === "disk" ? 0.25 : 0; if (t?.id && !friends.get(t.id).chest.shut) friends.get(t.id).chest.jump(2.5); }
canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);
addEventListener("dragover", (e) => { e.preventDefault(); }); addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) { const got = core.send(f.name, Math.max(1, Math.round(f.size / 1e9))); lastNote.set(-4.95, 1.4, 6); tell(got.no); } });

/* ---- what core says happened */

let ready = false;
core.on("send", (s) => { layRug(); const o = files.get(s.name); if (o && !calm()) after(0.3, () => kick(0.12)); takeOff(s); });
core.on("copied", ({ to, copy, name }) => { const size = core.sending()?.size ?? core.files().find((f) => f.name === name)?.size ?? 0; if (!flight.on) return; const go = () => { land(to, size, copy === 2); const s = core.sending(); if (s && copy === 1) takeOff({ ...s, copy: 2, to: s.both[1], part: 0 }); }; flight.rush = go; if (calm() || document.hidden) go(); });
core.on("sent", ({ name }) => { const o = files.get(name); if (o && !calm()) after(0.35, () => { o.flash = 1; o.up.v = 7; sparks.stars(o.top, 18, 5, 0.45); }); });
core.on("off", ({ id }) => shutOff(id)); core.on("on", ({ id }) => comeBack(id));
core.on("request", () => { if (!calm()) { heave(10); kick(0.15); } openAsk(); }); core.on("request-cancel", rollUp);
core.on("gift", (g) => { holdSize.set(g.id, 1); if (mode) { if (!calm()) sparks.stars(V(0, 5.4, 9), 40, 6, 0.5); rollUp(); } gift(g); });
core.on("give", ({ id }) => { const g = gives.find((o) => o.id === id); if (g && !drag && ready) g.s.squash.v += 2; });
core.on("deleteOriginal", () => {}); core.on("keep", ({ name }) => { const o = files.get(name); if (o) o.flash = 0.8; light(); }); core.on("free-up", () => light());
core.on("open", ({ name, from }) => { const o = files.get(name); if (!o) return; o.flash = 1; if (!calm()) { o.up.v = 8; sparks.ring(o.top, 5); sparks.stars(o.top, 26, 6, 0.5); if (from) { friends.get(from).chest.jump(3); friends.get(from).chest.lit = 1.5; } } chosen = null; lastNote.set(o.home.x, o.H + 1, o.home.z); tell(from ? `Opening from ${core.friend(from).name}` : "Opening"); });
core.on("code", buildCodes); core.on("code-cancel", buildCodes); core.on("group", () => { buildFriends(); light(); }); core.on("recolor", ({ id, color }) => { const l = ledges.find((o) => o.id === id); if (l) { l.paint(l.art.name, color); l.cloth.color.set(GROUP[color] ?? GROUP.gold); } });
core.on("delete-original", ({ name, size }) => { const o = files.get(name); if (o?.clay) float(`+${gb(size)} free here`, o.clay.position.clone().setY(1.6)); });
core.on("change", refresh);

/* ---- the opening: your chest bursts, then the room wakes up */

buildFriends(); layRug(); buildGives(); buildCodes(); for (const o of files.values()) o.pos.copy(o.home); usb.fill.set(0.84); refresh(); if (core.sending()) takeOff(core.sending());
let intro = calm() ? 1 : 0; const from = V(-7.6, 5.4, 6.2), fromLook = V(-8.05, 2.5, -4.2), eye = V(), at = V(), nod = V(); layer.style.opacity = calm() ? "" : "0";
function open() {
  if (calm()) { ready = true; for (const c of [...mine, ...[...friends.values()].map((f) => f.chest)]) c.lift.set(c.shut ? 0 : c.open); return; }
  big.shut = usb.shut = true; big.lift.set(0); big.pile.visible = false; spill.visible = false; for (const v of friends.values()) { v.closed = v.chest.shut; v.chest.shut = true; v.torch.lit = 0; } for (const l of ledges) l.drop = 0.02; for (const f of files.values()) { f.pos.y = 14; f.mode = "wait"; f.k = 0.001; } for (const g of gives) { g.s.lift.set(0); g.s.lift.to = 0; g.w = g.s.W.to; g.s.W.set(0.55); g.s.W.to = 0.55; g.s.drop = 9; }
  for (const d of [0.05, 0.24, 0.4]) after(d, () => { big.squash.v = 4; big.lean.v = d === 0.24 ? -1.1 : 1.1; big.flash = 0.3; sparks.stars(V(-8, 3.4, -2.4), 9, 5, 0.35); kick(0.12); });
  after(0.58, () => { big.shut = false; big.lift.v = 15; big.pile.visible = spill.visible = true; big.flash = 1; big.squash.v = 7; freeze(0.06); kick(0.55); const m = V(-8, 4.4, -3.2); sparks.ring(m, 12); sparks.stars(m, 60, 12, 0.7); loot.burst(m, 44, 9, { up: 1, out: 0.7, gem: 0.2 }); play(1.2, (k) => (openBeam = 1.6 * (1 - k)), { ease: ease.in }); });
  play(1.05, (k) => (intro = k), { delay: 0.5, ease: ease.inOut, done: () => (intro = 1) }); after(0.85, () => { usb.shut = false; usb.lift.v = 10; usb.jump(3); }); let i = 0; for (const v of friends.values()) { const d = 1.0 + i++ * 0.09; after(d, () => { v.chest.shut = v.closed; if (!v.closed) { v.chest.lift.v = 12; v.chest.jump(3.6); v.chest.flash = 0.6; sparks.stars(V(v.at.x, v.at.y + 1.4, v.at.z), 8, 4, 0.4); play(0.4, (k) => (v.torch.lit = k), { ease: ease.back }); } else v.rattle = 0.3; }); }
  ledges.forEach((l, k) => play(0.7, (x) => { l.drop = x; l.wind = (1 - x) * 1.4; }, { delay: 0.85 + k * 0.14, ease: ease.bounce })); let n = 0; for (const f of files.values()) after(0.95 + n++ * 0.075, () => { f.mode = "loose"; f.k = 1; f.pos.set(f.home.x, 6.5, f.home.z); f.vel.set(0, -8, 0); f.wait = 0.2; });
  gives.forEach((g, k) => { play(0.34, (x) => (g.s.drop = 9 * (1 - x)), { delay: 1.0 + k * 0.09, ease: ease.in, done: () => { g.s.squash.v = -7; g.s.W.to = g.w; g.s.lift.to = 1.35; sparks.dust(V(g.s.x.x + 0.4, STAGE, GZ + 0.5), 8, 0.7); kick(0.06); } }); }); after(1.75, () => { ready = true; layer.style.opacity = ""; refresh(); });
}
let openBeam = 0, focus = 0; const near = V(-0.2, 8.9, 14.2), nearLook = V(-0.35, 1.75, 0.6);

/* ---- every frame */

let last = performance.now(), slowFrames = 0, counted = 0, giveX = [];
function frame(now) {
  requestAnimationFrame(frame); const real = clamp((now - last) / 1000, 0, 0.05), gapMs = now - last; last = now; if (document.hidden) return; if (counted++ > 90 && gapMs > 19 && gapMs < 90) { if (++slowFrames > 50) { slowFrames = 0; stage.easier(); } } else if (slowFrames > 0) slowFrames -= 0.5;
  let dt = real; if (frozen > 0) { frozen -= real; dt = real * 0.04; } else { slow = Math.min(1, slow + real * 4); dt = real * slow; } if (calm()) dt = real; time.value += dt; const t = time.value; sweep.value = -24 + ((t * 11) % 74);
  runPlays(dt); overflow(dt); fly(dt, t); loot.step(dt); sparks.step(dt); march.step(dt, t, calm());
  for (const c of mine) c.step(dt, t); if (star1) star1.c.step(dt, t);
  for (const v of friends.values()) { const c = v.chest; if (holdSize.has(v.id)) c.size.to = c.size.x; if (v.rattle > 0) { v.rattle -= dt; if (!calm()) { c.lean.x = Math.sin(t * 58) * 0.045; c.hop = Math.max(c.hop, Math.abs(Math.sin(t * 31)) * 0.05); } } c.lit = damp(c.lit, v.glow ? 0.9 : 0, 5, dt); v.dim = damp(v.dim, v.fade && !c.shut ? 0.55 : 0, 9, dt); const d0 = c.dead; c.dead = Math.max(d0, v.dim); c.step(dt, t); c.dead = d0; v.chains.step(dt, v.rattle > 0 ? 1 : 0); v.torch.step(t); if (v.crack && Math.random() < 0.5) sparks.add(sparks.color({ x: v.at.x + rnd(0.9), y: v.at.y + 1.15, z: v.at.z + 0.8, vy: 2 + v.crack * 3, vx: rnd(2), life: 0.35, size: 0.5 * v.crack }, "#fff0b0", 2)); if (v.smoke > 0) { v.smoke -= dt; if (Math.random() < dt * 14) sparks.smoke(V(v.torch.group.position.x, v.at.y + 1.55, v.torch.group.position.z)); } }
  let b = 0; for (const v of friends.values()) if (v.beam > 0.02 && b < 1) beams[b++].at(V(v.at.x, v.at.y + 1.1, v.at.z), 1.7, 5, v.beam); if (b < 1) beams[0].at(V(-8, 3, -4), 4, 7, openBeam); beams[1].at(star1 ? V(star1.c.group.position.x, star1.c.group.position.y + 1.4, star1.c.group.position.z) : V(), 2.6, 8, star1?.beam ?? 0, star1?.fan ?? 0, 15);
  ledges.forEach((l, i) => l.step(calm() ? 0 : t, i * 2)); for (const f of files.values()) f.step(dt || 0.001, t);
  let x = X0; gives.forEach((g, i) => { const s = g.s; if (!giveX[i]) { s.x.set(x); giveX[i] = true; } s.x.to = x; s.hot = damp(s.hot, g.want || drag?.id === g.id ? 1 : 0, 12, dt); s.step(dt || 0.001, t); g.blob.scale.x = s.W.x * 1.45; g.blob.position.x = s.W.x / 2; x += s.W.x + GAP; loot.move(g.solid, [s.x.x + s.W.x / 2, STAGE + 0.5, GZ], [s.W.x / 2, 0.52, 0.62]); }); postV += ((postLean - postA) * 180 - postV * 12) * dt; postA += postV * dt; post.position.x = damp(post.position.x, Math.max(postX, x - GAP + 0.34), 9, dt); post.rotation.z = -postA;
  for (const o of codes.values()) { if (o.y > 0 || o.v) { o.v -= 26 * dt; o.y += o.v * dt; if (o.y <= 0) { o.y = 0; if (o.v < -4) { sparks.dust(V(o.x, 0, 7), 10, 0.8); kick(0.12); o.q.v = -7; } o.v = Math.abs(o.v) > 3 ? -o.v * 0.25 : 0; } } const s = clamp(o.q.step(dt), -0.4, 0.4); o.g.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5).multiplyScalar(0.88); o.g.position.y = o.y; }
  const ns = note.want ? 1 : 0.001; note.scale.setScalar(damp(note.scale.x, ns, 10, dt)); note.visible = note.scale.x > 0.02;
  scroll.step(real, calm(), () => { scroll.shake = Math.max(scroll.shake, 0.12); });
  shake = Math.max(0, shake - real * 1.7); const sh = shake * shake; nod.x = damp(nod.x, calm() ? 0 : look2.x * 0.45, 4, real); nod.y = damp(nod.y, calm() ? 0 : look2.y * 0.28, 4, real);
  layer.classList.toggle("near", focus > 0.03); eye.copy(EYE); eye.x += nod.x; eye.y += nod.y; at.copy(LOOK); at.x += nod.x * 0.35; if (focus > 0) { eye.lerp(near, focus); at.lerp(nearLook, focus); } if (intro < 1) { eye.lerpVectors(from, eye, intro); at.lerpVectors(fromLook, at, intro); } camera.position.copy(eye); camera.up.set(Math.sin(now * 0.043) * sh * 0.03, 1, 0); at.x += Math.sin(now * 0.061) * sh * 0.42; at.y += Math.cos(now * 0.053) * sh * 0.36; camera.lookAt(at); camera.updateMatrixWorld();
  follow(camera, stage.W, stage.H); stage.renderer.shadowMap.needsUpdate = counted % 2 === 0; stage.draw();
}
function resize() { stage.fit(); sheet.style.setProperty("--u", scroll.unit + "px"); for (const g of gives) { g.range.style.width = `${stage.W * 0.075}px`; g.range.style.height = `${stage.W * 0.07}px`; } }
addEventListener("resize", resize); resize();
window.loot = { stage, loot, big, friends, files, gives, scroll };
stage.renderer.setRenderTarget(stage.composer.renderTarget1); await stage.renderer.compileAsync(scene, camera); stage.renderer.setRenderTarget(null);
open(); last = performance.now(); requestAnimationFrame(frame); (window.requestIdleCallback ?? setTimeout)(() => { let i = 0; const next = () => { const f = core.friends()[i++]; if (f) { hero(f.id); setTimeout(next, 500); } }; setTimeout(next, 3500); });
