// The shop-window lens: bloom, tilt-shift blur, color. One blur chain feeds both.
import { THREE, U } from "./kit.js";

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene.add(quad);
export function pass(r, mat, target) { quad.material = mat; r.setRenderTarget(target); r.render(scene, cam); }
const VS = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
const shader = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: "varying vec2 vUv;\n" + fragmentShader, depthTest: false, depthWrite: false, ...more });
const TENT = "vec3 tent(sampler2D t,vec2 u,vec2 p){ return (texture2D(t,u).rgb*4.+(texture2D(t,u+vec2(p.x,0.)).rgb+texture2D(t,u-vec2(p.x,0.)).rgb+texture2D(t,u+vec2(0.,p.y)).rgb+texture2D(t,u-vec2(0.,p.y)).rgb)*2.+texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u+vec2(-p.x,p.y)).rgb)/16.; }";

export class Lens {
  constructor(r) {
    this.r = r;
    this.down = shader({ t: { value: null }, p: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 p;
      void main(){ vec3 c=texture2D(t,vUv).rgb*.125; c+=(texture2D(t,vUv+p*vec2(-1,1)).rgb+texture2D(t,vUv+p).rgb+texture2D(t,vUv-p).rgb+texture2D(t,vUv+p*vec2(1,-1)).rgb)*.125;
      vec2 q=p*2.; c+=(texture2D(t,vUv+q*vec2(-1,1)).rgb+texture2D(t,vUv+q).rgb+texture2D(t,vUv-q).rgb+texture2D(t,vUv+q*vec2(1,-1)).rgb)*.03125;
      c+=(texture2D(t,vUv+vec2(q.x,0.)).rgb+texture2D(t,vUv-vec2(q.x,0.)).rgb+texture2D(t,vUv+vec2(0.,q.y)).rgb+texture2D(t,vUv-vec2(0.,q.y)).rgb)*.0625; gl_FragColor=vec4(min(c,vec3(24.)),1.); }`);
    this.up = shader({ t: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 1 } }, `uniform sampler2D t; uniform vec2 p; uniform float k; ${TENT} void main(){ gl_FragColor=vec4(tent(t,vUv,p)*k,1.); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = shader({ sharp: { value: null }, b0: { value: null }, b1: { value: null }, bloom: { value: null }, p: { value: new THREE.Vector2() }, uTime: U.uTime, band: { value: new THREE.Vector4(0.90, 1.12, 0.10, -0.06) }, res: { value: new THREE.Vector2() } }, `
      uniform sampler2D sharp,b0,b1,bloom; uniform vec2 p,res; uniform float uTime; uniform vec4 band; ${TENT}
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        float coc=max(smoothstep(band.x,band.y,vUv.y),smoothstep(band.z,band.w,vUv.y));
        vec3 c=texture2D(sharp,vUv).rgb;
        if(coc>.01){ vec3 a=tent(b0,vUv,p*1.4), b=tent(b1,vUv,p*2.6); c=mix(c,a,clamp(coc*2.4,0.,1.)); c=mix(c,b,clamp(coc*1.7-.6,0.,1.)); }
        c=mix(c,texture2D(bloom,vUv).rgb*.25,.17);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*vec3(.62,.50,.34);
        c*=1.2; c=1.-exp(-c*1.18);
        float l=dot(c,vec3(.25,.65,.10)); c=max(mix(vec3(l),c,1.2),0.);
        c=mix(c,c*c*(3.-2.*c),.32);
        c=mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
        gl_FragColor=vec4(c+(h(vUv*res)-.5)/200.,1.);
      }`);
  }
  size(w, h, samples = 4) {
    this.main?.dispose(); this.chain?.forEach((t) => t.dispose());
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    this.chain = [];
    for (let i = 0, a = w, b = h; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.chain.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); }
    this.keep = [0, 1].map((i) => new THREE.WebGLRenderTarget(this.chain[i].width, this.chain[i].height, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.final.uniforms.p.value.set(1 / this.chain[0].width, 1 / this.chain[0].height); this.final.uniforms.res.value.set(w, h);
  }
  draw(world, camera) {
    const { r, chain, down, up, final } = this, auto = r.autoClear;
    r.setRenderTarget(this.main); r.clear(); r.render(world, camera);
    r.autoClear = false;
    let from = this.main;
    for (let i = 0; i < chain.length; i++) { down.uniforms.t.value = from.texture; down.uniforms.p.value.set(1 / from.width, 1 / from.height); pass(r, down, chain[i]); if (i < 2) { pass(r, down, this.keep[i]); } from = chain[i]; }
    for (let i = chain.length - 1; i > 0; i--) { up.uniforms.t.value = chain[i].texture; up.uniforms.p.value.set(1 / chain[i].width, 1 / chain[i].height); up.uniforms.k.value = i === 1 ? 0.8 : 1; pass(r, up, chain[i - 1]); }
    const f = final.uniforms; f.sharp.value = this.main.texture; f.b0.value = this.keep[0].texture; f.b1.value = this.keep[1].texture; f.bloom.value = chain[0].texture;
    pass(r, final, null); r.autoClear = auto;
  }
}
