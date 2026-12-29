// The things marbles live in: hoppers, jars with lids, file trays, the tray you share, the drum, and the code machines.
import * as THREE from "three";
import { HOPPERS, JARS, TRAYS, SHARE, DRUM, R, ROOM, jarSize } from "./layout.js";
import { PAINT, GROUP, plastic, metal, glass, mesh, block, gear, disc, slab, roundRect, merge, spring, rods, moves } from "./stage.js";
import { PILES } from "./piles.js";
import { rnd } from "./marbles.js";

const clearFront = glass({ body: 0.05, edge: 0.55, shine: 1.9 }), clearBack = glass({ body: 0.05, edge: 0.35, side: THREE.BackSide, shine: 0.5 });
const over = (m, order) => { m.renderOrder = order; m.castShadow = false; m.receiveShadow = false; return m; };
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);

/* ---- a drive */
export function makeHopper(scene, balls, i, colors) {
  const h = HOPPERS[i], hw = h.w / 2, group = new THREE.Group(); group.position.set(h.x, 0, 0); scene.add(group);
  const line = (s, g) => { const w = hw + g, n = h.neck + g; s.moveTo(-w, h.rim); s.lineTo(-w, h.y1 - g * 0.3); s.lineTo(-n, h.y0); s.lineTo(n, h.y0); s.lineTo(w, h.y1 - g * 0.3); s.lineTo(w, h.rim); return s; };
  const shell = line(new THREE.Shape(), 0.12); shell.closePath(); const hole = line(new THREE.Path(), 0.015); hole.closePath(); shell.holes.push(hole);
  const tintOf = i ? "#7fc4ff" : "#ff9a8a", side = glass({ tint: tintOf, body: 0.42, edge: 0.4 });
  const ring = new THREE.ExtrudeGeometry(shell, { depth: h.d, bevelEnabled: false });
  group.add(over(new THREE.Mesh(ring, side), 2)).children.at(-1).position.z = h.z - h.d / 2;
  const front = line(new THREE.Shape(), 0.12); front.closePath();
  const pane = over(new THREE.Mesh(new THREE.ShapeGeometry(front), clearFront), 6); pane.position.z = h.z + h.d / 2 + 0.03; group.add(pane);
  // long soft reflections, like a photo of a new toy
  const gleam = new THREE.Shape(); gleam.moveTo(-hw * 0.86, h.rim - 0.75); gleam.lineTo(-hw * 0.5, h.rim - 0.75); gleam.lineTo(-hw * 0.72, h.y1 + 0.2); gleam.lineTo(-hw * 0.88, h.y1 + 0.2); gleam.closePath();
  const shine = over(new THREE.Mesh(new THREE.ShapeGeometry(gleam), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.2, depthWrite: false })), 7); shine.position.z = pane.position.z + 0.02; group.add(shine);
  const color = i ? PAINT.deepBlue : PAINT.deepRed, z = h.z + h.d / 2;
  const band = moves(new THREE.Group()); band.add(mesh(block(h.w + 0.62, 0.66, 0.24, 0.24, 0.07), plastic(color), 0, 0, z + 0.02));
  for (const s of [-1, 1]) band.add(mesh(block(0.24, 0.5, h.d + 0.1, 0.1, 0.05), plastic(color), s * (hw + 0.17), 0, h.z - h.d / 2 - 0.05));
  band.position.y = h.rim - 0.3; group.add(band);
  const collar = mesh(block(h.neck * 2 + 0.55, 0.42, 1.5, 0.12, 0.06), plastic(color), 0, h.y0 - 0.08, h.z - 0.75); group.add(collar);
  for (const s of [-1, 1]) group.add(mesh(block(0.34, h.rim - h.y1 + 0.5, 0.36, 0.15, 0.06), plastic(PAINT.white), s * (hw - 0.4), (h.rim + h.y1) / 2, 0));
  const pile = PILES["hopper" + i], marbles = [], bump = spring(0, 260, 9);
  const self = { group, marbles: new Set(), h, band, spot: (n) => { const p = pile[Math.min(n, pile.length - 1)]; return [p[0] + h.x, p[1] + h.y0 + 0.02, p[2] + h.z]; }, get count() { return marbles.length; }, order: marbles,
    // wanted: [{ key, color, pearl, n }], from the bottom up
    fill(wanted, { open = false, calm = false } = {}) {
      const flat = wanted.flatMap((w) => Array.from({ length: Math.max(0, Math.round(w.n)) }, () => w)).slice(0, pile.length); let late = 0;
      while (marbles.length > flat.length) { const m = marbles.pop(); if (calm) balls.kill(m); else toss(m, late++ * 0.012); }
      for (let k = marbles.length; k < flat.length; k++) {
        const w = flat[k], to = self.spot(k), m = balls.make({ key: w.key, color: w.color(), pearl: w.pearl, home: self, x: to[0], y: to[1], z: to[2] }); if (!m) break;
        marbles.push(m); if (!calm) balls.fall(m, to, open ? { wait: (k / flat.length) * 1.2 + rnd(0, 0.12), high: 10.6 - to[1] + rnd(0, 1.5) } : { wait: (late++) * 0.02, high: 3.4 });
      }
      marbles.forEach((m, k) => { const w = flat[k]; if (m.key !== w.key) { m.key = w.key; m.color = w.color(); m.pearl = w.pearl; balls.paint(m); balls.look(m); } });
    },
    thud(v = 1) { bump.speed += v; },
    update(dt) { const b = bump.step(dt); band.scale.set(1 + b * 0.02, 1 - b * 0.05, 1); },
  };
  function toss(m, wait) { // hop out over the rim, past everything, and off the bottom of the window
    balls.gone?.(m); let t = -wait, vx = rnd(-3.4, -0.6), vy = rnd(8, 12), vz = rnd(3, 5), off = false;
    m.act = (dt) => { t += dt; if (t < 0) return; if (!off) off = true; vy -= 32 * dt; m.x += vx * dt; m.y += vy * dt; m.z = Math.min(5.2, m.z + vz * dt); balls.roll(m, 7 * dt); if (m.y < -11) return balls.kill(m); balls.draw(m); };
  }
  self.toss = toss;
  return self;
}

/* ---- a friend's jar */
export function makeJar(scene, balls, friend, x, color) {
  const group = moves(new THREE.Group()), body = new THREE.Group(), y = JARS.y, z = JARS.z; group.position.set(x, y, z); group.add(body); scene.add(group);
  const paint = plastic(color).clone(), dull = new THREE.Color("#8d8798"), bright = new THREE.Color(color);
  const front = clearFront.clone(), backs = clearBack.clone(); front.onBeforeCompile = clearFront.onBeforeCompile; backs.onBeforeCompile = clearBack.onBeforeCompile; front.customProgramCacheKey = backs.customProgramCacheKey = clearFront.customProgramCacheKey;
  const lid = new THREE.Group(), swing = spring(0, 210, 13), jump = spring(0, 260, 11), grow = spring(1, 170, 8.5), lean = spring(0, 150, 6), lamp = spring(1, 300, 22);
  let size, parts = [], walls = [], guides = [], cover = null, wide = 1, tall = 1;
  function build(gives, first) {
    const old = size; size = jarSize(gives);
    for (const p of parts) { body.remove(p); p.geometry.dispose(); } for (const w of walls) balls.world.removeCollider(w, true);
    const { r, h } = size, V = (a, b) => new THREE.Vector2(a, b), curve = [V(0, 0), V(r - 0.16, 0), V(r - 0.05, 0.05), V(r, 0.18), V(r + 0.02, h * 0.5), V(r, h - 0.3), V(r - 0.03, h - 0.12), V(r, h)];
    const lathe = new THREE.LatheGeometry(curve, 56), rim = new THREE.TorusGeometry(r + 0.03, 0.085, 14, 56).rotateX(Math.PI / 2), foot = new THREE.CylinderGeometry(r + 0.1, r + 0.16, 0.16, 48);
    parts = [over(new THREE.Mesh(lathe, backs), 1), over(new THREE.Mesh(lathe, front), 6), mesh(rim, paint, 0, h, 0), mesh(foot, paint, 0, -0.03, 0)];
    body.add(...parts);
    lid.clear(); lid.position.set(0, h + 0.09, -r - 0.08);
    const cap = gear(r + 0.06, 30, 0.34, 0.06).rotateX(-Math.PI / 2), top = disc(r * 0.62, 0.12, 0.05).rotateX(-Math.PI / 2);
    lid.add(mesh(cap, paint, 0, 0, r + 0.08), mesh(top, plastic(PAINT.white), 0, 0.32, r + 0.08), mesh(disc(r * 0.8, 0.06, 0.02).rotateX(Math.PI / 2), plastic(PAINT.white), 0, 0.01, r + 0.08)); body.add(lid);
    const N = 16; walls = [balls.fixed(balls.box(x, y - 0.5, z, r + 0.3, 0.5, r + 0.3))];
    guides = []; for (let k = 0; k < N; k++) { const t = (k / N) * Math.PI * 2, wall = (mid, half) => balls.fixed(balls.box(x + Math.cos(t) * (r + 0.16), y + mid, z + Math.sin(t) * (r + 0.16), 0.2, half, (r + 0.2) * Math.tan(Math.PI / N) + 0.05, 0, -t)); walls.push(wall(h / 2, h / 2)); const guide = wall(h + 1.1, 1.1); walls.push(guide); guides.push(guide); } // the guides keep falling marbles over an open jar
    cover = null; if (!self.on) shut();
    if (old && !first) { wide = old.r / r; tall = old.h / h; grow.value = 0; grow.to = 1; grow.speed = 0; }
  }
  const shut = () => { cover ??= balls.fixed(balls.box(x, y + size.h + 0.25, z, size.r + 0.3, 0.2, size.r + 0.3).setRestitution(1.1)); walls.push(cover); for (const g of guides) g.setEnabled(false); };
  const self = { id: friend.id, group, x, y, marbles: new Set(), on: friend.on, get size() { return size; }, lid, body, paint,
    holds: (m) => (m.x - x) ** 2 + (m.z - z) ** 2 < (size.r + 0.3) ** 2 && m.y > y - 0.3 && m.y < y + size.h + (self.on ? 2.4 : 0.1),
    back(m) { drop(m); },
    build, drop,
    hit(v = 1) { jump.speed -= v; }, tip(v) { lean.speed += v; },
    open(first) { self.on = true; if (cover) { walls.splice(walls.indexOf(cover), 1); balls.world.removeCollider(cover, true); cover = null; } for (const g of guides) g.setEnabled(true); swing.to = 1; lamp.to = 1; if (first) { swing.set(1); lamp.set(1); } },
    close(first) { self.on = false; shut(); swing.to = 0; lamp.to = 0; if (first) { swing.set(0); lamp.set(0); } else swing.speed = -7; },
    hop(v = 5) { for (const m of self.marbles) if (m.body) balls.shove(m, rnd(-1, 1), v * rnd(0.6, 1.1), rnd(-1, 1)); },
    light: () => lamp.value,
    update(dt) {
      let s = swing.step(dt); if (s < 0) { s = 0; swing.value = 0; if (swing.speed < -0.6) { swing.speed *= -0.32; self.slam?.(); self.slam = null; } }
      lid.rotation.x = -s * 1.42; const j = jump.step(dt), g = grow.step(dt), l = lamp.step(dt), w = wide + (1 - wide) * g, t = tall + (1 - tall) * g;
      body.scale.set(w * (1 - j * 0.12), t * (1 + j * 0.16), w * (1 - j * 0.12)); body.rotation.z = lean.step(dt) * 0.12;
      const on = Math.min(1, Math.max(0, l)); paint.color.copy(dull).lerp(bright, 0.12 + on * 0.88); front.color.set("#eaf6ff").lerp(dull, 1 - on); backs.color.copy(front.color);
    },
  };
  function drop(m, wait = 0) { const a = rnd(0, 6.28), k = rnd(0, size.r - 0.35); m.x = x + Math.cos(a) * k; m.z = z + Math.sin(a) * k; m.y = y + size.h - (self.on ? -0.9 : 0.35) ; balls.loose(m, 0, -3, 0); }
  build(friend.gives, true);
  self.settle = (list, { calm, wait = 0 } = {}) => { // first fill, onto a pile that already settled
    const pile = PILES["jar" + friend.gives], ready = pile && list.length <= pile.length;
    list.forEach((w, k) => {
      if (!ready) { const m = balls.make({ ...w, home: self }); m.y = y + 0.3 + (k / 12) * 0.4; const a = rnd(0, 6.28), q = rnd(0, size.r - 0.4); m.x = x + Math.cos(a) * q; m.z = z + Math.sin(a) * q; balls.loose(m, 0, 0, 0); return; }
      const p = pile[k], to = [p[0] + x, p[1] + y + 0.005, p[2] + z], m = balls.make({ ...w, home: self, x: to[0], y: to[1], z: to[2] });
      if (calm) balls.loose(m, 0, 0, 0, true); else balls.fall(m, to, { wait: wait + (k / 200) * 1.3 + rnd(0, 0.08), high: size.h - p[1] + 1.6, then: () => balls.loose(m, 0, 0, 0, true) });
    });
  };
  if (friend.on) self.open(true); else self.close(true);
  return self;
}

/* ---- a file's tray */
export function makeTray(scene, balls, x, y) {
  const { w, h, d, z } = TRAYS, group = new THREE.Group(); group.position.set(x, y, z); scene.add(group);
  const walls = glass({ body: 0.16, edge: 0.4, tint: "#f4fbff" });
  const box3 = roundRect(w + 0.14, h + 0.1, 0.16), inner = new THREE.Path(); roundRect(w, h + 0.4, 0.1, inner); box3.holes.push(new THREE.Path(inner.getPoints(8).map((p) => p.clone().setY(p.y + 0.22)).reverse()));
  const base = plastic(PAINT.white).clone(), hatch = plastic(PAINT.red).clone();
  const front = over(new THREE.Mesh(new THREE.ShapeGeometry(roundRect(w + 0.14, h, 0.16)), clearFront), 6); front.position.set(0, h / 2, d / 2 + 0.05);
  const rimShape = roundRect(w + 0.26, d + 0.26, 0.2), rimHole = new THREE.Path(); roundRect(w + 0.04, d + 0.04, 0.12, rimHole); rimShape.holes.push(rimHole);
  const rim = mesh(slab(rimShape, 0.13, 0.04, 8).rotateX(-Math.PI / 2), base, 0, h - 0.02, 0);
  const sides = [-1, 1].map((s) => { const m = over(new THREE.Mesh(new THREE.BoxGeometry(0.06, h, d + 0.08), walls), 2); m.position.set(s * (w / 2 + 0.03), h / 2, 0); return m; });
  const floor = mesh(block(w + 0.2, 0.2, d + 0.16, 0.08, 0.05).translate(0, 0, -(d + 0.16) / 2), base, 0, -0.1, 0);
  const gate = new THREE.Group(); gate.position.set(w / 2 - 0.12, -0.18, 0); gate.add(mesh(block(0.72, 0.1, d * 0.9, 0.05, 0.03).translate(-0.36, 0, (-d * 0.9) / 2), hatch)); 
  const lift = moves(new THREE.Group()); lift.add(front, rim, ...sides, floor, gate); group.add(lift);
  const hw = w / 2, hd = d / 2;
  balls.fixed(balls.box(x, y - 0.5, z, hw + 0.3, 0.5, hd + 0.3));
  for (const s of [-1, 1]) { balls.fixed(balls.box(x + s * (hw + 0.2), y + 1.2, z, 0.2, 1.25, hd + 0.3)); balls.fixed(balls.box(x, y + 1.2, z + s * (hd + 0.2), hw + 0.3, 1.25, 0.2)); }
  const swing = spring(0, 420, 14), jump = spring(0, 300, 11), fade = spring(1, 120, 20), pile = PILES.tray;
  const self = { group, x, y, marbles: new Set(), hatch, base,
    holds: (m) => Math.abs(m.x - x) < hw + 0.2 && Math.abs(m.z - z) < hd + 0.2 && m.y > y - 0.3 && m.y < y + 3,
    back(m) { m.x = x + rnd(-0.7, 0.7); m.y = y + h + 0.6; m.z = z + rnd(-0.2, 0.2); balls.loose(m, 0, -2, 0); },
    fill(list, { calm, wait = 0, quick = 0.55 } = {}) {
      const kept = self.marbles.size;
      list.forEach((q, k) => {
        const p = pile[kept + k], to = p ? [p[0] + x, p[1] + y + 0.005, p[2] + z] : [x + rnd(-0.8, 0.8), y + h, z + rnd(-0.2, 0.2)], m = balls.make({ ...q, home: self, x: to[0], y: to[1], z: to[2] }); if (!m) return;
        if (calm) balls.loose(m, 0, 0, 0, !!p); else balls.fall(m, to, { wait: wait + (k / list.length) * quick, high: h - (to[1] - y) + 1.1, then: () => balls.loose(m, 0, 0, 0, !!p) });
      });
    },
    gate(open) { swing.to = open ? 1 : 0; }, hit(v = 1) { jump.speed -= v; }, faint(v) { fade.to = v; },
    lowest() { let best = null, low = Infinity; for (const m of self.marbles) if (m.body) { const v = m.y * 1.6 + Math.abs(m.x - (x + 0.6)); if (v < low) { low = v; best = m; } } return best; },
    update(dt) { gate.rotation.z = swing.step(dt) * 1.15; const j = jump.step(dt); lift.scale.set(1 - j * 0.05, 1 + j * 0.09, 1); lift.position.y = j * 0.1; },
  };
  return self;
}

/* ---- the tray you share: one clear wall per person, and you slide them */
export function makeShare(scene, balls) {
  const { x0, x1, y, h, d, z } = SHARE, long = x1 - x0, mid = (x0 + x1) / 2, group = new THREE.Group(); group.position.set(0, y, z); scene.add(group);
  const front = over(new THREE.Mesh(new THREE.ShapeGeometry(roundRect(long + 0.2, h, 0.14)), clearFront), 6); front.position.set(mid, h / 2, d / 2 + 0.05);
  const lip = mesh(block(long + 0.62, 0.78, 0.3, 0.3, 0.08), plastic(PAINT.deepBlue), mid, -0.42, d / 2 - 0.12), floor = mesh(block(long + 0.4, 0.2, d + 0.3, 0.1, 0.05).translate(0, 0, -(d + 0.3) / 2), plastic(PAINT.deepBlue), mid, -0.1, 0);
  const ends = [x0 - 0.12, x1 + 0.12].map((x) => mesh(block(0.24, h + 0.3, d + 0.3, 0.1, 0.06).translate(0, 0, -(d + 0.3) / 2), plastic(PAINT.deepBlue), x, h / 2 + 0.02, 0));
  const rail = mesh(rods([{ x: x0 - 0.1, y: h + 0.14, z: 0 }, { x: mid, y: h + 0.14, z: 0 }, { x: x1 + 0.1, y: h + 0.14, z: 0 }], { gap: d / 2 + 0.02, r: 0.045, under: 0 }), metal);
  group.add(front, lip, floor, ...ends, rail);
  balls.fixed(balls.box(mid, y - 0.5, z, long, 0.5, d / 2 + 0.4)); for (const s of [-1, 1]) { balls.fixed(balls.box(mid, y + 1.9, z + s * (d / 2 + 0.2), long, 1.9, 0.2)); balls.fixed(balls.box(s < 0 ? x0 - 0.2 : x1 + 0.2, y + 1.9, z, 0.2, 1.9, d)); }
  const pane = glass({ body: 0.2, edge: 0.5, tint: "#e9f7ff" }), wallShape = new THREE.BoxGeometry(0.09, h - 0.06, d - 0.02);
  function makeWall(color) {
    const g = moves(new THREE.Group()); g.add(over(new THREE.Mesh(wallShape, pane), 3)); g.children[0].position.y = h / 2;
    const edge = mesh(block(0.13, h + 0.1, 0.06, 0.05, 0.02), plastic(color), 0, h / 2, d / 2 - 0.05); g.add(edge);
    const knob = new THREE.Group(); knob.position.y = h + 0.18; g.add(knob); group.add(g);
    const body = balls.world.createRigidBody(balls.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, y + 1.9, z));
    balls.world.createCollider(balls.RAPIER.ColliderDesc.cuboid(0.06, 1.9, d / 2).setFriction(0.1), body);
    return { g, knob, edge, body, x: 0, set(v) { this.x = v; g.position.x = v; body.setNextKinematicTranslation({ x: v, y: y + 1.9, z }); }, jump(v) { this.x = v; g.position.x = v; body.setTranslation({ x: v, y: y + 1.9, z }, true); }, remove() { group.remove(g); balls.world.removeRigidBody(body); } };
  }
  return { group, makeWall, x0, x1, y, h, d, z };
}
export function makeKnob(color) { // the handle on top of a wall
  const g = new THREE.Group(), grip = plastic(color);
  g.add(mesh(block(0.5, 0.16, 1.24, 0.07, 0.05).translate(0, 0, -0.62), grip, 0, 0, 0), mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 16), grip, 0, 0.18, 0), mesh(new THREE.SphereGeometry(0.29, 28, 20), grip, 0, 0.52, 0));
  return g;
}
export function makeTicket() { // a paper ticket standing in the tray: space you put in a code
  const c = document.createElement("canvas"); c.width = 128; c.height = 256; const q = c.getContext("2d"); q.fillStyle = "#fffdf6"; q.fillRect(0, 0, 128, 256); q.fillStyle = "#1b1647"; for (let i = 0; i < 5; i++) q.fillRect(24, 40 + i * 26, [80, 56, 72, 44, 66][i], 11); q.fillStyle = "#ea2a1f"; q.beginPath(); q.arc(64, 212, 22, 0, 7); q.fill();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return mesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.55, 0);
}

/* ---- the drum that turns the lift, with loose steel balls inside. Spin it. */
export function makeDrum(scene, balls) {
  const { x, y, r, z, d } = DRUM, group = new THREE.Group(); group.position.set(x, y, z); scene.add(group);
  const back = mesh(disc(r + 0.16, 0.16, 0.06), plastic(PAINT.white), 0, 0, -d / 2 - 0.2);
  const rim = mesh(new THREE.TorusGeometry(r + 0.06, 0.17, 18, 72), plastic(PAINT.red), 0, 0, d / 2 + 0.02);
  const shell = mesh(new THREE.CylinderGeometry(r + 0.1, r + 0.14, d + 0.36, 72, 1, true).rotateX(Math.PI / 2), plastic(PAINT.red, { side: THREE.DoubleSide }), 0, 0, -0.1);
  const pane = over(new THREE.Mesh(new THREE.CircleGeometry(r, 64), clearFront), 6); pane.position.z = d / 2 + 0.08;
  const wheel = moves(new THREE.Group()), hues = [PAINT.orange, PAINT.sky, PAINT.green, PAINT.orange, PAINT.sky, PAINT.green], arm = new THREE.Shape(); arm.moveTo(0.2, -0.05); arm.quadraticCurveTo(0.75, -0.12, 1.12, 0.26); arm.quadraticCurveTo(1.18, 0.36, 1.08, 0.38); arm.quadraticCurveTo(0.72, 0.1, 0.2, 0.12); arm.closePath();
  const paddle = slab(arm, d - 0.12, 0.03, 10); paddle.translate(0, 0, -(d - 0.12) / 2);
  hues.forEach((c, k) => { const p = mesh(paddle, plastic(c)); p.rotation.z = (k / 6) * Math.PI * 2; wheel.add(p); });
  wheel.add(mesh(disc(0.42, 0.24, 0.08), plastic(PAINT.gold), 0, 0, d / 2 - 0.02), mesh(disc(0.2, 0.14, 0.05), plastic(PAINT.red), 0, 0, d / 2 + 0.2));
  group.add(back, rim, shell, wheel, pane);
  const N = 22; for (let k = 0; k < N; k++) { const t = (k / N) * Math.PI * 2; balls.fixed(balls.box(x + Math.cos(t) * (r + 0.2), y + Math.sin(t) * (r + 0.2), z, 0.2, (r + 0.2) * Math.tan(Math.PI / N) + 0.05, d, t)); }
  for (const s of [-1, 1]) balls.fixed(balls.box(x, y, z + s * (d / 2 + 0.2), r + 0.4, r + 0.4, 0.2));
  const body = balls.world.createRigidBody(balls.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z)), C = balls.RAPIER.ColliderDesc;
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; for (const [u, v, len, bend] of [[0.48, 0.03, 0.3, 0.05], [0.95, 0.19, 0.24, 0.72]]) balls.world.createCollider(C.cuboid(len, 0.07, d / 2).setTranslation(Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v, 0).setRotation({ x: 0, y: 0, z: Math.sin((a + bend) / 2), w: Math.cos((a + bend) / 2) }).setFriction(0.2), body); }
  const steel = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.21, 5), metal, 14), beads = []; steel.castShadow = true; steel.frustumCulled = false; scene.add(steel);
  for (let k = 0; k < 14; k++) { const a = rnd(3.6, 5.8), q = rnd(0.9, 1.4), b = balls.world.createRigidBody(balls.RAPIER.RigidBodyDesc.dynamic().setTranslation(x + Math.cos(a) * q, y + Math.sin(a) * q, z + rnd(-0.2, 0.2))); balls.world.createCollider(C.ball(0.21).setFriction(0.2).setRestitution(0.4).setDensity(1.4), b); beads.push(b); }
  const mat = new THREE.Matrix4(); let angle = 0;
  return { group, wheel, x, y, r, z,
    update(turnTo) { angle = turnTo; wheel.rotation.z = angle; body.setNextKinematicRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) });
      beads.forEach((b, k) => { const t = b.translation(); if (Math.hypot(t.x - x, t.y - y) > r + 0.1 || Math.abs(t.z - z) > d) { b.setTranslation({ x: x + 0.2, y: y - r + 0.35, z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } mat.makeTranslation(t.x, t.y, t.z); steel.setMatrixAt(k, mat); }); steel.instanceMatrix.needsUpdate = true; } };
}

/* ---- a machine that prints codes on a paper strip */
export function makeMachine(scene, { x, y, w, h, color, crank = 1 }) {
  const group = moves(new THREE.Group()); group.position.set(x, y, 0.1); scene.add(group);
  const D = 1.7; group.add(mesh(block(w, h, D, 0.34, 0.12), plastic(PAINT.white)), mesh(block(w - 0.3, 0.2, 0.2, 0.1, 0.05), plastic(PAINT.dark), 0, -h / 2 + 0.17, D - 0.09));
  const arm = new THREE.Group(); arm.position.set(crank * (w / 2 + 0.02), 0.12, D * 0.55); const hub = mesh(disc(0.3, 0.3, 0.07).rotateY(Math.PI / 2 * crank), plastic(color)); const turn = new THREE.Group(); turn.add(hub, mesh(block(0.16, 0.86, 0.14, 0.07, 0.04).rotateY(Math.PI / 2 * crank).translate(crank * 0.24, 0.3, 0), metal), mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 18).rotateZ(Math.PI / 2), plastic(color), crank * 0.5, 0.66, 0), mesh(new THREE.SphereGeometry(0.14, 18, 14), plastic(color), crank * 0.72, 0.66, 0)); arm.add(turn); group.add(arm);
  const spin = spring(0, 40, 9), shake = spring(0, 400, 9);
  return { group, x, y, w, h, front: D + 0.1, crank() { spin.to -= Math.PI * 4; shake.speed += 4; }, update(dt) { turn.rotation.x = spin.step(dt); group.rotation.z = shake.step(dt) * 0.03; } };
}
// A push button you can press in. Its words are a real <button> on top.
export function makePush(parent, { x, y, z, w, h, color }) {
  const g = moves(new THREE.Group()), cap = mesh(block(w, h, 0.34, h / 2, 0.1), plastic(color).clone()); g.position.set(x, y, z);
  g.add(mesh(block(w + 0.18, h + 0.18, 0.12, (h + 0.18) / 2, 0.04), plastic(PAINT.dark), 0, 0, -0.02), cap); parent.add(g);
  const s = spring(0, 520, 17); return { g, cap, set: (v) => { s.to = v; }, update(dt) { cap.position.z = 0.06 - Math.max(-0.3, s.step(dt)) * 0.24; }, face: (v) => v.set(0, 0.06, 0.38 + cap.position.z).applyMatrix4(g.matrixWorld) };
}
export { GROUP, gear, disc, merge };
