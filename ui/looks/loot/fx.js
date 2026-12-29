// Things that fly: real falling coins, sparks, the comet behind a file, light beams and coin trails.
import * as THREE from "three";
import RAPIER from "rapier";
import { M, PI, TAU, clamp, cutGem, lerp, time } from "./kit.js";
import { COIN, JEWELS } from "./chest.js";

const T = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), R = Math.random, spread = (n) => (R() - 0.5) * 2 * n;

/* ---- sparks, puffs and rings, all in one draw */

export class Sparks {
  constructor(scene, max = 700) {
    this.max = max; this.list = []; const g = (this.geo = new THREE.InstancedBufferGeometry()), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute("position", q.attributes.position);
    this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4); for (const [n, d] of [["a", this.a], ["b", this.b], ["c", this.c]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(d, 4).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 a,b,c;varying vec2 q;varying vec4 k;varying float kind,add;void main(){q=position.xy*2.;k=c;kind=b.y;add=b.z;float s=sin(b.x),o=cos(b.x);vec4 v=modelViewMatrix*vec4(a.xyz,1.);v.xy+=mat2(o,s,-s,o)*position.xy*a.w;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 q;varying vec4 k;varying float kind,add;void main(){float r=length(q),a;vec3 c=k.rgb;
        if(kind<.5){a=pow(max(0.,1.-r),1.6);}
        else if(kind<1.5){vec2 p=abs(q);a=smoothstep(1.,.0,r)*smoothstep(.12,.0,p.x*p.y*(1.6+r*3.))+smoothstep(.35,0.,r);a=min(a,1.)*smoothstep(1.,.85,r);}
        else if(kind<2.5){a=smoothstep(1.,.9,r);c*=mix(.8,1.12,smoothstep(-.7,.6,q.y-q.x*.4));}
        else {a=smoothstep(.76,.93,r)*smoothstep(1.,.95,r);}
        a*=k.a;gl_FragColor=vec4(c*a,a*(1.-add));}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh);
  }
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, t: 0, size: 0.3, grow: 0, rot: 0, spin: 0, kind: 1, add: 1, r: 1, gg: 0.8, b: 0.3, k: 1.6, ...o }); }
  color(o, c, k = 1.6) { C.set(c); return { ...o, r: C.r * k, gg: C.g * k, b: C.b * k }; }
  stars(p, n, speed = 4, size = 0.4, cols = ["#ffd24d", "#fff3c0", "#ff9d2e"]) { for (let i = 0; i < n; i++) { const a = R() * TAU, u = R() * 1.6 - 0.45, s = speed * (0.35 + R()); this.add(this.color({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s, vy: u * s + 1, vz: Math.sin(a) * s * 0.7, g: 5, drag: 2.2, life: 0.5 + R() * 0.7, size: size * (0.4 + R()), rot: R() * 6, spin: spread(6) }, cols[(R() * cols.length) | 0])); } }
  dust(p, n, wide = 1, c = "#f3d3cb") { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(); this.add(this.color({ x: p.x + Math.cos(a) * wide * 0.7, y: p.y + 0.1, z: p.z + Math.sin(a) * wide * 0.4, vx: Math.cos(a) * (2 + R() * 2) * wide, vy: 0.4 + R(), vz: Math.sin(a) * (1 + R()) * wide, drag: 4, life: 0.4 + R() * 0.35, size: (0.2 + R() * 0.42) * Math.min(1, 0.45 + wide * 0.55), grow: 0.4, kind: 2, add: 0 }, c, 0.95)); } }
  ring(p, size, c = "#ffdf80", life = 0.45) { this.add(this.color({ x: p.x, y: p.y, z: p.z, life, size: size * 0.2, grow: size / life, kind: 3 }, c, 2)); }
  smoke(p) { this.add(this.color({ x: p.x + spread(0.08), y: p.y, z: p.z, vx: spread(0.2), vy: 0.9 + R() * 0.5, drag: 0.5, life: 0.9 + R() * 0.6, size: 0.2, grow: 0.35, kind: 2, add: 0 }, "#8d7a94", 0.8)); }
  step(dt) {
    let n = 0; const keep = []; for (const o of this.list) { o.t += dt; if (o.t >= o.life) continue; keep.push(o); const f = Math.exp(-o.drag * dt); o.vx *= f; o.vy = o.vy * f - o.g * dt; o.vz *= f; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rot += o.spin * dt; o.size += o.grow * dt; const l = o.t / o.life, i = n * 4; this.a[i] = o.x; this.a[i + 1] = o.y; this.a[i + 2] = o.z; this.a[i + 3] = o.size * (o.kind === 1 ? Math.sin(Math.min(1, l * 1.1 + 0.12) * PI) : o.kind === 2 ? 1 - l * l : 1); this.b[i] = o.rot; this.b[i + 1] = o.kind; this.b[i + 2] = o.add; this.c[i] = o.r; this.c[i + 1] = o.gg; this.c[i + 2] = o.b; this.c[i + 3] = o.kind === 2 ? 0.8 * (1 - l * l) : (1 - l) ** 0.6; n++; }
    this.list = keep; this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const k of "abc") { const at = this.geo.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; }
  }
}

/* ---- coins with real weight. Your mouse can kick them. */

export class Loot {
  constructor(scene, max = 170) {
    this.max = max; this.items = []; this.queue = []; const n = max, gems = 40;
    this.coins = new THREE.InstancedMesh(COIN, M.coin, n); this.gems = new THREE.InstancedMesh(cutGem(0.17, 0.24, 6), M.jewel, gems); for (const m of [this.coins, this.gems]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
    for (let i = 0; i < gems; i++) this.gems.setColorAt(i, C.set(JEWELS[i % 6])); this.free = { coin: Array.from({ length: n }, (_, i) => n - 1 - i), gem: Array.from({ length: gems }, (_, i) => gems - 1 - i) }; T.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.coins.setMatrixAt(i, T); for (let i = 0; i < gems; i++) this.gems.setMatrixAt(i, T); this.fixed = [];
    RAPIER.init().then(() => { this.world = new RAPIER.World({ x: 0, y: -22, z: 0 }); for (const f of this.fixed) this.#make(f); this.hand = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -9, 0)); this.world.createCollider(RAPIER.ColliderDesc.ball(0.55), this.hand); });
  }
  #make(f) { const d = RAPIER.ColliderDesc.cuboid(...f.half).setTranslation(...f.at).setFriction(f.rub ?? 0.5).setRestitution(0.25); if (f.tilt) { Q.setFromEuler(E.set(...f.tilt)); d.setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }); } f.body = this.world.createCollider(d); }
  solid(at, half, more = {}) { const f = { at, half, ...more }; this.fixed.push(f); if (this.world) this.#make(f); return f; }
  move(f, at, half) { f.at = at; f.half = half; if (f.body) { f.body.setTranslation({ x: at[0], y: at[1], z: at[2] }); f.body.setHalfExtents({ x: half[0], y: half[1], z: half[2] }); } }
  drop(f) { this.fixed = this.fixed.filter((o) => o !== f); if (f.body) this.world.removeCollider(f.body, false); }
  pop(p, v, gem = false, life = 5) {
    if (!this.world) return; const kind = gem ? "gem" : "coin"; if (!this.free[kind].length) { const old = this.items.find((i) => i.kind === kind); if (!old) return; this.#gone(old); this.items.splice(this.items.indexOf(old), 1); }
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setLinvel(v.x, v.y, v.z).setAngvel({ x: spread(14), y: spread(14), z: spread(14) }).setRotation(Q.setFromEuler(E.set(R() * 6, R() * 6, R() * 6))).setAngularDamping(0.7)); this.world.createCollider((gem ? RAPIER.ColliderDesc.ball(0.13) : RAPIER.ColliderDesc.cylinder(0.036, 0.19)).setRestitution(0.38).setFriction(0.45).setDensity(2), body);
    this.items.push({ kind, body, slot: this.free[kind].pop(), t: 0, life: life * (0.7 + R() * 0.6) });
  }
  burst(p, n, power = 6, { gem = 0.12, up = 1, out = 0.55, dir } = {}) { for (let i = 0; i < n; i++) { const a = R() * TAU, k = power * (0.55 + R() * 0.6); this.pop({ x: p.x + spread(0.3), y: p.y + R() * 0.3, z: p.z + spread(0.2) }, { x: Math.cos(a) * k * out + (dir?.x ?? 0), y: k * up, z: Math.sin(a) * k * out + 0.8 + (dir?.z ?? 0) }, R() < gem); } }
  #gone(o) { this.world.removeRigidBody(o.body); this.free[o.kind].push(o.slot); T.makeScale(0, 0, 0); (o.kind === "gem" ? this.gems : this.coins).setMatrixAt(o.slot, T); }
  point(p) { this.aim = p; }
  step(dt) {
    if (!this.world || dt <= 0) return; const a = this.aim, h = this.hand; if (a) h.setNextKinematicTranslation(a); else h.setNextKinematicTranslation({ x: 0, y: -9, z: 0 });
    this.world.timestep = clamp(dt, 1 / 144, 1 / 40); this.world.step(); const keep = [];
    for (const o of this.items) { o.t += dt; const s = clamp((o.life - o.t) / 0.25), p = o.body.translation(); if (s <= 0 || p.y < -3) { this.#gone(o); continue; } keep.push(o); const q = o.body.rotation(); (o.kind === "gem" ? this.gems : this.coins).setMatrixAt(o.slot, T.compose(P.copy(p), Q.copy(q), S.setScalar(s * Math.min(1, 0.4 + o.t * 8)))); }
    this.items = keep; this.coins.instanceMatrix.needsUpdate = this.gems.instanceMatrix.needsUpdate = true;
  }
}

/* ---- the comet of coins behind a file, and the little coins that march to whoever has it */

export class Comet {
  constructor(scene, n = 84) { this.n = n; this.mesh = new THREE.InstancedMesh(COIN, M.coin, n); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.seed = Array.from({ length: n }, () => [R(), R() * TAU, R() * 6]); }
  draw(curve, u, t, k = 1) { this.mesh.visible = k > 0; let m = 0; for (let i = 0; i < this.n; i++) { const [a, b, c] = this.seed[i], back = 0.016 + (i / this.n) * 0.36, at = u - back * Math.min(1, u * 3 + 0.1); if (at <= 0.002) continue; curve.getPoint(at, P); const r = 0.12 + (i / this.n) * 0.6 * (0.4 + a), w = b + t * 7 + i * 0.4; P.x += Math.cos(w) * r; P.y += Math.sin(w) * r; P.z += Math.cos(w * 0.7) * r * 0.5; this.mesh.setMatrixAt(m++, T.compose(P, Q.setFromEuler(E.set(t * 9 + c, t * 7 + b, c)), S.setScalar(k * lerp(1.15, 0.25, i / this.n) * (0.7 + a * 0.5)))); } this.mesh.count = m; this.mesh.instanceMatrix.needsUpdate = true; }
  hide() { this.mesh.visible = false; }
}
export class March {
  constructor(scene, each = 24) { this.each = each; this.mesh = new THREE.InstancedMesh(COIN, M.coin, each * 3); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.k = 0; this.lines = []; }
  to(lines) { if (lines) this.lines = lines; this.want = lines ? 1 : 0; }
  step(dt, t, calm) { this.k = clamp(this.k + (this.want ? dt * 3.2 : -dt * 5)); this.mesh.visible = this.k > 0.01; if (!this.mesh.visible) return; let n = 0; for (const c of this.lines) for (let i = 0; i < this.each; i++) { const u = ((i + (calm ? 0 : t * 2.2)) / this.each) % 1; if (u > this.k * 1.05) continue; c.getPoint(u, P); const e = Math.sin(Math.min(1, u * 5) * PI / 2) * Math.sin(Math.min(1, (1 - u) * 6) * PI / 2); this.mesh.setMatrixAt(n++, T.compose(P, Q.setFromEuler(E.set(1.05 + 0.25 * Math.sin(t * 5 + i), 0, 0.5 * Math.sin(t * 4 + i * 0.6))), S.setScalar((0.8 + 0.12 * Math.sin(t * 7 - i * 0.7)) * e * this.k))); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; }
}
export const arc = (a, b, h) => new THREE.QuadraticBezierCurve3(a.clone(), new THREE.Vector3((a.x + b.x) / 2, Math.max(a.y, b.y) + h, (a.z + b.z) / 2 + 1.2), b.clone());

/* ---- light pouring out of a chest */

export class Beam {
  constructor(scene) {
    const g = new THREE.CylinderGeometry(1, 0.42, 1, 40, 1, true); g.translate(0, 0.5, 0); this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, k: { value: 0 }, c: { value: new THREE.Color("#ffc84a") } },
      vertexShader: "varying vec2 q;varying vec3 n,v;void main(){q=uv;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}", fragmentShader: "uniform float uTime,k;uniform vec3 c;varying vec2 q;varying vec3 n,v;void main(){float s=.55+.45*sin(q.x*50.3+uTime*3.)*sin(q.x*31.4-uTime*2.);float e=pow(abs(dot(normalize(n),normalize(v))),1.4);gl_FragColor=vec4(c*k*s*e*pow(max(0.,1.-q.y),1.5)*1.5,1.);}" });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.renderOrder = 9; this.mesh.visible = false; scene.add(this.mesh);
    this.fan = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, k: { value: 0 }, c: this.mat.uniforms.c }, vertexShader: "varying vec2 q;void main(){q=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}", fragmentShader: "uniform float uTime,k;uniform vec3 c;varying vec2 q;void main(){float r=length(q),a=atan(q.y,q.x);float s=smoothstep(-.1,.5,sin(a*9.+uTime*.9))*.6+smoothstep(.2,.8,sin(a*5.-uTime*.6))*.4;gl_FragColor=vec4(c*k*(s*pow(max(0.,1.-r),1.5)+pow(max(0.,1.-r),4.)*1.4),1.);}" })); this.fan.renderOrder = 4; this.fan.visible = false; scene.add(this.fan);
  }
  at(p, w, h, k, fan = 0, size = 9) { this.mesh.visible = k > 0.01; this.mesh.position.copy(p); this.mesh.scale.set(w, h, w * 0.7); this.mat.uniforms.k.value = k; this.fan.visible = fan > 0.01; this.fan.position.set(p.x, p.y + 0.4, p.z - 0.8); this.fan.scale.setScalar(size); this.fan.material.uniforms.k.value = fan; }
}
