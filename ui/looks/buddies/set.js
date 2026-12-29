// The sunny playroom: light, floor, sofas, picnic blanket, spoon, seesaw, sign and crumbs.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { geo, part, snackMat } from "./snacks.js";

const rbox = (x, y, z, r, s = 6) => new RoundedBoxGeometry(x, y, z, s, r);
const vinyl = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.8, ...o });
const solid = (m) => { m.castShadow = m.receiveShadow = true; return m; };
export const INK = "#4a1230";

// Softer shadows than three gives you: more samples, spread wider.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, "shadow = 0.0; for(int vi=0;vi<14;vi++) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( vi, 14, phi ) * radius, shadowCoord.z ) ); shadow /= 14.0; { vec2 g = ( shadowCoord.xy - vec2( 0.47, 0.5 ) ) * vec2( 1.25, 1.0 ); vec2 l = abs( fract( g * vec2( 2.9, 2.35 ) + 0.5 ) - 0.5 ) / vec2( 2.9, 2.35 ); float bars = min( smoothstep( 0.004, 0.022, l.x ), smoothstep( 0.004, 0.022, l.y ) ); vec2 edge = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); bars = mix( 1.0, bars, smoothstep( 0.0, 0.09, min( edge.x, edge.y ) ) ); shadow *= mix( 0.42, 1.0, bars ); }");

// Soft dark patches where something round sits close to a surface.
export const seatSpots = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -50, 0, 0)) };
export function grounded(mat, list, wall) {
  mat.onBeforeCompile = (sh) => { sh.uniforms.uSpot = list; const n = list.value.length; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; uniform vec4 uSpot[${n}];`).replace("#include <opaque_fragment>", `float ao=1.; for(int i=0;i<${n};i++){ vec4 q=uSpot[i]; if(q.w<=0.) continue; vec3 d=q.xyz-vW; float l=max(length(d),q.w*.9); ao*=1.-.62*clamp(max(d.y,0.)/l*(q.w*q.w)/(l*l),0.,1.); }
      outgoingLight*=mix(vec3(.9,.5,.24),vec3(1.),ao); ${wall ? "outgoingLight*=mix(vec3(1.),vec3(1.04,.8,.66),smoothstep(1.,16.,vW.y)*.6);" : ""}\n#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => `ground${list.value.length}${Boolean(wall)}`; return mat;
}
// Keeps candy colors candy: bright parts roll off per channel instead of washing out to white.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, "vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; vec3 k = max( color - 0.62, 0.0 ); return min( color, 0.62 ) + 0.38 * ( 1.0 - exp( - k / 0.38 ) ); }");

export function stage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1.6, 5, 80);
  scene.background = new THREE.Color("#ffc93f");

  // a warm room with two big soft windows, only seen in reflections
  const room = new THREE.Scene(), glow = (c, k, w, h, at) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); room.add(m); };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 p; void main(){ vec3 a=vec3(1.,.55,.22)*.75, b=vec3(1.,.86,.66)*.95, c=vec3(1.,.93,.86)*1.15; gl_FragColor=vec4(p.y<0.?mix(b,a,smoothstep(0.,-.6,p.y)):mix(b,c,smoothstep(0.,.8,p.y)),1.); }" }));
  room.add(sky); glow("#fff6e8", 9, 7, 9, [-9, 9, 7]); glow("#fff1dc", 5, 5, 3, [8, 10, 4]); glow("#ffd1dc", 2.2, 10, 5, [6, 3, -12]);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.03).texture; scene.environmentIntensity = 0.42;

  const sun = new THREE.DirectionalLight("#ffefcf", 2.9); sun.position.set(-9, 17, 11); sun.target.position.set(0.6, 0, 0.6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.045; const s = sun.shadow.camera; s.left = -12.5; s.right = 12.5; s.top = 10; s.bottom = -10; s.near = 2; s.far = 45; scene.add(sun, sun.target);
  const back = new THREE.DirectionalLight("#ff9e7a", 1.1); back.position.set(9, 7, -12); scene.add(back, new THREE.HemisphereLight("#ffeedd", "#ff9a4a", 0.42));

  // one seamless sheet: floor curving up into wall
  const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; if (t < 0.45) pts.push([16 - (t / 0.45) * 23, 0]); else if (t < 0.75) { const a = ((t - 0.45) / 0.3) * (Math.PI / 2); pts.push([-7 - Math.sin(a) * 6, 6 - Math.cos(a) * 6]); } else pts.push([-13, 6 + ((t - 0.75) / 0.25) * 16]); }
  const cyc = new THREE.BufferGeometry(), cp = [], ci = []; pts.forEach(([z, y]) => cp.push(-32, y, z, 32, y, z)); for (let i = 0; i < 40; i++) ci.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); cyc.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3)); cyc.setIndex(ci); cyc.computeVertexNormals();
  const spots = { value: Array.from({ length: 20 }, () => new THREE.Vector4(0, -50, 0, 0)) };
  const floorMat = new THREE.MeshStandardMaterial({ color: "#ffb91f", roughness: 0.86, envMapIntensity: 0.55 });
  grounded(floorMat, spots, true);
  const floor = new THREE.Mesh(cyc, floorMat); floor.receiveShadow = true; scene.add(floor);

  // a window we never see, only the sun coming through it
  const gobo = new THREE.Group(), bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hide); m.position.set(x, y, 0); m.castShadow = true; gobo.add(m); return m; }, hide = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(0.36, 0.5, 0, 1.25); leaf.quadraticCurveTo(-0.36, 0.5, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leaf, 8), twigs = [];
  for (const [x, y, a, n] of [[-9.5, 8.4, -2.2, 9], [10.4, 7.6, 2.2, 10]]) { const tw = new THREE.Group(); tw.position.set(x, y, 0); tw.rotation.z = a; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(leafGeo, hide); m.castShadow = true; m.position.y = i * 0.42; m.rotation.z = (i % 2 ? 1 : -1) * 0.95; m.scale.setScalar(1.15 - i * 0.06); tw.add(m); } gobo.add(tw); twigs.push(tw); }
  gobo.position.copy(sun.position).lerp(sun.target.position, 0.18); gobo.lookAt(sun.target.position); scene.add(gobo); 
  return { renderer, scene, camera, sun, spots, twigs, gobo, floorMat };
}

// Something soft for a whole group to sit on.
export function sofa(n, seat) {
  const g = new THREE.Group(), W = n * seat + 0.62, mat = new THREE.MeshPhysicalMaterial({ roughness: 0.78, sheen: 1, sheenRoughness: 0.42, envMapIntensity: 0.55 }), dark = new THREE.MeshPhysicalMaterial({ roughness: 0.8, sheen: 0.7, sheenRoughness: 0.5, envMapIntensity: 0.5 }); grounded(mat, seatSpots); grounded(dark, seatSpots);
  const put = (geom, m, x, y, z) => { const k = solid(new THREE.Mesh(geom, m)); k.position.set(x, y, z); g.add(k); return k; };
  put(rbox(W, 0.62, 2.16, 0.16), dark, 0, 0.47, -0.08); put(rbox(W - 0.1, 1.72, 0.62, 0.3), mat, 0, 1.36, -1.06);
  for (const s of [-1, 1]) put(rbox(0.46, 1.18, 2.24, 0.22), mat, s * (W / 2 - 0.12), 0.82, -0.04);
  const pads = Array.from({ length: n }, (_, i) => { const p = put(rbox(seat - 0.05, 0.46, 1.84, 0.2, 8), mat, (i - (n - 1) / 2) * seat, 0.98, 0.06); p.userData.y = 0.98; return p; });
  for (const x of [-1, 1]) for (const z of [-0.75, 0.75]) put(new THREE.CylinderGeometry(0.13, 0.09, 0.22, 20), vinyl("#8a4a22"), x * (W / 2 - 0.35), 0.1, z);
  return { group: g, pads, W, top: 1.2, paint(c) { mat.color.set(c.seat); mat.sheenColor.set(c.seat).lerp(new THREE.Color("#fff"), 0.45); dark.color.set(c.seat).lerp(new THREE.Color(c.dark), 0.28); dark.sheenColor.copy(mat.sheenColor); } };
}

export function blanket(w, d, spots) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256; const c = cv.getContext("2d");
  c.fillStyle = "#fff6e6"; c.fillRect(0, 0, 256, 256); c.fillStyle = "rgba(38,190,160,.5)"; c.fillRect(0, 0, 128, 256); c.fillRect(0, 0, 256, 128);
  c.globalAlpha = 0.1; c.strokeStyle = "#0a5a4a"; for (let i = 0; i < 256; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.05, d / 1.05); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const g = new THREE.PlaneGeometry(w, d, 90, 60), p = g.attributes.position; g.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const ex = Math.abs(x) / (w / 2), ez = Math.abs(z) / (d / 2), e = Math.max(ex, ez); const r = 1 - 0.045 * ex * ex * ez * ez * 2; x *= r; z *= r; x += Math.sin(z * 1.7) * 0.07 * ex; z += Math.sin(x * 1.3 + 1) * 0.08 * ez;
    const ruck = 0.07 * Math.max(0, Math.sin(x * 2.1 + z * 0.8)) * Math.max(0, e - 0.72) * 3.4 + 0.035 * Math.max(0, Math.sin(x * 0.9 - z * 1.7 + 0.5)); p.setXYZ(i, x, 0.025 + ruck, z); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, grounded(new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, envMapIntensity: 0.55, side: THREE.DoubleSide }), spots)); m.receiveShadow = m.castShadow = true; return m;
}

export function spoon() { // the launcher
  const g = new THREE.Group(), arm = new THREE.Group(), mat = vinyl("#ff4f5e", { roughness: 0.3, clearcoat: 1 }); arm.position.y = 0.74;
  const bowl = new THREE.SphereGeometry(1, 44, 20, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), p = bowl.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.74, p.getY(i) * 0.3, p.getZ(i) * 0.6); bowl.computeVertexNormals();
  const b = solid(new THREE.Mesh(bowl, vinyl("#ff4f5e", { roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide }))); b.position.set(-1.2, 0.08, 0); arm.add(b);
  const lip = new THREE.TorusGeometry(1, 0.05, 10, 60); lip.rotateX(Math.PI / 2); lip.scale(0.74, 1, 0.6); const l = solid(new THREE.Mesh(lip, mat)); l.position.set(-1.2, 0.08, 0); arm.add(l);
  const h = new THREE.CapsuleGeometry(0.13, 1.7, 10, 20); h.rotateZ(Math.PI / 2); h.scale(1, 0.6, 1); const hm = solid(new THREE.Mesh(h, mat)); hm.position.set(0.42, 0.05, 0); arm.add(hm);
  const end = solid(new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), mat)); end.scale.set(1.2, 0.5, 1); end.position.set(1.36, 0.05, 0); arm.add(end);
  const log = solid(new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.66, 12, 28), vinyl("#ffe9c4"))); log.rotation.x = Math.PI / 2; log.position.y = 0.36; g.add(log, arm); return { group: g, arm, cup: new THREE.Vector3(-1.2, 0.02, 0) };
}

export function seesaw(w) {
  const g = new THREE.Group(), arm = new THREE.Group(); arm.position.y = 0.86;
  const board = solid(new THREE.Mesh(rbox(w, 0.2, 1.15, 0.1), vinyl("#ff6f9f", { roughness: 0.35 }))); arm.add(board);
  for (const s of [-1, 1]) { const cap = solid(new THREE.Mesh(rbox(0.34, 0.25, 1.22, 0.11), vinyl("#fff0d2"))); cap.position.x = s * (w / 2 - 0.2); arm.add(cap); }
  const b = part(new THREE.SphereGeometry(0.42, 48, 32), (v) => (Math.sin(Math.atan2(v.z, v.x) * 4) > 0 ? "#35c9a4" : "#fff6e6")), ball = solid(new THREE.Mesh(b, snackMat)); ball.position.y = 0.4; ball.rotation.set(0.3, 0, 0.35); g.add(arm, ball); return { group: g, arm, ball };
}

export function sign() { // what you hold up when you need space
  const g = new THREE.Group(), cv = document.createElement("canvas"); cv.width = 1024; cv.height = 560; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const board = solid(new THREE.Mesh(rbox(3.3, 1.8, 0.14, 0.07), vinyl("#fff3dc", { roughness: 0.6, clearcoat: 0.2 }))), face = new THREE.Mesh(new THREE.PlaneGeometry(3.18, 1.74), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, envMapIntensity: 0.6 })); face.position.z = 0.074; face.receiveShadow = true;
  const stick = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.5, 16), vinyl("#d98e45"))); stick.position.set(-1.02, -1.45, -0.02); g.add(board, face, stick);
  return { group: g, write(code, size) { const c = cv.getContext("2d"); c.clearRect(0, 0, 1024, 560); c.textAlign = "center"; c.fillStyle = INK; c.font = "64px Lilita"; c.fillText(`Room for ${size}?`, 512, 118); c.font = "148px Lilita"; c.fillText(code, 512, 288); t.needsUpdate = true; } };
}

export function carton() {
  const g = new THREE.Group(), mat = vinyl("#7fdcc8", { roughness: 0.75, clearcoat: 0.1 });
  const tray = solid(new THREE.Mesh(rbox(2.5, 0.34, 1.02, 0.14), mat)); tray.position.y = 0.17; g.add(tray); g.userData.w = 2.5;
  for (const x of [-0.74, 0, 0.74]) { const c = solid(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 12, 36), mat)); c.rotation.x = Math.PI / 2; c.position.set(x, 0.35, 0); g.add(c); const h = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), new THREE.MeshStandardMaterial({ color: "#2f9d8a", roughness: 1 })); h.rotation.x = -Math.PI / 2; h.position.set(x, 0.345, 0); h.receiveShadow = true; g.add(h); }
  return { group: g, at: (i) => new THREE.Vector3((i - 1) * 0.74, 0.72, 0) };
}

export function bag() { // a lunch bag: the original still sitting on this computer
  const g = new THREE.BoxGeometry(0.86, 1.1, 0.5, 26, 26, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (y + 0.55) / 1.1, fold = Math.sin(x * 9 + y * 5) * Math.sin(y * 7 - z * 9 + x * 3) * 0.018 + 0.012 * Math.sin(y * 21 + x * 6), pinch = t > 0.62 ? 1 - (t - 0.62) * 1.7 : 1;
    p.setXYZ(i, x * (1 + 0.05 * (t - 0.4)) + fold, y + (t > 0.99 ? 0.03 * Math.sign(Math.sin(x * 46)) : 0), z * pinch + fold * (Math.abs(z) > 0.2 ? 1 : 0.3) - Math.max(0, 0.14 - Math.abs(x)) * 0); }
  g.computeVertexNormals(); const m = solid(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#cf8f52", roughness: 0.95, envMapIntensity: 0.6, side: THREE.DoubleSide })));
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 96; const c = cv.getContext("2d"); c.font = "62px Lilita"; c.textAlign = "center"; c.fillStyle = "#6b3412"; c.fillText("original", 128, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const ink = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.27), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1 })); ink.position.set(0, 0.02, 0.285); m.add(ink); return m;
}

export class Crumbs {
  constructor(scene, n = 260) {
    this.n = n; this.at = 0; this.bits = Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), s: 0 }));
    this.mesh = new THREE.InstancedMesh(rbox(1, 0.7, 1, 0.28, 3), vinyl("#fff", { roughness: 0.5, clearcoat: 0.3 }), n); this.mesh.frustumCulled = false; this.mesh.castShadow = true; for (let i = 0; i < n; i++) this.mesh.setColorAt(i, new THREE.Color("#fff")); scene.add(this.mesh); this.c = new THREE.Color(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.sc = new THREE.Vector3(); this.on = true;
  }
  burst(at, colors, count, { speed = 3, up = 3, size = 0.09, life = 1.5, spread = 0.1, dir } = {}) {
    for (let i = 0; i < count; i++) { const k = this.at++ % this.n, b = this.bits[k], a = Math.random() * 6.28, r = Math.sqrt(Math.random()); b.p.copy(at).add(this.sc.set((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)); b.v.set(Math.cos(a) * r * speed, up * (0.35 + Math.random() * 0.8), Math.sin(a) * r * speed * 0.7 + 0.7); if (dir) b.v.add(dir); b.life = b.max = life * (0.7 + Math.random() * 0.6); b.s = size * (0.55 + Math.random() * 0.9); b.r.set(a, a * 2, a * 3); b.w = (Math.random() - 0.5) * 16; this.mesh.setColorAt(k, this.c.set(colors[i % colors.length])); }
    this.mesh.instanceColor.needsUpdate = true; this.on = true;
  }
  step(dt) {
    if (!this.on) return; let any = false;
    this.bits.forEach((b, i) => { if (b.life > 0) { any = true; b.life -= dt; b.v.y -= 11 * dt; b.v.multiplyScalar(1 - dt * 0.7); b.p.addScaledVector(b.v, dt); if (b.p.y < b.s * 0.4) { b.p.y = b.s * 0.4; b.v.y *= -0.42; b.v.x *= 0.7; b.v.z *= 0.7; b.w *= 0.6; } b.r.x += b.w * dt; b.r.z += b.w * 0.7 * dt; } const s = b.life > 0 ? b.s * Math.min(1, b.life * 4) : 0; this.m.compose(b.p, this.q.setFromEuler(b.r), this.sc.setScalar(s)); this.mesh.setMatrixAt(i, this.m); });
    this.mesh.instanceMatrix.needsUpdate = true; this.on = any;
  }
}
export { rbox, vinyl, solid, mergeGeometries, geo };
