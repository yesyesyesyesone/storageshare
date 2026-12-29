// Camera, light and drawing. The room is always framed the same way, whatever the window's shape.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { lightBox, reflections } from "./kit.js";

export const EYE = new THREE.Vector3(0, 12.6, 20.4), LOOK = new THREE.Vector3(0, 1.85, 0), FOV = 34, SHAPE = 1.6;
export function makeStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#7c3344"); scene.environment = lightBox(renderer); scene.environmentIntensity = 0.2; reflections(scene.environment);
  const camera = new THREE.PerspectiveCamera(FOV, SHAPE, 1, 80);
  const sun = new THREE.DirectionalLight("#ffe2bd", 2.55); sun.position.set(-9.5, 17, 9.5); sun.target.position.set(0.5, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.06; Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 10.5, bottom: -10.5, near: 2, far: 42 }); scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight("#ffe9f2", "#a866d8", 0.85); scene.add(sky);
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.17, 0.35, 1.5);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new ShaderPass(new THREE.ShaderMaterial({ toneMapped: false, uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 0.93 } }, vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: `uniform sampler2D tDiffuse;varying vec2 q;
      #define saturate(a) clamp(a,0.,1.)
      #include <tonemapping_pars_fragment>
      void main(){vec3 c=NeutralToneMapping(max(texture2D(tDiffuse,q).rgb,0.));c=sRGBTransferOETF(vec4(c,1.)).rgb;float l=dot(c,vec3(.3,.58,.12));c=mix(vec3(l),c,1.14);c=mix(c,c*c*(3.-2.*c),.3);
      vec2 v=(q-.5)*vec2(1.,.9);float k=smoothstep(.36,.78,length(v));c=mix(c,c*vec3(.62,.4,.56),k*.8);gl_FragColor=vec4(clamp(c,0.,1.),1.);}` })));
  let ratio = Math.min(2, devicePixelRatio || 1);
  const stage = { renderer, scene, camera, sun, sky, bloom, composer, W: 1, H: 1,
    fit() { const W = (stage.W = innerWidth), H = (stage.H = innerHeight), a = W / H; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); composer.setPixelRatio(ratio); composer.setSize(W, H); camera.aspect = a; const t = Math.tan((FOV * Math.PI) / 360); camera.fov = (Math.atan(a < SHAPE ? (t * SHAPE) / a : t) * 360) / Math.PI; camera.updateProjectionMatrix(); },
    easier() { if (ratio <= 1) return false; ratio = Math.max(1, ratio - 0.25); stage.fit(); return true; },
    draw() { composer.render(); } };
  stage.fit(); return stage;
}
