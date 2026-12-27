// Djuren på ön. Varje djur är en grupp med lösa delar som kan röra sig.
import * as THREE from 'three';
import { Kit, damp, wrap } from './kit.js';

const part = (g, kit, p = [0, 0, 0]) => { const m = kit.mesh(); m.position.set(...p); g.add(m); return m; };

function crab() {
  const g = new THREE.Group(), R = '#f2503b', D = '#c9352a';
  const b = part(g, new Kit().ball([D, '#ff7a55'], [0, 0, 0], [1.25, 0.78, 0.9]).ball('#ffb08a', [0, -0.2, 0.42], [0.8, 0.45, 0.5])
    .rod(D, [-0.42, 0.5, 0.3], [-0.48, 1.05, 0.35], 0.09).rod(D, [0.42, 0.5, 0.3], [0.48, 1.05, 0.35], 0.09).ball('#fff', [-0.48, 1.2, 0.38], 0.3).ball('#fff', [0.48, 1.2, 0.38], 0.3).eye([-0.43, 1.2, 0.64], 0.13).eye([0.43, 1.2, 0.64], 0.13)
    .ring('#7a1f1c', [0, 0.12, 0.86], [0.27, 0.05], [-0.25, 0, Math.PI], Math.PI).ball('#ff9e80', [-0.62, 0.12, 0.66], [0.17, 0.11, 0.07]).ball('#ff9e80', [0.62, 0.12, 0.66], [0.17, 0.11, 0.07]), [0, 0.95, 0]);
  const legs = new Kit(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -0.45 + i * 0.4; legs.rod(D, [s * 0.95, 0.85, z], [s * 1.6, 0.75, z * 1.4], 0.12).rod(D, [s * 1.6, 0.75, z * 1.4], [s * 1.8, 0.05, z * 1.6], 0.1); } part(g, legs);
  const claw = s => part(g, new Kit().rod(D, [0, 0, 0], [s * 0.45, 0.45, 0.15], 0.14).ball(R, [s * 0.62, 0.9, 0.2], [0.42, 0.5, 0.3]).cone(R, [s * 0.4, 1.42, 0.2], [0.18, 0.6], [0, 0, s * 0.25]).cone(R, [s * 0.86, 1.38, 0.2], [0.2, 0.65], [0, 0, -s * 0.2]), [s * 1.05, 1.05, 0.35]);
  const arms = [claw(-1), claw(1)];
  g.anim = (t, joy) => { b.position.y = 0.95 + Math.abs(Math.sin(t * (joy ? 9 : 2.4))) * (joy ? 0.4 : 0.06); arms[0].rotation.z = Math.sin(t * (joy ? 11 : 2.4)) * 0.28 + (joy ? -0.2 : 0); arms[1].rotation.z = -Math.sin(t * (joy ? 11 : 2.4) + 0.6) * 0.28 + (joy ? 0.2 : 0); };
  g.r = 1.7; return g;
}

function owl() {
  const g = new THREE.Group(), B = '#8a6a9e', D = '#6a4c82';
  part(g, new Kit().cyl(['#7b5236', '#a8764c'], [0, 0.55, 0], [1.15, 1.35, 1.1]).cyl('#e6bd85', [0, 1.11, 0], [1.05, 1.05, 0.04]).ring('#c4925c', [0, 1.13, 0], [0.62, 0.03], [Math.PI / 2, 0, 0]));
  const b = part(g, new Kit().ball([D, B], [0, 0.95, 0], [0.92, 1.05, 0.8]).ball('#f3e3cf', [0, 0.75, 0.32], [0.62, 0.75, 0.55]).ball('#ff9d2e', [-0.32, 0.02, 0.4], [0.2, 0.12, 0.3]).ball('#ff9d2e', [0.32, 0.02, 0.4], [0.2, 0.12, 0.3])
    .cone('#b795c7', [-0.2, 0.55, 0.86], [0.1, 0.16], [Math.PI + 0.3, 0, 0], 5).cone('#b795c7', [0.2, 0.55, 0.86], [0.1, 0.16], [Math.PI + 0.3, 0, 0], 5).cone('#b795c7', [0, 0.8, 0.88], [0.1, 0.16], [Math.PI + 0.2, 0, 0], 5), [0, 1.12, 0]);
  const h = part(g, new Kit().ball([B, '#a383b5'], [0, 0, 0], [0.88, 0.74, 0.76]).cone(D, [-0.55, 0.62, 0.1], [0.24, 0.6], [0, 0, 0.35]).cone(D, [0.55, 0.62, 0.1], [0.24, 0.6], [0, 0, -0.35]).ball('#fff6e6', [-0.34, 0.06, 0.5], [0.4, 0.4, 0.26]).ball('#fff6e6', [0.34, 0.06, 0.5], [0.4, 0.4, 0.26]).eye([-0.3, 0.08, 0.74], 0.17).eye([0.3, 0.08, 0.74], 0.17).cone('#ff9d2e', [0, -0.14, 0.8], [0.13, 0.32], [Math.PI * 0.8, 0, 0])
    .ring('#e8392e', [-0.34, 0.06, 0.74], [0.36, 0.04]).ring('#e8392e', [0.34, 0.06, 0.74], [0.36, 0.04]), [0, 2.75, 0.05]);
  const w = [-1, 1].map(s => part(g, new Kit().ball([D, '#7d5b93'], [s * 0.12, -0.55, 0], [0.24, 0.75, 0.5]), [s * 0.86, 2.4, 0]));
  g.anim = (t, joy) => { h.rotation.z = Math.sin(t * 0.8) * 0.16; h.position.y = 2.75 + Math.sin(t * 2) * 0.03; b.scale.y = 1 + Math.sin(t * 2) * 0.015; const f = joy ? 0.9 + Math.sin(t * 16) * 0.8 : 0.08 + Math.max(0, Math.sin(t * 0.9)) * 0.12; w[0].rotation.z = -f; w[1].rotation.z = f; };
  g.r = 1.5; return g;
}

function fox() {
  const g = new THREE.Group(), O = '#f07f2d', D = '#3c2b45', W = '#fff4e2';
  part(g, new Kit().rod(D, [-0.25, 0.15, 0.05], [-0.22, 0.8, 0], 0.15).rod(D, [0.25, 0.15, 0.05], [0.22, 0.8, 0], 0.15).ball(D, [-0.25, 0.12, 0.18], [0.2, 0.14, 0.32]).ball(D, [0.25, 0.12, 0.18], [0.2, 0.14, 0.32]));
  const b = part(g, new Kit().ball(['#d9641c', O], [0, 0, 0], [0.62, 0.85, 0.52]).ball(W, [0, 0.12, 0.26], [0.4, 0.62, 0.32]).box('#3f7fd9', [0, -0.12, 0.3], [0.86, 0.95, 0.5], undefined, 0.2).ball('#ffd02e', [-0.2, 0.05, 0.56], [0.1, 0.12, 0.03]).ball('#e8392e', [0.2, -0.2, 0.56], [0.13, 0.1, 0.03]).ball('#35ad4b', [0, -0.36, 0.56], [0.09, 0.09, 0.03]), [0, 1.45, 0]);
  const tail = part(g, new Kit().ball(O, [0, 0.35, -0.5], [0.3, 0.32, 0.75], [-0.7, 0, 0]).ball(W, [0, 0.95, -1], [0.24, 0.27, 0.42], [-0.7, 0, 0]), [0, 0.95, -0.35]);
  const h = part(g, new Kit().ball(['#e67327', O], [0, 0, 0], [0.78, 0.64, 0.62]).ball(W, [-0.38, -0.18, 0.32], [0.36, 0.3, 0.32]).ball(W, [0.38, -0.18, 0.32], [0.36, 0.3, 0.32]).cone(W, [0, -0.13, 0.78], [0.3, 0.66], [Math.PI / 2, 0, 0]).ball('#2b2140', [0, -0.12, 1.12], 0.12).eye([-0.29, 0.1, 0.55], 0.1).eye([0.29, 0.1, 0.55], 0.1)
    .cone(O, [-0.5, 0.62, 0], [0.28, 0.66], [0, 0, 0.25]).cone(O, [0.5, 0.62, 0], [0.28, 0.66], [0, 0, -0.25]).cone(D, [-0.5, 0.64, 0.1], [0.16, 0.42], [0, 0, 0.25]).cone(D, [0.5, 0.64, 0.1], [0.16, 0.42], [0, 0, -0.25]).ball('#c22f55', [0.08, 0.62, 0], [0.62, 0.2, 0.52], [0, 0, -0.16]).rod('#c22f55', [0.12, 0.76, 0], [0.16, 0.95, 0], 0.05), [0, 2.55, 0.08]);
  const arm = s => part(g, new Kit().rod(O, [0, 0, 0], [s * 0.35, -0.5, 0.25], 0.14).ball(D, [s * 0.4, -0.56, 0.3], 0.18), [s * 0.55, 1.85, 0]);
  const a = [arm(-1), arm(1)];
  a[1].add(new Kit().rod('#c98f55', [0.4, -0.75, 0.3], [0.5, 0.55, 0.45], 0.05).cyl('#c9c5d8', [0.52, 0.66, 0.47], [0.1, 0.08, 0.2]).ball('#8d45c9', [0.54, 0.86, 0.49], [0.13, 0.24, 0.13]).mesh());
  g.anim = (t, joy) => { tail.rotation.y = Math.sin(t * (joy ? 10 : 2)) * 0.45; h.rotation.z = Math.sin(t * 1.3) * 0.09; b.position.y = 1.45 + Math.sin(t * 2) * 0.02; g.children.forEach(() => 0); a[1].rotation.x = joy ? -1.6 + Math.sin(t * 12) * 0.4 : -0.35 + Math.sin(t * 1.6) * 0.18; a[0].rotation.x = joy ? -2.2 + Math.cos(t * 12) * 0.4 : 0; };
  g.r = 1.2; return g;
}

function cow() {
  const g = new THREE.Group(), W = '#fffaf2', K = '#33284a', PK = '#ffb3bd';
  const legs = new Kit(); for (const x of [-0.5, 0.5]) for (const z of [-0.85, 0.85]) legs.rod(W, [x, 0.25, z], [x, 1.1, z], 0.23).cyl(K, [x, 0.13, z], [0.26, 0.29, 0.28]); part(g, legs);
  const b = part(g, new Kit().ball(W, [0, 0, 0], [0.98, 0.86, 1.5]).ball(K, [0.55, 0.3, -0.5], [0.52, 0.5, 0.62]).ball(K, [-0.6, 0.15, 0.35], [0.45, 0.55, 0.5]).ball(K, [-0.2, 0.6, -0.95], [0.5, 0.32, 0.4]).ball(PK, [0, -0.7, -0.6], [0.42, 0.3, 0.42]), [0, 1.65, 0]);
  const tail = part(g, new Kit().rod(W, [0, 0, 0], [0, -0.95, -0.25], 0.07).ball(K, [0, -1.1, -0.28], [0.14, 0.24, 0.14]), [0, 2, -1.42]);
  const h = part(g, new Kit().ball(W, [0, 0, 0], [0.64, 0.66, 0.6]).ball(K, [0.36, 0.2, 0.12], [0.36, 0.42, 0.46]).ball(PK, [0, -0.3, 0.42], [0.54, 0.37, 0.38]).ball('#c96f80', [-0.2, -0.24, 0.77], [0.08, 0.1, 0.05]).ball('#c96f80', [0.2, -0.24, 0.77], [0.08, 0.1, 0.05]).ball('#fff', [0.27, 0.16, 0.5], [0.17, 0.2, 0.1]).eye([-0.27, 0.16, 0.55], 0.1).eye([0.27, 0.16, 0.58], 0.1)
    .ball(W, [-0.78, 0.22, -0.05], [0.34, 0.16, 0.2], [0, 0, -0.25]).ball(K, [0.78, 0.22, -0.05], [0.34, 0.16, 0.2], [0, 0, 0.25]).cone('#f3dca8', [-0.34, 0.72, 0], [0.12, 0.42], [0, 0, 0.3]).cone('#f3dca8', [0.34, 0.72, 0], [0.12, 0.42], [0, 0, -0.3]).ring('#7a3f52', [0, -0.4, 0.73], [0.17, 0.035], [-0.2, 0, Math.PI], Math.PI), [0, 2.45, 1.45]);
  const bell = part(g, new Kit().ring('#e8392e', [0, 0, 0], [0.5, 0.07], [Math.PI / 2 - 0.5, 0, 0]).cyl('#ffcf33', [0, -0.42, 0.42], [0.12, 0.23, 0.3]).ball('#e0a51f', [0, -0.6, 0.42], 0.08), [0, 1.98, 1.25]);
  g.anim = (t, joy) => { h.rotation.z = Math.sin(t * (joy ? 8 : 1.1)) * (joy ? 0.25 : 0.1); h.rotation.x = Math.sin(t * 0.7) * 0.08; tail.rotation.z = Math.sin(t * 2.6) * 0.6; bell.rotation.z = Math.sin(t * (joy ? 8 : 1.1) - 0.5) * 0.2; b.position.y = 1.65 + Math.sin(t * 2) * 0.015; };
  g.r = 1.9; return g;
}

function moose() {
  const g = new THREE.Group(), B = '#8a5b3e', D = '#6b4330', A = '#e9c48a';
  const legs = new Kit(); for (const x of [-0.45, 0.45]) for (const z of [-0.8, 0.8]) legs.rod('#e3d3c2', [x, 0.2, z], [x, 1, z], 0.16).rod(D, [x, 1, z], [x, 1.7, z], 0.22).cyl('#2b2140', [x, 0.12, z], [0.2, 0.24, 0.24]); part(g, legs);
  part(g, new Kit().ball([D, B], [0, 2.2, -0.05], [0.88, 0.85, 1.4]).ball(B, [0, 2.75, 0.55], [0.6, 0.55, 0.7]).ball('#c9f04a', [0, 2.25, 0.45], [0.95, 0.92, 0.55]).ring('#f4f4f4', [0, 2.25, 0.45], [0.95, 0.09]).ball(D, [0, 2.35, -1.42], 0.17));
  const h = new THREE.Group(); h.position.set(0, 3.3, 1.15); g.add(h);
  part(h, new Kit().ball(B, [0, 0.1, 0.05], [0.48, 0.5, 0.55]).ball(['#7a4d36', '#9a6a49'], [0, -0.22, 0.62], [0.42, 0.4, 0.58]).ball('#4a2d22', [-0.17, -0.2, 1.16], [0.07, 0.1, 0.05]).ball('#4a2d22', [0.17, -0.2, 1.16], [0.07, 0.1, 0.05]).eye([-0.33, 0.24, 0.42], 0.1, [0, -0.5, 0]).eye([0.33, 0.24, 0.42], 0.1, [0, 0.5, 0]).ball(B, [-0.62, 0.3, -0.1], [0.3, 0.14, 0.17], [0, 0, -0.4]).ball(B, [0.62, 0.3, -0.1], [0.3, 0.14, 0.17], [0, 0, 0.4]).ball(D, [0, -0.72, 0.4], [0.13, 0.3, 0.13]).add(new THREE.TorusGeometry(0.2, 0.035, 6, 14, Math.PI), '#4a2d22', [0, -0.34, 1.13], 1, [-0.2, 0, Math.PI]));
  antlers(h, 0.45, 1);
  const lamp = part(g, new Kit().rod('#2b2140', [0, 0, 0], [0, 1.5, 0], 0.06), [0, 0, 0]); lamp.visible = false;
  g.anim = (t, joy) => { h.rotation.z = Math.sin(t * (joy ? 9 : 1)) * (joy ? 0.22 : 0.07); h.rotation.x = joy ? Math.sin(t * 9) * 0.12 : Math.sin(t * 0.8) * 0.05; h.rotation.y = Math.sin(t * 0.6) * 0.18; };
  g.r = 1.8; return g;
}
export function antlers(parent, y, s) {
  const k = new Kit(), A = '#efcf9a';
  for (const q of [-1, 1]) { k.rod(A, [q * 0.2, 0, 0], [q * 0.62, 0.26, 0], 0.09).ball(A, [q * 0.98, 0.45, 0], [0.48, 0.26, 0.13], [0, 0, q * 0.5]); for (let i = 0; i < 4; i++) k.rod(A, [q * (0.72 + i * 0.2), 0.45 + i * 0.09, 0], [q * (0.7 + i * 0.26), 0.88 + i * 0.09, 0.05], 0.075); }
  const m = k.mesh(); m.position.y = y; m.scale.setScalar(s); parent.add(m); return m;
}
export const HOSTS = { crab, owl, fox, cow, moose };

// Små djur som bara finns för att det är roligt.
export function frog() {
  return new Kit().ball(['#3f9a3a', '#7ccf4a'], [0, 0.26, 0], [0.36, 0.28, 0.42]).ball('#d9f0a0', [0, 0.18, 0.18], [0.26, 0.18, 0.24]).ball('#7ccf4a', [-0.19, 0.53, 0.18], 0.14).ball('#7ccf4a', [0.19, 0.53, 0.18], 0.14).eye([-0.19, 0.55, 0.29], 0.07).eye([0.19, 0.55, 0.29], 0.07)
    .ball('#3f9a3a', [-0.36, 0.14, -0.08], [0.15, 0.14, 0.3]).ball('#3f9a3a', [0.36, 0.14, -0.08], [0.15, 0.14, 0.3]).ring('#2c6a2a', [0, 0.32, 0.4], [0.13, 0.022], [-0.3, 0, Math.PI], Math.PI).mesh();
}
export function sheep() {
  const k = new Kit().ball('#fff8ea', [0, 0.85, 0], [0.62, 0.55, 0.8]);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, y = -0.6 + (i / 11) * 1.4, r = Math.sqrt(1 - Math.min(1, y * y)); k.ball('#fff8ea', [Math.cos(a) * r * 0.55, 0.85 + y * 0.45, Math.sin(a) * r * 0.75], 0.27, undefined, 9); }
  for (const x of [-0.28, 0.28]) for (const z of [-0.4, 0.4]) k.rod('#3a2f4d', [x, 0.1, z], [x, 0.45, z], 0.09);
  return k.ball('#3a2f4d', [0, 1.05, 0.88], [0.27, 0.34, 0.3]).ball('#fff8ea', [0, 1.36, 0.78], [0.28, 0.17, 0.25]).ball('#3a2f4d', [-0.34, 1.12, 0.82], [0.17, 0.08, 0.1]).ball('#3a2f4d', [0.34, 1.12, 0.82], [0.17, 0.08, 0.1]).ball('#fff', [-0.12, 1.1, 1.13], 0.075, undefined, 8).ball('#fff', [0.12, 1.1, 1.13], 0.075, undefined, 8).ball('#241a38', [-0.12, 1.1, 1.19], 0.035, undefined, 6).ball('#241a38', [0.12, 1.1, 1.19], 0.035, undefined, 6).mesh();
}
export function car(c) {
  const g = new THREE.Group();
  g.add(new Kit().box(c, [0, 0.75, 0], [1.75, 0.75, 3.4], undefined, 0.3).box(c, [0, 1.35, -0.15], [1.5, 0.75, 1.85], undefined, 0.3).box('#bfe6f2', [0, 1.38, -0.15], [1.54, 0.45, 1.5], undefined, 0.12).box('#bfe6f2', [0, 1.38, -0.15], [1.2, 0.45, 1.9], undefined, 0.12)
    .ball('#fff6c9', [-0.55, 0.78, 1.68], 0.19).ball('#fff6c9', [0.55, 0.78, 1.68], 0.19).ball('#e8392e', [-0.6, 0.78, -1.68], 0.14).ball('#e8392e', [0.6, 0.78, -1.68], 0.14).box('#fffaf0', [0, 0.52, 1.7], [1.3, 0.18, 0.14], undefined, 0.05).mesh());
  g.wheels = []; for (const x of [-0.85, 0.85]) for (const z of [-1.05, 1.05]) { const w = new Kit().cyl('#2b2140', [0, 0, 0], [0.42, 0.42, 0.34], [0, 0, Math.PI / 2]).cyl('#fff', [0, 0, 0], [0.2, 0.2, 0.37], [0, 0, Math.PI / 2], 8).box('#c9c5d8', [0, 0, 0], [0.38, 0.1, 0.34], undefined, 0.02).mesh(); w.position.set(x, 0.42, z); g.add(w); g.wheels.push(w); }
  return g;
}
export function balloon(color, drawIcon) {
  const g = new THREE.Group(), top = new THREE.Group(); g.add(top); g.top = top;
  const b = new Kit().ball(color, [0, 0, 0], [2.5, 2.9, 2.5], undefined, 26).cone(color, [0, -3, 0], [0.4, 0.5]).mesh(); top.add(b);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; drawIcon(cv.getContext('2d'));
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  g.sign = new THREE.Mesh(new THREE.CircleGeometry(1.75, 32), new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.3 })); top.add(g.sign);
  g.string = new Kit().rod('#fffaf0', [0, 0, 0], [0, 1, 0], 0.03).mesh(false); g.add(g.string);
  return g;
}
export function lookAtFlat(o, x, z, dt) { const a = Math.atan2(x - o.position.x, z - o.position.z); o.rotation.y += wrap(a - o.rotation.y) * (1 - Math.exp(-4 * dt)); }
export { damp };
