// Your computer's face, drawn in big square dots.
import * as THREE from "three";
const W = 42, H = 26, INK = "#174a63", GLOW = "#fff1c9", BLUSH = "#ff8f8a";
export function makeFace() {
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), texture = new THREE.CanvasTexture(c); texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.LinearFilter; texture.generateMipmaps = false; texture.colorSpace = THREE.SRGBColorSpace;
  let ex = 0, ey = 0, blink = 2, was = "";
  const dot = (x, y, w = 1, h = 1, col = GLOW) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const pic = (x, y, rows, col) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "#") dot(x + i, y + j, 1, 1, col); }));
  function draw(kind, lx, ly, t, dt) {
    ex += (lx * 4 - ex) * Math.min(1, dt * 9); ey += (ly * 2.4 - ey) * Math.min(1, dt * 9); if ((blink -= dt) < -0.12) blink = 1.5 + Math.random() * 3.5;
    const x = Math.round(ex), y = Math.round(ey), shut = blink < 0, sweat = Math.floor(t * 5) % 14, beat = Math.floor(t * 4) % 2, stamp = [kind, x, y, shut, kind === "worry" ? sweat : 0, kind === "love" ? beat : 0].join(); if (stamp === was) return; was = stamp;
    dot(0, 0, W, H, INK); g.fillStyle = "#1d5672"; for (let j = 0; j < H; j += 2) g.fillRect(0, j, W, 1);
    const L = 9 + x, R = 27 + x, Y = 7 + y;
    if (kind === "love") { const h = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]; pic(L - 1, Y + beat, h, "#ff7f8f"); pic(R - 1, Y + beat, h, "#ff7f8f"); }
    else if (kind === "happy") { const a = ["..##..", ".#..#.", "#....#"]; pic(L, Y + 2, a, GLOW); pic(R, Y + 2, a, GLOW); }
    else if (shut) { dot(L, Y + 4, 6, 1); dot(R, Y + 4, 6, 1); }
    else { const h = kind === "wow" || kind === "hope" ? 9 : 8; for (const q of [L, R]) { dot(q + 1, Y, 4, h); dot(q, Y + 1, 6, h - 2); dot(q + 3 + Math.sign(x), Y + 2 + Math.sign(y), 2, 3, INK); dot(q + 1, Y + 1, 1, 1, "#ffffff"); } }
    if (kind === "worry") { dot(L - 1, Y - 2, 2, 1); dot(L + 1, Y - 3, 2, 1); dot(L + 3, Y - 4, 2, 1); dot(R + 5, Y - 2, 2, 1); dot(R + 3, Y - 3, 2, 1); dot(R + 1, Y - 4, 2, 1); if (sweat < 11) { const sy = 4 + sweat; dot(36, sy, 2, 3, "#6fe3f2"); dot(36, sy - 1, 1, 1, "#6fe3f2"); } }
    const mx = 18 + x, my = 18 + y;
    if (kind === "worry") pic(mx - 1, my, [".#..#..#", "#.##.##."], GLOW); else if (kind === "wow") { dot(mx + 1, my - 1, 4, 5); dot(mx + 2, my, 2, 3, INK); } else if (kind === "happy" || kind === "love") { dot(mx - 2, my - 1, 10, 2); dot(mx - 1, my + 1, 8, 1); dot(mx, my + 2, 6, 1, "#ff7f8f"); } else pic(mx - 1, my, ["#......#", ".#....#.", "..####.."], GLOW);
    dot(L - 4, my - 2, 3, 2, BLUSH); dot(R + 7, my - 2, 3, 2, BLUSH); texture.needsUpdate = true;
  }
  draw("", 0, 0, 0, 0.1); return { texture, draw };
}
