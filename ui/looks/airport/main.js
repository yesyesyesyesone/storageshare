// Runs the airport: listens to core, moves the toys, and puts real buttons on top of them.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { INK, GROUP, Parts, Path, Spring, calm, clamp, lerp, near, smooth, print, fit, round } from "./kit.js";
import { Bag, forget } from "./bags.js";
import { Board } from "./board.js";
import { Plane, HOLD } from "./planes.js";
import { PLAN, buildWorld } from "./world.js";
import { Traffic, Cargo } from "./traffic.js";
import { Scales } from "./scales.js";
import { Hangar, HANGAR_FRONT } from "./hangar.js";
import { Pass, PASS, machine } from "./passes.js";
import { People } from "./people.js";
import { buildUi } from "./ui.js";

await Promise.all(["600 20px Outfit", "500 20px Outfit", '700 20px "Schibsted Grotesk"'].map((f) => document.fonts.load(f)));

/* ---- the stage */

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector("#scene"), antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(INK.sky);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.3;
const sun = new THREE.DirectionalLight("#ffeccb", 2.9); sun.position.set(-26, 24, 20); sun.target.position.set(0, 0, 2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 19, bottom: -19, near: 5, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.2; scene.add(sun, sun.target, new THREE.HemisphereLight("#d6ecff", "#e9c79c", 0.8));
const FOV = 18, camera = new THREE.PerspectiveCamera(FOV, 1.6, 10, 220), aim = new THREE.Vector3(0, 0, -1.1), home = new THREE.Vector3(), mouse = { x: 0, y: -0.6, sx: 0, sy: 0 };
let W = 1, H = 1, ratio = Math.min(2, devicePixelRatio);
function resize() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; const t = Math.tan(FOV / 2 * Math.PI / 180), d = Math.max(17.75 / t / camera.aspect, 11.15 / t), a = 35 * Math.PI / 180;
  home.set(0, aim.y + Math.sin(a) * d, aim.z + Math.cos(a) * d); camera.updateProjectionMatrix();
}
resize(); addEventListener("resize", resize); addEventListener("pointermove", (e) => { mouse.x = e.clientX / W * 2 - 1; mouse.y = 1 - e.clientY / H * 2; });
const _v = new THREE.Vector3();
function spot(x, y, z, out = {}) { _v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const k = H / 2 / Math.tan(FOV / 2 * Math.PI / 180) / -_v.z; out.x = W / 2 + _v.x * k; out.y = H / 2 - _v.y * k; out.k = k; return out; } // where a point is on screen, and pixels per unit there
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hit = new THREE.Vector3();
function ground(px, py) { ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, camera); return ray.ray.intersectPlane(floor, _hit) ?? _hit; }
function hover(px, py, deep) { return _v.set(px * 2 - 1, 1 - py * 2, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(deep).add(camera.position).clone(); } // a point in front of the camera

/* ---- the toys */

const order = core.groups().flatMap((g) => g.friends), G = PLAN.gates, gates = order.map((f, i) => ({ id: f.id, x: G.left + G.pitch * (i + 0.5), color: f.color })), gateOf = (id) => gates.findIndex((g) => g.id === id);
const fullness = (gives) => clamp(0.9 * (gives / 200) ** 0.22, 0.62, 1.02);
const world = buildWorld(scene, gates), planes = order.map((f, i) => { const p = new Plane(f); p.full = fullness(f.gives); p.position.set(gates[i].x, 0, G.nose); scene.add(p); return p; });
const board = new Board(30, order.length + 1, 0.488, 0.76, 0.09); board.group.position.set(8.55, 5.6, -8.6); board.group.rotation.x = -0.32; scene.add(board.group);
const traffic = new Traffic(scene, world, planes, gates), cargo = new Cargo(scene, planes), scales = new Scales(scene, PLAN.scales), hangar = new Hangar(scene), people = new People(scene);
const askMachine = machine(scene, -9.55, 0, -2.6, INK.tomato), codeMachine = machine(scene, 13.3, 0, 14.0, INK.yellow, 0.66), askPass = new Pass(scene, camera), codePass = new Pass(scene, camera);
const legs = new Parts(); for (const s of [-1, 1]) legs.box(0.3, 6, 0.3, INK.navy, [8.55 + s * 7.3, 2, -9.0], { r: 0.08 }); scene.add(legs.mesh());

// a name plate for each group hangs under the board, in between the tail fins
const plates = core.groups().filter((g) => g.friends.length).map((g) => {
  const first = gateOf(g.friends[0].id), x = (first + (g.friends.length > 1 ? 1 : first ? 0 : 1)) * G.pitch + G.left, hang = new THREE.Group(), face = print(3.0, 0.68, (p, w, h, text, color) => { p.fillStyle = INK.navy; round(p, 0, 0, w, h, 0.16); p.fill(); p.fillStyle = GROUP[color] ?? GROUP.orange; round(p, 0.05, 0.05, w - 0.1, h - 0.1, 0.12); p.fill(); p.fillStyle = INK.night; p.textAlign = "center"; p.textBaseline = "middle"; fit(p, text, 0.47, w - 0.3); p.fillText(text, w / 2, h / 2 + 0.02); }, { dpi: 130, clear: true, cast: true });
  const rods = new Parts(); for (const s of [-1, 1]) rods.box(0.05, 0.3, 0.05, INK.steel, [s * 1.1, -0.1, -0.02], { r: 0.01 }); face.position.y = -0.52; hang.add(face, rods.mesh()); hang.position.set((x - 8.55) * 1.035, -board.h / 2 - 0.36, 0.1); board.group.add(hang); return { id: g.id, face, hang, swing: new Spring(0, 70, 2.4) };
});

/* ---- the carousel */

const ring = { items: [], turn: 0, speed: 0, hold: false, look: null };
function ringSync() {
  const files = core.files(), waiting = new Set(traffic.rides.map((r) => r.name)); if (desk.bag && !desk.leaving) waiting.add(desk.name);
  for (const f of files) { const fly = desk.leaving && desk.name === f.name; if (ring.items.some((i) => i.name === f.name) || (waiting.has(f.name) && !fly)) continue; const bag = fly ? desk.bag : new Bag(f.name, f.size), item = { name: f.name, bag, u: null, hop: new Spring(0, 220, 12), away: fly }; bag.squash.set(1); scene.add(bag); ring.items.push(item); }
  let sum = 0; for (const i of ring.items) sum += i.bag.look.w; const room = world.loop.len; ring.size = Math.min(1, room / (sum + ring.items.length * 0.42)); const gap = (room - sum * ring.size) / ring.items.length; let at = 0;
  for (const i of ring.items) { const w = i.bag.look.w * ring.size; i.goal = at + (w + gap) / 2; at += w + gap; if (i.u === null) i.u = i.goal; }
}
const _r = {};
function ringSpot(item, out = {}) { world.loop.at(item.u + ring.turn, _r); out.x = _r.x; out.y = _r.y + 0.03; out.z = _r.z; out.yaw = _r.tz * 0.35; return out; }
function ringStep(dt, intro) {
  ring.speed = near(ring.speed, ring.hold || calm ? 0 : 0.42, ring.hold ? 7 : 2, dt); ring.turn += ring.speed * dt; world.loopBelt.speed = ring.speed; world.loopBelt.run(dt);
  ring.items.forEach((i, n) => {
    i.u = near(i.u, i.goal, 3, dt); i.hop.to = ring.look === i.name ? 0.34 : 0; const hop = i.hop.step(dt); if (i.away) return; ringSpot(i, _r); const b = i.bag; b.step(dt); let drop = 0; if (!calm && intro < 2.4) { const t = intro - 0.9 - n * 0.07; if (t < 0) { b.visible = false; return; } b.visible = true; const k = clamp(t / 0.38); drop = (1 - k * k) * 10; if (k >= 1 && !i.fell) { i.fell = true; b.squash.kick(-6); } }
    b.position.set(_r.x, _r.y + hop + drop, _r.z); b.rotation.set(0, _r.yaw, calm ? 0 : -hop * 0.12); b.scale.setScalar(ring.size * (1 + hop * 0.12));
  });
}

/* ---- the desk by the belt, where a file waits while its two copies go out */

const desk = { bag: null, name: "", leaving: false }, deskTop = () => _v.set(PLAN.desk.x, 0.95, PLAN.desk.z).clone();
function deskPut(name, size, drop) { deskClear(); desk.bag = new Bag(name, size); desk.name = name; desk.leaving = false; desk.fall = drop && !calm ? 0 : 1; desk.bag.position.copy(deskTop()); scene.add(desk.bag); }
function deskClear() { if (desk.bag && !desk.leaving) { desk.bag.dispose(); ringSync(); } desk.bag = null; desk.leaving = false; }
function deskToRing() { // both copies are safe, so your bag hops onto the carousel
  if (!desk.bag) return; if (!core.files().some((f) => f.name === desk.name)) return; const { bag, name } = desk; if (calm) { bag.dispose(); desk.bag = null; ringSync(); return; }
  desk.leaving = true; ringSync(); const item = ring.items.find((i) => i.name === name); item.u = item.goal; bag.squash.kick(-5); traffic.fly(bag, () => bag.position, () => { const p = ringSpot(item, {}); return new THREE.Vector3(p.x, p.y, p.z); }, { time: 0.85, high: 4.2, spin: 1, size: [1, ring.size], done: () => { item.away = false; bag.squash.kick(-8); } }); desk.bag = null; desk.leaving = false;
}
function deskStep(dt) { const b = desk.bag; if (!b) return; b.step(dt); if (desk.fall < 1) { desk.fall = Math.min(1, desk.fall + dt / 0.42); const k = desk.fall; b.position.y = 0.95 + (1 - k * k) * 13; b.rotation.z = (1 - k) * 0.9; if (k >= 1) { b.squash.kick(-9); b.rotation.z = 0; } } }

/* ---- the counter with bags that are still on this computer */

const bench = { items: new Map() };
function benchSync() {
  const files = core.files().filter((f) => (f.here || f.original) && !(desk.bag && desk.name === f.name && !desk.leaving)).sort((a, b) => Number(Boolean(a.original)) - Number(Boolean(b.original))), names = new Set(files.map((f) => f.name));
  for (const [name, i] of bench.items) if (!names.has(name) && !i.gone) i.gone = 0.001;
  const shown = files.slice(-3), step = shown.length > 2 ? 2.12 : 3.1, left = files.length - shown.length;
  files.forEach((f, n) => { let i = bench.items.get(f.name); if (!i) { const bag = new Bag(f.name, f.size); scene.add(bag); i = { bag, x: new Spring(0, 120, 16), y: new Spring(calm || booted === false ? 0 : 7, 90, 13), name: f.name }; i.y.to = 0; bench.items.set(f.name, i); i.fresh = true; } i.gone = 0; const slot = n - left; i.bag.visible = slot >= 0; i.x.to = PLAN.bench.x - step * (shown.length - 1) / 2 + Math.max(0, slot) * step; if (i.fresh) { i.x.set(i.x.to); i.fresh = false; } i.original = f.original; });
  bench.last = shown.findLast((f) => f.original)?.name ?? null;
}
function benchStep(dt, intro) {
  for (const [name, i] of bench.items) {
    const b = i.bag; b.step(dt); let y = 0.84 + Math.abs(i.y.step(dt)), k = 1; if (!calm && intro < 2.2) { const t = clamp((intro - 0.8) / 0.4); y += (1 - t * t) * 10; }
    if (i.gone) { i.gone += dt; const g = calm ? 1 : i.gone / 0.5; if (g >= 1) { puff(i.x.x, 1.2, PLAN.bench.z, 9); b.dispose(); bench.items.delete(name); continue; } k = 1 - smooth(g, 0.45, 1); y += Math.sin(Math.min(1, g * 1.6) * Math.PI) * 0.7; b.rotation.y = g * g * 14; } // spins itself away
    b.position.set(i.x.step(dt), y, PLAN.bench.z + 0.1); b.scale.setScalar(Math.max(0.001, 0.94 * k));
  }
}

/* ---- little clouds of paper dust */

const dust = { mesh: new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardMaterial({ color: "#fffaf0", roughness: 1 }), 90), list: [], o: new THREE.Object3D() }; dust.mesh.frustumCulled = false; scene.add(dust.mesh);
function puff(x, y, z, n = 7, wide = 1) { if (calm) return; for (let i = 0; i < n && dust.list.length < 90; i++) { const a = Math.random() * 6.28, s = 1 + Math.random() * 2.2; dust.list.push({ x: x + Math.cos(a) * 0.3 * wide, y, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * s * wide, vy: 0.8 + Math.random() * 1.4, vz: Math.sin(a) * s * 0.7, t: 0, life: 0.45 + Math.random() * 0.35, size: 0.6 + Math.random() * 1.1 }); } }
function dustStep(dt) { dust.list = dust.list.filter((d) => (d.t += dt) < d.life); dust.list.forEach((d, i) => { const k = d.t / d.life; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= 1 - 3 * dt; d.vz *= 1 - 3 * dt; dust.o.position.set(d.x, d.y, d.z); dust.o.scale.setScalar(d.size * Math.sin(Math.min(1, k * 1.25 + 0.2) * Math.PI * 0.92) + 0.001); dust.o.updateMatrix(); dust.mesh.setMatrixAt(i, dust.o.matrix); }); dust.mesh.count = dust.list.length; dust.mesh.instanceMatrix.needsUpdate = true; }

/* ---- dashed airline routes, from a bag to the two planes that have it */

const routeShape = (() => { const g = new THREE.BufferGeometry(), p = [], idx = [], n = 60, m = 8; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(i / n, j / m * Math.PI * 2, 0); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g; })();
const routes = [0, 1].map(() => [["#17305c", 0.15, 8], ["#fff4df", 0.095, 9]].map(([color, r, z]) => { const m = new THREE.Mesh(routeShape, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, c: { value: new THREE.Vector3() }, r: { value: r }, t: { value: 0 }, show: { value: 0 }, pad: { value: z === 8 ? 0.05 : 0 }, ink: { value: new THREE.Color(color) } },
  vertexShader: "uniform vec3 a, b, c; uniform float r; varying float s; void main(){ float t = position.x; vec3 p = mix(mix(a, b, t), mix(b, c, t), t), d = normalize(mix(b - a, c - b, t)), side = normalize(cross(d, vec3(0.0, 0.57, 0.82))), up = cross(side, d); s = t; gl_Position = projectionMatrix * viewMatrix * vec4(p + (cos(position.y) * side + sin(position.y) * up) * r, 1.0); }",
  fragmentShader: "uniform float t, show, pad; uniform vec3 ink; varying float s; void main(){ float f = fract(s * 17.0 - t * 1.5); if (s > show || f > 0.58 + pad || f < 0.0 - pad) discard; gl_FragColor = vec4(ink, 1.0);\n#include <colorspace_fragment>\n}" })); m.frustumCulled = false; m.renderOrder = z; m.visible = false; scene.add(m); return m; }));
const _far = new THREE.Vector3(0, 0, 30); let routeT = 0; const chase = { on: 0, x: 0, z: 5 };
function routeStep(dt) {
  routeT += calm ? 0 : dt; const item = ring.items.find((i) => i.name === ring.look), file = item && core.files().find((f) => f.name === item.name);
  routes.forEach((pair, n) => { const id = file?.with[n], at = gateOf(id); for (const m of pair) { const u = m.material.uniforms; u.show.value = near(u.show.value, id && !item.away ? 1.02 : 0, calm ? 99 : id ? 7 : 16, dt); m.visible = u.show.value > 0.02; if (!id || at < 0) continue; u.t.value = routeT; const b = item.bag, k = planes[at].full; u.a.value.set(b.position.x, b.position.y + b.look.h * ring.size + 0.2, b.position.z); u.c.value.set(gates[at].x, HOLD.floor * k + 1.0, G.nose + 0.1); u.b.value.lerpVectors(u.a.value, u.c.value, 0.42); u.b.value.y += 7 + n * 1.4; if (u.r.value < 0.1) u.ink.value.set(planes[at].on ? INK.yellow : "#a9b6c8"); } });
  cargo.glow = ring.look;
}

/* ---- a friend says yes: the old plane leaves, a bigger one flies in with a banner and parks */

const arrivals = []; const banner = print(9.2, 1.35, (p, w, h, text) => { p.fillStyle = INK.tomato; p.beginPath(); p.moveTo(0, 0); p.lineTo(w, 0); p.lineTo(w, h); p.lineTo(0, h); p.lineTo(0.5, h / 2); p.fill(); p.fillStyle = "#fffaf0"; p.textAlign = "center"; p.textBaseline = "middle"; fit(p, text, 0.92, w - 1.5); p.fillText(text, w / 2 + 0.2, h / 2 + 0.04); }, { dpi: 90, clear: true, cast: true }); banner.geometry = new THREE.PlaneGeometry(9.2, 1.35, 26, 1); banner.material.side = THREE.DoubleSide; banner.visible = false; scene.add(banner); const bannerFlat = banner.geometry.attributes.position.array.slice();
function arrive(id, text) {
  const i = gateOf(id), friend = core.friend(id); if (calm) { planes[i].friend = friend; planes[i].full = fullness(friend.gives); sync(); return; }
  const busy = arrivals.find((a) => a.i === i); if (busy) { busy.friend = friend; return; }
  const old = planes[i]; old.setOpen(false); old.fast = 1.7; old.away = true; arrivals.push({ i, id, text, friend, old, t: 0 });
}
const _t = new THREE.Vector3(), _u = new THREE.Vector3();
function arriveStep(dt) {
  for (const a of [...arrivals]) {
    a.t += dt; const gx = gates[a.i].x;
    if (a.old) { // out over your head
      const k = clamp((a.t - 0.5) / 1.25), e = k * k * (0.55 + 0.45 * k); if (a.t > 0.5 && !a.up) { a.up = true; puff(gx, 0.4, G.nose - 1, 14, 1.8); } a.old.position.set(gx + Math.sin(e * 2) * 1.6, e * 15, G.nose + e * 34); a.old.rotation.set(-Math.sin(k * Math.PI) * 0.32, 0, Math.sin(k * 5) * 0.16);
      if (k >= 1) { scene.remove(a.old); a.old = null; }
    }
    if (!a.plane) {
      if (a.t > 1.2) { const p = a.plane = new Plane(a.friend); p.away = true; p.full = fullness(a.friend.gives); p.setOpen(false, true); p.fast = 1.6; scene.add(p); planes[a.i] = p; a.t0 = a.t; banner.redraw(a.text); banner.visible = true;
        a.path = new THREE.CatmullRomCurve3([[-25, 9.6, -3], [-15, 8.4, 0], [-4, 7.4, 2.4], [8, 7.6, 3], [18, 8.4, 1], [22, 8.4, -3.4], [19.5, 7.6, -6.6], [Math.max(gx + 3.6, gx * 0.6 + 8), 6.4, -5.4], [gx + 0.6, 4.2, G.nose - 1.1], [gx, 1.6, G.nose - 0.1], [gx, 0, G.nose]].map((v) => new THREE.Vector3(...v)), false, "centripetal"); sync(); }
      continue;
    }
    // it hurries while it's out of sight
    const p = a.plane, k = clamp((a.t - a.t0) / 4), u = k < 0.53 ? k / 0.53 * 0.56 : k < 0.62 ? lerp(0.56, 0.8, (k - 0.53) / 0.09) : lerp(0.8, 1, 1 - (1 - (k - 0.62) / 0.38) ** 1.5); a.path.getPointAt(clamp(u), p.position); a.path.getTangentAt(clamp(u), _t); const turn = smooth(u, 0.8, 0.95), yaw = Math.atan2(_t.x, _t.z), flat = Math.atan2(Math.sin(yaw), Math.cos(yaw)); a.path.getTangentAt(clamp(u + 0.03), _u); const bank = clamp((_t.x * _u.z - _t.z * _u.x) * 3, -0.65, 0.65);
    p.rotation.set(clamp(-_t.y, -0.4, 0.4) * (1 - turn) - Math.sin(turn * Math.PI) * 0.22, flat * (1 - turn), (bank + Math.sin(a.t * 5) * 0.05) * (1 - turn), "YXZ");
    if (banner.visible) { const back = 3.6 * p.full + 4.9; banner.position.copy(p.position).addScaledVector(_t, -back); banner.position.y += p.full * 2.1; banner.rotation.set(0, Math.atan2(_t.x, _t.z) - Math.PI / 2, 0); const g = banner.geometry.attributes.position; for (let n = 0; n < g.count; n++) { const x = bannerFlat[n * 3], w = clamp((4.6 - x) / 9); g.setXYZ(n, x, bannerFlat[n * 3 + 1] + Math.sin(x * 1.1 + a.t * 8) * 0.17 * w, Math.sin(x * 1.3 + a.t * 9) * 0.34 * w); } g.needsUpdate = true; banner.geometry.computeVertexNormals(); if (u > 0.6) banner.visible = false; }
    if (k >= 1) { p.position.set(gx, 0, G.nose); p.rotation.set(0, 0, 0); p.fast = 1; p.away = false; people.cheer(1.2); p.bob.kick(-5); p.tilt.kick(1.6); puff(gx, 0.3, G.nose - 1.4, 16, 2); setTimeout(() => p.on && p.setOpen(true), 330); arrivals.splice(arrivals.indexOf(a), 1); board.busy || plates.forEach((s) => s.swing.kick(0.8)); sync(); }
  }
}

/* ---- the words on the board */

let news = "", newsUntil = 0, booted = false; const extra = new Map(); // extra: copies that landed before core wrote them down
function held(id) { // what's really in a plane right now: everything core says, minus what's still on the belt
  const riding = new Set(traffic.rides.filter((r) => r.to === id).map((r) => r.name)), list = core.files().filter((f) => f.with.includes(id) && !riding.has(f.name)).map((f) => ({ name: f.name, size: f.size, fresh: landed.has(f.name + id) }));
  for (const r of extra.values()) if (r.to === id && !list.some((f) => f.name === r.name)) list.push({ name: r.name, size: r.size, fresh: true }); return list;
}
const landed = new Set();
function writeBoard() {
  if (!booted) return; order.forEach((o, r) => { const f = core.friend(o.id), used = held(o.id).reduce((n, one) => n + one.size, 0), wait = r * 0.05; board.write(r, f.name, { from: 1, wide: 10, wait }); board.write(r, `${used} of ${f.gives} GB`, { from: 11, wide: 14, right: true, wait: wait + 0.15 }); board.write(r, f.on ? "On" : "Off", { from: 26, wide: 3, wait: wait + 0.3 }); const c = GROUP[f.color] ?? GROUP.orange; if (o.shade !== c) { o.shade = c; board.paint(r, 0, 1, null, c); } if (o.shown !== f.on) { o.shown = f.on; board.paint(r, 26, 29, f.on ? "#ffd65c" : "#c3cede"); board.paint(r, 1, 25, f.on ? INK.cream : "#aebbd0"); } });
  const s = core.sending(), now = performance.now(), row = order.length; let text = `${core.gb(core.drive().free)} free with friends`, tail = "";
  if (now < newsUntil) text = news; else if (s) { text = s.paused ? `${s.name} is paused` : `${s.name} to ${core.friend(s.to).name}`; tail = `${Math.floor(s.part * 10) * 10}%`; }
  if (text.length > (tail ? 24 : 28)) text = text.replace(/ (is|to) .*/, ""); board.write(row, text, { from: 1, wide: tail ? 24 : 28 }); if (tail) board.write(row, tail, { from: 25, wide: 4, right: true });
}
board.paint(order.length, 0, 30, "#ffd65c", "#0f2146");
function announce(text, time = 3.4) { news = text; newsUntil = performance.now() + time * 1000; document.querySelector("#say").textContent = text; writeBoard(); plates.forEach((p, i) => p.swing.kick(0.5 + i * 0.2)); setTimeout(writeBoard, time * 1000 + 30); }

function sync() {
  order.forEach((o, i) => { const f = core.friend(o.id), p = planes[i]; if (p.friend.gives === f.gives || calm) p.friend = f; if (!arrivals.some((a) => a.i === i) && p.friend.gives !== f.gives) p.friend = f; });
  for (const g of core.groups()) plates.find((p) => p.id === g.id)?.face.redraw(g.name, g.color);
  scales.sync(core.computer().disks); hangar.sync(core.giving(), core.groups().flatMap((g) => g.friends), core.codes()); ringSync(); benchSync(); cargo.sync(held); writeBoard();
  const d = core.drive(); world.signs.drive.redraw(`${Math.round(d.used)} of ${Math.round(d.size)} GB`, "Your files, stored with friends"); world.signs.give.redraw(`Space you give from ${core.giving().name}`); ui?.sync();
}

/* ---- hearing what happens */

function land(r) { landed.add(r.name + r.to); extra.set(r.name + r.to, r); puff(gates[r.gate].x, 1.8, G.nose + 0.5, 6); sync(); setTimeout(() => landed.delete(r.name + r.to), 400); if (r.copy === 2) setTimeout(deskToRing, calm ? 0 : 260); }
const onItsWay = (s, more = {}) => traffic.ride({ name: s.name, size: s.size, to: s.to, copy: s.copy, part: s.part }, { onLand: land, ...more });
let ui = null;
core.on("send", (s) => { traffic.rides.forEach((r) => { r.done = true; }); if (desk.bag) deskToRing(); deskPut(s.name, s.size, true); onItsWay(s, { delay: 0.55 }); newsUntil = 0; });
core.on("progress", (s) => { const r = traffic.rides.find((one) => one.name === s.name && one.to === s.to); if (r) r.part = s.part; const step = Math.floor(s.part * 10); if (step !== core.lastStep) { core.lastStep = step; writeBoard(); } });
core.on("copied", ({ name, to, copy }) => { traffic.finish(name, to); if (copy === 1) queueMicrotask(() => { const s = core.sending(); if (s) onItsWay({ ...s, copy: 2, part: 0, to: s.both[1] }); }); });
core.on("sent", (f) => { announce(`${f.name} is saved`); setTimeout(() => people.cheer(), 900); });
core.on("pause", (s) => { traffic.paused = s.paused; });
core.on("off", ({ id, name }) => { planes[gateOf(id)].turnTo(false); people.startle(gates[gateOf(id)].x); announce(`${name}'s PC shut off`); board.stir(gateOf(id), 2); });
core.on("on", ({ id, name }) => { const i = gateOf(id); planes[i].turnTo(true); announce(`${name}'s PC is back on`); board.stir(i, 1); for (const s of [-1, 1]) setTimeout(() => puff(gates[i].x + s * 1.4, 2.1, G.nose - 0.2, 5), 180 + s * 60); });
core.on("gift", ({ id, name, size }) => { announce(`${name} gave you ${core.gb(size)}`, 6); const go = () => arrive(id, `${name} gave you ${core.gb(size)}`); if (askPass.stage !== "none" && !core.request()) askPass.send(new THREE.Vector3(gates[gateOf(id)].x, 3.4, G.nose - 1), go); else go(); });
core.on("request", (r) => { askPass.show(askMachine.slot, () => hover(0.225, 0.535, 58), { code: r.code, top: "Send this code to a friend", low: `Asks for ${core.gb(r.size)}`, tone: INK.sky, on: INK.navy }); askMachine.ring = 1; announce(`Asking for ${core.gb(r.size)}`); });
core.on("request-cancel", () => askPass.drop());
core.on("code", (c) => { if (ui?.quiet) return; codePass.show(codeMachine.slot, () => hover(0.73, 0.52, 57), { code: c.code, top: "Give this code to a friend", low: `${core.gb(c.size)}, ${c.left}`, tone: INK.yellow, on: INK.navy }); codeMachine.ring = 1; });
core.on("code-cancel", () => codePass.drop());
core.on("recolor", () => order.forEach((o, i) => { const f = core.friend(o.id), old = planes[i]; if (old.away || old.friend.color === f.color) return; const p = new Plane(f); p.full = old.full; p.position.copy(old.position); scene.remove(old); scene.add(p); planes[i] = p; }));
core.on("open", (f) => { const item = ring.items.find((i) => i.name === f.name), n = f.from ? gateOf(f.from) : -1; if (!item) return; if (n < 0 || calm) { item.bag.squash.kick(8); item.hop.kick(5); return; } const copy = new Bag(f.name, f.size); planes[n].gulp(4); traffic.fly(copy, () => new THREE.Vector3(gates[n].x, 2, G.nose + 0.4), () => item.bag.position, { time: 1.05, high: 5, spin: -1, size: [0.45, ring.size], done: () => { copy.dispose(); item.bag.squash.kick(-9); puff(item.bag.position.x, 2, item.bag.position.z, 8); } }); });
core.on("change", (e) => { if (e.what === "give") return void (scales.sync(core.computer().disks), hangar.sync(core.giving(), core.groups().flatMap((g) => g.friends), core.codes()), hangar.drag || hangar.bump(e.id), ui?.sync()); sync(); });

/* ---- start */

const s0 = core.sending(); if (s0) { deskPut(s0.name, s0.size, false); onItsWay(s0, { start: 0.12 + s0.part * 0.95 }); }
ui = buildUi({ spot, ground, ring, ringSpot, gates, planes, scales, hangar, bench, desk, askPass, codePass, askMachine, codeMachine, plan: PLAN, front: HANGAR_FRONT, puff, W: () => W, H: () => H, look: (name) => { ring.look = name; if (name) for (const id of core.files().find((f) => f.name === name)?.with ?? []) planes[gateOf(id)].on && planes[gateOf(id)].hop(); } });
sync(); planes.forEach((p) => { if (!calm) p.setOpen(false, true); });
let intro = calm ? 9 : 0, last = 0, slow = 0, frames = 0; const eye = new THREE.Vector3(), at = new THREE.Vector3(), closeAt = new THREE.Vector3(8.4, 5.4, -8.6), closeEye = new THREE.Vector3(5.4, 19, 25);
const bounce = (t) => { if (t < 0) return 12; if (t < 0.36) return 12 * (1 - (t / 0.36) ** 2); const u = (t - 0.36) / 0.3; return u < 1 ? Math.sin(u * Math.PI) * 0.5 : 0; };
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const gap = (now - last) / 1000, dt = clamp(gap, 0.001, 0.034); last = now;
  if (gap < 0.2) { slow = lerp(slow, gap, 0.03); if (++frames > 150 && slow > 0.024 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); frames = 0; resize(); } } // go a little softer before getting choppy
  const before = intro; intro += dt; if (!booted && intro > 0.2) { booted = true; writeBoard(); }
  mouse.sx = near(mouse.sx, calm ? 0 : mouse.x, 3.5, dt); mouse.sy = near(mouse.sy, calm ? 0 : mouse.y, 3.5, dt); const pull = calm ? 1 : clamp((intro - 0.25) / 1.75), e = pull < 0.5 ? 4 * pull ** 3 : 1 - (-2 * pull + 2) ** 3 / 2;
  eye.lerpVectors(closeEye, home, e); eye.x += mouse.sx * 1.7; eye.y += mouse.sy * 1.1; at.lerpVectors(closeAt, aim, e); at.x += mouse.sx * 0.16; const star = traffic.rides.find((r) => r.stage !== "wait" && r.bag.visible); chase.on = near(chase.on, star && !calm && intro > 2.2 ? 1 : 0, 1.6, dt); if (star) { chase.x = near(chase.x, star.bag.position.x, 2.2, dt); chase.z = near(chase.z, star.bag.position.z, 2.2, dt); } // lean in a little to follow the bag
  const lean = chase.on * 0.055; at.x += (chase.x - at.x) * lean; at.z += (chase.z - at.z) * lean * 0.6; eye.x += chase.x * lean * 0.7; eye.lerp(at, lean * 0.3); camera.position.copy(eye); camera.lookAt(at); camera.updateMatrixWorld();
  if (!calm && intro < 2.6) planes.forEach((p, i) => { const t = intro - 0.62 - i * 0.12; p.position.y = bounce(t); if (t >= 0.36 && before - 0.62 - i * 0.12 < 0.36) { p.bob.kick(-4); puff(gates[i].x, 0.3, G.nose - 1, 9, 1.6); if (p.on) setTimeout(() => p.on && p.setOpen(true), 260 + i * 60); } });
  world.step(dt); board.step(dt); scales.step(dt, intro); hangar.step(dt, intro); ringStep(dt, intro); deskStep(dt); benchStep(dt, intro); arriveStep(dt); planes.forEach((p) => p.step(dt, mouse)); arrivals.forEach((a) => a.old?.step(dt, mouse)); traffic.step(dt, desk.bag); people.step(dt, calm ? _far : ground((mouse.x + 1) / 2 * W, (1 - mouse.y) / 2 * H), intro); cargo.step(dt); routeStep(dt); dustStep(dt); askPass.step(dt); codePass.step(dt);
  for (const m of [askMachine, codeMachine]) { m.ring = near(m.ring ?? 0, 0, 0.9, dt); m.rotation.z = calm ? 0 : Math.sin(now * 0.06) * 0.025 * clamp(m.ring * 2 - 0.8); m.lamp.material.color.set("#7a3a1c").lerp(_c.set("#ffd23c"), clamp(m.ring * 1.5) * (Math.sin(now * 0.02) > 0 ? 1 : 0.2)); }
  plates.forEach((p) => { if (board.busy > 12 && !calm) p.swing.v += (Math.random() - 0.5) * 0.5; p.hang.rotation.z = p.swing.step(dt) * 0.11; }); ui.step(dt, intro); renderer.render(scene, camera);
}
const _c = new THREE.Color();
{ // draw everything once, small and out of sight, so the opening doesn't stutter
  const odd = [banner, askPass.mesh, codePass.mesh, askPass.dart, ...routes.flat()], ray = new Bag("Warm up", 9); ray.xray(true); scene.add(ray); odd.forEach((o) => { o.visible = true; }); for (const s of [scales, hangar, traffic]) s.step(0.001, 9); cargo.step(0.001); dust.mesh.count = 1;
  camera.position.copy(home); camera.lookAt(aim); camera.updateMatrixWorld(); renderer.render(scene, camera); odd.forEach((o) => { o.visible = false; }); ray.dispose(); forget("Warm up"); camera.position.copy(calm ? home : closeEye); camera.lookAt(calm ? aim : closeAt); renderer.render(scene, camera);
}
window.airport = { ready: performance.now(), get intro() { return intro; } }; requestAnimationFrame((t) => { last = t; frame(t); });
