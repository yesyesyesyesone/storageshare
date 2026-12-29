// The split-flap board. Every letter is a real pair of flaps hinged in the middle, turned on the graphics card.
import * as THREE from "three";
import { INK, Parts, calm } from "./kit.js";

const SIDE = 16, CELL = 128; // the letters live in a 16 by 16 sheet
class Letters {
  constructor() {
    this.canvas = document.createElement("canvas"); this.canvas.width = this.canvas.height = SIDE * CELL; this.pen = this.canvas.getContext("2d"); this.map = new Map();
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.anisotropy = 8; this.texture.flipY = false;
    for (const c of " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.,%-") this.of(c);
  }
  of(c) {
    if (this.map.has(c)) return this.map.get(c); const i = this.map.size; if (i >= SIDE * SIDE) return 0; this.map.set(c, i);
    const p = this.pen, x = (i % SIDE) * CELL, y = Math.floor(i / SIDE) * CELL; p.fillStyle = "#fff"; p.textAlign = "center"; p.textBaseline = "alphabetic"; let size = 104; do p.font = `700 ${size}px "Schibsted Grotesk", system-ui, sans-serif`; while (p.measureText(c).width > CELL * 0.8 && (size -= 4));
    p.save(); p.beginPath(); p.rect(x, y, CELL, CELL); p.clip(); p.fillText(c, x + CELL / 2, y + CELL * 0.75); p.restore(); this.texture.needsUpdate = true; return i;
  }
}

export class Board {
  constructor(cols, rows, cw, ch, gap = 0.12) {
    this.cols = cols; this.rows = rows; this.letters = new Letters(); this.group = new THREE.Group(); this.w = cols * cw; this.h = rows * ch + (rows - 1) * gap;
    const n = cols * rows; this.cells = Array.from({ length: n }, () => ({ a: 0, b: 0, t: 1, left: [], wait: 0, want: " " })); this.moving = new Set();
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n * 3;
    const at = new Float32Array(n * 9), half = new Float32Array(n * 3); this.flip = new THREE.InstancedBufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage); this.ink = new THREE.InstancedBufferAttribute(new Float32Array(n * 9), 3); this.back = new THREE.InstancedBufferAttribute(new Float32Array(n * 9), 3);
    const inkColor = new THREE.Color(INK.cream), backColor = new THREE.Color("#152a52");
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const j = i * 3 + k, c = i % cols, r = Math.floor(i / cols); at.set([(c + 0.5) * cw - this.w / 2, this.h / 2 - (r + 0.5) * ch - r * gap, 0.02], j * 3); half[j] = k; inkColor.toArray(this.ink.array, j * 3); backColor.toArray(this.back.array, j * 3); this.flip.array[j * 3 + 2] = 1; }
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 3)); g.setAttribute("aHalf", new THREE.InstancedBufferAttribute(half, 1)); g.setAttribute("aFlip", this.flip); g.setAttribute("aInk", this.ink); g.setAttribute("aBack", this.back);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { sheet: { value: this.letters.texture }, size: { value: new THREE.Vector2(cw, ch) } },
      vertexShader: `attribute vec3 aAt, aFlip, aInk, aBack; attribute float aHalf; uniform vec2 size; varying vec2 vUv, vCell; varying vec3 vInk, vBack; varying float vShade;
        void main(){ float w = size.x * 0.93, h = size.y * 0.485, y = position.y, th = aFlip.z * 3.14159265; vec3 p; float glyph; vShade = 1.0;
          if (aHalf < 0.5) { p = vec3(position.x * w, y * h + 0.006, 0.0); glyph = aFlip.y; vCell.y = 0.5 + 0.5 * y; vShade = 0.72 + 0.28 * min(1.0, aFlip.z * 1.6); }
          else if (aHalf < 1.5) { p = vec3(position.x * w, -y * h - 0.006, 0.0); glyph = aFlip.x; vCell.y = 0.5 - 0.5 * y; vShade = 1.0 - 0.45 * smoothstep(0.35, 1.0, aFlip.z) * step(aFlip.z, 0.999); }
          else { p = vec3(position.x * w, cos(th) * (y * h + 0.006), sin(th) * y * h * 0.9 + 0.012); if (th < 1.5708) { glyph = aFlip.x; vCell.y = 0.5 + 0.5 * y; vShade = 1.0 - 0.35 * sin(th); } else { glyph = aFlip.y; vCell.y = 0.5 - 0.5 * y; vShade = 1.0 + 0.45 * sin(th); } }
          vCell.x = position.x + 0.5; vec2 cell = vec2(mod(glyph + 0.5, 16.0) - 0.5, floor((glyph + 0.5) / 16.0)); vec2 q = vec2(0.5 + (vCell.x - 0.5) * 0.80, 1.0 - vCell.y); vUv = (cell + q) / 16.0; vInk = aInk; vBack = aBack;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt + p, 1.0); }`,
      fragmentShader: `uniform sampler2D sheet; varying vec2 vUv, vCell; varying vec3 vInk, vBack; varying float vShade;
        void main(){ float a = texture2D(sheet, vUv).a; float d = abs(vCell.y - 0.5); vec3 base = vBack * (vCell.y > 0.5 ? 1.0 + (vCell.y - 0.5) * 1.1 : 0.86 - (0.5 - vCell.y) * 0.3);
          float edge = smoothstep(0.0, 0.06, vCell.x) * smoothstep(1.0, 0.94, vCell.x); base *= mix(0.6, 1.0, edge); if (d < 0.09 && (vCell.x < 0.055 || vCell.x > 0.945)) discard;
          vec3 c = mix(base, vInk * (vCell.y > 0.5 ? 1.0 : 0.9), a) * vShade; c *= mix(0.62, 1.0, smoothstep(0.004, 0.016, d)); gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.group.add(this.mesh);
    const f = new Parts(), W = this.w + 0.5, H = this.h + 0.5; f.box(W, H, 0.5, INK.night, [0, 0, -0.29], { r: 0.12 });
    for (const [w, h, x, y] of [[W + 0.3, 0.26, 0, H / 2], [W + 0.3, 0.26, 0, -H / 2], [0.26, H + 0.3, -W / 2, 0], [0.26, H + 0.3, W / 2, 0]]) f.box(w, h, 0.72, INK.yellow, [x, y, -0.2], { r: 0.1 });
    this.frame = f.mesh(); this.group.add(this.frame);
  }
  paint(row, from, to, ink, back) { const c = new THREE.Color(); for (let x = from; x < to; x++) for (let k = 0; k < 3; k++) { const j = ((row * this.cols + x) * 3 + k) * 3; if (ink) c.set(ink).toArray(this.ink.array, j); if (back) c.set(back).toArray(this.back.array, j); } this.ink.needsUpdate = this.back.needsUpdate = true; }
  write(row, text, { from = 0, wide = this.cols - from, right = false, wait = 0 } = {}) { // flips only the letters that changed, left to right
    let t = [...text]; if (t.length > wide) t = [...t.slice(0, wide - 1), "."]; const pad = Array(wide - t.length).fill(" "); t = right ? [...pad, ...t] : [...t, ...pad];
    t.forEach((c, x) => {
      const cell = this.cells[row * this.cols + from + x]; if (cell.want === c) return; cell.want = c; const goal = this.letters.of(c);
      if (calm) { cell.a = cell.b = goal; cell.t = 1; cell.left = []; this.put(row * this.cols + from + x); return; }
      const now = cell.b, many = 68, steps = 3 + Math.floor(Math.random() * 3) + Math.min(5, Math.abs(goal - now) / 9 | 0); cell.left = []; for (let i = steps; i > 0; i--) cell.left.push(((goal - i) % many + many) % many || 1); cell.left.push(goal);
      cell.wait = wait + x * 0.022 + Math.random() * 0.02; this.moving.add(row * this.cols + from + x);
    });
  }
  stir(row, times = 1) { // the whole row spins round and lands back where it was
    if (calm) return; for (let x = 1; x < this.cols; x++) { const i = row * this.cols + x, c = this.cells[i]; if (c.want === " " || c.left.length) continue; const goal = this.letters.of(c.want), n = 5 * times + Math.floor(Math.random() * 4); for (let k = n; k > 0; k--) c.left.push(1 + (goal * 7 + k * 11 + x * 3) % 66); c.left.push(goal); c.wait = x * 0.02; this.moving.add(i); }
  }
  put(i) { const c = this.cells[i], f = this.flip.array; for (let k = 0; k < 3; k++) { const j = (i * 3 + k) * 3; f[j] = c.a; f[j + 1] = c.b; f[j + 2] = c.t; } this.flip.needsUpdate = true; }
  get busy() { return this.moving.size; }
  step(dt) {
    for (const i of this.moving) {
      const c = this.cells[i]; if (c.wait > 0) { c.wait -= dt; continue; }
      if (c.t >= 1) { if (!c.left.length) { this.moving.delete(i); continue; } c.a = c.b; c.b = c.left.shift(); c.t = 0; }
      c.t = Math.min(1, c.t + dt / (c.left.length ? 0.062 : 0.13)); const keep = c.t; c.t = c.left.length ? keep : keep * keep * (2 - keep); this.put(i); c.t = keep;
    }
  }
}
