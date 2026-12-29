// Every warm thing in the village drops a pool of light into one top-down picture. The clay reads it back.
import { THREE, LAND, U, place } from "./kit.js";
import { pass } from "./post.js";

const MAX = 220;
export class Lamps {
  constructor() {
    this.list = []; this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(LAND.x, LAND.x + LAND.w, LAND.z + LAND.d, LAND.z, -10, 10); // y holds z
    this.target = new THREE.WebGLRenderTarget(448, 368, { type: THREE.HalfFloatType, depthBuffer: false });
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    const g = new THREE.PlaneGeometry(2, 2); g.setAttribute("tint", this.tint);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: "attribute vec3 tint; varying vec3 c; varying vec2 u; void main(){ c=tint; u=position.xy; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }",
      fragmentShader: "varying vec3 c; varying vec2 u; void main(){ float d=1.-min(dot(u,u),1.); gl_FragColor=vec4(c*(d*d*d*.8+pow(d,14.)*.7),1.); }" }), MAX);
    this.mesh.frustumCulled = false; this.scene.add(this.mesh); U.uLight.value = this.target.texture;
  }
  // power can change every frame
  add(x, z, reach, color, power = 1) { const one = { x, z, reach, color: new THREE.Color(color), power }; this.list.push(one); return one; }
  drop(one) { this.list = this.list.filter((l) => l !== one); }
  draw(r) {
    let n = 0;
    for (const l of this.list) { if (l.power <= 0.004 || n >= MAX) continue; this.mesh.setMatrixAt(n, place(l.x, l.z, 0, 0, 0, 0, l.reach, l.reach, 1)); this.tint.setXYZ(n, l.color.r * l.power, l.color.g * l.power, l.color.b * l.power); n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.tint.needsUpdate = true;
    r.setRenderTarget(this.target); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null);
  }
}

// The field remembers where snowballs went. Red is height: below zero is a groove, above is a bank.
export class SnowMap {
  constructor(r) {
    this.r = r; const f = U.uField.value; this.w = 1 / f.z; this.d = 1 / f.w;
    this.target = new THREE.WebGLRenderTarget(1024, 928, { type: THREE.HalfFloatType, depthBuffer: false }); U.uSnowMap.value = this.target.texture;
    r.setRenderTarget(this.target); r.setClearColor(0, 0); r.clear(); r.setRenderTarget(null);
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(f.x, f.x + this.w, f.y + this.d, f.y, -10, 10);
    this.depth = new THREE.InstancedBufferAttribute(new Float32Array(260), 1);
    const g = new THREE.PlaneGeometry(2, 2); g.setAttribute("depth", this.depth);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "attribute float depth; varying float k; varying vec2 u; void main(){ k=depth; u=position.xy; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }",
      fragmentShader: "varying float k; varying vec2 u; void main(){ float d=length(u); float in_=1.-smoothstep(.42,.62,d); float side=smoothstep(.45,.8,abs(u.y)/max(d,.01)); float bank=smoothstep(.5,.68,d)*(1.-smoothstep(.72,1.,d))*side; if(d>1.) discard; gl_FragColor=vec4(mix(-k,mix(k*.5,-k,in_),side),0.,0.,max(in_*.8,bank*.2)); }" }), 260);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.scene.add(this.mesh);
    this.fade = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 0 } }, vertexShader: "void main(){ gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: "uniform float k; void main(){ gl_FragColor=vec4(0.,0.,0.,k); }" });
    this.owed = 0;
  }
  press(x, z, r, depth) { if (this.mesh.count >= 260) return; const n = this.mesh.count++; this.mesh.setMatrixAt(n, place(x, z, 0, 0, 0, 0, r, r, 1)); this.depth.setX(n, depth); }
  draw(dt) {
    const r = this.r, auto = r.autoClear; r.autoClear = false; this.owed += dt;
    if (this.owed > 0.12) { this.fade.uniforms.k.value = 1 - Math.exp(-this.owed / 16); this.owed = 0; pass(r, this.fade, this.target); }
    if (this.mesh.count) { this.mesh.instanceMatrix.needsUpdate = this.depth.needsUpdate = true; r.setRenderTarget(this.target); r.render(this.scene, this.cam); this.mesh.count = 0; }
    r.setRenderTarget(null); r.autoClear = auto;
  }
}
