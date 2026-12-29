// The model shop: seeded chance, springs, painted parts, and the "clay" every object is made of.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export function chance(seed) { let s = seed >>> 0 || 1; return (a = 0, b = 1) => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296); }; }
export const hash = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// A number with weight. Pull `to`, call tick, read `at`.
export class Spring {
  constructor(at = 0, stiff = 170, damp = 18) { this.at = this.to = at; this.v = 0; this.stiff = stiff; this.damp = damp; }
  tick(dt) { if (calm) { this.v = 0; this.at = mix(this.at, this.to, Math.min(1, dt * 14)); return this.at; } for (let n = Math.ceil(dt / 0.008), h = dt / n; n--; ) { this.v += ((this.to - this.at) * this.stiff - this.v * this.damp) * h; this.at += this.v * h; } return this.at; }
  kick(v) { if (!calm) this.v += v; return this; }
  snap(v) { this.at = this.to = v; this.v = 0; return this; }
}

export const GROUP = { orange: 0xff7a26, green: 0x35e08c, blue: 0x3fa4ff, pink: 0xff5da2, gold: 0xffce3a };
export const tint = (c) => new THREE.Color(GROUP[c] ?? 0xffffff);

// The piece of land the light map and height map cover
export const LAND = { x: -28, z: -25, w: 56, d: 46 };
export const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
export const U = {
  uTime: { value: 0 }, uLight: { value: blank }, uGround: { value: blank }, uPaint: { value: blank }, uSnowMap: { value: blank },
  uMap: { value: new THREE.Vector4(LAND.x, LAND.z, 1 / LAND.w, 1 / LAND.d) }, uField: { value: new THREE.Vector4(2, 2.6, 1 / 17, 1 / 15.4) },
  uFlash: { value: new THREE.Color(0, 0, 0) }, uWarm: { value: 1.2 }, uWake: { value: 1 }, uDim: { value: 0 },
};
export const NOISE = /* glsl */`
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
`;
export const AURORA = /* glsl */`
vec3 aurora(vec2 p,float t){
  vec3 c=vec3(0.);
  for(int i=0;i<3;i++){ float k=float(i);
    float base=.06+.2*k+.1*sin(p.x*(1.5+k*.5)+t*.10*(k+1.)+k*2.1)+.04*sin(p.x*4.3-t*.19+k*5.);
    float y=p.y-base;
    float ray=.35+.65*vn(vec2(p.x*7.+sin(t*.09+k)*1.6+k*9.,t*.22+k*7.)); ray*=.55+.6*vn(vec2(p.x*24.-t*.3,t*.3+k*3.));
    float band=smoothstep(-.012,.05,y)*exp(-max(y,0.)*(3.4+2.*k));
    float env=smoothstep(.15,.8,vn(vec2(p.x*1.15-t*.035+k*4.,k*13.+t*.02)));
    c+=mix(mix(vec3(.16,1.,.66),vec3(.1,.85,.95),k*.35),vec3(1.,.28,.58),smoothstep(.03,.42,y+.1*k))*band*ray*(.35+env);
  }
  return c;
}`;

const VERT = /* glsl */`
attribute float glow; varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vUp; varying float vGlow;
uniform sampler2D uGround; uniform vec4 uMap;
#ifdef FIELD
uniform sampler2D uSnowMap; uniform vec4 uField;
#endif
`;
const FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vUp; varying float vGlow;
uniform sampler2D uLight, uPaint, uSnowMap; uniform vec4 uMap, uField; uniform float uTime, uCover, uWarm, uWake, uGlow, uDim; uniform vec3 uFlash;
${NOISE}
vec3 auroraTint(vec2 p){ float s=.5+.5*sin(p.x*.15+p.y*.11+uTime*.09), b=.5+.5*sin(p.x*.23-p.y*.31+uTime*.17+1.5*sin(p.x*.09+uTime*.05)); return mix(vec3(.05,.70,.50),vec3(.85,.16,.46),s)*b*b; }
`;

// Everything is one material: painted clay under moonlight, warmed by a top-down map of every lamp and window.
export function clay({ map = null, cover = 0.75, glow = 1, land = false, field = false, side = THREE.FrontSide, white = 0xffffff } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map, side, color: white });
  m.u = { uCover: { value: cover }, uGlow: { value: glow } };
  m.defines = { ...(land ? { SNOWLAND: 1 } : {}), ...(field ? { FIELD: 1 } : {}) };
  m.customProgramCacheKey = () => `clay${land}${field}${Boolean(map)}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, m.u);
    s.vertexShader = VERT + s.vertexShader
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef FIELD
        { vec2 fu=((modelMatrix*vec4(transformed,1.)).xz-uField.xy)*uField.zw; transformed.y+=texture2D(uSnowMap,fu).r; }
        #endif`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
        #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
        #endif
        w=modelMatrix*w; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); vL=position; vGlow=glow;
        vUp=vW.y-texture2D(uGround,(vW.xz-uMap.xy)*uMap.zw).r; }`);
    s.fragmentShader = FRAG + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 muv=(vW.xz-uMap.xy)*uMap.zw; vec3 wn=normalize(vN); vec3 paint=vec3(1.); float dent=0.;
        #ifdef SNOWLAND
          paint=texture2D(uPaint,muv).rgb;
          float e=.09; float a0=vn(vW.xz*1.1), a1=vn(vW.xz*vec2(2.6,3.4)+7.);
          vec2 g=vec2(vn((vW.xz+vec2(e,0.))*1.1)-a0,vn((vW.xz+vec2(0.,e))*1.1)-a0)*.62+vec2(vn((vW.xz+vec2(e,0.))*vec2(2.6,3.4)+7.)-a1,vn((vW.xz+vec2(0.,e))*vec2(2.6,3.4)+7.)-a1)*.13;
          vec2 fu=(vW.xz-uField.xy)*uField.zw;
          if(fu.x>0.&&fu.y>0.&&fu.x<1.&&fu.y<1.){ vec2 q=vec2(.0035,.0039); float d0=texture2D(uSnowMap,fu).r; dent=d0;
            g+=vec2(texture2D(uSnowMap,fu+vec2(q.x,0.)).r-texture2D(uSnowMap,fu-vec2(q.x,0.)).r,texture2D(uSnowMap,fu+vec2(0.,q.y)).r-texture2D(uSnowMap,fu-vec2(0.,q.y)).r)/.12*.85*e*8.; }
          wn=normalize(wn-vec3(g.x,0.,g.y)/e*.55);
          vec3 snowC=vec3(.80,.90,1.);
          diffuseColor.rgb=mix(vec3(.30,.44,.62),snowC,paint.r)*mix(vec3(1.),vec3(.62,.50,.46),paint.g);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.70,.98),clamp(-dent*3.4,0.,.9));
        #else
          float nz=vn(vL.xz*3.1+vL.y*2.3);
          diffuseColor.rgb*=.90+.2*vn(vL.xy*5.+vL.z*3.7);
          float cov=smoothstep(.42,.78,wn.y+(nz-.5)*.4)*uCover;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.90,1.),cov);
        #endif`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        #ifdef SNOWLAND
          normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
        #endif`)
      .replace("#include <opaque_fragment>", `
        vec3 warm=texture2D(uLight,muv).rgb;
        #ifdef SNOWLAND
          vec2 l=vec2(dot(texture2D(uLight,muv+vec2(.008,0.)).rgb-texture2D(uLight,muv-vec2(.008,0.)).rgb,vec3(.4)),dot(texture2D(uLight,muv+vec2(0.,.01)).rgb-texture2D(uLight,muv-vec2(0.,.01)).rgb,vec3(.4)));
          vec3 ld=normalize(vec3(l.x*5.,.55,l.y*5.)); warm*=clamp(dot(wn,ld)*1.25+.12,0.,1.6);
          outgoingLight+=diffuseColor.rgb*warm*uWarm;
          vec2 cell=floor(vW.xz*11.); float r=h12(cell); vec2 off=fract(vW.xz*11.)-.5-(vec2(h12(cell+3.),h12(cell+7.))-.5)*.6;
          float tw=pow(.5+.5*sin(r*90.+uTime*(1.+r*2.)+dot(cameraPosition.xz,vec2(1.7,1.1))*(2.+r*5.)),14.);
          outgoingLight+=step(.86,r)*smoothstep(.22,.0,length(off))*tw*(vec3(.7,.95,1.3)+warm*3.)*1.5*paint.r;
          outgoingLight+=auroraTint(vW.xz)*diffuseColor.rgb*mix(.24,.34,smoothstep(12.,-14.,vW.z))*(.35+.65*wn.y);
        #else
          outgoingLight*=mix(.55,1.,smoothstep(-.1,.9,vUp));
          outgoingLight+=diffuseColor.rgb*warm*uWarm*exp(-max(vUp,0.)*.36)*(.75+.35*abs(wn.z));
          outgoingLight+=auroraTint(vW.xz)*diffuseColor.rgb*.22*max(wn.y,0.);
          outgoingLight+=diffuseColor.rgb*vGlow*uGlow;
        #endif
        outgoingLight+=diffuseColor.rgb*uFlash*(.35+.65*max(wn.y,0.));
        float far=smoothstep(-9.,-46.,vW.z); outgoingLight=mix(outgoingLight,vec3(.05,.27,.40),far*.62)*(1.-far*uDim*.6);
        outgoingLight*=uWake;
        #include <opaque_fragment>`);
  };
  return m;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function place(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, out = new THREE.Matrix4()) { return out.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); }

// Glue painted parts together into one mesh.
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], glow = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), gl = new Float32Array(n).fill(glow);
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k);
    if (g.attributes.color) { const old = g.attributes.color; for (let i = 0; i < n; i++) { col[i * 3] = old.getX(i) * c.r; col[i * 3 + 1] = old.getY(i) * c.g; col[i * 3 + 2] = old.getZ(i) * c.b; } } else for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("glow", new THREE.BufferAttribute(gl, 1));
    g.applyMatrix4(at.isMatrix4 ? at : place(...at, ...turn, ...size, M)); this.parts.push(g); return this;
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, { r = 0.05, turn = [0, 0, 0], glow = 0, seg = 1 } = {}) { r = Math.min(r, w / 2.05, h / 2.05, d / 2.05); return this.add(r > 0.012 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d), color, [x, y, z], turn, [1, 1, 1], glow); }
  tube(top, bottom, h, color, x = 0, y = 0, z = 0, { seg = 12, turn = [0, 0, 0], glow = 0 } = {}) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), color, [x, y, z], turn, [1, 1, 1], glow); }
  ball(r, color, x = 0, y = 0, z = 0, { size = [1, 1, 1], glow = 0, seg = 2 } = {}) { const g = new THREE.IcosahedronGeometry(r, seg); g.computeVertexNormals(); return this.add(round(g), color, [x, y, z], [0, 0, 0], size, glow); }
  // a gable: a triangle w wide and h tall, pushed d deep
  gable(w, h, d, color, x = 0, y = 0, z = 0, { turn = [0, 0, 0], glow = 0 } = {}) { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return this.add(g, color, [x, y, z], turn, [1, 1, 1], glow); }
  geo() { return mergeGeometries(this.parts.map((g) => g)); }
  mesh(mat = clay(), shade = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shade; m.receiveShadow = true; return m; }
}
export function round(g) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, P.x, P.y, P.z); } return g; }

// Pillowy snow for a slope: a fat slab with a lumpy lower edge. Lies in the xz plane, eave toward +z.
export function pillow(kit, w, d, thick, seed = 1, at = [0, 0, 0], turn = [0, 0, 0]) {
  const r = chance(seed), k = new Kit(), c = 0xe4f1ff;
  k.box(w, thick, d, c, 0, thick / 2, 0, { r: thick * 0.48, seg: 2 });
  for (let x = -w / 2 + 0.16; x < w / 2 - 0.05; ) { const s = r(0.15, 0.3); k.ball(1, c, x + s * 0.6, thick * 0.32, d / 2 - 0.05 + r(-0.03, 0.05), { size: [s, thick * r(0.6, 0.85), s * r(0.6, 1)], seg: 1 }); x += s * 1.35; }
  for (let n = 0; n < w * 1.2; n++) k.ball(1, c, r(-w / 2 + 0.3, w / 2 - 0.3), thick * 0.8, r(-d / 2.4, d / 2.4), { size: [r(0.25, 0.5), thick * r(0.35, 0.6), r(0.2, 0.45)], seg: 1 });
  const g = k.geo(); g.applyMatrix4(place(...at, ...turn)); g.userData = {}; kit.parts.push(g); return kit;
}
// A roof slope falling away from a ridge at height y: "front" falls toward you, "left" to the left.
const SIDES = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
export function slope(side, angle, y, x = 0, z = 0) { const o = new THREE.Object3D(); o.rotation.order = "YXZ"; o.position.set(x, y, z); o.rotation.set(angle, SIDES[side], 0); o.updateMatrix(); return o; }
export { THREE, mergeGeometries, RoundedBoxGeometry };
