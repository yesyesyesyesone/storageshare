// The moving part of the marble run: the chain lift, the rails, the loop and the flippers over each jar.
import * as THREE from "three";
import { LIFT, TRAYS, HOPPERS, R } from "./layout.js";
import { PAINT, plastic, metal, mesh, block, gear, disc, rods, merge, slab, spring, moves } from "./stage.js";
import { rnd } from "./marbles.js";

const V = (x, y, z = 0) => ({ x, y, z });
// A line of points with how far along each one is and how fast a rolling marble goes there.
function track(points, v0, g, slow = 2.5) {
  const n = points.length, at = [0], v = [v0], y0 = points[0].y;
  for (let i = 1; i < n; i++) { at.push(at[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)); v.push(Math.sqrt(Math.max(slow * slow, v0 * v0 + 2 * g * (y0 - points[i].y)))); }
  let i = 0;
  return { points, at, long: at[n - 1], spot(s, out) { if (s < at[i]) i = 0; while (i < n - 2 && at[i + 1] < s) i++; const k = Math.min(1, Math.max(0, (s - at[i]) / (at[i + 1] - at[i] || 1))), a = points[i], b = points[i + 1]; out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; out.z = a.z + (b.z - a.z) * k; return v[i] + (v[i + 1] - v[i]) * k; }, where(x) { let b = 0; for (let j = 1; j < n; j++) if (points[j].x <= x) b = j; return at[b]; } };
}
const bez = (a, b, c, d, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t, f = (k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]; return V(f(0), f(1), f(2)); });

export function makeRun(scene, balls, jarSpots) {
  const group = new THREE.Group(); scene.add(group);
  const { x: LX, z: LZ, r: LR, y0, y1, gap, reach } = LIFT, tall = y1 - y0, arc = Math.PI * LR, loop = 2 * tall + 2 * arc, cups = Math.round(loop / gap), step = loop / cups;

  /* ---- the lift */
  const tower = mesh(block(2.75, tall + 2.1, 0.32, 1.35, 0.1), plastic(PAINT.white), LX, (y0 + y1) / 2, 0.02);
  group.add(tower);
  const spine = mesh(block(1.16, tall - 2.3, 0.34, 0.5, 0.09), plastic(PAINT.sky), LX, (y0 + y1) / 2, 0.3); group.add(spine);
  { // the name of the toy, printed up the tower
    const c = document.createElement("canvas"), W = 2048, H = 192; c.width = W; c.height = H; const q = c.getContext("2d"); q.font = '168px "Lilita One"'; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "#fff"; q.letterSpacing = "6px"; q.fillText("Storage Share", W / 2, H / 2 + 8);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.975), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.4 })); sign.rotation.z = Math.PI / 2; sign.position.set(LX, (y0 + y1) / 2, 0.66); sign.receiveShadow = true; group.add(sign); }
  const wheels = [y0, y1].map((y) => { const w = moves(new THREE.Group()); w.position.set(LX, y, LZ - 0.32); w.add(mesh(gear(LR - 0.17, 14, 0.34, 0.13, 0.13), plastic(PAINT.red), 0, 0, 0), mesh(disc(0.24, 0.62, 0.08), plastic(PAINT.gold), 0, 0, 0)); group.add(w); return w; });
  const linkShape = merge([block(0.13, 0.17, 0.42, 0.05, 0.03)]); linkShape.translate(0, 0, -0.21);
  const perCup = 4, links = new THREE.InstancedMesh(linkShape, plastic(PAINT.blue), cups * perCup); links.castShadow = true; links.frustumCulled = false; group.add(links);
  // a little scoop: +y is the way the chain runs, +x points out from it
  const j = new THREE.Shape(); j.moveTo(0, -0.14); j.lineTo(0.36, -0.12); j.quadraticCurveTo(0.66, -0.1, 0.68, 0.24); j.quadraticCurveTo(0.62, 0.32, 0.56, 0.24); j.quadraticCurveTo(0.54, 0.04, 0.36, 0.03); j.lineTo(0, 0.05); j.closePath();
  const cupShape = slab(j, 0.92, 0.025, 8); cupShape.translate(0, 0, -0.46);
  const cupSkin = new THREE.InstancedMesh(cupShape, plastic(PAINT.orange), cups); cupSkin.castShadow = cupSkin.receiveShadow = true; cupSkin.frustumCulled = false; group.add(cupSkin);
  const riders = Array.from({ length: cups }, () => []);
  let phase = 0, speed = 0, push = 0, ran = 0;
  const c = { x: 0, y: 0, ox: 0, oy: 0, dx: 0, dy: 0 };
  function onLoop(s) {
    s = ((s % loop) + loop) % loop;
    if (s < tall) { c.x = LX - LR; c.y = y0 + s; c.ox = -1; c.oy = 0; c.dx = 0; c.dy = 1; }
    else if (s < tall + arc) { const a = Math.PI - (s - tall) / LR; c.ox = Math.cos(a); c.oy = Math.sin(a); c.x = LX + c.ox * LR; c.y = y1 + c.oy * LR; c.dx = c.oy; c.dy = -c.ox; }
    else if (s < 2 * tall + arc) { c.x = LX + LR; c.y = y1 - (s - tall - arc); c.ox = 1; c.oy = 0; c.dx = 0; c.dy = -1; }
    else { const a = -(s - 2 * tall - arc) / LR; c.ox = Math.cos(a); c.oy = Math.sin(a); c.x = LX + c.ox * LR; c.y = y0 + c.oy * LR; c.dx = c.oy; c.dy = -c.ox; }
    return c;
  }
  const mat = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function setAt(skin, i, s) { onLoop(s); X.set(c.ox, c.oy, 0); Y.set(c.dx, c.dy, 0); Z.set(0, 0, c.ox * c.dy - c.oy * c.dx); mat.makeBasis(X, Y, Z); mat.setPosition(c.x, c.y, LZ); skin.setMatrixAt(i, mat); }

  /* ---- gutters that carry marbles to the lift: one under each row of trays, and one under the pegs */
  const end = LX - LR - 0.86, gutters = [...TRAYS.y.map((y) => ({ x0: -13.75, y0: y - 0.42, y1: y - 0.72 })), { x0: -9.35, y0: 0.2, y1: -0.22 }].map((g) => {
    const pts = Array.from({ length: 30 }, (_, i) => { const t = i / 29; return V(g.x0 + (end - g.x0) * t, g.y0 + (g.y1 - g.y0) * (t * 0.55 + t * t * 0.45), LZ); });
    group.add(mesh(rods(pts), metal));
    for (const t of [3, 26]) group.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, LZ, 10).rotateX(Math.PI / 2), metal, pts[t].x, pts[t].y - 0.25, LZ / 2));
    group.add(mesh(block(0.14, 0.62, 0.7, 0.07, 0.04), plastic(PAINT.red), g.x0 - 0.05, g.y0 + 0.02, LZ - 0.35));
    return { ...track(pts, 2.4, 40), queue: [], pick: g.y1 - 0.2 - y0 };
  });

  /* ---- the big track over the jars, with a loop in it */
  const LC = { x: 1.98, y: 6.62, r: 0.98 }, flapY = jarSpots.map((_, i) => 5.64 - i * 0.12), pts = bez([0.12, 7.95, 1.1], [0.95, 7.95, 1.1], [0.35, LC.y - LC.r, 1.15], [LC.x, LC.y - LC.r, 1.2], 28);
  for (let i = 1; i <= 48; i++) { const a = -Math.PI / 2 + (i / 48) * Math.PI * 2; pts.push(V(LC.x + Math.cos(a) * LC.r, LC.y + Math.sin(a) * LC.r, 1.2 + (i / 48) * 0.5)); }
  const flapLong = 0.86;
  jarSpots.forEach((x, i) => { // flat over each jar, a hump in between
    const from = pts.at(-1), a = x - flapLong / 2, up = i ? 0.42 : 0.05, n = 16;
    for (let k = 1; k <= n; k++) { const t = k / n; pts.push(V(from.x + (a - from.x) * t, from.y + (flapY[i] - from.y) * t + Math.sin(Math.PI * t) ** 2 * up, 1.6)); }
    pts.push(V(x + flapLong / 2, flapY[i], 1.6));
  });
  { const from = pts.at(-1); for (let k = 1; k <= 8; k++) pts.push(V(from.x + k * 0.06, from.y + (k / 8) ** 2 * 0.35, 1.6)); }
  const main = track(pts, 5.2, 15, 4.5);
  // rails between the flaps
  const cut = jarSpots.map((x) => [x - flapLong / 2 + 0.02, x + flapLong / 2 - 0.02]); let piece = [], turned = 0;
  const done = () => { if (piece.length > 2) group.add(mesh(rods(piece, { r: 0.065, gap: 0.16 }), plastic(PAINT.red))); piece = []; };
  pts.forEach((p, i) => { turned = i; const inFlap = i > 78 && cut.some(([a, b]) => p.x > a && p.x < b); if (!inFlap) { piece.push(p); if (i > 78 && cut.some(([a]) => Math.abs(p.x - a) < 0.03)) done(); } });
  done();
  const post = (x, y, z, color = PAINT.sky) => { group.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, z, 10).rotateX(Math.PI / 2), metal, x, y, z / 2), mesh(disc(0.2, 0.14, 0.05), plastic(color), x, y, 0)); };
  post(0.62, 7.1, 1.05); post(LC.x, LC.y + LC.r + 0.16, 1.4); for (let i = 1; i < jarSpots.length; i++) { const x = (jarSpots[i - 1] + jarSpots[i]) / 2; post(x, (flapY[i - 1] + flapY[i]) / 2 + 0.24, 1.5); }
  const flaps = jarSpots.map((x, i) => {
    const f = moves(new THREE.Group()); f.position.set(x - flapLong / 2, flapY[i] - R * 0.72, 1.6);
    const paint = plastic(PAINT.sky).clone();
    f.add(mesh(block(flapLong, 0.13, 0.56, 0.06, 0.035).translate(flapLong / 2, -0.02, -0.28), paint), mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 16).rotateX(Math.PI / 2), plastic(PAINT.white)));
    group.add(f);
    return { x, y: flapY[i], group: f, paint, at: main.where(x - flapLong / 2 - 0.001), swing: spring(0, 420, 17), hold: 0 };
  });

  /* ---- a thin rail back to the full hopper, for the marble that keeps falling off it */
  const back = track(bez([-2.95, 8.42, 1.2], [-5, 8.35, 1.3], [-8, 8.3, 1.5], [-10.35, 7.95, 1.5], 40), 5, 9, 4);
  group.add(mesh(rods(back.points, { down: 1, r: 0.045 }), metal));
  for (const x of [-3.6, -9.4]) post(x, 8.17, 1.4, PAINT.red);

  /* ---- bell at the end of the track */
  const bell = moves(new THREE.Group()), prof = [[0, 0.62], [0.12, 0.6], [0.2, 0.5], [0.24, 0.3], [0.3, 0.12], [0.44, 0], [0.4, -0.02], [0, -0.02]].map(([x, y]) => new THREE.Vector2(x, y - 0.62));
  bell.add(mesh(new THREE.LatheGeometry(prof, 32), plastic(PAINT.sky)), mesh(new THREE.SphereGeometry(0.11, 16, 12), plastic(PAINT.white), 0, -0.68, 0)); bell.position.set(jarSpots.at(-1) + 1.3, 6.75, 1.5); group.add(bell); post(jarSpots.at(-1) + 1.3, 6.8, 1.5, PAINT.red);
  const bellSwing = spring(0, 60, 1.6);

  /* ---- marbles on the move */
  const flying = new Set(); let flow = 1;
  function hop(m, to, time, then, high = 0.35) { // a short toss from here to there
    const a = V(m.x, m.y, m.z); let t = 0;
    m.act = (dt) => { t += (dt * flow) / time; const k = Math.min(1, t), e = typeof to === "function" ? to() : to; balls.roll(m, -(e.x - a.x) * dt * 6); m.x = a.x + (e.x - a.x) * k; m.y = a.y + (e.y - a.y) * k + 4 * high * k * (1 - k); m.z = a.z + (e.z - a.z) * k; if (k >= 1) then(m); balls.draw(m); };
  }
  function along(m, way, s, onStep, then) {
    m.act = (dt) => { const v = way.spot(s, m); s += v * dt * flow; balls.roll(m, (-v * dt * flow * (way.points.at(-1).x > way.points[0].x ? 1 : -1)) / R); if (onStep?.(s) === true) return; if (s >= way.long) then(m); balls.draw(m); };
  }
  function toLift(m, row, off) { // roll down the gutter, then wait for a cup
    const g = gutters[row]; let s = g.where(m.x), line = -1; m.off = off;
    m.act = (dt) => {
      const v = Math.min(12, g.spot(s, m)); s += v * dt * flow; balls.roll(m, (-v * dt * flow) / R);
      if (line < 0 && s >= g.long - g.queue.length * 0.2) { line = 1; g.queue.push(m); }
      if (line > 0) { const stop = g.long - Math.floor(g.queue.indexOf(m) / 2) * 2 * R; if (s > stop) s = stop; const side = g.queue.indexOf(m) % 2 ? 0.2 : -0.2; g.spot(s, m); m.z += side; }
      balls.draw(m);
    };
  }
  function board(m, k) {
    const from = V(m.x, m.y, m.z), side = riders[k].length ? 0.21 : -0.21; riders[k].push(m); let t = 0, left = false;
    m.act = (dt) => {
      t = Math.min(1, t + dt * flow * 9); const s = (((k * step + phase) % loop) + loop) % loop; onLoop(s);
      const x = c.x + c.ox * (reach + 0.02) + c.dx * 0.25, y = c.y + c.oy * (reach + 0.02) + c.dy * 0.25;
      m.x = from.x + (x - from.x) * t; m.y = from.y + (y - from.y) * t; m.z = from.z + (LZ + side - from.z) * t;
      const out = m.off === "back" ? tall + arc * 0.12 : tall + arc * 0.52;
      if (!left && s > out && s < tall + arc) { left = true; riders[k].splice(riders[k].indexOf(m), 1); m.off === "back" ? goBack(m) : goOver(m, side > 0 ? 0.045 : 0); }
      balls.draw(m);
    };
  }
  function goOver(m, wait) {
    const j = m.off, f = flaps[j]; let w = wait;
    hop(m, main.points[0], 0.2 + w, () => along(m, main, 0, (s) => {
      m.along = s;
      if (s < f.at) return;
      const down = 0.72; hop(m, V(f.x + 0.12, f.y - 0.42, 1.55), 0.085, () => { m.along = undefined; m.off = undefined; flying.delete(m); balls.loose(m, rnd(1.2, 2.4), rnd(-6.5, -5), rnd(-0.6, 0.6)); m.landed?.(m); m.landed = null; }, 0.02);
      return true;
    }), 0.16);
  }
  function goBack(m) { hop(m, back.points[0], 0.24, () => along(m, back, 0, null, () => m.home2(m)), 0.2); }

  function update(dt, t) {
    const waiting = flying.size > 0;
    const want = (waiting ? 9.4 : api.idle) * flow; speed += (want - speed) * Math.min(1, dt * 3.2);
    push *= Math.exp(-dt * 1.1); const d = (speed + push) * dt, before = phase; phase += d; ran += d;
    for (let i = 0; i < cups; i++) setAt(cupSkin, i, i * step + phase);
    for (let i = 0; i < cups * perCup; i++) setAt(links, i, (i / perCup + 0.5 / perCup) * step + phase);
    cupSkin.instanceMatrix.needsUpdate = links.instanceMatrix.needsUpdate = true;
    for (const w of wheels) w.rotation.z = -phase / LR;
    if (d > 0) for (const g of gutters) for (let k = 0; k < cups && g.queue.length; k++) { // cups going past the end of a gutter take two each
      const s0 = (((k * step + before) % loop) + loop) % loop; if (s0 < g.pick && s0 + d >= g.pick) for (let n = 0; n < 2 && g.queue.length && riders[k].length < 2; n++) board(g.queue.shift(), k);
    }
    flaps.forEach((f, j) => { // each flipper opens only when the next marble coming is for its jar
      let next = null, far = 5.5; for (const m of flying) if (m.along !== undefined && m.along < f.at + 0.1 && f.at - m.along < far) { far = f.at - m.along; next = m; }
      if (next) f.hold = next.off === j ? 0.36 : 0; else f.hold = Math.max(0, f.hold - dt * flow);
      f.swing.to = f.hold > 0 ? -0.86 : 0; f.group.rotation.z = f.swing.step(dt);
    });
    bell.rotation.z = bellSwing.step(dt);
  }
  const api = {
    idle: 1.5, group, gutters, flaps, update, flying, wheels, bell,
    send(m, row, j, landed) { flying.add(m); m.landed = landed; toLift(m, row, j); },
    loop(m, then) { m.home2 = then; toLift(m, 2, "back"); },
    forget(m) { flying.delete(m); m.along = undefined; for (const g of gutters) { const i = g.queue.indexOf(m); if (i >= 0) g.queue.splice(i, 1); } for (const r of riders) { const i = r.indexOf(m); if (i >= 0) r.splice(i, 1); } },
    hop, along, setFlow: (v) => { flow = v; }, get flow() { return flow; }, spin(v) { push += v; }, get speed() { return speed + push; }, get phase() { return phase; },
    ring() { bellSwing.speed += 9; },
  };
  return api;
}
