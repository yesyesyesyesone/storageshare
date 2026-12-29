// The squishy stuff: one deformation shared by everything on a creature, and the materials that use it.
import * as THREE from "three";

export const uniforms = () => {
  const u = (value) => ({ value }), v3 = (...a) => u(new THREE.Vector3(...a)), v4 = (...a) => u(new THREE.Vector4(...a)), c = (h) => u(new THREE.Color(h));
  return {
    uW: u(new THREE.Matrix4()), uWi: u(new THREE.Matrix4()), uCam: v3(), uBc: v3(), uBr: v3(1, 1, 1), uB: u(0), uLift: u(0), uGape: u(0), uMy: u(1.4), uH: u(2.4),
    uLump: v3(0, 0, 0.16), uPull: v4(0, 0, 0, 0.12), uPullAt: v3(), uCheek: v4(0.4, 1.4, 0.5, 0), uSq: v3(1, 1, 1), uBend: v4(), uWob: new THREE.Uniform(new THREE.Vector2()),
    uM: v4(0, 1.4, 0.3, 0.1), uOpen: new THREE.Uniform(new THREE.Vector2()), uTeeth: v3(0, 0.08, 0.07), uWin: v4(0.8, 0.45, 0.42, 2), uEye: u([new THREE.Vector3(), new THREE.Vector3()]),
    uC1: c("#fff"), uC2: c("#fff"), uC3: c("#fff"), uIn1: c("#fff"), uIn2: c("#fff"), uBlush: v4(0.45, 1.5, 0.17, 0.5), uSpots: u(0), uRim: c("#fff"), uFade: u(0), uLit: u(0),
    uGaze: v3(0, 0, 1), uPupil: u(0.42), uIris: u(0.72), uI1: c("#5a2b10"), uI2: c("#c9772e"), uTime: u(0), uLevel: v4(0, 1, 0, 0), uJuice: c("#fff"),
  };
};

export const DEFORM = /* glsl */ `
uniform mat4 uW, uWi; uniform vec3 uBc, uBr, uLump, uPullAt, uSq; uniform vec4 uPull, uCheek, uBend; uniform vec2 uWob; uniform float uB, uLift, uGape, uMy, uH;
vec3 deform(vec3 o){
  vec3 p=o, d=o-uBc, q=d/(uBr*1.4); p+=d*uB*exp(-dot(q,q)); p.y+=uLift*smoothstep(0.,uBc.y,o.y);
  float g=smoothstep(uMy-.2,uMy+.12,o.y), m=(o.y-uMy)/.36; p.y+=uGape*g; p.xz*=1.+uGape*.2*exp(-m*m); p.z-=uGape*.4*g*(o.y-uMy);
  float l=(p.y-uLump.x)/uLump.z; p.xz*=1.+uLump.y*exp(-l*l);
  vec3 w=o-uPullAt; p+=uPull.xyz*exp(-dot(w,w)/uPull.w);
  for(float s=-1.;s<2.;s+=2.){ vec3 c=o-vec3(s*uCheek.x,uCheek.y,uCheek.z); p+=vec3(s*.75,-.1,.6)*uCheek.w*exp(-dot(c,c)/.09); }
  p.y=p.y<0.?p.y*.08:p.y;
  p*=uSq; float h=p.y/uH;
  p.x+=sin(h*5.-uWob.y)*uWob.x*h; p.z+=cos(h*4.2-uWob.y*1.1)*uWob.x*h*.7; p.y+=sin(h*7.-uWob.y*1.2)*uWob.x*h*.35;
  p.xz+=uBend.xy*h*h; p.y-=dot(uBend.xy,uBend.xy)*h*h*.3;
  float a=uBend.z*h, ca=cos(a), sa=sin(a); p.xz=vec2(ca*p.x+sa*p.z,-sa*p.x+ca*p.z);
  return p;
}`;

// The same steps in JavaScript, for placing things that ride on or inside a body.
export function after(U, x, y, z, out) {
  const s = U.uSq.value, b = U.uBend.value, w = U.uWob.value, H = U.uH.value;
  x *= s.x; y *= s.y; z *= s.z; const h = y / H;
  x += Math.sin(h * 5 - w.y) * w.x * h; z += Math.cos(h * 4.2 - w.y * 1.1) * w.x * h * 0.7;
  x += b.x * h * h; z += b.y * h * h; y -= (b.x * b.x + b.y * b.y) * h * h * 0.3;
  const a = b.z * h, ca = Math.cos(a), sa = Math.sin(a);
  return out.set(ca * x + sa * z, y, -sa * x + ca * z);
}
export function deform(U, p, out) {
  const c = U.uBc.value, r = U.uBr.value, B = U.uB.value, my = U.uMy.value, gape = U.uGape.value;
  const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, k = Math.exp(-((dx / r.x) ** 2 + (dy / r.y) ** 2 + (dz / r.z) ** 2) / 1.96);
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, g = ss(my - 0.2, my + 0.12, p.y);
  let x = p.x + dx * B * k, y = p.y + dy * B * k + U.uLift.value * ss(0, c.y, p.y) + gape * g, z = p.z + dz * B * k;
  z -= gape * 0.4 * g * (p.y - my); if (y < 0) y *= 0.08;
  return after(U, x, y, z, out);
}

const VARY = "varying vec3 vRest; varying vec3 vLoc; ";
const POINT = /* glsl */ `
  mat4 toBody=uWi*modelMatrix; vec3 rp=(toBody*vec4(position,1.)).xyz, rn=normalize(mat3(toBody)*normal); vRest=rp; vLoc=position;`;
const FURPOINT = /* glsl */ `
  vShell=(float(gl_InstanceID)+1.)/uShells; float bare=1.;
  { vec2 q=(rp.xy-vec2(0.,uWin.x))/uWin.yz; if(rp.z>0.) bare*=smoothstep(1.02,1.35,length(q)); vec2 mm=(rp.xy-uM.xy)/vec2(uM.z,.13); if(rp.z>0.) bare*=mix(.25,1.,smoothstep(1.,1.7,length(mm)));
    for(int i=0;i<2;i++) bare*=mix(.3,1.,smoothstep(uEye[i].z*.95,uEye[i].z*1.7,length(rp.xy-uEye[i].xy)+step(rp.z,0.)*9.)); bare*=smoothstep(-.02,.2,rp.y); }
  float fl=uFur*bare*vShell; rp+=rn*fl+vec3(-uBend.x*.5,-.55*vShell,-uBend.y*.5)*fl*vShell;`;

function vertex(s, fur) {
  s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${DEFORM}\n${VARY}${fur ? "uniform float uShells,uFur; varying float vShell; uniform vec4 uWin,uM; uniform vec3 uEye[2];" : ""}`)
    .replace("#include <beginnormal_vertex>", `vec3 objectNormal=normal; ${POINT} ${fur ? FURPOINT : ""}
      vec3 ta=normalize(abs(rn.y)<.9?cross(rn,vec3(0.,1.,0.)):cross(rn,vec3(1.,0.,0.))), bi=cross(rn,ta), dp=deform(rp);
      vec3 dn=cross(deform(rp+ta*.012)-dp,deform(rp+bi*.012)-dp);`)
    .replace("#include <defaultnormal_vertex>", `vec3 transformedNormal=normalize(mat3(viewMatrix)*mat3(uW)*dn);\n#ifdef FLIP_SIDED\ntransformedNormal=-transformedNormal;\n#endif`)
    .replace("#include <project_vertex>", "vec4 wp=uW*vec4(dp,1.); vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;")
    .replace("#include <worldpos_vertex>", "vec4 worldPosition=wp;");
}

const FACE = /* glsl */ `
${VARY} uniform vec4 uWin,uM,uBlush; uniform vec3 uC1,uC2,uC3,uRim,uTeeth,uCam; uniform vec2 uOpen; uniform float uSpots,uFade,uLit,uTime,uH,uGape;
float gMouth=0.; vec3 gCol=vec3(0.);
float hash(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453); }
float win(vec3 r){ if(r.z<0.||uWin.y<=0.) return 9.; vec2 q=abs((r.xy-vec2(0.,uWin.x))/uWin.yz); return pow(pow(q.x,uWin.w)+pow(q.y,uWin.w),1./uWin.w)-1.; }
void mouth(vec3 r){
  vec2 m=r.xy-uM.xy; float u=m.x/uM.z, aa=fwidth(r.y)+.0015; if(r.z<0.||abs(u)>=1.||uM.z<=0.) return;
  float e=1.-u*u, se=sqrt(e), c=uM.w*u*u, line=.021*sqrt(se), top=c+uOpen.x*se, bot=c-uOpen.y*pow(e,.55);
  float d=min(top+line-m.y,m.y-bot+line); gMouth=smoothstep(-aa,aa,d); if(gMouth<=0.) return;
  vec3 V=normalize(r-uCam); vec2 par=V.xy/max(-V.z,.3), back=m+par*.34, t=m+par*.1;
  float open=uOpen.x+uOpen.y, hole=length(vec2(back.x/uM.z,(back.y+uOpen.y*.35)/(open*.75+.02)));
  gCol=mix(vec3(.03,.0,.008),vec3(.36,.02,.055),smoothstep(.35,1.25,hole));
  vec2 tq=(t-vec2(0.,-uOpen.y*1.02))/vec2(uM.z*.68,open*.52+.001); float td=length(tq);
  vec3 tc=mix(vec3(.95,.2,.26),vec3(.55,.05,.1),smoothstep(.2,1.05,td)); tc*=.75+.35*smoothstep(-.4,.9,tq.y); tc+=.22*smoothstep(.35,.0,length(tq-vec2(-.25,.55)));
  gCol=mix(gCol,tc,(1.-smoothstep(.95,1.02,td))*smoothstep(.05,.12,open));
  if(uTeeth.x>0.){ vec2 q=m+par*.02; float n=q.x/uTeeth.y, f=abs(fract(n+.5*mod(uTeeth.x,2.))-.5)*2.; if(abs(n)<uTeeth.x*.5){ float tt=top-uTeeth.z*(1.-.35*pow(f,6.)); float k=smoothstep(-aa,aa,q.y-tt)*smoothstep(1.,.86,f)*smoothstep(.04,.1,open); gCol=mix(gCol,vec3(1.,.95,.86)*(.72+.28*smoothstep(top,tt,q.y)),k); } }
  gCol*=mix(.55,1.,smoothstep(0.,.05,d)); 
}`;
const PAINT = /* glsl */ `
  float gy=clamp(vRest.y/uH,0.,1.); vec3 skinc=mix(uC2,uC1,smoothstep(.0,.62,gy+.12*vRest.z));
  if(uSpots>0.){ vec3 g=vRest*vec3(4.2,4.2,4.2)+vec3(3.7,1.3,.2), id=floor(g); float best=9.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 o=vec3(a,b,c),h=vec3(hash(id+o),hash(id+o+7.),hash(id+o+13.)); best=min(best,length(o+.2+h*.6-fract(g))/(.25+.55*h.x)); }
    float zone=smoothstep(.25,-.35,vRest.z)+smoothstep(.82,.98,gy); skinc=mix(skinc,uC3,uSpots*(1.-smoothstep(.58,.66,best))*clamp(zone,0.,1.)); }
  for(float s=-1.;s<2.;s+=2.){ vec2 b=(vRest.xy-vec2(s*uBlush.x,uBlush.y))/vec2(uBlush.z*1.15,uBlush.z*.85); if(vRest.z>0.) skinc=mix(skinc,skinc*vec3(1.,.42,.45)+vec3(.06,0.,.02),uBlush.w*exp(-dot(b,b)*1.6)); }
  skinc=mix(skinc,vec3(dot(skinc,vec3(.3,.55,.15)))*vec3(1.02,.98,1.02),uFade*.32)*(1.-uFade*.1);`;
const SOFT = /* glsl */ `
  { vec3 L=directionalLights[0].direction; float nl=dot(normal,L), nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float wrap=clamp((nl+.75)/1.75,0.,1.); vec3 deep=diffuseColor.rgb*diffuseColor.rgb*vec3(1.25,.95,1.);
    outgoingLight+=deep*wrap*wrap*SSS+uRim*pow(1.-nv,2.6)*(.25+.75*clamp(normal.y*.6+.5,0.,1.))*RIM; outgoingLight+=diffuseColor.rgb*uLit*.35; }`;

const patched = (mat, U, key, fix) => { mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); vertex(s, key.startsWith("fur")); fix?.(s); }; mat.customProgramCacheKey = () => key; return mat; };
const frag = (s, pars, color, last) => { s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${pars}`).replace("#include <color_fragment>", color).replace("#include <opaque_fragment>", `${last}\n#include <opaque_fragment>`); };

// Outer skin. The belly window is a real hole, and the mouth is painted with depth so it can open as wide as it likes.
export const skinMat = (U, o = {}) => patched(new THREE.MeshPhysicalMaterial({ roughness: o.rough ?? 0.42, clearcoat: o.coat ?? 0.7, clearcoatRoughness: o.coatRough ?? 0.22, envMapIntensity: o.env ?? 0.75 }), U, `skin${o.sss ?? 0.55}${o.rim ?? 0.4}`, (s) =>
  frag(s, `#define SSS ${(o.sss ?? 0.55).toFixed(2)}\n#define RIM ${(o.rim ?? 0.4).toFixed(2)}\n${FACE}`, `if(win(vRest)<0.) discard; ${PAINT} mouth(vRest); diffuseColor.rgb=skinc; diffuseColor.rgb*=.62+.38*smoothstep(0.,.16,win(vRest)+.02);`, `${SOFT} outgoingLight=mix(outgoingLight,gCol,gMouth);`));
// Arms, eyelids, horns, rims: same skin without a face on it.
export const partMat = (U, color, o = {}) => patched(new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.42, clearcoat: o.coat ?? 0.6, clearcoatRoughness: 0.25, envMapIntensity: o.env ?? 0.75, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, vertexColors: Boolean(o.painted) }), U, `part${o.sss ?? 0.5}${o.rim ?? 0.35}${o.lid ? "lid" : ""}`, (s) =>
  frag(s, `#define SSS ${(o.sss ?? 0.5).toFixed(2)}\n#define RIM ${(o.rim ?? 0.35).toFixed(2)}\nuniform vec3 uRim; uniform float uFade,uLit; ${o.lid ? VARY : ""}`, `${o.lid ? "diffuseColor.rgb*=mix(vec3(.2,.06,.1),vec3(1.),smoothstep(.02,.1,vLoc.y));" : ""}\n#include <color_fragment>\n` + "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),uFade*.32)*(1.-uFade*.1);", SOFT));
// The hollow inside, glowing as if light is coming through the skin.
export const insideMat = (U) => patched(new THREE.MeshBasicMaterial({ side: THREE.BackSide }), U, "inside", (s) => {
  s.vertexShader = s.vertexShader.replace(/#if defined ?\( ?USE_ENVMAP ?\) \|\| defined ?\( ?USE_SKINNING ?\)/, "#if 1");
  frag(s, `${VARY} uniform vec3 uIn1,uIn2,uBc,uBr; uniform float uFade,uLit;`, "vec3 iq=(vRest-uBc)/uBr; float gl=smoothstep(-1.1,1.,iq.y+iq.x*-.35); diffuseColor.rgb=mix(uIn2,uIn1,gl)*(1.+uLit*.5)*(1.-uFade*.25);", ""); });
// A glassy belly you can see your files through. For the jelly one it's the whole body.
export const glassMat = (U, o = {}) => patched(new THREE.MeshPhysicalMaterial({ color: "#000", transparent: true, depthWrite: Boolean(o.whole), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25 }), U, `glass${o.whole ? "whole" : ""}`, (s) =>
  frag(s, `${FACE} uniform vec4 uLevel; uniform vec3 uJuice,uIn1;`, `${o.whole ? "" : "if(win(vRest)>.04) discard;"} ${PAINT} ${o.whole ? "mouth(vRest);" : ""} diffuseColor.rgb=vec3(0.);`, `
    { float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.), f=pow(1.-nv,2.2), sp=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); vec3 L=directionalLights[0].direction;
      ${o.whole ? `float glow=pow(clamp(dot(normalize(-vViewPosition),L)*.5+.5,0.,1.),2.)+clamp(dot(normal,L)*.5+.5,0.,1.)*.55; vec3 body=skinc*skinc*(.55+.75*glow)+skinc*.18+uRim*f*.38; float thick=mix(.46,.97,f)+.25*smoothstep(.75,1.,gy)+.14*smoothstep(.2,0.,gy);
      float low=uLevel.x-vRest.y+uLevel.y*vRest.x; body=mix(body,uJuice,smoothstep(-.012,.012,low)*.5*(1.-f)); thick+=smoothstep(-.012,.012,low)*.1; body+=.5*exp(-pow(low/.018,2.))*(1.-f);
      vec3 lit=body+outgoingLight+diffuseColor.rgb+skinc*uLit*.3; float a=clamp(thick+sp*.9,0.,1.); outgoingLight=mix(lit,gCol,gMouth); diffuseColor.a=mix(a,1.,gMouth);`
      : `float low=uLevel.x-vRest.y+uLevel.y*vRest.x, wet=smoothstep(-.01,.01,low); vec3 body=mix(uIn1*1.1,uRim,.4)*f*.8; float a=f*.55+.05; body=mix(body,uJuice,wet*.8); a=mix(a,max(a,.34),wet); body+=.55*exp(-pow(low/.014,2.)); a=max(a,.75*exp(-pow(low/.014,2.)));
      float edge=smoothstep(-.3,.0,win(vRest)); a=max(a,edge*.28); outgoingLight=body+outgoingLight*1.2; diffuseColor.a=clamp(a+sp*.85,0.,1.);`} }`));
export const eyeMat = (U) => patched(new THREE.MeshPhysicalMaterial({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 }), U, "eye", (s) =>
  frag(s, `${VARY} uniform vec3 uGaze,uI1,uI2; uniform float uPupil,uIris;`, `vec3 en=normalize(vLoc); float ang=acos(clamp(dot(en,normalize(uGaze)),-1.,1.)), w=fwidth(ang)+.004;
    vec3 ic=mix(uI1,uI2,smoothstep(uPupil*.9,uIris*.92,ang)*(.7+.5*smoothstep(.4,-.6,en.y))); ic*=1.-.6*smoothstep(uIris*.86,uIris,ang);
    vec3 ec=mix(vec3(1.,.975,.94),ic,1.-smoothstep(uIris-w,uIris+w,ang)); ec=mix(ec,vec3(.035,.012,.022),1.-smoothstep(uPupil-w,uPupil+w,ang)); diffuseColor.rgb=ec*(.72+.28*smoothstep(.95,.35,en.y));`,
    `{ vec3 nv=normalize(vNormal); float h=smoothstep(.945,.96,dot(nv,normalize(vec3(-.36,.46,.81))))+.75*smoothstep(.982,.99,dot(nv,normalize(vec3(.34,-.2,.92)))); outgoingLight=mix(outgoingLight,vec3(1.),clamp(h,0.,1.)); }`));

export function bubbleMat() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#dff6ff", transparent: true, roughness: 0.03, clearcoat: 1, envMapIntensity: 1.3, depthWrite: false });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "{ float f=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.a=clamp(.16+pow(f,1.8)*.85+smoothstep(.75,1.,outgoingLight.r)*.5,0.,1.); outgoingLight=mix(outgoingLight,vec3(1.),.35+.4*f); }\n#include <opaque_fragment>"); }; return m;
}

let furTexture;
function fuzz() { // tiny cells, each one a hair: how far to its middle, and how long it is
  const S = 64, C = 15, d = new Uint8Array(S ** 3 * 2), cells = Array.from({ length: C ** 3 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
  for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = (x / S) * C, b = (y / S) * C, c = (z / S) * C, i = a | 0, j = b | 0, k = c | 0; let best = 9, who = 0;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) {
      const q = cells[((i + u + C) % C) + C * (((j + v + C) % C) + C * ((k + w + C) % C))], e = (i + u + 0.15 + q[0] * 0.7 - a) ** 2 + (j + v + 0.15 + q[1] * 0.7 - b) ** 2 + (k + w + 0.15 + q[2] * 0.7 - c) ** 2;
      if (e < best) { best = e; who = q[3]; }
    }
    const at = (x + S * (y + S * z)) * 2; d[at] = Math.min(255, Math.sqrt(best) * 255); d[at + 1] = who * 255;
  }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
export function furMat(U, shells, length) {
  furTexture ??= fuzz();
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 0.35, sheenRoughness: 0.5, sheenColor: "#ffb27a", envMapIntensity: 0.6 }); m.alphaToCoverage = true;
  return patched(m, { ...U, uFurT: { value: furTexture }, uShells: { value: shells }, uFur: { value: length } }, "fur", (s) =>
    frag(s, `#define SSS .5\n#define RIM .3\nprecision highp sampler3D; uniform sampler3D uFurT; varying float vShell; ${FACE}`, `if(win(vRest)<.03) discard; mouth(vRest); if(gMouth>.4) discard; ${PAINT}
      vec2 ft=texture(uFurT,vRest*vec3(1.12,.84,1.12)).rg; float len=.42+.58*ft.g, thin=(1.-vShell/len)*.72-ft.r; float fa=smoothstep(-.02,.05,thin); if(fa<.12) discard; diffuseColor.a=fa;
      skinc=mix(skinc,uC3,.45*smoothstep(.45,1.,vShell)*ft.g*ft.g); diffuseColor.rgb=skinc*mix(.42,1.12,vShell)*(.9+.2*ft.g);`, SOFT));
}
export function depthMat(U) {
  const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${DEFORM}`).replace("#include <project_vertex>", "vec4 mvPosition=viewMatrix*uW*vec4(deform((uWi*modelMatrix*vec4(position,1.)).xyz),1.); gl_Position=projectionMatrix*mvPosition;"); };
  m.customProgramCacheKey = () => "fleshdepth"; return m;
}
