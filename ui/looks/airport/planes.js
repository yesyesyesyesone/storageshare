// One stubby plane per friend. Its whole nose opens like two doors, so you can see your bags inside.
import * as THREE from "three";
import { INK, GROUP, FONT, Parts, paint, print, fit, round, Spring, clamp, near, calm } from "./kit.js";

const N = 3.2, oval = (a, sx, sy, cy) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / N) * sx, cy + Math.sign(s) * Math.abs(s) ** (2 / N) * sy]; };
function loft(rings, { from = 0, to = Math.PI * 2, n = 48, color, caps = false } = {}) { // rings: [z, half width, half height, middle y, color]
  const pos = [], col = [], idx = [], c = new THREE.Color(), m = rings.length;
  for (const r of rings) for (let j = 0; j <= n; j++) { const [x, y] = oval(from + (to - from) * j / n, r[1], r[2], r[3]); pos.push(x, y, r[0]); c.set(typeof r[4] === "function" ? r[4](y) : r[4] ?? color).toArray(col, col.length); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("aBody", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
  if (to - from > 6.2) { const nn = g.attributes.normal; for (let i = 0; i < m; i++) { const a = i * (n + 1), b = a + n; const v = new THREE.Vector3(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize(); nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}
const W = 1.2, H = 1.14, Y = 1.82; // the body
export const HOLD = { w: 1.94, h: 1.84, floor: Y - 0.92, z: -0.12 };

const dark = new THREE.Color(INK.night), warm = new THREE.Color("#ffe3a6"), white = new THREE.Color("#fff");
export class Plane extends THREE.Group {
  constructor(friend) {
    super(); const color = GROUP[friend.color] ?? GROUP.orange, deep = new THREE.Color(color).multiplyScalar(0.78).getStyle(); this.friend = friend;
    this.mat = paint({ roughness: 0.38, envMapIntensity: 0.7 }); this.rock = new THREE.Group(); this.add(this.rock); const add = (o, p = this.rock) => { p.add(o); if (o.isMesh) { o.castShadow = o.receiveShadow = true; } return o; };
    const stripe = (y) => (y > Y - 0.2 && y < Y + 0.12 ? INK.cream : color);
    // body
    const rings = []; for (const [z, k, up] of [[0, 1, 0], [-0.4, 1.01, 0], [-2, 1.01, 0], [-2.7, 0.95, 0.04], [-3.4, 0.76, 0.16], [-4.1, 0.46, 0.36], [-4.5, 0.2, 0.5], [-4.56, 0.02, 0.52]]) rings.push([z, W * k, H * k, Y + up, color]);
    add(new THREE.Mesh(loft(rings), this.mat));
    const b = new Parts();
    // rim around the opening
    const out = new THREE.Shape(), hole = new THREE.Path(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, [x, y] = oval(a, W * 1.045, H * 1.045, 0), [u, v] = oval(-a, HOLD.w / 2, HOLD.h / 2, 0); if (i) { out.lineTo(x, y); hole.lineTo(u, v); } else { out.moveTo(x, y); hole.moveTo(u, v); } } out.holes.push(hole);
    b.slab(out, 0.12, INK.cream, [0, Y, -0.1]);
    // the hump with the pilot's windows
    b.box(1.78, 1.5, 1.7, color, [0, Y + 1.6, -1.22], { r: 0.36 });
    // stubby wing, engines, tail
    b.box(3.66, 0.2, 1.15, color, [0, Y + 0.72, -1.75], { r: 0.1 }).box(3.68, 0.21, 0.2, INK.cream, [0, Y + 0.72, -1.27], { r: 0.09 });
    for (const s of [-1, 1]) { b.cyl(0.33, 0.25, 1.15, deep, [s * 1.5, Y + 0.56, -1.42], { turn: [Math.PI / 2, 0, 0] }).cyl(0.345, 0.345, 0.1, INK.cream, [s * 1.5, Y + 0.56, -0.86], { turn: [Math.PI / 2, 0, 0] }).cyl(0.27, 0.27, 0.05, INK.night, [s * 1.5, Y + 0.56, -0.82], { turn: [Math.PI / 2, 0, 0] });
      b.cyl(0.24, 0.24, 0.2, INK.night, [s * 0.85, 0.24, -1.9], { turn: [0, 0, Math.PI / 2] }).cyl(0.1, 0.1, 0.22, INK.cream, [s * 0.85, 0.24, -1.9], { turn: [0, 0, Math.PI / 2] }).cyl(0.06, 0.06, 0.6, INK.steel, [s * 0.72, 0.55, -1.9]); }
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(1.25, 0); fin.quadraticCurveTo(1.3, 0.9, 1.0, 1.25); fin.quadraticCurveTo(0.6, 1.4, 0.45, 1.1); fin.quadraticCurveTo(0.28, 0.4, 0, 0); b.slab(fin, 0.12, color, [0.06, Y + 0.62, -3.2], { turn: [0, Math.PI / 2, 0] });
    b.box(2.3, 0.13, 0.7, color, [0, Y + 0.75, -4.0], { r: 0.06 }); add(b.mesh(this.mat));
    // name plate over the mouth
    const plate = this.plate = print(2.0, 0.66, (p, w, h, text) => { p.fillStyle = INK.navy; round(p, 0, 0, w, h, 0.14); p.fill(); p.fillStyle = INK.cream; round(p, 0.035, 0.035, w - 0.07, h - 0.07, 0.11); p.fill(); p.fillStyle = INK.navy; p.textAlign = "center"; p.textBaseline = "middle"; fit(p, text, 0.56, w - 0.24); p.fillText(text, w / 2, h / 2 + 0.02); }, { dpi: 150, clear: true });
    plate.redraw(friend.name); plate.position.set(0, Y + 1.42, 0.1); plate.rotation.x = -0.5; this.rock.add(plate);
    // inside
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); const hold = new THREE.BoxGeometry(HOLD.w, HOLD.h, 1.7), hp = hold.attributes.position, hc = []; for (let i = 0; i < hp.count; i++) { const k = hp.getZ(i) > 0 ? 1 : 0.52, t = hp.getY(i) > 0 ? 0.82 : 1; hc.push(k * t, k * t, k * t); } hold.setAttribute("color", new THREE.Float32BufferAttribute(hc, 3)); const room = new THREE.Mesh(hold, this.glow); room.position.set(0, Y, -0.9); this.rock.add(room);
    // two nose doors
    const dome = []; for (const [z, k] of [[0, 1.03], [0.16, 1.0], [0.34, 0.9], [0.47, 0.72], [0.56, 0.45], [0.6, 0.02]]) dome.push([z, W * k, H * k, 0, color]); for (const [z, k] of [[0.52, 0.02], [0.48, 0.42], [0.4, 0.66], [0.28, 0.82], [0.12, 0.91], [0, 0.93]]) dome.push([z, W * k, H * k, 0, INK.cream]); dome.push([0, W * 1.03, H * 1.03, 0, INK.cream]);
    this.doors = [-1, 1].map((s) => { const hinge = new THREE.Group(), m = new THREE.Mesh(loft(dome, s > 0 ? { from: -Math.PI / 2, to: Math.PI / 2, n: 26 } : { from: Math.PI / 2, to: Math.PI * 1.5, n: 26 }), this.doorMat ??= Object.assign(paint({ roughness: 0.38 }), { side: THREE.DoubleSide })); hinge.position.set(s * W, Y, 0.03); m.position.x = -s * W; m.castShadow = true; hinge.add(m); this.rock.add(hinge); return { hinge, s, turn: new Spring(0, s > 0 ? 95 : 120, s > 0 ? 9 : 10) }; });
    // pilot windows with blinds
    this.glass = new THREE.MeshStandardMaterial({ color: "#24497f", roughness: 0.12, envMapIntensity: 1.6, emissive: "#ffd98a", emissiveIntensity: 0 }); this.blinds = [];
    for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), this.glass), frame = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.54), new THREE.MeshStandardMaterial({ color: INK.cream, roughness: 0.6 })), blind = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44).translate(0, -0.22, 0), new THREE.MeshStandardMaterial({ color: "#f3b98a", roughness: 0.7 }));
      g.position.set(s * 0.4, Y + 1.97, -0.355); frame.position.set(s * 0.4, Y + 1.97, -0.362); blind.position.set(s * 0.4, Y + 2.19, -0.348); blind.scale.y = 0.02; this.rock.add(frame, g, blind); this.blinds.push(blind);
      const shine = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), this.look ??= new THREE.MeshBasicMaterial({ color: INK.cream })); shine.position.set(s * 0.4, Y + 1.97, -0.346); this.rock.add(shine); (this.eyes ??= []).push({ m: shine, x: s * 0.4 }); }
    // props
    const blade = new Parts(); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; blade.box(0.15, 0.62, 0.045, INK.navy, [Math.sin(a) * 0.34, Math.cos(a) * 0.34, 0], { r: 0.02, turn: [0, 0, -a] }).box(0.155, 0.12, 0.05, INK.yellow, [Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0], { r: 0.02, turn: [0, 0, -a] }); } blade.ball(0.12, INK.tomato, [0, 0, 0.04]); const pg = blade.geo();
    this.props = [-1, 1].map((s) => { const m = new THREE.Mesh(pg, this.mat); m.position.set(s * 1.5, Y + 0.56, -0.74); m.castShadow = true; this.rock.add(m); const blur = new THREE.Mesh(new THREE.CircleGeometry(0.66, 32), this.blur ??= new THREE.MeshBasicMaterial({ color: "#dff1fa", transparent: true, opacity: 0, depthWrite: false })); blur.position.set(s * 1.5, Y + 0.56, -0.7); this.rock.add(blur); return m; });
    // lights on the wing tips and the roof
    this.lamps = [[-1.86, Y + 0.72, -1.4, INK.tomato], [1.86, Y + 0.72, -1.4, "#38c172"], [0, Y + 2.4, -1.3, INK.tomato]].map(([x, y, z, c]) => { const on = new THREE.Color(c), m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: on })); m.position.set(x, y, z); this.rock.add(m); return { m, on, off: on.clone().multiplyScalar(0.2) }; });
    this.power = friend.on ? 1 : 0; this.on = friend.on; this.spin = this.on ? 1 : 0; this.bob = new Spring(0, 150, 8); this.tilt = new Spring(0, 120, 7); this.nod = new Spring(0, 120, 7); this.t = Math.random() * 9; this.full = 1; this.setOpen(this.on, true); this.watch = 0;
  }
  setOpen(open, now) { this.open = open; for (const d of this.doors) { d.turn.to = open ? 1 : 0; if (now) d.turn.set(d.turn.to); } }
  turnTo(on) { this.on = on; if (on) { this.bob.kick(2.4); this.tilt.kick(0.6); } setTimeout(() => { if (this.on === on && !this.away) this.setOpen(on); }, calm ? 0 : on ? 420 : 160); if (!on) setTimeout(() => { this.bob.kick(-2.6); this.nod.kick(-0.5); }, calm ? 0 : 480); }
  gulp(size = 20) { this.bob.kick(-1.5 - size * 0.03); this.nod.kick(0.75); for (const d of this.doors) d.turn.kick(-2.2); }
  hop() { this.bob.kick(2.2); this.tilt.kick(Math.random() < 0.5 ? 0.7 : -0.7); }
  step(dt, mouse) {
    this.t += dt; this.power = near(this.power, this.on ? 1 : 0, this.on ? 2.2 : 3.4, dt); this.spin = near(this.spin, this.on ? this.fast ?? 1 : 0, this.on ? 1.3 : 0.9, dt); const flicker = this.on && this.power < 0.85 && this.power > 0.08 ? (Math.sin(this.t * 47) > -0.1 ? 1 : 0.35) : 1, lit = this.power * flicker;
    const y = this.bob.step(dt), idle = calm ? 0 : this.spin; this.rock.position.y = y * 0.1 + Math.sin(this.t * 1.7) * 0.012 * idle - (1 - this.power) * 0.07; this.rock.position.x = Math.sin(this.t * 31) * 0.006 * idle; this.rock.rotation.z = this.tilt.step(dt) * 0.1; this.rock.rotation.x = this.nod.step(dt) * 0.08 + (1 - this.power) * 0.02;
    for (const d of this.doors) d.hinge.rotation.y = d.s * Math.max(-0.02, d.turn.step(dt)) * 1.72;
    this.props.forEach((p, i) => { p.rotation.z -= dt * (this.spin * 24 + (i ? 0.2 : 0)) * (calm ? 0 : 1); }); this.blur.opacity = calm ? 0 : this.spin * 0.2;
    this.mat.sleep.value = this.doorMat.sleep.value = 0.86 * (1 - this.power); this.glow.color.copy(dark).lerp(warm, lit); this.glass.emissiveIntensity = lit * 0.12;
    for (const b of this.blinds) b.scale.y = clamp(1 - this.power * 1.15, 0.02, 1); const blink = 0.55 + 0.45 * Math.sign(Math.sin(this.t * 3.4)); this.lamps.forEach((l, i) => l.m.material.color.copy(l.off).lerp(l.on, lit * (i === 2 ? blink : 1)));
    this.look.color.copy(dark).lerp(white, this.power); if (mouse) for (const e of this.eyes) { e.m.position.x = near(e.m.position.x, e.x + mouse.x * 0.2, 8, dt); e.m.position.y = near(e.m.position.y, Y + 1.97 + mouse.y * 0.12, 8, dt); e.m.visible = this.power > 0.3; }
    this.scale.setScalar(this.full); this.plate.scale.setScalar(Math.min(1.13, 0.96 / this.full));
  }
}
