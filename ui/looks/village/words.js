// Words and buttons. The board is a real painted plank in the scene; the text on it is real HTML, so it stays sharp and works with a keyboard.
import { THREE, Kit, RoundedBoxGeometry, clay, Spring, chance } from "./kit.js";
import { height } from "./land.js";

const PAINT = { wood: [0x5b2c3a, 0.55], amber: [0xffb021, 0.62], paper: [0xfff1d6, 0.42], plain: null };
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), v = new THREE.Vector3(), PITCH = Math.PI / 6;
export const RISE = 2.3; // how far above the ground the camera looks

export class Words {
  constructor(ctx) { this.ctx = ctx; this.root = document.getElementById("words"); this.items = []; this.W = this.H = 1; this.out = false; }
  resize(W, H, camera) { this.W = W; this.H = H; this.k = (2 * Math.tan((camera.fov * Math.PI) / 360)) / H; for (const s of this.items) { s.size?.(); s.px = null; } }
  unit(at) { return (58 - (at.y - RISE) * Math.sin(PITCH) - at.z * Math.cos(PITCH)) * this.k; } // how big one pixel is, out there
  sign(o) { const s = new Sign(this, o); this.items.push(s); return s; }
  // an unseen button over a thing in the scene
  hit(o) { const s = new Hit(this, o); this.items.push(s); return s; }
  drop(s) { s.gone(); this.items = this.items.filter((one) => one !== s); }
  frame(dt, camera) { for (const s of this.items) s.frame(dt, camera); }
  // boards that end up behind another one shouldn't show their words through it
  hush() { const top = this.items.filter((s) => s.above && s.wanted), boxes = top.map((s) => s.box()); for (const s of this.items) { if (!s.board || s.above) continue; const b = s.box(); s.el.classList.toggle("under", boxes.some((a) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])); } }
}

class Pin {
  put(camera, at) { v.copy(at).project(camera); const x = Math.round((v.x * 0.5 + 0.5) * this.words.W * 10) / 10, y = Math.round((-v.y * 0.5 + 0.5) * this.words.H * 10) / 10, s = Math.round(this.zoom * 200) / 200, key = `${x},${y},${s}`; if (key === this.px) return; this.px = key; this.x = x; this.y = y; this.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`; }
}

// "Old school projects" sits better on a parcel as two even lines
function twoLines(text) { const w = text.split(" "); let best = text, len = 1e9; if (text.length > 8) for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), m = Math.max(a.length, b.length); if (m < len) { len = m; best = `${a}\n${b}`; } } return best; }

class Sign extends Pin {
  constructor(words, { at, text = "", sub = "", kind = "wood", color = null, click = null, posts = true, gate = null, snow = true, label = "", rope = false, above = false, on = true, cls = "", wide = 0 }) {
    super(); Object.assign(this, { words, at: at.clone(), kind, posts, gate, snow, rope, above, zoom: 1, shown: new Spring(0, 210, 17), press: new Spring(0, 420, 20), lift: new Spring(0, 260, 16), wide }); this.wanted = on;
    const el = (this.el = document.createElement(click ? "button" : "div")); el.className = `sign ${kind} ${click ? "push" : ""} ${cls}`; if (click) { el.type = "button"; el.addEventListener("click", (e) => { this.press.kick(9); click(e); }); el.addEventListener("pointerenter", () => { this.lift.to = 1; }); el.addEventListener("pointerleave", () => { this.lift.to = this.press.to = 0; }); el.addEventListener("pointerdown", () => { this.press.to = 0.6; }); el.addEventListener("pointerup", () => { this.press.to = 0; }); el.addEventListener("focus", () => { this.lift.to = 1; }); el.addEventListener("blur", () => { this.lift.to = 0; }); }
    if (label) el.setAttribute("aria-label", label); this.t = document.createElement("span"); this.s = document.createElement("small"); el.append(this.t, this.s); words.root.append(el); this.color = color;
    if (PAINT[kind] || color) { this.group = new THREE.Group(); this.group.rotation.x = -PITCH; this.face = new THREE.Group(); this.face.rotation.x = -PITCH; words.ctx.scene.add(this.group, this.face); this.mat = clay({ cover: 0, glow: 1 }); }
    this.say(text, sub);
  }
  say(text, sub = this.s.textContent) { if (this.kind === "paper" && this.el.classList.contains("tag") && !this.el.classList.contains("push")) text = twoLines(text); if (this.t.textContent === text && this.s.textContent === sub && this.board) return; this.t.textContent = text; this.s.textContent = sub; this.s.hidden = !sub; this.size(); }
  paint(color) { this.color = color; this.made = ""; this.size(); }
  size() {
    const w = this.el.offsetWidth, h = this.el.offsetHeight; this.w = w; this.h = h; if (!this.group || !w || !this.words.k) return; const u = this.words.unit(this.at), W = w * u, H = h * u, key = `${W.toFixed(2)},${H.toFixed(2)}`; if (key === this.made) return; this.made = key;
    this.group.clear(); this.face.clear(); this.board?.geometry.dispose(); const k = new Kit(), [paint, glow] = this.color ? [this.color, 0.55] : PAINT[this.kind], push = this.el.classList.contains("push"), r = chance(Math.round(W * 100)), thin = this.kind === "paper" ? 0.07 : push ? 0.24 : 0.15;
    k.add(new RoundedBoxGeometry(W, H, thin, 2, Math.min(thin * 0.45, H * 0.2)), paint, [0, 0, 0], [0, 0, 0], [1, 1, 1], glow);
    if (push) k.add(new RoundedBoxGeometry(W + 0.12, H + 0.12, thin * 0.7, 2, 0.06), 0xb4491f, [0, -0.03, -0.09], [0, 0, 0], [1, 1, 1], 0.35);
    if (this.snow) for (let x = -W / 2 + 0.06; x < W / 2 - 0.08; ) { const s = r(0.12, 0.24); k.ball(1, 0xe9f4ff, x + s * 0.7, H / 2 + 0.05, -0.05, { size: [s, r(0.07, 0.13), 0.13], seg: 1, glow: 0.25 }); x += s * 1.25; }
    this.board = k.mesh(this.mat, false); this.face.add(this.board); if (this.posts || this.gate) { const c = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.12), GHOST); c.castShadow = true; this.group.add(c); }
    if (this.posts) { const p = new Kit(), c = Math.cos(PITCH), low = height(this.at.x, this.at.z) - 0.2, len = Math.max(0.1, this.at.y - low); for (const q of W > 1.2 ? [-W * 0.32, W * 0.32] : [0]) p.box(0.11, len, 0.09, 0x6d4238, q, -len / 2, 0, { r: 0.02 }); const m = p.mesh(this.mat); m.rotation.x = PITCH; m.position.z = -0.12; this.group.add(m); }
    if (this.gate) { const p = new Kit(), c = Math.cos(PITCH); for (const [gx, gz] of this.gate) { const low = height(gx, gz) - 0.2, len = this.at.y + 0.1 - low; p.box(0.17, len, 0.17, 0x6d4238, gx - this.at.x, -len / 2, 0, { r: 0.03 }).ball(0.13, 0xe9f4ff, gx - this.at.x, 0.08, 0, { seg: 1 }); } const m = p.mesh(this.mat); m.rotation.x = PITCH; m.position.z = -0.16; this.group.add(m); }
    if (this.rope) { const p = new Kit(); for (const q of [-W * 0.4, W * 0.4]) p.box(0.035, 14, 0.035, 0xe8c79a, q, 7 + H / 2 - 0.05, -0.04, { r: 0 }); this.group.add(p.mesh(this.mat, false)); }
  }
  box() { const w = this.w / 2, h = this.h / 2; return [this.x - w, this.y - h, this.x + w, this.y + h]; }
  frame(dt, camera) {
    this.shown.to = this.wanted && this.words.out ? 1 : 0; const s = this.shown.tick(dt), off = s < 0.03 && !this.shown.to; if (off !== this.off) { this.off = off; this.el.style.visibility = off ? "hidden" : "visible"; } if (off) { if (this.group) this.group.visible = this.face.visible = false; return; }
    this.lift.tick(dt); this.press.tick(dt); this.zoom = Math.max(0.01, s) * (1 + this.lift.at * 0.05 - this.press.at * 0.09); const p = q.copy(this.at); if (this.rope) p.y += (1 - s) * 9; if (this.above && this.wanted) this.settle = (this.settle ?? 0) + 1; else this.settle = 0; if (this.settle && this.settle < 64 && this.settle % 4 === 0) this.words.hush();
    if (this.group) { this.group.visible = this.face.visible = true; if (this.rope) this.zoom = 1; this.group.position.copy(p); this.group.scale.setScalar(this.zoom);
      const far = v.copy(camera.position).sub(p).length(), pull = this.rope ? 6 : this.kind === "wood" || this.kind === "amber" ? 4.6 : 2.6; this.face.position.copy(p).addScaledVector(v, pull / far); this.face.scale.setScalar(this.zoom * (1 - pull / far)); } // same place on screen, but nothing nearby can cover the words
    this.put(camera, p);
  }
  gone() { this.el.remove(); if (this.group) this.words.ctx.scene.remove(this.group, this.face); }
}
const q = new THREE.Vector3();

class Hit extends Pin {
  constructor(words, { at, w, h, label, enter, leave, click, tag = "button", cls = "" }) {
    super(); Object.assign(this, { words, at: at.isVector3 ? at.clone() : at, ww: w, hh: h, zoom: 1, on: true }); const el = (this.el = document.createElement(tag)); if (tag === "button") el.type = "button"; el.className = `hit ${cls}`; el.setAttribute("aria-label", label);
    el.addEventListener("pointerenter", () => enter?.()); el.addEventListener("pointerleave", () => leave?.()); el.addEventListener("focus", () => el.matches(":focus-visible") && enter?.()); el.addEventListener("blur", () => leave?.()); if (click) el.addEventListener("click", click); words.root.append(el); this.size();
  }
  size() { if (!this.words.k) return; const u = this.words.unit(this.at); this.el.style.width = `${Math.round(this.ww / u)}px`; this.el.style.height = `${Math.round(this.hh / u)}px`; }
  frame(dt, camera) { const show = this.on && this.words.out; if (show !== this.vis) { this.vis = show; this.el.style.visibility = show ? "visible" : "hidden"; } if (show) this.put(camera, this.at); }
  gone() { this.el.remove(); }
}
