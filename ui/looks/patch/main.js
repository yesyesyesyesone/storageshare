// A music machine you plug your friends into. Everything on it is drawn from `core`.
import * as THREE from "three";
import { INK, CREAM, LILAC, TEAL, YELLOW, TOMATO, GROUP, DISPLAY, TEXT, Spring, Lights, canvas, tex, write, round, slab, roundRect, plastic, enamel, metal, glassy, daylight, sunslide, clamp, mix, smooth, rnd } from "./kit.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Cable, Tangle } from "./cables.js";
import { Screen } from "./screens.js";
import { Meter, BigButton, Knob, Counter, Paper, Loose, key, cartridge, shade, flat } from "./parts.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, $ = (s) => document.querySelector(s), D = 18, EYE = 2.6; // how far away you stand, and how high
const gl = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true, powerPreference: "high-performance" });
gl.toneMapping = THREE.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), env = daylight(gl), slide = sunslide();
scene.environment = env; scene.environmentIntensity = 0.44;
const sun = new THREE.SpotLight("#fff2df", 3.3, 0, 0.42, 0, 0); sun.position.set(-8.5, 11.5, 17); sun.castShadow = true; sun.map = slide.texture; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 2.4; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.camera.near = 10; sun.shadow.camera.far = 36; scene.add(sun, sun.target);

let W = 1440, H = 900, U = 1, m = null, now = 0, view = new THREE.Vector2(), wantView = new THREE.Vector2(), quality = 1, hot = null, flash = null, codeSize = 20;
const mouse = { x: 0, y: 0, wx: 0, wy: 0, vx: 0, vy: 0, seen: false }, MAIN = { orange: "#ffd9a0", green: "#d8ffb0", blue: "#d6f0ff", pink: "#ffe0ec", gold: "#fff3b0" };

/* ---- where things go. Spots are in design pixels on a 900 tall panel, and mean where the thing looks to be. */
const at = (px, py, z = 0) => { const x = (px - W / 2) / 100, y = (H / 2 - py) / 100, k = (D - z) / D; return new THREE.Vector3(x * k, EYE + (y - EYE) * k, z); };
const sit = (px, py, z) => { const p = at(px, py, z); p.z = 0; return p; }; // stand something on the panel so its face, z high, looks to be at px, py
const min = () => 14 / U + 0.2, size = (px) => Math.max(px, min());
function place(el, px, py, w, h, r) { Object.assign(el.style, { width: `${w * U}px`, height: `${h * U}px`, transform: `translate(${(px - w / 2) * U}px, ${(py - h / 2) * U}px)` }); if (r !== undefined) el.style.setProperty("--r", `${r * U}px`); return el; }
const make = (where, tag, props = {}) => { const el = Object.assign(document.createElement(tag), props); if (tag === "button") el.type = "button"; $(where).append(el); return el; };
const say = (text) => { $("#say").textContent = text; };
const later = (wait, fn) => { m.todo.push({ at: now + (calm ? 0 : wait), fn }); };
const colorOf = (f) => GROUP[f.color] ?? GROUP.orange, who = (ids) => core.names(ids.map((id) => core.friend(id).name));

/* ---- building the machine */
function build() {
  const w = innerWidth, h = innerHeight, old = m; U = Math.min(w / 1440, h / 900); W = w / U; H = h / U;
  let ratio = Math.min(2, devicePixelRatio) * quality; ratio = Math.min(ratio, Math.sqrt(6.2e6 / (w * h))); gl.setPixelRatio(Math.max(1, ratio)); gl.setSize(w, h, false);
  if (old) { scene.remove(old.root); old.root.traverse((o) => { o.geometry?.dispose?.(); for (const mat of [o.material].flat()) { mat?.map?.dispose(); mat?.emissiveMap?.dispose(); mat?.dispose(); } }); }
  for (const s of ["computer", "friends", "files", "give"]) $(`#ui-${s}`).replaceChildren();
  m = { root: new THREE.Group(), todo: [], tossed: [], lampTint: {}, keys: [], ink: [], shadows: [], mods: new Map(), carts: new Map(), knobs: new Map(), tickets: new Map(), cables: new Map(), lights: new Lights(), power: old || calm ? 1 : 0, bump: new Spring(0, 300, 13), born: now };
  scene.add(m.root); m.root.add(m.lights.mesh, m.lights.halo); m.loose = new Loose(m.root, -H / 200 - 2);
  const wide = W - 1440, tall = H - 900;
  m.L = { wide, tall, bayL: 588 + wide * 0.4, bayR: W - 44, bayT: 26 + tall * 0.12, modH: 336 + tall * 0.1, loadL: 45, loadR: 800 + wide * 0.45, loadY: H - 60, knobL: 832 + wide * 0.45, knobY: H - 208, band: 505 + tall * 0.42 };
  cheeks(); computer(); display(); bay(); deck(); giving(); body(); wire();
  sun.target.position.set(0.2, -0.1, 0); sun.angle = Math.atan((W / 200 + 1.6) / 20.5) * 1.12;
  if (!old) { if (calm) finish(); else intro(); } else finish();
  refresh(true);
  if (m.waking) { let j = 0; for (const c of m.carts.values()) { c.y.x = 6.5 + j * 1.25; c.falling = 0; c.lean.x = 0.12 * (j++ % 2 ? 1 : -1); } }
}

function shadow(px, py, w, h, r, { blur = 18, dark = 0.42, dx = 6, dy = 10 } = {}) { m.shadows.push([px, py, w, h, r, blur, dark, dx, dy]); }
function cheeks() {
  const wood = canvas(256, 2048, (g, w, h) => { const r = rnd(11); g.fillStyle = "#d8a068"; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = r() * w, a = 0.03 + r() * 0.1; g.strokeStyle = r() > 0.45 ? `rgba(110,58,22,${a})` : `rgba(255,222,170,${a})`; g.lineWidth = 0.6 + r() * 3.4; g.beginPath(); for (let y = -20; y <= h + 20; y += 40) g.lineTo(x + Math.sin(y * 0.0035 + x * 0.02) * 13 + Math.sin(y * 0.011 + i) * 2, y); g.stroke(); } for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(90,44,14,${0.1 + r() * 0.2})`; g.fillRect(r() * w, r() * h, 1.2, 8 + r() * 26); } });
  for (const s of [-1, 1]) { const c = new THREE.Mesh(slab(0.62, H / 100 + 0.8, 0.52, 0.12, 0.09), new THREE.MeshPhysicalMaterial({ map: tex(wood, { sharp: 8 }), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 })); c.position.copy(at(s < 0 ? 0 : W, H / 2, 0)); m.root.add(shade(c)); shadow(s < 0 ? 0 : W, H / 2, 62, H + 60, 4, { blur: 26, dark: 0.5, dx: s < 0 ? 8 : -2, dy: 4 }); }
}

function computer() {
  const c = core.computer(), { tall } = m.L; m.meters = c.disks.map((d, i) => {
    const R = i ? 0.7 : 1.4, px = i ? 463 : 206, py = i ? 112 + tall * 0.1 : 238 + tall * 0.16, one = new Meter(R, d.name, size(i ? 16.5 : 20), min(), d.full); one.group.position.copy(sit(px, py, 0.15)); m.root.add(one.group); shadow(px, py, R * 226, R * 226, 999, { blur: 26, dy: 14, dx: 9 });
    const hit = make("#ui-computer", "button"); place(hit, px, py, R * 220, R * 220, 200); return Object.assign(one, { hit, i });
  });
  const bx = 463, by = 285 + tall * 0.16; m.ask = new BigButton(0.63, "Request\nStorage", size(19)); m.ask.group.position.copy(sit(bx, by, 0.3)); m.root.add(m.ask.group); shadow(bx, by, 172, 172, 999, { blur: 22 });
  m.askHit = place(make("#ui-computer", "button", { ariaLabel: "Request Storage" }), bx, by, 156, 156, 90);
  m.enter = addKey("Enter a code", bx, by + 111, 152, 36, { color: CREAM, size: size(17) }, "#ui-computer", () => openEntry());
  m.slot = { x: bx, y: by + 150, w: 250 }; slot(m.slot.x, m.slot.y, m.slot.w);
}
function slot(px, py, w) { // a metal mouth paper comes out of
  const g = new THREE.Group(), s = w / 100, lip = new THREE.Shape(roundRect(s, 0.2, 0.1).getPoints(8)); lip.holes.push(new THREE.Path(roundRect(s - 0.16, 0.055, 0.027).getPoints(6).reverse()));
  g.add(new THREE.Mesh(slab(s, 0.2, 0.09, 0.1, 0.025, lip), metal("#f3edf6"))); g.add(flat(new THREE.PlaneGeometry(s - 0.1, 0.1), new THREE.MeshBasicMaterial({ color: "#160a28" }), 0.012)); g.position.copy(at(px, py)); m.root.add(shade(g)); g.children[1].castShadow = false; shadow(px, py, w, 20, 10, { blur: 9, dx: 3, dy: 5, dark: 0.45 });
}

function display() { // the little glass screen that tells you what's going on
  const { band } = m.L, px = 188, py = band + 3, w = 276, h = 118, g = new THREE.Group(); m.lcd = { c: canvas(w * 4 - 96, h * 4 - 96), words: "", px, py };
  const frame = new THREE.Shape(roundRect(w / 100 - 0.08, h / 100 - 0.08, 0.13).getPoints(8)); g.add(new THREE.Mesh(slab(w / 100, h / 100, 0.13, 0.16, 0.05), plastic("#46306f", { roughness: 0.32 })));
  m.lcd.map = tex(m.lcd.c, { sharp: 8 }); m.lcd.mat = new THREE.MeshStandardMaterial({ map: m.lcd.map, emissiveMap: m.lcd.map, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.55 }); g.add(flat(new THREE.PlaneGeometry(w / 100 - 0.24, h / 100 - 0.24), m.lcd.mat, 0.132)); shade(g);
  const glass = flat(new THREE.PlaneGeometry(w / 100 - 0.2, h / 100 - 0.2), glassy({ envMapIntensity: 0.35 }), 0.14); glass.receiveShadow = false; g.add(glass); g.position.copy(sit(px, py, 0.13)); m.root.add(g); shadow(px, py, w, h, 16, { blur: 16 });
}
function showLcd(big, small = "") {
  const words = `${big}\n${small}`; if (m.lcd.words === words) return; m.lcd.words = words; const { c } = m.lcd, g = c.getContext("2d"), S = 4; g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#cfe6a4"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "rgba(60,80,20,.07)"; for (let y = 0; y < c.height; y += 8) g.fillRect(0, y, c.width, 2);
  const wide = c.width - 26 * S, y0 = c.height * 0.33, y1 = c.height * 0.7, one = (color, o) => { write(g, big, 13 * S + o, y0 + o, { size: size(21) * S, weight: 600, color, align: "left", width: wide, most: 1 }); write(g, small, 13 * S + o, y1 + o, { size: size(16.5) * S, weight: 500, color, align: "left", width: wide, most: 1 }); };
  one("rgba(42,50,20,.16)", 5); one("#24203a", 0); m.lcd.map.needsUpdate = true; m.lcd.pulse = 1;
}

function bay() {
  const { bayL, bayR, bayT, modH } = m.L, groups = core.groups(), friends = groups.flatMap((g) => g.friends), n = Math.max(1, friends.length), pitch = (bayR - bayL) / n, y0 = bayT + 40; m.bay = { bayL, bayR, bayT, bayB: y0 + modH + 6 };
  const rail = new THREE.Mesh(slab((bayR - bayL) / 100, 0.3, 0.07, 0.03, 0.02), metal("#dcd3e6", { roughness: 0.38 })); rail.position.copy(at((bayL + bayR) / 2, bayT + 19)); m.root.add(shade(rail));
  let i = 0; m.tapes = [];
  for (const g of groups) {
    const x0 = bayL + i * pitch; tape(g, x0 + 12, bayT + 19);
    for (const f of g.friends) moduleFor(f, x0 + pitch * (g.friends.indexOf(f) + 0.5), y0 + modH / 2, pitch - 7, modH, i++);
  }
}
function tape(g, x, y) { // punched label tape
  const px = size(18), S = 4, probe = canvas(4, 4).getContext("2d"); probe.font = `600 ${px}px ${DISPLAY}`; const w = probe.measureText(g.name).width + 26, h = Math.max(30, px * 1.5), one = { id: g.id, group: new THREE.Group() };
  one.map = tex(canvas(w * S, h * S), { sharp: 8 }); one.paint = (color) => { const c = one.map.image.getContext("2d"); c.fillStyle = color; c.fillRect(0, 0, w * S, h * S); write(c, g.name, (w * S) / 2 + 3, (h * S) / 2 + 4, { size: px * S, font: DISPLAY, color: "rgba(40,15,60,.28)" }); write(c, g.name, (w * S) / 2, (h * S) / 2, { size: px * S, font: DISPLAY, color: INK }); one.map.needsUpdate = true; };
  one.paint(GROUP[g.color] ?? GROUP.orange); one.group.add(new THREE.Mesh(slab(w / 100, h / 100, 0.035, 0.03, 0.012), plastic("#ffffff", { map: one.map, roughness: 0.3 }))); one.group.position.copy(at(x + w / 2, y, 0.07)); one.group.rotation.z = (m.tapes.length % 2 ? 1 : -1) * 0.012; m.root.add(shade(one.group)); one.group.children[0].castShadow = false; m.tapes.push(one);
  one.hit = place(make("#ui-friends", "button", { ariaLabel: `${g.name}, change color`, onclick() { const color = core.groups().find((o) => o.id === g.id).color, taken = core.groups().map((o) => o.color); let k = core.COLORS.indexOf(color); do k = (k + 1) % core.COLORS.length; while (taken.includes(core.COLORS[k]) && core.COLORS[k] !== color); core.recolor(g.id, core.COLORS[k]); } }), x + w / 2, y, w, h, 5);
}
function moduleFor(f, px, py, w, h, i) {
  const g = new THREE.Group(), color = colorOf(f), S = 4, R = Math.min(0.76, (w - 34) / 200), top = -h / 2, scr = -h * 0.045, foot = h / 2 - 52, mod = { id: f.id, i, group: g, px, py, w, h, home: sit(px, py, 0.14).setZ(0.05), hop: new Spring(0, 420, 15), tilt: new Spring(0, 300, 12), sway: new Spring(0, 300, 12), on: f.on };
  mod.map = tex(canvas(w * S, h * S), { sharp: 8 });
  mod.paint = (color) => {
    const c = mod.map.image.getContext("2d"); c.setTransform(S, 0, 0, S, (w / 2) * S, (h / 2) * S); c.fillStyle = color; c.fillRect(-w / 2, -h / 2, w, h);
    const soft = (x, y, rx, ry, dark, blur) => { c.save(); c.shadowColor = `rgba(60,10,40,${dark})`; c.shadowBlur = blur * S; c.shadowOffsetX = 5000 + 5 * S; c.shadowOffsetY = 9 * S; c.fillStyle = "#000"; c.beginPath(); c.ellipse(x - 5000 / S, y, rx, ry, 0, 0, 7); c.fill(); c.restore(); };
    c.fillStyle = INK; c.beginPath(); c.arc(w / 2 - 27, top + 29, 12.5, 0, 7); c.fill(); soft(0, scr, R * 116, R * 116, 0.5, 14); soft(-w * 0.25, foot, 28, 28, 0.5, 9); soft(w * 0.25, foot, 22, 26, 0.4, 9);
    c.strokeStyle = INK; c.lineCap = "round"; c.lineWidth = 1.6; for (let k = 0; k <= 20; k++) { const a = -Math.PI * 0.75 + (k / 20) * Math.PI * 1.5 - Math.PI / 2, r0 = R * 100 + 19, r1 = r0 + (k % 5 ? 4 : 8); c.globalAlpha = 0.75; if (r1 * Math.abs(Math.cos(a)) < w / 2 - 3) { c.beginPath(); c.moveTo(Math.cos(a) * r0, scr + Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, scr + Math.sin(a) * r1); c.stroke(); } } c.globalAlpha = 1;
    c.lineWidth = 2.4; c.beginPath(); c.arc(w * 0.25 + 33, foot - 1, 6, -Math.PI * 0.32, Math.PI * 1.32); c.stroke(); c.beginPath(); c.moveTo(w * 0.25 + 33, foot - 9); c.lineTo(w * 0.25 + 33, foot - 2); c.stroke(); // the power sign
    c.beginPath(); c.moveTo(-w * 0.25, foot - 32); c.lineTo(-w * 0.25, foot - 40); c.stroke(); c.beginPath(); c.moveTo(-w * 0.25 - 4, foot - 37); c.lineTo(-w * 0.25, foot - 42); c.lineTo(-w * 0.25 + 4, foot - 37); c.stroke();
    write(c, f.name, -w / 2 + 24, top + 29, { size: size(24), font: DISPLAY, weight: 700, align: "left", width: w - 70 }); mod.map.needsUpdate = true;
  };
  mod.paint(color); mod.mat = enamel("#ffffff", { map: mod.map }); g.add(new THREE.Mesh(slab(w / 100, h / 100, 0.14, 0.07, 0.035), mod.mat));
  g.add(screws([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => [x * (w / 200 - 0.11), y * (h / 200 - 0.11), 0.14, (i * 7 + x * 3 + y) * 1.3]), 0.062));
  const rim = new THREE.Mesh(round([[R * 1.17, 0.12], [R * 1.17, 0.3, 0.08], [R * 1.02, 0.36, 0.05], [R * 0.98, 0.3, 0.02], [R * 0.97, 0.16]], 88), enamel(CREAM)); rim.position.y = -scr / 100; g.add(rim);
  mod.screen = new Screen(R, color, i % 4, { width: R * 200 }); mod.screen.mesh.position.set(0, -scr / 100, 0.2); g.add(mod.screen.mesh);
  const dome = new THREE.SphereGeometry(R * 1.7, 48, 20, 0, Math.PI * 2, 0, Math.asin(1 / 1.7)); dome.rotateX(Math.PI / 2); dome.translate(0, 0, -R * 1.7 * Math.cos(Math.asin(1 / 1.7)) + 0.2); const glass = flat(dome, glassy({ envMapIntensity: 0.42 })); glass.position.y = -scr / 100; glass.receiveShadow = false; glass.renderOrder = 3;
  const nut = new THREE.Mesh(round([[0.27, 0.12], [0.27, 0.2, 0.03], [0.215, 0.22, 0.02], [0.21, 0.14]], 6), metal("#e6deef")); nut.position.set(-w * 0.0025, -foot / 100, 0); const hole = flat(new THREE.CircleGeometry(0.215, 28), new THREE.MeshBasicMaterial({ color: "#1b0d30" }), 0.15); hole.position.x = nut.position.x; hole.position.y = nut.position.y;
  mod.sock = new THREE.Vector3(nut.position.x, nut.position.y, 0.36);
  const seat = new THREE.Mesh(round([[0.23, 0.12], [0.23, 0.18, 0.02], [0.15, 0.24, 0.03], [0.13, 0.2], [0, 0.2]], 40), metal("#e6deef")), bat = (mod.bat = new THREE.Group()), stick = new THREE.Mesh(round([[0.055, 0], [0.062, 0.2], [0.095, 0.42, 0.04], [0.1, 0.5, 0.08], [0, 0.55]], 32), plastic(CREAM, { roughness: 0.25 })); bat.add(stick); for (const o of [seat, bat]) { o.position.x = w * 0.0025 - 0.06; o.position.y = -foot / 100; } bat.position.z = 0.17; mod.flip = new Spring(f.on ? 1 : -1, 900, 26);
  g.add(nut, seat, bat); shade(g); nut.castShadow = seat.castShadow = false; g.add(hole, glass); mod.screen.mesh.castShadow = true; g.position.copy(mod.home); m.root.add(g); shadow(px, py, w, h, 7, { blur: 12, dark: 0.5 });
  const lamp = at(px + w / 2 - 27, py + top + 29, 0.2); mod.lamp = m.lights.add(lamp, 0.08, "#5dff9a"); mod.lampOn = 0; m.root.updateMatrixWorld(true);
  mod.look = place(make("#ui-friends", "button"), px, py + scr, R * 210, R * 210, 200); mod.look.onpointerenter = mod.look.onfocus = () => point({ type: "friend", id: f.id }); mod.look.onpointerleave = mod.look.onblur = () => point(null);
  mod.look.onclick = () => { mod.screen.happy = 1.1; mod.hop.v += 1.5; mod.tilt.v += (Math.random() - 0.5) * 2; const c = m.cables.get(f.id); if (!calm) c.kick(0.75, 0, 0.13, 0.03, 5); };
  mod.power = place(make("#ui-friends", "button"), px + w * 0.25 - 6, py + foot, 62, 92, 20); mod.power.setAttribute("role", "switch"); mod.power.onclick = () => core.turn(f.id, !core.friend(f.id).on);
  m.mods.set(f.id, mod);
}
let screwHead; function screws(spots, r) { // [x, y, z, turn] each, all in one piece
  screwHead ??= round([[1, 0], [1, 0.45, 0.3], [0.5, 0.62, 0.3], [0, 0.66]], 20); const g = new THREE.Group(), put = (geo, [x, y, z, a], up) => geo.clone().rotateZ(a).translate(x, y, z + up), head = screwHead.clone().scale(r, r, r), cut = new THREE.PlaneGeometry(r * 1.5, r * 0.3);
  g.add(flat(mergeGeometries(spots.map((s) => put(head, s, 0))), metal("#efe8f5", { roughness: 0.3 })), flat(mergeGeometries(spots.map((s) => put(cut, s, r * 0.68))), new THREE.MeshBasicMaterial({ color: "#3a2a58" }))); return g;
}

function addKey(words, px, py, w, h, style, where, onclick, label) {
  const k = key(words, w, h, style); k.group.position.copy(sit(px, py, 0.15)); m.root.add(k.group); m.keys.push(k); k.px = px; k.py = py;
  k.hit = place(make(where, "button", { ariaLabel: label ?? words.replace("\n", " "), onclick(e) { if (!calm && e.detail === 0) k.push.v += 14; onclick(e, k); } }), px, py, w + 4, h + 4, 10); k.hit.onpointerdown = () => (k.push.to = 1); k.hit.onpointerup = k.hit.onpointerleave = () => (k.push.to = 0); k.drop = () => { m.root.remove(k.group); k.hit.remove(); m.keys = m.keys.filter((o) => o !== k); };
  return k;
}

function deck() { // where the cartridges stand, and the sockets their cables leave from
  const { loadL, loadR, loadY, band, wide } = m.L, w = loadR - loadL, top = loadY - 40, bar = new THREE.Group(), body = new THREE.Mesh(slab(w / 100, 0.82, 0.56, 0.13, 0.06), plastic(TEAL, { roughness: 0.36 })); m.deck = { x0: loadL + 9, x1: loadR - 68, top, bar, home: sit((loadL + loadR) / 2, loadY, 0.56), kick: new Spring(0, 520, 17), right: at(loadL + 9 + Math.min(98 + wide * 0.05, (loadR - loadL - 77) / 7) * 7, top).x };
  bar.add(body); bar.position.copy(m.deck.home); m.root.add(shade(bar)); shadow((loadL + loadR) / 2, loadY + 10, w, 90, 14, { blur: 24, dy: 6 });
  const back = new THREE.Mesh(slab((w - 84) / 100, 0.5, 0.05, 0.1, 0.02), plastic("#5b4691", { roughness: 0.6 })); back.position.copy(at((loadL + loadR - 60) / 2, top - 22)); back.receiveShadow = true; m.root.add(back);
  m.slits = []; m.slitGeo = new THREE.PlaneGeometry(0.98, 0.24); m.slitGeo.rotateX(-Math.PI / 2);
  m.lampFor = Array.from({ length: 48 }, () => m.lights.add(new THREE.Vector3(0, -99, 0), 0.052, "#ffffff"));
  m.add = addKey("Add\na file", loadR - 33, loadY, 56, 64, { color: YELLOW, size: size(16) }, "#ui-files", () => tell(core.send(), m.add)); lift(m.add, 0.56);
  const n = core.friends().length, x0 = 370; m.jacks = new Map(); const order = core.friends().map((f) => f.id), gap = Math.min(62, 248 / n); // right under the paper slot, so a long cable runs to everyone
  const plate = new THREE.Mesh(slab((n * gap + 14) / 100, 0.66, 0.06, 0.14, 0.025), plastic("#46306f", { roughness: 0.36 })); plate.position.copy(at(x0 + ((n - 1) * gap) / 2, band)); plate.receiveShadow = true; m.root.add(plate); shadow(x0 + ((n - 1) * gap) / 2, band, n * gap + 14, 66, 14, { blur: 12 });
  order.forEach((id, i) => { const p = at(x0 + i * gap, band, 0.06), nut = new THREE.Mesh(round([[0.25, 0], [0.25, 0.09, 0.03], [0.2, 0.11, 0.02], [0, 0.11]], 6), metal("#e6deef")); nut.position.copy(p); nut.receiveShadow = true; m.root.add(nut); m.jacks.set(id, new THREE.Vector3(p.x, p.y, 0.32)); });
}
const lift = (k, z) => { k.group.position.copy(at(k.px, k.py, z)); return k; };

function giving() {
  const { knobL, knobY, bayR } = m.L, friends = core.friends(), n = friends.length + 1, pitch = (bayR + 14 - knobL) / n, R = Math.min(0.4, pitch / 322); m.knobY = knobY;
  m.ink.push((g) => write(g, "Space you give", knobL + 8, knobY + 172, { size: size(18), align: "left" }));
  const one = (id, i, color) => {
    const px = knobL + pitch * (i + 0.5), here = sit(px, knobY, 0.3), k = new Knob(R, color, m.lights, (x, y, z) => new THREE.Vector3(here.x + x, here.y + y, z)); k.group.position.copy(here); m.root.add(k.group); shadow(px, knobY, R * 304, R * 304, 999, { blur: 20, dx: 9, dy: 14 }); k.px = px; k.py = knobY; k.id = id;
    k.count = new Counter(size(17)); k.count.g.position.copy(sit(px, knobY + 131, 0.09)); m.root.add(k.count.g); shadow(px, knobY + 131, 102, 44, 10, { blur: 9, dx: 4, dy: 6 }); k.dragging = false; turnable(k, R * 320); m.knobs.set(id, k); return k;
  };
  friends.forEach((f, i) => { const k = one(f.id, i, colorOf(f)); m.ink.push((g) => write(g, f.name, k.px, knobY + 87, { size: size(17), font: DISPLAY, weight: 600 })); });
  const c = (m.newCode = one("code", friends.length, YELLOW)); m.makeCode = addKey("Make a code", Math.min(c.px, bayR - 58), knobY + 82, 120, 33, { color: YELLOW, size: size(16.5) }, "#ui-give", () => { const got = core.giveCode(codeSize); if (got.no) tell(got, m.makeCode); });
  m.printer = { x: Math.min(c.px, bayR - 74), y: knobY - 80, w: 162 }; slot(m.printer.x, m.printer.y, m.printer.w);
}
const limit = (id) => (id === "code" ? core.giving().spare : core.MOST);
function setGive(k, wanted, quiet) {
  if (k.id === "code") { const most = Math.max(10, Math.min(core.MOST, core.giving().spare)); const next = clamp(Math.round(wanted / core.STEP) * core.STEP, 10, most); if (next !== wanted && !quiet && (wanted > most + 4 || wanted < 6)) { k.jolt.v += wanted > most ? 5 : -5; if (wanted > most) note(`That's all you can spare. ${core.gb(core.giving().keep)} always stays free for you.`, k.px, k.py - 60); } codeSize = next; refresh(); return next; }
  const got = core.give(k.id, wanted), f = core.friend(k.id); if (got.why && (wanted > got.size + 4 || wanted < got.size - 4)) { k.jolt.v += wanted > got.size ? 5 : -5; if (wanted >= 0 && wanted <= core.MOST) note(got.why, k.px, k.py - 60, wanted < got.size && !f.leaving ? { words: "Take it back", run: () => { core.takeBack(k.id); note(`${f.name} has to move ${core.gb(f.using)} off first`, k.px, k.py - 60); } } : null); } return got.size;
}
function turnable(k, wide) {
  const box = place(make("#ui-give", "div", { className: "turn" }), k.px, k.py, wide, wide), input = (k.input = document.createElement("input")); Object.assign(input, { type: "range", min: k.id === "code" ? 10 : 0, max: core.MOST, step: core.STEP }); box.append(input);
  input.oninput = () => { input.value = setGive(k, Number(input.value)); }; input.onfocus = () => point({ type: "give", id: k.id }); input.onblur = () => point(null); box.onpointerenter = () => point({ type: "give", id: k.id }); box.onpointerleave = () => { if (!k.dragging) point(null); };
  let last, raw; const value = () => (k.id === "code" ? codeSize : core.friend(k.id).gets);
  box.onpointerdown = (e) => { box.setPointerCapture(e.pointerId); k.dragging = true; k.jolt.v += 0.6; document.body.classList.add("holding"); last = [e.clientX, e.clientY]; raw = value(); e.preventDefault(); input.focus({ focusVisible: false }); };
  box.onpointermove = (e) => { if (!k.dragging) return; const cx = k.px * U, cy = k.py * U, x = last[0] - cx, y = last[1] - cy, r = Math.max(24 * U, Math.hypot(x, y)), dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
    const nx = x + dx, ny = y + dy, around = Math.hypot(x, y) < 9 * U || Math.hypot(nx, ny) < 9 * U ? 0 : Math.atan2(x * ny - y * nx, x * nx + y * ny), far = smooth(1.5, 2.8, r / (k.R * 100 * U)), move = mix(around, (dx - dy) / (64 * U), far); raw = clamp(raw + (move / 4.72) * 200, -14, 214); const got = Math.abs(raw - value()) >= 3.4 ? setGive(k, raw) : value(); if (raw > got + 14) raw = got + 14; if (raw < got - 14) raw = got - 14; k.pull = (raw - got) * 0.4; aimKnobs(); };
  box.onpointerup = box.onpointercancel = () => { k.dragging = false; k.pull = 0; document.body.classList.remove("holding"); aimKnobs(); if (!box.matches(":hover")) point(null); };
  box.onwheel = (e) => { e.preventDefault(); k.roll = (k.roll ?? 0) - e.deltaY; if (Math.abs(k.roll) > 30) { setGive(k, value() + Math.sign(k.roll) * core.STEP); k.roll = 0; } };
}
function aimKnobs() { for (const k of m.knobs.values()) { const v = k.id === "code" ? codeSize : core.friend(k.id).gets; k.angle.to = k.at(clamp((v + (k.pull ?? 0)) / 200, -0.02, 1.02)); k.count.to = v; k.fill.to = m.waking ? k.fill.to : v; } }

function body() { // the painted panel itself, with every printed word and soft shadow on it
  const S = Math.min(2, Math.max(1, gl.getPixelRatio())) * U, { bayL, bayR, bayT, bayB } = m.bay, c = canvas(W * S, H * S, (g, w, h) => {
    const base = g.createLinearGradient(0, 0, w * 0.5, h); base.addColorStop(0, "#cdc2fb"); base.addColorStop(0.55, LILAC); base.addColorStop(1, "#b5a8ee"); g.fillStyle = base; g.fillRect(0, 0, w, h); g.setTransform(S, 0, 0, S, 0, 0);
    g.save(); g.fillStyle = "#574487"; g.beginPath(); g.roundRect(bayL - 8, bayT - 8, bayR - bayL + 16, bayB - bayT + 14, 14); g.fill(); g.clip(); g.shadowColor = "rgba(20,6,40,.85)"; g.shadowBlur = 24 * S; g.shadowOffsetX = 5000; g.shadowOffsetY = 12 * S; g.lineWidth = 40; g.strokeRect(bayL - 26 - 5000 / S, bayT - 26, bayR - bayL + 52, bayB - bayT + 50); g.restore();
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.4; g.beginPath(); g.roundRect(bayL - 8.5, bayT - 7, bayR - bayL + 17, bayB - bayT + 14, 14); g.stroke();
    grille(g);
    for (const [x, y, sw, sh, r, blur, dark, dx, dy] of m.shadows) { for (const [b, a, k] of [[blur, dark, 1], [blur * 0.35, dark * 0.7, 0.35]]) { g.save(); g.shadowColor = `rgba(44,18,92,${a})`; g.shadowBlur = b * 1.6 * S; g.shadowOffsetX = 9000 + dx * k * S; g.shadowOffsetY = dy * k * S; g.fillStyle = "#000"; g.beginPath(); g.roundRect(x - sw / 2 - 9000 / S, y - sh / 2, sw, sh, Math.min(r, sw / 2, sh / 2)); g.fill(); g.restore(); } }
    write(g, core.computer().name, 52, 46, { size: size(20), font: DISPLAY, weight: 700, align: "left" }); for (const fn of m.ink) fn(g);
    const r = rnd(77); for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`; g.lineWidth = 0.6; const x = r() * W, y = r() * H, a = r() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r() * 34, y + Math.sin(a) * r() * 34); g.stroke(); }
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(W / 100, H / 100), plastic("#ffffff", { map: tex(c, { sharp: 8 }), roughness: 0.52, normalScale: new THREE.Vector2(0.06, 0.06) })); plate.receiveShadow = true; plate.material.normalMap = plate.material.normalMap.clone(); plate.material.normalMap.repeat.set(W / 220, H / 220); plate.material.normalMap.needsUpdate = true; m.root.add(plate); m.plate = plate;
  m.root.add(screws([[56, H - 14], [W - 56, H - 14], [560, 40]].map(([x, y]) => [...at(x, y).toArray(), x]), 0.07));
}
function grille(g) { // speaker holes, behind the cables
  const { band, wide, knobL, bayR } = m.L, cx = (820 + bayR - 180) / 2 + wide * 0.12, cy = band + 6, rx = 190, ry = 50; for (let row = -6; row <= 6; row++) for (let col = -20; col <= 20; col++) { const x = col * 17 + (row & 1 ? 8.5 : 0), y = row * 14.6; if ((Math.abs(x) / rx) ** 4 + (Math.abs(y) / ry) ** 4 > 1) continue; const X = cx + x, Y = cy + y, r = 4.6; const lip = g.createLinearGradient(0, Y - r - 1, 0, Y + r + 1.6); lip.addColorStop(0, "rgba(70,45,120,.55)"); lip.addColorStop(1, "rgba(255,255,255,.75)"); g.fillStyle = lip; g.beginPath(); g.arc(X, Y + 0.3, r + 1.2, 0, 7); g.fill(); const deep = g.createLinearGradient(0, Y - r, 0, Y + r); deep.addColorStop(0, "#1d0f36"); deep.addColorStop(1, "#4a3578"); g.fillStyle = deep; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); }
}

function wire() {
  const bumps = [...m.knobs.values()].map((k) => { const p = at(k.px, k.py); return [p.x, p.y, k.R]; }), lens = [...m.mods.values()].map((o) => [o.home.x, o.home.y + o.h * 0.00045, o.w / 200 - 0.04]);
  m.tangle = new Tangle((x, y) => { let z = 0; for (const [a, b, r] of bumps) { const d = Math.hypot(x - a, y - b); if (d < r + 0.14) z = Math.max(z, 0.52 * smooth(r + 0.14, r - 0.04, d)); } const deckTop = m.deck.home.y + 0.42, shelf = deckTop + 2.12; if (y < shelf + 0.12 && x < m.deck.right) z = 0.5 * smooth(shelf + 0.12, shelf - 0.02, y); if (y < deckTop + 0.05) { const p = m.deck; if (x < p.home.x + (m.L.loadR - m.L.loadL) / 200) z = Math.max(z, 0.56 * smooth(deckTop + 0.05, deckTop - 0.1, y)); } for (const [a, b, r] of lens) if (Math.hypot(x - a, y - b) < r) z = Math.max(z, 0.34); return z; }, W / 100, H / 100);
  m.root.updateMatrixWorld(true); let kind = 0;
  for (const f of core.friends()) { const mod = m.mods.get(f.id), a = m.jacks.get(f.id), b = mod.group.localToWorld(mod.sock.clone()), color = colorOf(f), c = new Cable(a, b, { color, accent: accent(f), kind: kind++, slack: 1.12, calm }); c.home = b.clone(); limp(c, f.on); c.slack.x = c.slack.to; m.cables.set(f.id, c); m.tangle.list.push(c); m.root.add(c.group); }
  m.tangle.settle(1500);
}
const accent = (f) => ["#fff0d2", "#7b2fb5", "#ffd84a", "#fff0d2"][m.mods.get(f.id).i % 4];
function limp(c, on) { const far = c.a.distanceTo(c.home); c.live = on ? 1 : 0; c.slack.to = 1 + (on ? 0.34 : 0.62) / Math.pow(far, 0.72); }

/* ---- cartridges */
function cartFor(name, i, drop) {
  const g = new THREE.Group(), shell = cartridge(name, min()), c = { name, group: g, shell, x: new Spring(0, 190, 19), y: new Spring(0, 260, 15), z: new Spring(0, 160, 18), lean: new Spring(0, 160, 11), yaw: new Spring(0, 160, 15), big: new Spring(1, 200, 17), i }; g.add(shell); m.root.add(g);
  c.slit = flat(m.slitGeo, new THREE.MeshBasicMaterial({ color: "#0a3a3a" })); m.root.add(c.slit);
  c.hit = make("#ui-files", "button"); c.hit.onpointerenter = c.hit.onfocus = () => point({ type: "file", name }); c.hit.onpointerleave = c.hit.onblur = () => point(null); c.hit.onclick = () => { if (core.sending()?.name === name) return; tell(core.open(name), c); }; m.carts.set(name, c); if (drop) { c.y.x = 7.5 + drop; c.falling = 0; c.lean.x = 0.16 * (i % 2 ? 1 : -1); } return c;
}
function layCarts(jump) {
  const { x0, x1, top } = m.deck, list = [...m.carts.values()], n = list.length, most = Math.min(98 + m.L.wide * 0.05, (x1 - x0) / Math.min(n, 7)), snug = U > 0.97 && n * most > x1 - x0 + 2 ? 0.875 : 1, full = most * snug, tight = n * full > x1 - x0 + 2, act = Math.max(0, tight && hot?.type === "file" ? list.findIndex((c) => c.name === hot.name) : tight ? (m.last ?? n - 1) : 0), pitch = tight ? (x1 - x0 - full) / (n - 1) : full; if (tight) m.last = Math.min(act, n - 1);
  list.forEach((c, i) => {
    const px = tight ? x0 + i * pitch + full / 2 : x0 + (i + 0.5) * full, deep = tight ? Math.min(0.2, Math.abs(i - act) * 0.022) : 0; c.i = i; c.px = px; c.big.to = snug; if (jump) c.big.set(snug); c.z.to = 0.3 - deep; c.yaw.to = tight && i !== act ? (i < act ? 0.16 : -0.16) : 0; const p = at(px, top - 206, c.z.to + 0.17); c.x.to = p.x; c.base = p.y; if (jump) { c.x.set(p.x); c.z.set(c.z.to); c.yaw.set(c.yaw.to); }
    c.slit.position.copy(at(px, top - 9, 0.3)); c.slit.position.y = m.deck.home.y + 0.412; place(c.hit, px, top - 104, tight ? (i === act ? full : pitch) : full - 5, 200, 10); c.hit.style.zIndex = tight ? String(20 - Math.abs(i - act)) : "";
    if (tight && i !== act) c.hit.style.transform = `translate(${(i < act ? px - full / 2 : px + full / 2 - pitch) * U}px, ${(top - 200) * U}px)`;
    const s = m.lampFor[i * 2], e = m.lampFor[i * 2 + 1]; if (s !== undefined && e !== undefined) { const show = !tight || i === act || pitch > 40, lx = tight ? (i <= act ? px - full / 2 + 20 : px + full / 2 - 20) : px; c.lamps = show ? [s, e] : [s, e]; m.lights.move(s, at(lx - 9, top + 13, 0.56), 0.05); m.lights.move(e, at(lx + 9, top + 13, 0.56), 0.05); }
    const want = c.sending ? (c.paused ? "Resume" : "Pause") : c.original ? "Delete\nOriginal" : "", showKey = want && (!tight || i === act || c.sending && pitch > 84); const spec = showKey ? `${want}@${Math.round(px)}` : ""; if (c.keySpec !== spec) { const had = document.activeElement === c.key?.hit; c.key?.drop(); c.key = null; c.keySpec = spec; if (showKey) { const del = c.original && !c.sending, name = c.name; c.key = lift(addKey(want, px, top + 48, Math.min(90, full - 3), 48, del ? { color: "#cd2f0e", ink: "#ffffff", size: size(16.5), d: 0.12 } : { color: CREAM, size: size(17), d: 0.12 }, "#ui-files", () => (del ? core.deleteOriginal(name) : core.pause()), `${want.replace("\n", " ")}: ${name}`), 0.56); c.hit.after(c.key.hit); if (had) c.key.hit.focus(); } }
    if (c.original && !c.spare) { c.spare = cartridge(c.name, min(), true); c.spare.position.set(0.09, 0.2, -0.14); c.group.add(c.spare); }
  });
}

/* ---- matching the machine to what core says */
function refresh(first) {
  m.pals = new Map(core.friends().map((f) => [f.id, f])); // kept between frames, so drawing never has to ask core
  const files = core.files(), s = core.sending(), want = [...files, ...(s ? [{ ...s, going: true }] : [])]; let changed = first;
  for (const [name, c] of m.carts) if (!want.some((f) => f.name === name)) { m.root.remove(c.group, c.slit); c.hit.remove(); c.key?.drop(); m.carts.delete(name); changed = true; }
  want.forEach((f, i) => { let c = m.carts.get(f.name); if (!c) { c = cartFor(f.name, i, first ? 0 : calm ? 0 : 0.01); c.fresh = !first; changed = true; if (!first) m.last = m.carts.size - 1; } const was = `${c.sending}${c.paused}${c.original}`; c.sending = Boolean(f.going); c.paused = f.paused; c.original = Boolean(f.original); if (was !== `${c.sending}${c.paused}${c.original}`) changed = true; c.with = f.going ? f.both : f.with; c.size = f.size; c.stuck = f.stuck; c.copy = f.going ? f.copy : 3; c.here = f.here;
    c.hit.ariaLabel = f.going ? `${f.name}, ${core.gb(f.size)}, going to ${who(f.both)}` : `Open ${f.name}, ${core.gb(f.size)}, with ${who(f.with)}`; });
  if (changed) { layCarts(first); for (const c of m.carts.values()) if (c.fresh) { c.fresh = false; c.x.set(c.x.to); c.z.set(c.z.to); } }
  for (const f of core.friends()) {
    const mod = m.mods.get(f.id); if (!mod) return build(); // someone new
    const coming = !s ? 0 : (s.both[0] === f.id ? (s.copy === 1 ? s.sent : s.size) : 0) + (s.both[1] === f.id && s.copy === 2 ? s.sent : 0), used = f.used + coming; mod.screen.level.to = clamp(used / Math.max(1, f.gives), 0, 1) * 0.9 + 0.02; const words = `${Math.round(used)}/${f.gives}`; if (mod.words !== words) { mod.words = words; mod.screen.say(core.gb(used), `of ${core.gb(f.gives)}`, min()); }
    mod.look.ariaLabel = `${f.name}'s ${f.pc}: ${core.gb(used)} of ${core.gb(f.gives)} used, ${f.on ? "on" : "off"}`; mod.power.ariaLabel = `${f.name}'s PC`; mod.power.setAttribute("aria-checked", f.on);
    const k = m.knobs.get(f.id); k.used = f.using; k.paint(colorOf(f)); k.input.value = f.gets; k.input.ariaLabel = `Space ${f.name} can use`; k.input.setAttribute("aria-valuetext", `${core.gb(f.gets)}, using ${core.gb(f.using)}`);
  }
  const c = core.computer(); m.meters.forEach((one, i) => { const d = c.disks[i], part = 1 - d.left / d.size; one.angle.to = m.waking ? one.angle.to : d.full ? 0.86 : clamp(-0.92 + 1.84 * Math.pow(part, 4) * 0.985, -0.92, 0.9); one.hit.ariaLabel = `${d.name}: ${core.gb(d.size - d.left)} of ${core.gb(d.size)} used${d.full ? ", almost full" : ""}`; one.hit.onpointerenter = one.hit.onfocus = () => point({ type: "disk", i }); one.hit.onpointerleave = one.hit.onblur = () => point(null); one.hit.onclick = () => { one.angle.v -= 9; }; });
  const full = c.disks.some((d) => d.full); m.askHit.disabled = !full; m.canAsk = full; if (!m.waking) m.ask.lit = full ? 1 : 0;
  codeSize = clamp(codeSize, 10, Math.max(10, core.giving().spare)); m.newCode.input.value = codeSize; m.newCode.input.ariaLabel = "Size of a new code"; m.newCode.input.setAttribute("aria-valuetext", core.gb(codeSize)); aimKnobs(); tickets(first); lcd();
}

function lcd() { // one thing at a time: what you're pointing at, then news, then what's going on
  const s = core.sending();
  if (hot?.type === "file") { const c = m.carts.get(hot.name); if (c) return showLcd(c.name, c.sending ? `${core.gb(c.size)}, going to ${who(c.with)}` : `${core.gb(c.size)} with ${who(c.with)}`); }
  if (hot?.type === "friend") { const f = core.friend(hot.id); return showLcd(`${f.name}'s ${f.pc}`, f.on ? `${core.gb(f.free)} still free` : "Shut off right now"); }
  if (hot?.type === "give" && hot.id !== "code") { const f = core.friend(hot.id); return showLcd(`${f.name} gets ${core.gb(f.gets)}`, f.leaving ? "Moving out" : f.using ? `Using ${core.gb(f.using)} now` : "Not using any yet"); }
  if (hot?.type === "give") return showLcd(`New code, ${core.gb(codeSize)}`, `${core.gb(core.giving().spare)} left to give`);
  if (hot?.type === "disk") { const d = core.computer().disks[hot.i]; return showLcd(d.name, `${core.gb(d.size - d.left)} of ${core.gb(d.size)}`); }
  if (flash && now < flash.until) return showLcd(flash.big, flash.small);
  if (s) return showLcd(s.name, s.paused ? "Paused" : `Going to ${core.friend(s.to).name}, copy ${s.copy} of 2`);
  const d = core.drive(); showLcd(`${core.gb(d.free)} free`, `with friends, of ${core.gb(d.size)}`);
}
const news = (big, small = "", secs = 3.4) => { flash = { big, small, until: now + secs }; say(`${big}. ${small}`); lcd(); };

function point(what) {
  const same = JSON.stringify(what) === JSON.stringify(hot); if (same) return; const had = hot; hot = what; const ids = what?.type === "file" ? m.carts.get(what.name)?.with ?? [] : what?.type === "friend" ? [what.id] : [];
  for (const [id, c] of m.cables) { const lit = ids.includes(id), on = core.friend(id).on; if (lit && !c.wanted && !calm) c.kick(0.5, 0, on ? 0.075 : 0.03, 0.05, 9); c.wanted = lit; c.fadeTo = ids.length && !lit ? 0.55 : 1; c.glowTo = lit ? (on ? 1 : 0.25) : 0; c.lift.to = lit ? (on ? 1 : 0.35) : 0; }
  for (const [id, mod] of m.mods) { mod.screen.reading = what?.type === "friend" && what.id === id ? 1 : 0; if (what?.type === "file" && ids.includes(id)) mod.hop.v += 0.9; }
  for (const c of m.carts.values()) c.up = what?.type === "file" ? c.name === what.name : what?.type === "friend" ? c.with.includes(what.id) : false;
  if (m.carts.size > 7 && (what?.type === "file" || had?.type === "file")) layCarts(); lcd();
}

/* ---- paper: asking for space, entering a code, handing out codes */
function askPaper(r) {
  const w = 228, h = 140, done = { copied: false }, p = new Paper(w, h, (g) => { write(g, `Ask a friend for ${core.gb(r.size)}`, w / 2, 27, { size: size(16.5), weight: 500, width: w - 20 }); write(g, r.code, w / 2, 63, { size: 25, font: DISPLAY, weight: 700, width: w - 18 }); pill(g, w * 0.29, 108, 92, 34, done.copied ? "Copied" : "Copy", "#0b7670", "#ffffff"); pill(g, w * 0.73, 108, 92, 34, "Cancel"); }, { z: 0.09, over: 0.8, lean: 0.1, eye: EYE, far: D });
  p.mesh.position.copy(at(m.slot.x, m.slot.y + 1)); m.root.add(p.mesh); p.to = 1; p.code = r.code; m.paper = p;
  const spot = (dx, dy) => [m.slot.x + dx, m.slot.y + dy * 0.96]; p.hits = [place(make("#ui-computer", "button", { ariaLabel: `Copy ${r.code}`, async onclick() { try { await navigator.clipboard.writeText(r.code); } catch {} done.copied = true; p.redraw(); p.wave.v += 3; news("Copied", "Send it to a friend"); } }), ...spot(-w * 0.21, 108), 98, 42, 8), place(make("#ui-computer", "button", { ariaLabel: "Cancel request", onclick: () => core.cancelRequest() }), ...spot(w * 0.23, 108), 98, 42, 8)];
}
function pill(g, x, y, w, h, words, fill, ink = INK) { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 9); if (fill) { g.fillStyle = fill; g.fill(); } else { g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); } write(g, words, x, y, { size: size(16.5), color: ink }); }
function dropPaper(how) { const p = m.paper; if (!p) return; m.paper = null; for (const h of p.hits) h.remove(); if (how === "back") { p.to = 0; m.old.push(p); } else { p.stamp = true; const pen = p.pen; p.redraw((g, w, h) => { pen(g, w, h); g.save(); g.translate(w / 2, 74); g.rotate(-0.16); g.strokeStyle = g.fillStyle = "#c22a0c"; g.lineWidth = 5; g.beginPath(); g.roundRect(-74, -32, 148, 64, 10); g.fillStyle = "rgba(255,250,240,.9)"; g.fill(); g.stroke(); write(g, "Yes!", 0, 0, { size: 40, font: DISPLAY, weight: 800, color: "#c22a0c" }); g.restore(); }); p.wave.v += 7; m.old.push(p); later(0.85, () => { m.old = m.old.filter((o) => o !== p); p.mesh.position.z += 0.25; if (calm) m.root.remove(p.mesh); else m.loose.drop(p.mesh, [1.2, 4.6, 3], [2.4, 0.8, -1.3], 11, 9); }); } }
function openEntry() {
  if (m.entry) return shutEntry(); const w = 244, h = 132, e = (m.entry = { text: "", msg: "", bad: 0 }); const n = 8, bw = 25;
  const p = (e.p = new Paper(w, h, (g) => { write(g, e.msg || "Type your friend's code", w / 2, e.msg ? 96 : 25, { size: size(e.msg ? 15 : 16.5), weight: 500, width: w - 22, color: e.msg ? "#b3240a" : INK, most: 2 }); for (let i = 0; i < n; i++) { const x = w / 2 + (i - 3.5) * (bw + 2) + (i > 3 ? 5 : -5), y = e.msg ? 46 : 64; g.fillStyle = "#efe6fb"; g.strokeStyle = i === e.text.length && !e.msg ? TEAL : "#7a62ad"; g.lineWidth = i === e.text.length ? 2.6 : 1.4; g.beginPath(); g.roundRect(x - bw / 2, y - 17, bw, 34, 5); g.fill(); g.stroke(); if (e.text[i]) write(g, e.text[i], x, y + 1, { size: 19, font: DISPLAY, weight: 700 }); } if (!e.msg) write(g, "Press Enter when it's in", w / 2, 102, { size: size(14.2), weight: 500, width: w - 20 }); }, { z: 0.12, over: 0.86, lean: 0.1, seed: 3, eye: EYE, far: D }));
  p.mesh.position.copy(at(m.slot.x, m.slot.y + 1)); p.mesh.position.z += 0.02; m.root.add(p.mesh); p.to = 1; e.input = place(make("#ui-computer", "input", { type: "text", ariaLabel: "Your friend's code", autocomplete: "off", spellcheck: false, maxLength: 12 }), m.slot.x, m.slot.y + 68, w - 4, 116); e.input.focus();
  e.input.oninput = () => { e.text = e.input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); e.input.value = e.text; e.msg = ""; p.wave.v += 0.5; p.redraw(); };
  e.input.onkeydown = (ev) => { if (ev.key === "Escape") { shutEntry(); m.enter.hit.focus(); } if (ev.key === "Enter") { const got = core.redeem(e.text); if (got.no) { e.msg = got.no; p.redraw(); p.wave.v += 9; m.bump.v += 0.5; say(got.no); } else { shutEntry(); m.enter.hit.focus(); if (/^You gave/.test(got.ok)) news(got.ok, "Thanks for sharing"); } } }; e.input.onblur = () => { if (!e.text && document.hasFocus()) later(0.15, () => m.entry === e && document.activeElement !== m.enter.hit && shutEntry()); };
}
function shutEntry() { const e = m.entry; if (!e) return; m.entry = null; e.input.onblur = null; e.input.remove(); e.p.to = 0; m.old.push(e.p); }
function tickets(first) { // newest in front, older ones peek out above it
  const codes = core.codes().reverse(); m.old ??= [];
  for (const [code, t] of m.tickets) if (!codes.some((c) => c.code === code)) { m.tickets.delete(code); t.hit.remove(); t.p.to = 0; m.old.push(t.p); }
  codes.forEach((c, i) => { let t = m.tickets.get(c.code); if (!t) { const w = 146, h = 96 + Math.max(0, codes.length - 1 - i) * 0; t = { p: new Paper(w, 104, (g) => { write(g, c.code, w / 2, 22, { size: size(17.5), weight: 600, width: w - 8 }); write(g, core.gb(c.size), w / 2, 48, { size: size(16.5), weight: 500 }); pill(g, w / 2, 80, 92, 30, "Cancel"); }, { up: true, z: 0.09, lean: 0.1, seed: i * 2 }) }; t.p.mesh.position.copy(at(m.printer.x, m.printer.y)); m.root.add(t.p.mesh); t.hit = make("#ui-give", "button", { ariaLabel: `Cancel code ${c.code}, ${core.gb(c.size)}`, onclick() { if (t.i > 0) { navigator.clipboard?.writeText(c.code).catch(() => {}); return news("Copied", c.code); } core.cancelCode(c.code); news("Code canceled", core.gb(c.size)); } }); m.tickets.set(c.code, t); if (first) { t.p.out = 1; } }
    t.i = i; t.p.to = 1; t.p.shift.to = Math.min(i, 4) * 0.36; if (first) t.p.shift.set(t.p.shift.to); t.p.z = 0.1 - Math.min(i, 4) * 0.015; if (i) place(t.hit, m.printer.x, m.printer.y - 104 - (i - 0.5) * 36 + 2, 146, 34, 4); else place(t.hit, m.printer.x, m.printer.y - 27, 96, 36, 8); });
}

/* ---- little paper note when something can't be done */
let noteOff; function note(text, px, py, act) { const n = $("#note"), b = n.querySelector("button"); n.querySelector("span").textContent = text; b.hidden = !act; if (act) { b.textContent = act.words; b.onclick = () => { n.hidden = true; act.run(); }; } n.hidden = false; const r = n.getBoundingClientRect(), w = n.offsetWidth, h = n.offsetHeight, x = clamp(px * U - w / 2, 12, innerWidth - w - 12), y = Math.max(12, py * U - h); n.style.transform = `translate(${x}px, ${y}px) rotate(-1.2deg)`; clearTimeout(noteOff); noteOff = setTimeout(() => (n.hidden = true), act ? 7000 : 4200); }
function tell(got, near) { if (got?.no) { note(got.no, near.px, (near.py ?? m.deck.top - 190) - 30); m.bump.v += 0.3; } }

/* ---- news from core */
const cable = (id) => m.cables.get(id), mod = (id) => m.mods.get(id);
let beat = 0, moving = -9;
core.on("progress", () => { moving = now; });
core.on("change", () => m && refresh());
core.on("progress", () => m && refresh());
core.on("send", () => { beat = 0.45; flash = null; });
core.on("copied", ({ name, to, copy }) => { const o = mod(to), c = m.carts.get(name); later(0.75, () => { o.screen.happy = 1.7; o.hop.v += 4; o.tilt.v += 2.4; if (!calm) cable(to).kick(0.7, 0, 0.16, 0.05, 7); }); if (copy === 1) { beat = 0.55; if (c) { c.y.v -= 5; m.deck.kick.v -= 2; } } });
core.on("sent", (f) => { const c = m.carts.get(f.name); news(f.name, `Safe with ${who(f.with)}`, 4); if (c && !calm) { c.y.v += 9; c.lean.v += 1.6; m.deck.kick.v -= 1.5; } });
core.on("off", ({ id, name }) => { const o = mod(id), c = cable(id); o.flip.to = -1; o.hop.v -= 2.4; o.screen.powTo = 0; o.on = false; limp(c, false); c.lumps = []; if (!calm) { c.kick(0.85, 0, -0.1, 0, 6); c.kickB.v -= 3; } const stuck = core.files().filter((f) => f.stuck).length; news(`${name}'s PC shut off`, stuck ? `${stuck} ${stuck > 1 ? "files" : "file"} can't open for now` : "Your files are still safe"); });
core.on("on", ({ id, name }) => { const o = mod(id), c = cable(id); o.flip.to = 1; o.hop.v += 2.6; o.on = true; later(0.16, () => { o.screen.powTo = 1; o.boost = 1; limp(c, true); if (!calm) { c.kick(0.5, 0, 0.17, 0.04, 9); c.kickB.v += 4; c.send({ big: 0.9, back: true }); } }); later(1.0, () => (o.screen.happy = 1.4)); news(`${name}'s PC is back on`, "Good to have it back"); });
core.on("request", (r) => { m.ask.push.v += 18; m.ask.push.to = 0; later(0.18, () => { if (core.request()?.code !== r.code) return; if (m.paper) dropPaper("back"); askPaper(r); }); if (m.entry) shutEntry(); news("Got your code", "Send it to a friend"); });
core.on("request-cancel", () => { dropPaper("back"); news("Request canceled"); });
core.on("gift", ({ id, name, size }) => {
  const o = mod(id), c = cable(id), asked = Boolean(m.paper) && !core.request(); o.screen.happy = 3.2; o.hop.v += 5; o.tilt.v += 3; news(asked ? `${name} said yes` : `${name} gave you space`, `${core.gb(size)} more for you`, 5);
  if (calm) return asked && dropPaper("yes"); for (let i = 0; i < 7; i++) later(0.15 + i * 0.13, () => { c.send({ big: 1.15, back: true, done: () => { m.party = 1; m.deck.kick.v -= 0.7; } }); o.hop.v += 1.2; });
  c.glow = 1; later(1.15, () => { m.party = 1; if (asked) dropPaper("yes"); m.ask.push.v += 9; m.loose.burst(at(m.slot.x, m.slot.y + 4, 0.2), ["#fffaf0", YELLOW, "#ff8a2a", TEAL, "#ff7fb0", colorOf(core.friend(id))]); m.meters[0].angle.v -= 26; m.meters[1].angle.v += 5; }); later(1.5, () => { for (const x of m.mods.values()) if (x.on) { x.screen.happy = Math.max(x.screen.happy, 1.8); x.hop.v += 2.5; } });
});
core.on("give", ({ id }) => { const k = m.knobs.get(id); k.jolt.v += (Math.random() - 0.5) * 0.7; mod(id).hop.v += 0.12; });
core.on("takeback", ({ id }) => refresh());
core.on("code", (c) => { m.newCode.jolt.v += 2; news("New code printed", `${core.gb(c.size)} for a friend`); });
core.on("open", (f) => { const c = m.carts.get(f.name); c.y.v += 7; c.lean.v += 1; if (f.from) { if (!calm) for (let i = 0; i < 3; i++) later(i * 0.2, () => cable(f.from).send({ big: 0.85, back: true, done: () => toss(cable(f.from).a, mouthOf(c), () => { c.y.v -= 2.2; m.deck.kick.v -= 0.8; }) })); mod(f.from).screen.happy = 0.9; } news(`Opening ${f.name}`, f.from ? `From ${core.friend(f.from).name}` : "From this computer", 2.6); });
core.on("delete-original", ({ name, size }) => { const c = m.carts.get(name), s = c.spare; if (s) { c.spare = null; m.root.updateMatrixWorld(true); m.root.attach(s); s.position.z = 0.62; if (calm) m.root.remove(s); else m.loose.drop(s, [2.2 + Math.random(), 7.5, 2.5], [1.5, 2.6, -4.2], 27); c.y.v -= 5; m.deck.kick.v -= 2.4; } news("Original deleted", `${core.gb(size)} back on this computer`); });
core.on("recolor", () => { for (const g of core.groups()) { m.tapes.find((t) => t.id === g.id)?.paint(GROUP[g.color]); for (const f of g.friends) { const o = mod(f.id), color = colorOf(f); o.paint(color); o.screen.u.uColor.value.set(color); o.hop.v += 2; cable(f.id).paint(color, accent(f)); if (!calm) cable(f.id).send({ big: 0.8 }); } } });

/* ---- the first two seconds */
function intro() {
  m.waking = true; m.old ??= []; for (const o of m.mods.values()) { o.screen.pow = 0; o.screen.powTo = 0; o.flip.set(-1); o.screen.level.set(0); } for (const k of m.knobs.values()) { k.angle.set(k.at(0)); k.fill.set(0); }
  for (const o of m.meters) { o.angle.set(-0.92); } later(0.15, () => { for (const o of m.meters) { o.live = true; o.angle.to = 0.9; } }); later(0.75, () => { m.waking = false; refresh(); });
  let i = 0; for (const f of core.friends()) { const c = cable(f.id), o = mod(f.id), k = i++; c.free = true; const long = c.rest() * 0.97; c.b.set(c.a.x + long * 0.3, c.a.y - long * 0.954, 0.7); for (let n = 1; n < c.p.length / 3; n++) { const s = n / (c.p.length / 3 - 1); c.put(n, mix(c.a.x, c.b.x, s), mix(c.a.y, c.b.y, s), 0.72); } later(0.22 + k * 0.17, () => { c.free = false; const e = c.p.length - 3; c.fly = { t: 0, from: new THREE.Vector3(c.p[e], c.p[e + 1], c.p[e + 2]), done() { o.hop.v += 3.4; o.tilt.v += k % 2 ? 2 : -2; c.kickB.v += 5; if (o.on) { o.flip.to = 1; o.screen.powTo = 1; if (!calm) c.send({ big: 0.7 }); } } }; }); }
  for (const o of m.knobs.values()) later(0.3 + o.px / 4200, () => { o.angle.to = o.at(1); o.fill.to = 200; });
  later(1.15, () => { m.ask.push.v += 8; });
}
function finish() { m.waking = false; m.power = 1; m.old ??= []; for (const o of m.meters) o.live = true; for (const f of core.friends()) { const o = mod(f.id); o.screen.pow = o.screen.powTo = f.on ? 1 : 0; o.screen.boot = 1; } if (core.request()) { askPaper(core.request()); m.paper.out = 1; } refresh(true); for (const o of m.mods.values()) o.screen.level.set(o.screen.level.to); for (const k of m.knobs.values()) { k.angle.set(k.angle.to); k.fill.set(k.fill.to); k.count.shown = k.count.to; k.count.draw(); } for (const o of m.meters) o.angle.set(o.angle.to); m.ask.glow = m.ask.lit; }

// A glowing block of file jumps from a cartridge into a plug, or back out again
let blockGeo, blockMat; function toss(from, to, done) { blockGeo ??= slab(0.26, 0.26, 0.26, 0.06, 0.04).translate(0, 0, -0.13); blockMat ??= new THREE.MeshStandardMaterial({ color: YELLOW, emissive: "#ff9d1c", emissiveIntensity: 0.55, roughness: 0.35 }); const mesh = new THREE.Mesh(blockGeo, blockMat); mesh.castShadow = true; mesh.scale.setScalar(0.001); m.root.add(mesh); m.tossed.push({ mesh, t: 0, from: from.clone(), to: to.clone().setZ(0.5), done }); }
const mouthOf = (c) => new THREE.Vector3(c.x.x, c.base + c.y.x - 0.12, c.z.x + 0.3);

/* ---- every frame */
const look = new THREE.Vector2(), v3 = new THREE.Vector3();
function tick(dt) {
  now += dt; const t = now; for (const x of m.todo.filter((x) => x.at <= t)) { m.todo.splice(m.todo.indexOf(x), 1); x.fn(); }
  m.power += ((t > m.born + 0.12 ? 1 : 0.0) - m.power) * Math.min(1, dt * 4); gl.toneMappingExposure = mix(0.55, 1.0, m.power);
  if (flash && t > flash.until) { flash = null; lcd(); }
  // sending: a lump of file leaves the cartridge every so often, and the friend swallows it at the other end
  const s = core.sending(), flowing = s && !s.paused && t - moving < 0.3; for (const [id, c] of m.cables) { const busy = flowing && s.to === id; c.dashTo = busy && !calm ? 1 : 0; if (calm) c.glowTo = busy || c.wanted ? 1 : 0; }
  if (flowing) { beat += dt; if (beat > 0.46 && s.part < 0.93 && m.carts.get(s.name)?.falling === undefined) { beat = 0; const c = cable(s.to), o = mod(s.to), cart = m.carts.get(s.name); const swallow = () => { c.send({ big: 1, done() { if (!o.on) return; o.screen.eat(); o.hop.v += 1.7; o.tilt.v += (Math.random() - 0.5) * 1.8; } }); if (!calm) { c.kickA.v += 4; c.kick(0.1, 0, 0.06, 0.03, 4); } };
    if (cart && !calm) { cart.y.v -= 3.6; cart.lean.v += (Math.random() - 0.5) * 1.2; m.deck.kick.v -= 1.1; toss(mouthOf(cart), c.a, swallow); } else swallow(); } }
  for (const b of m.tossed) { b.t += dt / 0.4; const k = Math.min(1, b.t); b.mesh.position.lerpVectors(b.from, b.to, k); b.mesh.position.y += Math.sin(k * Math.PI) * 0.85; b.mesh.position.z += Math.sin(k * Math.PI) * 0.7; b.mesh.rotation.set(k * 5, k * 3.4, k * 2); b.mesh.scale.setScalar(smooth(0, 0.12, k) * (1 - 0.55 * smooth(0.8, 1, k))); if (k >= 1) { m.root.remove(b.mesh); b.done(); } } m.tossed = m.tossed.filter((b) => b.t < 1);
  m.bump.tick(dt); m.root.position.y = calm ? 0 : m.bump.x * 0.04;
  for (const o of m.meters) o.tick(dt, t, calm); m.ask.tick(dt, t, calm); for (const k of m.keys) k.tick(dt); m.deck.kick.tick(dt); m.deck.bar.position.y = m.deck.home.y + (calm ? 0 : m.deck.kick.x * 0.03);
  m.party = Math.max(0, (m.party ?? 0) - dt * 0.55);
  for (const [id, o] of m.mods) {
    const c = cable(id), h = o.hop.tick(dt), lx = calm ? 0 : (mouse.wx - o.home.x) * 0.9, ly = calm ? 0 : (mouse.wy - o.home.y) * 0.9; look.set(clamp(lx, -3, 3), clamp(ly, -3, 2)); if (!mouse.seen) look.set(Math.sin(t * 0.7 + o.i) * 2, -1); if (o.screen.food[0] || o.screen.food[1]) look.set(-2, -1);
    o.screen.tick(dt, t, look); o.group.position.set(o.home.x, o.home.y + (calm ? 0 : h * 0.03), o.home.z + (calm ? 0 : Math.abs(h) * 0.05)); o.group.rotation.z = calm ? 0 : o.tilt.tick(dt) * 0.02; o.group.rotation.x = calm ? 0 : h * 0.02;
    o.bat.rotation.x = -o.flip.tick(dt) * 0.62; o.boost = Math.max(0, (o.boost ?? 0) - dt * 1.4); const lit = o.on && o.screen.powTo ? (o.screen.boot < 0.6 ? (Math.sin(t * 60) > 0 ? 1 : 0.2) : 1) : 0; m.lights.set(o.lamp, lit * (1 + 0.6 * (m.party || 0) * (Math.sin(t * 22 + o.i) > 0 ? 1 : 0)));
    o.group.updateMatrix(); v3.copy(o.sock).applyMatrix4(o.group.matrix); if (c.fly) { c.fly.t += dt / 0.42; const k = clamp(c.fly.t), e = 1 - (1 - k) ** 3; c.b.lerpVectors(c.fly.from, v3, e); c.b.z += Math.sin(k * Math.PI) * 1.1; if (k >= 1) { c.fly.done(); c.fly = null; } } else if (!c.free) c.b.copy(v3);
  }
  for (const k of m.knobs.values()) { k.tick(dt, m.power); k.count.tick(dt, calm); }
  if (m.party) for (const k of m.knobs.values()) k.leds.forEach((l, i) => { if (Math.sin(t * 16 - i * 0.7 + k.px) > 0.3) m.lights.set(l, Math.max(m.lights.glow.array[l], m.party * 1.2)); });
  for (const c of m.carts.values()) {
    c.y.to = (c.up ? 0.2 : 0) + (c.sending ? -0.1 : 0); if (c.falling !== undefined) { c.falling += dt; c.y.v = Math.min(c.y.v, 0) - 62 * dt; c.y.x += c.y.v * dt; if (c.y.x <= c.y.to - 0.05) { c.y.x = c.y.to - 0.05; const hit = Math.min(1, -c.y.v / 16); c.falling = undefined; c.y.v = 3.4 * hit; m.deck.kick.v -= 4 * hit; c.lean.v += (Math.random() - 0.5) * 2.4; if (!m.waking && !calm) { m.bump.v -= 1.6; for (const o of m.carts.values()) if (o !== c && o.falling === undefined) { o.y.v += 1.6 / (1 + Math.abs(o.i - c.i)); } } } } else c.y.tick(dt);
    if (calm) { c.y.set(c.y.to); c.lean.set(0); } c.x.tick(dt); c.z.tick(dt); c.lean.tick(dt); c.yaw.tick(dt); const buzz = c.sending && flowing && !calm ? Math.sin(t * 66) * 0.005 : 0, lean = c.up && !calm ? clamp((mouse.wx - c.x.x) * -0.05, -0.03, 0.03) : 0; c.lean.to = lean;
    c.group.position.set(c.x.x + buzz, c.base + c.y.x - 1.28 + (calm ? 0 : m.deck.kick.x * 0.03), c.z.x); c.shell.scale.setScalar(c.big.tick(dt)); c.shell.rotation.z = c.lean.x; c.shell.rotation.y = c.yaw.x;
    if (c.lamps) c.lamps.forEach((l, i) => { const f = c.with?.[i] && m.pals.get(c.with[i]); if (!f) return; const tint = colorOf(f); if (m.lampTint[l] !== tint) m.lights.paint(l, (m.lampTint[l] = tint)); const doing = c.sending && c.copy === i + 1, done = !c.sending || c.copy > i + 1; m.lights.set(l, m.power * (doing ? (c.paused ? 0.3 : 0.5 + 0.6 * (Math.sin(t * 13) > 0 ? 1 : 0)) : done ? (f.on ? 0.95 : 0.06) : 0.04) + (c.up && f.on ? 0.5 : 0)); });
  }
  for (let i = m.carts.size * 2; i < m.lampFor.length; i++) m.lights.set(m.lampFor[i], 0);
  if (m.paper) m.paper.tick(dt, t, calm); m.entry?.p.tick(dt, t, calm); for (const x of m.tickets.values()) x.p.tick(dt, t, calm); for (const p of m.old) p.tick(dt, t, calm); m.old = m.old.filter((p) => { if (p.out <= 0) m.root.remove(p.mesh); return p.out > 0; });
  if (!calm || !m.still || t - m.still < 1.5) { m.tangle.tick(dt, t); m.still ??= t; } else m.tangle.tick(dt, t);
  m.loose.tick(dt, t); m.lcd.pulse = Math.max(0, (m.lcd.pulse ?? 0) - dt * 3); m.lcd.mat.emissiveIntensity = m.power * (0.16 + 0.35 * m.lcd.pulse);
  slide.draw(gl, calm ? 2 : t); view.lerp(wantView, Math.min(1, dt * 5)); stand(calm ? 0 : view.x * 0.85, EYE + (calm ? 0 : view.y * 0.7)); gl.render(scene, cam);
}
function stand(x, y) { // lean your head: the panel stays put, and everything that sticks out shifts
  const n = 4, f = 40, k = n / D, a = W / 200, b = H / 200; cam.position.set(x, y, D); cam.rotation.set(0, 0, 0); cam.near = n; cam.far = f; cam.projectionMatrix.makePerspective((-a - x) * k, (a - x) * k, (b - y) * k, (-b - y) * k, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
}

/* ---- the mouse: look, brush past, grab */
addEventListener("pointermove", (e) => { const x = (e.clientX / U - W / 2) / 100, y = (H / 2 - e.clientY / U) / 100, dt = Math.max(0.008, (e.timeStamp - (mouse.t ?? 0)) / 1000); mouse.vx = (x - mouse.wx) / dt; mouse.vy = (y - mouse.wy) / dt; mouse.wx = x; mouse.wy = y; mouse.t = e.timeStamp; if (e.pointerType === "mouse") { mouse.seen = true; wantView.set((x / W) * 200, (y / H) * 200); }
  if (!m) return; const near = (z) => [x * (D - z) / D, EYE + (y - EYE) * (D - z) / D]; if (m.held) { [m.held.held.x, m.held.held.y] = near(0.95); return; } const [bx, by] = near(0.35); if (e.target === gl.domElement) { document.body.classList.toggle("over-cable", Boolean(m.tangle.pick(bx, by))); if (!calm && mouse.t) m.tangle.brush(bx, by, mouse.vx, mouse.vy); } else document.body.classList.remove("over-cable"); });
gl.domElement.addEventListener("pointerdown", (e) => { const x = (e.clientX / U - W / 2) / 100, y = (H / 2 - e.clientY / U) / 100, k = (D - 0.35) / D, got = m.tangle.pick(x * k, EYE + (y - EYE) * k, 0.26); if (!got) return; gl.domElement.setPointerCapture(e.pointerId); m.held = got.cable; got.cable.held = { i: got.i, x: x * k, y: EYE + (y - EYE) * k }; document.body.classList.add("holding"); });
const letGo = () => { if (m?.held) m.held.held = null; if (m) m.held = null; document.body.classList.remove("holding"); }; gl.domElement.addEventListener("pointerup", letGo); gl.domElement.addEventListener("pointercancel", letGo);
document.documentElement.addEventListener("pointerleave", () => { mouse.seen = false; wantView.set(0, 0); });
addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) tell(core.send(f.name.replace(/\.[^.]+$/, ""), Math.max(1, Math.round(f.size / 1e9))), m.add); });
let resized; addEventListener("resize", () => { clearTimeout(resized); resized = setTimeout(build, 140); });

await Promise.all([`600 20px Unbounded`, `700 20px Unbounded`, `800 20px Unbounded`, `500 20px Outfit`, `600 20px Outfit`].map((f) => document.fonts.load(f)));
m = null; build(); m.askHit.onclick = null;
$("#ui").addEventListener("click", (e) => { if (e.target !== m.askHit) return; if (core.request()) { m.ask.push.v += 12; if (m.paper) m.paper.wave.v += 5; return; } core.ask(100); });
$("#ui").addEventListener("pointerdown", (e) => { if (e.target === m.askHit) m.ask.push.to = 1; }); addEventListener("pointerup", () => { if (m) m.ask.push.to = 0; });
window.patch = Object.assign(() => m, { gl, scene, tick, speed: 1, replay() { const old = m; scene.remove(old.root); m = null; build(); } }); // for poking at it from the console
let last = 0, slow = 0; tick(0.001);
requestAnimationFrame(function frame(t) {
  requestAnimationFrame(frame); if (document.hidden) { last = 0; return; } const dt = last ? (t - last) / 1000 : 1 / 60; last = t; if (!patch.speed) return;
  slow = slow * 0.97 + dt * 0.03; if (now > 5 && slow > 0.0195 && quality > 0.62 && !document.hidden) { quality *= 0.82; slow = 0.016; gl.setPixelRatio(Math.max(Math.min(1.25, devicePixelRatio), gl.getPixelRatio() * 0.82)); }
  tick(Math.min(dt, 0.04) * patch.speed);
});
