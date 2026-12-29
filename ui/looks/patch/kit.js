// The parts bin: materials, textures and shapes everything on the machine is made from.
import * as THREE from "three";

export const INK = "#2a1740", CREAM = "#fff6e6", LILAC = "#c1b4f6", TEAL = "#12948c", YELLOW = "#ffc233", TOMATO = "#f0431f";
export const GROUP = { orange: "#ff7a1a", green: "#27b768", blue: "#3b93ff", pink: "#ff6aa8", gold: "#ffb91f" };
export const DISPLAY = '"Unbounded", system-ui, sans-serif', TEXT = '"Outfit", system-ui, sans-serif';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class Spring {
  constructor(x = 0, k = 220, c = 16) { this.x = this.to = x; this.v = 0; this.k = k; this.c = c; }
  tick(dt) { const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  set(x) { this.x = this.to = x; this.v = 0; }
}

export function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); draw?.(c.getContext("2d"), c.width, c.height); return c; }
export function tex(c, { srgb = true, tile, sharp } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...tile); }
  t.anisotropy = sharp ?? 4;
  return t;
}
// A bumpy tile from a height function over 0..1, as a normal map
export function bumps(size, height, strength) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height((x + 0.5) / size, (y + 0.5) / size);
  return canvas(size, size, (g) => {
    const img = g.createImageData(size, size), at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      img.data[i] = 127.5 - (dx / l) * 127.5; img.data[i + 1] = 127.5 + (dy / l) * 127.5; img.data[i + 2] = 127.5 + 127.5 / l; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
function noiseTile(cells, seed) { // smooth noise that repeats
  const r = rnd(seed), v = Array.from({ length: cells * cells }, r), at = (x, y) => v[((y + cells) % cells) * cells + ((x + cells) % cells)];
  return (u, w) => { const x = u * cells, y = w * cells, i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j); return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b); };
}
const n1 = noiseTile(24, 5), n2 = noiseTile(60, 9), n3 = noiseTile(5, 3);
const peel = bumps(256, (u, v) => n1(u, v) * 0.7 + n2(u, v) * 0.3, 1.4), grain = bumps(256, (u, v) => n2(u, v) * 0.6 + n2(v, u) * 0.4, 2.2);
const smudge = canvas(256, 256, (g) => { const img = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const n = n3(x / 256, y / 256) * 0.7 + n1(x / 256, y / 256) * 0.3, i = (y * 256 + x) * 4; img.data[i] = 255; img.data[i + 1] = 150 + n * 105; img.data[i + 2] = 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); });
export const tiles = { peel, grain, smudge };

const once = {}, shared = (name, c, tile) => (once[name] ??= tex(c, { srgb: false, tile: [tile, tile] })); // one copy of each bumpy texture for everything
export const enamel = (color, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.1, clearcoatNormalMap: shared("peel", peel, 3), clearcoatNormalScale: new THREE.Vector2(0.06, 0.06), ...more });
export const plastic = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, normalMap: shared("grain", grain, 2), normalScale: new THREE.Vector2(0.1, 0.1), ...more });
export const metal = (color = "#efe9f4", more = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.24, ...more });
export const glassy = (more = {}) => new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, envMapIntensity: 0.8, ...more }); // only the shine

export function roundRect(w, h, r, x = -w / 2, y = -h / 2) { const s = new THREE.Shape(); r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
export function planar(geo, w, h) { const p = geo.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / w + 0.5; uv[i * 2 + 1] = p.getY(i) / h + 0.5; } geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return geo; }
// A chunky plate with soft edges. Its back is at 0, its face at d.
export function slab(w, h, d, r = 0.08, soft = 0.03, shape) {
  const b = Math.min(soft, d * 0.45), geo = new THREE.ExtrudeGeometry(shape ?? roundRect(w - b * 2, h - b * 2, Math.max(0.005, r - b)), { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 8 });
  geo.translate(0, 0, b);
  return planar(geo, w, h);
}
// Spin a side view [[radius, height, rounding]...] (bottom to top) into a round part facing you
export function round(points, seg = 72) {
  const out = [];
  points.forEach(([r, z, f = 0], i) => {
    const a = points[i - 1], b = points[i + 1];
    if (!f || !a || !b) return out.push(new THREE.Vector2(r, z));
    const la = Math.hypot(a[0] - r, a[1] - z), lb = Math.hypot(b[0] - r, b[1] - z), fa = Math.min(f, la * 0.49) / la, fb = Math.min(f, lb * 0.49) / lb, p = [r + (a[0] - r) * fa, z + (a[1] - z) * fa], q = [r + (b[0] - r) * fb, z + (b[1] - z) * fb];
    for (let k = 0; k <= 6; k++) { const t = k / 6, s = 1 - t; out.push(new THREE.Vector2(s * s * p[0] + 2 * s * t * r + t * t * q[0], s * s * p[1] + 2 * s * t * z + t * t * q[1])); }
  });
  const geo = new THREE.LatheGeometry(out, seg);
  geo.rotateX(Math.PI / 2);
  const R = Math.max(...points.map((p) => p[0]));
  return planar(geo, R * 2, R * 2);
}

/* ---- words */
export function wrap(g, text, width) { const lines = [""]; for (const word of text.split(" ")) { const now = lines.at(-1), next = now ? `${now} ${word}` : word; if (now && g.measureText(next).width > width) lines.push(word); else lines[lines.length - 1] = next; } return lines; }
export function write(g, text, x, y, { size, weight = 600, font = TEXT, color = INK, align = "center", width = 1e9, lead = 1.06, most = 9 }) {
  g.fillStyle = color; g.textAlign = align; g.textBaseline = "middle"; g.font = `${weight} ${size}px ${font}`;
  let lines = text.split("\n").flatMap((l) => wrap(g, l, width));
  if (lines.length > most) { lines = lines.slice(0, most); lines[most - 1] += "…"; }
  for (const line of lines) while (g.measureText(line).width > width && size > 8) { size -= 0.5; g.font = `${weight} ${size}px ${font}`; }
  lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * lead + size * 0.04));
  return lines.length * size * lead;
}

/* ---- a room for the shiny parts to reflect: a big window up left, a pale room, a warm table */
export function daylight(renderer) {
  const s = new THREE.Scene(), glow = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.34,.24,.26),vec3(.62,.6,.72),smoothstep(-.7,.5,n.y)); c+=vec3(1.,.93,.82)*.55*pow(max(0.,dot(n,normalize(vec3(-.55,.55,.62)))),3.); gl_FragColor=vec4(c,1.); }" }));
  s.add(sky);
  const panel = (x, y, z, w, h, power, color = "#fff4e2") => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(color, power)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const win = new THREE.Group(); for (const i of [-1, 1]) for (const j of [-1, 1]) { const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 4.3), glow("#fff4e2", 8)); pane.position.set(i * 2.05, j * 2.45, 0); win.add(pane); } win.position.set(-12, 13, 13); win.lookAt(0, 0, 0); s.add(win); // the window
  panel(16, 5, 9, 3, 11, 3.2, "#e6ecff"); panel(0, 20, 0, 12, 7, 2.2); panel(4, -14, 12, 16, 4, 0.9, "#ffcf9e");
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.012, 0.1, 60).texture;
  p.dispose();
  return t;
}

/* ---- sunlight through a window with a plant in front of it, used as the lamp's slide */
export function sunslide() {
  const target = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 p; void main(){ p=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: `
    varying vec2 p; uniform float t;
    float leaf(vec2 q, vec2 at, float a, float l, float w){ q-=at; float c=cos(a), s=sin(a); q=vec2(c*q.x+s*q.y, -s*q.x+c*q.y); q.x-=l*.5; float k=clamp(q.x/l+.5,0.,1.); float half_w=w*sin(3.1416*pow(k,.8))+.0001; float d=max(abs(q.x)-l*.5, abs(q.y)-half_w); return smoothstep(.02,-.016,d); }
    void main(){
      float shade=0.;
      vec2 q=vec2((p.x-.17)/.66*1.6,(p.y-.21)/.58); // panel space: 0 to 1.6 across, 0 to 1 up
      float sway=.05*sin(t*.55)+.025*sin(t*1.27+1.);
      vec2 root=vec2(1.74,.62);
      for(int i=0;i<10;i++){ float f=float(i); float side=mod(f,2.)*2.-1.; float along=.05+f*.066; vec2 stem=root+vec2(-along,-.16*along-.32*along*along+sway*along*1.5); float a=3.1416+.42*along+side*(.62-.03*f)+sway*(.6+f*.14)+.03*sin(t*1.7+f*2.); shade=max(shade, leaf(q,stem,a,.25-.012*f,.042-.0018*f)); shade=max(shade,smoothstep(.012,.0,abs(length(q-stem)-.0))*.8); }
      vec2 r2=vec2(.62,1.08); for(int i=0;i<6;i++){ float f=float(i); float a=-1.57+(f-2.5)*.36-sway*(1.+f*.2); shade=max(shade, leaf(q,r2+vec2(cos(a),sin(a))*.03,a,.24+.04*mod(f*5.,3.),.038)*.8); }
      vec2 g=q*mat2(.985,.17,-.17,.985); float bars=max(smoothstep(.034,.012,abs(g.x-.43)), max(smoothstep(.034,.012,abs(g.x-1.32)), smoothstep(.034,.012,abs(g.y-.36))));
      float light=1.-max(shade*.72,bars*.5);
      gl_FragColor=vec4(vec3(1.,.985,.95)*light+vec3(.0,.005,.03)*(1.-light),1.);
    }` });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { texture: target.texture, draw(renderer, t) { mat.uniforms.t.value = t; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(null); } };
}

/* ---- every little light on the machine, drawn in one go, each with its own color and glow */
export class Lights {
  constructor(max = 260) {
    const geo = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); geo.rotateX(Math.PI / 2); geo.scale(1, 1, 0.6);
    this.glow = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    geo.setAttribute("glow", this.glow); geo.setAttribute("tint", this.tint);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.22 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float glow; attribute vec3 tint; varying float vGlow; varying vec3 vTint;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=glow; vTint=tint;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow; varying vec3 vTint;").replace("#include <color_fragment>", "diffuseColor.rgb=mix(vTint*.22+.015,vTint*.8,min(1.,vGlow));").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vTint*vGlow*.62;");
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const halo = new THREE.PlaneGeometry(1, 1); halo.setAttribute("glow", this.glow); halo.setAttribute("tint", this.tint);
    this.halo = new THREE.InstancedMesh(halo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "attribute float glow; attribute vec3 tint; varying vec2 q; varying vec3 c; void main(){ q=uv*2.-1.; c=tint*glow; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 q; varying vec3 c; void main(){ float d=max(0.,1.-length(q)); gl_FragColor=vec4(c*d*d*.55,1.); }" }), max);
    this.halo.count = 0; this.halo.frustumCulled = false; this.halo.renderOrder = 5; this.halo.raycast = this.mesh.raycast = () => {};
  }
  add(p, r, color = "#ffffff") { const i = this.mesh.count++; this.halo.count = this.mesh.count; this.move(i, p, r); this.paint(i, color); return i; }
  move(i, p, r) { this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(r, r, r).setPosition(p)); this.halo.setMatrixAt(i, new THREE.Matrix4().makeScale(r * 6, r * 6, 1).setPosition(p.x, p.y, p.z + r * 0.62)); this.mesh.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true; }
  paint(i, color) { const c = new THREE.Color(color); this.tint.setXYZ(i, c.r, c.g, c.b); this.tint.needsUpdate = true; }
  set(i, glow) { if (this.glow.array[i] !== glow) { this.glow.array[i] = glow; this.glow.needsUpdate = true; } }
}
