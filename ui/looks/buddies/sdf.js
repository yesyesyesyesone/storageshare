// Turns smooth shape maths into one seamless mesh, so arms, feet and bellies melt into each other like cast vinyl.
import * as THREE from "three";

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.sqrt(a * a + b * b + c * c);
  const d = a / rx, e = b / ry, f = c / rz, k1 = Math.sqrt(d * d + e * e + f * f);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
export function cap(x, y, z, ax, ay, az, bx, by, bz, ra, rb) { // a rounded cone between two points
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t);
}
export function box(x, y, z, cx, cy, cz, hx, hy, hz, r) {
  const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r;
  const p = Math.max(a, 0), q = Math.max(b, 0), s = Math.max(c, 0);
  return Math.sqrt(p * p + q * q + s * s) + Math.min(Math.max(a, b, c), 0) - r;
}

// Where the skin is, looking straight in from the front.
export function front(f, x, y, from = 2.4) {
  let z = from;
  for (let i = 0; i < 90; i++) { const d = f(x, y, z); if (d < 0.002) break; z -= d * 0.7; if (z < -2) return 0; }
  return z;
}

export function skin(f, min, max, step) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), B = 4, half = B * step * 0.87 * 1.7;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(min[0] + (i + 1.5) * step, min[1] + (j + 1.5) * step, min[2] + (k + 1.5) * step), far = Math.abs(c) > half;
    for (let kk = k; kk < Math.min(nz, k + B); kk++) for (let jj = j; jj < Math.min(ny, j + B); jj++) for (let ii = i; ii < Math.min(nx, i + B); ii++)
      F[at(ii, jj, kk)] = far ? c : f(min[0] + ii * step, min[1] + jj * step, min[2] + kk * step);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], index = [];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = F[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
    }
    id[at(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + x / m) * step, min[1] + (j + y / m) * step, min[2] + (k + z / m) * step);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const p = new Float32Array(pos), nor = new Float32Array(p.length), e = step * 0.5;
  for (let i = 0; i < p.length; i += 3) for (let round = 0; round < 3; round++) { // pull each point onto the true surface
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    nor[i] = gx / l; nor[i + 1] = gy / l; nor[i + 2] = gz / l;
    if (round < 2) { const d = Math.max(-step, Math.min(step, f(x, y, z) / Math.max(0.3, l / (2 * e)))); p[i] -= nor[i] * d; p[i + 1] -= nor[i + 1] * d; p[i + 2] -= nor[i + 2] * d; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setIndex(index);
  return g;
}
