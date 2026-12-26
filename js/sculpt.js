// Smooth solid shapes: blend simple volumes into one skin (surface nets on a distance field), or sweep a changing outline along a path.
import * as THREE from 'three';
export const mix = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }; // soft union
export const ball = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], l = Math.hypot(a, b, d), g = Math.hypot(a / r[0], b / r[1], d / r[2]); return g ? l * (l - 1) / g : -Math.min(...r); };
export const limb = (x, y, z, a, b, ra, rb) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz))); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - ra - (rb - ra) * t; };
const kept = new Map(); export const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); }; // shapes and textures every rider shares: made once
// f(x, y, z) < 0 is inside. lo, hi: the box to search. s: cell size in metres
export function sculpt(f, lo, hi, s) {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [], at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const e = s * .2, grad = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, X = 0, Y = 0, Z = 0; const edge = (a, b, c, d, g, h) => { const u = F[at(i + a, j + b, k + c)], v = F[at(i + d, j + g, k + h)]; if (u < 0 === v < 0) return; const t = u / (u - v); X += a + (d - a) * t; Y += b + (g - b) * t; Z += c + (h - c) * t; n++; };
    for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) { edge(0, p, q, 1, p, q); edge(p, 0, q, p, 1, q); edge(p, q, 0, p, q, 1); } if (!n) continue;
    let x = lo[0] + (i + X / n) * s, y = lo[1] + (j + Y / n) * s, z = lo[2] + (k + Z / n) * s; for (let r = 0; r < 2; r++) { const g = grad(x, y, z), d = Math.max(-s * .5, Math.min(s * .5, f(x, y, z) / Math.max(g[3], .3))); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } const g = grad(x, y, z); id[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(g[0], g[1], g[2]);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const u = F[at(i, j, k)] < 0; if (u !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !u); if (u !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !u); if (u !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !u); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
// A tube with an outline that changes along its length; set() reshapes it in place, so limbs can bend every frame.
// row(t) → [centre x, y, z, forward y, forward z, half width, half depth]: outlines stand across the path, their sides along x
export class Sweep {
  constructor(rows, seg = 22, side = 1) { // the last column repeats the first, so a texture can wrap: u is the angle (0 out, .25 front), v runs along the limb
    this.n = rows; this.m = seg + 1; const g = this.geo = new THREE.BufferGeometry(), I = [], m = this.m, U = new Float32Array(rows * m * 2); this.P = new Float32Array(rows * m * 3); this.N = new Float32Array(rows * m * 3); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) { U[(i * m + j) * 2] = side > 0 ? j / seg : .5 - j / seg; U[(i * m + j) * 2 + 1] = i / (rows - 1); }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) { const a = i * m + j, b = a + 1; I.push(a, b, a + m, b, b + m, a + m); } g.setIndex(I); this.cs = Array.from({ length: m }, (_, j) => [Math.cos(j % seg / seg * 2 * Math.PI), Math.sin(j % seg / seg * 2 * Math.PI)]);
  }
  set(row, swell) { // swell(t, c, s): extra metres outward at that point; c runs along x, s forward
    const { n, m, P, N } = this; for (let i = 0; i < n; i++) { const r = row(i / (n - 1)); for (let j = 0; j < m; j++) { const [c, s] = this.cs[j], o = (i * m + j) * 3, e = swell ? swell(i / (n - 1), c, s) : 0, D = s * (r[6] + e); P[o] = r[0] + c * (r[5] + e); P[o + 1] = r[1] + D * r[3]; P[o + 2] = r[2] + D * r[4]; } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = (i * m + (j === m - 1 ? 1 : j + 1)) * 3, b = (i * m + (j ? j - 1 : m - 2)) * 3, c = (Math.min(n - 1, i + 1) * m + j) * 3, d = (Math.max(0, i - 1) * m + j) * 3, ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2], vx = P[c] - P[d], vy = P[c + 1] - P[d + 1], vz = P[c + 2] - P[d + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1, o = (i * m + j) * 3; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; return this;
  }
}
