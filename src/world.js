// Ritar ön: mark, hav, vägar, ramper, hus, träd och pynt.
import * as THREE from 'three';
import { Kit, SEE, lerp, smooth, seeded, clamp } from './kit.js';
import * as L from './land.js';

const { terrainH } = L;
export const PALETTE = {
  grass: '#86c64a', forest: '#4fa256', sand: '#ffe2a0', snow: '#ffffff', field: '#f5c945', deep: '#d9b878',
  road: '#6d6684', line: '#fff6df', plaza: '#f0b9a0', falu: '#c23a2c', white: '#fffaf0', ink: '#2b2140',
};
const RAINBOW = ['#e8392e', '#ff8a1f', '#ffd02e', '#7ccf3a', '#1fae7a', '#25a7dc', '#5a5fd8', '#b04fd0'];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ---------- mark ----------
function terrainMesh() {
  const size = 340, seg = 176, g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const p = g.attributes.position, n = p.count, zone = new Float32Array(n * 4), ground = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i), y = terrainH(x, z), d = L.shoreDist(x, z);
    p.setY(i, y); ground[i] = d;
    const wig = Math.sin(x * 0.21) * 2 + Math.cos(z * 0.24 + x * 0.05) * 2;
    zone[i * 4] = smooth(-1, 1, (Math.max(17 - d, L.ZONES.crab.r + 2 - Math.hypot(x - 95, z - 14)) + wig * 0.5) / 5);   // sand
    zone[i * 4 + 1] = smooth(-1, 1, (52 - Math.hypot(x + 68, z + 54) + wig * 1.5) / 7);                                  // skog
    zone[i * 4 + 2] = smooth(-1, 1, (y - 9.5 + wig * 0.35) / 1.5);                                                       // snö
    zone[i * 4 + 3] = smooth(-1, 1, (15 - Math.max(Math.abs(x + 83) * 1.1, Math.abs(z - 24) * 1.35)) / 3);               // åker
  }
  g.setAttribute('zone', new THREE.BufferAttribute(zone, 4)); g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' }), c = k => ({ value: new THREE.Color(PALETTE[k]) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { cG: c('grass'), cF: c('forest'), cS: c('sand'), cW: c('snow'), cA: c('field'), cD: c('deep'), cP: c('plaza'), cL: c('line') });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zone; varying vec4 vZone; varying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vZone; varying vec3 vP; uniform vec3 cG,cF,cS,cW,cA,cD,cP,cL;
      float disc(float r, float R){ float w = fwidth(r) + .001; return smoothstep(R + w, R - w, r); }
      float edge(float v){ float w = fwidth(v) + .001; return smoothstep(.5 - w, .5 + w, v); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 c = cG * (1. + .045 * edge(.5 + .5 * sin(vP.x * .35 + sin(vP.z * .22) * 1.6)));
      c = mix(c, cF, edge(vZone.y));
      vec3 field = cA * (1. - .1 * edge(.5 + .5 * sin(vP.x * 2.1)));
      c = mix(c, field, edge(vZone.w));
      c = mix(c, cS, edge(vZone.x)); c = mix(c, cD, smoothstep(.25, -.5, vP.y));
      c = mix(c, cW, edge(vZone.z));
      float r = length(vP.xz); c = mix(c, cL, disc(r, 30.7)); vec3 pl = cP * (1. - .035 * edge(.5 + .5 * sin(atan(vP.z, vP.x) * 24.)));
      pl = mix(pl, cL, disc(r, 21.) - disc(r, 20.55)); pl = mix(pl, cL, disc(r, 10.4) - disc(r, 10.)); c = mix(c, pl, disc(r, 30.));
      diffuseColor.rgb = c;`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// ---------- hav med skumkanter ----------
function waterMesh(time) {
  const g = new THREE.CircleGeometry(620, 96); g.rotateX(-Math.PI / 2);
  const inner = new THREE.PlaneGeometry(330, 330, 90, 90).rotateX(-Math.PI / 2);
  const p = inner.attributes.position, d = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) d[i] = -L.shoreDist(p.getX(i), p.getZ(i));
  inner.setAttribute('dist', new THREE.BufferAttribute(d, 1));
  const m = new THREE.MeshLambertMaterial({ color: '#29b3cf' });
  m.onBeforeCompile = s => {
    s.uniforms.t = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float dist; varying float vD; varying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = dist; vW = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec2 vW; uniform float t;')
      .replace('#include <color_fragment>', `
      float wob = sin(vW.x * .31 + t * .6) * .7 + sin(vW.y * .27 - t * .5) * .7;
      float dd = vD + wob;
      vec3 c = mix(vec3(.30,.82,.80), vec3(.045,.42,.62), smoothstep(0., 34., vD));
      float band = smoothstep(.0, .5, dd - .4 - 1.1 * sin(t * .8)) * smoothstep(1.5, 1., dd - .4 - 1.1 * sin(t * .8));
      float b2 = smoothstep(.86, .9, sin(dd * .8 - t * .9)) * smoothstep(17., 5., vD) * smoothstep(3., 5., vD);
      float glint = smoothstep(.965, .985, sin(vW.x * .55 + sin(vW.y * .4 + t) + t * .3) * sin(vW.y * .75 - t * .25)) * .5;
      diffuseColor.rgb = mix(c, vec3(1.), clamp(band * .95 + b2 * .5 + glint, 0., 1.));`);
  };
  const near = new THREE.Mesh(inner, m); near.position.y = -0.02; near.receiveShadow = true;
  const far = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(0.045, 0.42, 0.62) })); far.position.y = -0.6;
  const group = new THREE.Group(); group.add(far, near); return group;
}

// ---------- vägar ----------
function ribbon(c, len, w, up, closed, t0 = 0, t1 = 1) {
  const n = Math.max(2, Math.ceil(len * (t1 - t0) / 1.4)), across = 4, pos = [], idx = [], p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = lerp(t0, t1, i / n); c.getPointAt(u, p); c.getTangentAt(u, t);
    for (let k = 0; k <= across; k++) {
      const o = (k / across - 0.5) * w, x = p.x - t.z * o, z = p.z + t.x * o;
      pos.push(x, terrainH(x, z) + up, z);
      if (i < n && k < across) { const a = i * (across + 1) + k, b = a + across + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
function roads() {
  const k = new Kit(), lines = new Kit();
  L.ROADS.forEach((r, i) => {
    if (r.slope) { k.add(ribbon(r.c, r.len, r.w, 0.09), '#bfe3f7'); return; }
    k.add(ribbon(r.c, r.len, r.w + 0.9, 0.05 + i * 0.002), '#fbeecb');
    k.add(ribbon(r.c, r.len, r.w, 0.085 + i * 0.002), PALETTE.road);
    if (r.line) { const n = Math.round(r.len / 6); for (let j = 0; j < n; j++) lines.add(ribbon(r.c, r.len, 0.28, 0.13, false, j / n, j / n + 2.6 / r.len), PALETTE.line); }
  });
  const len = L.CAR_LOOP.getLength();
  k.add(ribbon(L.CAR_LOOP, len, 7.6, 0.05), '#fbeecb').add(ribbon(L.CAR_LOOP, len, 6.8, 0.1), '#5b5474');
  for (let i = -3; i <= 3; i++) lines.add(box(0.62, 0.02, 6.2), '#ffffff', [L.CROSS.x + i * 1.05, 1.53, L.CROSS.z]);
  k.parts.push(...lines.parts);
  const m = k.mesh(false); return m;
}

function features() {
  const k = new Kit();
  for (const f of L.FEATURES) {
    const y0 = f.y - 0.1, sh = new THREE.Shape(); sh.moveTo(0, -0.6); for (const [s, h] of f.pts) sh.lineTo(s, h + 0.1); sh.lineTo(f.L, -0.6);
    const g = new THREE.ExtrudeGeometry(sh, { depth: f.w, bevelEnabled: false });
    g.translate(-f.L / 2, 0, -f.w / 2).rotateY(-Math.PI / 2 + f.rot);
    k.add(g, f.jetty ? '#c98f55' : f.color, [f.x, y0, f.z]);
    // ljus åkyta
    const top = [], idx = [], P = f.pts; let c = 0;
    for (let i = 1; i < P.length; i++) {
      const [s0, h0] = P[i - 1], [s1, h1] = P[i], hw = f.w / 2 - 0.22;
      top.push(-hw, h0, s0, hw, h0, s0, -hw, h1, s1, hw, h1, s1); idx.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); c += 4;
    }
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); t.setIndex(idx); t.computeVertexNormals();
    t.translate(0, 0.02, -f.L / 2).rotateY(f.rot);
    k.add(t, f.jetty ? '#e0ab70' : '#fff1d6', [f.x, f.y + 0.02, f.z]);
    if (f.jetty) for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.cyl('#a06f3e', [f.x - 9 + i * 3.4, -0.4, f.z + s * 2.3], [0.2, 0.2, 4.4]);
    else { // pil på åkytan
      const e = f.pts.findIndex(q => q[1] > 0.25) || 1, s = Math.min(f.pts[e][0], 2), h = f.pts.reduce((a, q) => q[0] <= s ? q[1] : a, 0);
      const ar = new THREE.Shape([[-0.9, -0.1], [0, 0.8], [0.9, -0.1], [0.9, -0.75], [0, 0.15], [-0.9, -0.75]].map(q => new THREE.Vector2(...q)));
      if (f.pts.length < 20) k.add(new THREE.ShapeGeometry(ar).rotateX(Math.PI / 2).rotateZ(Math.PI).rotateX(-Math.PI / 2 * 0).rotateY(f.rot), f.color, [f.x + f.sin * (s - f.L / 2 - 2.6), terrainH(f.x, f.z) + 0.14, f.z + f.cos * (s - f.L / 2 - 2.6)]);
    }
  }
  return k.mesh();
}

// ---------- hus ----------
function house(w, d, h, color, roof = '#3f3a55', door = '#2f7f77') {
  const k = new Kit(), r = w * 0.52;
  k.box(color, [0, h / 2, 0], [w, h, d], undefined, 0.08);
  const tri = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, r]].map(q => new THREE.Vector2(...q)));
  k.add(new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), color, [0, h - 0.03, 0]);
  const sl = Math.hypot(w / 2, r) + 0.5, an = Math.atan2(r, w / 2);
  for (const s of [-1, 1]) k.box(roof, [s * (w / 4 + 0.12), h + r / 2 + 0.02, 0], [sl, 0.24, d + 0.8], [0, 0, -s * an], 0.08);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(PALETTE.white, [x * w / 2, h / 2, z * d / 2], [0.32, h, 0.32], undefined, 0.04);
  k.box(PALETTE.white, [0, 1.15, d / 2], [1.5, 2.4, 0.2]).box(door, [0, 1.08, d / 2 + 0.06], [1.15, 2.1, 0.2]).ball('#ffd02e', [0.36, 1.05, d / 2 + 0.2], 0.09);
  k.box('#e27b63', [w * 0.27, h + r * 0.75, -d * 0.2], [0.8, 1.7, 0.8]);
  return k;
}
function windows(list, w, d, h, x, y, z, rot) { // tänds på natten
  const c = Math.cos(rot), s = Math.sin(rot);
  const at = (lx, ly, lz, r) => list.push([x + lx * c + lz * s, y + ly, z - lx * s + lz * c, rot + r]);
  for (const q of [-1, 1]) { at(q * w * 0.31, h * 0.58, d / 2, 0); at(q * w * 0.24, h * 0.58, -d / 2, Math.PI); at(w / 2 * q, h * 0.58, 0, q * Math.PI / 2); }
  at(0, h + w * 0.18, d / 2, 0);
}

// ---------- träd ----------
const birch = () => {
  const k = new Kit().cyl(['#e9e2d2', '#fffdf6'], [0, 1.9, 0], [0.13, 0.22, 3.8], undefined, 8);
  for (const [y, a] of [[0.7, 0], [1.3, 2], [1.9, 4], [2.5, 1], [1.05, 3.4]]) k.add(box(0.16, 0.09, 0.16), '#2b2140', [Math.cos(a) * 0.13, y, Math.sin(a) * 0.13], 1, [0, -a, 0]);
  return k.ball(['#5fae3c', '#a6d95a'], [0, 4.3, 0], [1.35, 1.6, 1.35], undefined, 11).ball(['#6bb843', '#b4e067'], [0.8, 3.6, 0.3], [0.85, 0.8, 0.85], undefined, 9).ball(['#5fae3c', '#a6d95a'], [-0.75, 3.8, -0.35], [0.9, 0.95, 0.9], undefined, 9);
};
const spruce = () => {
  const k = new Kit().cyl('#8a5a3b', [0, 0.5, 0], [0.24, 0.3, 1.2]);
  [[1.9, 1.9, 2.3], [3.2, 1.5, 2.1], [4.5, 1.05, 1.9]].forEach(([y, r, h]) => k.cone(['#1f6b55', '#48a06a'], [0, y, 0], [r, h], undefined, 12)); return k;
};
const apple = () => {
  const k = new Kit().cyl('#8a5a3b', [0, 1, 0], [0.2, 0.32, 2.2]).ball(['#4c9c39', '#8ccc4a'], [0, 3, 0], [1.9, 1.6, 1.9]);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 2.2 + (i % 4) * 0.5, r = Math.sqrt(Math.max(0, 1 - ((y - 3) / 1.6) ** 2)) * 1.86; k.ball('#e8392e', [Math.cos(a) * r, y, Math.sin(a) * r], 0.2, undefined, 8); } return k;
};
const bush = () => new Kit().ball(['#4c9c39', '#86c64a'], [0, 0.45, 0], [0.95, 0.7, 0.8], undefined, 10).ball(['#4c9c39', '#9ad455'], [0.6, 0.35, 0.3], [0.55, 0.5, 0.5], undefined, 8).ball('#4b5fd0', [0.2, 0.95, 0.45], 0.11, undefined, 6).ball('#4b5fd0', [-0.35, 0.8, 0.5], 0.11, undefined, 6).ball('#4b5fd0', [0.7, 0.7, 0.62], 0.11, undefined, 6);
const flyShroom = () => { const k = new Kit().cyl('#fff3df', [0, 0.25, 0], [0.12, 0.16, 0.5]).dome('#e8392e', [0, 0.42, 0], [0.42, 0.36, 0.42]); for (let i = 0; i < 6; i++) k.ball('#fff', [Math.cos(i * 2.4) * 0.26, 0.42 + 0.3 - (i % 3) * 0.08, Math.sin(i * 2.4) * 0.26], 0.06, undefined, 6); return k; };
const stone = () => new Kit().ball(['#8f8aa6', '#c9c5d8'], [0, 0.3, 0], [0.95, 0.6, 0.75], undefined, 9);
const flower = c => { const k = new Kit().cyl('#4c9c39', [0, 0.22, 0], [0.03, 0.03, 0.44], undefined, 5); for (let i = 0; i < 5; i++) k.ball(c, [Math.cos(i * 1.257) * 0.12, 0.47, Math.sin(i * 1.257) * 0.12], [0.1, 0.05, 0.1], undefined, 6); return k.ball('#ffd02e', [0, 0.5, 0], 0.07, undefined, 6); };
const tuft = c => { const k = new Kit(); for (let i = 0; i < 4; i++) k.cone(c, [Math.cos(i * 1.6) * 0.12, 0.17, Math.sin(i * 1.6) * 0.12], [0.06, 0.42], [Math.sin(i * 1.6) * 0.4, 0, -Math.cos(i * 1.6) * 0.4], 4); return k; };

function instances(kit, spots, shadow = true) {
  const m = new THREE.InstancedMesh(kit.geometry(), SEE, spots.length), o = new THREE.Object3D(), tint = new THREE.Color();
  spots.forEach((p, i) => { o.position.set(p.x, p.y - 0.04, p.z); o.rotation.y = p.rot; o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.9 + (i * 37 % 20) / 100; m.setColorAt(i, tint.setRGB(v, v, v)); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

// ---------- allt på plats ----------
export function buildWorld(scene) {
  const time = { value: 0 }, world = { time, tick: [], tiles: [], frogs: [], lamps: null };
  const add = o => (scene.add(o), o), rnd = seeded(5);
  add(terrainMesh()); world.water = add(waterMesh(time)); add(roads()); add(features());

  const st = new Kit(), win = [];
  // torget
  st.cyl('#7cbf47', [0, 1.62, 0], [2.7, 2.9, 0.3], undefined, 32);
  // midsommarstången
  const leaf = (p, r, rot) => st.ring(['#3f8f3a', '#7cc04a'], p, [r, 0.17], rot);
  st.rod('#4f9f3f', [0, 1.6, 0], [0, 11, 0], 0.2).rod('#4f9f3f', [-2.6, 8.8, 0], [2.6, 8.8, 0], 0.17); leaf([-2.2, 7.6, 0], 0.85); leaf([2.2, 7.6, 0], 0.85);
  for (let i = 0; i < 26; i++) { const y = 2 + i * 0.34; st.ball(['#ff6f91', '#ffd02e', '#ffffff', '#5a9cf0'][i % 4], [Math.cos(i * 2.3) * 0.24, y, Math.sin(i * 2.3) * 0.24], 0.13, undefined, 6); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i * 0.785; st.ball(['#ff6f91', '#ffffff', '#ffd02e'][i % 3], [s * 2.2 + Math.cos(a) * 0.85, 7.6 + Math.sin(a) * 0.85, 0.16], 0.13, undefined, 6); }
  st.box('#2378e0', [0.75, 10.4, 0], [1.4, 0.9, 0.05], undefined, 0.02).box('#ffd02e', [0.75, 10.4, 0], [1.42, 0.18, 0.07], undefined, 0.02).box('#ffd02e', [0.5, 10.4, 0], [0.18, 0.92, 0.07], undefined, 0.02);

  // stan
  const T = [[28, 93, 0, 6.5, '#f5c945'], [38, 95.5, 0, 6, '#e98aa0'], [47.5, 96, 0, 6.5, '#6fb7d6'], [57.5, 93.5, 0, 6, PALETTE.falu], [73.5, 82, -Math.PI / 2, 7, '#8ecf8a'], [14, 76, Math.PI / 2, 6.5, PALETTE.falu]];
  T.forEach(([x, z, rot, w, c], i) => {
    const y = terrainH(x, z) - 0.15, h = [4.2, 5.4, 4.6, 5, 4.4, 4][i]; st.put(house(w, 6, h, c, i % 2 ? '#3f3a55' : '#8c4a3a', ['#2f7f77', '#5a5fd8', '#e8392e'][i % 3]), [x, y, z], rot + (z > 84 ? Math.PI : 0)); windows(win, w, 6, h, x, y, z, rot + (z > 84 ? Math.PI : 0)); L.blockBox(x, z, rot, w / 2 + 0.4, 3.4);
  });
  // glasskiosken
  const G = [58, 68.5]; const gy = terrainH(...G);
  st.box('#fff5e4', [G[0], gy + 1.3, G[1]], [3.4, 2.6, 2.6]).box('#ff8fab', [G[0], gy + 0.75, G[1]], [3.55, 1.5, 2.75]);
  for (let i = 0; i < 6; i++) st.box(i % 2 ? '#ffffff' : '#ff6f91', [G[0] - 1.65 + i * 0.66, gy + 2.85, G[1]], [0.66, 0.24, 3.6], undefined, 0.05);
  st.cone('#e0a35a', [G[0], gy + 3.9, G[1]], [0.55, 1.6], [Math.PI, 0, 0]).ball('#ffd9e6', [G[0], gy + 5, G[1]], 0.72).ball('#fff3c9', [G[0] + 0.1, gy + 5.8, G[1]], 0.58).ball('#e8392e', [G[0] + 0.1, gy + 6.45, G[1]], 0.17); L.blockBox(...G, 0, 2, 1.7);

  // bondgården
  const by = terrainH(-83, 58) - 0.1; st.put(house(9.5, 12, 5.2, PALETTE.falu, '#4a4460', '#fffaf0'), [-83, by, 58], Math.PI / 2 - 0.25); windows(win, 9.5, 12, 5.2, -83, by, 58, Math.PI / 2 - 0.25); L.blockBox(-83, 58, Math.PI / 2 - 0.25, 5.2, 6.5);
  for (const [x, z] of [[-79, 38], [-81.5, 37], [-80, 39.6], [-47, 65], [-49, 67.4]]) { const y = terrainH(x, z); st.cyl('#eebb3a', [x, y + 0.8, z], [0.95, 0.95, 1.5], [Math.PI / 2, 0, x], 20); L.blockCircle(x, z, 1.05, y + 1.7); }
  for (let i = 0; i < 26; i++) { const a = 0.55 + i * 0.135; if (a > 2.3 && a < 3.25) continue; const x = -64 + Math.cos(a) * 21.5, z = 50 + Math.sin(a) * 21.5, y = terrainH(x, z); st.box(PALETTE.white, [x, y + 0.55, z], [0.2, 1.3, 0.2]); const b = a + 0.0675; for (const h of [0.45, 0.9]) st.box(PALETTE.white, [-64 + Math.cos(b) * 21.5, terrainH(-64 + Math.cos(b) * 21.5, 50 + Math.sin(b) * 21.5) + h, 50 + Math.sin(b) * 21.5], [2.95, 0.16, 0.1], [0, -b + Math.PI / 2, 0], 0.04); if (i % 1 === 0) L.blockCircle(x, z, 0.9, y + 1.1); }

  // stranden: badhytter, parasoller, fyr
  [['#e8392e', 101, -9], ['#2378e0', 105, -6.8], ['#ffd02e', 109, -4.4]].forEach(([c, x, z]) => {
    const y = terrainH(x, z), h = new Kit(); for (let i = 0; i < 6; i++) h.box(i % 2 ? '#fffaf0' : c, [-1.25 + i * 0.5, 1.5, 0], [0.5, 3, 2.6], undefined, 0.03);
    h.add(new THREE.CylinderGeometry(0.01, 2.3, 1.3, 4).rotateY(Math.PI / 4), c, [0, 3.6, 0]).box('#fffaf0', [0, 1.1, 1.3], [1, 2, 0.12]).ball(c, [0.3, 1.1, 1.42], 0.09); st.put(h, [x, y - 0.1, z], 0.5); L.blockCircle(x, z, 1.8);
  });
  for (const [x, z, c] of [[112, 24, '#ff6f91'], [106, 33, '#ffd02e'], [115, 2, '#2fb3a0']]) { const y = terrainH(x, z); st.rod('#fffaf0', [x, y, z], [x + 0.2, y + 2.9, z], 0.08); for (let i = 0; i < 8; i++) st.add(new THREE.ConeGeometry(2, 0.9, 3, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? '#ffffff' : c, [x + 0.2, y + 2.9, z]).add(new THREE.ConeGeometry(1.98, 0.88, 3, 1, true, i * Math.PI / 4, Math.PI / 4).scale(-1, 1, 1), i % 2 ? '#e8e0d8' : c, [x + 0.2, y + 2.88, z]); st.box(c, [x + 1.6, y + 0.06, z + 1], [1.1, 0.08, 2.3], [0, 0.4, 0], 0.03); L.blockCircle(x, z, 0.4); }
  const [fx, fz] = [111, -30], fy = terrainH(fx, fz); L.blockCircle(fx, fz, 3.1);
  st.cyl('#8f8aa6', [fx, fy + 0.3, fz], [3, 3.5, 1.2]); [[0, 2.3, 2.1], [1, 2.1, 1.9], [2, 1.9, 1.7], [3, 1.7, 1.5]].forEach(([i, b, t]) => st.cyl(i % 2 ? '#fffaf0' : '#e8392e', [fx, fy + 2.2 + i * 2.6, fz], [t, b, 2.6]));
  st.cyl('#2b2140', [fx, fy + 11.8, fz], [2.1, 2.1, 0.3]).cone('#e8392e', [fx, fy + 14.6, fz], [1.7, 1.5]);
  world.beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2, 16), new THREE.MeshBasicMaterial({ color: '#fff0a8' })); world.beacon.position.set(fx, fy + 12.9, fz); add(world.beacon);

  // staffli hos räven
  { const x = -4, z = -96, y = terrainH(x, z); st.rod('#a06f3e', [x - 2.6, y, z + 0.4], [x - 1.2, y + 5.4, z], 0.13).rod('#a06f3e', [x + 2.6, y, z + 0.4], [x + 1.2, y + 5.4, z], 0.13).box('#c98f55', [x, y + 1.35, z + 0.4], [5.6, 0.22, 0.5]).box('#fffaf0', [x, y + 3.2, z + 0.25], [5, 3.6, 0.16]); L.blockBox(x, z, 0, 2.8, 0.7); world.easel = { x, y: y + 3.2, z: z + 0.36 }; }
  // toppen
  { const [px, pz] = [65, -51], y = terrainH(px, pz); st.rod('#fffaf0', [px, y, pz], [px, y + 6, pz], 0.1); st.box('#2378e0', [px + 1.3, y + 5.2, pz], [2.5, 1.55, 0.06], undefined, 0.02).box('#ffd02e', [px + 1.3, y + 5.2, pz], [2.52, 0.3, 0.09], undefined, 0.02).box('#ffd02e', [px + 0.9, y + 5.2, pz], [0.3, 1.57, 0.09], undefined, 0.02); L.blockCircle(px, pz, 0.3); }
  // fotbollsmålet
  const goal = { x: -36, z: 9.4 }; { const y = terrainH(goal.x, goal.z); st.rod('#fff', [-39, y, 9.4], [-39, y + 2.3, 9.4], 0.12).rod('#fff', [-33, y, 9.4], [-33, y + 2.3, 9.4], 0.12).rod('#fff', [-39, y + 2.3, 9.4], [-33, y + 2.3, 9.4], 0.12); for (let i = 0; i <= 10; i++) st.rod('#e9f2f0', [-39 + i * 0.6, y + 2.3, 9.4], [-39 + i * 0.6, y, 7.9], 0.025); for (let i = 1; i < 5; i++) st.rod('#e9f2f0', [-39, y + 2.3 - i * 0.46, 9.4 - i * 0.3], [-33, y + 2.3 - i * 0.46, 9.4 - i * 0.3], 0.025); L.blockCircle(-39, 9.4, 0.25); L.blockCircle(-33, 9.4, 0.25); world.goal = goal; }

  // fartpilar
  for (const b of L.BOOSTS) for (let i = 0; i < 3; i++) {
    const s = new THREE.Shape([[-1.5, -0.55], [0, 0.55], [1.5, -0.55], [1.5, 0.05], [0, 1.15], [-1.5, 0.05]].map(q => new THREE.Vector2(...q)));
    const o = (i - 1) * 1.25, x = b.x + Math.sin(b.rot) * o, z = b.z + Math.cos(b.rot) * o, dy = terrainH(x + Math.sin(b.rot), z + Math.cos(b.rot)) - terrainH(x - Math.sin(b.rot), z - Math.cos(b.rot));
    st.add(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).rotateX(Math.PI).rotateX(0).scale(1, 1, -1).rotateX(-Math.atan2(dy, 2)).rotateY(b.rot), ['#ff6f91', '#ff9a4d', '#ffd02e'][i], [x, terrainH(x, z) + 0.2, z]);
  }
  add(st.mesh(true, SEE));

  // fönster och lyktor som tänds på natten
  const winMat = world.winMat = new THREE.MeshLambertMaterial({ color: '#bfe6f2', emissive: '#ffcf5a', emissiveIntensity: 0 });
  const wk = new Kit(), frames = new Kit();
  for (const [x, y, z, r] of win) { wk.add(box(0.95, 1.05, 0.1), '#fff', [x + Math.sin(r) * 0.08, y, z + Math.cos(r) * 0.08], 1, [0, r, 0]); frames.box(PALETTE.white, [x + Math.sin(r) * 0.03, y, z + Math.cos(r) * 0.03], [1.3, 1.4, 0.12], [0, r, 0], 0.03).box(PALETTE.white, [x + Math.sin(r) * 0.14, y, z + Math.cos(r) * 0.14], [0.1, 1.05, 0.05], [0, r, 0], 0.01); }
  add(wk.mesh(false, winMat)); add(frames.mesh(false));
  const lampSpots = []; for (let i = 0; i < 18; i++) { const t = (i + 0.5) / 18, p = L.ROADS[0].c.getPointAt(t), d = L.ROADS[0].c.getTangentAt(t), o = 5; const x = p.x - d.z * o, z = p.z + d.x * o; if (L.FEATURES.some(f => Math.hypot(x - f.x, z - f.z) < f.reach + 1) || L.ROADS.some((r, j) => j && [0, 0.05, 0.1, 0.9, 0.95, 1].some(u => { const q = r.c.getPointAt(u); return Math.hypot(q.x - x, q.z - z) < 5; }))) continue; lampSpots.push({ x, z, y: terrainH(x, z), rot: 0, s: 1 }); L.blockCircle(x, z, 0.28); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.4, x = Math.cos(a) * 29.3, z = Math.sin(a) * 29.3; if (L.FEATURES.some(f => Math.hypot(x - f.x, z - f.z) < f.reach + 4)) continue; lampSpots.push({ x, z, y: 1.5, rot: 0, s: 1 }); L.blockCircle(x, z, 0.28); }
  add(instances(new Kit().cyl('#2b2140', [0, 1.6, 0], [0.08, 0.12, 3.2]).cyl('#2b2140', [0, 3.25, 0], [0.34, 0.2, 0.14]).cone('#2b2140', [0, 4.02, 0], [0.42, 0.3]), lampSpots));
  const bulbs = new Kit(); for (const p of lampSpots) bulbs.ball('#fff', [p.x, p.y + 3.6, p.z], 0.31, undefined, 10);
  add(bulbs.mesh(false, world.lampMat = new THREE.MeshLambertMaterial({ color: '#fff3cf', emissive: '#ffd36b', emissiveIntensity: 0.15 })));
  world.lampSpots = lampSpots;

  // växter
  const okLand = (x, z, d) => d > 15, meadow = (x, z, d) => okLand(x, z, d) && !L.inForest(x, z) && terrainH(x, z) < 8 && !(Math.abs(x + 83) < 15 && Math.abs(z - 24) < 13);
  const trees = [[spruce(), L.scatter(120, 2, (x, z, d) => L.inForest(x, z) && d > 14, 3.3)], [birch(), L.scatter(58, 2.2, (x, z, d) => meadow(x, z, d), 5)], [apple(), L.scatter(12, 2.5, (x, z, d) => meadow(x, z, d) && x < 0 && z > 20, 6)], [spruce(), L.scatter(16, 2, (x, z, d) => okLand(x, z, d) && terrainH(x, z) > 5 && terrainH(x, z) < 11, 3.5)]];
  for (const [k, spots] of trees) { if (!spots.length) continue; add(instances(k, spots)); for (const p of spots) L.blockCircle(p.x, p.z, 0.5 * p.s); }
  const bushes = L.scatter(46, 1.6, meadow, 3); add(instances(bush(), bushes));
  const stones = L.scatter(34, 1.6, (x, z, d) => d > 1 && d < 20, 4); add(instances(stone(), stones)); for (const p of stones) L.blockCircle(p.x, p.z, 0.75 * p.s, p.y + 0.9);
  add(instances(flyShroom(), L.scatter(60, 1.2, (x, z) => L.inForest(x, z), 1.6)));
  for (const c of ['#ffffff', '#ff7aa2', '#7a6bea']) add(instances(flower(c), L.scatter(130, 0.7, meadow, 0.8), false));
  add(instances(tuft('#6fb03d'), L.scatter(420, 0.6, meadow, 0.6), false));

  // pianot: åk över och spela
  for (const [i, t] of L.PIANO.entries()) {
    const m = new THREE.Mesh(new Kit().box('#ffffff', [0, 0, 0], [t.w, 0.16, t.d]).geometry(), new THREE.MeshLambertMaterial({ color: RAINBOW[i], emissive: RAINBOW[i], emissiveIntensity: 0 }));
    m.position.set(t.x, 1.56, t.z); m.receiveShadow = true; add(m); world.tiles.push({ ...t, m, on: false, glow: 0 });
  }
  // studsmattor och studsande svampar
  world.bouncers = L.BOUNCERS.map(b => {
    const k = new Kit(), y = terrainH(b.x, b.z);
    if (b.shroom) { k.cyl('#fff3df', [0, 0.1, 0], [0.8, 1, 0.8]).dome(['#ff6b52', '#e8392e'], [0, 0.35, 0], [b.r, 0.75, b.r]); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.25 + (i % 4) * 0.2; k.ball('#fff', [Math.cos(a) * r * b.r, 0.35 + 0.75 * Math.sqrt(1 - r * r), Math.sin(a) * r * b.r], [0.22, 0.09, 0.22], undefined, 8); } }
    else { k.cyl('#2b2140', [0, 0.2, 0], [b.r * 0.8, b.r * 0.8, 0.12], undefined, 28).ring('#25a7dc', [0, 0.24, 0], [b.r * 0.88, 0.24], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) k.box('#ffd02e', [Math.cos(i * 1.047) * b.r * 0.88, 0.27, Math.sin(i * 1.047) * b.r * 0.88], [0.5, 0.52, 0.3], [0, -i * 1.047 + Math.PI / 2, 0]); }
    const m = k.mesh(); m.position.set(b.x, y, b.z); add(m); return { ...b, y, m, squash: 0 };
  });
  // sol- och månplattan vid fyren
  { const p = L.NIGHT_PAD, k = new Kit().cyl('#2b2140', [0, 0.05, 0], [p.r, p.r + 0.2, 0.2], undefined, 32).cyl('#ffd02e', [0, 0.13, 0], [1.1, 1.1, 0.1]); for (let i = 0; i < 8; i++) k.box('#ffd02e', [Math.cos(i * 0.785) * 1.75, 0.14, Math.sin(i * 0.785) * 1.75], [0.7, 0.08, 0.26], [0, -i * 0.785, 0], 0.03); const m = k.mesh(false); m.position.set(p.x, terrainH(p.x, p.z), p.z); add(m); world.nightPad = m; }

  // segelbåtar, moln och måsar
  const boat = c => new Kit().ball(PALETTE.white, [0, 0.15, 0], [1.1, 0.75, 2.5]).box('#c98f55', [0, 0.72, 0], [1.5, 0.12, 3.6]).rod('#a06f3e', [0, 0.6, 0.3], [0, 6, 0.3], 0.09).add(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [2.3, 0], [0, 4.6]].map(q => new THREE.Vector2(...q))), { depth: 0.06, bevelEnabled: false }).rotateY(Math.PI / 2), c, [0, 1.2, 0.15]).add(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [-1.5, 0], [0, 3.6]].map(q => new THREE.Vector2(...q))), { depth: 0.06, bevelEnabled: false }).rotateY(Math.PI / 2), '#fffaf0', [0, 1.2, 0.5]);
  world.boats = [['#e8392e', 0.35, 158], ['#ffd02e', 1.6, 150], ['#ff8fab', 2.9, 156], ['#5a5fd8', 4.3, 152], ['#35ad4b', 5.4, 160]].map(([c, a, r]) => ({ m: add(boat(c).mesh()), a, r }));
  const cloudMat = world.cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.42, fog: false });
  const ck = new Kit().ball('#fff', [0, 0, 0], [7, 4, 4.5]).ball('#fff', [6, -0.8, 0.5], [5, 3, 3.6]).ball('#fff', [-6, -0.9, 0], [5.4, 2.9, 3.6]).ball('#fff', [2.5, 1.9, 0], [4.4, 3.6, 3.6]).geometry();
  world.clouds = Array.from({ length: 13 }, (_, i) => { const m = new THREE.Mesh(ck, cloudMat); const a = i * 0.483 + rnd() * 0.2, r = 130 + rnd() * 90; m.position.set(Math.cos(a) * r, 58 + rnd() * 22, Math.sin(a) * r); m.rotation.y = -a + Math.PI / 2; m.scale.setScalar(0.8 + rnd() * 0.8); return add(m); });
  const gull = () => { const g = new THREE.Group(), wing = s => { const w = new Kit().box('#ffffff', [s * 0.75, 0, 0], [1.5, 0.08, 0.42]).box('#5b5474', [s * 1.45, 0, 0], [0.3, 0.09, 0.4]).mesh(false); g.add(w); return w; }; g.add(new Kit().ball('#ffffff', [0, 0, 0], [0.24, 0.24, 0.62]).ball('#ffffff', [0, 0.14, 0.55], 0.2).cone('#ff8a1f', [0, 0.12, 0.82], [0.07, 0.26], [Math.PI / 2, 0, 0]).mesh(false)); g.wings = [wing(-1), wing(1)]; return add(g); };
  world.gulls = Array.from({ length: 6 }, (_, i) => ({ m: gull(), a: i * 1.05, r: 20 + i * 4, cx: 100 - (i % 3) * 14, cz: 10 - (i % 2) * 40, y: 13 + i * 1.3 }));

  // himmel
  const sky = world.sky = new THREE.Mesh(new THREE.SphereGeometry(560, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, night: { value: 0 } },
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 top, low; uniform float night;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); }
      void main(){ vec3 c = mix(low, top, smoothstep(-.12, .5, v.y)); vec3 q = floor(v * 95.); vec3 f = fract(v * 95.) - .5;
      float s = step(.988, h(q)) * smoothstep(.34, .08, length(f)); gl_FragColor = vec4(mix(c, vec3(1.,.97,.8), s * night), 1.);
      #include <colorspace_fragment>
      }` })); sky.renderOrder = -1; add(sky);
  world.moon = add(new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff4cf', fog: false, transparent: true })));
  return world;
}

export function tickWorld(w, dt, t, center, night) {
  w.time.value = t;
  for (const b of w.boats) { const a = b.a + t * 0.006, x = Math.cos(a) * b.r, z = Math.sin(a) * b.r; b.m.position.set(x, 0.05 + Math.sin(t * 1.1 + b.a) * 0.16, z); b.m.rotation.set(Math.sin(t * 0.9 + b.a) * 0.05, -a, Math.sin(t * 1.2 + b.a) * 0.07); }
  for (const c of w.clouds) { c.position.x += dt * 0.7; if (c.position.x > 230) c.position.x = -230; }
  for (const g of w.gulls) { const a = g.a + t * 0.35; g.m.position.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(t + g.a), g.cz + Math.sin(a) * g.r); g.m.rotation.y = -a; const f = Math.sin(t * 7 + g.a) * 0.45 * (0.5 + 0.5 * Math.sin(t * 0.6 + g.a)); g.m.wings[0].rotation.z = -f; g.m.wings[1].rotation.z = f; }
  for (const b of w.bouncers) { b.squash = Math.max(0, b.squash - dt * 2.2); const s = Math.sin(b.squash * 22) * b.squash * 0.5; b.m.scale.set(1 + s * 0.12, 1 - s, 1 + s * 0.12); }
  for (const p of w.tiles) { p.glow = Math.max(0, p.glow - dt * 2.4); p.m.material.emissiveIntensity = p.glow * 0.75; p.m.position.y = 1.56 - Math.min(1, p.glow * 2) * 0.07; }
  w.sky.position.set(center.x, 0, center.z); w.moon.position.set(center.x - 190, 128 * clamp(night, 0, 1) - 20, center.z - 330); w.moon.material.opacity = night; w.moon.visible = night > 0.02;
  w.nightPad.rotation.y = t * 0.3; w.beacon.material.color.setScalar(1).lerp(new THREE.Color('#fff0a8'), 0.8 + 0.2 * Math.sin(t * 2));
}
