// The train. Where it is on the loop is how far along the file is.
import { THREE, Kit, clay, clamp, mix, place, Spring, calm } from "./kit.js";
import { track } from "./land.js";

const GAPS = [0, 2.35, 4.35, 6.85], CAR = 2, SNOW = 0xe4f1ff, a = {}, b = {}; // engine, tender, flat car, coach
export class Train {
  constructor(ctx) {
    this.ctx = ctx; this.root = new THREE.Group(); ctx.scene.add(this.root); this.mat = clay({ cover: 0.45 }); this.offset = GAPS[CAR]; this.home = track.home + this.offset; this.d = this.home; this.v = 0; this.bump = new Spring(0, 220, 9); this.puffed = 0; this.mode = "home"; this.leg = null; this.wheel = 0; this.hoot = 0;
    const e = new Kit(), red = 0xe03c2c, teal = 0x17807f, brass = 0xffc24d, dark = 0x33253f;
    e.box(0.98, 0.2, 2.5, dark, 0, 0.44, 0, { r: 0.05 }).tube(0.47, 0.47, 1.5, red, 0, 0.98, 0.34, { seg: 18, turn: [Math.PI / 2, 0, 0] }).tube(0.5, 0.5, 0.36, dark, 0, 0.98, 1.06, { seg: 18, turn: [Math.PI / 2, 0, 0] }).tube(0.36, 0.36, 0.06, brass, 0, 0.98, 1.25, { seg: 18, turn: [Math.PI / 2, 0, 0] });
    for (const z of [-0.1, 0.42, 0.86]) e.tube(0.485, 0.485, 0.06, brass, 0, 0.98, z, { seg: 18, turn: [Math.PI / 2, 0, 0], glow: 0.12 });
    e.tube(0.2, 0.15, 0.5, dark, 0, 1.6, 0.98, { seg: 12 }).tube(0.27, 0.2, 0.16, brass, 0, 1.88, 0.98, { seg: 12, glow: 0.15 }).ball(0.23, brass, 0, 1.46, 0.36, { glow: 0.15 }).ball(0.13, brass, 0, 1.46, -0.02, { glow: 0.15, seg: 1 });
    e.ball(0.2, 0xffe6a8, 0, 1.12, 1.33, { glow: 7 }).tube(0.24, 0.24, 0.2, brass, 0, 1.12, 1.24, { seg: 14, turn: [Math.PI / 2, 0, 0], glow: 0.2 });
    e.box(1.12, 0.66, 0.92, teal, 0, 0.84, -0.78, { r: 0.05 }).box(1.12, 0.12, 0.92, brass, 0, 1.15, -0.78, { r: 0.03, glow: 0.12 }); for (const x of [-0.48, 0.48]) for (const z of [-0.39, -1.17]) e.box(0.12, 0.6, 0.12, teal, x, 1.42, z, { r: 0.02 }); e.box(0.8, 0.5, 0.6, 0xffb14a, 0, 1.4, -0.78, { r: 0.02, glow: 1.9 }).box(1.32, 0.1, 1.16, red, 0, 1.76, -0.78, { r: 0.04 }).box(1.22, 0.16, 1.04, SNOW, 0, 1.86, -0.78, { r: 0.08, seg: 2 });
    const plow = new THREE.Shape([[-0.62, 0], [0.62, 0], [0, 0.62]].map((p) => new THREE.Vector2(...p))), pg = new THREE.ExtrudeGeometry(plow, { depth: 0.42, bevelEnabled: false }); pg.rotateX(-Math.PI / 2); pg.scale(1, 1, -1); pg.computeVertexNormals(); e.add(pg, red, [0, 0.12, 1.2]);
    const t = new Kit(); t.box(1.02, 0.2, 1.4, dark, 0, 0.44, 0).box(1.08, 0.62, 1.36, teal, 0, 0.82, 0, { r: 0.06 }).box(1.12, 0.08, 1.4, brass, 0, 1.1, 0, { r: 0.03, glow: 0.12 }); for (let i = 0; i < 14; i++) t.box(0.3, 0.26, 0.3, 0x2a1d38, ((i % 4) - 1.5) * 0.24, 1.16 + (i % 3) * 0.05, (Math.floor(i / 4) - 1.5) * 0.32, { r: 0.05, turn: [i, i * 2, 0] });
    const f = new Kit(); f.box(1.16, 0.16, 2.5, 0xa8643c, 0, 0.5, 0, { r: 0.04 }).box(0.96, 0.14, 2.4, dark, 0, 0.38, 0); for (const x of [-0.56, 0.56]) { f.box(0.07, 0.1, 2.5, 0xffc24d, x, 0.74, 0, { r: 0.02 }); for (const z of [-1.18, -0.4, 0.4, 1.18]) f.box(0.08, 0.24, 0.08, 0xffc24d, x, 0.64, z, { r: 0.02 }); }
    const c = new Kit(); c.box(1.0, 0.18, 2.5, dark, 0, 0.42, 0).box(1.14, 0.96, 2.5, 0xe03c2c, 0, 0.98, 0, { r: 0.07 }).box(1.18, 0.12, 2.54, 0xfff0d2, 0, 0.78, 0, { r: 0.03 }); for (const x of [-0.575, 0.575]) for (const z of [-0.84, -0.28, 0.28, 0.84]) c.box(0.05, 0.42, 0.38, 0xffb14a, x, 1.12, z, { r: 0, glow: 2.9 }); c.box(1.3, 0.12, 2.66, 0x7a2730, 0, 1.5, 0, { r: 0.05 }).box(1.2, 0.18, 2.5, SNOW, 0, 1.6, 0, { r: 0.09, seg: 2 }).ball(0.1, 0xff4a3a, 0, 0.8, -1.3, { glow: 4, seg: 1 });
    this.cars = [e, t, f, c].map((k) => { const g = new THREE.Group(), m = k.mesh(this.mat); g.add(m); this.root.add(g); g.rotation.order = "YXZ"; return g; }); this.deck = this.cars[CAR];
    // wheels
    const w = new Kit(); for (const x of [-0.42, 0.42]) { w.tube(1, 1, 0.12, 0x47364f, x, 0, 0, { seg: 14, turn: [0, 0, Math.PI / 2] }).tube(0.72, 0.72, 0.14, 0xe03c2c, x, 0, 0, { seg: 14, turn: [0, 0, Math.PI / 2] }).box(0.16, 1.4, 0.2, 0xffc24d, x, 0, 0, { r: 0 }).box(0.16, 0.2, 1.4, 0xffc24d, x, 0, 0, { r: 0 }); } this.axles = [[0, 0.8, 0.31], [0, 0.1, 0.31], [0, -0.62, 0.31], [1, 0.42, 0.24], [1, -0.42, 0.24], [2, 0.86, 0.24], [2, -0.86, 0.24], [3, 0.86, 0.24], [3, -0.86, 0.24]];
    this.wheels = new THREE.InstancedMesh(w.geo(), clay({ cover: 0 }), this.axles.length); this.wheels.frustumCulled = false; this.wheels.castShadow = true; this.root.add(this.wheels);
    const rod = new Kit(); for (const x of [-0.55, 0.55]) rod.box(0.06, 0.08, 1.6, 0xffd98a, x, 0, 0.1, { r: 0.02 }); this.rod = rod.mesh(clay({ cover: 0 }), false); this.cars[0].add(this.rod);
    // headlight
    const cone = new THREE.ConeGeometry(1.15, 4.6, 24, 1, true); cone.translate(0, -2.3, 0); cone.rotateX(-Math.PI / 2 + 0.12); this.beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: "varying float d; varying vec3 n; varying vec3 e; void main(){ d=length(position)/4.7; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }", fragmentShader: "varying float d; varying vec3 n; varying vec3 e; uniform float k; void main(){ float f=abs(dot(normalize(n),normalize(e))); gl_FragColor=vec4(vec3(1.,.78,.42)*pow(max(1.-d,0.),1.6)*f*f*.55*k,1.); }" })); this.beam.position.set(0, 1.12, 1.35); this.beam.renderOrder = 7; this.cars[0].add(this.beam);
    this.lamp = ctx.lamps.add(0, 0, 3.4, 0xffc070, 0); this.lamp2 = ctx.lamps.add(0, 0, 2.6, 0xffc070, 0); this.under = ctx.lamps.add(0, 0, 2.6, 0xff9a40, 0); this.front = new THREE.Vector3(); this.middle = new THREE.Vector3(); this.pose();
  }
  stopAt(house) { return house.stop + this.offset; }
  // copy one or two is on its way to `house`; `hold` is how much of the trip it waits first
  go(house, hold, from = this.d) { let end = this.stopAt(house); const L = track.length; while (end - from > L * 0.62) end -= L; while (end - from < -L * 0.38) end += L; this.mode = "leg"; this.leg = { from, end, hold, part: 0, seen: 0 }; }
  progress(part) { if (this.leg) this.leg.part = part; }
  goHome() { this.mode = "home"; this.leg = null; let end = this.home; while (end < this.d - 0.5) end += track.length; this.goal = end; if (calm) this.d = end; }
  // somewhere on the loop, but a file is waiting at the station
  fetch() { let end = this.home; const L = track.length; while (end < this.d - L * 0.3) end += L; return end; }
  spotOnDeck(n) { return this.deck.localToWorld(new THREE.Vector3(0, 0.6, n ? -0.62 : 0.62)); }

  frame(dt, time, paused, wake) {
    const was = this.d;
    if (this.mode === "leg") { const l = this.leg; l.seen = calm ? l.part : l.seen + (l.part - l.seen) * (1 - Math.exp(-dt * 16)); const t = clamp((l.seen - l.hold) / (0.985 - l.hold)); this.d = mix(l.from, l.end, t * t * (3 - 2 * t)); if (l.via != null) { const c = clamp(l.seen / l.hold); this.d = l.seen < l.hold ? mix(l.start, l.via, c * c * (3 - 2 * c)) : this.d; } }
    else if (this.goal != null) { const left = this.goal - this.d; this.v = Math.min(this.v + dt * 9, 15, Math.sqrt(Math.max(0, 2 * 7 * left)) + 0.15); this.d = Math.min(this.goal, this.d + this.v * dt); if (this.goal - this.d < 0.01) { this.d = this.home; this.goal = null; this.v = 0; this.bump.kick(-1.5); } }
    const speed = (this.d - was) / Math.max(dt, 0.001); this.speed = Math.abs(speed) > 200 ? 0 : speed; this.wheel += (this.d - was) / 0.31; this.bump.tick(dt); this.pose(); this.wakeUp = wake;
    const near = !track.hidden(this.d), fast = clamp(Math.abs(this.speed) / 14); this.puffed += Math.abs(this.speed) * dt * 0.6 + dt * (paused ? 0.9 : 1.5) * (calm ? 0.5 : 1);
    if (this.puffed > 1) { this.puffed = 0; if (near && wake > 0.8) { const p = this.cars[0].localToWorld(V.set(0, 2, 0.98)); this.ctx.puffs.puff(p.x, p.y, p.z, { v: [0.25, 1.5 + fast * 1.6, 0], size: 0.16 + Math.random() * 0.14, grow: 0.26 + Math.random() * 0.26 + fast * 0.2, life: 1 + Math.random() * 0.6, rise: 0.3, drag: 1.3 }); if (fast > 0.25) for (const q of [-0.7, 0.7]) { const s = this.cars[0].localToWorld(V.set(q, 0.2, 1.3)); this.ctx.puffs.puff(s.x, s.y, s.z, { v: [q * 2.2 + Math.random() - 0.5, 1.4 + Math.random(), 0.6], size: 0.1 + fast * 0.1, life: 0.7, grav: 6 }); } } }
    const on = near ? wake : 0; this.beam.visible = near; this.beam.material.uniforms.k.value = wake * (0.8 + 0.2 * fast);
    this.lamp.power = on * 0.95; this.lamp2.power = on * 0.55; const p = this.cars[0].localToWorld(V.set(0, 0, 3)); this.lamp.x = p.x; this.lamp.z = p.z; const q = this.cars[0].localToWorld(V.set(0, 0, 5)); this.lamp2.x = q.x; this.lamp2.z = q.z; const c = this.cars[3].position; this.under.x = c.x; this.under.z = c.z + 0.9; this.under.power = track.hidden(this.d - GAPS[3]) ? 0 : 0.5 * wake;
  }
  steam(n = 16) { const p = this.cars[0].localToWorld(new THREE.Vector3(0, 2, 0.98)); for (let i = 0; i < n; i++) this.ctx.puffs.puff(p.x, p.y, p.z, { v: [(Math.random() - 0.5) * 1.6, 2 + Math.random() * 3.4, (Math.random() - 0.5) * 1.2], size: 0.18, grow: 0.6, life: 1.6 + Math.random(), rise: 0.3, drag: 1.6 }); }
  pose() {
    this.cars.forEach((g, i) => { const d = this.d - GAPS[i]; track.at(d - 0.55, a); track.at(d + 0.55, b); g.visible = !track.hidden(d); const jig = calm ? 0 : Math.abs(Math.sin(this.wheel * 1.0 + i * 1.3)) * 0.035 * clamp(Math.abs(this.speed ?? 0) / 6); g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.11 + jig + (i === CAR ? this.bump.at * 0.12 : 0), (a.z + b.z) / 2); g.rotation.set(-Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), Math.atan2(b.x - a.x, b.z - a.z), Math.sin(this.wheel * 0.5 + i) * 0.012 * clamp(Math.abs(this.speed ?? 0) / 6)); g.updateMatrixWorld(true); });
    this.axles.forEach(([car, z, r], i) => { const g = this.cars[car], m = place(0, r, z, this.wheel * (0.31 / r), 0, 0, 1, r, r, M).premultiply(g.matrixWorld); if (!g.visible) m.makeScale(0, 0, 0); this.wheels.setMatrixAt(i, m); }); this.wheels.instanceMatrix.needsUpdate = true;
    this.rod.position.set(0, 0.31 + Math.sin(this.wheel) * 0.13, Math.cos(this.wheel) * 0.13); this.cars[0].getWorldPosition(this.front); this.deck.getWorldPosition(this.middle);
  }
}
const V = new THREE.Vector3(), M = new THREE.Matrix4();
