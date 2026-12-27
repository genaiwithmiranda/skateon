// Kör åkaren runt ön utan grafik och letar efter fastkörningar, konstiga höjder och missade hopp.
import * as THREE from 'three';
import { buildWorld } from '../src/world.js';
import { Skater, RIDE } from '../src/skater.js';
import { groundH, terrainH, shoreDist, LIMIT, FEATURES, HILL, BOUNCERS } from '../src/land.js';
import { seeded } from '../src/math.js';
const scene = new THREE.Scene(); buildWorld(scene);
const look = { skin: 0, hair: 0, helmet: 0, shirt: 0, board: 0 };
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log(c ? 'ok  ' : 'FEL ', n, x); };
const make = (x, z, yaw) => { const s = new Skater(scene); s.setLook(look, { crab: 1, owl: 1, cow: 1, moose: 1, crown: 1 }); Object.assign(s, { x, z, yaw, y: s.surface(x, z) }); s.log = []; s.on = (e, d) => s.log.push(e); return s; };
const run = (s, sec, inp) => { let top = -9; for (let t = 0; t < sec; t += 1 / 60) { s.update(1 / 60, typeof inp === 'function' ? inp(s, t) : inp); top = Math.max(top, s.y - terrainH(s.x, s.z)); } return top; };
{ const s = make(0, 27, Math.PI); run(s, 4, { yaw: Math.PI, mag: 1 }); ok('kommer upp i fart och glider förbi stången', s.speed > 8 && !s.log.includes('bonk') && s.z < 0, `${s.speed.toFixed(1)} z ${s.z.toFixed(0)} ${s.log}`); }
{ const s = make(20, 20, 0); s.update(1 / 60, { yaw: null, mag: 0, jump: true }); const h = run(s, 1.5, { yaw: null, mag: 0 }); ok('hoppet är lagom högt', h > 1.7 && h < 3, h.toFixed(2)); ok('landar igen', s.grounded); }
for (const f of FEATURES) { const s = make(f.x - f.sin * (f.L / 2 + 8), f.z - f.cos * (f.L / 2 + 8), f.rot); s.speed = 11; const h = run(s, 3, { yaw: f.rot, mag: 1 }); ok('ramp ' + f.color, (s.log.includes('launch') || s.log.includes('bounce')) && !s.log.includes('bonk'), `höjd ${h.toFixed(1)} ${s.log.slice(0, 6)}`); }
{ const s = make(HILL.x, HILL.z, -Math.PI / 4); run(s, 6, { yaw: -Math.PI / 4, mag: 1 }); ok('utförsbacken ner till torget', Math.hypot(s.x, s.z) < 34 || s.log.includes('launch'), `${s.x.toFixed(0)},${s.z.toFixed(0)} ${s.log}`); }
{ const s = make(28, -29, Math.PI * 0.75); run(s, 9, st => ({ yaw: Math.atan2(HILL.x - st.x, HILL.z - st.z), mag: 1 })); ok('orkar upp på berget', s.y > 11, s.y.toFixed(1)); }
{ const s = make(100, 60, 1); run(s, 25, { yaw: 1.2, mag: 1 }); ok('stannar nära ön', shoreDist(s.x, s.z) > -LIMIT - 2, shoreDist(s.x, s.z).toFixed(1)); }
{ const b = BOUNCERS[0], s = make(b.x + 6, b.z, -Math.PI / 2); const h = run(s, 2, { yaw: -Math.PI / 2, mag: 1 }); ok('studsmattan studsar', s.log.includes('bounce') && h > 4, h.toFixed(1)); }
// tolv slumpåkare à 90 sekunder, som ett barn som svänger hit och dit
const rnd = seeded(9); let stuck = 0, bad = 0, still = 0;
for (let k = 0; k < 12; k++) {
  const a = rnd() * 6.28, s = make(Math.cos(a) * 28, Math.sin(a) * 28, a); let yaw = a, px = s.x, pz = s.z;
  for (let i = 0; i < 90 * 60; i++) {
    if (i % 100 === 0) yaw += (rnd() - 0.5) * 2.4;
    s.update(1 / 60, { yaw, mag: 1, jump: rnd() < 0.006 });
    if (!Number.isFinite(s.x + s.y + s.z + s.yaw)) { bad++; break; }
    if (s.y < groundH(s.x, s.z) - 0.05) bad++;
    if (i % 300 === 299) { if (Math.hypot(s.x - px, s.z - pz) < 1.2) { stuck++; console.log('   satt fast vid', s.x.toFixed(1), s.z.toFixed(1)); } px = s.x; pz = s.z; still++; }
  }
}
ok('ingen fysik under marken', bad === 0, bad); ok('fastnar sällan', stuck / still < 0.02, `${stuck} av ${still} femsekundersbitar`);
process.exit(fail ? 1 : 0);
