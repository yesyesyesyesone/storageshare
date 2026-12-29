// The words and buttons. Each one is pinned to a spot in the room and follows it on screen.
import * as THREE from "three";
const root = document.querySelector("#ui"), V = new THREE.Vector3(), pins = new Set();
export const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export const button = (cls, text, go) => { const b = el("button", cls, text); b.type = "button"; b.onclick = go; return b; };
export const say = (text) => { document.querySelector("#say").textContent = text; };
// where: a function that fills in a 3D spot. ax, ay: which part of the element sits on it (0 to 1).
export function pin(e, where, { ax = 0.5, ay = 0, dy = 0, edge = 8, parent = root } = {}) { const p = { e, where, ax, ay, dy, edge, x: NaN, y: NaN, w: 0, h: 0 }; e.classList.add("pin"); parent.append(e); pins.add(p); p.measure = () => { p.w = e.offsetWidth; p.h = e.offsetHeight; }; p.measure(); sizer.observe(e); byEl.set(e, p); p.off = () => { pins.delete(p); sizer.unobserve(e); e.remove(); }; return p; }
const byEl = new Map(), sizer = new ResizeObserver((list) => { for (const l of list) byEl.get(l.target)?.measure(); });
export function follow(camera, W, H) { for (const p of pins) { if (p.e.hidden) continue; p.where(V); V.project(camera); let x = (V.x * 0.5 + 0.5) * W - p.w * p.ax, y = (-V.y * 0.5 + 0.5) * H - p.h * p.ay + p.dy; if (p.edge !== null) { x = Math.min(W - p.w - p.edge, Math.max(p.edge, x)); y = Math.min(H - p.h - p.edge, Math.max(p.edge, y)); } if (!(Math.abs(x - p.x) < 0.15 && Math.abs(y - p.y) < 0.15)) { p.x = x; p.y = y; p.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } } }
export function float(text, spot, cls = "") { const outer = el("div", "float " + cls), inner = el("b", "", text); outer.append(inner); const p = pin(outer, (v) => v.copy(spot), { ay: 1 }); inner.addEventListener("animationend", () => p.off()); setTimeout(p.off, 4000); }
export const layer = root;
