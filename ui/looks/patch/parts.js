// Bigger pieces built from the kit: meters, knobs, keys, paper, cartridges, falling things.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { INK, CREAM, YELLOW, TOMATO, DISPLAY, TEXT, Spring, canvas, tex, write, wrap, round, slab, planar, roundRect, plastic, enamel, metal, glassy, clamp, mix, smooth, rnd } from "./kit.js";
import { artFor } from "./art.js";

const shade = (o) => { o.traverse((m) => { if (m.isMesh && !m.userData.flat) m.castShadow = m.receiveShadow = true; }); return o; };
const flat = (geo, mat, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; m.userData.flat = true; m.receiveShadow = true; return m; };
export { shade, flat };

/* ---- a round dial with a needle that has some weight to it */
export class Meter {
  constructor(R, name, px, min, wild) {
    const g = (this.group = new THREE.Group()), S = 512 / (R * 200);
    this.wild = wild; this.angle = new Spring(-0.92, wild ? 130 : 70, wild ? 7 : 8); this.R = R; this.light = 0;
    g.add(new THREE.Mesh(round([[R * 1.13, 0], [R * 1.13, 0.2, 0.09], [R * 1.0, 0.3, 0.07], [R * 0.955, 0.27, 0.02], [R * 0.955, 0.06]], 96), enamel(CREAM)));
    const trim = new THREE.Mesh(round([[R * 0.965, 0.1], [R * 0.965, 0.235, 0.01], [R * 0.925, 0.235, 0.01], [R * 0.91, 0.08]], 96), metal()); g.add(trim);
    const face = canvas(1024, 1024, (c, w) => {
      const k = w / 2; c.translate(k, k); c.scale(k, k);
      const back = c.createRadialGradient(0, 0.55, 0.1, 0, 0.2, 1.2); back.addColorStop(0, "#fff3d6"); back.addColorStop(0.6, "#fbe3b4"); back.addColorStop(1, "#eec27c"); c.fillStyle = back; c.fillRect(-1, -1, 2, 2);
      const piv = 0.34, r = 0.98, arc = (from, to, r0, color, wide) => { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); c.arc(0, piv, r0, -Math.PI / 2 + from, -Math.PI / 2 + to); c.stroke(); };
      arc(-0.92, 0.27, r, INK, 0.018); arc(0.27, 0.92, r - 0.035, TOMATO, 0.09);
      for (let i = 0; i <= 24; i++) { const a = -0.92 + (i / 24) * 1.84, big = i % 4 === 0, red = a > 0.27; c.strokeStyle = red ? TOMATO : INK; c.lineWidth = big ? 0.024 : 0.011; c.beginPath(); const x = Math.sin(a), y = -Math.cos(a), q = r + 0.004, len = big ? 0.13 : 0.075; c.moveTo(x * q, piv + y * q); c.lineTo(x * (q + len * 0.62), piv + y * (q + len * 0.62)); c.stroke(); }
      c.setTransform(1, 0, 0, 1, 0, 0); const u = w / (R * 200); // canvas pixels per design pixel
      write(c, name, w / 2, w * 0.825, { size: px * u, weight: 600, width: w * 0.8 });
    });
    this.face = flat(new THREE.CircleGeometry(R * 0.95, 80), new THREE.MeshStandardMaterial({ color: "#e6d6bf", map: tex(face, { sharp: 8 }), emissiveMap: tex(face), emissive: "#ffdca0", emissiveIntensity: 0, roughness: 0.7 }), 0.075); g.add(this.face);
    const hand = (this.hand = new THREE.Group()); hand.position.set(0, -R * 0.34 * 0.95, 0.15);
    const blade = new THREE.Mesh(slab(0.035, R * 1.13, 0.02, 0.01, 0.005, new THREE.Shape([new THREE.Vector2(-0.022, -R * 0.12), new THREE.Vector2(0.022, -R * 0.12), new THREE.Vector2(0.008, R * 1.03), new THREE.Vector2(-0.008, R * 1.03)])), plastic(TOMATO, { roughness: 0.35 })); hand.add(blade);
    g.add(hand); const hub = new THREE.Mesh(round([[R * 0.2, 0], [R * 0.2, 0.09, 0.05], [0, 0.11]], 40), plastic(INK, { roughness: 0.3 })); hub.position.set(0, -R * 0.34 * 0.95, 0.12); g.add(hub);
    shade(g); this.face.castShadow = trim.castShadow = false;
    const dome = new THREE.SphereGeometry(R * 1.55, 64, 24, 0, Math.PI * 2, 0, Math.asin(0.93 / 1.55)); dome.rotateX(Math.PI / 2); dome.translate(0, 0, -R * 1.55 * Math.cos(Math.asin(0.93 / 1.55)) + 0.2);
    const glass = flat(dome, glassy({ envMapIntensity: 0.55 })); glass.renderOrder = 4; glass.receiveShadow = false; g.add(glass);
  }
  tick(dt, t, calm) {
    if (this.wild && !calm && this.live) { this.angle.v += (Math.sin(t * 47) + Math.sin(t * 71 + 1) + Math.sin(t * 29)) * 14 * dt; if (Math.random() < dt * 1.3) this.angle.v -= 1.6 + Math.random() * 2.2; }
    else if (!calm && this.live) this.angle.v += Math.sin(t * 1.3) * 0.5 * dt;
    this.angle.tick(dt); if (this.angle.x > 0.9) { this.angle.x = 0.9; this.angle.v *= -0.35; } if (this.angle.x < -0.95) { this.angle.x = -0.95; this.angle.v *= -0.3; }
    this.hand.rotation.z = -this.angle.x; this.light += ((this.live ? 1 : 0) - this.light) * Math.min(1, dt * 7); this.face.material.emissiveIntensity = this.light * 0.07;
  }
}

/* ---- the fat glowing button */
export class BigButton {
  constructor(R, words, px) {
    const g = (this.group = new THREE.Group()); this.push = new Spring(0, 520, 20); this.glow = 0; this.lit = 0; this.R = R;
    g.add(new THREE.Mesh(round([[R * 1.3, 0], [R * 1.3, 0.1, 0.06], [R * 1.1, 0.2, 0.05], [R * 1.05, 0.18, 0.02], [R * 1.05, 0]], 80), metal("#efe6f0", { roughness: 0.3 })));
    const cap = (this.cap = new THREE.Group()); g.add(cap);
    const art = (lit) => canvas(1024, 1024, (c, w) => { const gr = c.createRadialGradient(w / 2, w * 0.52, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, "#ffd979"); gr.addColorStop(0.55, "#ffb63d"); gr.addColorStop(0.86, "#ff7a1f"); gr.addColorStop(1, "#e2401a"); c.fillStyle = gr; c.fillRect(0, 0, w, w); write(c, words, w / 2, w / 2, { size: (px * w) / (R * 200), weight: 600, lead: 1.08 }); });
    const map = tex(art(), { sharp: 8 }); this.mat = new THREE.MeshPhysicalMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 });
    cap.add(new THREE.Mesh(round([[R, 0], [R, 0.3, 0.16], [R * 0.6, 0.43, 0.3], [0, 0.46]], 80), this.mat)); shade(g);
    this.halo = flat(new THREE.PlaneGeometry(R * 6.4, R * 6.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 q; uniform float k; void main(){ float d=max(0.,1.-length(q)); gl_FragColor=vec4(vec3(1.,.47,.13)*d*d*k,1.); }" }), 0.02); g.add(this.halo);
  }
  tick(dt, t, calm) {
    this.glow += (this.lit - this.glow) * Math.min(1, dt * 9); const beat = calm ? 0.8 : 0.72 + 0.28 * Math.sin(t * 2.4), p = this.push.tick(dt);
    this.cap.position.z = -p * 0.2; this.mat.emissiveIntensity = this.glow * (0.2 + 0.26 * beat + Math.max(0, p) * 0.35); this.halo.material.uniforms.k.value = this.glow * (0.16 + 0.24 * beat + Math.max(0, p) * 0.5);
  }
}

/* ---- a chunky plastic key with words on it */
export function key(words, w, h, { color = CREAM, ink = INK, size = 18, d = 0.17, lead = 1.02 } = {}) {
  const S = 4, face = canvas(w * S, h * S, (c) => { c.fillStyle = color; c.fillRect(0, 0, w * S, h * S); write(c, words, (w * S) / 2, (h * S) / 2, { size: size * S, color: ink, width: (w - 6) * S, lead }); });
  const g = new THREE.Group(), cap = new THREE.Mesh(slab(w / 100, h / 100, d, 0.09, 0.05), plastic("#ffffff", { map: tex(face, { sharp: 8 }), roughness: 0.34 }));
  const well = flat(new THREE.ShapeGeometry(roundRect(w / 100 + 0.07, h / 100 + 0.07, 0.12)), new THREE.MeshStandardMaterial({ color: "#2f1d52", roughness: 0.9 }), 0.004);
  g.add(well, cap); cap.castShadow = cap.receiveShadow = true;
  const push = new Spring(0, 700, 24);
  return { group: g, cap, push, w, h, tick(dt) { cap.position.z = -push.tick(dt) * d * 0.6; } };
}

/* ---- a knob with ridges, a ring of lights and a counter that rolls */
export function knobShape(R) {
  const s = new THREE.Shape(), n = 18; for (let i = 0; i < n * 10; i++) { const a = (i / (n * 10)) * Math.PI * 2, r = R - 0.02 * (0.5 + 0.5 * Math.cos(a * n)); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s;
}
let ridges;
export class Knob {
  constructor(R, color, lights, place) {
    const g = (this.group = new THREE.Group()), turn = (this.turn = new THREE.Group()); this.R = R; this.lights = lights; this.angle = new Spring(0, 520, 17); this.jolt = new Spring(0, 600, 16); this.fill = new Spring(0, 90, 13); this.used = 0; this.color = color;
    g.add(new THREE.Mesh(round([[R * 1.52, 0], [R * 1.52, 0.055, 0.03], [R * 1.12, 0.055, 0.02], [R * 1.1, 0]], 80), plastic("#46306f", { roughness: 0.36 })));
    ridges ??= slab(R * 2, R * 2, 0.4, 0, 0.045, knobShape(R - 0.045));
    const body = new THREE.Mesh(ridges, plastic(CREAM, { roughness: 0.34 })); body.position.z = 0.04; turn.add(body);
    this.cap = new THREE.Mesh(round([[R * 0.8, 0.4], [R * 0.8, 0.475, 0.03], [R * 0.68, 0.485, 0.03], [0, 0.478]], 64), enamel(color)); turn.add(this.cap);
    const mark = new THREE.Mesh(slab(0.06, R * 0.62, 0.05, 0.03, 0.015), plastic(CREAM, { roughness: 0.3 })); mark.position.set(0, R * 0.56, 0.455); turn.add(mark); g.add(turn); shade(g);
    this.leds = Array.from({ length: 21 }, (_, i) => { const a = this.at(i / 20), p = place(Math.sin(a) * R * 1.32, Math.cos(a) * R * 1.32, 0.055); return lights.add(p, 0.034, "#ffe2a0"); });
  }
  at(k) { return mix(-2.36, 2.36, k); }
  paint(color) { this.color = color; this.cap.material.color.set(color); this.leds.forEach((l, i) => this.lights.paint(l, i > 0 && i * 10 <= this.used ? color : "#ffe2a0")); }
  tick(dt, power) {
    const a = this.angle.tick(dt) + this.jolt.tick(dt) * 0.1; this.turn.rotation.z = -a; const v = this.fill.tick(dt) * power;
    this.leds.forEach((l, i) => this.lights.set(l, i === 0 ? power * 0.5 : clamp((v - i * 10) / 5 + 1) * (i * 10 <= this.used ? 1.25 : 0.85)));
  }
}
export class Counter {
  constructor(size) {
    this.g = new THREE.Group(); this.size = size; this.shown = 0; this.to = 0; this.c = canvas(96 * 4, 38 * 4); this.map = tex(this.c, { sharp: 8 });
    this.g.add(new THREE.Mesh(slab(1.02, 0.44, 0.09, 0.1, 0.03), plastic(CREAM))); shade(this.g); this.g.children[0].castShadow = false; const f = flat(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.4 }), 0.092); this.g.add(f); this.draw(); // a window onto three number wheels
  }
  tick(dt, calm) { if (Math.abs(this.to - this.shown) < 0.01) { if (this.shown !== this.to) { this.shown = this.to; this.draw(); } return; } this.shown = calm ? this.to : this.shown + (this.to - this.shown) * Math.min(1, dt * 13); this.draw(); }
  draw() {
    const c = this.c.getContext("2d"), S = 4, H = 38 * S, w = 17 * S; c.fillStyle = "#33205a"; c.fillRect(0, 0, 96 * S, H);
    c.font = `600 ${this.size * 1.12 * S}px ${TEXT}`; c.textAlign = "center"; c.textBaseline = "middle";
    for (let d = 0; d < 3; d++) {
      const unit = 10 ** (2 - d), v = this.shown / unit, low = Math.floor(v + 1e-6), part = d === 2 ? v - low : clamp((v - low) * unit - unit + 1), x = (6 + d * 18) * S;
      const wheel = c.createLinearGradient(0, 0, 0, H); wheel.addColorStop(0, "#241344"); wheel.addColorStop(0.35, "#5b4294"); wheel.addColorStop(0.65, "#54398a"); wheel.addColorStop(1, "#1f103c"); c.fillStyle = wheel; c.fillRect(x, 0, w, H);
      c.save(); c.beginPath(); c.rect(x, 0, w, H); c.clip(); c.fillStyle = CREAM; for (const n of [0, 1]) { const digit = (low + n) % 10, blank = low + n === 0 && d < 2; if (!blank) c.fillText(digit, x + w / 2, H * (0.53 + n - part)); } c.restore();
    }
    c.fillStyle = CREAM; c.font = `600 ${this.size * S}px ${TEXT}`; c.fillText("GB", 76 * S, H * 0.53); this.map.needsUpdate = true;
  }
}

/* ---- paper that feeds out of a slot */
export class Paper {
  constructor(w, h, draw, { up = false, z = 0.1, lean = 0.16, seed = 0, over = 0, eye = 0, far = 18 } = {}) {
    Object.assign(this, { over, eye, far }); this.w = w; this.h = h; this.up = up; this.z = z; this.lean = lean; this.seed = seed; this.S = 4; this.c = canvas(w * this.S, h * this.S); this.map = tex(this.c, { sharp: 8 }); this.mesh = new THREE.Mesh(); this.redraw(draw);
    this.geo = new THREE.PlaneGeometry(w / 100, h / 100, 6, 26); this.out = 0; this.to = 0; this.wave = new Spring(0, 70, 5); this.rate = 1; this.shift = new Spring(0, 160, 15);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.82, side: THREE.DoubleSide, alphaTest: 0.5 })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.bend(0);
  }
  redraw(draw) { this.pen = draw ?? this.pen; const g = this.c.getContext("2d"), S = this.S; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.scale(S, S); g.fillStyle = "#fffaf0"; g.beginPath(); const tooth = 6, edge = this.up ? 0 : this.h, way = this.up ? 1 : -1; g.moveTo(0, this.h - edge); g.lineTo(0, edge + way * 5); for (let x = 0; x <= this.w; x += tooth) { g.lineTo(x, edge + way * 5); g.lineTo(x + tooth / 2, edge); } g.lineTo(this.w, edge + way * 5); g.lineTo(this.w, this.h - edge); g.fill(); this.pen(g, this.w, this.h); this.map.needsUpdate = true; }
  bend(t) {
    const p = this.geo.attributes.position, L = this.h / 100, w = this.w / 100;
    for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 7), col = i % 7, x = (col / 6 - 0.5) * w, fromTop = (row / 26) * L, lead = this.up ? fromTop : L - fromTop, s = this.out * L - lead + this.shift.x; // s: how far this bit is from the slot
      if (s < 0) { p.setXYZ(i, x, 0, 0.0); continue; }
      const k = s / L, curl = this.lean * k * k + 0.05 * k + this.wave.x * 0.16 * Math.sin(k * 3 + 0.4) + Math.sin(t * 1.4 + k * 3 + this.seed) * 0.012 * k; const z = this.z + curl + this.over * smooth(0, 0.42, s) + (col / 6 - 0.5) ** 2 * 0.12 * k; let X = x + this.wave.x * 0.02 * k, Y = (this.up ? 1 : -1) * s * (1 - 0.06 * k);
      if (this.over) { const at = this.mesh.position, near = 1 - (z + at.z) / this.far; X = (at.x + X) * near - at.x; Y = this.eye + (at.y + Y - this.eye) * near - at.y; } // it leans out over the plugs, but the words stay straight
      p.setXYZ(i, X, Y, z); }
    p.needsUpdate = true; this.geo.computeVertexNormals();
  }
  tick(dt, t, calm) { // printers feed in little steps
    if (this.out !== this.to) { const step = dt * this.rate * (this.to > this.out ? (calm ? 9 : 1.9 * (Math.sin(t * 58) > -0.35 ? 1.5 : 0.05)) : 5); this.out = this.to > this.out ? Math.min(this.to, this.out + step) : Math.max(this.to, this.out - step); if (this.to > this.out) this.wave.v += Math.sin(t * 58) * 0.14; }
    this.wave.tick(dt); this.shift.tick(dt); this.mesh.visible = this.out > 0.002; if (this.mesh.visible) this.bend(calm ? 0 : t);
  }
}

/* ---- a file, as a cartridge */
let shellGeo, bareGeo;
export function cartridge(name, min, bare) {
  shellGeo ??= (() => { const b = slab(0.92, 2.56, 0.17, 0.1, 0.035); const rib = [0, 1, 2, 3].map((i) => { const r = slab(0.56, 0.036, 0.05, 0.018, 0.014); r.translate(0, 1.175 - i * 0.075, 0.155); return r; }); return mergeGeometries([b.toNonIndexed ? (b.index ? b.toNonIndexed() : b) : b, ...rib.map((r) => (r.index ? r.toNonIndexed() : r))]); })();
  bareGeo ??= slab(0.92, 2.56, 0.12, 0.1, 0.035);
  const art = artFor(name), g = new THREE.Group();
  g.add(new THREE.Mesh(bare ? bareGeo : shellGeo, plastic(bare ? "#e9dff7" : art.shell, { roughness: 0.33 })));
  if (!bare) {
    const W = 84, H = 158, S = 4, c = canvas(W * S, H * S, (q) => {
      q.scale(S, S); q.beginPath(); q.roundRect(0, 0, W, H, 7); q.clip(); q.fillStyle = "#fffaf0"; q.fillRect(0, 0, W, H);
      q.save(); q.beginPath(); q.rect(0, 0, W, 90); q.clip(); q.fillStyle = art.paper; q.fillRect(0, 0, W, 90); q.translate(0, 3); q.scale(W / 100, W / 100); art.draw(q); q.restore(); q.fillStyle = art.shell; q.fillRect(0, 90, W, 4);
      write(q, name, W / 2, min > 17 ? 119 : 123, { size: Math.max(16.5, min), width: W - 5, lead: min > 17 ? 0.97 : 1.02, most: 3 });
    });
    const l = flat(new THREE.PlaneGeometry(W / 100, H / 100), new THREE.MeshStandardMaterial({ map: tex(c, { sharp: 8 }), roughness: 0.55, transparent: true }), 0.172); l.position.y = 0.025; g.add(l);
  }
  return shade(g);
}

/* ---- things that come loose and fall: torn paper, thrown out cartridges, punched paper dots */
export class Loose {
  constructor(scene, floorY) {
    this.scene = scene; this.floorY = floorY; this.list = []; const n = (this.max = 260);
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 12), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }), n); this.dots.frustumCulled = false; this.dots.castShadow = true; this.bits = []; this.o = new THREE.Object3D(); for (let i = 0; i < n; i++) this.dots.setColorAt(i, new THREE.Color("#fff")); this.dots.count = 0; this.dots.userData.flat = true; scene.add(this.dots);
  }
  drop(mesh, v, w, g = 26, flutter = 0) { this.list.push({ mesh, v: new THREE.Vector3(...v), w: new THREE.Vector3(...w), g, flutter, t: 0 }); }
  burst(at, colors, n = 210) { const r = Math.random; for (let i = 0; i < n && this.bits.length < this.max; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.6 + Math.PI, s = 5 + r() * 12; this.bits.push({ p: at.clone().add(new THREE.Vector3((r() - 0.5) * 1.6, 0, 0.1)), v: new THREE.Vector3(Math.cos(a) * s * 0.9, Math.sin(a) * s, 1 + r() * 4), a: r() * 6, w: (r() - 0.5) * 16, k: r() * 6, c: new THREE.Color(colors[i % colors.length]) }); } this.bits.forEach((b, i) => this.dots.setColorAt(i, b.c)); this.dots.instanceColor.needsUpdate = true; }
  tick(dt, t) {
    for (const l of this.list) { l.t += dt; l.v.y -= l.g * dt; if (l.flutter) { l.v.x += Math.sin(l.t * 7) * l.flutter * dt; l.v.multiplyScalar(Math.exp(-dt * 1.4)); } l.mesh.position.addScaledVector(l.v, dt); l.mesh.rotation.x += l.w.x * dt; l.mesh.rotation.y += l.w.y * dt; l.mesh.rotation.z += l.w.z * dt; if (l.mesh.position.y < this.floorY) { l.gone = true; this.scene.remove(l.mesh); } }
    this.list = this.list.filter((l) => !l.gone);
    const before = this.bits.length; for (const b of this.bits) { b.v.y -= 13 * dt; b.v.multiplyScalar(Math.exp(-dt * 1.7)); b.v.x += Math.sin(t * 5 + b.k) * 3 * dt; b.p.addScaledVector(b.v, dt); if (b.p.z < 0.12) { b.p.z = 0.12; b.v.z *= -0.3; } b.a += b.w * dt; }
    this.bits = this.bits.filter((b) => b.p.y > this.floorY); this.dots.count = this.bits.length; if (!before) return;
    this.bits.forEach((b, i) => { this.o.position.copy(b.p); this.o.rotation.set(b.a, b.a * 0.7, b.k); this.o.updateMatrix(); this.dots.setMatrixAt(i, this.o.matrix); if (before !== this.bits.length) this.dots.setColorAt(i, b.c); }); this.dots.instanceMatrix.needsUpdate = true; if (before !== this.bits.length) this.dots.instanceColor.needsUpdate = true;
  }
}
