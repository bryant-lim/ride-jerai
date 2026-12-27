// Sights along the road that belong to one route: the reservoir, and the clock tower at Fraser's Hill.
// The tower is drawn from descriptions: four-sided, mock Tudor, creepers on every side. Its proportions are a guess.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './atmos.js';
import { noise, rng, tex } from './util.js';

// which places lie in the lake: the real outline, on a 10 m grid
export function lakeMask(w) {
  const C = 10, xs = w.p.map(p => p[0]), zs = w.p.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / C), nz = Math.ceil((Math.max(...zs) - z0) / C), M = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) { const z = z0 + (j + .5) * C, X = []; for (const r of [w.p, ...w.i]) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (a[1] > z !== b[1] > z) X.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - x0) / C - .5)); i < nx && x0 + (i + .5) * C < X[k + 1]; i++) M[j * nx + i] = 1; }
  return (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i >= 0 && j >= 0 && i < nx && j < nz && M[j * nx + i] === 1; };
}
export function lake(w, atmos) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(w.m.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), m = new THREE.MeshStandardMaterial({ color: 0x1d4a45, roughness: .16, metalness: 0, envMapIntensity: 1.15 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: G.uNoise, uTime: G.uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform float uTime; varying vec3 vW;')
      .replace('#include <map_fragment>', 'vec4 wa=texture2D(uNoise,vW.xz*.0031), wb=texture2D(uNoise,vW.xz*.021+uTime*.0021); diffuseColor.rgb*=mix(.7,1.25,wa.r*.7+wb.g*.3);')
      .replace('#include <normal_fragment_maps>', 'float wd=length(vW-cameraPosition); vec2 wr=(texture2D(uNoise,vW.xz*.11+uTime*vec2(.011,.007)).rg-.5)*(1.-smoothstep(40.,260.,wd))+(texture2D(uNoise,vW.zx*.019-uTime*vec2(.003,.004)).rg-.5)*.7*(1.-smoothstep(300.,1800.,wd)); normal=normalize(normal+(viewMatrix*vec4(wr.x,0.,wr.y,0.)).xyz*.16);');
  };
  atmos.useEnv(m); const e = new THREE.Mesh(g, m); e.position.y = w.y; e.receiveShadow = true; g.computeBoundingSphere(); return e;
}

export function clockTower() {
  const r = rng(77), out = new THREE.Group(), U = o => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o }), put = (g, m, x = 0, y = 0, z = 0, ry = 0) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.rotation.y = ry; e.castShadow = e.receiveShadow = true; out.add(e); return e; };
  const box = (w, h, l, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); if (ry) g.rotateY(ry); return g; }, four = f => [0, 1, 2, 3].flatMap(k => f(k * Math.PI / 2));
  // rough granite, in courses
  const stoneT = tex(256, 256, (c, w) => { c.fillStyle = '#6f6b63'; c.fillRect(0, 0, w, w); for (let y = 0, k = 0; y < w; y += 32, k++) for (let x = k % 2 ? -24 : 0; x < w;) { const l = 34 + r() * 30, v = 118 + r() * 62; c.fillStyle = `rgb(${v},${v * .97},${v * .9})`; c.beginPath(); c.roundRect(x + 2, y + 2, l - 4, 28, 7); c.fill(); for (let i = 0; i < 26; i++) { const q = r() * 80 + 70; c.fillStyle = `rgba(${q},${q},${q * .92},.35)`; c.fillRect(x + 4 + r() * (l - 9), y + 4 + r() * 23, 2 + r() * 4, 2); } x += l; } }, { repeat: true });
  const stone = U({ map: stoneT }), wall = U({ color: 0xeee8d8 }), beam = U({ color: 0x2c211a, roughness: .8 }), roof = U({ color: 0x7e3f2c, map: tex(128, 128, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 16) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, y, w, 3); c.fillStyle = 'rgba(0,0,0,.13)'; for (let x = (y / 16 % 2) * 8; x < w; x += 16) c.fillRect(x, y, 2, 16); } }, { repeat: true }) }), iron = U({ color: 0x22262a, metalness: .6, roughness: .45 });
  const uvs = (g, k) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u.setXY(i, (ax > .5 ? p.getZ(i) : p.getX(i)) * k, (ay > .7 ? p.getZ(i) : p.getY(i)) * k); } return g; };
  // round bed with a low stone rim, then the stone shaft on a plinth
  put(new THREE.CylinderGeometry(1.98, 2.02, .9, 40, 1, true), Object.assign(stone.clone(), { side: THREE.DoubleSide }), 0, -.02, 0); put(new THREE.CylinderGeometry(1.94, 1.94, .1, 40), U({ color: 0x38422a }), 0, .3, 0);
  put(uvs(new THREE.BoxGeometry(2.3, 1.1, 2.3), .55), stone, 0, .45, 0); put(uvs(new THREE.BoxGeometry(1.96, 4.4, 1.96), .55), stone, 0, 3, 0); put(uvs(new THREE.BoxGeometry(2.14, .16, 2.14), .55), stone, 0, 5.12, 0);
  // the clock room: plaster between dark timbers, a little wider than the shaft and carried on brackets
  const H = 1.13, y0 = 5.2, y1 = 7.35; put(new THREE.BoxGeometry(H * 2, y1 - y0, H * 2), wall, 0, (y0 + y1) / 2, 0);
  const T = four(a => [box(H * 2 + .1, .16, .1, 0, y0 + .08, H, a), box(H * 2 + .1, .16, .1, 0, y1 - .08, H, a), box(.16, y1 - y0, .16, H, (y0 + y1) / 2, H, a), box(.09, y1 - y0, .06, -.82, (y0 + y1) / 2, H + .01, a), box(.09, y1 - y0, .06, .82, (y0 + y1) / 2, H + .01, a), ...[-1, 1].flatMap(k => [box(.3, .08, .06, .98 * k, 6.27, H + .01, a), (() => { const g = new THREE.BoxGeometry(.08, .72, .05); g.rotateZ(.62 * k); g.translate(.6 * k, 5.6, H + .01); g.rotateY(a); return g; })(), (() => { const g = new THREE.BoxGeometry(.1, .5, .1); g.rotateX(.6); g.translate(.75 * k, 4.98, 1.02); g.rotateY(a); return g; })()])]);
  put(mergeGeometries(T), beam);
  // steep tiled roof with deep eaves, and a vane
  { const E = 1.62, h = 1.85, p = [], u = []; for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2), R = (x, y, z) => [x * c + z * s, y, z * c - x * s], q = [[-E, 0, E], [E, 0, E], [E * .52, h * .4, E * .52], [-E * .52, h * .4, E * .52], [0, h, 0]]; for (const t of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) for (const i of t) { p.push(...R(...q[i])); u.push(q[i][0] * .8, Math.hypot(E - q[i][2], q[i][1]) * .8); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); put(g, roof, 0, y1 - .04, 0); put(new THREE.BoxGeometry(E * 2 - .04, .1, E * 2 - .04), beam, 0, y1 - .02, 0); }
  put(new THREE.CylinderGeometry(.03, .05, .95, 8), iron, 0, y1 + 2.15, 0); put(new THREE.SphereGeometry(.09, 12, 8), iron, 0, y1 + 1.85, 0); put(new THREE.BoxGeometry(.62, .04, .03), iron, 0, y1 + 2.45, 0, .5);
  // four dials that tell the time of the ride
  const dialT = tex(512, 512, (c, w) => { c.fillStyle = '#17181a'; c.beginPath(); c.arc(256, 256, 255, 0, 7); c.fill(); c.fillStyle = '#f7f3e6'; c.beginPath(); c.arc(256, 256, 232, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = '#15171a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 54px Georgia, serif'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { c.save(); c.translate(256, 256); c.rotate(i * Math.PI / 6); c.fillText(t, 0, -170); c.restore(); }); for (let i = 0; i < 60; i++) { c.save(); c.translate(256, 256); c.rotate(i * Math.PI / 30); c.fillRect(i % 5 ? -2 : -4, -226, i % 5 ? 4 : 8, i % 5 ? 12 : 20); c.restore(); } });
  const dial = U({ map: dialT, emissiveMap: dialT, emissive: new THREE.Color(1, .86, .62), emissiveIntensity: 0, roughness: .5 }), hands = [];
  for (let k = 0; k < 4; k++) { const f = new THREE.Group(); f.rotation.y = k * Math.PI / 2; const d = new THREE.Mesh(new THREE.CircleGeometry(.66, 40), dial); d.position.set(0, 6.42, H + .055); f.add(d); const ring = new THREE.Mesh(new THREE.TorusGeometry(.67, .045, 8, 40), beam); ring.position.copy(d.position); f.add(ring); const hd = [[.055, .36], [.036, .54]].map(([w, l], i) => { const e = new THREE.Mesh(new THREE.BoxGeometry(w, l, .015).translate(0, l * .42, 0), iron); e.position.set(0, 6.42, H + .075 + i * .015); f.add(e); return e; }); hands.push(hd); out.add(f); }
  // creepers: leaves over the stone on every side, thick below and thinning towards the clock
  const L = []; for (let i = 0; i < 9000 && L.length < 3600; i++) { const a = (r() * 4 | 0) * Math.PI / 2, x = (r() * 2 - 1) * 1.02, y = .85 + r() * 4.7, n = noise(x * 1.7 + a * 9, y * 1.3 + 4); if (n < .22 + (y - .85) / 4.7 * .36 + (Math.abs(x) < .38 && y < 2.3 ? .3 : 0)) continue; L.push([a, x, y, 1.0 + r() * .09]); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, -.6, 0, .5, -.05, .12, 0, .6, 0, -.5, -.05, .12], 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute([0, .2, 1, .3, .2, .9, 0, .5, .9, -.3, .2, .9], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]);
  const lv = new THREE.InstancedMesh(lg, U({ color: 0xffffff, side: THREE.DoubleSide, roughness: .7 }), L.length + 520), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Euler(), V = new THREE.Vector3(), C = new THREE.Color(), one = new THREE.Vector3();
  L.forEach(([a, x, y, d], i) => { Q.setFromEuler(e.set(-.35 + r() * .5, a + (r() - .5) * .9, (r() - .5) * 2.4, 'YXZ')); V.set(x * Math.cos(a) + d * Math.sin(a), y, d * Math.cos(a) - x * Math.sin(a)); lv.setMatrixAt(i, M.compose(V, Q, one.setScalar(.12 + r() * .1))); lv.setColorAt(i, C.setHSL(.27 + r() * .06, .42 + r() * .2, .13 + r() * .13)); });
  for (let i = 0; i < 520; i++) { const a = r() * 6.28, d = 1.38 + r() * .5, fl = r() < .3; Q.setFromEuler(e.set(-1 + r(), r() * 6.28, r() * 2)); lv.setMatrixAt(L.length + i, M.compose(V.set(Math.cos(a) * d, .42 + r() * .26, Math.sin(a) * d), Q, one.setScalar(fl ? .1 : .16 + r() * .1))); lv.setColorAt(L.length + i, fl ? C.setHSL(r() < .5 ? .97 : .13, .8, .5) : C.setHSL(.29, .5, .16 + r() * .1)); } // flowers round the foot
  lv.castShadow = lv.receiveShadow = true; lv.computeBoundingSphere(); out.add(lv);
  return { group: out, update(h, night) { dial.emissiveIntensity = night * .28; for (const [a, b] of hands) { a.rotation.z = -(h % 12) / 12 * Math.PI * 2; b.rotation.z = -(h % 1) * Math.PI * 2; } } };
}
