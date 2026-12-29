// Where everything hangs on the wall, in one set of units. The window always shows at least 29 x 18 of them.
export const R = 0.2;             // a marble
export const ROOM = 0.0585;       // the space one marble really takes up in a pile
export const VIEW = { w: 29, h: 18.1 };

// The two big hoppers. "cap" is how many marbles fit up to the 100% mark.
export const HOPPERS = [
  { x: -11.6, w: 3.8, z: 1.5, d: 2.2, y0: 3.7, y1: 4.7, neck: 0.55, rim: 6.55, cap: 500, dome: 0.42 },
  { x: -5.8, w: 5.4, z: 1.5, d: 2.2, y0: 2.6, y1: 3.9, neck: 0.7, rim: 7.6, cap: 1000, dome: 0.07 },
];

// A friend's jar. More space to use means a bigger jar.
export const JARS = { y: 1.5, z: 1.5, x: [3.6, 6.55, 9.5, 12.45] };
export function jarSize(gives) {
  const r = Math.min(1.42, Math.max(0.98, 1.2 * Math.cbrt(gives / 200)));
  return { r, h: Math.min(3.5, (gives * ROOM * 1.06) / (Math.PI * r * r) + 0.35) };
}

// The trays your files sit in: two rows of four.
export const TRAYS = { x: [-12.55, -9.8, -7.05, -4.3], y: [-2.3, -6.2], w: 2.15, h: 1.3, d: 1, z: 1.1 };

// The long tray you share out.
export const SHARE = { x0: 1.9, x1: 13.75, y: -3.85, h: 1.85, d: 0.92, z: 1.15, least: 0.6 };

export const LIFT = { x: -1.5, z: 1.1, r: 0.85, y0: -7.45, y1: 7.3, gap: 0.82, reach: 0.34 };
export const DRUM = { x: 3.25, y: -7.0, r: 1.55, z: 1.1, d: 1 };
