import { THREE, U, calm, clamp, mix, step, Spring, tint } from "./kit.js";
import { Lens } from "./post.js";
import { Lamps, SnowMap } from "./lamps.js";
import { Land, SPOT, track, height, pop } from "./land.js";
import { House, Home, Barn } from "./homes.js";
import { Puffs, Flakes, Sparks, Strings, Lantern } from "./fx.js";
import { Words, RISE } from "./words.js";
import { Train } from "./train.js";
import { Station, Parcel } from "./station.js";
import { Field } from "./give.js";
import { Street, Mailbox } from "./streets.js";
import { Skaters, Rabbit } from "./life.js";

const core = window.core, $ = (id) => document.getElementById(id), canvas = $("view"), hear = $("say"), vec = (x, y, z) => new THREE.Vector3(x, y, z);
const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1.6, 8, 150), lens = new Lens(r), lamps = new Lamps();
const moon = new THREE.DirectionalLight(0xc4e4ff, 2.15); moon.position.set(-20, 27, 4); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 4, far: 70 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.05; moon.shadow.radius = 3; scene.add(moon, moon.target);
scene.add(new THREE.HemisphereLight(0x358fe6, 0x3b3aa8, 1.0));

/* ---- build the village */
const ctx = { core, scene, lamps, camera, risers: [], snowmap: new SnowMap(r) };
ctx.land = new Land(scene, lamps); ctx.puffs = new Puffs(scene); ctx.sparks = new Sparks(scene); ctx.strings = new Strings(scene); ctx.words = new Words(ctx); ctx.lantern = new Lantern(ctx);
const { words, puffs, sparks, land } = ctx, flakes = new Flakes(scene);
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9), eye = vec(0, 0, 30), push = vec(0, 0, 0);
ctx.ground = (e, y = 0.6) => { ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera); const { origin: o, direction: d } = ray.ray, t = (y - o.y) / d.y; return vec(o.x + d.x * t, y, o.z + d.z * t); };

const info = words.sign({ at: vec(0, 5, 0), kind: "wood", posts: false, on: false, above: true, cls: "info" }); let infoOff = 0;
ctx.info = { show(at, text, sub = "") { clearTimeout(infoOff); info.at.copy(at); info.say(text, sub); info.size(); info.wanted = true; info.px = null; info.frame(0, camera); words.hush(); }, hide() { clearTimeout(infoOff); infoOff = setTimeout(() => { info.wanted = false; words.hush(); }, 60); } };
const note = words.sign({ at: vec(-0.7, 4.9, 0.6), kind: "paper", posts: false, rope: true, above: true, on: false, cls: "note" }), noteDo = words.sign({ at: vec(-0.7, 3.0, 1.2), kind: "amber", posts: false, above: true, on: false, click: () => { act?.(); hush(); } }); let act = null, noteOff = 0;
const hush = () => { clearTimeout(noteOff); note.wanted = noteDo.wanted = false; act = null; words.hush(); };
ctx.tell = (text, action = null) => { clearTimeout(noteOff); note.say(text, ""); note.wanted = true; act = action?.go ?? null; noteDo.wanted = Boolean(action); if (action) noteDo.say(action.text, ""); hear.textContent = text; noteOff = setTimeout(hush, action ? 7000 : 4200); };
ctx.copy = async (code, sign) => { try { await navigator.clipboard.writeText(code); sign.say("Copied", ""); } catch { sign.say(code, ""); } setTimeout(() => sign.say(sign === codeSign ? "Copy code" : code, ""), 1500); };
ctx.openFile = (name) => { const got = core.open(name); if (got.no) ctx.tell(got.no); };

const home = new Home(ctx), barns = core.computer().disks.slice(0, 2).map((_, i) => new Barn(ctx, i, SPOT.barns[i])), houses = new Map(), streets = new Map();
core.friends().slice(0, 4).forEach((f, i) => houses.set(f.id, new House(ctx, f, SPOT.houses[i], i))); ctx.house = (id) => houses.get(id);
const ROW = [[[2.7, -1.75], [9.0, -1.8], [14.7, -1.8], [20.6, -2.4]], [[13.6, -11.9], [16.2, -11.8], [20.6, -11.9], [23.6, -12.2]]];
core.groups().slice(0, 2).forEach((g, i) => streets.set(g.id, new Street(ctx, g, ROW[i])));
const train = (ctx.train = new Train(ctx)), station = new Station(ctx), field = new Field(ctx), mailbox = new Mailbox(ctx, 0.1, 7.9), skaters = new Skaters(ctx), rabbit = new Rabbit(ctx);

/* ---- names and buttons */
const up = (x, z, lift = 0.62) => vec(x, height(x, z) + lift, z);
words.sign({ at: up(-13.5, -5.4, 0.8), text: core.computer().name });
const drives = core.computer().disks.slice(0, 2).map((d, i) => { const s = SPOT.barns[i], at = up(s.x + (i ? 0.2 : 0.5), s.z + 3.7, 0.55); const sign = words.sign({ at, text: d.name }); words.hit({ at: vec(s.x, s.y + 2.5, s.z + 1), w: 5, h: 4.6, label: d.name, enter: () => { barns[i].shake(0.7); const one = core.computer().disks[i]; ctx.info.show(vec(s.x + (i ? 0 : 1.2), s.y + 6.1, s.z + 1), `${core.gb(one.size - one.left)} of ${core.gb(one.size)}`, one.sharing ? `${core.gb(one.friends + one.codes)} of it is for friends` : one.full ? "Almost full" : ""); }, leave: ctx.info.hide }); return sign; });
const askSign = words.sign({ at: up(-12.2, -0.4, 0.8), text: "Request storage", kind: "amber", click: () => core.ask(100) });
const codeSign = words.sign({ at: up(-12.8, -0.4, 0.8), text: "Copy code", kind: "amber", on: false, click: () => ctx.copy(core.request()?.code ?? "", codeSign) });
const stopSign = words.sign({ at: up(-9.1, -0.4, 0.8), text: "Cancel", kind: "wood", on: false, click: () => core.cancelRequest() });
const gate = (d, lift) => { const a = track.at(d), b = track.at(d + 0.2), l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; return { at: vec(a.x, a.y + lift, a.z), gate: [[a.x + nx * 1.15, a.z + nz * 1.15], [a.x - nx * 1.15, a.z - nz * 1.15]] }; };
const names = (ctx.names = new Map()); for (const f of core.friends().slice(0, 4)) { const h = houses.get(f.id), s = h.spot, back = s.z < -8, at = back ? up(s.x + 3.5, -11.6, 0.7) : up(s.x, 1.1, 0.6); names.set(f.id, words.sign({ at, text: f.name }));
  words.hit({ at: vec(s.x, s.y + 2.7, s.z + 1), w: 4.4, h: 5.2, label: `${f.name}'s ${f.pc}`, enter: () => { h.wave(); const one = core.friend(f.id); ctx.info.show(vec(s.x - (s.x > 14 ? 1.6 : 0), back ? s.y + 0.4 : Math.min(h.roofTop().y + 1.6, 7.6), s.z + 1.6), `${core.gb(one.used)} of ${core.gb(one.gives)}`, one.on ? one.pc : `${one.pc} is off`); }, leave: ctx.info.hide }); }
const groupSigns = new Map(); core.groups().slice(0, 2).forEach((g, i) => groupSigns.set(g.id, words.sign({ ...(i ? gate(track.near(15.0, -10.2).d, 3.5) : gate(track.near(2.9, 1.6).d, 3.3)), posts: false, text: g.name, color: tint(g.color), kind: "group", click: () => { const all = core.COLORS, now = core.groups().find((o) => o.id === g.id).color; core.recolor(g.id, all[(all.indexOf(now) + 1) % all.length]); }, label: `${g.name}, change color` })));
words.sign({ at: up(-11.9, 4.5, 0.75), text: "Send a file", kind: "amber", click: () => { const got = core.send(); if (got.no) ctx.tell(got.no); } });
words.sign({ at: up(0.1, 9.6, 0.34), text: "Enter a code", kind: "amber", posts: false, click: () => card(true) });
const going = words.sign({ at: vec(0, 0, 0), kind: "paper", posts: false, snow: false, on: false, click: () => core.pause(), cls: "tag" });

/* ---- the postcard you type a friend's code on */
function card(open) { $("card").hidden = !open; $("reply").textContent = ""; if (open) { $("typed").value = ""; $("typed").focus(); } else [...document.querySelectorAll(".sign.push")].find((b) => b.textContent === "Enter a code")?.focus({ preventScroll: true }); }
$("close").onclick = () => card(false); $("card").addEventListener("keydown", (e) => { if (e.key === "Escape") card(false); }); $("card").addEventListener("pointerdown", (e) => { if (e.target === $("card")) card(false); });
$("card").querySelector("form").onsubmit = (e) => { e.preventDefault(); const got = core.redeem($("typed").value); if (got.no) { $("reply").textContent = got.no; const f = e.target; f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); return; } mailbox.post(); card(false); ctx.tell(got.ok); };

/* ---- what happens when core says so */
let copies = [], old = null; const wagon = (n) => () => train.spotOnDeck(n);
const loadUp = (s, from) => { copies = [0, 1].map((n) => { const p = new Parcel(ctx, s.name, s.size); p.group.scale.setScalar(Math.min(1, 1.12 / Math.max(p.w, p.d))); p.group.rotation.y = Math.PI / 2; if (!from) return p; p.group.visible = calm; station.hop(p, from, wagon(n), { wait: calm ? 0 : 0.42 + n * 0.13, time: 0.5, high: 2.6, done: () => { p.riding = true; p.squash.kick(-5); train.bump.kick(-2.5); } }); return p; }); if (!from) copies.forEach((p) => { p.riding = true; }); };
core.on("send", (s) => { station.sync(); const at = station.items.get(s.name).at; loadUp(s, at.clone().add(vec(0, 0.4, 0))); const start = train.d; train.go(houses.get(s.both[0]), 0.31); if (Math.abs(((start - train.home) % track.length)) > 0.05) { const via = train.fetch(); train.go(houses.get(s.both[0]), 0.31, via); Object.assign(train.leg, { start, via }); } setTimeout(() => train.steam(), 820); });
core.on("progress", (s) => train.progress(s.part));
const brags = new Map(), brag = (id, text) => { brags.set(id, text); names.get(id).say(core.friend(id).name, text); names.get(id).lift.kick(6); setTimeout(() => { if (brags.get(id) !== text) return; brags.delete(id); names.get(id).say(core.friend(id).name, core.friend(id).on ? "" : "PC is off"); }, 2600); };
function deliver(n, house, gb, after) { const p = copies[n]; if (!p) return; p.riding = false; station.hop(p, p.group.position.clone(), house.door, { time: 0.62, high: 2.3, shrink: 0.45, spin: 1.2, done: () => { p.gone(); copies[n] = null; after?.(); house.gulp(gb); brag(house.id, `+${core.gb(gb)}`); } }); }
core.on("copied", ({ to, copy }) => { const s = core.sending(), h = houses.get(to); if (copy === 1) { deliver(0, h, s.size); old = h; const next = houses.get(s.both[1]); train.progress(1); train.go(next, 0.24); } else { const f = core.files().at(-1); if (old) old.extra = 0; h.extra = -f.size; deliver(1, h, f.size); old = null; } });
core.on("sent", () => { setTimeout(() => { if (!core.sending()) { train.steam(10); train.goHome(); } }, calm ? 0 : 950); });
core.on("off", ({ id }) => houses.get(id).shutOff()); core.on("on", ({ id }) => houses.get(id).comeOn());
const SKY = vec(2.4, 8.7, -14), flare = { on: false, t: 0 };
core.on("request", (q) => { home.squash.kick(-5); const from = home.roofTop; puffs.burst(from.x, from.y, from.z, 14, { speed: 2, size: 0.18 }); Object.assign(flare, { on: true, t: 0, from, code: q.code }); if (calm) { flare.on = false; sparks.write(q.code, SKY, 18.5, SKY, EMBER); } hear.textContent = `Your code is ${q.code}`; });
core.on("request-cancel", () => { flare.on = false; sparks.erase(); });
core.on("gift", ({ id, size }) => { setTimeout(() => brag(id, `Gave you ${core.gb(size)}`), 50); const h = houses.get(id), c = tint(core.friend(id).color); h.wave(); h.squash.kick(4); const from = h.roofTop(); sparks.pop(from.x, from.y, from.z, 60, c, 5); ctx.lantern.send(from, home.roofTop, c, () => { const p = home.roofTop; sparks.pop(p.x, p.y, p.z, 260, c, 8); sparks.pop(p.x, p.y, p.z, 120, EMBER, 6); flash.copy(c).multiplyScalar(0.9); home.squash.kick(6); }); setTimeout(() => sparks.erase(true, home.roofTop), calm ? 0 : 900); });
core.on("open", (f) => { const one = station.items.get(f.name); if (!one) return; one.parcel.hop.kick(6); one.parcel.tilt.kick(-4); const from = f.from && core.friend(f.from); ctx.tell(from ? `Opening ${f.name} from ${from.name}` : `Opening ${f.name}`); });
core.on("recolor", ({ id, color }) => { streets.get(id)?.color(color); groupSigns.get(id)?.paint(tint(color)); field.lanes.forEach((l) => l.update()); });
core.on("takeback", ({ id, leaving }) => ctx.tell(leaving ? `${core.friend(id).name}'s files are moving out` : `${core.friend(id).name} has no space here now`));
const EMBER = new THREE.Color(1.75, 0.82, 0.2), flash = new THREE.Color(0, 0, 0);
function refresh(now) {
  houses.forEach((h) => { if (h.isOn !== undefined && !(h.offIn > 0)) h.update(now === true); }); barns.forEach((b) => b.update(now === true)); if (now !== true) { station.sync(); field.update(); }
  core.friends().slice(0, 4).forEach((f) => names.get(f.id).say(f.name, brags.get(f.id) ?? (f.on ? "" : "PC is off"))); core.computer().disks.slice(0, 2).forEach((d, i) => drives[i].say(d.name, d.full ? "Almost full" : ""));
  const q = core.request(); askSign.wanted = !q; codeSign.wanted = stopSign.wanted = Boolean(q);
}
core.on("change", ({ what }) => { if (what === "give") { barns.forEach((b) => b.update()); field.lanes.forEach((l) => l.update()); field.fresh.update(); } else refresh(); });
station.sync(true); const first = core.sending(); if (first) { loadUp(first); train.go(houses.get(first.both[first.copy - 1]), 0.33); train.progress(first.part); }
refresh(true); land.plan.done();

/* ---- files dropped on the window */
addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return; const got = core.send(f.name.replace(/\.[^.]+$/, ""), Math.max(1, Math.round(f.size / 1e9))); if (got.no) ctx.tell(got.no); });

/* ---- the mouse */
let mx = 0, my = 0, seen = 0; const lean = [new Spring(0, 26, 10), new Spring(0, 26, 10)];
addEventListener("pointermove", (e) => {
  const x = (e.clientX / W) * 2 - 1, y = 1 - (e.clientY / H) * 2, now = performance.now(), dt = Math.max(8, now - seen) / 1000; if (ndc.x < 5 && seen) { push.x += clamp(((x - ndc.x) * 21) / dt, -26, 26) * 0.35; push.y += clamp(((y - ndc.y) * 11) / dt, -20, 20) * 0.35; push.clampLength(0, 26); } ndc.set(x, y); seen = now; mx = x; my = y; eye.copy(ctx.ground(e));
  for (const t of land.spots) { if (!t.px) { const p = V.set(t.x, t.y + t.s, t.z).project(camera); t.px = [p.x, p.y]; } const a = (t.px[0] - x) * camera.aspect, b = t.px[1] - y; if (a * a + b * b < 0.0035 * t.s) { if (!t.touched && !calm) { t.lean.kick(clamp(push.x * 0.35, -3.2, 3.2) || 1.5); if (Math.random() < 0.8) for (let n = 0; n < 5; n++) puffs.puff(t.x + (Math.random() - 0.5) * t.s, t.y + t.s * (0.8 + Math.random() * 1.2), t.z + 0.3, { v: [Math.random() - 0.5, 0.4, 0.5], size: 0.07 + Math.random() * 0.1, life: 1, grav: 7, floor: t.y }); } t.touched = true; } else t.touched = false; }
}, { passive: true });
addEventListener("pointerleave", () => ndc.set(9, 9));

/* ---- size, camera, loop */
let W = 0, H = 0, ratio = Math.min(devicePixelRatio, 1.5); // the words are HTML, so they stay sharp
function size() {
  W = innerWidth; H = innerHeight; const w = Math.round(W * ratio), h = Math.round(H * ratio); r.setPixelRatio(1); r.setSize(w, h, false); lens.size(w, h, ratio > 1.3 ? 2 : 4); camera.aspect = W / H; camera.fov = 2 * Math.atan(Math.tan((13 * Math.PI) / 180) * Math.max(1, 1.6 / camera.aspect)) * 180 / Math.PI; camera.updateProjectionMatrix();
  land.night.material.uniforms.uView.value.x = camera.aspect; land.ice.material.uniforms.uRes.value.set(w, h); const px = h / (2 * Math.tan((camera.fov * Math.PI) / 360)); flakes.mesh.material.uniforms.uPx.value = sparks.mesh.material.uniforms.uPx.value = px; for (const t of land.spots) t.px = null;
}
const fit = () => { size(); aim(1); camera.updateMatrixWorld(); words.resize(W, H, camera); };
const target = vec(0, RISE, 0), V = vec(0, 0, 0);
function aim(wake) { // drops in from low over the station, then settles into the wide shot
  const k = calm ? 1 : 1 - (1 - clamp(wake)) ** 3, D = mix(40, 58, k), pitch = mix(0.36, Math.PI / 6, k), yaw = mix(-0.34, 0, k); target.set(mix(-5, 0, k), RISE, mix(3, 0, k));
  camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * D + lean[0].at, target.y + Math.sin(pitch) * D + lean[1].at, target.z + Math.cos(yaw) * Math.cos(pitch) * D); camera.lookAt(target);
}
let beat = false, last = 0, time = 0, born = -1, slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const gap = now - last; const dt = Math.min(0.05, Math.max(0.001, gap / 1000)); last = now; time += dt; U.uTime.value = time + 40; if (born < 0) born = time;
  if (gap > 19 && gap < 200) slow++; else slow = Math.max(0, slow - 0.35); if (slow > 45 && ratio > 1) { slow = 0; ratio = Math.max(1, ratio - 0.25); fit(); } // too much for this computer? draw a little less
  const t = calm ? 9 : time - born, wake = clamp(t / 2.2), light = clamp((t - 0.75) / 1.1);
  lean[0].to = calm ? 0 : mx * 0.75; lean[1].to = calm ? 0 : my * 0.35; lean.forEach((l) => l.tick(dt)); aim(wake); camera.updateMatrixWorld(); U.uWake.value = mix(0.45, 1, step(0, 0.7, wake));
  if (t < 3.2 || !ctx.risen) for (const q of ctx.risers) q.set(pop(clamp((t - 0.1 - (Math.hypot(q.x + 4, q.z) / 26) * 0.75) / 0.62)));
  ctx.risen = t > 3.2; words.out = t > 1.75; land.frame(dt, t); ray.setFromCamera(ndc, camera);
  push.multiplyScalar(Math.exp(-dt * 7)); flakes.frame(dt, time, ray.ray, push); home.frame(dt, time, light); barns.forEach((b) => b.frame(dt, time, light)); streets.forEach((s) => s.frame(dt, light)); mailbox.frame(dt);
  houses.forEach((h) => { h.frame(dt, time, clamp(light * 1.6 - (h.spot.x / 20) * 0.6)); if (h.offIn > 0) h.offIn -= dt; }); const s = core.sending(); train.frame(dt, time, s?.paused, light); station.frame(dt, time, light); field.frame(dt, time, wake, eye); skaters.frame(dt, time, wake, eye); rabbit.frame(dt, time, wake, eye, field.things());
  copies.forEach((p, n) => { if (!p) return; p.frame(dt); if (p.riding) { const q = train.spotOnDeck(n); p.group.position.copy(q); p.group.quaternion.copy(train.deck.quaternion); p.group.visible = train.deck.visible; } });
  if (s && copies.some((p) => p?.riding) && (s.paused || (Math.abs(train.d - train.home) > 3.4 && train.leg?.seen > train.leg?.hold))) { going.wanted = true; const text = s.paused ? "Paused" : `To ${core.friend(s.to).name}`; if (going.t.textContent !== text) going.say(text, ""); going.at.set(train.middle.x, train.middle.y + 2.35, train.middle.z); going.el.setAttribute("aria-label", `${s.name}, ${text}. ${s.paused ? "Keep sending" : "Pause"}`); } else going.wanted = false;
  if (flare.on) { flare.t += dt / 0.85; const e = 1 - (1 - clamp(flare.t)) ** 2, a = flare.from, x = mix(a.x, SKY.x, e), y = mix(a.y, SKY.y + 0.6, e) + Math.sin(e * Math.PI) * 1.6, z = mix(a.z, SKY.z, e); for (let n = 0; n < 5; n++) sparks.fly(x + (Math.random() - 0.5) * 0.2, y, z, [(Math.random() - 0.5) * 1.4, -1 - Math.random() * 2, Math.random() - 0.5], EMBER, { size: 0.34, life: 0.7 }); sparks.fly(x, y, z, [0, 0, 0], EMBER, { size: 1.7, life: 0.1, grav: 0 }); if (flare.t >= 1) { flare.on = false; flash.set(0.8, 0.42, 0.2); sparks.pop(SKY.x, SKY.y + 0.6, SKY.z, 220, EMBER, 9, { size: 0.3 }); sparks.pop(SKY.x, SKY.y + 0.6, SKY.z, 90, ROSE, 12, { size: 0.3 }); sparks.write(flare.code, SKY, 18.5, vec(SKY.x, SKY.y + 0.6, SKY.z), EMBER); } }
  if (sparks.words.length) { flash.r = Math.max(flash.r, 0.10); flash.g = Math.max(flash.g, 0.06); flash.b = Math.max(flash.b, 0.03); } flash.multiplyScalar(Math.exp(-dt * 2.2)); U.uFlash.value.copy(flash); U.uDim.value += ((sparks.words.length || flare.on ? 1 : 0) - U.uDim.value) * (1 - Math.exp(-dt * 3));
  ctx.lantern.frame(dt, time); ctx.strings.frame(dt, time); puffs.frame(dt); sparks.frame(dt, time); words.frame(dt, camera);
  ctx.snowmap.draw(dt); if (window.village.blind) return; lamps.draw(r); r.shadowMap.needsUpdate = (beat = !beat); lens.draw(scene, camera);
}
const ROSE = new THREE.Color(1.6, 0.35, 0.6);
addEventListener("resize", fit); fit(); await document.fonts.ready; await Promise.all(["17px Lilita", "600 15px Outfit", "500 15px Outfit"].map((f) => document.fonts.load(f))); fit();
window.village = { frame, restart() { born = time; }, r, scene, camera, lens, lamps, land, moon, ctx, houses, barns, station, field, train, words, gpu(n = 10, fn = () => lens.draw(scene, camera)) { const gl = r.getContext(), p = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { fn(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); } return +((performance.now() - t) / n).toFixed(1); } };
r.setRenderTarget(lens.main); await r.compileAsync(scene, camera); r.setRenderTarget(null); requestAnimationFrame((t) => { last = t; frame(t); setTimeout(() => { window.village.ready = true; }, 2600); });
