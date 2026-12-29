// Shared bits: materials with shine, geometry helpers, springs, and the light everything reflects.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const PI = Math.PI, TAU = PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(b, a, Math.exp(-rate * dt));
export const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const ease = {
  out: (t) => 1 - (1 - t) ** 3, in: (t) => t ** 3, inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, line: (t) => t,
  bounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};

export class Spring {
  constructor(x = 0, k = 170, c = 14) { this.x = this.to = x; this.v = 0; this.k = k; this.c = c; }
  step(dt) { for (let n = Math.ceil(dt / 0.006), h = dt / n; n-- > 0;) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  set(x) { this.x = this.to = x; this.v = 0; }
}

/* ---- geometry */

export const box = (w, h, d, r = 0.06, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, seg = 20) => new THREE.CylinderGeometry(a, b, h, seg);
export const ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
export const torus = (R, r, a = 10, b = 28, arc = TAU) => new THREE.TorusGeometry(R, r, a, b, arc);
export const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const slab = (shape, depth, bevel = 0.04, seg = 2) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 14 }); g.translate(0, 0, -depth / 2); return g; };
export const tube = (pts, r, seg = 24, sides = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, sides, closed);
export function poly(points) { const s = new THREE.Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }
export function gear(r, teeth, thick, hole = 0.3) {
  const p = [];
  for (let i = 0; i < teeth; i++) for (const [f, k] of [[0, 0.8], [0.18, 0.8], [0.3, 1], [0.62, 1], [0.74, 0.8]]) { const a = ((i + f) / teeth) * TAU; p.push([Math.cos(a) * r * k, Math.sin(a) * r * k]); }
  const s = poly(p), h = new THREE.Path(); h.absarc(0, 0, r * hole, 0, TAU, true); s.holes.push(h);
  return slab(s, thick, 0.025, 1);
}
export function star(points, R, r) { const p = []; for (let i = 0; i < points * 2; i++) { const a = (i / points) * PI + PI / 2, k = i % 2 ? r : R; p.push([Math.cos(a) * k, Math.sin(a) * k]); } return poly(p); }
export function cutGem(r = 0.2, h = 0.26, n = 8) { // brilliant cut: flat top, belt, point
  const v = [], ring = (rr, y, off) => Array.from({ length: n }, (_, i) => [Math.cos(((i + off) / n) * TAU) * rr, y, Math.sin(((i + off) / n) * TAU) * rr]);
  const top = ring(r * 0.58, h * 0.4, 0), belt = ring(r, h * 0.12, 0.5), T = [0, h * 0.42, 0], B = [0, -h * 0.62, 0];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; v.push(T, top[j], top[i], top[i], top[j], belt[i], top[j], belt[j], belt[i], belt[i], belt[j], B); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals(); return g;
}
export function coinGeometry(r = 0.2, t = 0.07, seg = 18, laid = false) {
  const g = laid ? lathe([[0, t * 0.62], [r * 0.24, t * 0.62], [r * 0.34, t * 0.3], [r * 0.7, t * 0.3], [r * 0.8, t * 0.5], [r * 0.95, t * 0.5], [r, t * 0.3], [r, -t * 0.5]].reverse(), seg) : lathe([[0, t * 0.62], [r * 0.24, t * 0.62], [r * 0.34, t * 0.3], [r * 0.7, t * 0.3], [r * 0.78, t * 0.5], [r * 0.95, t * 0.5], [r, t * 0.3], [r, -t * 0.3], [r * 0.95, -t * 0.5], [r * 0.78, -t * 0.5], [r * 0.7, -t * 0.3], [0, -t * 0.3]].reverse(), seg);
  g.deleteAttribute("uv"); return g;
}

const V3 = (a) => new THREE.Vector3(...a), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const place = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V3(p), _q.setFromEuler(_e.set(...r)).clone(), typeof s === "number" ? new THREE.Vector3(s, s, s) : V3(s));

// Collects lots of small pieces and turns them into a few meshes, one per material.
export class Build {
  constructor(seed = 1) { this.bins = {}; this.r = rng(seed); }
  add(kind, geo, color, p, r, s, vary = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    g.applyMatrix4(p?.isMatrix4 ? p : place(p, r, s));
    const c = new THREE.Color(color); if (vary) c.offsetHSL((this.r() - 0.5) * vary * 0.12, 0, (this.r() - 0.5) * vary);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(n).fill(KINDS.indexOf(kind)), 1)); (this.bins[kind] ??= []).push(g); return this;
  }
  each(fn) { const v = new THREE.Vector3(); for (const list of Object.values(this.bins)) for (const g of list) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } } return this; }
  shade(fn) { const v = new THREE.Vector3(); for (const [kind, list] of Object.entries(this.bins)) for (const g of list) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const k = fn(v.fromBufferAttribute(p, i), kind); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } } return this; }
  group(mats, { cast = true, receive = true } = {}) { // everything in one mesh, so there's little to draw
    const out = new THREE.Group(), list = Object.values(this.bins).flat(), m = new THREE.Mesh(mergeGeometries(list), mats.solid); m.castShadow = cast; m.receiveShadow = receive; out.add(m); for (const g of list) g.dispose(); this.bins = {}; return out;
  }
}

/* ---- materials */

export const time = { value: 0 }, sweep = { value: -40 };
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// what each kind of thing is made of: how rough, how metal, how much it reflects
export const KINDS = ["paint", "wood", "stave", "stone", "metal", "coin", "gem", "jelly", "cloth"];
const ROUGH = [0.42, 0.5, 0.55, 0.86, 0.25, 0.3, 0.04, 0.05, 0.95], METAL = [0, 0, 0, 0, 1, 1, 0, 0, 0], REFLECT = [0.34, 0.26, 0.26, 0.2, 0.88, 0.8, 0.9, 0.8, 0.2];
const list = (a) => `float[9](${a.map((n) => n.toFixed(3)).join(",")})`;
export function material(kind, more = {}) {
  const solid = kind === "solid", m = new THREE.MeshStandardMaterial({ vertexColors: solid, side: solid ? THREE.DoubleSide : THREE.FrontSide, shadowSide: solid ? THREE.BackSide : null, envMap: shine.tex, ...more });
  const u = (m.userData.u = { uDead: { value: 0 }, uFlash: { value: 0 }, uTime: time, uSweep: sweep, uKind: { value: solid ? -1 : KINDS.indexOf(kind) } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aK;uniform float uKind;varying vec3 vObj,vWld;varying float vId,vK;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vObj=position; vId=0.; vK=uKind<0.?aK:uKind; vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp; vId=fract(float(gl_InstanceID)*.61803);
        #endif
        vWld=(modelMatrix*wp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vObj,vWld;varying float vId,vK;uniform float uDead,uFlash,uTime,uSweep;${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float uKind=floor(vK+.5); int ik=int(uKind);
        if(uKind>.5&&uKind<2.5){ vec3 fnn=abs(normalize(cross(dFdx(vObj),dFdy(vObj))));
          vec3 gp=uKind>1.5?vec3(vObj.y*1.3,vObj.x*17.,vObj.z*17.):fnn.x>.7?vec3(vObj.z*1.1,vObj.y*15.,3.):vec3(vObj.x*1.1,vObj.y*15.,vObj.z*15.);
          float gr=n3(gp+n3(gp*.35)*2.5); diffuseColor.rgb*=.74+.4*smoothstep(.28,.62,gr); }
        if(uKind>3.5&&uKind<5.5) diffuseColor.g+=.1*max(0.,diffuseColor.r-diffuseColor.b);
        if(uKind>4.5&&uKind<5.5){ float rr=length(vObj.xz)*5.; diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.42,.25),smoothstep(.26,.36,rr)*smoothstep(.82,.7,rr)*.75+smoothstep(.97,1.,rr)*.35)*(.86+.2*vId); }
        if(uKind>2.5&&uKind<3.5) diffuseColor.rgb*=.84+.32*(n3(vWld*2.6)*.6+n3(vWld*9.)*.4);`)
      .replace("#include <metalnessmap_fragment>", `float metalnessFactor=${list(METAL)}[ik]; roughnessFactor=${list(ROUGH)}[ik];`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
        float kEnv=${list(REFLECT)}[ik]; iblIrradiance*=kEnv; radiance*=kEnv;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if(uKind>5.5&&uKind<6.5) normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)))*-1.; if(uKind>5.5&&uKind<6.5&&dot(normal,normalize(vViewPosition))<0.) normal=-normal;`)
      .replace("#include <opaque_fragment>", `
        if(uKind>5.5&&uKind<7.5){ vec3 gv=normalize(vViewPosition); float fr=pow(max(0.,1.-abs(dot(normal,gv))),3.);
          vec3 inN=normalize(vec3(normal.y,-normal.x,normal.z*.6)+normal*.35);
          outgoingLight=outgoingLight*.5+diffuseColor.rgb*(getIBLRadiance(gv,inN,.05)*.85+.12)+fr*(diffuseColor.rgb*.5+.1); }
        if(uKind>4.5&&uKind<5.5){ float tw=sin(uTime*(1.4+vId*2.)+vId*90.); outgoingLight+=vec3(1.,.82,.45)*2.2*smoothstep(.99,1.,tw); }
        if(uKind>3.5&&uKind<6.5){ if(uKind<5.5){ float gl=dot(outgoingLight,vec3(.45,.5,.05)); outgoingLight=outgoingLight*mix(vec3(.78,.54,.42),vec3(1.22),smoothstep(.06,.55,gl))+diffuseColor.rgb*vec3(.17,.13,.1); outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.2+.06,smoothstep(.8,1.8,gl)*.6); } float sw=(vWld.x*.8+vWld.y*.55-vWld.z*.25)-uSweep; outgoingLight+=(diffuseColor.rgb*.8+.2)*.55*exp(-sw*sw*7.); }
        float lum=dot(outgoingLight,vec3(.3,.55,.15)); outgoingLight=mix(outgoingLight,lum*vec3(.62,.56,.78),uDead*.82)*(1.-uDead*.42);
        outgoingLight=mix(outgoingLight,vec3(1.55,1.12,.42),uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "loot";
  return m;
}
const shine = { tex: null }; export const M = {}, reflections = (tex) => { shine.tex = tex; Object.assign(M, materials()); };
export const materials = () => ({ solid: material("solid"), coin: material("coin", { color: "#ffb91f" }), jewel: material("gem") });

/* ---- what the gold reflects: a warm room, a bright window, a few cool cards */

export function lightBox(renderer) {
  const s = new THREE.Scene(), card = (color, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 p;void main(){vec3 lo=vec3(.3,.11,.13),mid=vec3(.72,.46,.38),hi=vec3(1.05,.86,.72);vec3 c=mix(lo,mid,smoothstep(-.6,.05,p.y));c=mix(c,hi,smoothstep(.0,.75,p.y));c*=mix(.55,1.,smoothstep(-.35,.1,abs(p.y+.12)));gl_FragColor=vec4(c,1.);}" })));
  card("#fff1cf", 15, 9, 13, -13, 13, 6); card("#ffd9a6", 6, 5, 16, 15, 9, 8); card("#ffffff", 7, 16, 3, 0, 17, 9);
  card("#6fd0ff", 2.4, 6, 9, 16, 5, -8); card("#ff6f8f", 1.6, 8, 5, -15, 1, -9); card("#3a0f16", 1, 24, 6, 0, -3, 20);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.015).texture; g.dispose(); return t;
}

export function paintCanvas(w, h, draw, repeat) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export const softDot = paintCanvas(128, 128, (g) => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, "rgba(255,255,255,1)"); a.addColorStop(0.35, "rgba(255,255,255,.42)"); a.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
export function shadowBlob(w, d, k = 0.55) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: softDot, color: "#3a0c14", transparent: true, opacity: k, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -PI / 2; m.renderOrder = 1; return m; }
export const GROUP = { orange: "#ff7a1a", green: "#17a84b", blue: "#1f6bff", pink: "#f0408f", gold: "#e0a100" };
