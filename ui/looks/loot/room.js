// The vault: rosy stone, a jeweled window, rugs, ledges, banners and torches.
import * as THREE from "three";
import { Build, GROUP, M, PI, TAU, ball, box, clamp, cyl, lathe, lerp, paintCanvas, rng, shadowBlob, slab, softDot, star, time, torus } from "./kit.js";
import { floorHeap } from "./chest.js";

export const WALL = -7.2, WIN = { x: -2.5, y: 5.0, w: 3.0, h: 3.5 };
const ROSE = ["#e5a9ab", "#dc9aa2", "#ecb9b4", "#d38d9c", "#e2a2a8"], MAUVE = ["#b8708f", "#ab6386", "#c57f98", "#9f5a80", "#b46b8b"];

function archPath(g, w, h, pad) { const r = w / 2 - pad; g.beginPath(); g.moveTo(pad, h - pad); g.lineTo(pad, pad + r); g.arc(w / 2, pad + r, r, PI, 0); g.lineTo(w - pad, h - pad); g.closePath(); }
const glass = () => paintCanvas(512, 680, (g, w, h) => {
  g.fillStyle = "#4a1626"; g.fillRect(0, 0, w, h); archPath(g, w, h, 12); g.save(); g.clip(); g.fillStyle = "#fff1b8"; g.fillRect(0, 0, w, h);
  const cx = w / 2, cy = 270, lead = () => { g.strokeStyle = "#5a1a24"; g.lineWidth = 9; g.stroke(); }, cols = ["#ffb52e", "#ff5a3c", "#ffd95c", "#ff3f6e", "#ffc23d", "#38cfa0", "#ffe38a", "#3da9ff"];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU; g.fillStyle = cols[i % 8]; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 700, cy + Math.sin(a) * 700); g.lineTo(cx + Math.cos(b) * 700, cy + Math.sin(b) * 700); g.closePath(); g.fill(); lead(); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; g.fillStyle = i % 2 ? "#fff0b0" : "#ffd042"; g.beginPath(); g.moveTo(cx + Math.cos(a - 0.36) * 60, cy + Math.sin(a - 0.36) * 60); g.lineTo(cx + Math.cos(a) * 172, cy + Math.sin(a) * 172); g.lineTo(cx + Math.cos(a + 0.36) * 60, cy + Math.sin(a + 0.36) * 60); g.closePath(); g.fill(); lead(); }
  g.fillStyle = "#fffbe6"; g.beginPath(); g.arc(cx, cy, 66, 0, TAU); g.fill(); lead(); g.restore(); archPath(g, w, h, 12); g.strokeStyle = "#5a1a24"; g.lineWidth = 16; g.stroke();
});
const rugArt = () => paintCanvas(1536, 896, (g, w, h) => {
  const ring = (p, c, r = 26) => { g.fillStyle = c; g.beginPath(); g.roundRect(p, p, w - p * 2, h - p * 2, r); g.fill(); };
  ring(0, "#ffc64a", 40); ring(18, "#0f3f9c", 34); ring(72, "#ffc64a", 22); ring(84, "#d81e45", 20); ring(150, "#ffc64a", 14); ring(160, "#1c57c9", 12);
  const dia = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - a, y); g.lineTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.fill(); };
  for (let i = 0; i < 25; i++) { const x = 45 + (i / 24) * (w - 90); for (const y of [45, h - 45]) dia(x, y, 15, 15, i % 2 ? "#ffc64a" : "#4fc3f7"); } for (let i = 1; i < 14; i++) { const y = 45 + (i / 14) * (h - 90); for (const x of [45, w - 45]) dia(x, y, 15, 15, i % 2 ? "#ffc64a" : "#4fc3f7"); }
  for (let i = 0; i < 17; i++) { const x = 118 + (i / 16) * (w - 236); for (const y of [118, h - 118]) { dia(x, y, 30, 20, "#ff7d95"); dia(x, y, 14, 9, "#fff0b8"); } } for (let i = 1; i < 9; i++) { const y = 118 + (i / 9) * (h - 236); for (const x of [118, w - 118]) { dia(x, y, 20, 30, "#ff7d95"); dia(x, y, 9, 14, "#fff0b8"); } }
  dia(w / 2, h / 2, 520, 262, "#1648ad"); dia(w / 2, h / 2, 440, 214, "#2f74ea"); dia(w / 2, h / 2, 200, 120, "#ffc64a"); dia(w / 2, h / 2, 176, 102, "#d81e45"); dia(w / 2, h / 2, 90, 52, "#ffc64a"); for (const [x, y] of [[270, 240], [w - 270, 240], [270, h - 240], [w - 270, h - 240]]) { dia(x, y, 66, 44, "#ffc64a"); dia(x, y, 46, 30, "#d81e45"); }
  g.globalAlpha = 0.1; for (let y = 0; y < h; y += 4) { g.fillStyle = y % 8 ? "#000" : "#fff"; g.fillRect(0, y, w, 2); }
});

export function makeRoom(scene) {
  const room = new THREE.Group(), r = rng(11); scene.add(room);
  const b = new Build(21);
  for (let z = WALL + 0.4, row = 0; z < 11; z += 1.42, row++) for (let x = -17 - r() * 1.4; x < 17;) { const w = 1.5 + r() * 1.1; b.add("stone", box(w - 0.07, 0.5, 1.35, 0.09, 1), ROSE[(r() * 5) | 0], [x + w / 2, -0.26 - r() * 0.035, z + 0.7], [0, 0, 0], 1, 0.05); x += w; }
  const hole = (x, y) => Math.abs(x - WIN.x) < WIN.w / 2 + 0.3 && y < WIN.y + 0.7 && y > WIN.y - WIN.h / 2 - 0.2 || Math.hypot(x - WIN.x, y - (WIN.y + WIN.h / 2 - WIN.w / 2)) < WIN.w / 2 + 0.3 && y > WIN.y;
  for (let y = 0, row = 0; y < 11; y += 0.92, row++) for (let x = -18 + (row % 2) * 0.9; x < 18;) { const w = 1.5 + r() * 0.7; if (!hole(x + w / 2, y + 0.46) || !hole(x + 0.2, y + 0.46) || !hole(x + w - 0.2, y + 0.46)) b.add("stone", box(w - 0.06, 0.86, 0.9, 0.12, 2), MAUVE[(r() * 5) | 0], [x + w / 2, y + 0.46, WALL - 0.45 + r() * 0.09], [0, 0, 0], 1, 0.05); x += w; }
  b.add("paint", box(40, 14, 0.2, 0.01), "#7c3344", [0, 5, WALL - 0.75]);
  const cy = WIN.y + WIN.h / 2 - WIN.w / 2; for (let i = 0; i < 11; i++) { const a = (i / 10) * PI, R = WIN.w / 2 + 0.2; b.add("stone", box(0.52, 0.58, 0.55, 0.1, 2), i === 5 ? "#ffd27a" : "#f7cdbd", [WIN.x + Math.cos(a) * R, cy + Math.sin(a) * R, WALL + 0.18], [0, 0, a - PI / 2 + PI / 2]); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add("stone", box(0.56, 0.64, 0.55, 0.1, 2), "#f7cdbd", [WIN.x + s * (WIN.w / 2 + 0.2), cy - 0.45 - i * 0.68, WALL + 0.18]);
  b.add("stone", box(WIN.w + 1.4, 0.34, 0.9, 0.1, 2), "#ffd9b8", [WIN.x, WIN.y - WIN.h / 2 - 0.18, WALL + 0.32]);
  for (const x of [-15.2, 14.9]) { b.add("stone", cyl(0.85, 0.95, 10, 20), "#eaa594", [x, 5, WALL + 0.6]); for (const y of [0.3, 3.2, 6.1]) b.add("metal", torus(0.93, 0.13, 8, 30), "#ffc02e", [x, y, WALL + 0.6], [PI / 2, 0, 0]); }
  b.shade((v, k) => (k !== "stone" ? 1 : v.y > 0.05 ? 0.78 + 0.3 * clamp(v.y / 7) : 1 - 0.3 * clamp((-4.4 - v.z) / 2.6)));
  room.add(b.group(M, { cast: false }));

  const win = new THREE.Mesh(new THREE.ShapeGeometry(arch(WIN.w, WIN.h), 24), new THREE.MeshBasicMaterial({ map: glass(), color: new THREE.Color(2.1, 1.95, 1.75) })); const uv = win.geometry.attributes.uv, wp = win.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, wp.getX(i) / WIN.w + 0.5, wp.getY(i) / WIN.h + 0.5); win.position.set(WIN.x, WIN.y, WALL + 0.16); room.add(win);

  // the dais your two chests stand on
  const d = new Build(31); const step = (x0, x1, z0, z1, y0, y1, cols, len = 1.5) => { const nx = Math.max(1, Math.round((x1 - x0) / len)), dx = (x1 - x0) / nx; for (let i = 0; i < nx; i++) d.add("stone", box(dx - 0.05, y1 - y0, z1 - z0, 0.1, 2), cols[(r() * cols.length) | 0], [x0 + dx * (i + 0.5), (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, 0], 1, 0.04); };
  step(-13.4, -0.35, -7, -1.35, 0, 0.3, ["#f0bfb6", "#e8b0ac", "#f6cbbf"]); step(-13.4, -0.75, -7, -1.85, 0.3, 0.6, ["#ffdccb", "#f8cfc2", "#ffe4d4"]); d.shade((v) => 0.8 + 0.2 * clamp(v.y / 0.3)); room.add(d.group(M));

  const rug = new THREE.Group(); { const g = new THREE.PlaneGeometry(9.1, 5.1, 70, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), e = Math.max(Math.abs(x) / 4.55, Math.abs(y) / 2.55); p.setZ(i, 0.05 + 0.03 * Math.sin(x * 1.9 + y) * Math.sin(y * 2.3) + (e > 0.97 ? -0.03 : 0)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: rugArt(), roughness: 1 })); m.rotation.x = -PI / 2; m.receiveShadow = true; rug.add(m);
    const f = new Build(); for (const s of [-1, 1]) for (let i = 0; i < 34; i++) f.add("cloth", box(0.07, 0.035, 0.34, 0.015), i % 2 ? "#ffd766" : "#f5b53a", [s * 4.68, 0.03, (i / 33 - 0.5) * 4.9], [0, PI / 2 + (r() - 0.5) * 0.3, 0]); rug.add(f.group(M, { cast: false })); const sh = shadowBlob(10.6, 6.6, 0.45); sh.position.y = 0.006; rug.add(sh); }
  room.add(rug);

  for (const [x, z, w, dd, h, n, s] of [[-12.7, -5.5, 5.6, 3.4, 2.3, 330, 3], [-13.2, -0.4, 3.4, 2.6, 1.1, 90, 5], [13.4, -0.9, 3, 2.6, 1.0, 80, 6]]) { const g = floorHeap(w, dd, h, n, 10, s); g.position.set(x, x < 0 && z < -2 ? 0.6 : 0, z); room.add(g); }

  // sun through colored glass: a patch on the floor, and rays full of dust
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: win.material.map }, uTime: time }, vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform sampler2D map;uniform float uTime;varying vec2 q;void main(){vec3 c=vec3(0.);for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*.02;c+=texture2D(map,q+o,2.5).rgb;}c/=9.;vec2 e=smoothstep(vec2(0.),vec2(.14),q)*smoothstep(vec2(1.),vec2(.86),q);float top=1.-smoothstep(.42,.5,length((q-vec2(.5,.66))*vec2(1.,.75))*step(.66,q.y));gl_FragColor=vec4(c*c*e.x*e.y*top*(1.15+.05*sin(uTime*.8)),1.);}" }));
  { const g = patch.geometry, p = g.attributes.position, P = [[-3.6, 0.15, -1.0], [0.3, 0.15, -1.2], [-1.9, 0.15, 4.8], [2.6, 0.15, 4.4]]; for (let i = 0; i < 4; i++) p.setXYZ(i, ...P[i]); g.computeBoundingSphere(); patch.renderOrder = 2; patch.frustumCulled = false; } room.add(patch);
  const rays = new THREE.Group(); for (let i = 0; i < 5; i++) { const g = new THREE.BufferGeometry(), a = i / 5, x0 = WIN.x - WIN.w * 0.45 + a * WIN.w * 0.74, w0 = WIN.w * 0.2, top = WIN.y + 1.5 - Math.abs(a - 0.4) * 1.2, x1 = lerp(-0.8, 4, a), z1 = 2.4; g.setAttribute("position", new THREE.Float32BufferAttribute([x0, top, WALL + 0.3, x0 + w0, top, WALL + 0.3, x1, 0, z1, x1 + 1.3, 0, z1], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 2, 1, 1, 2, 3]);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, c: { value: new THREE.Color(["#ffd27a", "#ffb08a", "#ffe6a0", "#ffd27a", "#ffc4a0"][i]) }, n: { value: i } }, vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform vec3 c;uniform float uTime,n;varying vec2 q;void main(){float e=sin(q.x*3.1416);e*=e;float k=e*smoothstep(0.,.5,q.y)*(.16+.05*sin(uTime*.5+n*1.7));gl_FragColor=vec4(c*k,1.);}" })); m.renderOrder = 8; m.frustumCulled = false; rays.add(m); } room.add(rays);
  return { room, rug, win, rays };
}
function arch(w, h) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, -h / 2); s.lineTo(r, -h / 2); s.lineTo(r, h / 2 - r); s.absarc(0, h / 2 - r, r, 0, PI, false); s.closePath(); return s; }

/* ---- a stone ledge, a runner and a banner for each group */

export function makeLedge(group, width, name) {
  const g = new THREE.Group(), r = rng(name.length * 7 + 3), color = new THREE.Color(GROUP[group.color] ?? GROUP.gold), H = 1.35, D = 2.5, b = new Build(41), cols = ["#efb6b0", "#e5a5a6", "#f6c5ba"];
  for (let j = 0; j < 2; j++) { const n = Math.max(1, Math.round(width / 1.25) + (j % 2)), dx = width / n; for (let i = 0; i < n; i++) b.add("stone", box(dx - 0.05, 0.56, D, 0.1, 2), cols[(r() * 3) | 0], [-width / 2 + dx * (i + 0.5), 0.3 + j * 0.58, -D / 2], [0, 0, 0], 1, 0.05); }
  const n = Math.max(1, Math.round(width / 1.7)), dx = (width + 0.24) / n; for (let i = 0; i < n; i++) b.add("stone", box(dx - 0.04, 0.26, D + 0.2, 0.09, 2), "#ffe0d0", [-width / 2 - 0.12 + dx * (i + 0.5), H - 0.11, -D / 2 + 0.06], [0, 0, 0], 1, 0.03);
  b.shade((v) => 0.72 + 0.28 * clamp(v.y / 1.1)); g.add(b.group(M));
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }), trim = new Build();
  const run = new THREE.Mesh(runner(width - 0.5, H), cloth); run.receiveShadow = run.castShadow = true; g.add(run);
  const nT = Math.round((width - 0.5) / 0.3); for (let i = 0; i <= nT; i++) trim.add("metal", ball(0.075, 10, 8), "#ffc02e", [(i / nT - 0.5) * (width - 0.62), 0.33 + (i % 2 ? 0.03 : -0.05), 0.24]); trim.add("metal", box(width - 0.5, 0.075, 0.06, 0.03), "#ffd24d", [0, 0.44, 0.23]).add("metal", box(width - 0.5, 0.06, 0.05, 0.02), "#ffd24d", [0, 1.02, 0.235]); g.add(trim.group(M));

  const bw = Math.min(3.3, Math.max(2.35, width * 0.4)), bh = 2.5, tex = paintCanvas(660, 500, () => {}), art = { name: "", color: "" };
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh, 14, 8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.5, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.16 })), home = banner.geometry.attributes.position.array.slice(); banner.castShadow = true;
  const pole = new Build(); pole.add("wood", cyl(0.075, 0.075, bw + 0.5, 12), "#b9672e", [0, bh / 2, 0.02], [0, 0, PI / 2]); for (const s of [-1, 1]) pole.add("metal", ball(0.16, 14, 10), "#ffc02e", [s * (bw / 2 + 0.28), bh / 2, 0.02]).add("metal", torus(0.12, 0.03, 8, 18), "#ffc02e", [s * bw * 0.36, bh / 2, 0.02], [0, PI / 2, 0]);
  const flag = new THREE.Group(); flag.add(banner, pole.group(M)); g.add(flag);
  const paint = (text, col) => { art.name = text; art.color = col; const c = tex.image, x = c.getContext("2d"), w = c.width, h = c.height, main = GROUP[col] ?? GROUP.gold, dark = "#" + new THREE.Color(main).multiplyScalar(0.62).getHexString(); x.clearRect(0, 0, w, h);
    const cut = (p) => { x.beginPath(); x.moveTo(p, 0); x.lineTo(w - p, 0); x.lineTo(w - p, h - 78 - p * 0.6); x.lineTo(w * 0.75, h - p * 1.4 - 34); x.lineTo(w / 2, h - p * 1.5); x.lineTo(w / 4, h - p * 1.4 - 34); x.lineTo(p, h - 78 - p * 0.6); x.closePath(); };
    cut(4); x.fillStyle = "#ffc64a"; x.fill(); cut(26); x.fillStyle = dark; x.fill(); cut(40); x.fillStyle = main; x.fill(); x.fillStyle = "#ffe08a"; for (const s of [-1, 1]) { x.save(); x.translate(w / 2 + s * w * 0.32, 386); x.rotate(PI / 4); x.fillRect(-13, -13, 26, 26); x.restore(); }
    const words = text.split(" "), lines = words.length > 1 && text.length > 7 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [text]; let size = lines.length > 1 ? 138 : 168; const f = () => (x.font = `${size}px Lilita`); f(); while (size > 40 && Math.max(...lines.map((l) => x.measureText(l).width)) > w - 130) { size -= 4; f(); }
    x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; lines.forEach((l, i) => { const y = h * 0.44 + (i - (lines.length - 1) / 2) * size * 0.98; x.strokeStyle = "#4b1528"; x.lineWidth = 24; x.strokeText(l, w / 2, y + 5); x.fillStyle = "#fff8e4"; x.fillText(l, w / 2, y); }); tex.needsUpdate = true; };
  return { group: g, H, flag, bh, cloth, paint, art, drop: 1, wind: 0, tex,
    step(t, off) { const p = banner.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = home[i * 3], y = home[i * 3 + 1], k = (0.5 - y / bh); p.setZ(i, k * 0.16 * Math.sin(x * 2.1 + t * 1.5 + off) + k * k * 0.1 * Math.sin(t * 1.1 + off * 2) + k * this.wind * 0.6); p.setY(i, bh / 2 - (bh / 2 - y) * this.drop); } p.needsUpdate = true; banner.geometry.computeVertexNormals(); } };
}
function runner(w, H) { const g = new THREE.PlaneGeometry(w, 2.9, 40, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = 1.45 - p.getY(i), x = p.getX(i), flat = 2.1; let y, z; if (s < flat) { y = H + 0.045; z = -flat + 0.16 + s; } else { const q = s - flat; y = H + 0.045 - q - 0.0; z = 0.2 + 0.03 * Math.sin(x * 4.2) * clamp(q); } p.setXYZ(i, x, Math.min(y, H + 0.045), z); } g.computeVertexNormals(); return g; }

/* ---- torches: a gold stand with a cartoon flame */

const FLAME = { vertexShader: `uniform float k;varying vec2 q;void main(){q=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));c.xy+=position.xy*s;gl_Position=projectionMatrix*c;}`,
  fragmentShader: `uniform float uTime,k,n;varying vec2 q;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=vec2(q.x*2.-1.,q.y);float t=uTime*2.2+n;p.x+=(ns(vec2(p.y*2.6-t*1.5,n))-.5)*.85*p.y;float y=p.y/max(k,.02);float w=.62*pow(max(0.,1.-y),.75)*smoothstep(-.02,.2,y);float d=w-abs(p.x)-(ns(vec2(p.x*3.,p.y*4.-t*2.4))-.4)*.26*y;
  float a=smoothstep(0.,.03,d);if(a<.01)discard;vec3 c=mix(vec3(1.3,.2,.02),vec3(1.5,.62,.04),smoothstep(.1,.16,d));c=mix(c,vec3(1.8,1.4,.5),smoothstep(.26,.32,d));gl_FragColor=vec4(c,a);}` };
export function makeTorch(seed) {
  const g = new THREE.Group(), b = new Build(); b.add("metal", lathe([[0.001, 0], [0.26, 0], [0.27, 0.07], [0.1, 0.14], [0.065, 0.3], [0.06, 1.12], [0.11, 1.2], [0.27, 1.42], [0.3, 1.52], [0.24, 1.52], [0.001, 1.36]], 20), "#ffb52e").add("metal", torus(0.075, 0.04, 8, 16), "#ffe08a", [0, 0.72, 0], [PI / 2, 0, 0]).add("paint", ball(0.2, 12, 8), "#4a1a1a", [0, 1.44, 0], [0, 0, 0], [1, 0.4, 1]); g.add(b.group(M));
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ ...FLAME, transparent: true, depthWrite: false, uniforms: { uTime: time, k: { value: 1 }, n: { value: seed * 7.3 } } })); fire.scale.set(0.95, 1.35, 1); fire.position.y = 1.42; fire.renderOrder = 6; g.add(fire);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color: "#ff8a2a", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); halo.scale.setScalar(3.4); halo.position.set(0, 1.9, -0.1); g.add(halo);
  return { group: g, lit: 1, step(t) { fire.material.uniforms.k.value = this.lit; fire.visible = this.lit > 0.03; halo.material.opacity = this.lit * (0.3 + 0.04 * Math.sin(t * 9 + seed * 3)); } };
}
