// The platform: every file is a parcel, wrapped its own way. A file still on this computer has a twin waiting on a sled.
import { THREE, Kit, clay, chance, clamp, mix, hash, pillow, Spring, calm, tint, RoundedBoxGeometry } from "./kit.js";
import { SPOT, height } from "./land.js";
import { chimney } from "./homes.js";

const PAPERS = [["#e8433a", "#ffe2b0", "#ffd45c"], ["#2f86d6", "#d8f3ff", "#ff7a59"], ["#19a586", "#eafff0", "#ffcf4a"], ["#f2a51f", "#fff2cf", "#c9345c"], ["#ea5f97", "#ffe6ef", "#4a2c86"], ["#7d56c9", "#efe2ff", "#ffca4d"], ["#f3e3c4", "#d6493c", "#1c8c86"], ["#1b7fa0", "#ffd98a", "#ef5a45"]];
const memo = new Map(), given = new Map(); // each new name gets the next paper on the shelf, so no two look alike
function paper(name) { // wrapping paper, printed
  if (!given.has(name)) given.set(name, given.size); const n = given.get(name), r = chance(hash(name)), ink = PAPERS[(n * 3 + 1) % PAPERS.length], kind = (n * 2 + 1) % 5, key = `${(n * 3 + 1) % PAPERS.length}-${kind}`; if (memo.has(key)) return { map: memo.get(key), ink, r };
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = ink[0]; g.fillRect(0, 0, 128, 128); g.fillStyle = g.strokeStyle = ink[1];
  if (kind === 0) for (let i = -4; i < 5; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 14, 0); g.lineTo(i * 32 + 142, 128); g.lineTo(i * 32 + 128, 128); g.fill(); }
  if (kind === 1) for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.arc(x * 32 + (y % 2) * 16, y * 32 + 16, 7.5, 0, 7); g.fill(); }
  if (kind === 2) { g.globalAlpha = 0.55; for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 6, 0, 13, 128); g.fillRect(0, i * 32 + 6, 128, 13); } }
  if (kind === 3) { g.lineWidth = 4; g.lineCap = "round"; for (const [x, y] of [[32, 32], [96, 32], [64, 80], [0, 80], [128, 80], [32, 124], [96, 124]]) for (let a = 0; a < 3; a++) { const q = (a * Math.PI) / 3; g.beginPath(); g.moveTo(x - Math.cos(q) * 13, y - Math.sin(q) * 13); g.lineTo(x + Math.cos(q) * 13, y + Math.sin(q) * 13); g.stroke(); } }
  if (kind === 4) { g.lineWidth = 9; for (let y = -1; y < 5; y++) { g.beginPath(); for (let x = 0; x <= 8; x++) g[x ? "lineTo" : "moveTo"](x * 16, y * 32 + (x % 2) * 15); g.stroke(); } }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; memo.set(key, map); return { map, ink, r };
}

export class Parcel {
  constructor(ctx, name, size) {
    this.ctx = ctx; this.name = name; const { map, ink, r } = paper(name), s = 0.5 * Math.cbrt(size), w = Math.min(1.5, s * r(1.0, 1.28)), h = s * r(0.72, 1.02), d = Math.min(1.5, s * r(0.85, 1.05)); Object.assign(this, { w, h, d }); this.group = new THREE.Group(); this.mat = clay({ cover: 0.3 }); this.wrap = clay({ map, cover: 0.3 }); this.wrap.u = this.wrap.u;
    const g = new RoundedBoxGeometry(w, h, d, 2, 0.06), n = g.attributes.position.count, uv = g.attributes.uv, p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < n; i++) { const ax = Math.abs(m.getX(i)), ay = Math.abs(m.getY(i)); uv.setXY(i, (ax > 0.7 ? p.getZ(i) : p.getX(i)) * 1.25, (ay > 0.7 ? p.getZ(i) : p.getY(i)) * 1.25); } g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(n).fill(0.2), 1));
    const box = new THREE.Mesh(g, this.wrap); box.position.y = h / 2; box.castShadow = box.receiveShadow = true; const k = new Kit(), rib = ink[2]; k.box(0.17, h + 0.03, d + 0.03, rib, w * 0.06, h / 2, 0, { r: 0.03, glow: 0.25 }).box(w + 0.03, h + 0.03, 0.17, rib, 0, h / 2, 0, { r: 0.03, glow: 0.25 });
    for (const q of [-1, 1]) k.add(new THREE.TorusGeometry(0.15, 0.06, 7, 14), rib, [w * 0.06 + q * 0.17, h + 0.13, 0], [0.5, q * 0.5, q * 0.35], [1.25, 0.85, 1], 0.25); k.ball(0.085, rib, w * 0.06, h + 0.1, 0.02, { glow: 0.25, seg: 1 });
    this.body = new THREE.Group(); this.body.add(box, k.mesh(this.mat)); this.group.add(this.body); this.group.rotation.y = r(-0.22, 0.22); this.squash = new Spring(1, 280, 11); this.hop = new Spring(0, 130, 9); this.tilt = new Spring(0, 160, 7); this.snow = r(0.05, 0.25); ctx.scene.add(this.group);
  }
  shed() { if (this.snow > 0.25) { const p = this.group.position; this.ctx.puffs.burst(p.x, p.y + this.h, p.z, 9, { speed: 1.5, size: 0.11 }); } this.snow = 0; }
  frame(dt) { const s = this.squash.tick(dt), y = this.hop.tick(dt); this.tilt.tick(dt); this.body.position.y = Math.max(0, y); this.body.scale.set(1 + (1 - s) * 0.5, s, 1 + (1 - s) * 0.5); this.body.rotation.z = this.tilt.at * 0.12; this.snow = Math.min(0.72, this.snow + dt * 0.009); this.mat.u.uCover.value = this.snow * 0.55; this.wrap.u.uCover.value = this.snow; }
  gone() { this.ctx.scene.remove(this.group); }
}

const slotAt = (i) => i < 7 ? { x: -16.1 + i * 1.86, z: i % 2 ? 13.0 : 10.35 } : { x: -15.2 + ((i - 7) % 7) * 1.86, z: 9.0 };
export class Station {
  constructor(ctx) {
    this.ctx = ctx; const p = SPOT.platform, k = new Kit(), top = (this.top = p.y + 0.42), left = p.x - p.w / 2, plan = ctx.land.plan;
    k.box(p.w, 0.36, p.d, 0x94605c, p.x, p.y + 0.12, p.z, { r: 0.08 }); for (let i = 0, n = 26; i < n; i++) k.box(p.w / n - 0.03, 0.13, p.d + 0.24, i % 3 ? 0xb9784c : 0xa86a44, left + (p.w / n) * (i + 0.5), top - 0.07, p.z, { r: 0.025 });
    // lanterns along the edge
    for (const x of [left + 0.5, p.x - 1.9, p.x + 3.1, p.x + p.w / 2 - 0.35]) { const z = p.z - p.d / 2 + 0.05; k.tube(0.05, 0.08, 1.9, 0x3a2b3c, x, top + 0.95, z, { seg: 8 }).box(0.34, 0.4, 0.34, 0xffb650, x, top + 2.02, z, { r: 0.05, glow: 4 }).add(new THREE.ConeGeometry(0.34, 0.24, 6), 0x3a2b3c, [x, top + 2.33, z]).ball(1, 0xe4f1ff, x, top + 2.42, z, { size: [0.27, 0.1, 0.27], seg: 1 }); ctx.lamps.add(x, z + 0.6, 4.2, 0xffa040, 0.85); }
    // the station house, behind the track
    const sx = -16.4, sz = 3.6, y = height(sx, sz) - 0.05; k.box(3.9, 1.75, 1.9, 0x2c8f8a, sx, y + 0.85, sz).box(4.0, 0.14, 2.0, 0xfff0d2, sx, y + 1.72, sz, { r: 0.04 }).box(4.05, 0.2, 2.05, 0x8d7486, sx, y + 0.06, sz); for (const q of [-1.35, 1.35]) k.box(0.86, 0.72, 0.1, 0xfff0d2, sx + q, y + 0.98, sz + 0.95, { r: 0.03 }).box(0.7, 0.56, 0.12, 0xffab4d, sx + q, y + 0.98, sz + 0.96, { r: 0.02, glow: 2.8 }).box(0.05, 0.56, 0.14, 0xfff0d2, sx + q, y + 0.98, sz + 0.96, { r: 0 }); k.box(0.8, 1.15, 0.12, 0xd8402f, sx, y + 0.66, sz + 0.96, { r: 0.04 }).box(0.3, 0.3, 0.14, 0xffc46a, sx, y + 0.95, sz + 0.97, { r: 0.03, glow: 3 });
    for (const q of [1, -1]) { const a = 0.62 * q; k.add(new THREE.BoxGeometry(4.4, 0.12, 1.45), 0xa8382f, [sx, y + 2.14, sz + q * 0.56], [a, 0, 0]); pillow(k, 4.45, 1.45, 0.27, 5 + q, [sx, y + 2.2, sz + q * 0.58], q > 0 ? [a, 0, 0] : [0.62, Math.PI, 0]); } k.gable(1.9, 0.85, 3.8, 0x2c8f8a, sx, y + 1.75, sz, { turn: [0, Math.PI / 2, 0] });
    k.box(0.95, 0.95, 0.95, 0xfff0d2, sx, y + 2.55, sz + 0.2, { r: 0.05 }).tube(0.36, 0.36, 0.08, 0xd8402f, sx, y + 2.6, sz + 0.7, { seg: 20, turn: [Math.PI / 2, 0, 0] }).tube(0.3, 0.3, 0.1, 0xffedbb, sx, y + 2.6, sz + 0.71, { seg: 20, turn: [Math.PI / 2, 0, 0], glow: 1.5 }).box(0.04, 0.22, 0.12, 0x3a2030, sx, y + 2.69, sz + 0.72, { r: 0 }).box(0.17, 0.04, 0.12, 0x3a2030, sx + 0.07, y + 2.6, sz + 0.72, { r: 0 }).add(new THREE.ConeGeometry(0.86, 0.8, 4).rotateY(Math.PI / 4), 0xe4f1ff, [sx, y + 3.42, sz + 0.2]); chimney(k, sx - 1.4, y + 1.9, sz - 0.1, 0.9); ctx.lamps.add(sx, sz + 1.5, 3.6, 0xffa040, 0.95); plan.spot(sx, sz, 3.2, 0.5);
    plan.spot(p.x, p.z + 0.5, 8.8, 0.35, 0.42); this.mesh = k.mesh(clay({ cover: 0.16 })); ctx.scene.add(this.mesh); this.pipe = new THREE.Vector3(sx - 1.4, y + 2.95, sz - 0.1);
    this.items = new Map(); this.taken = []; this.hops = []; this.at = null; this.busy = null;
  }
  frame(dt, time, wake) {
    if (wake > 0.9 && (this.next = (this.next ?? 0) - dt) < 0) { this.next = calm ? 1.4 : 0.6; const p = this.pipe; this.ctx.puffs.puff(p.x, p.y, p.z, { v: [0.3, 0.8, 0], size: 0.14, grow: 0.32, life: 2.3, rise: 0.3, drag: 0.7 }); }
    for (const one of this.items.values()) { one.parcel.frame(dt); if (one.twin) this.sled(one, dt); }
    if (!calm && (this.fidget = (this.fidget ?? 3) - dt) < 0) { this.fidget = 2 + Math.random() * 3; const all = [...this.items.values()], one = all[Math.floor(Math.random() * all.length)]; if (one && one !== this.at) one.parcel.tilt.kick(3 * (Math.random() < 0.5 ? -1 : 1)); }
    this.hops = this.hops.filter((h) => { h.t += dt / h.time; if (h.t < 0) return true; const t = clamp(h.t), a = h.from.isVector3 ? h.from : h.from(), b = h.to.isVector3 ? h.to : h.to(), g = h.parcel.group; g.visible = true; g.position.set(mix(a.x, b.x, t), mix(a.y, b.y, t) + 4 * h.high * t * (1 - t), mix(a.z, b.z, t)); g.rotation.z = Math.sin(t * Math.PI) * (h.spin ?? 0.5); g.scale.setScalar(mix(1, h.shrink ?? 1, t * t * t)); if (t >= 1) { g.rotation.z = 0; h.done?.(); return false; } return true; });
  }
  hop(parcel, from, to, { time = 0.55, high = 2, wait = 0, done, spin, shrink } = {}) { if (calm) { const b = to.isVector3 ? to : to(); parcel.group.position.copy(b); parcel.group.visible = true; done?.(); return; } if (!from.isVector3 || wait) { const a = from.isVector3 ? from : from(); parcel.group.position.copy(a); } this.hops.push({ parcel, from, to, t: -wait / time, time, high, done, spin, shrink }); }

  slot() { let i = 0; while (this.taken[i]) i++; return i; }
  // line the platform up with core. Returns the parcels that are new.
  sync(now) {
    const { core } = this.ctx, s = core.sending(), files = core.files(), list = s ? [...files, { name: s.name, size: s.size, original: true, sending: true, with: s.both }] : files;
    for (const [name, one] of this.items) if (!list.some((f) => f.name === name)) { one.parcel.gone(); this.taken[one.slot] = null; this.ctx.words.drop(one.hit); this.ctx.words.drop(one.tag); this.items.delete(name); }
    for (const f of list) {
      let one = this.items.get(f.name);
      if (!one) {
        let slot = this.slot(); if (slot > 6) { // the oldest one makes room by hopping to the back
          const old = [...this.items.values()].find((o) => o.slot < 7 && !o.twin && !o.file.sending); if (old) { this.taken[slot] = old; const free = old.slot; old.slot = slot; const at = slotAt(slot); this.hop(old.parcel, old.parcel.group.position.clone(), new THREE.Vector3(at.x, this.top, at.z), { high: 1.6 }); old.at.set(at.x, this.top, at.z); old.tag.wanted = false; old.hit.at.set(at.x, this.top + 0.5, at.z); old.hit.px = null; slot = free; } }
        const at = slotAt(slot), parcel = new Parcel(this.ctx, f.name, f.size), pos = new THREE.Vector3(at.x, this.top, at.z); parcel.group.position.copy(pos); one = { file: f, slot, parcel, at: pos }; this.taken[slot] = one; this.items.set(f.name, one);
        one.tag = this.ctx.words.sign({ at: new THREE.Vector3(at.x, this.top + 0.2, at.z + parcel.d / 2 + 0.34), text: f.name, kind: "paper", posts: false, snow: false, cls: "tag" });
        one.hit = this.ctx.words.hit({ at: new THREE.Vector3(at.x, this.top + parcel.h * 0.5 - 0.3, at.z + 0.1), w: Math.max(2, parcel.w + 0.4), h: parcel.h + 1.75, label: f.name, enter: () => this.enter(one), leave: () => this.leave(one), click: () => this.ctx.openFile(one.file.name) });
        if (!now && !calm) { one.tag.wanted = false; parcel.group.position.y += 11; this.hop(parcel, parcel.group.position.clone(), pos, { time: 0.36, high: 0, spin: 0.2, done: () => { parcel.squash.kick(-9); this.ctx.puffs.burst(pos.x, pos.y + 0.1, pos.z + 0.4, 14, { speed: 2.4, size: 0.15 }); one.tag.wanted = true; } }); }
      }
      one.file = f; one.hit.el.setAttribute("aria-label", `${f.name}, ${core.gb(f.size)}${f.sending ? ", sending" : `, with ${core.names(f.with.map((id) => core.friend(id).name))}`}`); one.tag.say(f.name, f.sending ? "Sending" : "");
      if (f.original && !f.sending && !one.twin) this.addTwin(one, now);
      if (!f.original && one.twin && !one.twin.leaving) this.sendOff(one);
    }
    const latest = [...this.items.values()].filter((o) => o.twin && !o.twin.leaving).pop(); for (const o of this.items.values()) if (o.twin) o.twin.sign.wanted = o === latest;
  }
  enter(one) { if (this.at === one) return; this.at = one; const f = one.file, { core, strings, info } = this.ctx, p = one.parcel; p.hop.kick(calm ? 0 : 4.5); p.tilt.kick(2.5); p.shed(); const who = f.with.map((id) => core.friend(id)); strings.show(p.group.position.clone().add(new THREE.Vector3(0, p.h + 0.2, 0)), who.map((w) => ({ to: this.ctx.house(w.id).roofTop(), color: tint(w.color) }))); who.forEach((w) => { this.ctx.house(w.id).wave(true); this.ctx.names.get(w.id).lift.to = 2.6; });
    info.show(new THREE.Vector3(clamp(one.at.x, -14.2, -4), this.top + p.h + 1.35, one.at.z), f.sending ? `${core.gb(f.size)}, on its way to ${core.names(who.map((w) => w.name))}` : `${core.gb(f.size)} with ${core.names(who.map((w) => (w.on ? w.name : `${w.name} (off)`)))}`, f.stuck ? "Can't open until one of them is on" : f.original ? "Still on this computer too" : f.here ? "Kept on this computer too" : ""); }
  leave(one) { if (this.at !== one) return; this.at = null; for (const id of one.file.with) { this.ctx.house(id).hold = false; this.ctx.names.get(id).lift.to = 0; } this.ctx.strings.hide(); this.ctx.info.hide(); }

  addTwin(one, now) { // the copy that's still on your computer, on a sled
    const g = new THREE.Group(), k = new Kit(), p = one.parcel; k.box(1.35, 0.09, 1.0, 0xd8402f, 0, 0.32, 0, { r: 0.04 }); for (const z of [-0.4, 0.4]) { k.box(1.55, 0.08, 0.09, 0xffc24d, 0, 0.06, z, { r: 0.03 }); k.add(new THREE.TorusGeometry(0.17, 0.045, 6, 10, Math.PI), 0xffc24d, [0.77, 0.23, z], [0, 0, -Math.PI / 2]); for (const x of [-0.45, 0.45]) k.box(0.07, 0.26, 0.07, 0xffc24d, x, 0.19, z, { r: 0.02 }); }
    const twin = new Parcel(this.ctx, one.file.name, one.file.size); g.add(k.mesh(clay({ cover: 0.2 }))); this.ctx.scene.add(g); twin.group.scale.setScalar(Math.min(1, 1.25 / twin.w)); const x = clamp(one.at.x, -13.4, -5), z = 15.6, y = height(x, z); g.position.set(x, y, z); one.twin = { g, twin, x, z, y, v: 0, off: now ? 0 : 1, leaving: false }; twin.group.position.set(x, y + 0.36, z);
    const click = () => this.ctx.core.deleteOriginal(one.file.name); one.twin.hit = this.ctx.words.hit({ at: new THREE.Vector3(x, y + 0.7, z), w: 1.7, h: 1.6, label: `Delete original, ${one.file.name}`, click, enter: () => { twin.tilt.kick(3); this.ctx.info.show(new THREE.Vector3(x, y + 2.3, z), `${one.file.name} is safe with 2 friends`, `Delete your copy to free up ${this.ctx.core.gb(one.file.size)}`); }, leave: () => this.ctx.info.hide() });
    one.twin.sign = this.ctx.words.sign({ at: new THREE.Vector3(x, y + 0.35, z + 1.45), text: "Delete original", kind: "amber", click, label: `Delete original, ${one.file.name}` });
  }
  sled(one, dt) { const t = one.twin; if (t.leaving) { t.v += dt * (t.v < 1 ? 5 : 16); t.x -= t.v * dt; t.y = height(t.x, t.z); if (Math.random() < dt * 40) this.ctx.puffs.puff(t.x + 0.7, t.y + 0.1, t.z + 0.3, { v: [2.5, 1.6 + Math.random() * 1.5, (Math.random() - 0.5) * 2], size: 0.13 + Math.random() * 0.1, life: 0.8, grav: 7 }); this.ctx.snowmap.press(t.x, t.z, 0.5, 0.05); if (t.x < -24 || calm) { this.ctx.scene.remove(t.g); t.twin.gone(); one.twin = null; return; } }
    else if (t.off > 0) t.off = calm ? 0 : Math.max(0, t.off - dt * 2.2); const drop = t.off * t.off * 7; t.g.position.set(t.x, t.y + drop, t.z); t.g.rotation.z = t.leaving ? 0.06 : 0; t.twin.frame(dt); t.twin.group.position.set(t.x, t.y + 0.36 + drop, t.z); }
  sendOff(one) { const t = one.twin; t.leaving = true; t.v = 0.3; t.twin.tilt.kick(-4); this.ctx.words.drop(t.sign); this.ctx.words.drop(t.hit); this.ctx.info.hide(); this.ctx.puffs.burst(t.x + 0.6, t.y + 0.2, t.z, 16, { speed: 2.6, size: 0.18 }); }
}
