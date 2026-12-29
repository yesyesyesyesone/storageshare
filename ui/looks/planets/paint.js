// The paint: one hand-painted light for everything, a sky, and the few see-through things.
import * as THREE from "three";

export const MAX = 26, FREE = MAX - 1; // planet number FREE means "not on a planet"
const fill = (make) => ({ value: Array.from({ length: MAX }, make) });
export const U = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(-0.62, 0.74, 0.6).normalize() },
  uPlanet: fill(() => new THREE.Matrix4()),
  uBend: fill(() => new THREE.Vector4(0, 0, 0, 1)), // xyz: the spin that things are still catching up with, w: 1 / radius
  uNight: fill(() => new THREE.Vector4(0, 1, 0, 0)), // xyz: where the sunrise comes from, w: 0 day to 1 night
  uMore: fill(() => new THREE.Vector4(1, 0, 0, 0)), // x: how many windows are lit at night
  uWave: fill(() => new THREE.Vector4(0, 1, 0, 9)), // xyz: where something landed, w: seconds since
};

// Soft noise, read from one small block of random numbers instead of worked out for every pixel.
const grit = new THREE.Data3DTexture(((n) => { let s = 77; const d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 255; return d; })(32 ** 3), 32, 32, 32);
grit.format = THREE.RedFormat; grit.minFilter = grit.magFilter = THREE.LinearFilter; grit.wrapS = grit.wrapT = grit.wrapR = THREE.RepeatWrapping; grit.unpackAlignment = 1; grit.needsUpdate = true;
const uGrit = { value: grit };
const NOISE = /* glsl */ `
uniform mediump sampler3D uGrit;
float noise3(vec3 p){ vec3 i=floor(p), f=p-i; return texture(uGrit,(i+f*f*(3.-2.*f)+.5)/32.).r; }
float fbm3(vec3 p){ return noise3(p)*.55+noise3(p*2.1+7.)*.3+noise3(p*4.3+3.)*.15; }
`;
const PLANETS = /* glsl */ `
uniform mat4 uPlanet[${MAX}]; uniform vec4 uBend[${MAX}]; uniform vec4 uNight[${MAX}]; uniform vec4 uMore[${MAX}]; uniform vec4 uWave[${MAX}]; uniform float uTime;
float ripple(int pi, vec3 dir){ vec4 w=uWave[pi]; if(w.w>4.) return 0.; float a=acos(clamp(dot(dir,w.xyz),-1.,1.)); float t=w.w*5.5-a; return t<0.?0.:sin(t*4.2)*exp(-t*1.25)*exp(-a*.55); }
`;

/* ---- where every little thing ends up. The shadow pass uses the same code, so shadows lean too. */
const PLACE = /* glsl */ `
attribute vec3 aColor; attribute vec3 aMask; attribute vec3 iColor; attribute vec4 iInfo;
vec3 placed(out vec3 wn, out vec3 rel, out int pi){
  pi=int(iInfo.x+.5); mat4 P=uPlanet[pi]; mat3 PR=mat3(P); mat3 IM=mat3(instanceMatrix);
  vec3 pos=position, nor=normal; float seed=iInfo.w, pop=max(iInfo.y,0.);
  if(aMask.z>.5&&aMask.z<1.5){ float a=uTime*17.+seed*6.; float c=cos(a),s=sin(a); pos.xz=mat2(c,-s,s,c)*pos.xz; nor.xz=mat2(c,-s,s,c)*nor.xz; }
  if(aMask.z>1.5&&aMask.z<2.5){ float f=sin(uTime*11.+seed*40.)*.9+.15; pos.y+=abs(pos.x)*f; pos.x*=1.-abs(f)*.25; }
  if(aMask.z>2.5&&aMask.z<3.5){ float k=clamp(-pos.y,0.,1.); pos.z+=sin(uTime*2.6+seed*30.+pos.y*3.)*.28*k; pos.x+=sin(uTime*1.7+seed*17.)*.12*k; }
  vec3 root=instanceMatrix[3].xyz; bool on=pi<${FREE};
  if(on) pop*=1.+ripple(pi,normalize(root))*.5;
  pos.y*=pop; pos.xz*=smoothstep(0.,.35,pop)*max(.4,1.+(1.-pop)*.5);
  vec3 off=PR*(IM*pos)*(on?uBend[pi].w:1.), at=(P*vec4(root,1.)).xyz;
  wn=normalize(PR*(IM*nor)); rel=vec3(0,1,0);
  if(on){
    vec3 c=P[3].xyz, up=normalize(at-c); float h=max(0.,dot(off,up));
    vec3 drag=cross(uBend[pi].xyz,at-c); drag*=1./(1.+length(drag)*.3);
    vec3 sway=cross(up,vec3(0,0,1))*sin(uTime*1.25+seed*6.28+at.x*2.)*.035;
    off-=(drag*.6-sway)*h*(.6+h*.55);
    rel=normalize(at+off-c);
  }
  return at+off;
}`;

const LIGHT = /* glsl */ `
uniform vec3 uSun; uniform float uRim;
vec3 paint(vec3 alb, vec3 N, vec3 V, float shadow, float brush, float soft){
  float d=dot(N,uSun)+(brush-.5)*.2;
  float lit=smoothstep(-.12-soft*.35,.42+soft*.25,d)*shadow;
  vec3 low=vec3(.52,.27,.56), high=vec3(.40,.55,.86);
  vec3 shade=alb*mix(mix(low,high,N.y*.5+.5),vec3(.97,.68,.70),soft*.8);
  vec3 sunny=alb*mix(vec3(1.24,1.07,.82),vec3(1.02,.99,.93),soft);
  vec3 col=mix(shade,sunny,lit);
  col+=alb*vec3(.42,.10,.02)*lit*(1.-lit)*(1.7-soft);
  float fr=pow(1.-max(dot(N,V),0.),3.);
  col=mix(col,mix(vec3(.93,.62,.55),vec3(.62,.90,.92),N.y*.5+.5),fr*uRim);
  return col;
}
vec3 dusk(vec3 col, vec3 alb, float nv, float lamp){ // nv: distance to the edge of the night
  float n=smoothstep(.16,-.16,nv);
  float l=dot(col,vec3(.3,.5,.2));
  vec3 dark=mix(vec3(l),col,.55)*vec3(.24,.27,.66)+alb*vec3(.02,.03,.11);
  float band=exp(-nv*nv*22.);
  col=mix(col,dark,n);
  col=mix(col,col*.6+vec3(1.,.36,.16)*.55,band*step(-1.2,nv)*uEdge);
  return col+lamp*n*vec3(1.5,.82,.25);
}`;

const lit = (extra) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, uGrit, uRim: { value: 0.45 }, ...extra });

export function thingPaint() {
  const vertexShader = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
${PLANETS}${PLACE}
varying vec3 vCol,vN,vW,vP; varying vec4 vFx; varying float vNight,vSeed,vEdge;
void main(){
  vec3 wn,rel; int pi; vec3 wp=placed(wn,rel,pi);
  vCol=mix(aColor,aColor*iColor,aMask.x); vN=wn; vW=wp; vP=position*2.2+iInfo.w*20.;
  bool on=pi<${FREE};
  vFx=vec4(aMask.y,iInfo.z,on?mix(.66,1.,smoothstep(-.02,.42,position.y)):1.,uMore[pi].x);
  vSeed=fract(iInfo.w*7.31+floor(position.y*3.1)*.37+step(0.,position.x)*.21+step(0.,position.z)*.43);
  vNight=on?dot(rel,uNight[pi].xyz)-(uNight[pi].w*2.8-1.4):9.; vEdge=on?smoothstep(0.,.12,uNight[pi].w)*smoothstep(1.,.88,uNight[pi].w):0.;
  vec4 worldPosition=vec4(wp,1.); vec4 mvPosition=viewMatrix*worldPosition; vec3 transformedNormal=(viewMatrix*vec4(wn,0.)).xyz;
  gl_Position=projectionMatrix*mvPosition;
  #include <shadowmap_vertex>
}`;
  const fragmentShader = /* glsl */ `
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vCol,vN,vW,vP; varying vec4 vFx; varying float vNight,vSeed,vEdge;
uniform float uTime;
${NOISE}
float uEdge;
${LIGHT}
void main(){
  uEdge=vEdge;
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
  float cloud=step(1.5,vFx.x), brush=cloud>.5?noise3(vP*1.3):noise3(vP*vec3(5.,1.6,5.));
  vec3 alb=vCol*(.93+brush*.14)*vFx.z;
  float far=clamp((-vW.z-3.)/26.,0.,.82);
  float sh=getShadowMask();
  vec3 col=paint(alb,N,V,sh,cloud>.5?noise3(vW*1.7):brush,cloud);
  col=mix(col,col*.6+vCol*.35+vec3(1.,.86,.55)*.3,vFx.y);
  float window=cloud>.5?0.:vFx.x;
  col+=window*pow(max(dot(reflect(-uSun,N),V),0.),12.)*.5;
  col=dusk(col,alb,vNight,window*step(vSeed,vFx.w));
  col=mix(col,vec3(.93,.74,.62),far);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;
  const m = new THREE.ShaderMaterial({ uniforms: lit({ uRim: { value: 0.14 } }), vertexShader, fragmentShader, lights: true });
  const depth = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: `#include <common>\n${PLANETS}${PLACE}\nvoid main(){ vec3 a,b; int c; gl_Position=projectionMatrix*viewMatrix*vec4(placed(a,b,c),1.); }`, fragmentShader: "void main(){ gl_FragColor=vec4(1.); }" });
  return { paint: m, depth };
}

/* ---- the ground of each planet, painted by kind */
const GROUND = {
  home: /* glsl */ `
    float n=fbm3(p*2.3+uSeed), m=fbm3(p*3.4-uSeed);
    alb=mix(uA,uB,smoothstep(.50,.53,n)); alb=mix(alb,uC,smoothstep(.60,.62,m));
    float path=abs(noise3(p*3.1+4.)-.5); alb=mix(uD,alb,smoothstep(.022,.04,path));`,
  moon: /* glsl */ `
    float n=fbm3(p*2.2+uSeed); float stripe=smoothstep(.45,.55,fract((p.x*.8+p.y+n*.5)*5.));
    alb=mix(uA,uB,stripe*.55); alb=mix(alb,uC,smoothstep(.55,.57,n));
    float w=fbm3(p*1.7+uSeed+9.); alb=mix(alb,uD*1.12,smoothstep(.605,.615,w)); alb=mix(alb,uE,smoothstep(.63,.64,w));`,
  desert: /* glsl */ `
    float n=fbm3(p*1.8+uSeed); float dune=fract((p.y*1.6+p.x*.5+n*1.5)*4.2);
    alb=mix(uA,uB,smoothstep(.0,.75,dune)*smoothstep(1.,.92,dune)); alb=mix(alb,uC,smoothstep(.575,.59,fbm3(p*2.4+uSeed+3.)));
    float w=fbm3(p*1.5+uSeed+11.); alb=mix(alb,uD,smoothstep(.625,.64,w)); alb=mix(alb,uE,smoothstep(.65,.66,w));`,
  jungle: /* glsl */ `
    float n=fbm3(p*3.2+uSeed); alb=mix(uA,uB,smoothstep(.47,.5,n)); alb=mix(alb,uC,smoothstep(.6,.62,fbm3(p*4.6+uSeed)));
    float r=abs(noise3(p*1.7+uSeed+2.)-.5); alb=mix(uD,alb,smoothstep(.055,.07,r)); alb=mix(uE,alb,smoothstep(.035,.045,r));`,
  ice: /* glsl */ `
    float a=atan(p.x,p.z); float edge=.02+.13*sin(a*5.+uSeed)+.08*sin(a*11.+1.);
    vec3 waffle=mix(uC,uC*.72,smoothstep(.86,.93,max(abs(sin((p.y*5.+a*2.2)*2.2)),abs(sin((p.y*5.-a*2.2)*2.2)))));
    float n=fbm3(p*2.4+uSeed); vec3 cream=mix(uA,uB,smoothstep(.48,.5,n));
    alb=mix(waffle,cream,smoothstep(edge-.34,edge-.32,p.y)); alb=mix(alb,uD,smoothstep(edge+.24,edge+.255,p.y)); 
    float s=noise3(p*17.); alb=mix(alb,s>.86?uE:alb,step(edge+.3,p.y));`,
  city: /* glsl */ `
    float n=fbm3(p*3.+uSeed); alb=mix(uA,uB,smoothstep(.5,.52,n)); 
    float d=min(abs(p.x),min(abs(p.y*.8+p.z*.6),abs(p.z*.8-p.y*.6))); float road=smoothstep(.105,.095,d);
    vec3 pave=mix(uC,uC*.93,step(.5,fract(p.x*9.))); alb=mix(alb,pave,smoothstep(.165,.155,d)); alb=mix(alb,uD,road);
    float dash=step(.5,fract((p.x+p.y+p.z)*7.)); alb=mix(alb,uE,smoothstep(.016,.01,d)*dash);`,
  meadow: /* glsl */ `
    float n=fbm3(p*2.6+uSeed); alb=mix(uA,uB,smoothstep(.49,.51,n));
    float w=fbm3(p*1.4+uSeed+5.); alb=mix(alb,uD,smoothstep(.60,.615,w)); alb=mix(alb,uE,smoothstep(.635,.645,w));
    alb=mix(alb,uC,smoothstep(.62,.68,noise3(p*vec3(9.,5.,9.)+uSeed))*.55);`,
  hill: /* glsl */ `
    float a=atan(p.x,p.y); float mow=step(.5,fract(a*11.*.5)); alb=mix(uA,uB,mow*.8);
    float n=fbm3(p*5.+uSeed); alb=mix(alb,uC,smoothstep(.56,.575,n)*.8);
    float lane=abs(p.z-.255); alb=mix(uD,alb,smoothstep(.050,.053,lane)); alb=mix(uE,alb,smoothstep(.004,.006,abs(lane-.043)));`,
};
export function groundPaint(planet, kind, colors, seed) {
  const [a, b, c, d, e] = colors.map((h) => new THREE.Color(h));
  const vary = "varying vec3 vN,vW,vL; varying float vNight,vEdge;";
  const uniforms = lit({ uSeed: { value: seed }, uA: { value: a }, uB: { value: b }, uC: { value: c }, uD: { value: d }, uE: { value: e }, uI: { value: planet }, uKind: { value: Object.keys(GROUND).indexOf(kind) } });
  const m = new THREE.ShaderMaterial({ uniforms, lights: true, vertexShader: /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
${PLANETS}
uniform int uI; ${vary}
void main(){ mat4 P=uPlanet[uI]; vec3 q=position*(1.+ripple(uI,normalize(position))*.05); vec4 worldPosition=P*vec4(q,1.); vL=position; vW=worldPosition.xyz; vN=normalize(mat3(P)*normal);
  vNight=dot(normalize(vW-P[3].xyz),uNight[uI].xyz)-(uNight[uI].w*2.8-1.4); vEdge=smoothstep(0.,.12,uNight[uI].w)*smoothstep(1.,.88,uNight[uI].w);
  vec4 mvPosition=viewMatrix*worldPosition; vec3 transformedNormal=(viewMatrix*vec4(vN,0.)).xyz; gl_Position=projectionMatrix*mvPosition;
  #include <shadowmap_vertex>
}`, fragmentShader: /* glsl */ `
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uA,uB,uC,uD,uE; uniform float uSeed,uTime; uniform int uKind; ${vary}
float uEdge;
${NOISE}${LIGHT}
void main(){ uEdge=vEdge; vec3 p=normalize(vL), N=normalize(vN), V=normalize(cameraPosition-vW), alb=uA;
  ${Object.values(GROUND).map((code, i) => `${i ? "else " : ""}if(uKind==${i}){${code}}`).join("\n")}
  float brush=noise3(p*vec3(7.,22.,7.)+uSeed); alb*=.92+brush*.16;
  vec3 col=dusk(paint(alb,N,V,getShadowMask(),brush,0.),alb,vNight,0.);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}` });
  const depth = new THREE.ShaderMaterial({ uniforms: { ...U, uI: { value: planet } }, vertexShader: `#include <common>\n${PLANETS}\nuniform int uI; void main(){ gl_Position=projectionMatrix*viewMatrix*uPlanet[uI]*vec4(position,1.); }`, fragmentShader: "void main(){ gl_FragColor=vec4(1.); }" });
  return { paint: m, depth };
}

/* ---- the sky */
export function sky() {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const uniforms = { uTime: U.uTime, uGrit, uAspect: { value: 1.6 }, uLook: { value: new THREE.Vector2() } };
  const m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }", fragmentShader: /* glsl */ `
varying vec2 vUv; uniform float uTime,uAspect; uniform vec2 uLook; ${NOISE}
void main(){
  vec2 uv=vUv+uLook*.012; vec2 q=vec2(uv.x*uAspect,uv.y);
  float warp=fbm3(vec3(q*vec2(1.1,2.2),uTime*.012))-.5, fine=fbm3(vec3(q*vec2(2.4,11.)+warp*3.,2.))-.5;
  float y=uv.y+warp*.26+fine*.05+(uv.x-.5)*.10;
  vec3 c0=vec3(1.,.50,.33), c1=vec3(1.,.70,.47), c2=vec3(.98,.86,.68), c3=vec3(.38,.80,.78), c4=vec3(.12,.60,.67);
  vec3 col=mix(c0,c1,smoothstep(-.1,.18,y)); col=mix(col,c2,smoothstep(.14,.42,y)); col=mix(col,c3,smoothstep(.36,.72,y)); col=mix(col,c4,smoothstep(.68,1.12,y));
  float sun=length((q-vec2(.18*uAspect,.98))*vec2(1.,1.05)); 
  float rings=.5+.5*sin(sun*46.+warp*9.); col=mix(col,vec3(1.,.90,.62),exp(-sun*sun*5.5)*(.80+rings*.07));
  gl_FragColor=vec4(col,1.);
}` });
  // It's all soft shapes, so it's painted small and stretched, with a little paper grain on top.
  const small = new THREE.WebGLRenderTarget(480, 300, { type: THREE.HalfFloatType, depthBuffer: false }), own = new THREE.Scene(), eye = new THREE.Camera(); const canvas = new THREE.Mesh(g, m); canvas.frustumCulled = false; own.add(canvas);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uSky: { value: small.texture } }, vertexShader: "varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }", fragmentShader: "varying vec2 vUv; uniform sampler2D uSky; float grain(vec2 p){ return fract(52.98*fract(dot(p,vec2(.0671,.00584)))+fract(sin(dot(p,vec2(12.99,78.23)))*437.5)); } void main(){ gl_FragColor=vec4(texture2D(uSky,vUv).rgb*(.985+grain(gl_FragCoord.xy)*.03),1.);\n#include <colorspace_fragment>\n}" })); mesh.frustumCulled = false; mesh.renderOrder = -10;
  let turn = 0; mesh.repaint = (renderer) => { if (turn++ % 3) return; renderer.setRenderTarget(small); renderer.render(own, eye); renderer.setRenderTarget(null); }; mesh.look = uniforms;
  return mesh;
}

/* ---- see-through things: soap bubbles, the dusk around a sleeping planet, the rainbow, signal rings */
export function bubblePaint() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uGrit, uPop: { value: 0 } }, vertexShader: `varying vec3 vN,vV,vP; uniform float uTime; void main(){ vec3 p=position*(1.+.03*sin(uTime*2.1+position.y*4.+position.x*3.)); vP=position; vec4 w=modelMatrix*vec4(p,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: /* glsl */ `
varying vec3 vN,vV,vP; uniform float uTime,uPop; ${NOISE}
void main(){ vec3 N=normalize(vN); float f=pow(1.-max(dot(N,normalize(vV)),0.),2.2); float s=fbm3(vP*1.6+uTime*.15);
  vec3 c=mix(vec3(1.,.62,.52),vec3(.35,.90,.88),smoothstep(.3,.7,s)); c=mix(c,vec3(1.,.93,.6),smoothstep(.55,.75,s)*.6);
  float spec=smoothstep(.955,.975,dot(N,normalize(vec3(-.5,.62,.6))))+.6*smoothstep(.985,.992,dot(N,normalize(vec3(.45,-.55,.7))));
  gl_FragColor=vec4(c+spec,(f*.75+.07+spec*.9)*(1.-uPop));
  #include <colorspace_fragment>
}` });
}
export function duskPaint() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 }, uGrit, uTime: U.uTime }, vertexShader: "varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `varying vec2 vP; uniform float uOn,uTime; ${NOISE} void main(){ float n=noise3(vec3(vP*2.6,uTime*.12))+noise3(vec3(vP*6.,3.))*.35; float r=length(vP)+(n-.65)*.16; float r1=smoothstep(.93,.90,r), r2=smoothstep(.77,.74,r), r3=smoothstep(.60,.57,r); vec3 c=mix(vec3(.62,.42,.66),vec3(.30,.24,.56),r2); c=mix(c,vec3(.10,.11,.38),r3); gl_FragColor=vec4(c,(r1*.30+r2*.32+r3*.32)*uOn);\n#include <colorspace_fragment>\n}` });
}
export function rainbowPaint() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uRise: { value: 2 }, uHead: { value: 0 }, uTail: { value: 0 }, uGrit, uTime: U.uTime }, vertexShader: /* glsl */ `
varying vec2 vUv; uniform vec3 uFrom,uTo; uniform float uRise,uTime;
vec3 path(float t){ vec3 p=mix(uFrom,uTo,t); p.y+=uRise*4.*t*(1.-t); p.z-=3.6*sin(t*3.1416); return p; }
void main(){ vUv=uv; float t=uv.x; vec3 p=path(t), d=normalize(path(t+.01)-path(t-.01)); vec3 n=normalize(vec3(-d.y,d.x,0.)); if(n.y<0.)n=-n; float w=.98*(.62+.38*sin(t*3.1416)); p+=n*(uv.y-.5)*w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: /* glsl */ `
varying vec2 vUv; uniform float uHead,uTail,uTime; ${NOISE}
void main(){ float n=noise3(vec3(vUv.x*26.,vUv.y*5.,uTime*.8)); float a=smoothstep(uHead,uHead-.035,vUv.x+(n-.5)*.05)*smoothstep(uTail,uTail+.035,vUv.x+(n-.5)*.05);
  float k=vUv.y*5.; vec3 c[5]; c[4]=vec3(.86,.09,.24); c[3]=vec3(1.,.42,.13); c[2]=vec3(1.,.76,.17); c[1]=vec3(.30,.72,.26); c[0]=vec3(.07,.60,.66);
  int i=int(clamp(floor(k),0.,4.)); vec3 col=c[i]; float f=fract(k); if(i<4) col=mix(col,c[i+1],smoothstep(.9,1.,f)); col=mix(col,vec3(1.,.95,.84),.10+.12*n);
  a*=smoothstep(0.,.04,vUv.y)*smoothstep(1.,.96,vUv.y); a*=smoothstep(0.,.05,vUv.x)*smoothstep(1.,.95,vUv.x); gl_FragColor=vec4(col,a*.93);
  #include <colorspace_fragment>
}` });
}
export function ringPaint(color) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 } }, vertexShader: "varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform float uK; void main(){ float r=length(vP), w=.085*(1.-uK)+.008; float a=smoothstep(w,w-.03,abs(r-.82)); gl_FragColor=vec4(uC,a*(1.-uK*uK));\n#include <colorspace_fragment>\n}` });
}
export function bannerPaint(map) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uMap: { value: map } }, vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }", fragmentShader: /* glsl */ `
varying vec2 vUv; varying vec3 vW; uniform sampler2D uMap;
void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); vec2 u=vUv; if(!gl_FrontFacing) u.x=1.-u.x; vec4 t=texture2D(uMap,u); if(t.a<.5) discard;
  float l=dot(n,normalize(vec3(-.75,.35,.55)))*.5+.5; vec3 c=t.rgb*mix(vec3(.80,.55,.62),vec3(1.06,1.02,.95),smoothstep(.45,.9,l)); gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}` });
}
