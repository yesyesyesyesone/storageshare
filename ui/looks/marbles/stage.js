// The studio: camera, lights, the yellow wall, and what plastic, glass and metal look like.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { VIEW, R } from "./layout.js";

export const INK = "#1b1647";
export const PAINT = { wall: "#ffd21a", red: "#ea2a1f", blue: "#1487f0", deepRed: "#d6210f", deepBlue: "#0b6bd2", sky: "#38b0ff", green: "#23b14d", orange: "#ff7a12", white: "#fff4e2", pink: "#ff4f9a", gold: "#ffc21a", purple: "#7b3ff2", dark: "#2b2560" };
export const GROUP = { orange: "#ff7a12", green: "#2fbb55", blue: "#2f9bff", pink: "#ff6fae", gold: "#ffd23a" };

export function makeStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAINT.wall);
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.42;

  // A camera that slides sideways behind a fixed window, so the wall stays put and only depth moves.
  const camera = new THREE.PerspectiveCamera(), eye = { x: 0, y: 8, far: 40, z: 1.4 }, size = { w: 1, h: 1, u: 50, wide: VIEW.w, tall: VIEW.h };
  camera.matrixAutoUpdate = true;
  function aim(px, py) {
    const near = 8, far = 70, k = near / eye.far;
    camera.position.set(px, py, eye.z + eye.far);
    camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective((-size.wide / 2 - px) * k, (size.wide / 2 - px) * k, (size.tall / 2 - py) * k, (-size.tall / 2 - py) * k, near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  camera.updateProjectionMatrix = () => {};
  function resize(sharp = 2) {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(sharp, 2, devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    const u = Math.min(w / VIEW.w, h / VIEW.h);
    Object.assign(size, { w, h, u, wide: w / u, tall: h / u });
    document.documentElement.style.setProperty("--u", `${u}px`);
    aim(eye.x, eye.y);
  }

  const key = new THREE.DirectionalLight("#fff8ec", 2.5);
  key.position.set(-9, 17, 24); key.target.position.set(0, -0.5, 0);
  key.castShadow = true; key.shadow.mapSize.set(3072, 2048);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 12, bottom: -12, near: 5, far: 55 });
  key.shadow.radius = 3.2; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight("#bfe0ff", 0.35); fill.position.set(14, 3, 16); scene.add(fill);

  scene.add(wall());
  return { renderer, scene, camera, size, aim, resize, eye, key };
}

// Softboxes around the set. They're what you see reflected in every marble.
function studio(renderer) {
  const s = new THREE.Scene(), lit = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
  const add = (w, h, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 d; void main(){ vec3 c=mix(vec3(.62,.34,.06),vec3(.95,.93,.9),smoothstep(-.55,.75,normalize(d).y)); gl_FragColor=vec4(c*.75,1.); }" })));
  add(16, 9, -9, 17, 13, lit("#fffaf0", 22));
  add(4, 16, -21, 3, 6, lit("#ffffff", 8));
  add(5, 11, 19, 5, 11, lit("#e8f3ff", 8));
  add(18, 3, 4, -15, 12, lit("#ffcf6a", 1.6));
  const pm = new THREE.PMREMGenerator(renderer), map = pm.fromScene(s, 0.012).texture;
  pm.dispose();
  return map;
}

// Sunflower plastic, moulded with a grid of little round dents like a real wall panel.
function wall() {
  const size = 512, c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), mid = size / 2;
  g.fillStyle = "#808080"; g.fillRect(0, 0, size, size);
  const dent = g.createRadialGradient(mid, mid, 26, mid, mid, 46); dent.addColorStop(0, "#202020"); dent.addColorStop(1, "#808080");
  g.fillStyle = dent; g.beginPath(); g.arc(mid, mid, 46, 0, 7); g.fill();
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.anisotropy = 8;
  const t = document.createElement("canvas"); t.width = t.height = size;
  const q = t.getContext("2d"); q.fillStyle = "#fff"; q.fillRect(0, 0, size, size);
  const shade = q.createRadialGradient(mid, mid + 6, 20, mid, mid, 48); shade.addColorStop(0, "#efcf9c"); shade.addColorStop(0.75, "#f2d8a6"); shade.addColorStop(1, "#ffffff");
  q.fillStyle = shade; q.beginPath(); q.arc(mid, mid, 48, 0, 7); q.fill();
  const tint = new THREE.CanvasTexture(t); tint.wrapS = tint.wrapT = THREE.RepeatWrapping; tint.colorSpace = THREE.SRGBColorSpace; tint.anisotropy = 8;
  const W = 72, H = 40, every = 1.5;
  bump.repeat.set(W / every, H / every); tint.repeat.set(W / every, H / every);
  const paint = new THREE.MeshStandardMaterial({ color: PAINT.wall, map: tint, bumpMap: bump, bumpScale: 2.5, roughness: 0.62 });
  paint.onBeforeCompile = (s) => { // a pool of light in the middle, falling off to warm corners
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position.xy;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt;").replace("#include <map_fragment>", "#include <map_fragment>\nfloat out_ = length((vAt - vec2(-3., 2.5)) / vec2(17., 12.)); diffuseColor.rgb *= mix(vec3(1.03, 1.0, .9), vec3(1., .8, .55), smoothstep(.25, 1.5, out_));");
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), paint);
  m.receiveShadow = true;
  return m;
}

/* ---- what things are made of */

const kept = new Map();
export function plastic(color, more = {}) {
  const id = color + JSON.stringify(more);
  if (!kept.has(id)) kept.set(id, new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.9, ...more }));
  return kept.get(id);
}
export const metal = new THREE.MeshStandardMaterial({ color: "#e9edf5", metalness: 1, roughness: 0.16, envMapIntensity: 1.5 });

// Clear plastic: almost nothing face on, bright at the edges, and it keeps its highlights.
export function glass({ tint = "#eaf6ff", body = 0.07, edge = 0.55, side = THREE.FrontSide, shine = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, side, envMapIntensity: 1.1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uBody = { value: body }; s.uniforms.uEdge = { value: edge }; s.uniforms.uShine = { value: shine };
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uBody, uEdge, uShine;")
      .replace("#include <opaque_fragment>", `
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float lit = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(.33));
        diffuseColor.a = clamp(uBody + uEdge * pow(1. - facing, 2.4) + lit * uShine, 0., 1.);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "clear";
  return m;
}

// Marbles: glossy glass with two swirled ribbons inside, so you can see them roll.
export function marbleMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.07, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aLook; varying vec3 vLook; varying vec3 vBall;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBall = position; vLook = aLook;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLook; varying vec3 vBall;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 ball = normalize(vBall);
        float turn = atan(ball.z, ball.x) * 2. + ball.y * 3.4;
        float ribbon = smoothstep(.72, .86, sin(turn)) * smoothstep(1., .8, abs(ball.y));
        vec3 paint = diffuseColor.rgb;
        diffuseColor.rgb = vLook.z > .5 ? mix(vec3(.96, .93, .88), paint, smoothstep(.1, .3, sin(turn)) * .95) : mix(paint, mix(paint, vec3(1.), .62), ribbon);`)
      .replace("#include <opaque_fragment>", `
        float rim = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
        outgoingLight += reflectedLight.indirectSpecular * 2.2 + diffuseColor.rgb * (pow(rim, 2.) * .28 + vLook.y);
        float grey = dot(outgoingLight, vec3(.3, .59, .11));
        outgoingLight = mix(vec3(grey) * vec3(.5, .47, .52), outgoingLight, vLook.x);
        #include <opaque_fragment>`);
  };
  return m;
}

/* ---- shapes */

export function roundRect(w, h, r, s = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// A moulded piece with soft edges. Its middle is at 0, its back at z = 0.
export function slab(shape, depth, bevel = 0.06, segments = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: segments });
  g.translate(0, 0, bevel);
  return g;
}
export const block = (w, h, d, r = 0.12, bevel = 0.06) => slab(roundRect(w, h, r), d, bevel);
export function mesh(geometry, material, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; return m;
}
export function disc(r, depth, bevel = 0.06) { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2); return slab(s, depth, bevel, 40); }
export function gear(r, teeth, depth, tooth = 0.16, hole = 0) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, rr = i % 4 < 2 ? r + tooth : r, x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  if (hole) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, p = new THREE.Path(); p.absarc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, hole, 0, Math.PI * 2, true); s.holes.push(p); }
  return slab(s, depth, 0.045, 14);
}
// Two rods a marble can roll on. "down" says which side of the line they sit on.
export function rods(points, { down = -1, gap = 0.15, r = 0.055, under = R * 0.72 } = {}) {
  const line = (z) => new THREE.CatmullRomCurve3(points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, tx = (b.x - a.x) / len, ty = (b.y - a.y) / len;
    return new THREE.Vector3(p.x - ty * down * under, p.y + tx * down * under, p.z + z);
  }));
  const parts = [gap, -gap].map((z) => new THREE.TubeGeometry(line(z), Math.max(8, points.length * 2), r, 8));
  for (const z of [gap, -gap]) for (const end of [0, 1]) { const cap = new THREE.SphereGeometry(r * 1.02, 10, 8), p = line(z).getPoint(end); cap.translate(p.x, p.y, p.z); parts.push(cap); }
  return mergeGeometries(parts);
}
export const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));

// Glue together everything that never moves, so it draws in a few goes instead of hundreds.
// Anything under a group marked with userData.moves is left alone.
export function glue(root) {
  root.updateMatrixWorld(true); const piles = new Map(), used = [];
  (function walk(o) { if (o.userData.moves) return; if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.geometry.attributes.uv && !o.material.map) { const id = o.material.uuid + o.castShadow; (piles.get(id) ?? piles.set(id, { material: o.material, cast: o.castShadow, list: [] }).get(id)).list.push(o); used.push(o); } o.children.forEach(walk); })(root);
  for (const { material, cast, list } of piles.values()) { const g = merge(list.map((o) => { const c = o.geometry.clone(); for (const k of Object.keys(c.attributes)) if (!["position", "normal", "uv"].includes(k)) c.deleteAttribute(k); c.applyMatrix4(o.matrixWorld); return c; })), m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; root.add(m); }
  for (const o of used) if (!o.children.length) o.removeFromParent(); else { o.geometry = new THREE.BufferGeometry(); o.visible = true; }
}
export const moves = (o) => { o.userData.moves = true; return o; };

export function spring(value = 0, stiff = 180, damp = 14) {
  return { value, to: value, speed: 0, stiff, damp, step(dt) { const n = Math.ceil(dt / 0.008), h = dt / n; for (let i = 0; i < n; i++) { this.speed += ((this.to - this.value) * this.stiff - this.speed * this.damp) * h; this.value += this.speed * h; } return this.value; }, set(v) { this.value = this.to = v; this.speed = 0; } };
}
