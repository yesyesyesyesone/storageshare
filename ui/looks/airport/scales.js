// Your computer, at check-in: every drive is a pile of bags on a big scale. The dial says how full it is.
import * as THREE from "three";
import { INK, BAGS, FONT, Parts, print, fit, Spring, seeded, clamp, calm, smooth } from "./kit.js";
import { Pool } from "./bags.js";

const FROM = 2.0, TO = -2.0; // needle at empty and at full
export class Scales {
  constructor(scene, places) {
    this.pool = new Pool(scene, 230); this.t = 0; this.all = places.map(({ x, z, w }, i) => {
      const big = i === 0, r = big ? 1.62 : 1.28, g = new THREE.Group(), p = new Parts(); g.position.set(x, 0, z); scene.add(g); const back = -2.0, up = big ? 5.35 : 4.3;
      p.box(w, 0.34, 4.2, INK.navy, [0, 0.17, 0], { r: 0.12 }).box(w - 0.3, 0.16, 3.9, INK.steel, [0, 0.42, 0], { r: 0.06 });
      p.box(0.9, up - 0.6, 0.6, i ? INK.sky2 : INK.tomato, [0, (up - 0.6) / 2, back - 0.35], { r: 0.16 }).cyl(r + 0.24, r + 0.24, 0.5, i ? INK.sky2 : INK.tomato, [0, up, back - 0.2], { turn: [Math.PI / 2, 0, 0], seg: 56 }).ring(r + 0.1, 0.12, INK.yellow, [0, up, back + 0.06]); g.add(p.mesh());
      const face = print(r * 2, r * 2, (c, W, H, left, name) => { c.translate(W / 2, H / 2); c.fillStyle = INK.cream; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); const a = (k) => -(FROM + (TO - FROM) * k) - Math.PI / 2; c.lineWidth = 0.24; c.strokeStyle = INK.sky; c.beginPath(); c.arc(0, 0, r * 0.8, a(0), a(0.72)); c.stroke(); c.strokeStyle = INK.yellow; c.beginPath(); c.arc(0, 0, r * 0.8, a(0.72), a(0.9)); c.stroke(); c.strokeStyle = INK.tomato; c.beginPath(); c.arc(0, 0, r * 0.8, a(0.9), a(1)); c.stroke();
        c.strokeStyle = INK.navy; for (let k = 0; k <= 20; k++) { const w2 = a(k / 20); c.lineWidth = k % 5 ? 0.022 : 0.05; c.beginPath(); c.moveTo(Math.cos(w2) * r * 0.9, Math.sin(w2) * r * 0.9); c.lineTo(Math.cos(w2) * r * (k % 5 ? 0.8 : 0.7), Math.sin(w2) * r * (k % 5 ? 0.8 : 0.7)); c.stroke(); }
        c.fillStyle = INK.navy; c.textAlign = "center"; c.textBaseline = "middle"; fit(c, left, 0.52, r * 1.12); c.fillText(left, 0, r * 0.45); fit(c, "left", 0.45, r, 500); c.fillText("left", 0, r * 0.73); }, { dpi: 130, clear: true });
      face.position.set(0, up, back + 0.07); g.add(face);
      const n = new Parts(); n.box(0.11, r * 0.92, 0.06, INK.tomato, [0, r * 0.32, 0], { r: 0.03 }).cyl(0.17, 0.17, 0.12, INK.navy, [0, 0, 0], { turn: [Math.PI / 2, 0, 0] }); const needle = n.mesh(); needle.position.set(0, up, back + 0.15); g.add(needle);
      const plaque = print(w - 1.7, 0.62, (c, W, H, name) => { c.fillStyle = INK.cream; c.beginPath(); c.roundRect(0, 0, W, H, 0.12); c.fill(); c.fillStyle = INK.navy; c.textAlign = "center"; c.textBaseline = "middle"; fit(c, name, 0.5, W - 0.2); c.fillText(name, W / 2, H / 2 + 0.02); }, { dpi: 120, clear: true }); plaque.position.set(0, 0.36, 2.13); plaque.rotation.x = -0.35; g.add(plaque);
      return { x, z, w, big, face, plaque, needle, turn: new Spring(FROM, big ? 60 : 45, big ? 4 : 6), bags: this.pile(big, w, i), shake: new Spring(0, 160, 6), sway: new Spring(0, 30, 2), at: new THREE.Vector3(x, up, z + back) };
    });
  }
  pile(big, w, i) {
    const r = seeded(big ? 12 : 5), list = [];
    if (big) { // a mountain
      const n = 74, R = w * 0.45; for (let k = 0; k < n; k++) { const f = 1 - k / (n - 1), rad = R * Math.sqrt(f) * (0.94 + r() * 0.1), a = k * 2.39996 + r() * 0.3, x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.68, up = 3.25 * (1 - (rad / R) ** 1.15) + r() * 0.2, size = 1.2 + r() * 0.6, flat = r() < 0.3;
        list.push({ x, y: 0.5 + up + (flat ? 0.18 : 0.33) * size, z: z + 0.1, rx: flat ? Math.PI / 2 - 0.25 * Math.sin(a) : 0.25 * Math.sin(a) - 0.1, ry: flat ? 0 : (r() - 0.5) * 1.1, rz: flat ? r() * 3 : -0.35 * Math.cos(a) * (r() * 0.8 + 0.2) + (r() - 0.5) * 0.3, size, kind: Math.floor(r() * 3), color: BAGS[Math.floor(r() * BAGS.length)], up, k: k / n }); }
      list.push({ x: 0.1, y: 4.18, z: 0.1, rx: 0, ry: 0.2, rz: 0.16, size: 1.15, kind: 0, color: INK.tomato, up: 3.8, k: 1 });
    } else { // neat stacks
      for (let c = 0; c < 3; c++) for (let row = 0; row < 2; row++) { const tall = [5, 6, 4][c] - row; for (let y = 0; y < tall; y++) { const size = 1.22 - y * 0.03; list.push({ x: (c - 1) * 1.32 + (r() - 0.5) * 0.1, y: 0.72 + y * 0.43, z: -0.55 + row * 1.15, rx: Math.PI / 2, ry: 0, rz: (r() - 0.5) * 0.22, size, kind: Math.floor(r() * 3), color: BAGS[Math.floor(r() * BAGS.length)], up: y * 0.4, k: (y + r()) / 7 }); } }
    }
    return list.sort((a, b) => a.up - b.up).map((b, n, all) => ({ ...b, wait: n / all.length, jig: r() * 6.28 }));
  }
  sync(disks) { this.all.forEach((s, i) => { const d = disks[i]; if (!d) return; s.disk = d; s.full = 1 - d.left / d.size; s.over = d.full; s.face.redraw(core.gb(Math.max(0, d.left)), d.name); s.plaque.redraw(d.name); s.turn.to = FROM + (TO - FROM) * (d.full ? 1.015 : s.full * 0.985); }); }
  poke(i, how = 1) { const s = this.all[i]; if (!s) return; s.shake.kick(5 * how); s.turn.kick(-9 * how); }
  step(dt, intro) {
    this.t += dt; this.pool.start();
    for (const s of this.all) {
      const live = calm ? 1 : clamp((intro - 0.55) / 0.5); s.needle.rotation.z = calm || live > 0 ? Math.max(TO * 1.02, s.turn.step(dt)) + (s.over && !calm ? Math.sin(this.t * 43) * 0.012 + Math.sin(this.t * 17) * 0.01 : 0) : FROM; const j = s.shake.step(dt);
      const lean = calm ? 0 : Math.sin(this.t * 1.25 + s.x) * (s.big ? 0.02 : 0.006);
      for (const b of s.bags) {
        let drop = 0, turn = 0; if (!calm && intro < 2.4) { const t = intro - 0.15 - b.wait * 0.85, fall = 0.42; if (t < 0) continue; if (t < fall) { const k = t / fall; drop = (1 - k * k) * 9; turn = (1 - k) * 2; } else { const u = (t - fall) / 0.3; if (u < 1) drop = Math.sin(u * Math.PI) * 0.28 * (1 - u); } }
        const hop = Math.abs(j) > 0.002 ? Math.max(0, Math.sin(b.jig + this.t * 24)) * Math.abs(j) * 1.4 : 0; this.pool.put(b.kind, b.color, s.x + b.x + lean * b.up * b.up * 0.5, b.y + drop + hop, s.z + b.z, b.rx + turn, b.ry, b.rz + lean * b.up * 0.6 + j * Math.sin(b.jig) * 0.4, b.size);
      }
    }
    this.pool.end();
  }
}
