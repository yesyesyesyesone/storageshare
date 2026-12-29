// The marble run. Everything here draws from core and listens to it.
import * as THREE from "three";
import { makeStage, PAINT, GROUP, plastic, mesh, block, disc, spring, glue, moves } from "./stage.js";
import { HOPPERS, TRAYS, SHARE, DRUM, LIFT, R, JARS } from "./layout.js";
import { makeMarbles, rnd } from "./marbles.js";
import { makeRun } from "./run.js";
import { makeHopper, makeJar, makeTray, makeShare, makeKnob, makeTicket, makeDrum, makeMachine, makePush } from "./things.js";

const calmly = matchMedia("(prefers-reduced-motion: reduce)"); let calm = calmly.matches; calmly.addEventListener("change", () => { calm = calmly.matches; });
const $ = (q) => document.querySelector(q), words = $("#words"), world = $("#world"), gb = core.gb;
document.body.classList.add("opening");
const S = makeStage($("#scene")), { scene, camera, size } = S; S.resize();
const balls = await makeMarbles(scene);
await document.fonts.load('16px "Lilita One"').catch(() => {});

/* ---- marble colors */
const HUES = ["#8a3ffc", "#22b24c", "#ff4f9a", "#ff7a12", "#00b3b0", "#2447e0", "#2a2350", "#1fb6ff", "#e8261c", "#a4d91f", "#c02bd0", "#7a4a2b"], hueOf = new Map();
const hue = (name) => { if (!hueOf.has(name)) hueOf.set(name, HUES[hueOf.size % HUES.length]); return hueOf.get(name); };
const some = (list) => () => list[Math.floor(Math.random() * list.length)];
const REDS = some(["#e8261c", "#f23a2c", "#d81d16", "#ff5140"]), BLUES = some(["#1487f0", "#2f9bff", "#0f74dd", "#5cb8ff"]);
const colorOf = (group) => GROUP[group] ?? group;

/* ---- words that sit on real things */
const pinned = [], v3 = new THREE.Vector3();
function put(el, spot, w, h, more = {}) { // spot: [x, y, z] or a function that fills a vector
  words.append(el); const one = { el, spot, w, h, x: NaN, y: NaN, ...more }; pinned.push(one); fit(one); return one;
}
function fit(p) { if (p.w) p.el.style.width = `${p.w * size.u}px`; if (p.h) p.el.style.height = `${p.h * size.u}px`; p.x = NaN; }
const toScreen = (v) => { v.project(camera); v.x = (v.x * 0.5 + 0.5) * size.w; v.y = (-v.y * 0.5 + 0.5) * size.h; return v; };
function pinAll() {
  for (const p of pinned) {
    if (typeof p.spot === "function") p.spot(v3); else v3.fromArray(p.spot);
    toScreen(v3); const x = Math.round((v3.x - (p.top ? p.w / 2 : p.left ? 0 : p.w / 2) * size.u) * 4) / 4, y = Math.round((v3.y - (p.top ? 0 : p.h / 2) * size.u) * 4) / 4;
    if (x !== p.x || y !== p.y) { p.x = x; p.y = y; p.el.style.transform = `translate(${x}px, ${y}px)`; }
  }
}
const unpin = (p) => { p.el.remove(); pinned.splice(pinned.indexOf(p), 1); };
function name(text, kind, spot, w, h, more) { const el = document.createElement("div"); el.className = `name ${kind}`; el.textContent = text; return put(el, spot, w, h, more); }
function hit(label, spot, w, h, more) { const el = document.createElement("button"); el.type = "button"; el.className = "hit"; el.setAttribute("aria-label", label); return put(el, spot, w, h, more); }

const tag = { el: $("#tag"), key: null, spot: null, swing: spring(0, 170, 9), show: spring(0, 320, 22), until: 0, sx: NaN };
function showTag(key, spot, title, more = "", { edge = "#dc2418", time = 0 } = {}) {
  const now = performance.now();
  const fresh = tag.key !== key || tag.el.hidden; Object.assign(tag, { key, spot, until: time ? now + time : 0 });
  tag.el.children[1].textContent = title; tag.el.children[2].textContent = more; tag.el.style.setProperty("--edge", edge); tag.el.hidden = false; tag.w = tag.el.offsetWidth; tag.h = tag.el.offsetHeight;
  if (fresh) { tag.show.value = calm ? 1 : 0; tag.show.to = 1; tag.swing.value = calm ? 0 : 0.5; } else if (!calm) tag.swing.speed += 0.6;
}
function hideTag(key) { if (tag.key === key && tag.until < performance.now()) { tag.show.to = 0; tag.key = null; } }
function moveTag(dt, now) {
  if (tag.until && tag.until < now) { tag.until = 0; tag.show.to = 0; tag.key = null; }
  if (tag.el.hidden) return; const s = tag.show.step(dt); if (tag.show.to === 0 && (s < 0.05 || calm)) { tag.el.hidden = true; return; }
  tag.spot(v3); toScreen(v3); const x = Math.max(14, Math.min(size.w - tag.w - 22, v3.x - 18)), y = Math.max(12, Math.min(size.h - tag.h - 10, v3.y - tag.h));
  tag.el.style.transform = `translate(${x}px, ${y}px) rotate(${tag.swing.step(dt) * 14}deg) scale(${Math.max(0, s)})`; tag.el.style.opacity = Math.min(1, s * 1.6);
}
const at = (x, y, z) => (v) => v.set(x, y, z);

/* ---- drives */
const drives = core.computer().disks.slice(0, 2), hoppers = drives.map((d, i) => makeHopper(scene, balls, i));
const originals = () => { const s = core.sending(); return [...core.files().filter((f) => f.original), ...(s ? [s] : [])]; };
function driveWants(i) {
  const d = core.computer().disks[i], k = HOPPERS[i].cap / d.size, list = [{ key: "own", color: i ? BLUES : REDS, n: d.own * k }];
  if (d.sharing) for (const g of core.groups()) list.push({ key: `lent-${g.id}`, color: () => colorOf(g.color), pearl: true, n: g.friends.reduce((a, f) => a + f.gets, 0) * k });
  if (d.sharing && d.codes) list.push({ key: "codes", color: () => PAINT.gold, pearl: true, n: d.codes * k });
  const holds = core.computer().disks.findIndex((one) => one.full); if (i === Math.max(0, holds)) for (const f of originals()) list.push({ key: `original ${f.name}`, color: () => hue(f.name), n: f.size * k });
  return list;
}
core.files().forEach((f) => hue(f.name)); if (core.sending()) hue(core.sending().name);
const fillDrives = (o = {}) => hoppers.forEach((h, i) => h.fill(driveWants(i), { calm, ...o }));
drives.forEach((d, i) => {
  const h = HOPPERS[i], edge = i ? "#0c6fd8" : "#dc2418", spot = at(h.x - 0.5, h.rim + 0.15, 2.8);
  name(d.name, "light big", [h.x, h.rim - 0.3, 2.95], h.w + 0.5, 0.66);
  const el = hit("", [h.x, (h.rim + h.y0) / 2, 2.6], h.w, h.rim - h.y0).el;
  const tell = () => { const now = core.computer().disks[i], full = now.size - now.left; el.setAttribute("aria-label", `${now.name}, ${gb(full)} of ${gb(now.size)} used`); return [`${Math.round(full)} of ${gb(now.size)} used`, now.full ? "Almost full. Ask a friend for space." : now.sharing ? `${gb(now.friends + now.codes)} of it is for friends` : ""]; };
  tell(); el.onpointerenter = el.onfocus = () => { hoppers[i].thud(4); showTag(`drive${i}`, spot, ...tell(), { edge }); }; el.onpointerleave = el.onblur = () => hideTag(`drive${i}`); core.on("change", tell);
});

/* ---- pegs under the drives, and the one marble that never stays put */
const pegs = [[1.95, -9.0, 5], [1.05, -8.35, 5]].flatMap(([y, x, n], row) => Array.from({ length: n }, (_, k) => {
  const g = moves(new THREE.Group()), px = x + k * 1.3; g.position.set(px, y, 0); g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 18).rotateX(Math.PI / 2), plastic(PAINT.white), 0, 0, 0.78), mesh(disc(0.23, 0.26, 0.09), plastic([PAINT.green, PAINT.orange, PAINT.sky, PAINT.pink][(k + row * 2) % 4]), 0, 0, 1.45)); scene.add(g);
  return { g, x: px, y, row, k, s: spring(0, 420, 9) };
}));
let runaway = null, nextRunaway = 5;
function runAway() {
  const h = hoppers[0], order = h.order, top = order.slice(-46).filter((m) => !m.act && !m.body); if (!top.length || core.computer().disks[0].left > core.computer().disks[0].size * 0.12) return;
  const m = top.reduce((a, b) => (b.x > a.x ? b : a)), spot = [m.x, m.y, m.z], H = HOPPERS[0], zt = 1.35; runaway = m;
  const peg = (row, k) => pegs.find((p) => p.row === row && p.k === k), jumps = [peg(0, 0), peg(1, 0), peg(Math.random() < 0.5 ? 0 : 1, 1), peg(1, Math.random() < 0.5 ? 1 : 2)].filter((p, i, a) => p !== a[i - 1]);
  const g = 30, toss = (to, high, then) => { let t = 0; const a = { x: m.x, y: m.y, z: m.z }, vy = Math.sqrt(2 * g * high), T = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, a.y - to[1]))) / g; m.act = (dt) => { t += dt; const k = Math.min(1, t / T); m.x = a.x + (to[0] - a.x) * k; m.z = a.z + (to[2] - a.z) * k; m.y = k >= 1 ? to[1] : a.y + vy * t - 0.5 * g * t * t; balls.roll(m, -7 * dt); balls.draw(m); if (k >= 1) then(); }; };
  const next = (i) => { const p = jumps[i]; if (!p) return toss([Math.min(-3.6, m.x + rnd(0.6, 1.1)), 0.12, 1.1], 0.35, () => run.loop(m, () => { const q = spot; toss([q[0] - 0.4, q[1] + 0.2, q[2]], 0.05, () => toss(q, 0.12, () => { m.act = null; runaway = null; nextRunaway = 6; h.thud(2); })); })); toss([p.x + 0.12, p.y + 0.4, zt], i ? rnd(0.3, 0.6) : 0.02, () => { p.s.speed += 14; next(i + 1); }); };
  let t = 0; m.act = (dt) => { t += dt; m.x = spot[0] + Math.sin(t * 22) * 0.03 * Math.min(1, t * 2); balls.roll(m, Math.sin(t * 22) * 0.05); balls.draw(m); if (t > 0.9) toss([H.x + H.w / 2 + 0.05, H.rim + 0.24, zt + 0.2], 0.16, () => toss([H.x + H.w / 2 + 0.52, H.rim - 0.1, zt], 0.03, () => next(0))); };
}

/* ---- friends */
const people = core.groups().flatMap((g) => g.friends.map((f) => ({ ...f, groupColor: g.color, groupId: g.id })));
const pitch = Math.min(3, 12 / Math.max(1, people.length)), jarX = people.length === 4 ? JARS.x : people.map((_, i) => 3.75 + i * pitch), jars = people.map((f, i) => makeJar(scene, balls, f, jarX[i], colorOf(f.groupColor))), jarFor = (id) => jars[people.findIndex((p) => p.id === id)];
const run = makeRun(scene, balls, jarX), lamps = []; balls.gone = run.forget; const rest = () => { run.idle = calm ? 0 : 1.5; }; rest(); calmly.addEventListener("change", rest);
const signs = core.groups().filter((g) => g.friends.length).map((g) => {
  const xs = g.friends.map((f) => jarFor(f.id).x), x0 = Math.min(...xs) - 1.36, x1 = Math.max(...xs) + 1.36, mid = (x0 + x1) / 2, paint = plastic(colorOf(g.color)).clone();
  const shelf = mesh(block(x1 - x0, 0.72, 2.9, 0.26, 0.09), paint, mid, JARS.y - 0.47, 0); scene.add(shelf);
  const sign = moves(new THREE.Group()), wide = Math.max(2.1, g.name.length * 0.24 + 0.7); sign.position.set(mid, JARS.y - 0.78, 2.55);
  for (const s of [-1, 1]) sign.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), plastic(PAINT.dark), s * (wide / 2 - 0.35), -0.16, 0));
  sign.add(mesh(block(wide, 0.62, 0.14, 0.2, 0.05), plastic(PAINT.white), 0, -0.62, -0.07), mesh(block(wide + 0.14, 0.76, 0.1, 0.26, 0.04), paint, 0, -0.62, -0.1)); scene.add(sign);
  name(g.name, "", (v) => v.set(0, -0.62, 0.1).applyMatrix4(sign.matrixWorld), wide, 0.6);
  return { id: g.id, sign, swing: spring(0, 46, 1.7) };
});
const glowMap = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const q = c.getContext("2d"), g = q.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, "#fff3b0"); g.addColorStop(0.35, "#ffd86a77"); g.addColorStop(1, "#ffb00000"); q.fillStyle = g; q.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
people.forEach((f, i) => {
  const j = jars[i], tint = colorOf(f.groupColor), bulb = new THREE.MeshPhysicalMaterial({ color: "#fff7c9", emissive: "#ffe27a", emissiveIntensity: 1.5, roughness: 0.2, clearcoat: 1 });
  const lamp = mesh(new THREE.SphereGeometry(0.17, 24, 16), bulb, j.x - 0.98, JARS.y - 0.47, 2.92); scene.add(lamp, mesh(new THREE.TorusGeometry(0.19, 0.055, 12, 32), plastic(PAINT.white), j.x - 0.98, JARS.y - 0.47, 2.9)); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(1.25); halo.position.set(j.x - 0.98, JARS.y - 0.47, 3.12); halo.renderOrder = 8; scene.add(halo); lamps.push({ bulb, jar: j, halo });
  name(f.name, "big", [j.x + 0.12, JARS.y - 0.47, 2.95], 1.8, 0.7);
  const el = hit("", [j.x, JARS.y + 1.3, 2.4], 2.5, 3).el, spot = (v) => v.set(j.x - 0.4, JARS.y + j.size.h + 0.25, 2.6);
  const tell = () => { const now = core.friend(f.id); el.setAttribute("aria-label", `${now.name}'s ${now.pc} is ${now.on ? "on" : "off"}. You use ${gb(now.used)} of ${gb(now.gives)}.`); return [`${Math.round(now.used)} of ${gb(now.gives)}`, now.on ? `${now.name}'s ${now.pc} is on` : `${now.name}'s ${now.pc} is off`]; };
  tell(); el.onpointerenter = el.onfocus = () => { if (!calm) j.hit(2.4); showTag(f.id, spot, ...tell(), { edge: tint }); }; el.onpointerleave = el.onblur = () => hideTag(f.id); core.on("change", () => { const t = tell(); if (tag.key === f.id && !tag.until) showTag(f.id, spot, ...t, { edge: tint }); });
  el.onclick = () => { if (dragged) return; if (calm) return; if (j.on) { j.hit(5); j.hop(6); } else { const m = balls.make({ color: "#ffffff", x: j.x + rnd(-0.3, 0.3), y: JARS.y + j.size.h + 2.6, z: 1.7 }); balls.loose(m, rnd(-1, 1), -6, 1.2); setTimeout(() => j.hit(4), 180); } };
});
const jarList = (id) => [...core.files().filter((f) => f.with.includes(id)).flatMap((f) => Array.from({ length: Math.round(f.size) }, () => ({ key: f.name, color: hue(f.name) }))), ...(() => { const s = core.sending(); if (!s) return []; const n = s.copy === 1 ? (s.to === id ? Math.round(s.sent) : 0) : s.both[0] === id ? s.size : s.to === id ? Math.round(s.sent) : 0; return Array.from({ length: n }, () => ({ key: s.name, color: hue(s.name) })); })()];
function dropIn(jar, key, n) { for (let k = 0; k < n; k++) { const m = balls.make({ key, color: hue(key), home: jar, s: 0, x: jar.x, y: 20 }); if (!m) return; let t = -k * 0.045; m.act = (dt) => { t += dt; if (t > 0) { jar.drop(m); if (!jar.on) m.brightTo = 0.3; } }; } }
function checkJars() { // whatever happened, the jars end up right
  const moving = core.sending()?.name; for (const p of people) { const jar = jarFor(p.id), have = new Map(), want = new Map(core.files().filter((f) => f.with.includes(p.id)).map((f) => [f.name, Math.round(f.size)])); for (const m of jar.marbles) (have.get(m.key) ?? have.set(m.key, []).get(m.key)).push(m); for (const [key, n] of want) { const got = have.get(key)?.length ?? 0; if (got < n) dropIn(jar, key, n - got); else if (got > n) have.get(key).slice(n).forEach(balls.kill); } for (const [key, list] of have) if (!want.has(key) && key !== moving) list.forEach(balls.kill); }
}

/* ---- files */
const ACROSS = 4, slots = []; let top = 0, tidy = false; // the rack shows two rows, starting from row "top"
TRAYS.y.forEach((y, row) => TRAYS.x.forEach((x) => {
  const tray = makeTray(scene, balls, x, y), n = slots.length, py = y - 1.38, plate = mesh(block(2.35, 0.82, 0.16, 0.2, 0.05), plastic(PAINT.white), x, py, 1.5); scene.add(moves(plate));
  for (const s of [-1, 1]) plate.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 8), plastic(PAINT.white), s * 0.85, 0.58, 0.05));
  const label = name("", "file", [x, py + 0.03, 1.68], 2.2, 0.8), area = hit("", [x, y + 0.7, 1.7], 2.2, 1.45);
  const push = makePush(scene, { x, y: py, z: 1.5, w: 2.3, h: 0.72, color: "#d3200f" }), btn = document.createElement("button"); btn.type = "button"; btn.className = "push little"; btn.textContent = "Send a File"; const pushPin = put(btn, push.face, 2.3, 0.8);
  const cut = makePush(scene, { x, y: py - 0.8, z: 1.2, w: 2.62, h: 0.5, color: "#d3200f" }), del = document.createElement("button"); del.type = "button"; del.className = "push little"; del.textContent = "Delete Original"; const cutPin = put(del, cut.face, 2.62, 0.56);
  const slot = { n, row, x, y, tray, plate, label, area, push, btn, pushPin, cut, del, cutPin, name: null, kind: "empty" }; slots.push(slot);
  pressable(btn, push); pressable(del, cut);
  btn.onclick = () => { const r = core.send(); if (r.no) showTag("no", at(x - 0.6, y + 1.4, 1.8), r.no, "", { time: 3200 }); };
  del.onclick = () => core.deleteOriginal(slot.name);
  area.el.onpointerenter = area.el.onfocus = () => { if (slot.name) point(slot); }; area.el.onpointerleave = area.el.onblur = () => { if (pointed === slot) point(null); };
  area.el.onclick = () => { if (dragged || !slot.name) return; if (slot.kind === "sending") return core.pause(); const r = core.open(slot.name); if (r.no) showTag("no", at(x - 0.6, y + 1.4, 1.8), r.no, "", { time: 3200, edge: hue(slot.name) }); };
}));
const turners = [["Older files", -8.5, -1], ["Newer files", -6.35, 1]].map(([text, x, by]) => { const b = document.createElement("button"); b.type = "button"; b.className = "push little"; b.textContent = text; const p = makePush(scene, { x, y: -0.6, z: 0.8, w: 2, h: 0.5, color: "#0c6fd8" }); put(b, p.face, 2, 0.56); pressable(b, p); b.onclick = () => { top += by; setSlots(); }; return { b, p, by }; });
function pressable(el, push) { el.addEventListener("pointerdown", () => push.set(1)); for (const e of ["pointerup", "pointerleave", "blur"]) el.addEventListener(e, () => push.set(0)); el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") push.set(1); }); el.addEventListener("keyup", () => push.set(0)); }
const items = () => { const s = core.sending(); return [...core.files().map((f) => ({ name: f.name, kind: "file", file: f })), s ? { name: s.name, kind: "sending" } : { name: null, kind: "loader" }]; };
const lastTop = () => Math.max(0, Math.ceil(items().length / ACROSS) - 2);
function setSlots({ first = false } = {}) {
  const list = items(); top = Math.max(0, Math.min(top, lastTop()));
  slots.forEach((slot, i) => {
    const it = list[top * ACROSS + i] ?? { name: null, kind: "empty" }, was = slot.name; slot.kind = it.kind; slot.name = it.name; slot.file = it.file;
    if (was !== it.name) { for (const m of [...slot.tray.marbles]) spill(m, slot); if (it.name && !(slot.kind === "sending" && !first)) refill(slot, first); if (it.name) slot.tray.hatch.color.set(hue(it.name)); }
    slot.label.el.textContent = it.name ?? ""; slot.plate.visible = !!it.name; slot.area.el.classList.toggle("gone", !it.name);
    const loader = it.kind === "loader"; slot.push.g.visible = loader; slot.btn.classList.toggle("gone", !loader); const orig = it.kind === "file" && it.file.original; slot.cut.g.visible = !!orig; slot.del.classList.toggle("gone", !orig);
    slot.tray.base.color.set(it.name ? PAINT.white : loader ? "#ffd9d2" : PAINT.white);
    if (it.name) slot.area.el.setAttribute("aria-label", aboutFile(it.name).join(". ")); for (const m of slot.tray.marbles) m.brightTo = it.file?.stuck ? 0.35 : 1;
  });
  for (const t of turners) { const can = t.by < 0 ? top > 0 : top < lastTop() && !tidy; t.p.g.visible = can; t.b.classList.toggle("gone", !can); }
}
function spill(m, slot) { // the rack turned: old marbles drop out of the bottom
  if (calm) return balls.kill(m); balls.still(m); balls.move(m, null); let vy = rnd(0, 2), vx = rnd(-1, 1), wait = rnd(0, 0.12); m.act = (dt) => { if ((wait -= dt) > 0) return; vy -= 34 * dt; m.x += vx * dt; m.y += vy * dt; m.z = Math.min(2.6, m.z + 5 * dt); balls.roll(m, 6 * dt); if (m.y < -11) return balls.kill(m); balls.draw(m); };
}
const showLoader = () => { tidy = false; top = lastTop(); setSlots(); };
function refill(slot, first) { const s = core.sending(), f = slot.file, n = Math.round(slot.kind === "sending" ? s.size - (first ? s.sent : 0) : f.size); if (n > 0) slot.tray.fill(Array.from({ length: n }, () => ({ key: slot.name, color: hue(slot.name) })), { calm, wait: first ? 0.55 + slot.n * 0.05 : 0, quick: first ? 0.7 : 0.35 }); }
function aboutFile(which) {
  const s = core.sending(), who = (ids) => core.names(ids.map((id) => core.friend(id).name));
  if (s?.name === which) return [`${gb(s.sent)} of ${gb(s.size)} sent`, s.paused ? "Paused. Click to keep going." : `Copy ${s.copy} is going to ${core.friend(s.to).name}`];
  const f = core.files().find((one) => one.name === which); if (!f) return ["", ""];
  return [`${which}, ${gb(f.size)}`, f.stuck ? `With ${who(f.with)}, and both are off right now` : `With ${who(f.with)}${f.original ? ". The original is still here too." : f.here ? ". Kept here too." : ""}`];
}
let pointed = null;
function point(slot) { // light up one file everywhere it is
  if (pointed && pointed !== slot) hideTag(`file${pointed.n}`); pointed = slot;
  if (slot) { const s = core.sending(), ids = s?.name === slot.name ? s.both : slot.file?.with ?? []; if (!calm) { slot.tray.hit(2.5); ids.forEach((id) => { jarFor(id).hit(5); jarFor(id).tip(1.6 * (Math.random() < 0.5 ? -1 : 1)); }); } showTag(`file${slot.n}`, at(slot.x - 0.7, slot.y + 1.45, 1.8), ...aboutFile(slot.name), { edge: hue(slot.name) }); }
  shadeAll();
}
function shadeAll() { for (const j of jars) for (const m of j.marbles) { const chosen = pointed && m.key === pointed.name; m.brightTo = pointed ? (chosen ? 1 : 0.22) : j.on || run.flying.has(m) ? 1 : 0.3; m.glowTo = chosen ? 0.32 : 0; } }

/* ---- sending: marbles leave the tray, ride the lift and get sorted into a jar */
const streams = [];
function startStream(s, sent = 0) { streams.push({ name: s.name, n: Math.round(s.size), copy: s.copy, to: s.to, out: Math.round(sent), landed: Math.round(sent), part: s.part, wait: 0, rest: 0, over: false }); }
function flowOut(dt) {
  const s = streams[0]; if (!s) return; const slot = slots.find((o) => o.name === s.name); s.wait -= dt * run.flow;
  const want = s.over ? s.n : Math.floor(Math.min(1, Math.max(0, (s.part - 0.05) / 0.86)) * s.n);
  slot?.tray.gate(s.out < s.n && s.out > 0 || want > s.out);
  if (s.out < s.n) {
    if (want <= s.out || s.wait > 0) return; s.wait = 0.045;
    const jar = jarFor(s.to); let m = slot?.tray.lowest();
    if (!m) { if (slot && [...slot.tray.marbles].some((o) => o.act)) return; m = balls.make({ key: s.name, color: hue(s.name), x: slot?.x ?? -9, y: slot?.y ?? -7, z: 1.1 }); if (!m) return; }
    balls.still(m); balls.move(m, jar); m.brightTo = 1; s.out++; const j = jars.indexOf(jar), row = slot?.row ?? 1, g = run.gutters[row], x = (slot?.x ?? -9) + rnd(0.45, 0.8), p = {}; g.spot(g.where(x), p); run.flying.add(m);
    run.hop(m, { x, y: p.y, z: 1.1 }, 0.16, () => run.send(m, row, j, () => land(s, jar, m)), 0.02); if (slot) for (const o of slot.tray.marbles) if (o.body && Math.random() < 0.3) balls.shove(o, 0, -0.4, 0);
  } else if ((s.rest += dt) > 0.12) { streams.shift(); slot?.tray.gate(false); if (slot && !slot.tray.marbles.size) refill(slot); }
}
function land(s, jar, m) {
  s.landed++; jar.hit(0.9); signFor(jar.id).swing.speed += rnd(-0.12, 0.12); if (!jar.on) m.brightTo = 0.3; if (s.landed < s.n) return;
  run.ring(); jar.hit(6); jar.hop(5); signFor(jar.id).swing.speed += 1.6; if (s.copy === 2) { const f = core.files().find((one) => one.name === s.name); if (f) showTag("sent", at(jar.x - 1.3, JARS.y + jar.size.h + 0.3, 2.6), `${s.name} is safe`, `Saved with ${core.names(f.with.map((id) => core.friend(id).name))}`, { edge: hue(s.name), time: 3600 }); if (!streams.length) checkJars(); }
}
const signFor = (id) => signs.find((s) => s.id === people.find((p) => p.id === id).groupId);
core.on("send", (s) => { tidy = false; const row = Math.floor(core.files().length / ACROSS); if (row < top || row > top + 1) top = Math.max(0, row - 1); setSlots(); fillDrives(); const slot = slots.find((o) => o.name === s.name); if (slot) { refill(slot); const [a, b] = s.both.map((id) => core.friend(id).name); showTag("go", at(slot.x - 0.7, slot.y + 1.75, 1.8), `Sending ${s.name}`, `One copy to ${a}, one to ${b}`, { edge: hue(s.name), time: 3000 }); } if (!calm) startStream(s); });
core.on("progress", (s) => { const st = streams.find((o) => o.name === s.name && o.copy === s.copy); if (st) st.part = s.part; });
core.on("copied", ({ name: which, to, copy }) => { const st = streams.find((o) => o.name === which && o.copy === copy); if (st) st.over = true; const s = core.sending(); if (!calm && copy === 1 && s) startStream({ ...s, copy: 2, to: s.both[1], part: 0 }); if (calm) { const jar = jarFor(to), have = [...jar.marbles].filter((m) => m.key === which).length, n = core.sending()?.size ?? core.files().find((f) => f.name === which).size; dropIn(jar, which, Math.round(n) - have); } });
core.on("sent", () => { tidy = true; setSlots(); fillDrives(); if (calm) { checkJars(); showLoader(); } });
core.on("pause", () => { if (pointed) point(pointed); });
core.on("open", (f) => { const slot = slots.find((o) => o.name === f.name); if (slot) { slot.tray.hit(6); for (const m of slot.tray.marbles) if (m.body) balls.shove(m, rnd(-1, 1), rnd(4, 8), 0); showTag("open", at(slot.x - 0.7, slot.y + 1.45, 1.8), `Opening ${f.name}`, f.from ? `From ${core.friend(f.from).name}` : "From this computer", { edge: hue(f.name), time: 2600 }); } });
core.on("delete-original", ({ name: which, size: n }) => { fillDrives(); hoppers[0].thud(9); setSlots(); showTag("gone", at(HOPPERS[0].x - 0.8, HOPPERS[0].rim + 0.2, 2.8), "Original deleted", `Your friends still have both copies. That's ${gb(n)} back.`, { edge: hue(which), time: 3600 }); });

/* ---- a friend's PC goes off or comes back */
core.on("off", ({ id, name: who }) => { const j = jarFor(id); if (calm) j.close(true); else { j.slam = () => { j.hit(9); j.hop(3.4); j.tip(3); signFor(id).swing.speed += 2.4; }; j.close(); } shadeAll(); setSlots(); showTag(`power${id}`, at(j.x - 0.7, JARS.y + j.size.h + 0.6, 2.6), `${who}'s PC shut off`, "", { edge: "#8d8798", time: 2600 }); });
core.on("on", ({ id, name: who }) => { const j = jarFor(id); j.open(calm); if (!calm) { j.hit(-7); j.hop(9); signFor(id).swing.speed += 1.6; } shadeAll(); setSlots(); showTag(`power${id}`, at(j.x - 0.7, JARS.y + j.size.h + 1.2, 2.6), `${who} is back`, "", { edge: colorOf(people.find((p) => p.id === id).groupColor), time: 2600 }); });

/* ---- the code machines */
const red = makeMachine(scene, { x: -11.6, y: 2.12, w: 3.7, h: 2.35, color: PAINT.red }), blue = makeMachine(scene, { x: 10.35, y: -6.22, w: 6.4, h: 1.75, color: PAINT.blue, crank: -1 });
name(core.computer().name, "", [-11.6, 2.95, 1.95], 3.3, 0.5);
function counter(machine, { x, y, value, step, least, most }) { // minus, a little window with the size, plus
  const plate = mesh(block(1.5, 0.56, 0.1, 0.14, 0.04), plastic(PAINT.dark), x, y, 1.62); machine.group.add(plate); const base = machine.group.position, win = name("", "window", [base.x + x, base.y + y, 1.86], 1.5, 0.56), self = { value, get most() { return most(); } };
  const show = () => { self.value = Math.max(least, Math.min(self.most, self.value)); win.el.textContent = gb(self.value); };
  for (const s of [-1, 1]) { const p = makePush(machine.group, { x: x + s * 1.18, y, z: 1.62, w: 0.56, h: 0.56, color: machine === red ? "#d3200f" : "#0c6fd8" }), b = document.createElement("button"); b.type = "button"; b.className = "push"; b.textContent = s < 0 ? "−" : "+"; b.setAttribute("aria-label", s < 0 ? "Less" : "More"); put(b, p.face, 0.72, 0.72); pressable(b, p); pushes.push(p); b.onclick = () => { self.value += s * step; show(); }; }
  show(); self.show = show; return self;
}
const pushes = [];
const askSize = counter(red, { x: 0, y: 0.24, value: 100, step: 50, least: 50, most: () => 300 }), giveSize = counter(blue, { x: -1.58, y: 0.49, value: 20, step: 10, least: 10, most: () => Math.max(10, core.giving().spare) });
function machineButton(machine, text, x, y, w, h, color, light, click) { const p = makePush(machine.group, { x, y, z: 1.62, w, h, color }), b = document.createElement("button"); b.type = "button"; b.className = `push ${light ? "" : "dark"}`; b.textContent = text; put(b, p.face, w, h); pressable(b, p); pushes.push(p); b.onclick = click; return b; }
machineButton(red, "Request Storage", 0, -0.46, 3.2, 0.66, "#d3200f", true, () => { core.ask(askSize.value); });
machineButton(blue, "Make a Code", -1.58, -0.18, 2.7, 0.6, "#0c6fd8", true, () => { const r = core.giveCode(giveSize.value); if (r.no) showTag("no", at(8, -5.2, 2), r.no, "", { time: 3000, edge: "#0c6fd8" }); });
const enter = machineButton(blue, "Enter a Code", 1.68, 0.12, 2.6, 0.7, "#ffc21a", false, () => { strips.blue.mode === "enter" ? strips.blue.hide() : enterCode(); });

function strip(machine, w, h) { // the paper, and the slot it comes out of
  const slot = document.createElement("div"); slot.className = "slot"; const pin = put(slot, [machine.x, machine.y - machine.h / 2 + 0.15, 1.8], w, h, { top: true });
  const self = { slot, paper: null, mode: null, y: spring(-1.06, 120, 15), steps: [], pin };
  self.show = (paper, mode) => { if (self.paper) self.paper.remove(); self.paper = paper; self.mode = mode; slot.append(paper); self.y.set(calm ? 0 : -1.05); self.steps = calm ? [] : [0.02, 0.16, 0.3, 0.44, 0.58].map((t, i) => [t, -0.8 + i * 0.2]); self.t = 0; if (!calm) machine.crank(); };
  self.hide = () => { if (!self.paper) return; const p = self.paper; p.inert = true; self.mode = null; self.steps = []; if (calm) { p.remove(); self.paper = null; } else { self.y.to = -1.1; self.leaving = true; } };
  self.fly = (to, then) => { // a friend took it: the ticket flies off to their jar
    const p = self.paper; self.paper = null; self.mode = null; const box = p.getBoundingClientRect(); p.inert = true; p.style.cssText = `position:fixed;left:${box.left}px;top:${box.top}px;width:${box.width}px;transform:none;z-index:4`; document.body.append(p); to(v3); toScreen(v3); const dx = v3.x - box.left - box.width / 2, dy = v3.y - box.top - box.height / 2;
    p.animate([{ transform: "none" }, { transform: `translate(${dx * 0.42}px, ${dy * 0.5 - 120}px) rotate(-14deg) scale(.9)`, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) rotate(18deg) scale(.12)` }], { duration: 620, easing: "cubic-bezier(.5,.05,.6,1)", fill: "forwards" }).finished.then(() => { p.remove(); then(); });
  };
  self.update = (dt) => { if (!self.paper) return; self.t += dt; while (self.steps.length && self.t > self.steps[0][0]) { self.y.to = self.steps.shift()[1]; self.y.stiff = 520; self.y.damp = 30; } const y = self.y.step(dt); if (self.leaving && y < -1.02) { self.leaving = false; self.paper.remove(); self.paper = null; return; } self.paper.style.transform = `translate(-50%, ${y * 100}%)`; };
  return self;
}
const strips = { red: strip(red, 3.62, 2.9), blue: strip(blue, 6.3, 2.05) };
function paper(kind, parts) { const p = document.createElement(kind === "form" ? "form" : "div"); p.className = "paper"; p.append(...parts); return p; }
const el = (tagName, text, cls) => { const e = document.createElement(tagName); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
function copyButton(code) { const b = el("button", "Copy"); b.type = "button"; b.onclick = async () => { try { await navigator.clipboard.writeText(code); } catch { const t = el("textarea"); t.value = code; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); } b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 1600); }; return b; }
function row(...kids) { const d = el("div"); d.append(...kids); return d; }
core.on("request", ({ code }) => { const cancel = el("button", "Cancel", "plain"); cancel.type = "button"; cancel.onclick = () => core.cancelRequest(); strips.red.show(paper("", [el("p", "Send it to a friend"), el("output", code), row(copyButton(code), cancel)]), "request"); hoppers[0].thud(6); });
core.on("request-cancel", () => strips.red.hide());
function showCode({ code, size: n, left }) { const cancel = el("button", "Cancel", "plain"); cancel.type = "button"; cancel.onclick = () => core.cancelCode(code); const p = paper("", [el("p", `${gb(n)}, ${left}`), row(copyButton(code), cancel), el("output", code)]); p.classList.add("wide", "stack"); strips.blue.show(p, code); }
function enterCode() {
  const input = el("input"), go = el("button", "Use It"), note = el("p", "Type a code from a friend"); input.placeholder = "XXXX-XXXX"; input.maxLength = 9; input.autocomplete = "off"; input.spellcheck = false; input.setAttribute("aria-label", "Code"); note.style.gridColumn = "1 / -1";
  const f = paper("form", [note, input, row(go)]); f.classList.add("wide"); input.oninput = () => { const t = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); input.value = t.length > 4 ? `${t.slice(0, 4)}-${t.slice(4)}` : t; };
  f.onsubmit = (e) => { e.preventDefault(); const r = core.redeem(input.value); if (r.no || !tag.until) showTag("code", at(7.6, -5, 2), r.ok ?? r.no, "", { edge: "#0b6bd2", time: 4200 }); if (r.ok) { blue.crank(); setTimeout(() => { if (strips.blue.paper === f) strips.blue.hide(); }, 500); enter.focus(); } else if (!calm) f.animate([{ translate: "0" }, { translate: "-7px" }, { translate: "6px" }, { translate: "-3px" }, { translate: "0" }], 260); };
  f.onkeydown = (e) => { if (e.key === "Escape") { strips.blue.hide(); enter.focus(); } }; strips.blue.show(f, "enter"); setTimeout(() => input.focus({ preventScroll: true }), calm ? 0 : 650);
}

/* ---- a friend says yes: their jar gets swapped for a bigger one */
core.on("gift", ({ id, name: who, size: n }) => {
  const j = jarFor(id), color = colorOf(people.find((p) => p.id === id).groupColor);
  const grow = () => { if (!calm) { j.hop(11); j.hit(12); j.tip(2); signFor(id).swing.speed += 3; run.ring(); } setTimeout(() => { j.build(core.friend(id).gives); if (calm) j.update(9); burst(j, color); showTag(`gift${id}`, at(j.x - 0.9, JARS.y + j.size.h + 0.5, 2.6), `${who} gave you ${gb(n)}`, "", { edge: color, time: 3400 }); }, calm ? 0 : 130); };
  if (strips.red.paper && strips.red.mode === "request" && !calm) strips.red.fly((v) => v.set(j.x, JARS.y + j.size.h, 2), grow); else { strips.red.hide(); grow(); }
});
const bits = []; // little plastic rings that pop off
function burst(j, color) { if (calm) return; for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.28 + rnd(-0.1, 0.1), m = mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 18), plastic([color, PAINT.white, PAINT.sky, PAINT.pink][k % 4]), j.x + Math.cos(a) * j.size.r, JARS.y + j.size.h, 2 + Math.sin(a)); scene.add(m); bits.push({ m, x: Math.cos(a) * rnd(3, 7), y: rnd(6, 12), z: rnd(0, 4), s: rnd(-9, 9) }); } }

/* ---- the space you give */
const share = makeShare(scene, balls), sections = new Map(), least = SHARE.least;
name("Space you give", "left", [SHARE.x0 - 0.1, SHARE.y + 3.42, 1.2], 4, 0.5, { left: true });
const spareSign = name("", "light", (v) => v.set((spareFrom + share.x1) / 2, SHARE.y - 0.42, 1.95), 2, 0.7); let spareFrom = share.x0;
const total = () => { const g = core.giving(); return g.friends + g.codes + g.spare; }, perGB = () => (share.x1 - share.x0 - least * people.length) / Math.max(1, total());
let sliding = null;
const order = () => [...people.map((p) => ({ id: p.id, friend: core.friend(p.id), room: core.friend(p.id).gets })), ...core.codes().map((c) => ({ id: c.code, code: c, room: c.size }))];
function section(it) {
  const color = it.friend ? colorOf(it.friend.color) : PAINT.gold, wall = share.makeWall(color), s = { id: it.id, wall, marbles: new Set(), x0: share.x0, spring: spring(0, 190, 21), color, isFriend: !!it.friend };
  s.holds = (m) => m.x > s.x0 - 0.05 && m.x < wall.x + 0.05 && m.y > SHARE.y - 0.2 && m.y < SHARE.y + 3.4; s.back = (m) => { m.x = (s.x0 + wall.x) / 2 + rnd(-0.1, 0.1) * (wall.x - s.x0); m.y = SHARE.y + 2.1; m.z = SHARE.z; balls.loose(m, 0, -3, 0); };
  const mid = (v) => v.set((s.x0 + wall.x) / 2, SHARE.y - 0.42, 1.95);
  if (it.friend) {
    s.label = name(it.friend.name, "light", mid, 1.8, 0.7); wall.knob.add(makeKnob(color));
    const k = document.createElement("div"); k.className = "knob"; const input = document.createElement("input"); Object.assign(input, { type: "range", min: 0, max: core.MOST, step: core.STEP }); input.setAttribute("aria-label", `Space for ${it.friend.name}`); k.append(input); s.input = input; s.knob = put(k, (v) => v.set(wall.x, SHARE.y + SHARE.h + 0.66, SHARE.z), 0.92, 0.92);
    const spot = (v) => v.set(wall.x - 0.2, SHARE.y + SHARE.h + 1.12, SHARE.z), tell = (why) => { const f = core.friend(it.id); showTag(`give${it.id}`, spot, `${gb(f.gets)} for ${f.name}`, why || (f.using ? `${f.name} is using ${gb(f.using)}` : "Nothing in it yet"), { edge: color }); }; s.tell = tell;
    k.onpointerenter = () => { if (!sliding) tell(); }; k.onpointerleave = () => { if (sliding !== s) hideTag(`give${it.id}`); }; input.onfocus = () => { if (input.matches(":focus-visible")) tell(); }; input.onblur = () => hideTag(`give${it.id}`);
    input.oninput = () => { const r = core.give(it.id, Number(input.value)); input.value = r.size; tell(reason(it.id, r)); };
    k.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); k.setPointerCapture(e.pointerId); sliding = s; s.grab = ray(e, SHARE.z).x - wall.x; world.classList.add("holding"); tell(); };
    k.onpointermove = (e) => { if (sliding !== s) return; const x = ray(e, SHARE.z).x - s.grab, f = core.friend(it.id), want = (x - s.x0 - least) / perGB(), lo = Math.ceil(f.using / core.STEP) * core.STEP, hi = Math.min(core.MOST, f.gets + core.giving().spare), r = core.give(it.id, want); s.raw = Math.min(hi + 1.5, Math.max(lo - 1.5, want)); input.value = r.size; tell(reason(it.id, r)); };
    k.onpointerup = k.onpointercancel = () => { if (sliding === s) { sliding = null; s.raw = undefined; world.classList.remove("holding"); if (!k.matches(":hover")) hideTag(`give${it.id}`); } };
  } else {
    s.ticket = makeTicket(); wall.g.add(s.ticket); const b = hit(`Code for ${gb(it.room)}`, (v) => v.set((s.x0 + wall.x) / 2, SHARE.y + 0.9, 1.7), 0.8, 1.7); s.area = b; const c = it.code; b.el.onclick = () => showCode(c); b.el.onpointerenter = b.el.onfocus = () => showTag(`code${c.code}`, (v) => v.set(s.x0 + 0.1, SHARE.y + 1.6, 1.7), `${gb(c.size)}, not taken yet`, `${c.code}. ${c.left}.`, { edge: PAINT.gold }); b.el.onpointerleave = b.el.onblur = () => hideTag(`code${c.code}`);
  }
  return s;
}
const reason = (id, r) => { const f = core.friend(id); return !r.why ? "" : r.size <= Math.ceil(f.using / core.STEP) * core.STEP ? `${f.name} is using ${gb(f.using)}, so this is as low as it goes` : r.why; };
function setShare(first) {
  const list = order(), k = perGB(); let x = share.x0;
  for (const [id, s] of sections) if (!list.some((o) => o.id === id)) { s.wall.remove(); if (s.area) unpin(s.area); if (s.label) unpin(s.label); sections.delete(id); }
  for (const it of list) {
    let s = sections.get(it.id); const fresh = !s; if (fresh) { s = section(it); sections.set(it.id, s); }
    const room = sliding === s && s.raw !== undefined ? s.raw : it.room; x += (it.friend ? least : 0) + room * k; s.spring.to = x; if (fresh) { s.spring.set(first ? x : x - it.room * k + 0.1); if (!first) s.spring.to = x; s.wall.jump(s.spring.value); } if (s.input) { s.input.value = it.room; s.input.setAttribute("aria-valuetext", gb(it.room)); }
  }
}
function moveShare(dt) {
  if (sliding) setShare(); let x = share.x0; const list = order();
  for (const it of list) { const s = sections.get(it.id); if (!s) continue; if (calm) s.spring.set(s.spring.to); const goal = s.spring.step(dt), most = 11 * dt, to = calm ? goal : s.wall.x + Math.max(-most, Math.min(most, goal - s.wall.x)); s.x0 = x; if (Math.abs(to - s.wall.x) > 1e-4) s.wall.set(Math.max(x + 0.15, to)); x = s.wall.x; if (s.ticket) s.ticket.position.x = -(s.wall.x - s.x0) / 2;
    for (const m of s.marbles) if (m.body && !m.held && m.y < SHARE.y + SHARE.h) { const lo = s.x0 + R * 0.7, hi = s.wall.x - R * 0.7; if (m.x < lo || m.x > hi) { const t = m.body.translation(); m.body.setTranslation({ x: Math.min(hi, Math.max(lo, t.x)), y: t.y, z: t.z }, true); } } }
  spareFrom = x; const free = core.giving().spare, text = free && share.x1 - x > 1.1 ? "Yours" : ""; if (spareSign.el.textContent !== text) spareSign.el.textContent = text;
}
function fillShare() { for (const p of people) { const f = core.friend(p.id), s = sections.get(p.id); for (let k = s.marbles.size; k < Math.round(f.using); k++) { const m = balls.make({ key: p.id, color: s.color, pearl: true, home: s, s: 0, y: 20 }); let t = calm ? 1 : -0.35 - k * 0.028; m.act = (dt) => { t += dt; if (t < 0) return; m.x = s.x0 + 0.3 + Math.random() * Math.max(0.05, s.wall.x - s.x0 - 0.6); m.y = SHARE.y + (calm ? 0.3 + (k / 14) * 0.45 : SHARE.h + 1.1); m.z = SHARE.z + rnd(-0.2, 0.2); balls.loose(m, 0, -4, 0); }; } } }
core.on("give", () => { setShare(); fillDrives(); giveSize.show(); }); core.on("code", (c) => { setShare(); fillDrives(); giveSize.show(); showCode(c); }); core.on("code-cancel", (c) => { if (strips.blue.mode === c.code) strips.blue.hide(); hideTag(`code${c.code}`); setShare(); fillDrives(); giveSize.show(); });

/* ---- the drum that drives it all */
const drum = makeDrum(scene, balls);
{ // a belt from the drum to the bottom of the lift
  const a = { x: DRUM.x, y: DRUM.y, r: 0.62 }, b = { x: LIFT.x, y: LIFT.y0, r: 0.5 }, ang = Math.atan2(a.y - b.y, a.x - b.x), pts = []; for (let i = 0; i <= 12; i++) { const t = ang - Math.PI / 2 + (i / 12) * Math.PI; pts.push(new THREE.Vector3(a.x + Math.cos(t) * a.r, a.y + Math.sin(t) * a.r, 0.24)); } for (let i = 0; i <= 12; i++) { const t = ang + Math.PI / 2 + (i / 12) * Math.PI; pts.push(new THREE.Vector3(b.x + Math.cos(t) * b.r, b.y + Math.sin(t) * b.r, 0.24)); }
  scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.1), 90, 0.075, 8, true), plastic(PAINT.dark, { roughness: 0.6 })));
}

/* ---- hands: flick marbles, spin wheels */
let dragged = false, hand = null; const mouse = { x: 0, y: 0 };
function ray(e, z) { const X = (e.clientX - size.w / 2) / size.u, Y = -(e.clientY - size.h / 2) / size.u, c = camera.position, k = (c.z - z) / (c.z - S.eye.z); return { x: c.x + (X - c.x) * k, y: c.y + (Y - c.y) * k }; }
world.addEventListener("pointerdown", (e) => {
  dragged = false; if (e.button || e.target.closest(".push, .paper, .knob")) return; const p = ray(e, 1.1); hand = { px: e.clientX, py: e.clientY, x: p.x, y: p.y, vx: 0, vy: 0, t: performance.now() };
  for (const w of [{ x: DRUM.x, y: DRUM.y, r: DRUM.r + 0.3, k: 1.7 }, { x: LIFT.x, y: LIFT.y0, r: 1, k: LIFT.r }, { x: LIFT.x, y: LIFT.y1, r: 1, k: LIFT.r }]) if (Math.hypot(p.x - w.x, p.y - w.y) < w.r) hand.wheel = { ...w, a: Math.atan2(p.y - w.y, p.x - w.x), v: 0 };
  if (!hand.wheel) { let best = null, score = -Infinity; for (const m of balls.all) if (m.body) { const q = ray(e, m.z), d = Math.hypot(q.x - m.x, q.y - m.y); if (d < 0.36 && m.z - d * 3 > score) { score = m.z - d * 3; best = m; } } if (best) { hand.ball = best; best.held = true; best.body.setGravityScale(0, true); best.body.collider(0).setSensor(true); } }
  world.classList.add("holding");
});
addEventListener("pointermove", (e) => {
  mouse.x = e.clientX / size.w - 0.5; mouse.y = e.clientY / size.h - 0.5; if (!hand) return; if (Math.hypot(e.clientX - hand.px, e.clientY - hand.py) > 5) dragged = true;
  const p = ray(e, hand.ball?.z ?? 1.1), now = performance.now(), dt = Math.max(0.004, (now - hand.t) / 1000); hand.vx += ((p.x - hand.x) / dt - hand.vx) * 0.5; hand.vy += ((p.y - hand.y) / dt - hand.vy) * 0.5; hand.t = now; hand.x = p.x; hand.y = p.y;
  if (hand.wheel) { const w = hand.wheel, a = Math.atan2(p.y - w.y, p.x - w.x); let d = a - w.a; d = Math.atan2(Math.sin(d), Math.cos(d)); w.a = a; w.v += ((-d * w.k) / dt - w.v) * 0.5; w.moved = now; }
  else if (!hand.ball) for (const m of balls.all) if (m.body && Math.hypot(m.x - p.x, m.y - p.y) < 0.55) balls.shove(m, Math.max(-9, Math.min(9, hand.vx * 0.3)), Math.max(-9, Math.min(11, hand.vy * 0.3)), 0);
});
const letGo = () => { if (!hand) return; if (hand.ball?.body) { hand.ball.held = false; hand.ball.body.setGravityScale(1, true); hand.ball.body.collider(0).setSensor(false); const k = Math.min(1, 24 / (Math.hypot(hand.vx, hand.vy) || 1)); if (performance.now() - hand.t < 90) hand.ball.body.setLinvel({ x: hand.vx * k, y: hand.vy * k, z: rnd(-1, 1) }, true); } if (hand.wheel) { const w = hand.wheel; run.spin(Math.max(-26, Math.min(26, performance.now() - (w.moved ?? 0) < 120 ? w.v : 0)) - run.speed); } hand = null; world.classList.remove("holding"); setTimeout(() => { dragged = false; }, 0); };
addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo); addEventListener("blur", letGo);
addEventListener("dragover", (e) => e.preventDefault()); // a real file dropped anywhere goes for a ride too
addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (!f) return; const r = core.send(f.name, Math.min(60, Math.max(1, Math.round(f.size / 1e9)))); if (r.no) showTag("no", at(-9, -4, 1.8), r.no, "", { time: 3200 }); });

/* ---- opening */
S.resize(); fillDrives({ open: true });
jars.forEach((j, i) => { j.settle(jarList(j.id), { calm, wait: 0.3 + i * 0.1 }); }); shadeAll(); for (const j of jars) for (const m of j.marbles) { m.bright = m.brightTo; balls.look(m); }
setSlots({ first: true }); setShare(true); fillShare(); { const s = core.sending(); if (s && !calm) startStream(s, s.sent); }
setTimeout(() => document.body.classList.remove("opening"), calm ? 0 : 750);

/* ---- every frame */
glue(scene); S.renderer.render(scene, camera); // get every shader ready before anything starts to fall
let pace = 16, before = performance.now(), settle = 4, sharpness = Math.min(2, devicePixelRatio || 1);
let last = performance.now(), clock = 0, lean = { x: 0, y: 0 }; const upd = [...jars, ...slots.map((s) => s.tray), ...hoppers, red, blue];
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; clock += dt;
  if (run.flow > 0.001 || !core.sending()?.paused) run.setFlow(run.flow + ((core.sending()?.paused ? 0 : 1) - run.flow) * Math.min(1, dt * 6));
  if (hand?.wheel) { if (now - (hand.wheel.moved ?? now) > 60) hand.wheel.v *= 0.8; run.spin(Math.max(-30, Math.min(30, hand.wheel.v)) - run.speed); }
  if (hand?.ball?.body) { const m = hand.ball, k = 20, c = (v) => Math.max(-26, Math.min(26, v)); m.body.setLinvel({ x: c((hand.x - m.x) * k), y: c((hand.y - m.y) * k), z: 0 }, true); }
  flowOut(dt); run.update(dt, clock); drum.update(-run.phase / 1.7); moveShare(dt); balls.update(dt);
  for (const u of upd) u.update(dt); for (const s of slots) { s.push.update(dt); s.cut.update(dt); } for (const p of pushes) p.update(dt); for (const t of turners) t.p.update(dt); if (tidy && !streams.length && !run.flying.size && !core.sending()) showLoader(); strips.red.update(dt); strips.blue.update(dt);
  for (const p of pegs) { const v = p.s.step(dt); p.g.scale.set(1 + v * 0.3, 1 + v * 0.3, 1); }
  for (const s of signs) s.sign.rotation.z = s.swing.step(dt) * 0.35 + (calm ? 0 : Math.sin(clock * 1.1 + s.sign.position.x) * 0.012);
  for (const { bulb, jar, halo } of lamps) { const l = Math.max(0, jar.light()) * (jar.on && jar.light() < 0.97 ? 0.4 + 0.6 * Math.round(Math.random()) : 1); bulb.emissiveIntensity = l * 2.2; halo.material.opacity = l * (0.8 + 0.12 * Math.sin(clock * 2 + jar.x)); bulb.color.set("#6a6478").lerp(warm, l); }
  for (let i = bits.length; i--; ) { const b = bits[i]; b.y -= 26 * dt; b.m.position.x += b.x * dt; b.m.position.y += b.y * dt; b.m.position.z += b.z * dt; b.m.rotation.x += b.s * dt; b.m.rotation.y += b.s * 0.7 * dt; if (b.m.position.y < -11) { scene.remove(b.m); b.m.geometry.dispose(); bits.splice(i, 1); } }
  if (!calm && !runaway && clock > nextRunaway) { nextRunaway = clock + 6; runAway(); }
  if (runaway?.gone) runaway = null;
  pace += (now - before - pace) * 0.02; before = now; if (pace > 23 && clock > settle && sharpness > 1) { sharpness = Math.max(1, sharpness - 0.5); settle = clock + 3; S.resize(sharpness); } // a slow computer gets a softer picture, not a jerky one
  const e = 1 - Math.exp(-dt * 4); lean.x += ((calm ? 0 : mouse.x) * 7 - lean.x) * e; lean.y += ((calm ? 0 : mouse.y) * -4 - lean.y) * e; S.aim(S.eye.x + lean.x, S.eye.y + lean.y);
  scene.updateMatrixWorld(); pinAll(); moveTag(dt, now); S.renderer.render(scene, camera);
}
const warm = new THREE.Color("#fff7c9");
addEventListener("resize", () => { S.resize(sharpness); pinned.forEach(fit); });
document.addEventListener("visibilitychange", () => { last = before = performance.now(); if (!document.hidden) { setSlots(); fillDrives(); if (!streams.length && !run.flying.size) checkJars(); } });
requestAnimationFrame(frame);
