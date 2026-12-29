// Thick braided cables with real rope physics. They hang, swing, bump into each other, and carry lumps of file.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bumps, canvas, tex, clamp, mix, smooth, plastic, metal, round, Spring, CREAM } from "./kit.js";

const N = 36, RINGS = 112, SIDES = 14, R = 0.112, STEPS = 8, G = 40;
const braid = (u, v) => { const n = 2, a = (u + v) * n, b = (u - v) * n, over = (Math.floor(a) + Math.floor(b)) & 1, across = (over ? a : b) % 1, along = (over ? b : a) % 1, s = (x) => Math.sin(((x + 1) % 1) * Math.PI); return Math.pow(s(across), 0.6) * (0.55 + 0.45 * s(along)); };
let braidNormal, braidRough;

// Two color yarns woven together. Each cable gets its own pattern so you can tell them apart in a tangle.
function yarn(color, accent, kind) {
  return canvas(256, 256, (g) => {
    const n = 4, img = g.createImageData(256, 256), A = new THREE.Color(color).convertLinearToSRGB(), B = new THREE.Color(accent).convertLinearToSRGB();
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = x / 256, v = 1 - y / 256, a = (u + v) * n, b = (u - v) * n + n, over = (Math.floor(a) + Math.floor(b)) & 1, strand = over ? Math.floor(a) % 4 : Math.floor(b) % 4;
      const alt = kind === 0 ? over && strand === 0 : kind === 1 ? strand === 0 : kind === 2 ? strand % 2 === 0 && over : over && strand < 3, c = alt ? B : A;
      const shade = 0.8 + 0.24 * Math.pow(braid(u * 2, v * 2), 0.8), i = (y * 256 + x) * 4;
      img.data[i] = clamp(c.r * shade) * 255; img.data[i + 1] = clamp(c.g * shade) * 255; img.data[i + 2] = clamp(c.b * shade) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}

// Pull two beads toward being `want` apart. push: only when they're too close, which is what keeps the cable from folding.
function link(p, i, by, want, stiff, end, push) {
  const a = i * 3, b = a + by * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (push && d > want) return;
  const wa = i === 0 ? 0 : 1, wb = i + by === N - 1 ? end : 1; if (!(wa + wb)) return; const f = ((d - want) / d / (wa + wb)) * stiff, fa = f * wa, fb = f * wb;
  p[a] += x * fa; p[a + 1] += y * fa; p[a + 2] += z * fa; p[b] -= x * fb; p[b + 1] -= y * fb; p[b + 2] -= z * fb;
}

export class Cable {
  constructor(a, b, { color, accent, kind, slack = 1.13, calm }) {
    this.a = a.clone(); this.b = b.clone(); this.calm = calm; this.kind = kind;
    this.base = slack; this.slack = new Spring(slack, 60, 7); this.lift = new Spring(0, 90, 9);
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.held = null; this.free = false; // free: the far plug isn't in yet
    this.lumps = []; this.glow = 0; this.glowTo = 0; this.live = 1; this.dash = 0; this.dashTo = 0;
    this.kickA = new Spring(0, 420, 14); this.kickB = new Spring(0, 420, 14);
    for (let i = 0; i < N; i++) { const k = i / (N - 1), s = Math.sin(k * Math.PI); this.put(i, mix(a.x, b.x, k), mix(a.y, b.y, k) - s * 1.1, mix(a.z, b.z, k) - s * 0.1); }
    this.group = new THREE.Group();
    braidNormal ??= bumps(128, braid, 3.4);
    const geo = this.geo = new THREE.BufferGeometry(), count = RINGS * (SIDES + 1);
    this.pos = new Float32Array(count * 3); this.nor = new Float32Array(count * 3); const uv = new Float32Array(count * 2), idx = [];
    for (let i = 0; i < RINGS; i++) for (let j = 0; j <= SIDES; j++) { const k = i * (SIDES + 1) + j; uv[k * 2] = i / (RINGS - 1); uv[k * 2 + 1] = j / SIDES; if (i < RINGS - 1 && j < SIDES) { const m = k + SIDES + 1; idx.push(k, k + 1, m, k + 1, m + 1, m); } }
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const L = this.rest(), turns = Math.max(4, Math.round(L * 1.15)), tile = [turns, 1];
    this.uniforms = { uLump: { value: Array.from({ length: 8 }, () => new THREE.Vector2(-9, 0)) }, uGlow: { value: 0 }, uDash: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Color(color) }, uDir: { value: 1 }, uLen: { value: L }, uLive: { value: 1 }, uFade: { value: 1 } };
    this.mat = new THREE.MeshStandardMaterial({ map: tex(yarn(color, accent, kind), { tile, sharp: 8 }), normalMap: tex(braidNormal, { srgb: false, tile: [turns * 2, 2], sharp: 8 }), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.5 });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAlong;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlong=uv.x;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAlong; uniform vec2 uLump[8]; uniform float uGlow,uDash,uTime,uDir,uLen,uLive,uFade; uniform vec3 uTint;")
        .replace("#include <emissivemap_fragment>", `
          float at=vAlong*uLen, lit=uGlow*(.78+.3*sin(at*3.4-uTime*7.));
          float run=fract(at*.62-uDir*uTime*2.6); lit+=uDash*smoothstep(.62,.95,run)*smoothstep(1.,.97,run)*1.1;
          float hot=0.; for(int i=0;i<8;i++){ float d=(at-uLump[i].x)/.3; hot+=uLump[i].y*exp(-d*d); }
          vec3 weave=diffuseColor.rgb/(max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)+.08);
          totalEmissiveRadiance+=mix(uTint,weave,.45)*lit*.62+mix(uTint*.95,vec3(1.,.8,.32),.3*min(1.,hot))*hot*.85;
          diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15)))*vec3(.92,.84,1.),diffuseColor.rgb,mix(.42,1.,uLive))*mix(.8,1.,uLive)*uFade;`);
    };
    const m = this.mesh = new THREE.Mesh(geo, this.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    this.group.add(m); this.plugA = this.plug(color); this.plugB = this.plug(color);
    // light the lumps throw on the metal behind the cable
    this.pools = Array.from({ length: 6 }, () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 q; uniform vec3 c; uniform float k; void main(){ float d=max(0.,1.-length(q)); gl_FragColor=vec4(c*d*d*k,1.); }" })); s.scale.setScalar(2.1); s.visible = false; this.group.add(s); return s; });
  }
  plug(color) {
    const two = (body, band) => { const m = new THREE.Mesh(mergeGeometries([body, band], true), [plastic(CREAM, { roughness: 0.3 }), plastic(color, { roughness: 0.3 })]); m.castShadow = m.receiveShadow = true; return m; };
    const g = new THREE.Group(), cap = two(round([[0.2, 0], [0.2, 0.3, 0.05], [0.13, 0.36, 0.05], [0, 0.36]], 36), round([[0.1, 0.35], [0.1, 0.375, 0.012], [0, 0.375]], 28));
    const side = [[0.155, 0.0], [0.155, 0.3, 0.02], [0.145, 0.32, 0.01], [0.145, 0.36, 0.01], [0.155, 0.38, 0.01], [0.15, 0.43, 0.01], [0.138, 0.44, 0.01], [0.138, 0.47, 0.01], [0.147, 0.48, 0.01], [0.142, 0.53, 0.01], [0.13, 0.54, 0.01], [0.13, 0.57, 0.01], [0.138, 0.58, 0.01], [0.13, 0.64, 0.03], [0.1, 0.65]];
    const turn = two(round(side, 24), round([[0.158, 0.2], [0.163, 0.2], [0.163, 0.285], [0.158, 0.285]], 24)); turn.position.z = 0.17; g.add(cap, turn);
    g.userData = { turn, tints: [cap.material[1], turn.material[1]], dir: new THREE.Vector3(0, -1, 0) };
    this.group.add(g);
    return g;
  }
  paint(color, accent) { this.mat.map.dispose(); const t = tex(yarn(color, accent, this.kind), { tile: this.mat.map.repeat.toArray(), sharp: 8 }); this.mat.map = t; this.uniforms.uTint.value.set(color); for (const p of [this.plugA, this.plugB]) for (const m of p.userData.tints) m.color.set(color); for (const p of this.pools) p.material.uniforms.c.value.set(color); }
  put(i, x, y, z) { const k = i * 3; this.p[k] = this.q[k] = x; this.p[k + 1] = this.q[k + 1] = y; this.p[k + 2] = this.q[k + 2] = z; }
  rest() { return this.a.distanceTo(this.home ?? this.b) * this.slack.x * (1 - 0.085 * this.lift.x) + 0.35; }
  // A kick at one spot along the cable, 0 to 1
  kick(at, x, y, z = 0, wide = 3) { const c = at * (N - 1); for (let i = 1; i < N - 1; i++) { const f = Math.exp(-(((i - c) / wide) ** 2)), k = i * 3; this.q[k] -= x * f; this.q[k + 1] -= y * f; this.q[k + 2] -= z * f; } }
  send({ big = 1, back = false, done } = {}) { if (this.calm) { this.glow = 1; done?.(); return; } this.lumps.push({ s: back ? this.uniforms.uLen.value - 0.2 : 0.2, back, big, done, wob: Math.random() * 6 }); }
  spot(k) { const i = clamp(Math.round(k * (N - 1)), 0, N - 1) * 3; return new THREE.Vector3(this.p[i], this.p[i + 1], this.p[i + 2]); }
  tickLumps(dt) {
    const L = this.uniforms.uLen.value, speed = 5.4;
    for (const l of this.lumps) {
      l.s += dt * speed * (l.back ? -1 : 1);
      if (!this.calm) { const w = Math.sin(l.s * 7 + l.wob), push = 0.011 * l.big * dt * 60; this.kick(clamp(l.s / L), 0, w * push, push * 0.5, 1.6); }
      if (l.back ? l.s <= 0.15 : l.s >= L - 0.15) { l.over = true; (l.back ? this.kickA : this.kickB).v += 5 * l.big; l.done?.(); }
    }
    this.lumps = this.lumps.filter((l) => !l.over);
  }
  // One small physics step. `floor` is a map of how far the machine sticks out at each spot.
  step(h, t, floor) {
    const { p, q } = this, damp = Math.exp(-h * (this.live > 0.5 ? 1.5 : 2.2)), g = -G * (1 - 0.86 * this.lift.x) * h * h, seg = this.want / (N - 1), breeze = this.calm ? 0 : Math.sin(t * 0.8 + this.kind * 2) * 0.9 * h * h, zg = -9 * h * h + breeze * 0.4, end = this.free ? 1 : 0;
    for (let k = 3; k < N * 3; k += 3) { for (let c = k; c < k + 3; c++) { const x = p[c]; let v = (x - q[c]) * damp; v = v > 0.16 ? 0.16 : v < -0.16 ? -0.16 : v; q[c] = x; p[c] = x + v; } p[k] += breeze * Math.sin(k * 0.07 + t); p[k + 1] += g; p[k + 2] += zg; }
    if (this.held) { const k = this.held.i * 3, s = 0.35; p[k] += (this.held.x - p[k]) * s; p[k + 1] += (this.held.y - p[k + 1]) * s; p[k + 2] += (0.95 - p[k + 2]) * 0.2; }
    this.pin();
    for (let r = 0; r < 3; r++) { this.flip = !this.flip; const last = N - 2; for (let n = 0; n <= last; n++) link(p, this.flip ? n : last - n, 1, seg, 1, end); }
    for (let i = 0; i < N - 2; i++) link(p, i, 2, seg * 1.985, 0.34, end, true);
    for (let i = 0; i < N - 4; i++) link(p, i, 4, seg * 3.86, 0.16, end, true);
    for (let k = 3; k < N * 3; k += 3) { const low = floor.at(p[k], p[k + 1]) + R; if (p[k + 2] < low) { const up = (low - p[k + 2]) * 0.5; p[k + 2] += up; q[k + 2] += up * 0.92; q[k] += (p[k] - q[k]) * 0.03; q[k + 1] += (p[k + 1] - q[k + 1]) * 0.03; } }
    this.pin();
  }
  pin() { const { p, a, b } = this, e = (N - 1) * 3; p[0] = a.x; p[1] = a.y; p[2] = a.z; if (!this.free) { p[e] = b.x; p[e + 1] = b.y; p[e + 2] = b.z; } }
  draw(t, dt) {
    const { p, pos, nor } = this, u = this.uniforms, L = (u.uLen.value = this.rest()), V = Cable.v;
    this.glow += (this.glowTo - this.glow) * Math.min(1, dt * 12); this.dash += (this.dashTo - this.dash) * Math.min(1, dt * 8);
    u.uGlow.value = this.glow; this.fade = (this.fade ?? 1) + ((this.fadeTo ?? 1) - (this.fade ?? 1)) * Math.min(1, dt * 10); u.uFade.value = this.fade; u.uDash.value = this.dash; u.uTime.value = t; u.uLive.value += ((this.live > 0.5 ? 1 : 0) - u.uLive.value) * Math.min(1, dt * 6);
    for (let i = 0; i < 8; i++) { const l = this.lumps[i]; u.uLump.value[i].set(l ? l.s : -9, l ? Math.min(1.3, l.big) : 0); }
    let nx = 0, ny = 0, nz = 1, px, py, pz;
    const at = (k, o) => { const f = clamp(k, 0, 1) * (N - 1), i = Math.min(N - 2, Math.floor(f)), s = f - i, a = Math.max(0, i - 1) * 3, b = i * 3, c = (i + 1) * 3, d = Math.min(N - 1, i + 2) * 3; for (let e = 0; e < 3; e++) { const A = p[a + e], B = p[b + e], C = p[c + e], D = p[d + e]; o[e] = 0.5 * (2 * B + (C - A) * s + (2 * A - 5 * B + 4 * C - D) * s * s + (3 * B - A - 3 * C + D) * s * s * s); } };
    const now = V[0], next = V[1];
    for (let i = 0; i < RINGS; i++) {
      const k = i / (RINGS - 1); at(k, now); at(k + 0.004, next); if (i === RINGS - 1) { at(k - 0.004, next); next[0] = 2 * now[0] - next[0]; next[1] = 2 * now[1] - next[1]; next[2] = 2 * now[2] - next[2]; }
      let tx = next[0] - now[0], ty = next[1] - now[1], tz = next[2] - now[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      let r = R; if (!this.calm) for (const o of this.lumps) { const q = (k * L - o.s) / 0.23; r += 0.082 * o.big * Math.exp(-q * q); }
      for (let j = 0; j <= SIDES; j++) { const w = (j / SIDES) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), X = nx * c + bx * s, Y = ny * c + by * s, Z = nz * c + bz * s, m = (i * (SIDES + 1) + j) * 3; pos[m] = now[0] + X * r; pos[m + 1] = now[1] + Y * r; pos[m + 2] = now[2] + Z * r; nor[m] = X; nor[m + 1] = Y; nor[m + 2] = Z; }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    this.aim(this.plugA, 0, 1, this.kickA.tick(dt), dt); this.aim(this.plugB, N - 1, -1, this.kickB.tick(dt), dt);
    this.pools.forEach((s, i) => { const o = this.lumps[i], on = o && !this.calm; s.visible = Boolean(on) || (i === 0 && this.calm && o); if (o) { at(o.s / L, now); s.position.set(now[0], now[1] - 0.05, 0.03); s.material.uniforms.k.value = 0.5 * o.big; } });
  }
  aim(plug, i, way, kick, dt) {
    const { p } = this, a = i * 3, b = (i + way * 3) * 3, u = plug.userData, to = Cable.t.set(p[b] - p[a], p[b + 1] - p[a + 1], (p[b + 2] - p[a + 2]) * 0.5).normalize();
    u.dir.lerp(to, Math.min(1, dt * 18)).normalize();
    plug.position.set(p[a], p[a + 1], p[a + 2] - 0.17 + kick * 0.5); u.turn.quaternion.setFromUnitVectors(Cable.z, u.dir);
  }
}
Cable.v = [[0, 0, 0], [0, 0, 0]]; Cable.t = new THREE.Vector3(); Cable.z = new THREE.Vector3(0, 0, 1);

// All the cables together, so they can push each other around
export class Tangle {
  constructor(height, wide, tall) { // height(x, y), measured once into a map so the physics can look it up fast
    const s = 0.06, nx = Math.ceil(wide / s) + 1, ny = Math.ceil(tall / s) + 1, map = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) map[j * nx + i] = height(i * s - wide / 2, j * s - tall / 2);
    this.floor = { at: (x, y) => { const i = Math.round((x + wide / 2) / s), j = Math.round((y + tall / 2) / s); return i < 0 || j < 0 || i >= nx || j >= ny ? 0 : map[j * nx + i]; } }; this.list = []; this.left = 0; this.n = 0;
  }
  settle(steps = 900) { for (const c of this.list) { c.slack.x = c.slack.to; } for (let i = 0; i < steps; i++) this.step(1 / 480, 0); for (const c of this.list) c.q.set(c.p); }
  step(h, t) {
    for (const c of this.list) { c.want = c.rest(); c.step(h, t, this.floor); }
    if (this.n++ & 1) return;
    const near = R * 2.05;
    for (let a = 0; a < this.list.length; a++) for (let b = a + 1; b < this.list.length; b++) {
      const A = this.list[a].p, B = this.list[b].p;
      for (let i = 2; i < N - 2; i++) { const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
        for (let j = 2; j < N - 2; j++) { const k = j * 3, dx = B[k] - x; if (dx > near || dx < -near) continue; const dy = B[k + 1] - y; if (dy > near || dy < -near) continue; let dz = B[k + 2] - z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= near) continue; if (d < 1e-4) dz = 0.01; const f = ((near - d) / (d || 1e-4)) * 0.4; A[i * 3] -= dx * f * 0.5; A[i * 3 + 1] -= dy * f * 0.5; A[i * 3 + 2] -= dz * f; B[k] += dx * f * 0.5; B[k + 1] += dy * f * 0.5; B[k + 2] += dz * f; } }
    }
  }
  tick(dt, t) {
    for (const c of this.list) { c.slack.tick(dt); c.lift.tick(dt); c.tickLumps(dt); }
    const h = 1 / 480; this.left = Math.min(this.left + dt, 0.034);
    while (this.left >= h) { this.step(h, t); this.left -= h; }
    for (const c of this.list) c.draw(t, dt);
  }
  // The cable nearest a point on the glass, or null
  pick(x, y, reach = 0.2) { let best = null, far = reach; for (const c of this.list) for (let i = 3; i < N - 3; i++) { const k = i * 3, d = Math.hypot(c.p[k] - x, c.p[k + 1] - y); if (d < far) { far = d; best = { cable: c, i }; } } return best; }
  brush(x, y, vx, vy) { for (const c of this.list) for (let i = 2; i < N - 2; i++) { const k = i * 3, d = Math.hypot(c.p[k] - x, c.p[k + 1] - y); if (d < 0.35) { const f = (1 - d / 0.35) * 0.02; c.q[k] -= clamp(vx * f, -0.02, 0.02); c.q[k + 1] -= clamp(vy * f, -0.02, 0.02); } } }
}
