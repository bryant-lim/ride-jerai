// What stands along a town road: the other carriageway, what grows in the divider, street trees and hedges, and a raised railway with its station.
// Where the carriageway, the railway and the station lie is from OpenStreetMap; how they look follows the real roads.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, noise, rng, tex } from './util.js';

export const HALF = 4.3; // half the width of the other carriageway
// how far to the right of the ridden road the middle of the other carriageway runs, or 0 where there is none
export const dual = (road, s) => { const D = road.dual; if (!D) return 0; const f = Math.max(0, Math.min(D.length - 1.001, s / 30)), i = f | 0, a = D[i], b = D[i + 1]; return a && b ? (a + (b - a) * (f - i)) / 10 : 0; };
const U = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o }), BOX = (w, h, l, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, l).translate(x, y, z);

// the ribbon of the other carriageway, with its kerbs. mk makes a mesh from positions, road coordinates and an index
export function otherSide(road, mk, asphalt, kerb, lift) {
  const n = road.n, off = i => dual(road, road.sAt(i)), y0 = (s, p) => road.height(s, p.wr + 1), o = {};
  for (let a = 0; a < n - 1; a += 40) {
    const P = [], R = [], I = [], kP = [], kR = [], kI = []; let k = 0;
    for (let i = a; i <= Math.min(n - 1, a + 40); i++) {
      const c = off(i), s = road.sAt(i); if (!c) { k = 0; continue; } const p = road.at(s, o), y = y0(s, p), at = (d, h) => [p.x - p.tz * d, y + h, p.z + p.tx * d], v = P.length / 3, w = kP.length / 3;
      [-HALF - .15, -HALF + .3, 0, HALF - .3, HALF + .15].forEach(d => { P.push(...at(c + d, lift)); R.push(d, s, HALF - .3, 1); }); if (k) for (let j = 0; j < 4; j++) { const q = v - 5 + j; I.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); }
      for (const sg of [-1, 1]) [[-.02, -.05, .1], [0, .16, .85], [.04, .19, 1], [.24, .19, 1], [.28, .16, .8], [.3, -.9, .1]].forEach(([d, h, t]) => { kP.push(...at(c + sg * (HALF + d), h)); kR.push(t, s, 1, 0); });
      if (k) for (let q2 = 0; q2 < 2; q2++) for (let j = 0; j < 5; j++) { const q = w - 12 + q2 * 6 + j, u = q + 12; if (q2) kI.push(q, q + 1, u, q + 1, u + 1, u); else kI.push(q, u, q + 1, q + 1, u, u + 1); } k = 1;
    }
    if (I.length) { mk(P, R, I, asphalt); mk(kP, kR, kI, kerb, true); }
  }
}

export function buildTown(road, ter, grp, cell, cut, clear, boardTex) {
  const T = road.R.town, r = rng(41), o = {}, up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), C = new THREE.Color();
  const at = (s, d) => { const p = road.at(s, o); return [p.x - p.tz * d, p.z + p.tx * d]; }, inn = ([a, b], s) => s > a && s < b, tasik = s => inn(T.lake, s), mesh = (g, m, sh = true, far = 1100) => { g.computeBoundingSphere(); const e = new THREE.Mesh(g, m); e.castShadow = sh; e.receiveShadow = true; return cell(e, g.boundingSphere, far); }; /* small things are drawn only from nearby */
  const top = s => { const p = road.at(s, o); return road.height(s, p.wr + 1) + .13; }; // the grass of the divider
  // the divider: mown grass from kerb to kerb
  for (let a = 0; a < road.n - 1; a += 60) { const P = [], N = [], E = [], I = []; let k = 0; for (let i = a; i <= Math.min(road.n - 1, a + 60); i++) { const s = road.sAt(i), c = dual(road, s); if (!c) { k = 0; continue; } const w = road.at(s, o).wr + .27, e = c - HALF - .27, y = top(s), v = P.length / 3; for (const [d, h] of [[w, 0], [(w + e) / 2, Math.min(.2, (e - w) * .03)], [e, 0]]) { const [x, z] = at(s, d); P.push(x, y + h, z); N.push(0, 1, 0); E.push(1.4); } if (k) for (const j of [0, 1]) { const q = v - 3 + j; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } k = 1; }
    if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); mesh(g, ter.mat, false); } }
  // clipped leaves: small light and dark flecks
  const leafT = tex(256, 256, (c, w) => { c.fillStyle = '#6d6d6d'; c.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = 60 + r() * 195; c.fillStyle = `rgb(${v},${v},${v * .9})`; const x = r() * w, y = r() * w, l = 3 + r() * 5; for (const dx of [0, -w]) for (const dy of [0, -w]) { c.beginPath(); c.ellipse(x + dx, y + dy, l, l * .45, r() * 3, 0, 7); c.fill(); } } }); leafT.wrapS = leafT.wrapT = THREE.RepeatWrapping; const leafy = (o2 = {}) => U({ map: leafT, ...o2 });
  const lump = (sx, sy, sz, y, f = .16) => { let g = new THREE.IcosahedronGeometry(1, 4); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); uv.push(Math.abs(Math.atan2(V.z, V.x)) * 1.6, V.y * 1.9); const k = 1 + (fbm(V.x * 3 + 7, V.y * 3 + V.z * 3.3, 3) - .5) * f * 2; p.setXYZ(i, V.x * sx * k, V.y * sy * k + y, V.z * sz * k); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  const eggG = lump(1, 1.55, 1, 1.45), p0 = eggG.attributes.position; for (let i = 0; i < p0.count; i++) { const k = 1 - Math.max(0, p0.getY(i) - 1.2) * .3; p0.setX(i, p0.getX(i) * k); p0.setZ(i, p0.getZ(i) * k); } eggG.computeVertexNormals();
  const boxG = (() => { const g = new THREE.BoxGeometry(1.5, 1, 11, 3, 2, 22), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = () => (fbm(x * 1.7 + 3, z * 1.1 + y * 2.1, 2) - .5) * .3; uv.setXY(i, z * .7, (Math.abs(n.getY(i)) > .5 ? x : y) * .7); p.setXYZ(i, x + Math.sign(x) * f() * (y > -.4 ? 1 : .3), y + .5 + (y > .4 ? f() * .7 : 0), z + f()); } g.computeVertexNormals(); return g; })();
  // what grows in the divider: egg-shaped conifers by the lake, palms and clipped box hedges on the wide ring road, round shrubs elsewhere
  const stem = new THREE.CylinderGeometry(.07, .09, .8, 6).translate(0, .35, 0), egg = [], ball = [], small = [], box = [], palms = [], rows = clear.rows = [];
  for (let s = 40, k = 0; s < road.len - 40; s += 11, k++) { const c = dual(road, s); if (!c) continue; const p = road.at(s, o), w = p.wr, g = c - HALF - w, m = w + g / 2, yaw = Math.atan2(p.tx, p.tz), y = top(s);
    if (tasik(s)) { if (g > 1.4) { if (k % 4 === 0) egg.push([...at(s, m), .72 + r() * .28, y]); else for (const q of [0, 5.5]) small.push([...at(s + q, m), .5 + r() * .35, y]); } }
    else if (inn(T.palms, s)) { if ((T.rails || []).some(e => inn(e, s))) continue; if (g > 2.2) { if (k % 9 < 7) box.push([...at(s, m + (g > 6 ? 1 : 0)), 1, y, yaw]); if (k % 7 < 5) palms.push([...at(s + 5.5, m - (g > 6 ? .8 : 0)), .82 + r() * .24, y, r() * 6.28]); } }
    else if (g > 3 && noise(s * .006, 9) > .4 && r() < .75) ball.push([...at(s + r() * 5, m + (r() - .5) * Math.max(0, g - 4) * .6), .75 + r() * .45, y]); }
  const put = (list, geo, mat, tint) => { for (const l of cut(list, e => e)) { const e = new THREE.InstancedMesh(geo, mat, l.length); l.forEach(([x, z, k, y, yaw], i) => { e.setMatrixAt(i, M.compose(V.set(x, y - .03, z), Q.setFromAxisAngle(up, yaw ?? i * 2.4), V2.set(k, k, k))); if (tint) e.setColorAt(i, C.set(tint[i * 7 % tint.length])); }); e.computeBoundingSphere(); e.castShadow = e.receiveShadow = true; cell(e, e.boundingSphere, 500); } };
  put(egg, eggG, leafy(), ['#3c6b35', '#41703a', '#376440']); put(small, lump(.34, 1, .34, .9), leafy(), ['#5a8a45', '#4d7c3c']); put(ball, lump(1, .72, 1, 1.35), leafy(), ['#a5883c', '#6f9a3f', '#b27443', '#87a848', '#5f9440']); put(ball, stem, U({ color: 0x4a3a2a })); put(box, boxG, leafy(), ['#6fa03e', '#649638', '#78a844']);
  // palms: a smooth pale trunk and long fronds that arch over and hang
  if (palms.length) { const frondT = tex(64, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.lineCap = 'round'; for (let y = 6; y < h - 4; y += 4.2) { const l = 30 * Math.sin(Math.min(1, (h - y) / h * 1.5 + .12) * Math.PI / 2) * (y < 40 ? .55 + y / 90 : 1); for (const k of [-1, 1]) { const v = 90 + r() * 90; c.strokeStyle = `rgb(${v * .72},${v},${v * .34})`; c.lineWidth = 3.1; c.beginPath(); c.moveTo(32, y); c.lineTo(32 + k * l, y - 13 - r() * 5); c.stroke(); } } c.strokeStyle = '#a3a860'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, h); c.lineTo(32, 4); c.stroke(); });
    const P = [], uv = [], I = [], H = 8.6, F = 13; for (let f = 0; f < F; f++) { const a = f * 2.4, up0 = 1.15 - f * .085, l = 3.1 + (f % 3) * .2; let x = .1, y = H, t = up0; for (let i = 0; i <= 6; i++) { const w = .62, dr = .16 + .3 * i / 6; for (const k of [-1, 0, 1]) { P.push(Math.cos(a) * x - Math.sin(a) * k * w, y - (k ? dr : 0), Math.sin(a) * x + Math.cos(a) * k * w); uv.push(.5 + k * .5, i / 6); } if (i) for (const j of [0, 1]) { const v = (P.length / 3) - 6 + j; I.push(v, v + 1, v + 3, v + 1, v + 4, v + 3); } x += Math.cos(t) * l / 6; y += Math.sin(t) * l / 6; t -= .36; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { V.set(P[i * 3] * .5, Math.abs(n.getY(i)) + .5, P[i * 3 + 2] * .5).normalize(); n.setXYZ(i, V.x, V.y, V.z); }
    const tr = mergeGeometries([new THREE.CylinderGeometry(.13, .21, 7.4, 9, 4).translate(0, 3.4, 0), new THREE.CylinderGeometry(.09, .15, 1.7, 8).translate(0, 7.9, 0)]), cs = []; for (let i = 0; i < tr.attributes.position.count; i++) { const y = tr.attributes.position.getY(i); cs.push(...(i >= tr.attributes.position.count - 34 ? [.24, .36, .12] : [.42, .39, .33].map(v => v * (.8 + .25 * noise(y * 3, 1))))); } tr.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    put(palms, g, U({ map: frondT, alphaTest: .35, side: THREE.DoubleSide, roughness: .75 }), ['#ffffff', '#e6efd2', '#f4f0c8']); put(palms, tr, U({ vertexColors: true })); }
  // steel guard rails along both edges of the divider
  for (const [a, b] of T.rails || []) { const g = []; for (let s = a; s < b; s += 4) { const c = dual(road, s), p = road.at(s, o), y = top(s); if (!c) continue; const yaw = Math.atan2(p.tx, p.tz); for (const d of [p.wr + .7, c - HALF - .7]) { const [x, z] = at(s, d), [x2, z2] = at(s + 4, d); g.push(BOX(.1, .85, .14).rotateY(yaw).translate(x, y + .4, z)); for (const h of [.58, .74]) g.push(BOX(.07, .11, Math.hypot(x2 - x, z2 - z) + .05).rotateY(Math.atan2(x2 - x, z2 - z)).translate((x + x2) / 2, y + h, (z + z2) / 2)); } if (g.length > 600) mesh(mergeGeometries(g.splice(0)), U({ color: 0x8b9194, metalness: .55, roughness: .45 })); } if (g.length) mesh(mergeGeometries(g), U({ color: 0x8b9194, metalness: .55, roughness: .45 })); }
  // by the lake: a row of trees on each side, and behind it a clipped hedge on thin stems
  const hedge = [], stems = [], [h0, h1] = T.lake; for (const sg of [-1, 1]) {
    const d0 = s => { const c = dual(road, s), p = road.at(s, o); return sg < 0 ? -p.wl : c ? c + HALF : 0; };
    for (let s = h0; s < h1; s += 12.5) { const d = d0(s); if (d && !(sg < 0 && s > 4130 && s < 4620 && (s - h0) / 12.5 % 3 > .5)) /* a wider gap, where the hall shows across the water */ rows.push([...at(s + r() * 2, d + sg * (2.3 + r() * .4)), 2, .8 + r() * .22]); }
    const N = 6, sec = [[-.5, 1], [-.55, 1.62], [-.35, 1.85], [.35, 1.85], [.55, 1.62], [.5, 1]]; let P = [], K = [], I = [], on = 0; const flush = () => { if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I); g.computeVertexNormals(); hedge.push(g); } P = []; K = []; I = []; on = 0; };
    for (let s = h0; s <= h1; s += 1) { const d = d0(s); if (!d || noise(s * .013, sg * 5) < .16) { flush(); continue; } const D = d + sg * 4.4, [x, z] = at(s, D), y = ter.H(x, z), p = road.at(s, o); if ((s - h0) % 2 === 0) stems.push([x, y, z]);
      sec.forEach(([a, b], j) => { const e = (noise(s * 1.7, j * 3.1) - .5) * .3; P.push(x - p.tz * (a + e), y + b + e, z + p.tx * (a + e)); K.push(s * .6, j * .32); });
      if (on) for (let j = 0; j < N; j++) { const v = P.length / 3 - N * 2 + j, u = P.length / 3 - N * 2 + (j + 1) % N; I.push(v, v + N, u, u, v + N, u + N); } on = 1; if (P.length > N * 3 * 90) { const Lp = P.slice(-N * 3), Lk = K.slice(-N * 2); flush(); P = Lp; K = Lk; on = 1; } } flush(); }
  const hm = leafy({ color: 0x74a544, side: THREE.DoubleSide }); for (const g of hedge) mesh(g, hm);
  { const g = new THREE.CylinderGeometry(.035, .05, 1.2, 5).translate(0, .55, 0), m = U({ color: 0x5b4a38 }); for (const l of cut(stems, e => [e[0], e[2]])) { const e = new THREE.InstancedMesh(g, m, l.length); l.forEach((p, i) => e.setMatrixAt(i, M.makeTranslation(p[0], p[1], p[2]))); e.computeBoundingSphere(); cell(e, e.boundingSphere, 250); } }
  // blue signs over the road, on a frame that stands on the verge and in the divider
  for (const [s, a, b] of T.signs || []) { const p = road.at(s, {}), c = dual(road, s), L = -p.wl - 1.2, R = c ? (p.wr + c - HALF) / 2 : p.wr + 1.2, y = road.height(s, 0), g = new THREE.Group(), st = U({ color: 0x9aa0a3, metalness: .4, roughness: .5 }), add = (w, h, l, x, yy, z = 0, m = st) => { const e = new THREE.Mesh(BOX(w, h, l), m); e.position.set(x, yy, z); e.castShadow = true; g.add(e); };
    add(.35, 8.4, .35, L, 3.8); add(.35, 8.4, .35, R, 3.8); for (const h of [6.3, 7.6]) add(R - L, .18, .18, (L + R) / 2, h); const bl = U({ color: 0x12469c }), W = (p.wl + p.wr) / 2 - .3; [a, b].forEach((l, i) => { const t = boardTex(l, '#12469c', '#fff', 512, 300), m = U({ map: t, roughness: .45 }); add(W, W * .585, .1, (i ? 1 : -1) * (W / 2 + .1), 7.05, .2, [bl, bl, bl, bl, m, st]); });
    g.position.set(p.x, y, p.z); g.rotation.y = Math.atan2(-p.tx, -p.tz); grp.add(g); clear.push([...at(s, L), 5]); }
  for (const [s0, s1, d0, d1, R] of T.open || []) for (let s = s0; s <= s1; s += R) for (let d = d0; d <= d1; d += R) clear.push([...at(s, d), R]); // open grass
  for (const [x, z, y, yaw] of T.hall || []) { hall((g, m) => mesh(g, m, false, 7000), x, z, y, yaw); clear.push([x, z, 175]); }
  if (road.over) flyovers(road, ter, mesh, clear); if (road.rail) railway(road, ter, mesh, clear);
  return { tasik, mid: s => s > T.lake[0] && dual(road, s) > 0, top };
}

// the convention centre on its hill: a wide thin roof, raised at both ends, over a ring of dark glass
function hall(mesh, X, Z, Y, yaw) {
  const roofM = U({ color: 0xb9bdbd, metalness: .25, roughness: .45, side: THREE.DoubleSide }), glass = U({ color: 0x1c2a2e, metalness: .5, roughness: .18 }), pale = U({ color: 0xb4aa9a }), rib = U({ color: 0xd8dad8 }), A = 74, B = 62, N = 72, set = g => g.rotateY(yaw).translate(X, Y, Z);
  const edge = t => 17 + 6 * Math.cos(2 * t), P = [], I = [], rings = [[.0, 3.5, 1], [.35, 3, 1], [.7, 1, .8], [1, 0, 1], [1, -1.4, 1], [.72, -3.2, .5]]; for (const [k, h, w] of rings) for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2; P.push(Math.cos(t) * A * k, k < .5 ? 18 + h : 17 + (edge(t) - 17) * w * k * k + h, Math.sin(t) * B * k); }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; I.push(a, b, a + N, b, b + N, a + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); mesh(set(g), roofM);
  mesh(set(new THREE.CylinderGeometry(1, .86, 16, N, 1, true).scale(52, 1, 43).translate(0, 8, 0)), glass); mesh(set(new THREE.CylinderGeometry(1, 1.12, 26, N).scale(64, 1, 55).translate(0, -12, 0)), pale); mesh(set(new THREE.SphereGeometry(1, 40, 8, 0, 7, 0, 1.2).scale(26, 6, 21).translate(0, 20, 0)), roofM);
  const ribs = []; for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2; ribs.push(BOX(.5, 16.5, .7).rotateX(-.42).rotateY(Math.PI / 2 - t).translate(Math.cos(t) * 50, 8, Math.sin(t) * 41.4).toNonIndexed()); } mesh(set(mergeGeometries(ribs)), rib);
}

// is this place on the ridden road or on the other carriageway, or within m metres of them?
function onRoad(road, x, z, m) { for (const l of road.legs(x, z) || []) { if (!l) continue; const p = road.at(l.s, {}), c = dual(road, l.s); if (l.d > -p.wl - m && l.d < p.wr + m || c && Math.abs(l.d - c) < HALF + m) return true; } return false; }
const join = (mesh, parts) => { for (const [m, l] of parts) mesh(mergeGeometries(l.map(g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; })), m); parts.clear(); };

// roads that pass over this one, on concrete decks, with a grass bank at each end
function flyovers(road, ter, mesh, clear) {
  const conc = U({ color: 0x9c998f }), pale = U({ color: 0xaaa79c }), steel = U({ color: 0x8d9296, metalness: .4, roughness: .5 }), parts = new Map(), add = (m, g) => (parts.get(m) || parts.set(m, []).get(m)).push(g);
  for (const [w, ...f] of road.over) {
    const L = []; for (let i = 0; i < f.length; i += 2) L.push([f[i], f[i + 1]]); const S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const len = S[S.length - 1];
    const at = d => { let i = 1; while (i < L.length - 1 && S[i] < d) i++; const t = (d - S[i - 1]) / (S[i] - S[i - 1]), p = L[i - 1], q = L[i], l = S[i] - S[i - 1]; return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, ux: (q[0] - p[0]) / l, uz: (q[1] - p[1]) / l }; };
    let y = -99; for (let d = 0; d <= len; d += 3) { const p = at(d), l = road.legs(p.x, p.z)?.[0]; if (l && Math.abs(l.d) < 32) y = Math.max(y, road.at(l.s, {}).y); } y += 7.3; // the top of the deck: 5.9 m clear below
    const h = w / 2, sec = [[-h, -.25], [-h, .9], [-h + .25, .9], [-h + .25, 0], [h - .25, 0], [h - .25, .9], [h, .9], [h, -.25], [h - .9, -.45], [h - 1.2, -1.4], [-h + 1.2, -1.4], [-h + .9, -.45]], N = sec.length, P = [], I = [], n = Math.ceil(len / 8);
    for (let i = 0; i <= n; i++) { const p = at(len * i / n); for (const [e, t] of sec) P.push(p.x - p.uz * e, y + t, p.z + p.ux * e); if (i) for (let j = 0; j < N; j++) { const v = (i - 1) * N + j, u = (i - 1) * N + (j + 1) % N; I.push(v, u, v + N, u, u + N, v + N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); add(conc, q);
    const yaw = p => Math.atan2(p.ux, p.uz); let last = -99; for (let d = 5; d < len - 4; d += 1.5) { const p = at(d), side = [-h * .55, h * .55].map(e => [p.x - p.uz * e, p.z + p.ux * e]); if (d - last < 17 || side.some(c => onRoad(road, ...c, 1.5))) continue; last = d; add(pale, BOX(w - 2, 1, 1.3).rotateY(yaw(p)).translate(p.x, y - 1.9, p.z)); for (const [x, z] of side) { const gy = ter.H(x, z); add(pale, new THREE.CylinderGeometry(.55, .55, y - 1.4 - gy + 1, 12).translate(x, (y - 1.4 + gy - 1) / 2, z)); clear.push([x, z, 2]); } }
    for (let d = 0; d <= len; d += 7) { const p = at(d); clear.push([p.x, p.z, h + 2]); }
    // the banks: grass, level with the deck where they meet it, down to the ground
    for (const e of [0, 1]) { const p = at(e ? len : 0), sg = e ? 1 : -1, P = [], A = [], I = [], M = 14, far = Math.max(8, Math.min(70, (y - ter.H(p.x + p.ux * sg * 30, p.z + p.uz * sg * 30)) * 7)), W = 9; let bad = false;
      for (let i = 0; i <= M; i++) { const t = i / M, d = sg * (t * far - 2.5); for (let j = 0; j < W; j++) { const u = j / (W - 1) * 2 - 1, crest = Math.max(0, Math.abs(u) - .4) / .6, wide = h + .3 + crest * 15, x0 = p.x + p.ux * d - p.uz * Math.sign(u) * (crest ? wide : Math.abs(u) / .4 * (h + .3)), z0 = p.z + p.uz * d + p.ux * Math.sign(u) * (crest ? wide : Math.abs(u) / .4 * (h + .3)), gy = ter.H(x0, z0), k = (1 - t) * (1 - crest); const rd = onRoad(road, x0, z0, 1.2); if (rd && k > .15) bad = true; P.push(x0, rd ? gy - 1 : gy - .4 + Math.max(0, y - .05 - gy) * k, z0); A.push(8); } if (i) for (let j = 0; j < W - 1; j++) { const v = (i - 1) * W + j, a = [v, v + 1, v + W, v + 1, v + W + 1, v + W]; if (e) a.reverse(); I.push(...a); } if (i % 3 === 0) clear.push([p.x + p.ux * d, p.z + p.uz * d, h + 7]); }
      if (bad) continue; const front = []; for (let j = 0; j < W; j++) front.push(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); const b = P.length / 3; for (let j = 0; j < W; j++) { P.push(front[j * 3] - p.ux * sg * 5, ter.H(front[j * 3] - p.ux * sg * 5, front[j * 3 + 2] - p.uz * sg * 5) - .4, front[j * 3 + 2] - p.uz * sg * 5); A.push(8); } for (let j = 0; j < W - 1; j++) { const a = [b + j, b + j + 1, j, b + j + 1, j + 1, j]; if (e) a.reverse(); I.push(...a); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); mesh(g, ter.mat); }
    join(mesh, parts);
  }
}

// a raised railway on concrete piers. Where it passes over the road, it stands on a frame with a leg on either side
function railway(road, ter, mesh, clear) {
  const L = road.rail, n = L.length, conc = U({ color: 0xa9a59b }), pale = U({ color: 0xb9b5aa }), steel = U({ color: 0x8d9296, metalness: .4, roughness: .5 }), dark = U({ color: 0x24272a, roughness: .7 }), wood = U({ color: 0x6b4d33 }), [sx, sz, a, b, yaw] = road.stn;
  const S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const G = L.map(([x, z]) => { const q = road.project(x, z); return Math.max(ter.dem(x, z), Math.abs(q.d) < 45 ? road.at(q.s, {}).y : -99); }), Y = G.map((_, i) => { let t = 0, c = 0; for (let j = -14; j <= 14; j++) { const k = Math.max(0, Math.min(n - 1, i + j)), w = 15 - Math.abs(j); t += G[k] * w; c += w; } return t / c + 11.5; }); // top of the deck
  const at = d => { let i = 1; while (i < n - 1 && S[i] < d) i++; const t = (d - S[i - 1]) / (S[i] - S[i - 1]), p = L[i - 1], q = L[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, y: Y[i - 1] + (Y[i] - Y[i - 1]) * t, ux: (q[0] - p[0]) / l, uz: (q[1] - p[1]) / l }; };
  const parts = new Map(), add = (m, g) => (parts.get(m) || parts.set(m, []).get(m)).push(g), flush = () => join(mesh, parts), on = (x, z, m) => onRoad(road, x, z, m);
  const box = (m, w, h, l, x, y, z, u, d = 0) => add(m, BOX(w, h, l).rotateY(Math.atan2(u.ux, u.uz)).translate(x - u.uz * d, y, z + u.ux * d)); let legs = 0;
  const sec = [[-4.6, 0], [-4.6, .95], [-4.4, .95], [-4.4, .1], [4.4, .1], [4.4, .95], [4.6, .95], [4.6, 0], [2.2, -.5], [1.7, -2], [-1.7, -2], [-2.2, -.5]], N = sec.length, end = S[n - 1];
  for (let d0 = 0; d0 < end - 1; d0 += 144) { const P = [], I = []; let k = 0; for (let d = d0; d <= Math.min(end, d0 + 144); d += 6) { const p = at(d); sec.forEach(([e, h]) => P.push(p.x - p.uz * e, p.y + h, p.z + p.ux * e)); if (k++) for (let j = 0; j < N; j++) { const v = (k - 2) * N + j, u = (k - 2) * N + (j + 1) % N; I.push(v, u, v + N, u, u + N, v + N); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); add(conc, f);
    for (let d = d0; d < Math.min(end, d0 + 144); d += 6) { const p = at(d + 3); for (const e of [-4.5, 4.5]) box(steel, .05, .05, 6.1, p.x, p.y + 1.45, p.z, p, e); for (const e of [-4.5, 4.5]) box(steel, .05, .5, .05, p.x, p.y + 1.2, p.z, p, e); }
    for (let d = d0; d < Math.min(end, d0 + 144); d += 36) { let p = null; for (const k of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { const q = at(Math.max(0, Math.min(end, d + k))); if (!on(q.x, q.z, 2.6)) { p = q; break; } }
      if (p) { const y = ter.H(p.x, p.z), h = p.y - 2 - y; box(pale, 2, h - 1, 2, p.x, y + (h - 1) / 2 - .5, p.z, p); box(pale, 6.4, 1.1, 2.2, p.x, p.y - 2.5, p.z, p); clear.push([p.x, p.z, 3.5]); continue; }
      p = at(d); const leg = sg => { for (let k = 6; k < 34; k += .75) if (!on(p.x - p.uz * sg * k, p.z + p.ux * sg * k, 1.6)) return sg * k; return 0; }, l = leg(-1), q = leg(1); if (!l || !q) continue; legs++; for (const k of [l, q]) { const x = p.x - p.uz * k, z = p.z + p.ux * k, y = ter.H(x, z); box(pale, 1.8, p.y - 2 - y, 1.8, x, (p.y - 2 + y) / 2 - .5, z, p); clear.push([x, z, 3]); } box(pale, q - l + 1.8, 1.7, 2.2, p.x, p.y - 2.85, p.z, p, (l + q) / 2); }
    flush(); }
  for (let d = 0; d < end; d += 9) { const p = at(d); clear.push([p.x, p.z, 7]); }
  // the station: a dark hall under the tracks, timber screens above, and one long sloping roof
  let e = null; for (let d = 0; d < end; d += 3) { const p = at(d), k = Math.hypot(p.x - sx, p.z - sz); if (!e || k < e.k) e = { ...p, k }; } const len = Math.max(a, b), wid = Math.min(24, Math.min(a, b)), gy = ter.H(sx, sz), u = e, X = sx, Z = sz, y = e.y, along = (m, w, h, l, yy, d, t) => add(m, BOX(w, h, l).rotateY(Math.atan2(u.ux, u.uz)).translate(X - u.uz * d + u.ux * t, yy, Z + u.ux * d + u.uz * t));
  along(dark, wid - 3, y - gy - 5.2, len - 10, (y + gy + 2.4) / 2, 0, 0); for (let t = -len / 2 + 6; t <= len / 2 - 6; t += 12) for (const d of [-wid / 2 + 1, wid / 2 - 1]) along(pale, 1, y - gy + 1, 1, (y + gy) / 2, d, t);
  for (const d of [-wid / 2, wid / 2]) { along(steel, .5, 1.1, len, y - .2, d, 0); for (let t = -len / 2 + 5; t < len / 2 - 4; t += 9.6) along(((t + len) / 9.6 | 0) % 4 === 3 ? dark : wood, .25, 5, 8.8, y + 3.4, d, t + 4); for (let t = -len / 2 + 3; t < len / 2; t += 1.2) along(dark, .32, 5, .12, y + 3.4, d, t); }
  { const g = BOX(wid + 3, .45, len + 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) + wid / 2) * .13); g.computeVertexNormals(); add(steel, g.rotateY(Math.atan2(u.ux, u.uz)).translate(X, y + 6.3, Z)); }
  flush(); for (let t = -len / 2; t <= len / 2; t += 10) clear.push([X + u.ux * t, Z + u.uz * t, wid / 2 + 5]); road.railInfo = { portals: legs, top: y - gy };
}
