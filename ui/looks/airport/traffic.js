// Everything that rides a belt: your file on its way to a plane, the other luggage it barges past, and the arms that throw bags in.
import * as THREE from "three";
import { INK, Parts, Spring, clamp, lerp, near, smooth, calm, seeded } from "./kit.js";
import { Bag, Pool, lookOf } from "./bags.js";
import { PLAN } from "./world.js";
import { HOLD } from "./planes.js";

const PLAIN = ["#c98d55", "#8fb7c9", "#e9c98f", "#5d7fa8", "#d98a72", "#a9683a", "#f3dfb8", "#7aa59a"], out3 = (k) => 1 - (1 - k) ** 3;
export class Traffic {
  constructor(scene, world, planes, gates) {
    this.scene = scene; this.world = world; this.planes = planes; this.gates = gates; this.pool = new Pool(scene, 60); this.rides = []; this.flights = []; this.rand = seeded(7); this.rush = 0; this.paused = false; this.p = {};
    const nose = PLAN.gates.nose; this.trayZ = nose + 1.55;
    this.arms = gates.map((g) => {
      const base = new Parts(), arm = new Parts(); base.box(0.3, 0.95, 0.3, INK.navy, [0.82, 0.47, 0.1], { r: 0.07 }).cyl(0.2, 0.2, 0.34, INK.yellow, [0.82, 0.95, 0.1], { turn: [0, 0, Math.PI / 2] }).box(0.3, 0.95, 0.3, INK.navy, [-0.82, 0.47, 0.1], { r: 0.07 }).cyl(0.2, 0.2, 0.34, INK.yellow, [-0.82, 0.95, 0.1], { turn: [0, 0, Math.PI / 2] });
      arm.box(1.2, 0.09, 1.12, INK.yellow, [0, -0.02, 0.6], { r: 0.04 }).box(1.7, 0.13, 0.13, INK.tomato, [0, -0.02, 0], { r: 0.05 }); for (const s of [-1, 1]) arm.box(0.14, 0.16, 1.15, INK.tomato, [s * 0.68, 0, 0.55], { r: 0.05 }); arm.box(1.5, 0.14, 0.14, INK.tomato, [0, 0, 1.13], { r: 0.05 });
      const b = base.mesh(), a = arm.mesh(); b.position.set(g.x, 0, nose + 0.95); a.position.set(g.x, 0.93, nose + 0.98); scene.add(b, a); return { mesh: a, turn: new Spring(0, 420, 24), busy: 0 };
    });
    this.other = []; const len = world.main.len; for (let i = 0, s = 1; s < len - 2; i++) { this.other.push(this.plain(s)); s += 3 + this.rand() * 3.2; }
    gates.forEach((g, i) => { const n = planes[i].on ? 1 : 3; for (let k = 0; k < n; k++) { const b = this.plain(0); b.spur = i; b.s = planes[i].on ? 0.6 : world.spurs[i].path.len - k * 0.62; this.other.push(b); } });
  }
  plain(s) { const r = this.rand; return { s, spur: -1, kind: Math.floor(r() * 3), color: PLAIN[Math.floor(r() * PLAIN.length)], size: 0.92 + r() * 0.3, yaw: (r() - 0.5) * 0.5, side: r() < 0.5 ? -1 : 1, lat: new Spring(0, 120, 12), hop: new Spring(0, 240, 13), roll: new Spring(0, 150, 9), dice: r() }; }

  /* ---- your file */
  ride(info, { start = 0, delay = 0, onLand } = {}) {
    const gate = this.planes.findIndex((p) => p.friend.id === info.to), route = this.world.routes[gate], bag = new Bag(info.name, info.size); bag.scale.setScalar(0.96); this.scene.add(bag); const tag = bag.tag(); tag.swing.kick(3);
    const r = { ...info, gate, route, bag, s: start * route.len, v: 0, age: start ? 9 : -delay, part: start, stage: start ? "roll" : "wait", done: false, onLand, top: clamp(route.len / 2.1, 10.5, 13.5) }; bag.visible = Boolean(start); this.rides.push(r);
    if (calm) { bag.visible = true; r.stage = "still"; const p = this.gates[gate]; bag.position.set(p.x, 0.95, this.trayZ + 0.4); bag.rotation.y = 0.5; } return r;
  }
  finish(name, to) { const r = this.rides.find((one) => one.name === name && one.to === to); if (r) r.done = true; }
  toss(r, from, to, time, high, spin = 1) { return { mesh: r, from: from.clone(), to: to.clone(), time, high, spin, t: 0 }; }
  fly(bag, from, to, { time = 0.9, high = 4, spin = 1, size = [1, 1], done } = {}) { if (calm) { done?.(); return; } bag.position.copy(from()); this.scene.add(bag); this.flights.push({ bag, from: from().clone(), to, time, high, spin, size, done, t: 0 }); }

  stepRide(r, dt, original) {
    const { bag, route } = r, w = this.world, p = this.p; bag.step(dt);
    if (r.stage === "still") { if (r.done) this.land(r); return; }
    if (this.paused && r.stage === "roll" && !r.done) dt = 0;
    r.age += dt;
    if (r.stage === "wait" && r.age >= 0) { r.stage = "stamp"; w.stamp.y.to = 1.62; }
    if (r.stage === "stamp") { // the stamp comes down, and a copy pops out of the side
      if (!r.hit && w.stamp.y.x > 1.45) { r.hit = true; w.stamp.y.to = 0; w.stamp.y.v = -3; original?.squash.kick(-9); r.age = 0; bag.visible = true; r.leap = 0; r.puff = true; this.onStamp?.(); }
      if (r.hit) {
        r.leap = Math.min(1, r.leap + dt / 0.36); const k = r.leap; route.at(0, p); bag.position.set(lerp(PLAN.desk.x, p.x, k), lerp(1.0, p.y + 0.02, k) + Math.sin(k * Math.PI) * 1.5, lerp(PLAN.desk.z, p.z, k)); bag.rotation.set(0, k * 0.95, -Math.sin(k * Math.PI) * 0.35); bag.scale.setScalar(lerp(0.5, 0.96, out3(k)));
        if (k >= 1) { r.stage = "roll"; r.v = 1; bag.squash.kick(-6); bag.tagged.swing.kick(7); bag.scale.setScalar(0.96); bag.rotation.z = 0; }
      }
      return;
    }
    if (r.stage === "roll") {
      const end = route.len, scan = this.inScan(route, r.s), plane = this.planes[r.gate], ready = plane.open && !plane.away; if (!ready && r.s > end - 2) { r.held = (r.held ?? 0) + dt; if (!plane.on && r.held > 0.8) plane.setOpen(true); } // a plane that's away or shut: wait for it
      const goal = r.done && ready ? end : r.done ? end - 0.9 : Math.min(end - 0.5, end * (0.12 + r.part * 0.95)), room = goal - r.s;
      const want = clamp(room * 5, 0, scan ? 3.2 : r.top * (0.75 + 0.25 * smooth(room, 0, 5))); r.v = near(r.v, want, want < r.v ? 9 : 3.4, dt); r.s = Math.min(end, r.s + r.v * dt); route.at(r.s, p); const q = this.q ??= {}; route.at(Math.min(end, r.s + 0.4), q);
      const face = Math.sin(Math.atan2(-p.tz, p.tx)) * 0.95, bend = p.tx * q.tz - p.tz * q.tx; bag.rotation.y = near(bag.rotation.y, face, 14, dt); bag.lean.to = clamp(bend * r.v * 0.045, -0.28, 0.28); const bump = Math.abs(Math.sin(r.s * 2.1)) * 0.05 * clamp(r.v / 6);
      bag.position.set(p.x, p.y + 0.03 + bump, p.z); bag.tagged.swing.to = clamp(-r.v * 0.05, -0.7, 0);
      if (scan !== r.scan) { r.scan = scan; bag.xray?.(scan); bag.squash.kick(scan ? -2.5 : 3.5); }
      if (r.done && ready && r.s >= end - 0.03) { r.stage = "throw"; r.wind = 0; bag.position.y = p.y; }
      return;
    }
    if (r.stage === "throw") { // the arm winds down a touch, then lets go
      const arm = this.arms[r.gate], plane = this.planes[r.gate]; r.wind += dt; arm.busy = 0.5; arm.turn.to = r.wind < 0.14 ? 0.12 : -1.15; bag.position.y = 0.9 - Math.sin(clamp(r.wind / 0.14) * Math.PI) * 0.05;
      if (r.wind > 0.16) { const k = plane.full; r.stage = "air"; r.t = 0; r.from = bag.position.clone(); r.to3 = new THREE.Vector3(this.gates[r.gate].x, HOLD.floor * k + 0.35, PLAN.gates.nose - 0.6 * k); r.yaw = bag.rotation.y; bag.squash.kick(5); setTimeout(() => { arm.turn.to = 0; }, 230); } return;
    }
    if (r.stage === "air") {
      r.t = Math.min(1, r.t + dt / 0.62); const k = r.t, e = k; bag.position.lerpVectors(r.from, r.to3, e); bag.position.y += 4 * 1.75 * this.planes[r.gate].full * k * (1 - k); bag.rotation.set(-Math.PI * 2 * out3(k), lerp(r.yaw, 0, k), 0); bag.scale.setScalar(lerp(0.96, 0.44, smooth(k, 0.15, 1)));
      if (k >= 1) this.land(r);
    }
  }
  land(r) { this.rides = this.rides.filter((one) => one !== r); r.bag.dispose(); const p = this.planes[r.gate]; p.gulp(r.size); if (!p.on) setTimeout(() => p.on || p.setOpen(false), 500); r.onLand?.(r); }
  inScan(route, s) { const p = route.at(s, this.p); return Math.abs(p.z - PLAN.line) < 0.4 && Math.abs(p.x - this.world.scan.x) < 1.25; }

  step(dt, original) {
    const w = this.world; for (const r of [...this.rides]) this.stepRide(r, dt, original);
    const going = this.rides.some((r) => r.stage === "roll") && !(this.paused && !this.rides.some((r) => r.done)); this.rush = near(this.rush, going ? 1 : 0, going ? 3 : 1.6, dt); w.scanning = near(w.scanning, this.rides.some((r) => r.scan && r.stage === "roll") ? 1 : 0, 12, dt);
    const stop = this.paused && this.rides.length > 0 ? 0 : 1; this.crawl = near(this.crawl ?? 1, stop, 5, dt); w.mainBelt.speed = (1.15 + this.rush * 5.5) * this.crawl; w.mainBelt.run(dt);
    this.gates.forEach((g, i) => { const b = w.spurs[i].belt, on = this.planes[i].on && this.planes[i].open; b.speed = near(b.speed, on ? 1.5 + this.rush * 2 : 0, on ? 1.6 : 3, dt); b.run(dt); const a = this.arms[i]; a.busy = Math.max(0, a.busy - dt); a.mesh.rotation.x = a.turn.step(dt); });
    // flights: anything thrown through the air
    for (const f of [...this.flights]) { f.t = Math.min(1, f.t + dt / f.time); const k = smooth(f.t), to = f.to(); f.bag.position.lerpVectors(f.from, to, k); f.bag.position.y += Math.sin(f.t * Math.PI) * f.high; f.bag.rotation.set(0, 0, -Math.PI * 2 * f.spin * k); f.bag.scale.setScalar(lerp(f.size[0], f.size[1], k)); f.bag.step?.(dt); if (f.t >= 1) { this.flights = this.flights.filter((one) => one !== f); f.done?.(); } }
    this.stepOthers(dt); return this;
  }
  stepOthers(dt) {
    const w = this.world, p = this.p, len = w.main.len, speed = calm ? 0 : (1.15 + this.rush * 2.2) * this.crawl; this.pool.start(); let first = Infinity; for (const b of this.other) if (b.spur < 0) first = Math.min(first, b.s);
    for (const b of this.other) {
      let x, y, z, yaw, tilt = 0; const h = b.size;
      if (b.spur < 0) {
        const before = b.s; b.s += speed * dt; if (b.s > len) { b.s = Math.min(first, 0) - 3 - this.rand() * 3; b.dice = this.rand(); }
        const i = this.world.junction.findIndex((j) => before < j && b.s >= j); if (i >= 0 && b.dice < 0.22 + i * 0.16) { const q = this.other.filter((o) => o.spur === i).length; if (q < (this.planes[i].on ? 2 : 3) && !this.rides.some((r) => r.gate === i && r.stage !== "wait")) { b.spur = i; b.s = -0.45; b.lat.x = -0.3; b.lat.to = 0; } }
        w.main.at(Math.max(-9, b.s), p); if (b.s < 0) { p.x = PLAN.join.x; p.z = 21 - b.s; p.tx = 0; p.tz = -1; p.y = 0.9; }
        let push = 0; for (const r of this.rides) if (r.stage === "roll" && r.bag.visible) { const d = Math.hypot(r.bag.position.x - p.x, r.bag.position.z - p.z); if (d < 1.75) push = Math.max(push, 1 - d / 1.75); }
        if (push && !b.hit) { b.hit = true; b.hop.kick(5 + 3 * this.rand()); b.roll.kick((this.rand() - 0.5) * 11); } if (!push) b.hit = false; b.lat.to = push ? b.side * 0.72 : 0;
        const l = b.lat.step(dt); x = p.x - p.tz * l; z = p.z + p.tx * l; y = p.y; yaw = Math.sin(Math.atan2(-p.tz, p.tx)) * 0.95 + b.yaw * 0.5;
        const sx = x - w.scan.x; if (Math.abs(z - PLAN.line) < 0.8 && Math.abs(sx) < 1.2) tilt = 0;
      } else {
        const path = w.spurs[b.spur].path, on = this.planes[b.spur].on && this.planes[b.spur].open; let lead = path.len + 0.15; for (const o of this.other) if (o !== b && o.spur === b.spur && o.s > b.s && o.s < 90) lead = Math.min(lead, o.s - (on ? 0.95 : 0.56));
        const go = w.spurs[b.spur].belt.speed + (b.s < 0 ? 1.2 : 0); if (b.air === undefined) { const was = b.s; b.s = Math.max(b.s, Math.min(lead, b.s + (calm ? 0 : go) * dt)); if (!on && b.s >= lead - 0.01 && was < lead - 0.02) { b.hop.kick(2.2); b.roll.kick(b.side * 3); } }
        path.at(b.s, p); if (b.s < 0) { p.z = PLAN.line - 0.6 - b.s; p.x = this.gates[b.spur].x; } x = p.x + b.lat.step(dt) + (on ? 0 : b.side * 0.06); y = p.y; z = p.z; yaw = 0.75 + b.yaw;
        const arm = this.arms[b.spur]; if (on && b.air === undefined && b.s >= path.len + 0.1 && arm.busy <= 0) { b.air = -0.12; arm.busy = 1.1; arm.turn.to = -1.05; setTimeout(() => { arm.turn.to = 0; }, 260); }
        if (b.air !== undefined) { b.air += dt / 0.55; const k = clamp(b.air), full = this.planes[b.spur].full; z = lerp(this.trayZ + 0.35, PLAN.gates.nose - 0.9, k); y = lerp(0.95, HOLD.floor * full + 0.1, k) + 4 * 1.35 * full * k * (1 - k); this.pool.put(b.kind, b.color, x, y + h * 0.35, z, -Math.PI * 2 * k, yaw * (1 - k), 0, h * lerp(1, 0.5, k)); if (k >= 1) { this.planes[b.spur].bob.kick(-0.5); delete b.air; b.spur = -1; b.s = Math.min(first, 0) - 3 - this.rand() * 4; b.dice = this.rand(); } continue; }
        if (b.s >= path.len - 0.1) y = 0.95;
      }
      const hop = Math.max(0, b.hop.step(dt)); this.pool.put(b.kind, b.color, x, y + 0.36 * h + hop * 0.5, z, 0, yaw, b.roll.step(dt) * 0.12 + tilt, h);
    }
    this.pool.end();
  }
}

/* ---- your bags in each friend's plane, stacked so the height is how full it is */

export class Cargo {
  constructor(scene, planes) { this.pool = new Pool(scene, 80, { cast: false }); this.planes = planes; this.items = planes.map(() => new Map()); this.glow = null; this.t = 0; }
  sync(held) { // held(friend id) gives [{ name, size, fresh }]
    this.planes.forEach((p, i) => {
      const list = held(p.friend.id), gives = p.friend.gives, W = HOLD.w - 0.12, H = HOLD.h - 0.06, cols = [0, 0], seen = new Set();
      for (const one of [...list].sort((a, b) => (a.fresh ? 1 : 0) - (b.fresh ? 1 : 0))) {
        let h = Math.max(0.15, one.size / gives * H * 2), w = W / 2, c = cols[0] <= cols[1] ? 0 : 1, x = (c - 0.5) * W / 2, y = cols[c]; if (h > H * 0.62) { h /= 2; w = W; x = 0; y = Math.max(...cols); cols[0] = cols[1] = y + h; } else cols[c] += h;
        seen.add(one.name); const was = this.items[i].get(one.name); if (was) Object.assign(was, { x, y, w, h }); else this.items[i].set(one.name, { x, y, w, h, look: lookOf(one.name, one.size), drop: new Spring(calm || !one.fresh ? 0 : 0.5, 200, 11), size: new Spring(1, 260, 12) }); if (!was && one.fresh) { const it = this.items[i].get(one.name); it.drop.to = 0; it.size.kick(-6); }
      }
      for (const name of this.items[i].keys()) if (!seen.has(name)) this.items[i].delete(name);
    });
  }
  step(dt) {
    this.t += dt; this.pool.start();
    this.planes.forEach((p, i) => { p.rock.updateWorldMatrix(true, false); const dim = 0.3 + 0.7 * p.power, c = this.c ??= new THREE.Color(); for (const [name, it] of this.items[i]) { const q = it.size.step(dt), wig = this.glow === name && !calm ? Math.sin(this.t * 9) * 0.09 : 0; c.set(it.look.color).multiplyScalar(dim); this.pool.under(p.rock.matrixWorld).put(it.look.kind, c, it.x, HOLD.floor + it.y + it.h * q / 2 + 0.02 + Math.max(0, it.drop.step(dt)), HOLD.z - 0.33, 0, 0, wig, it.w * 0.97, it.h * q / 0.76, 1.3); } }); this.pool.end();
  }
}
