// Everything that gets built out of cubes: islands, houses, trees, airships, little things on stands.
import { Vox, Build, hash, noise, clamp, smooth } from "./vox.js";

export const ROCK = ["#f3b872", "#e8955c", "#d4705a", "#ad5264", "#82436b"], GRASS = ["#a6e04f", "#97d847", "#b8ea63"], SAND = ["#ffe3a3", "#ffdb91", "#ffeab6"], INK = "#153a52";
export const GROUP = { orange: "#ff8427", green: "#2fb457", blue: "#2f86f6", pink: "#ff6fa8", gold: "#ffbf1c" };
export const FILE_COLORS = ["#3d8df5", "#5cc548", "#ffc22e", "#ff82b0", "#9071f2", "#1fb5a3", "#ff5f4c", "#ff9838", "#fff1d0", "#b8e04a"];
export const CRATES = ["#ff6a55", "#ff6a55", "#ffc233", "#fff0cf", "#ff8f4a", "#ffd766", "#f0523f"];
const pick = (list, x, y, z = 0) => list[Math.floor(hash(x * 3 + 7, y * 5, z * 11) * list.length)];
const R2 = Math.SQRT1_2;

/* ---- floating land. a and b are its half sizes across and down the screen */

export function land(v, { a, b, deep = 9, lift = () => 0, skin, wob = 0.15, n = 2.4, seed = 1, rock = ROCK }) {
  const R = Math.ceil(Math.max(a, b)) + 3;
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    const u = (x - z) * R2, w = (x + z + 1) * R2, d = (Math.abs(u / a) ** n + Math.abs(w / b) ** n) ** (1 / n) + (noise(x * 0.24 + seed * 9, z * 0.24, seed) - 0.5) * 2 * wob;
    if (d >= 1) continue;
    const h = Math.round(lift(u, w, x, z, d)), low = -1 - Math.round(deep * Math.max(0, 1 - d * d) ** 0.5 * (0.62 + 0.75 * noise(x * 0.42, z * 0.42, seed + 3)));
    for (let y = h; y >= low; y--) {
      const t = h - y, k = clamp((t - 1) / (deep * 0.75) + (noise(x * 0.3, z * 0.3 + y * 0.9, 5) - 0.5) * 0.3);
      let c = t === 0 ? skin?.(u, w, x, z, d, h) ?? pick(GRASS, x, z) : t === 1 && hash(x, z, 4) < 0.45 ? "grass-drip" : rock[Math.min(rock.length - 1, Math.floor(k * rock.length))];
      if (c === "grass-drip") { const s = skin?.(u, w, x, z, d, h); c = s && !GRASS.includes(s) ? s : pick(GRASS, x, z); }
      if (t > 3 && hash(x, y, z + 9) < 0.012) c = pick(["#ffd84d", "#6ff0e2", "#ff8f8f"], x, y, z);
      v.set(x, y, z, c, 0, t === 0 ? 1 : 0);
    }
  }
  return v;
}

/* ---- plants, half size cubes. They stand on v.ground, and don't grow where there isn't any */

const root = (v, x, y, z) => { if (!v.ground) return y; const t = v.ground.top(Math.floor((x + 1) / 2), Math.floor((z + 1) / 2)); return t === null ? null : t * 2; };

export function tree(v, x, y, z, { leaf = ["#5cbf45", "#74d04f", "#49a93f"], tall = 5, r = 4, trunk = "#a9683f" } = {}) {
  y = root(v, x, y, z); if (y === null) return v;
  v.box(x, y, z, 2, tall, 2, trunk);
  v.ball(x + 0.5, y + tall + r * 0.62, z + 0.5, r + 0.3, r * 0.85, r + 0.3, (i, j, k) => leaf[clamp(Math.floor((j - y - tall) / r * 1.5 + hash(i, j, k) * 1.4), 0, leaf.length - 1)]);
  return v;
}
export function pine(v, x, y, z, { tall = 4, leaf = ["#ff9c33", "#ffb547", "#f07f2a"] } = {}) {
  y = root(v, x, y, z); if (y === null) return v;
  v.box(x, y, z, 2, 3, 2, "#93563a"); let r = 4, h = y + 3;
  for (let i = 0; i < tall; i++, r = Math.max(1, r - 1)) { for (let q = 0; q < 2; q++) { const s = r - q; v.box(x + 1 - s, h, z + 1 - s, s * 2, 1, s * 2, (a, b, c) => pick(leaf, a, b, c)); h++; } }
  v.set(x, h, z, leaf[1]).set(x + 1, h, z + 1, leaf[1]);
  return v;
}
export function palm(v, x, y, z, tall = 9, lean = 1) {
  y = root(v, x, y, z); if (y === null) return v;
  let px = x; for (let i = 0; i < tall; i++) { px = x + Math.round((i / tall) ** 2 * 3 * lean); v.box(px, y + i, z, 2, 1, 2, i % 2 ? "#c98850" : "#b57442"); }
  const t = y + tall; v.box(px, t, z, 2, 1, 2, "#4fb648");
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (let i = 1; i < 6 - Math.abs(dx * dz); i++) { const c = i % 2 ? "#5cc548" : "#3fa93f", yy = t + (i < 3 ? 1 : i < 4 ? 0 : -1); v.set(px + dx * i, yy, z + dz * i, c).set(px + 1 + dx * i, yy, z + 1 + dz * i, c); }
  v.set(px - 1, t - 1, z, "#8a4f2c").set(px + 2, t - 1, z + 1, "#8a4f2c");
  return v;
}
export function cactus(v, x, y, z, h = 7) { y = root(v, x, y, z); if (y === null) return v; const g = (a, b, c) => (hash(a, b, c) < 0.3 ? "#6fcf62" : "#46b45a"); v.box(x, y, z, 2, h, 2, g).box(x + 2, y + 2, z, 2, 1, 2, g).box(x + 3, y + 3, z, 1, 3, 2, g).box(x - 2, y + 3, z, 2, 1, 2, g).box(x - 2, y + 4, z, 1, 2, 2, g).box(x, y + h, z, 2, 1, 1, "#ff7fb0"); return v; }
export function flowers(v, spots, colors) { for (let [x, y, z] of spots) { y = root(v, x, y, z); if (y === null) continue; v.set(x, y, z, "#4faf42").set(x, y + 1, z, pick(colors, x, z)); } return v; }

/* ---- houses. Each one is about 14 half cubes wide and faces the camera */

const LIT = "#ffdf7a";
const HOUSE = {
  castle(v) {
    const s = (x, y, z) => pick(["#fff0d2", "#f7e2bd", "#ffeac4"], x, y, z), roof = (x, y, z) => pick(["#ff6650", "#f4553f"], x, y, z);
    v.box(-5, 0, -5, 10, 7, 10, s);
    for (let i = -5; i < 5; i += 2) v.set(i, 7, 4, "#fff0d2").set(4, 7, i, "#fff0d2").set(i, 7, -5, "#fff0d2").set(-5, 7, i, "#fff0d2");
    for (const [x, z, h] of [[-7, 4, 10], [4, 4, 9], [4, -7, 11], [-7, -7, 13]]) { v.box(x, 0, z, 4, h, 4, s); for (let r = 0; r < 3; r++) v.box(x - 1 + r, h + r * 2, z - 1 + r, 6 - r * 2, 2, 6 - r * 2, roof); v.box(x + 1, h - 4, z + 4 - 1, 2, 2, 1, LIT, 1).box(x + 3, h - 4, z + 1, 1, 2, 2, LIT, 1); }
    v.box(-2, 7, -2, 5, 6, 5, s); for (let r = 0; r < 3; r++) v.box(-3 + r, 13 + r * 2, -3 + r, 7 - r * 2, 2, 7 - r * 2, roof); v.box(0, 9, 2, 1, 2, 1, LIT, 1).box(2, 9, 0, 1, 2, 1, LIT, 1);
    v.box(-2, 0, 4, 4, 4, 1, "#8d4a35").box(-1, 4, 4, 2, 1, 1, "#8d4a35").box(4, 2, -2, 1, 2, 2, LIT, 1);
    return [0, 19, 0];
  },
  pagoda(v) {
    const wall = "#fff7e8", post = "#ff6f7d", roof = (x, y, z) => pick(["#2f9fb0", "#2790a4", "#39adba"], x, y, z);
    let y = 0; v.box(-7, 0, -7, 14, 1, 14, "#e9d2b0"); y = 1;
    for (const [w, h] of [[10, 5], [8, 4], [6, 3]]) {
      const a = -w / 2; v.box(a, y, a, w, h, w, wall);
      for (const [px, pz] of [[a, a], [a + w - 1, a], [a, a + w - 1], [a + w - 1, a + w - 1]]) v.box(px, y, pz, 1, h, 1, post);
      for (let i = a + 2; i < a + w - 2; i += 2) v.box(i, y + 1, a + w - 1, 1, h - 2, 1, LIT, 1).box(a + w - 1, y + 1, i, 1, h - 2, 1, LIT, 1);
      y += h; const o = w + 4; v.box(-o / 2, y, -o / 2, o, 1, o, roof); for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.set(cx < 0 ? -o / 2 : o / 2 - 1, y + 1, cz < 0 ? -o / 2 : o / 2 - 1, "#ffc233");
      v.box(-w / 2, y + 1, -w / 2, w, 1, w, roof); y += 2;
    }
    v.box(-1, y, -1, 2, 1, 2, "#ffc233").box(0, y + 1, 0, 1, 3, 1, "#ffc233");
    return [0, y + 3, 0];
  },
  hut(v) {
    const m = (x, y, z) => pick(["#e9a468", "#e29a5c", "#f0b077"], x, y, z);
    v.box(-7, 0, -6, 13, 6, 11, m).box(-7, 6, -6, 13, 1, 11, (x, y, z) => (x === -7 || x === 5 || z === -6 || z === 4 ? "#f6c690" : null)); v.box(-6, 7, -5, 7, 5, 7, m).box(-6, 12, -5, 7, 1, 7, (x, y, z) => (x === -6 || x === 0 || z === -5 || z === 1 ? "#f6c690" : null));
    v.ball(-3, 12, -2, 2.6, 3, 2.6, "#3aa7a5");
    for (let i = -5; i < 6; i += 3) v.set(i, 5, 5, "#8a4f34").set(6, 5, i - 1, "#8a4f34");
    v.box(-2, 0, 4, 3, 4, 1, "#7b4030").box(-6, 2, 4, 2, 2, 1, LIT, 1).box(3, 2, 4, 2, 2, 1, LIT, 1).box(5, 2, -3, 1, 2, 2, LIT, 1).box(-4, 9, 1, 2, 2, 1, LIT, 1).box(0, 9, -2, 1, 2, 2, LIT, 1);
    for (let i = 0; i < 5; i++) v.box(-3 + i, 5, 5, 1, 1, 3, i % 2 ? "#fff3da" : "#ff6650").box(-3 + i, 4, 7, 1, 1, 1, i % 2 ? "#fff3da" : "#ff6650");
    return [-3, 15, -2];
  },
  barn(v) {
    const red = (x, y) => (y % 3 === 2 ? "#e14a3b" : "#f0594a"), trim = "#fff3da";
    v.box(-6, 0, -5, 11, 6, 9, red); for (let r = 0; r < 5; r++) { v.box(-6, 6 + r, -5 + r, 11, 1, 9 - r * 2, red); v.box(-7, 6 + r, -6 + r, 13, 1, 1, "#7b4a5c").box(-7, 6 + r, 4 - r, 13, 1, 1, "#8b566a"); } v.box(-7, 11, -1, 13, 1, 1, "#8b566a");
    v.box(4, 0, -3, 1, 4, 5, trim).box(4, 0, -2, 1, 3, 3, "#a03a34").box(4, 6, -1, 1, 2, 1, LIT, 1).box(-4, 2, 3, 2, 2, 1, LIT, 1).box(0, 2, 3, 2, 2, 1, LIT, 1);
    for (let i = -6; i < 5; i += 10) v.box(i, 0, 3, 1, 6, 1, trim);
    return [3, 11, 0];
  },
};

// the island a friend lives on. One of each, then round again.
const KINDS = [
  { house: "castle", hat: "crown", body: "#ff8f3c", trees: (v) => { pine(v, -19, 0, -3); pine(v, -9, 0, -11, { tall: 5 }); pine(v, -1, 0, -17, { tall: 3, leaf: ["#ffc93f", "#ffd862", "#ffb52e"] }); pine(v, -8, 0, 17, { tall: 3, leaf: ["#ffc93f", "#ffd862", "#ffb52e"] }); }, ground: [["#b5dd55", "#a7d34c", "#c6e566"], ["#ffb648", "#f79a3a"]], bits: ["#ff6650", "#ffc93f"] },
  { house: "pagoda", hat: "flower", body: "#ff86a8", trees: (v) => { const leaf = ["#ff8fb7", "#ffabc9", "#ffc6da"]; tree(v, -18, 0, -4, { leaf, tall: 5, r: 4 }); tree(v, -8, 0, -13, { leaf, tall: 7, r: 5 }); tree(v, 2, 0, -17, { leaf, tall: 4, r: 3 }); tree(v, -8, 0, 17, { leaf, tall: 4, r: 3 }); }, ground: [["#a6e47d", "#98db70", "#b7ec8e"], ["#ffb9d1", "#ffd0e0"]], bits: ["#ff8fb7", "#ffffff"] },
  { house: "hut", hat: "cap", body: "#35b7ae", trees: (v) => { cactus(v, -18, 0, -2, 7); cactus(v, -9, 0, -11, 9); cactus(v, 1, 0, -17, 6); cactus(v, -7, 0, 17, 5); }, ground: [["#ffdf9a", "#ffd587", "#ffe7ae"], ["#f3b872", "#ffcb78"]], bits: ["#ff7fb0", "#46b45a"] },
  { house: "barn", hat: "tie", body: "#6fc24f", trees: (v) => { tree(v, -18, 0, -3, { tall: 5, r: 4 }); tree(v, 3, 0, -17, { tall: 4, r: 3 }); tree(v, -8, 0, 17, { tall: 3, r: 3 }); }, ground: [["#93d84b", "#84cd42", "#a4e25a"], ["#c98850", "#bd7c47"]], bits: ["#ffd23f", "#ffffff"] },
];
export function home(i, plot) { // plot: { x, z, w } where the crates go
  const kind = KINDS[i % KINDS.length], b = new Build(), ground = new Vox(), bits = new Vox(), house = new Vox(); bits.ground = ground;
  land(ground, { a: 12.5, b: 9, deep: 8, seed: i + 2, lift: (u) => (u < -8.6 ? 0 : 0), skin: (u, w, x, z, d) => {
    if (x >= plot.x - 1 && x < plot.x + plot.w + 1 && z >= plot.z - 1 && z < plot.z + plot.w + 1) return x < plot.x || z < plot.z || x >= plot.x + plot.w || z >= plot.z + plot.w ? "#fff0cf" : (x + z) % 2 ? "#e8c48a" : "#f1d29c";
    return d > 0.93 && i % 4 === 1 ? pick(SAND, x, z) : noise(x * 0.3, z * 0.3, i + 40) > 0.7 ? pick(kind.ground[1], x, z) : pick(kind.ground[0], x, z);
  } });
  kind.trees(bits);
  const spots = []; for (let q = 0; q < 26; q++) { const x = Math.floor(hash(q, i, 1) * 44 - 22), z = Math.floor(hash(q, i, 2) * 44 - 22), wx = x / 2, wz = z / 2; if (ground.top(Math.floor(wx), Math.floor(wz)) === 0 && !(wx > plot.x - 1.5 && wx < plot.x + plot.w + 1 && wz > plot.z - 1.5 && wz < plot.z + plot.w + 1) && Math.abs(wx + 5) + Math.abs(wz - 3) > 7) spots.push([x, 0, z]); }
  flowers(bits, spots, kind.bits);
  const roof = HOUSE[kind.house](house);
  b.add(ground).add(bits, { size: 0.5, y: 1 }).add(house, { size: 0.5, x: -5, y: 1, z: 3 });
  return { build: b, ground, roof: [-5 + roof[0] / 2, 1 + roof[1] / 2, 3 + roof[2] / 2], hat: kind.hat, body: kind.body, mill: kind.house === "barn" };
}
export function mill() { const v = new Vox(), s = new Vox(), c = (x, y, z) => pick(["#fff3da", "#f7e4c0"], x, y, z); for (let y = 0; y < 13; y++) { const r = y < 4 ? 3 : 2; v.box(-r, y, -r, r * 2, 1, r * 2, c); } v.box(-3, 13, -3, 6, 1, 6, "#8b566a").box(-2, 14, -2, 4, 1, 4, "#8b566a").box(-1, 15, -1, 2, 1, 2, "#8b566a").box(-1, 0, 2, 2, 3, 1, "#a03a34").box(1, 7, -1, 1, 2, 1, LIT, 1);
  for (let i = 1; i < 9; i++) for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { s.set(a * i, d * i, 0, "#a9683f"); if (i > 2) s.set(a * i + (d ? d : 0), d * i + (a ? -a : 0), 0, i % 2 ? "#ffffff" : "#ff6650").set(a * i + (d ? d * 2 : 0), d * i + (a ? -a * 2 : 0), 0, "#fff3da"); } s.set(0, 0, 0, "#ffc233").set(0, 0, 1, "#ffc233");
  return { tower: new Build().add(v, { size: 0.45 }), sails: new Build().add(s, { size: 0.45, x: -0.22, y: -0.22, all: true }) }; }

/* ---- the little people: one cube, two feet, a hat */

export function buddy(color, hat) {
  const v = new Vox(), dark = "#1d2f45";
  v.box(-3, 1, -2, 6, 5, 5, (x, y) => (y === 1 ? "#fff3da" : color)).box(-2, 0, -1, 1, 1, 2, dark).box(1, 0, -1, 1, 1, 2, dark);
  v.box(-2, 3, 2, 1, 2, 1, dark).box(1, 3, 2, 1, 2, 1, dark).set(-3, 2, 2, "#ff9aa5").set(2, 2, 2, "#ff9aa5");
  if (hat === "crown") v.box(-2, 6, -1, 4, 1, 3, "#ffcb2f").set(-2, 7, 1, "#ffcb2f").set(1, 7, 1, "#ffcb2f").set(-2, 7, -1, "#ffcb2f").set(1, 7, -1, "#ffcb2f").set(0, 6, 1, "#ff5f4c");
  if (hat === "flower") v.set(1, 6, 1, "#ffd23f").set(0, 6, 1, "#fff").set(2, 6, 1, "#fff").set(1, 7, 1, "#fff").set(1, 6, 0, "#fff").set(1, 6, 2, "#fff");
  if (hat === "cap") v.box(-2, 6, -1, 4, 2, 3, "#ff5f4c").box(-2, 6, 2, 4, 1, 2, "#ff5f4c");
  if (hat === "tie") v.box(-1, 1, 3, 2, 2, 1, "#ff5f4c").box(-2, 6, -1, 4, 1, 3, "#7b4a3a");
  if (hat === "none") v.set(0, 6, 0, "#5cc548").set(0, 7, 0, "#5cc548").set(1, 8, 0, "#74d04f").set(-1, 8, 0, "#74d04f");
  return new Build().add(v, { size: 0.42, all: true });
}

/* ---- your computer */

export function computer(yard, tower) {
  const g = new Vox(), s = new Vox(), b = new Build();
  land(g, { a: 24, b: 15.5, deep: 15, seed: 12, wob: 0.12, n: 2.8, lift: (u, w, x, z, d) => (z < -9 && x < 9 && d < 0.96 ? (z < -11 ? 3 : 1) : 0), skin: (u, w, x, z, d, h) => {
    for (const p of [yard, tower]) if (x >= p.x - 1 && x <= p.x + p.w && z >= p.z - 1 && z <= p.z + p.d) return x < p.x || z < p.z || x >= p.x + p.w || z >= p.z + p.d ? (p === tower ? "#ff8b70" : "#fff0cf") : (x + z) % 2 ? "#e6bf85" : "#f0cf98";
    if (h > 0) return pick(["#8fd548", "#a3df52"], x, z);
    const river = Math.abs(x - 12 - Math.sin(z * 0.35) * 1.4); if (z > -8 && river < 1.6 && x > yard.x + yard.w) return pick(["#3fd4e6", "#5fe2ee", "#36c6dc"], x, z);
    return river < 2.6 && z > -8 && x > yard.x + yard.w ? pick(SAND, x, z) : pick(GRASS, x, z);
  } });
  const shell = (x, y, z) => pick(["#fff4dd", "#ffefd0"], x, y, z);
  // the monitor
  s.box(-16, 5, -2, 32, 22, 4, shell).box(-14, 8, 1, 28, 17, 1, INK).box(-16, 5, 1, 32, 1, 1, "#ffd98f"); s.box(-4, 0, -2, 8, 5, 3, "#f1cf97").box(-8, 0, -3, 16, 1, 7, "#f1cf97"); s.set(12, 6, 2, "#5be36b", 1);
  s.box(-15, 27, -1, 2, 1, 2, "#ff6a55").box(13, 27, -1, 1, 5, 1, INK).box(12, 32, -1, 3, 2, 1, "#ff6a55");
  b.add(g).add(s, { size: 0.5, x: 0.5, y: 4, z: -12 });
  const t = new Vox(); t.ground = g; tree(t, 21, 0, -23, { tall: 6, r: 5 }); tree(t, 30, 0, -16, { tall: 4, r: 3 }); palm(t, 29, 0, -2, 9, 1); tree(t, -21, 0, -7, { tall: 6, r: 4 }); tree(t, -14, 0, -15, { tall: 4, r: 3 }); tree(t, -26, 0, 1, { tall: 3, r: 3 });
  flowers(t, [[-30, 0, 12], [-27, 0, 8], [17, 0, 20], [6, 0, 27], [-2, 0, 29], [30, 0, -10], [-26, 0, 34], [-20, 0, 36], [28, 0, -4], [-31, 0, 18]].map((q) => q), ["#ff6a55", "#ffd23f", "#fff"]);
  b.add(t, { size: 0.5, y: 1 });
  return { build: b, ground: g, screen: { x: 0.5, y: 4 + 8.25, z: -12 + 1.04, w: 14, h: 8.5 } };
}

/* ---- the dock your files stand on, and the land you lend */

export function dock(spots) {
  const g = new Vox(), b = new Build(), t = new Vox(); t.ground = g; const planks = (x, z) => ((x + 100) % 2 ? "#d99a5b" : "#cf8d50");
  land(g, { a: 28.5, b: 16, deep: 11, seed: 23, wob: 0.1, n: 3, lift: (u, w, x, z, d) => (w < -2.5 + Math.sin(u * 0.3) * 1.2 ? 4 : w < -0.8 + Math.sin(u * 0.3) * 1.2 ? 2 : 0), skin: (u, w, x, z, d, h) => (h > 0 ? pick(GRASS, x, z) : w > 9.5 + noise(x * 0.3, z * 0.3) * 3 ? pick(["#fff0c6", "#ffeab6"], x, z) : pick(SAND, x, z)) });
   tree(t, -14, 0, -27, { tall: 4, r: 4 }); tree(t, -28, 0, -10, { tall: 4, r: 3 }); tree(t, -37, 0, 4, { tall: 5, r: 4 }); 
  b.add(g).add(t, { size: 0.5, y: 1 });
  return { build: b, ground: g };
}
export function headland(z0, z1) {
  const g = new Vox(), t = new Vox(); t.ground = g; const b = new Build(), mid = (z0 + z1) / 2, half = (z1 - z0) / 2 + 2;
  for (let x = -12; x < 0; x++) for (let z = Math.floor(z0 - 3); z < z1 + 3; z++) {
    const e = Math.abs((z - mid) / half), d = Math.max(e, x < -5 ? (-x - 5) / 7.6 + e * 0.35 : 0) + (noise(x * 0.3, z * 0.3, 77) - 0.5) * 0.25; if (d > 1 && x < -1) continue; if (e > 1) continue;
    const deep = 2 + Math.round(10 * Math.max(0, 1 - d * d) ** 0.5 * (0.6 + noise(x * 0.4, z * 0.4, 8) * 0.7));
    for (let y = 0; y > -deep; y--) g.set(x, y, z, y === 0 ? (x > -3 ? ((z + 100) % 2 ? "#e8c48a" : "#f1d29c") : pick(GRASS, x, z)) : ROCK[Math.min(4, Math.floor(((-y - 1) / 9 + (hash(x, y, z) - 0.5) * 0.12) * 5))] ?? ROCK[0], 0, y === 0 ? 1 : 0);
  }
  tree(t, -18, 0, Math.round(z0 * 2) + 13, { tall: 5, r: 4 }); tree(t, -9, 0, Math.round(z0 * 2) + 3, { tall: 3, r: 3 }); palm(t, -19, 0, 6, 8, -1); flowers(t, [[-12, 0, 14], [-16, 0, 20], [-9, 0, 24], [-20, 0, 24], [-12, 0, 2]], ["#ff6a55", "#ffd23f", "#fff"]);
  b.add(g).add(t, { size: 0.5, y: 1 });
  return { build: b, ground: g };
}
export function mailbox() {
  const g = new Vox(), s = new Vox(); s.ground = g; land(g, { a: 5.6, b: 4.4, deep: 6, seed: 31, wob: 0.12 });
  s.box(-1, 0, -1, 2, 7, 2, "#a9683f").box(-4, 7, -3, 8, 5, 6, "#ff6a55").box(-3, 12, -3, 6, 1, 6, "#ff8069").box(-3, 8, 3, 6, 3, 1, "#ffd9c9").box(-2, 9, 3, 4, 1, 1, INK).box(4, 9, -1, 1, 4, 1, "#fff4dd").box(4, 12, -1, 1, 2, 3, "#ffc233");
  flowers(s, [[-7, 0, 2], [5, 0, -5], [2, 0, 6], [-4, 0, -6]], ["#ffd23f", "#fff"]);
  return new Build().add(g).add(s, { size: 0.5, y: 1 });
}

/* ---- things that fly */

export function airship(stripe, dark) {
  const v = new Vox(), p = new Vox(), cream = "#fff4dd";
  v.ball(0, 0, 0, 12, 5.4, 5.4, (x, y, z) => { const a = Math.round((Math.atan2(z, y) / Math.PI) * 5); return x > 9 ? "#ffc233" : x < -10 ? dark : (a + 10) % 2 ? stripe : cream; });
  v.box(-14, 0, 0, 5, 1, 1, dark).box(-15, -5, 0, 4, 11, 1, dark).box(-15, 0, -5, 4, 1, 11, dark).box(-15, 4, 0, 4, 2, 1, "#ffc233").box(-15, -5, 0, 4, 1, 1, "#ffc233");
  v.box(-8, -12, -4, 16, 1, 8, (x) => (x % 2 ? "#d99a5b" : "#c98850")).box(-8, -11, -4, 16, 1, 1, "#a9683f").box(-8, -11, 3, 16, 1, 1, "#a9683f").box(-8, -11, -4, 1, 1, 8, "#a9683f").box(7, -11, -4, 1, 1, 8, "#a9683f").box(8, -12, -1, 2, 2, 2, "#ffc233");
  for (const [x, z] of [[-8, -4], [7, -4], [-8, 3], [7, 3]]) v.box(x, -10, z, 1, 7, 1, "#a9683f");
  for (let i = -4; i < 5; i++) if (i) p.set(0, i, 0, INK).set(0, 0, i, INK); p.set(0, 0, 0, "#ffc233");
  return { body: new Build().add(v, { size: 0.5, x: 0, y: 0, z: 0, all: true, jitter: 0.03 }), prop: new Build().add(p, { size: 0.42, x: -0.2, y: -0.2, z: -0.2, all: true }) };
}
export function balloon() { const v = new Vox(); v.ball(0, 0, 0, 7.4, 8.2, 7.4, (x, y, z) => (Math.floor((Math.atan2(z, x) / Math.PI + 1) * 5) % 2 ? "#ff6a55" : "#fff4dd")); v.box(-3, -10, -3, 6, 2, 6, "#ffc233").box(-3, -17, -3, 6, 4, 6, "#c98850").box(-3, -14, -3, 6, 1, 6, "#a9683f"); for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) v.box(x, -13, z, 1, 3, 1, "#a9683f"); return new Build().add(v, { size: 0.5, all: true }); }
export function cloud(seed, big = 1) { const v = new Vox(); for (let i = 0; i < 6; i++) { const x = (hash(seed, i) - 0.5) * 16 * big, z = (hash(seed, i, 3) - 0.5) * 9 * big, r = (2.4 + hash(seed, i, 5) * 2.6) * big; v.ball(x, r * 0.35, z, r * 1.25, r * 0.75, r, "#ffffff"); } for (const [k, c] of [...v.m]) if (c.y < -0.5) v.m.delete(k); return new Build().add(v, { size: 1.15, jitter: 0.015 }); }
export function rainCloud() { const v = new Vox(); v.ball(-4, 1, 0, 5, 3.4, 4, "#8fa9c4").ball(3, 1, 1, 6, 4.4, 5, "#a4bbd2").ball(0, 2, -3, 5, 4, 4, "#9ab2cb"); for (const [k, c] of [...v.m]) if (c.y < -1) v.m.delete(k); return new Build().add(v, { size: 0.7, all: true, jitter: 0.02 }); }
export function sunOrMoon(moon) { const v = new Vox(); if (moon) v.ball(0, 0, 0, 4.4, 4.4, 1.6, (x, y, z) => ((x - 2.4) ** 2 + (y - 1.2) ** 2 < 12 ? null : "#fff3c4")); else { v.ball(0, 0, 0, 4.4, 4.4, 2, "#ffcf3a"); for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]]) for (let i = 6; i < 9; i++) v.set(Math.round(x * i), Math.round(y * i), 0, "#ff9f2e"); } return new Build().add(v, { size: 0.5, all: true }); }
export function bird() { const b = new Vox(), w = new Vox(); b.box(-1, 0, -2, 2, 2, 5, "#ffffff").box(-1, 1, 3, 2, 1, 1, "#ffa033").box(-1, 0, -4, 2, 1, 2, "#dfe9f2").set(-1, 2, 2, "#ffffff").set(0, 2, 2, "#ffffff"); w.box(0, 0, -1, 5, 1, 3, (x) => (x > 3 ? "#7f93a8" : "#ffffff")); return { body: new Build().add(b, { size: 0.28, all: true }), wing: new Build().add(w, { size: 0.28, all: true }) }; }
export function boat() { const v = new Vox(); v.box(-4, 0, -2, 8, 2, 4, "#ff6a55").box(4, 1, -1, 2, 1, 2, "#ff6a55").box(-4, 2, -2, 8, 1, 4, (x, y, z) => (z === -2 || z === 1 || x === -4 ? "#fff4dd" : null)).box(0, 2, 0, 1, 11, 1, "#a9683f"); for (let y = 0; y < 8; y++) v.box(1, 4 + y, 0, Math.max(1, 6 - Math.floor(y * 0.75)), 1, 1, y % 4 < 2 ? "#ffffff" : "#ffd35c"); return new Build().add(v, { size: 0.8, all: true }); }

export function whale() { const v = new Vox(); v.ball(0, 0, 0, 8.5, 4.6, 4.6, (x, y) => (y < -1 ? "#e9f6ff" : "#4c97e8")); for (const [k, c] of [...v.m]) if (c.x > 6 && c.y > 2) v.m.delete(k); v.box(-11, 0, -1, 4, 2, 3, "#4c97e8").box(-13, 1, -4, 3, 1, 9, "#67adf3").box(-12, 1, -1, 2, 1, 3, "#4c97e8"); for (const z of [-5, 4]) { v.set(5, 0, z, "#12283f").set(5, 1, z, "#12283f").box(1, -2, z + Math.sign(z), 3, 1, 1, "#67adf3"); } return new Build().add(v, { size: 0.85, all: true }); }

/* ---- the things that stand for your files, drawn as little pictures */

const ART = {
  pad: { p: "..kk.....kk..|.aaaaaaaaaaa.|aaakaaaaabaaa|aakkkaaacaeaa|aaakaaaaadaaa|aaaaaaaaaaaaa|aaa.......aaa|aa.........aa", c: { a: "#3d8df5", k: INK, b: "#ffd23f", c: "#ff6a55", d: "#5cc548", e: "#fff" } },
  world: { p: "....gggg....|...gglggg...|...gggggl...|....gggg....|.....tt.....|.GGGGGGGGGG.|GGGGGGGGGGGG|.ddDddddddd.|..dddDddd...|....ddd.....", c: { g: "#43aa45", l: "#ff6a55", t: "#a9683f", G: "#93d84b", d: "#e8955c", D: "#ad5264" } },
  camera: { p: "...kkkkk....|aaaaaaaaayya|aaaakkkkaaaa|wwwkkbbkkwww|wwwkbBbbkwww|wwwkbbbbkwww|wwwwkkkkwwww|aaaaaaaaaaaa", c: { a: "#ffc22e", k: INK, y: "#ff6a55", w: "#fff4dd", b: "#3aa8d8", B: "#d8f6ff" } },
  heart: { p: "yyyyyyyyyyy|ywwwwwwwwwy|ywrrrwrrrwy|ywrrrrrrrwy|ywrrrrrrrwy|ywwrrrrrwwy|ywwwrrrwwwy|ywwwwrwwwwy|yyyyyyyyyyy", c: { y: "#c98850", w: "#fff7e8", r: "#ff6f9f" } },
  books: { p: ".rrrrrrrrr.|.rwwwwwwww.|.rrrrrrrrr.|bbbbbbbbbb.|wwwwwwwwwb.|bbbbbbbbbb.|.ggggggggg.|.gwwwwwwww.|.ggggggggg.", c: { r: "#ff6a55", w: "#fff7e8", b: "#9071f2", g: "#22b8a4" } },
  duck: { p: "...yyyy....|..yyyyyy...|..ykyyyy...|oooyyyyy...|.ooyyyyy..y|...yyyyyyyy|.yyyyyYYYyy|.yyyyYYYyyy|..yyyyyyyy.|...yyyyyy..", c: { y: "#ffd23f", Y: "#ffb52e", k: INK, o: "#ff7f3a" } },
  laptop: { p: ".kkkkkkkkkk.|.kbbbbbbbbk.|.kbwbbbbwbk.|.kbbbbbbbbk.|.kbwbbbbwbk.|.kbbwwwwbbk.|.kkkkkkkkkk.|gggggggggggg|ggggGGGGgggg", c: { k: "#fff4dd", b: "#ff5f4c", w: "#fff4dd", g: "#ffe2b0", G: "#e6bf85" } },
  beach: { p: "....rrwrr...|..rrwwrwwrr.|.rrwwrrrwwrr|.r.w..t..w.r|......t.....|......t.....|......t.....|..ssssssssss|.sssssbbbsss", c: { r: "#ff5f4c", w: "#fff7e8", t: "#a9683f", s: "#ffdb91", b: "#3aa8d8" } },
  pencil: { p: ".........kk.|........kyyk|.......kyyyk|......kyyyk.|.....kyyyk..|....kyyyk...|...kyyyk....|...wyyk.....|...wwk......|...k........", c: { k: INK, y: "#ffc22e", w: "#ffe2b0" } },
  clip: { p: "kkwwkkwwkkww|wkkwwkkwwkkw|kkkkkkkkkkkk|kkkkkrkkkkkk|kkkkkrrkkkkk|kkkkkrrrkkkk|kkkkkrrkkkkk|kkkkkrkkkkkk|kkkkkkkkkkkk", c: { k: INK, w: "#fff7e8", r: "#ff5f4c" } },
  music: { p: "....mmmmmmm|....mmmmmmm|....m.....m|....m.....m|....m.....m|.mmmm..mmmm|mmmmm.mmmmm|mmmmm.mmmmm|.mmm...mmm.", c: { m: "#ff5f4c" } },
  picture: { p: "nnnnnnnnnnnn|nbbbbbbbbbbn|nbbbbbbyybbn|nbbgbbbyybbn|nbgggbbbgbbn|ngggggbgggbn|nggggggggggn|nnnnnnnnnnnn", c: { n: "#c98850", b: "#a8ecf2", y: "#ffc22e", g: "#5cc548" } },
  gear: { p: "....ss....|.ss.ss.ss.|.ssssssss.|..sskkss..|ssskkkksss|ssskkkksss|..sskkss..|.ssssssss.|.ss.ss.ss.|....ss....", c: { s: "#ff9838", k: INK } },
  gift: { p: "..yy..yy..|...yyyy...|rrrryyrrrr|rrrryyrrrr|yyyyyyyyyy|rrrryyrrrr|rrrryyrrrr|rrrryyrrrr", c: { y: "#ffd23f", r: "#22b8a4" } },
};
export function artFor(name) {
  const n = name.toLowerCase(), has = (...w) => w.some((x) => n.includes(x));
  return has("family") ? "heart" : has("photo") ? "camera" : has("world") ? "world" : has("clip", "video") ? "clip" : has("mod p", "mods") ? "gear" : has("game") ? "pad" : has("homework") ? "pencil" : has("school") ? "books" : has("3d", "model") ? "duck" : has("laptop", "backup") ? "laptop" : has("trip") ? "beach" : has("music") ? "music" : has("wallpaper") ? "picture" : "gift";
}
export function art(kind) {
  const { p, c } = ART[kind], rows = p.split("|"), v = new Vox(), w = rows[0].length;
  rows.forEach((row, r) => [...row].forEach((ch, x) => { if (ch !== ".") for (let z = 0; z < 3; z++) v.set(x, rows.length - 1 - r, z, z === 2 || kind === "books" ? c[ch] : c[ch]); }));
  return new Build().add(v, { size: 0.58, x: -w * 0.29, z: -0.87, all: true, jitter: 0.02 });
}
