// Öns form: höjder, vägar, ramper och hinder. Samma siffror ritar världen och styr åkningen.
import { CatmullRomCurve3, Vector3 } from 'three';
import { lerp, smooth, seeded } from './math.js';

// Platta platser. "ring" är cirkeln där man stannar för att starta uppdraget.
export const ZONES = {
  plaza: { x: 0, z: 0, r: 31, h: 1.5 },
  crab: { x: 95, z: 14, r: 19, h: 1.15 },
  owl: { x: -68, z: -54, r: 19, h: 2.1 },
  cow: { x: -64, z: 50, r: 20, h: 1.7 },
  moose: { x: 44, z: 68, r: 27, h: 1.4 },
  fox: { x: -4, z: -80, r: 19, h: 1.8 },
};
export const HILL = { x: 58, z: -58, h: 15, s: 15 };
export const START = { x: 0, z: 27, yaw: Math.PI };
export const LIMIT = 27; // så långt ut på vattnet man kan surfa

const shore = a => 121 + 6 * Math.sin(3 * a + 1) + 3.5 * Math.sin(5 * a + 2.2);
export const shoreDist = (x, z) => shore(Math.atan2(z, x)) - Math.hypot(x, z);

const zoneList = Object.values(ZONES);
export function terrainH(x, z) {
  const d = shoreDist(x, z);
  let h = lerp(-3.4, 1.4, smooth(-16, 9, d));
  h += (Math.sin(x * 0.055 + 1.3) * Math.cos(z * 0.06) + Math.sin((x + z) * 0.035) * 0.8) * 0.5 * smooth(8, 26, d);
  for (const q of zoneList) {
    const e = Math.hypot(x - q.x, z - q.z);
    if (e < q.r * 1.3) h = lerp(h, q.h, 1 - smooth(q.r * 0.86, q.r * 1.3, e));
  }
  const e2 = (x - HILL.x) ** 2 + (z - HILL.z) ** 2;
  const bump = HILL.h * Math.exp(-e2 / (2 * HILL.s ** 2));
  return h + Math.min(bump, 12.6 + (bump - 12.6) * 0.15);
}

// ---------- vägar ----------
const curve = (pts, closed) => new CatmullRomCurve3(pts.map(([x, z]) => new Vector3(x, 0, z)), closed, 'catmullrom', 0.5);
export const ROADS = [
  { w: 7, line: true, c: curve([[60, 8], [46, 34], [2, 50], [-42, 36], [-54, -4], [-46, -38], [-4, -56], [27, -36], [50, -16]], true) },
  { w: 6, c: curve([[0, -28], [-1, -42], [-4, -66]]) },
  { w: 6, c: curve([[0, 28], [1, 40], [2, 50]]) },
  { w: 6, c: curve([[28, 0], [44, 3], [58, 6], [70, 11], [80, 13]]) },
  { w: 6, c: curve([[-28, 0], [-42, -1], [-54, -3]]) },
  { w: 6, c: curve([[45, 33], [45, 40], [44, 46]]) },
  { w: 6, c: curve([[-43, 35], [-48, 41], [-53, 45]]) },
  { w: 6, c: curve([[-45, -39], [-51, -44], [-57, -47]]) },
  { w: 8, slope: true, c: curve([[58, -58], [44, -45], [30, -31]]) },
];
const roadPts = [];
for (const r of ROADS) { r.len = r.c.getLength(); const n = Math.ceil(r.len / 2); for (let i = 0; i <= n; i++) { const p = r.c.getPointAt(i / n); roadPts.push([p.x, p.z, r.w / 2]); } }
export const roadGap = (x, z) => { let g = 99; for (const [a, b, w] of roadPts) g = Math.min(g, Math.hypot(x - a, z - b) - w); return g; };

// Bilarna i stan kör runt, runt kvarteret.
export const CAR_LOOP = curve([[26, 60], [44, 59.5], [62, 60], [66.5, 68], [62, 76.5], [44, 77], [26, 76.5], [21.5, 68]], true);
export const CROSS = { x: 44, z: 59.5, half: 3.4 }; // övergångsstället

// ---------- ramper: en profil [längd, höjd] som dras ut på bredden ----------
const curveUp = (L, H, n = 9, pow = 1.7) => Array.from({ length: n + 1 }, (_, i) => [L * i / n, H * (i / n) ** pow]);
export const FEATURES = [
  { x: -13, z: -6, rot: 0, w: 6.5, pts: [[0, 0], [3.4, 1.35], [6.4, 1.35], [9.8, 0]], color: '#ff6f91' },
  { x: -24.5, z: 9, rot: -Math.PI / 2, w: 11, pts: [...curveUp(4.4, 2.3), [7.6, 2.3], [12.4, 0]], color: '#2a9fc4' },
  { x: 15, z: 9, rot: Math.PI, w: 5.5, pts: Array.from({ length: 41 }, (_, i) => [i * 0.4, 0.82 * Math.sin(Math.PI * i / 10) ** 2]), color: '#ffcf33' },
  { x: -7, z: -20, rot: Math.PI / 2, w: 5, pts: curveUp(4.6, 1.5), color: '#ff8a1f' },
  { x: 27.6, z: -28.4, rot: -Math.PI / 4, w: 7.5, pts: curveUp(5.5, 1.9), color: '#e8392e' },
  { x: 131, z: 14, rot: Math.PI / 2, w: 5, pts: [[0, 0], [3, 1.0], [20, 1.0], [24, 2.0]], color: '#c98f55', jetty: true, base: 0.75 },
  { x: -50, z: -21, rot: 0.2, w: 5, pts: curveUp(4.6, 1.4), color: '#8d45c9' },
  { x: 24, z: 47.5, rot: -1.35, w: 5, pts: curveUp(4.6, 1.4), color: '#35ad4b' },
].map(f => {
  f.L = f.pts.at(-1)[0]; f.sin = Math.sin(f.rot); f.cos = Math.cos(f.rot);
  f.y = f.base ?? terrainH(f.x, f.z); f.reach = Math.hypot(f.L, f.w) / 2 + 0.2; return f;
});
function profile(f, s) {
  const p = f.pts;
  for (let i = 1; i < p.length; i++) if (s <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (s - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1));
  return 0;
}
export function groundH(x, z) {
  let h = terrainH(x, z);
  for (const f of FEATURES) {
    const dx = x - f.x, dz = z - f.z;
    if (Math.abs(dx) > f.reach || Math.abs(dz) > f.reach) continue;
    const s = dx * f.sin + dz * f.cos + f.L / 2, u = dx * f.cos - dz * f.sin;
    if (s >= 0 && s <= f.L && Math.abs(u) <= f.w / 2) h = Math.max(h, f.y + profile(f, s));
  }
  return h;
}

export const PIANO = Array.from({ length: 8 }, (_, i) => ({ x: 0, z: 22.4 - i * 2.1, w: 7, d: 1.9 }));
export const BOUNCERS = [
  { x: -12, z: 17, r: 2.3 }, { x: 9, z: -20, r: 2.3 },
  { x: -46, z: -58, r: 2.2, shroom: true }, { x: -84, z: -36, r: 2.6, shroom: true }, { x: -52, z: -72, r: 2.2, shroom: true },
];
export const BOOSTS = [[0.06, 0], [0.2, 0], [0.36, 0], [0.53, 0], [0.68, 0], [0.9, 0]].map(([t]) => {
  const p = ROADS[0].c.getPointAt(t), d = ROADS[0].c.getTangentAt(t); return { x: p.x, z: p.z, rot: Math.atan2(d.x, d.z), r: 2.1 };
}).concat([{ x: 48, z: -49, rot: -Math.PI / 4, r: 2.1, slope: true }]);
export const NIGHT_PAD = { x: 99, z: -23, r: 3 };

// ---------- hinder ----------
// Cirklar {x,z,r,top} och rätblock {x,z,rot,hw,hl,top}. "top" gör att man kan hoppa över låga saker.
export const CIRCLES = [{ x: 0, z: 0, r: 2.6, top: 99, soft: true }];
export const BOXES = [];
export const blockCircle = (x, z, r, top = 99) => { const c = { x, z, r, top }; CIRCLES.push(c); return c; };
export const blockBox = (x, z, rot, hw, hl, top = 99) => { const b = { x, z, rot, hw, hl, top }; BOXES.push(b); return b; };

// Fri yta för träd och pynt.
export function isFree(x, z, gap) {
  if (roadGap(x, z) < gap) return false;
  for (const q of zoneList) if (Math.hypot(x - q.x, z - q.z) < q.r + gap) return false;
  for (const f of FEATURES) if (Math.hypot(x - f.x, z - f.z) < f.reach + gap + 6) return false;
  for (const b of BOUNCERS) if (Math.hypot(x - b.x, z - b.z) < b.r + gap) return false;
  for (const c of CIRCLES) if (Math.hypot(x - c.x, z - c.z) < c.r + gap) return false;
  if (Math.hypot(x - NIGHT_PAD.x, z - NIGHT_PAD.z) < 8) return false;
  if (Math.hypot(x - FIELD.x, z - FIELD.z) < FIELD.r + gap) return false;
  if (Math.hypot(x - HILL.x, z - HILL.z) < 9) return false;
  return true;
}
export const FIELD = { x: -36, z: 17, r: 9 };

const rnd = seeded(77);
export function scatter(n, gap, test, min = 3) {
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 40; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 122, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!isFree(x, z, gap) || !test(x, z, shoreDist(x, z))) continue;
    if (out.some(p => Math.hypot(p.x - x, p.z - z) < min)) continue;
    out.push({ x, z, y: terrainH(x, z), rot: rnd() * 6.28, s: 0.8 + rnd() * 0.5 });
  }
  return out;
}
export const inForest = (x, z) => x < -24 && z < -14 && Math.hypot(x + 68, z + 54) < 52;

// Stjärnor: på vägarna, över hoppen, på berget och ute på vattnet.
export function starSpots() {
  const s = [];
  const on = (x, z, up = 1.1) => s.push({ x, z, y: Math.max(0, groundH(x, z)) + up });
  for (let i = 0; i < 14; i++) { const p = ROADS[0].c.getPointAt(i / 14 + 0.03); on(p.x, p.z); }
  on(-13, -6, 2.2); on(-29, 9, 1.4); on(-3, -20, 3); on(14, 12, 2); on(15, 4, 2);
  on(22, -22, 4.4); on(18.5, -18.5, 4); on(HILL.x, HILL.z, 1.3); on(HILL.x - 9, HILL.z + 9, 1.2); on(HILL.x + 12, HILL.z - 6, 1.2);
  for (const b of BOUNCERS) on(b.x, b.z, 5);
  on(146, 14, 3.4); on(124, 14, 1.1); on(-118, 20, 1.2); on(20, 124, 1.2); on(-60, -112, 1.2); on(-100, 0, 1.2);
  on(-36, 17, 1.1); on(-49.5, -18, 3); on(-86, 26, 1.2); on(88, -30, 1.2); on(20, 92, 1.2);
  return s.slice(0, 40);
}
