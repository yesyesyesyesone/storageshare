// Things in the air: cotton-wool smoke, falling snow the mouse can stir, sparks that spell a code, strings of lights, a flying lantern.
import { THREE, U, Kit, clay, chance, clamp, mix, place, calm } from "./kit.js";
import { height } from "./land.js";

const MAX = 460, WHITE = new THREE.Color(0xf2f8ff), Cc = new THREE.Color();
export class Puffs {
  constructor(scene) {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3(), n = g.attributes.normal; // a wad of cotton
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const b = 1 + 0.12 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 6 + 2) * Math.sin(v.z * 5); p.setXYZ(i, v.x * b, v.y * b, v.z * b); n.setXYZ(i, v.x, v.y, v.z); }
    g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(p.count).fill(0.22), 1)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    this.mesh = new THREE.InstancedMesh(g, clay({ cover: 0 }), MAX); this.mesh.frustumCulled = false; this.mesh.setColorAt(0, WHITE); this.mesh.count = 0; scene.add(this.mesh); this.live = [];
  }
  puff(x, y, z, { v = [0, 0, 0], size = 0.2, life = 1.2, grow = 0, rise = 0, drag = 1, grav = 0, color = WHITE, floor = -9 } = {}) { if (this.live.length >= MAX) this.live.shift(); this.live.push({ x, y, z, a: v[0], b: v[1], c: v[2], size, life, age: 0, grow, rise, drag, grav, color, floor }); }
  burst(x, y, z, n, { speed = 2, size = 0.15, up = 1, color = WHITE, life = 0.9, floor = y - 0.6 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.7); this.puff(x, y, z, { v: [Math.cos(a) * s, up * (0.5 + Math.random()) * speed * 0.7, Math.sin(a) * s * 0.7], size: size * (0.5 + Math.random() * 0.8), life: life * (0.7 + Math.random() * 0.6), grav: 6, drag: 1.4, color, floor }); } }
  frame(dt) {
    this.live = this.live.filter((p) => (p.age += dt) < p.life);
    this.live.forEach((p, i) => { const k = Math.exp(-p.drag * dt); p.a *= k; p.c *= k; p.b = p.b * k + (p.rise - p.grav) * dt; p.x += p.a * dt; p.y += p.b * dt; p.z += p.c * dt; if (p.y < p.floor) { p.y = p.floor; p.b *= -0.3; p.a *= 0.7; p.c *= 0.7; }
      const t = p.age / p.life, s = (p.size + p.grow * (1 - (1 - t) ** 2)) * Math.min(1, t * 9) * (t > 0.45 ? 1 - ((t - 0.45) / 0.55) ** 1.6 : 1); this.mesh.setMatrixAt(i, place(p.x, p.y, p.z, i, i * 2, 0, Math.max(0.0001, s))); this.mesh.setColorAt(i, p.color); });
    this.mesh.count = this.live.length; this.mesh.instanceMatrix.needsUpdate = true; if (this.live.length) this.mesh.instanceColor.needsUpdate = true;
  }
}

const N = 2300, BOX = [-25, 25, -0.5, 17, -21, 25];
export class Flakes {
  constructor(scene) {
    const r = chance(9), g = new THREE.BufferGeometry(); this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.s = new Float32Array(N);
    for (let i = 0; i < N; i++) { this.p[i * 3] = r(BOX[0], BOX[1]); this.p[i * 3 + 1] = r(BOX[2], BOX[3]); this.p[i * 3 + 2] = r(BOX[4], BOX[5]); this.s[i] = r() ** 2.2 * 0.085 + 0.035; }
    g.setAttribute("position", (this.at = new THREE.BufferAttribute(this.p, 3))); g.setAttribute("size", new THREE.BufferAttribute(this.s, 1)); this.at.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uPx: { value: 1 } },
      vertexShader: `attribute float size; uniform float uPx; uniform sampler2D uLight,uGround; uniform vec4 uMap; varying vec3 c; varying float a;
        void main(){ vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(1.6,size*uPx/-m.z); vec2 u=(position.xz-uMap.xy)*uMap.zw; float up=position.y-texture2D(uGround,u).r;
        c=vec3(.72,.92,1.15)+texture2D(uLight,u).rgb*1.3*exp(-max(up,0.)*.3); a=smoothstep(0.,.5,up)*smoothstep(17.,14.,position.y); }`,
      fragmentShader: "varying vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,a*smoothstep(1.,.35,d)*.92); }" }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  frame(dt, time, ray, push) { // ray: where the mouse points. push: how it's moving there.
    const { p, v, s } = this, { origin: o, direction: d } = ray, stir = push.lengthSq() > 0.02, slow = calm ? 0.3 : 1, gx = Math.sin(time * 0.23) * 0.5 + 0.35;
    for (let i = 0; i < N; i++) { const k = i * 3; let x = p[k], y = p[k + 1], z = p[k + 2];
      const tx = (gx + Math.sin(time * 0.9 + i) * 0.35) * slow, ty = -(0.75 + s[i] * 9) * slow, tz = Math.cos(time * 0.7 + i * 1.7) * 0.25 * slow, e = Math.min(1, dt * 1.5); v[k] += (tx - v[k]) * e; v[k + 1] += (ty - v[k + 1]) * e; v[k + 2] += (tz - v[k + 2]) * e;
      if (stir) { const a = x - o.x, b = y - o.y, c = z - o.z, t = a * d.x + b * d.y + c * d.z, qx = a - d.x * t, qy = b - d.y * t, qz = c - d.z * t, l = qx * qx + qy * qy + qz * qz; if (l < 6.5) { const f = (1 - l / 6.5) * dt * 9; v[k] += (push.x - qy * 2.2) * f; v[k + 1] += (push.y + qx * 2.2) * f; v[k + 2] += push.z * f; } }
      x += v[k] * dt; y += v[k + 1] * dt; z += v[k + 2] * dt; if (y < BOX[2]) { y = BOX[3]; v[k] = v[k + 2] = 0; } if (x > BOX[1]) x = BOX[0]; else if (x < BOX[0]) x = BOX[1]; if (z > BOX[5]) z = BOX[4]; else if (z < BOX[4]) z = BOX[5]; p[k] = x; p[k + 1] = y; p[k + 2] = z; }
    this.at.needsUpdate = true;
  }
}

/* ---- sparks: a flare goes up, bursts, and the embers write a code across the sky */
const S = 3200;
export class Sparks {
  constructor(scene) {
    this.p = new Float32Array(S * 3).fill(-99); this.c = new Float32Array(S * 4); this.all = Array.from({ length: S }, () => ({ mode: 0 })); this.next = 0; const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.p, 3)); g.setAttribute("tint", new THREE.BufferAttribute(this.c, 4));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uPx: { value: 1 } },
      vertexShader: "attribute vec4 tint; uniform float uPx; varying vec3 c; void main(){ vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(0.,tint.a*uPx/-m.z); c=tint.rgb; }",
      fragmentShader: "varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.0,d), core=smoothstep(.62,.42,d); gl_FragColor=vec4(c*(k*k*.35+core*1.1)+vec3(1.,.9,.7)*smoothstep(.3,.0,d)*.8,core*.92); }" }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh); this.words = []; this.wind = 0;
  }
  one() { for (let n = 0; n < S; n++) { this.next = (this.next + 1) % S; if (this.all[this.next].mode === 0) return this.all[this.next]; } return this.all[(this.next = (this.next + 1) % S)]; }
  fly(x, y, z, v, color, { size = 0.22, life = 1.1, grav = 3, drag = 1.2 } = {}) { return Object.assign(this.one(), { mode: 1, x, y, z, a: v[0], b: v[1], c: v[2], r: color.r, g: color.g, bl: color.b, size, life, age: 0, grav, drag }); }
  pop(x, y, z, n, color, speed = 6, more = {}) { for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), s = speed * (0.35 + 0.65 * Math.random()); this.fly(x, y, z, [Math.cos(a) * q * s, u * s, Math.sin(a) * q * s], color, { life: 0.8 + Math.random() * 0.9, ...more }); } }
  write(text, center, width, from, color) { // letters made of embers, facing you
    this.erase(false); const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = 900; c.height = 150; g.font = '118px Lilita, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.letterSpacing = "10px"; g.fillText(text, 455, 80);
    const d = g.getImageData(0, 0, 900, 150).data, pts = [], by = 6.6; for (let y = 0, row = 0; y < 150; y += by * 0.86, row++) for (let x = (row % 2) * by * 0.5; x < 900; x += by) if (d[(Math.floor(y) * 900 + Math.floor(x)) * 4 + 3] > 130) pts.push([x, y]);
    let lo = 900, hi = 0; for (const [x] of pts) { lo = Math.min(lo, x); hi = Math.max(hi, x); } const k = width / (hi - lo), up = [0, 0.866, -0.5]; this.words = [];
    for (const [x, y] of pts.slice(0, 2300)) { const u = (x - (lo + hi) / 2) * k, w = (75 - y) * k, o = this.one(), a = Math.random() * 6.283, s = 4 + Math.random() * 9; Object.assign(o, { mode: 2, x: from.x, y: from.y, z: from.z, a: Math.cos(a) * s, b: Math.sin(a) * s, c: (Math.random() - 0.5) * 4, tx: center.x + u, ty: center.y + w * up[1], tz: center.z + w * up[2], r: color.r, g: color.g, bl: color.b, size: by * k * 2.5, age: 0, late: 0.25 + ((x - lo) / (hi - lo)) * 0.7 + Math.random() * 0.12, seed: Math.random() * 9, life: 1e9 }); this.words.push(o); if (calm) Object.assign(o, { x: o.tx, y: o.ty, z: o.tz, a: 0, b: 0, c: 0, late: 0 }); }
  }
  erase(up = false, to = null) { for (const o of this.words) if (o.mode === 2) { Object.assign(o, { mode: 1, age: 0, life: 0.9 + Math.random() * 1.3, grav: up ? -2 : 5, drag: 0.8, a: (Math.random() - 0.5) * 3 + (to ? (to.x - o.x) * 0.9 : 0), b: Math.random() * 1.5 + (to ? (to.y - o.y) * 0.9 : 0), c: Math.random() - 0.5 + (to ? (to.z - o.z) * 0.9 : 0) }); if (calm) o.mode = 0; } this.words = []; }
  frame(dt, time) {
    const { p, c } = this; for (let i = 0; i < S; i++) { const o = this.all[i], k = i * 3, q = i * 4; if (!o.mode) { c[q + 3] = 0; continue; } o.age += dt; let bright = 1, size = o.size;
      if (o.mode === 1) { if (o.age > o.life) { o.mode = 0; c[q + 3] = 0; continue; } const e = Math.exp(-o.drag * dt); o.a *= e; o.c *= e; o.b = o.b * e - o.grav * dt; bright = (1 - o.age / o.life) * (0.7 + 0.3 * Math.sin(time * 30 + i)); size *= 0.4 + 0.6 * (1 - o.age / o.life); }
      else { const t = clamp((o.age - o.late) / 0.45), pull = 60 * t, damp = mix(1.6, 11, t); o.a += ((o.tx - o.x) * pull - o.a * damp) * dt; o.b += ((o.ty - o.y) * pull - o.b * damp) * dt; o.c += ((o.tz - o.z) * pull - o.c * damp) * dt; bright = 0.78 + 0.22 * Math.sin(time * 2.4 + o.seed * 3) + (1 - t) * 0.6; }
      o.x += o.a * dt; o.y += o.b * dt; o.z += o.c * dt; p[k] = o.x; p[k + 1] = o.y; p[k + 2] = o.z; c[q] = o.r * bright; c[q + 1] = o.g * bright; c[q + 2] = o.bl * bright; c[q + 3] = size; }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.tint.needsUpdate = true;
  }
}

/* ---- a string of lights from a parcel to each friend who has it */
const BULBS = 46;
export class Strings {
  constructor(scene) { const k = new Kit(); k.ball(0.14, 0xffffff, 0, 0, 0, { glow: 3.6, seg: 1 }); this.mesh = new THREE.InstancedMesh(k.geo(), clay({ cover: 0 }), BULBS * 3); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, WHITE); scene.add(this.mesh); this.lines = []; }
  show(from, list) { this.lines = list.map(({ to, color }) => ({ from, to, color, t: 0, on: true })); }
  hide() { for (const l of this.lines) l.on = false; }
  frame(dt, time) {
    this.lines = this.lines.filter((l) => l.on || l.t > 0.01); let n = 0;
    for (const l of this.lines) { l.t = l.on ? Math.min(1, l.t + dt * (calm ? 9 : 2.2)) : Math.max(0, l.t - dt * 4); const d = Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z), lift = 1.8 + d * 0.13;
      for (let i = 0; i < BULBS; i++) { const u = (i + 0.5) / BULBS, s = clamp((l.t * 1.25 - u) * 6), wave = 0.75 + 0.6 * Math.max(0, Math.sin(u * 12 - time * 6)) ** 4; if (s <= 0) continue; const y = mix(l.from.y, l.to.y, u) + Math.sin(u * Math.PI) * lift; this.mesh.setMatrixAt(n, place(mix(l.from.x, l.to.x, u), y, mix(l.from.z, l.to.z, u), 0, 0, 0, s * wave * 1.05)); this.mesh.setColorAt(n, Cc.copy(l.color).lerp(WHITE, 0.15)); n++; } }
    this.mesh.count = n; if (n) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

/* ---- a paper lantern a friend sends back */
export class Lantern {
  constructor(ctx) { this.ctx = ctx; const k = new Kit(); k.tube(0.34, 0.24, 0.62, 0xffffff, 0, 0, 0, { seg: 10, glow: 2.6 }).tube(0.2, 0.34, 0.16, 0xffffff, 0, 0.38, 0, { seg: 10, glow: 2 }).tube(0.24, 0.22, 0.07, 0x5a2b2b, 0, -0.33, 0, { seg: 10 }); this.mesh = k.mesh(clay({ cover: 0 }), false); this.mesh.material.color.set(0xffffff); this.mesh.visible = false; ctx.scene.add(this.mesh); this.lamp = ctx.lamps.add(0, 0, 5, 0xffffff, 0); }
  send(from, to, color, done) { if (calm) return done(); Object.assign(this, { from: from.clone(), to: to.clone(), color, done, t: 0 }); this.mesh.material.color.copy(color).lerp(WHITE, 0.1); this.lamp.color.copy(color); this.mesh.visible = true; }
  frame(dt, time) { if (!this.mesh.visible) return; this.t += dt / 1.9; const t = clamp(this.t), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, m = this.mesh, k = 1 - e;
    m.position.set(k * k * this.from.x + 2 * k * e * 3 + e * e * this.to.x, k * k * this.from.y + 2 * k * e * 14 + e * e * this.to.y, k * k * this.from.z + 2 * k * e * -11 + e * e * this.to.z); m.rotation.set(0, time * 1.5, Math.sin(time * 5) * 0.16); m.scale.setScalar(1.25 * Math.min(1, t * 8)); this.lamp.x = m.position.x; this.lamp.z = m.position.z; this.lamp.power = 0.9;
    for (let n = 0; n < 2; n++) this.ctx.sparks.fly(m.position.x, m.position.y - 0.3, m.position.z, [(Math.random() - 0.5) * 1.2, -0.5 - Math.random(), (Math.random() - 0.5)], this.color, { life: 0.9, size: 0.3, grav: 2 });
    if (t >= 1) { m.visible = false; this.lamp.power = 0; this.done(); } }
}
