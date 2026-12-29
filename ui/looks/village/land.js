// The model board: snowy hills, a frozen lake, bottle-brush pines, the railway and the sky behind it.
import { THREE, U, LAND, NOISE, AURORA, Kit, clay, chance, clamp, mix, step, place, round, Spring } from "./kit.js";

/* ---- where everything stands */
export const SPOT = {
  home: { x: -12.9, z: -9.9, y: 3.95 }, barns: [{ x: -18.1, z: -5.0, y: 3.0 }, { x: -7.7, z: -5.6, y: 3.0 }],
  houses: [{ x: 11.9, z: -4.0, y: 1.35, yaw: -0.05 }, { x: 6.1, z: -3.9, y: 1.35, yaw: 0.16 }, { x: 17.6, z: -3.9, y: 1.35, yaw: -0.2 }, { x: 18.4, z: -14.0, y: 4.1, yaw: -0.16 }],
  platform: { x: -10.5, z: 11.2, y: 0.45, w: 14.4, d: 5.7 }, field: { y: 0.55 },
};
const H1 = (x, z) => { let h = Math.imul((x | 0) * 374761393 + (z | 0) * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vn(x, z) { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(H1(i, j), H1(i + 1, j), f), mix(H1(i, j + 1), H1(i + 1, j + 1), f), g); }

/* ---- the railway: one loop, measured in steps along it */
class Track {
  constructor() {
    const pts = [[-17.5, 0.55, 7.2], [-11, 0.55, 7.2], [-6.8, 0.75, 6.7], [-3.2, 1.55, 5.1], [0.6, 1.9, 2.8], [4.8, 1.65, 0.6], [9.6, 1.45, -0.3], [15.6, 1.45, -0.4], [20.4, 1.7, -1.6], [22.9, 2.4, -4.8], [21.4, 3.2, -8.6], [16.6, 3.75, -10.2], [10.4, 3.7, -9.9], [4.6, 3.3, -9.8], [-1.2, 2.8, -9.8], [-6.2, 2.4, -9], [-12, 1.8, -7], [-18.2, 1.3, -5], [-20.2, 0.95, -1.2], [-20.7, 0.65, 3], [-19.9, 0.55, 5.9]].map((p) => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal"); curve.arcLengthDivisions = 1200;
    this.length = curve.getLength(); this.n = 1400; this.p = curve.getSpacedPoints(this.n); this.p.pop();
    this.grid = new Int16Array(72 * 52); for (let j = 0; j < 52; j++) for (let i = 0; i < 72; i++) this.grid[j * 72 + i] = this.scan(i - 36, j - 26, 0, this.n, 4);
    this.home = this.near(-10.2, 7.2).d; this.tunnel = [this.near(-5.6, -9.1).d, this.near(-20.4, 0.1).d];
  }
  at(d, out = {}) { const u = ((d / this.length) % 1 + 1) % 1 * this.n, i = Math.floor(u) % this.n, f = u - Math.floor(u), a = this.p[i], b = this.p[(i + 1) % this.n]; out.x = mix(a.x, b.x, f); out.y = mix(a.y, b.y, f); out.z = mix(a.z, b.z, f); return out; }
  scan(x, z, low, high, by) { let best = 1e9, i = 0; for (let k = low; k < high; k += by) { const p = this.p[(k + this.n) % this.n], dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz; if (d < best) { best = d; i = (k + this.n) % this.n; } } return i; }
  near(x, z, low = 0, high = 1) { // a rough answer from the grid, then a close look around it
    let i; if (low === 0 && high === 1) { const g = this.grid[clamp(Math.round(z) + 26, 0, 51) * 72 + clamp(Math.round(x) + 36, 0, 71)]; i = this.scan(x, z, g - 24, g + 24, 2); } else i = this.scan(x, z, Math.floor(low * this.n), Math.floor(high * this.n), 1);
    const p = this.p[i]; return { dist: Math.hypot(p.x - x, p.z - z), y: p.y, d: (i / this.n) * this.length, i }; }
  hidden(d) { d = ((d % this.length) + this.length) % this.length; return d > this.tunnel[0] && d < this.tunnel[1]; }
}
export const track = new Track();

const LAKE = { x: 0.2, z: 0.1, rx: 6.4, rz: 5.0, y: 0.18 };
export const lakeAt = (x, z) => { const a = Math.atan2(z - LAKE.z, x - LAKE.x); return Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5 + 2)); };
const hill = (x, z, cx, cz, rx, rz, a = 0.55, b = 1.2) => 1 - step(a, b, Math.hypot((x - cx) / rx, (z - cz) / rz));

const MOUNDS = [[2.3, 1.0, 3.3], [-1.6, 0.8, 2.2]].map(([back, a, b], i) => { const p = track.at(track.tunnel[i] + back); return { x: p.x - i * 0.5, z: p.z, y: p.y + 2.9, a, b }; }); // the hill bulges over each tunnel mouth

export function height(x, z) {
  let h = 0.5 + 0.55 * vn(x * 0.13 + 40, z * 0.13 + 40) + 0.16 * vn(x * 0.42, z * 0.42);
  h = mix(h, 3.05 + 0.25 * vn(x * 0.3, z * 0.3), hill(x, z, -13, -7.4, 9.6, 6.4, 0.7, 1.25));            // your hill
  h = Math.max(h, 4.0 * hill(x, z, -13.2, -12, 8.6, 5.6, 0.5, 1.15));
  h += (3.1 + 0.5 * vn(x * 0.2, 7)) * step(-5.4, -9.2, z) * step(-3, 3, x);                                 // the upper street
  h += (0.4 + 1.9 * vn(x * 0.17 + 5, z * 0.2)) * step(-15.5, -20, z) * step(6, 14, x) * 0.7; h -= 2.2 * step(-14, -22, z) * (1 - step(6, 14, x)) * step(-9, -4, x);
  h += 2.6 * step(20.5, 27, Math.abs(x + (x > 0 ? -1.5 * step(-2, 5, z) : 0))) * (0.6 + 0.8 * vn(x * 0.2, z * 0.2 + 3));
  h += 0.7 * step(16.4, 19.5, z);
  h = mix(h, SPOT.field.y + 0.12 * vn(x * 0.3, z * 0.3), hill(x, z, 11.4, 10.4, 10.4, 6.9, 0.86, 1.1));
  const pad = (s, r, y = s.y) => { const w = 1 - step(r, r * 1.55, Math.hypot(x - s.x, z - s.z)); if (w > 0) h = mix(h, y, w); };
  pad(SPOT.home, 3.2); SPOT.barns.forEach((b) => pad(b, 3.2)); SPOT.houses.forEach((b) => pad(b, 2.5));
  const pf = SPOT.platform, w = (1 - step(0, 1.6, Math.abs(x - pf.x) - pf.w / 2)) * (1 - step(0, 1.6, Math.abs(z - pf.z) - pf.d / 2)); if (w > 0) h = mix(h, pf.y - 0.05, w);
  for (const m of MOUNDS) { const w = 1 - step(m.a, m.b, Math.hypot(x - m.x, z - m.z)); if (w > 0) h = mix(h, Math.max(h, m.y), w); }
  const t = track.near(x, z); if (!track.hidden(t.d) && t.dist < 3) h = mix(h, t.y - 0.16, 1 - step(1.0, 2.9, t.dist));
  const l = lakeAt(x, z); if (l < 1.2) h = mix(h, -1.1, 1 - step(0.9, 1.16, l));
  return h;
}

/* ---- a painted top-down plan: worn paths, soft contact shadows, rail bed */
class Plan {
  constructor() { const c = (this.c = document.createElement("canvas")); c.width = 1120; c.height = 920; const g = (this.g = c.getContext("2d")); g.fillStyle = "rgb(255,0,0)"; g.fillRect(0, 0, c.width, c.height); g.scale(20, 20); g.translate(-LAND.x, -LAND.z); g.lineCap = g.lineJoin = "round"; }
  spot(x, z, r, k = 0.5, squash = 1) { const g = this.g; g.save(); g.translate(x, z); g.scale(1, squash); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgba(0,0,0,${k})`); f.addColorStop(0.55, `rgba(0,0,0,${k * 0.6})`); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); }
  path(pts, w, color, blur = 0) { const g = this.g; g.strokeStyle = color; g.lineWidth = w; g.filter = blur ? `blur(${blur}px)` : "none"; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); g.filter = "none"; }
  done() { const t = new THREE.CanvasTexture(this.c); t.flipY = false; t.anisotropy = 4; U.uPaint.value = t; }
}

function board(w, d, nx, nz, cx, cz, h, mat) {
  const p = new Float32Array((nx + 1) * (nz + 1) * 3), n = new Float32Array(p.length), c = new Float32Array(p.length).fill(1), idx = [], X = (i) => cx - w / 2 + (w * i) / nx, Z = (j) => cz - d / 2 + (d * j) / nz, hs = new Float32Array((nx + 1) * (nz + 1)), at = (i, j) => hs[clamp(j, 0, nz) * (nx + 1) + clamp(i, 0, nx)];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hs[j * (nx + 1) + i] = h(X(i), Z(j));
  for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k += 3) { p[k] = X(i); p[k + 1] = at(i, j); p[k + 2] = Z(j); const gx = (at(i + 1, j) - at(i - 1, j)) / ((2 * w) / nx), gz = (at(i, j + 1) - at(i, j - 1)) / ((2 * d) / nz), l = Math.hypot(gx, 1, gz); n[k] = -gx / l; n[k + 1] = 1 / l; n[k + 2] = -gz / l; if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.frustumCulled = false; m.heights = hs; return m;
}

export class Land {
  constructor(scene, lamps) {
    this.scene = scene; this.lamps = lamps; const plan = (this.plan = new Plan());
    const f = U.uField.value, fx = f.x, fz = f.y, fw = 1 / f.z, fd = 1 / f.w, inside = (x, z) => x > fx + 0.36 && x < fx + fw - 0.36 && z > fz + 0.36 && z < fz + fd - 0.36;
    const raw = new Float32Array(251 * 165); let at = 0; scene.add(board(70, 46, 250, 164, 0, -2, (x, z) => (raw[at++] = height(x, z)) - (inside(x, z) ? 0.7 : 0), clay({ land: true })));
    const low = (x, z) => { const u = clamp((x + 35) / 0.28, 0, 249.99), w = clamp((z + 25) / (46 / 164), 0, 163.99), i = u | 0, j = w | 0, k = j * 251 + i; return mix(mix(raw[k], raw[k + 1], u - i), mix(raw[k + 251], raw[k + 252], u - i), w - j); };
    const patch = board(fw, fd, 200, 182, fx + fw / 2, fz + fd / 2, height, clay({ land: true, field: true })); patch.castShadow = false; patch.position.y = 0.015; scene.add(patch);
    // heights for the shader, so things know how far off the snow they are
    const gw = 168, gd = 138, hs = new Uint16Array(gw * gd); for (let j = 0; j < gd; j++) for (let i = 0; i < gw; i++) hs[j * gw + i] = THREE.DataUtils.toHalfFloat(low(LAND.x + ((i + 0.5) / gw) * LAND.w, LAND.z + ((j + 0.5) / gd) * LAND.d));
    const t = new THREE.DataTexture(hs, gw, gd, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uGround.value = t;
    this.lake(); this.rails(); this.bridge(); this.tunnels(); this.peaks(); this.sky(); this.trees();
  }

  lake() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 13).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, uRes: { value: new THREE.Vector2(1, 1) } },
      vertexShader: "varying vec3 vW; varying vec4 vS; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; vS=gl_Position; }",
      fragmentShader: `varying vec3 vW; varying vec4 vS; uniform sampler2D uLight; uniform vec4 uMap; uniform float uTime,uWake; uniform vec3 uFlash; ${NOISE} ${AURORA}
        vec2 h22(vec2 p){ return vec2(h12(p),h12(p+17.3)); }
        float crack(vec2 p){ vec2 n=floor(p),f=fract(p); float a=9.,b=9.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),o=h22(n+g); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return b-a; }
        void main(){
          vec2 s=vS.xy/vS.w; vec2 p=vW.xz; float e=vn(p*.9)+.5*vn(p*2.3);
          vec2 wob=vec2(vn(p*1.7+3.)-.5,vn(p*1.7+9.)-.5);
          vec3 c=mix(vec3(.008,.09,.17),vec3(.03,.27,.36),smoothstep(5.,-6.,vW.z)*.8+.2*e);
          vec3 au=aurora(vec2(s.x*1.6+wob.x*.25,.62-(vW.z+5.)*.075+wob.y*.12),uTime); c+=au*.95;
          vec2 mu=(p-uMap.xy)*uMap.zw; vec3 w=vec3(0.); for(int i=0;i<9;i++){ float k=float(i); w+=texture2D(uLight,mu+vec2(wob.x*.004*k,-.0125*k-.006)).rgb*exp(-k*.23); } c+=w*vec3(.22,.19,.16);
          float k1=crack(p*.42+wob*.3), k2=crack(p*1.15+4.); c+=vec3(.35,.75,.85)*(smoothstep(.028,.0,k1)*.55+smoothstep(.03,.0,k2)*.16*smoothstep(.4,.8,vn(p*.6)));
          float r=length((p-vec2(.2,.1))/vec2(6.4,5.)); float drift=smoothstep(.84,1.07,r+(e-.75)*.2)+.35*smoothstep(.92,1.12,vn(p*vec2(.5,1.5)+2.)+.35*vn(p*3.)-.1);
          vec3 snow=vec3(.16,.33,.58)+texture2D(uLight,mu).rgb*.8+au*.18; c=mix(c,snow,clamp(drift,0.,.92));
          float gl=step(.985,h12(floor(p*13.)))*pow(.5+.5*sin(uTime*1.7+h12(floor(p*13.)+2.)*40.),9.); c+=gl*vec3(.8,1.,1.2);
          c+=uFlash*.35; gl_FragColor=vec4(c*uWake,1.);
        }` }));
    m.position.set(0.2, LAKE.y, 0.1); this.scene.add(m); this.ice = m;
  }

  rails() {
    const k = new Kit(), n = track.n, side = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), ends = [];
    for (const off of [-0.36, 0.36]) {
      const pos = [], idx = []; for (let i = 0; i <= n; i += 2) { const a = track.p[i % n], b = track.p[(i + 2) % n]; t.subVectors(b, a); side.crossVectors(t, up).normalize(); for (const [s, y] of [[-0.05, 0], [-0.05, 0.11], [0.05, 0.11], [0.05, 0]]) pos.push(a.x + side.x * (off + s), a.y + y, a.z + side.z * (off + s)); }
      const rows = pos.length / 12; for (let i = 0; i < rows - 1; i++) for (let q = 0; q < 3; q++) { const a = i * 4 + q; idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); k.add(flat, 0xb7c4d6);
    }
    const rail = k.mesh(clay({ cover: 0.12, side: THREE.DoubleSide }), false); this.scene.add(rail);
    const count = Math.floor(track.length / 0.52), tie = new Kit().box(1.24, 0.1, 0.24, 0xffffff, 0, 0, 0, { r: 0.03 }).geo(), ties = new THREE.InstancedMesh(tie, clay({ cover: 0.35 }), count), r = chance(4), col = new THREE.Color();
    for (let i = 0; i < count; i++) { const d = i * 0.52, a = track.at(d), b = track.at(d + 0.1); ties.setMatrixAt(i, place(a.x, a.y - 0.02, a.z, 0, Math.atan2(b.x - a.x, b.z - a.z) + r(-0.05, 0.05), 0)); ties.setColorAt(i, col.set(0x7a4a36).multiplyScalar(r(0.75, 1.2))); }
    ties.receiveShadow = true; this.scene.add(ties);
    let run = []; for (let d = 0; d <= track.length; d += 0.4) { const p = track.at(d); if (track.hidden(d) || lakeAt(p.x, p.z) < 1) { if (run.length > 1) ends.push(run); run = []; } else run.push([p.x, p.z]); } ends.push(run);
    for (const e of ends) { this.plan.path(e, 2.1, "rgba(120,60,0,.55)", 6); this.plan.path(e, 1.35, "rgba(90,210,0,.8)", 2); }
  }

  bridge() { // a stone viaduct over the ice
    const k = new Kit(), stone = 0xb88f86, dark = 0x8a625f, first = track.near(-4.2, 5.6, 0, 0.4).d, last = track.near(6.6, 0, 0, 0.4).d, span = (last - first) / 7;
    for (let i = 0; i < 7; i++) {
      const a = track.at(first + span * i), b = track.at(first + span * (i + 1)), ang = Math.atan2(b.x - a.x, b.z - a.z), len = Math.hypot(b.x - a.x, b.z - a.z), y = Math.min(a.y, b.y), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, tall = y + 0.6;
      const s = new THREE.Shape(); s.moveTo(-len / 2 - 0.03, -tall); s.lineTo(-len / 2 - 0.03, -0.1); s.lineTo(len / 2 + 0.03, -0.1); s.lineTo(len / 2 + 0.03, -tall); s.lineTo(len / 2 - 0.2, -tall); const rad = len / 2 - 0.2, top = -0.42 - rad; s.lineTo(rad, top); s.absarc(0, top, rad, 0, Math.PI, false); s.lineTo(-rad, -tall);
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.44, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -0.72);
      k.add(g, stone, [mx, y, mz], [0, ang - Math.PI / 2, 0]);
      for (const q of [-0.76, 0.76]) { const dx = Math.cos(ang) * q, dz = -Math.sin(ang) * q; k.box(len + 0.08, 0.2, 0.16, dark, mx + dx, (a.y + b.y) / 2 + 0.02, mz + dz, { turn: [0, ang - Math.PI / 2, Math.atan2(b.y - a.y, len)], r: 0.04 }); }
      const dx = Math.cos(ang), dz = -Math.sin(ang); // a pier, stepped, at each joint
      if (i) k.box(0.42, tall + 0.1, 1.86, dark, a.x, a.y - tall / 2 - 0.1, a.z, { turn: [0, ang - Math.PI / 2, 0], r: 0.05 });
      if (i % 2) for (const q of [-0.92, 0.92]) { const x = a.x + dx * q, z = a.z + dz * q; k.tube(0.035, 0.05, 0.85, 0x3a2b3c, x, a.y + 0.4, z, { seg: 6 }); k.ball(0.13, 0xffc26a, x, a.y + 0.9, z, { glow: 5, seg: 1 }); if (q > 0) this.lamps.add(x, z, 2.6, 0xffa24a, 0.55); }
    }
    this.scene.add(k.mesh(clay({ cover: 0.9 })));
  }

  tunnels() {
    const k = new Kit();
    for (const [d, out] of [[track.tunnel[0] - 0.4, -1], [track.tunnel[1] + 0.3, 1]]) {
      const a = track.at(d), b = track.at(d + 0.2), ang = Math.atan2((b.x - a.x) * out, (b.z - a.z) * out);
      const ring = new THREE.Shape(); ring.moveTo(-1.4, -0.6); ring.lineTo(-1.4, 1.35); ring.absarc(0, 1.35, 1.4, Math.PI, 0, true); ring.lineTo(1.4, -0.6); ring.lineTo(1.02, -0.6); ring.lineTo(1.02, 1.35); ring.absarc(0, 1.35, 1.02, 0, Math.PI, false); ring.lineTo(-1.02, -0.6);
      const g = new THREE.ExtrudeGeometry(ring, { depth: 0.6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 14 });
      k.add(g, 0xa77d80, [a.x, a.y, a.z], [0, ang, 0]);
      const inside = new THREE.CylinderGeometry(1.06, 1.06, 3.4, 16, 1, true); inside.rotateX(Math.PI / 2); k.add(inside, 0x241a34, [a.x - Math.sin(ang) * 1.5, a.y + 1.3, a.z - Math.cos(ang) * 1.5], [0, ang, 0]);
      k.add(new THREE.CircleGeometry(1.3, 16), 0x170f26, [a.x - Math.sin(ang) * 0.35, a.y + 0.95, a.z - Math.cos(ang) * 0.35], [0, ang, 0], [1, 1.35, 1]);
      const sx = Math.cos(ang), sz = -Math.sin(ang); for (const q of [-1.4, 1.4]) { const x = a.x + sx * q + Math.sin(ang) * 0.8, z = a.z + sz * q + Math.cos(ang) * 0.8; k.ball(0.13, 0xffc26a, x, a.y + 1.5, z, { glow: 5, seg: 1 }); this.lamps.add(x, z, 2.4, 0xffa24a, 0.6); }
    }
    this.scene.add(k.mesh(clay({ cover: 0.95, side: THREE.DoubleSide })));
  }

  peaks() {
    const ridge = (x, z) => { let s = 0, a = 1, f = 0.075; for (let i = 0; i < 5; i++) { s += a * (1 - Math.abs(vn(x * f + i * 17, z * f + i * 5) * 2 - 1)); a *= 0.46; f *= 2.1; } return s / 1.8; };
    const h = (x, z) => -19.5 + 14.5 * ridge(x, z) * (0.62 + 0.38 * step(3, 24, Math.abs(x - 1))) * step(-25, -36, z) + 1.6 * step(-40, -58, z);
    const m = board(150, 40, 190, 50, 0, -45, h, clay({ land: true })); m.castShadow = m.receiveShadow = false; this.scene.add(m);
  }

  sky() {
    const g = new THREE.PlaneGeometry(2, 2), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...U, uView: { value: new THREE.Vector3(1.6, 0, 0) } },
      vertexShader: "varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }",
      fragmentShader: `varying vec2 u; uniform float uTime,uWake,uDim; uniform vec3 uView,uFlash; ${NOISE} ${AURORA}
        void main(){ vec2 p=vec2((u.x-.5)*uView.x*2.+uView.y,(u.y-.835)*4.4+uView.z);
          vec3 c=mix(vec3(.10,.42,.52),vec3(.012,.085,.20),smoothstep(-.1,.8,p.y)); c+=vec3(.55,.16,.26)*exp(-max(p.y+.05,0.)*5.5)*.6;
          c+=aurora(p,uTime)*1.35; vec2 s=u*vec2(uView.x*160.,160.); float r=h12(floor(s)); c+=step(.988,r)*smoothstep(.35,.0,length(fract(s)-.5))*(.5+.5*sin(uTime*(1.+r*3.)+r*99.))*vec3(1.3,1.4,1.6);
          c=c*(1.-uDim*.5)+uFlash*.12; gl_FragColor=vec4(c*uWake,1.); }` }));
    m.frustumCulled = false; m.renderOrder = 5; this.scene.add(m); this.night = m;
  }

  trees() { // bottle-brush pines, like the ones in shop windows
    const k = new Kit(), tiers = 9, seg = 14;
    for (let t = 0; t < tiers; t++) {
      const y = 0.28 + t * 0.235, r = 0.78 * (1 - t / tiers) ** 0.85 + 0.05, pos = [], col = []; const c = (v) => col.push(v, v, v);
      for (let i = 0; i < seg * 2; i++) { const a = (i / (seg * 2)) * 6.283 + t * 0.7, b = ((i + 1) / (seg * 2)) * 6.283 + t * 0.7, ra = r * (i % 2 ? 0.74 : 1.06), rb = r * (i % 2 ? 1.06 : 0.74), da = i % 2 ? 0.05 : -0.08, db = i % 2 ? -0.08 : 0.05;
        pos.push(0, y + 0.4, 0, Math.cos(b) * rb, y + db, Math.sin(b) * rb, Math.cos(a) * ra, y + da, Math.sin(a) * ra); c(0.42); c(i % 2 ? 1.15 : 0.62); c(i % 2 ? 0.62 : 1.15); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); k.add(g, 0xffffff);
    }
    k.tube(0.07, 0.1, 0.6, 0x5a3b2c, 0, 0.1, 0, { seg: 6 });
    const r = chance(77), spots = [], paints = [0x12806a, 0x0f6d68, 0x1c9a72, 0x146a86, 0x2fae86, 0x0f5a62, 0x6fd6b8, 0xf0709a], S = SPOT;
    const clear = (x, z, own) => track.near(x, z).dist > 1.7 && lakeAt(x, z) > 1.12 && !(x > 2.4 && x < 21 && z > 1 && z < 18.4) && !(x > -20 && x < -3 && z > 5 && z < 17.4) && Math.hypot(x - S.home.x, z - S.home.z) > 3.9 && S.barns.every((b) => Math.abs(x - b.x) > 3.6 || Math.abs(z - b.z - 1.2) > 3.6) && S.houses.every((b) => Math.abs(x - b.x) > 2.9 || Math.abs(z - b.z) > 2.9) && !(z > -3 && z < 1.5 && x > 2 && x < 21.5) && !(z > -13 && z < -6.6 && x > 12.5 && x < 22) && !(Math.abs(x) < 4.4 && z > 5 && z < 18) && !(x < -5.4 && z > -1.6 && z < 3.2 && x > -14) && !(x < -6 && x > -20 && z > -3.6 && z < 1.4) && spots.every((o) => Math.hypot(o.x - x, o.z - z) > 0.72 * (o.s + 0.55));
    const zones = [[46, -4, 14.5, -18, -11.5], [20, -30, -21, -19, -4], [14, -8, -4, -20, -13], [34, 21, 31, -19, 4], [24, 21, 29, 4, 18], [14, -28, -20.8, 4, 17], [9, -8, -4.6, -4, 4], [10, 2, 22, -8.2, -6.2], [5, -21, -17, -17, -13.5], [10, -8, 3, 5, 9]];
    for (const [n, x0, x1, z0, z1] of zones) for (let i = 0, tries = 0; i < n && tries < 400; tries++) { const x = r(x0, x1), z = r(z0, z1); if (clear(x, z)) { spots.push({ x, z, s: r(0.62, 1.25), yaw: r(0, 6), c: paints[Math.floor(r() ** 1.35 * paints.length)] }); i++; } }
    for (const [x, z, s] of [[-15.2, 18.6, 1.5], [-13.2, 19.4, 1.15], [-17.2, 16.6, 1.15], [17.2, 18.9, 1.4], [15.4, 20.3, 1.1], [18.7, 16.2, 1.0], [-3.6, -5.0, 0.8], [-4.3, -5.7, 1.2], [-3.1, -6.8, 0.85], [20.2, 3.4, 1.15], [21.3, 5.0, 0.9], [19.9, 13.6, 1.1]]) spots.push({ x, z, s, yaw: r(0, 6), c: paints[Math.floor(r(0, 5))] });
    const mat = clay({ cover: 0.3 }), all = (this.pines = new THREE.InstancedMesh(k.geo(), mat, spots.length)), col = new THREE.Color();
    spots.forEach((t, i) => { t.y = height(t.x, t.z) - 0.05; t.tall = r(0.92, 1.25); t.lean = new Spring(0, 90, 5); t.pop = 0; all.setMatrixAt(i, place(t.x, t.y, t.z, 0, t.yaw, 0, t.s, t.s * t.tall, t.s)); all.setColorAt(i, col.set(t.c).multiplyScalar(r(0.85, 1.2))); this.plan.spot(t.x, t.z, t.s * 1.15, 0.5); });
    all.castShadow = all.receiveShadow = true; all.frustumCulled = false; this.spots = spots; this.scene.add(all);
  }
  // grow (0 to 1 per tree, at opening) and shake
  frame(dt, wake) {
    let any = false;
    this.spots.forEach((t, i) => { const g = wake >= 3 ? 1 : Math.max(0, pop(clamp((wake - 0.15 - (Math.hypot(t.x, t.z + 2) / 30) * 0.8) / 0.7))); if (g === t.pop && Math.abs(t.lean.v) + Math.abs(t.lean.at) < 0.002) return; t.pop = g; t.lean.tick(dt); any = true; this.pines.setMatrixAt(i, place(t.x, t.y, t.z, 0, t.yaw, 0, t.s * (0.5 + 0.5 * g), t.s * t.tall * Math.max(0.001, g), t.s * (0.5 + 0.5 * g))); const e = this.pines.instanceMatrix.array, o = i * 16; e[o + 4] += t.lean.at * t.s; });
    if (any) this.pines.instanceMatrix.needsUpdate = true;
  }
}
export const pop = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); // back-out
