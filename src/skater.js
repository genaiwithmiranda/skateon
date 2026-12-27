// Skateåkaren: fysik som förlåter allt, och en figur som rör sig mjukt.
import * as THREE from 'three';
import { Kit, MAT, clamp, damp, lerp, smooth, wrap } from './kit.js';
import { groundH, terrainH, shoreDist, CIRCLES, BOXES, BOUNCERS, BOOSTS, FEATURES, LIMIT, START } from './land.js';
import { antlers } from './creatures.js';

export const LOOKS = {
  skin: ['#ffd9bd', '#f0b98d', '#cf9062', '#96613f', '#603c2a'],
  hair: [['kort', '#5b3a26'], ['kort', '#f2c65a'], ['lång', '#f2c65a'], ['lång', '#2b2140'], ['tofsar', '#c9562b'], ['lockar', '#2b2140']],
  helmet: ['#e8392e', '#ffd02e', '#2378e0', '#ff6f91', '#35ad4b', '#8d45c9'],
  shirt: ['#ffd02e', '#25a7dc', '#ff6f91', '#7ccf3a', '#ff8a1f', '#8d45c9'],
  board: ['#25a7dc', '#e8392e', '#ffd02e', '#35ad4b', '#ff6f91', '#2b2140'],
};
export const RIDE = { max: 12.5, boost: 21, jump: 9.2, gravity: 19 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), D = V(), Mi = V();

export class Skater {
  constructor(scene) {
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); scene.add(this.root);
    this.board = new THREE.Group(); this.board.position.y = 0.02; this.rig = new THREE.Group(); this.tilt.add(this.board, this.rig);
    Object.assign(this, { x: START.x, z: START.z, y: groundH(START.x, START.z), yaw: START.yaw, speed: 0, vy: 0, kx: 0, kz: 0, grounded: true, inWater: false, air: 0,
      push: 0, crouch: 0, lean: 0, trick: null, trickN: 0, extraYaw: 0, wobble: 0, dizzy: 0, menu: 0, wave: 0, dynamic: [], on: () => {}, wheel: 0, landed: 0, cheer: 0, boostT: 0, frozen: false, lastRise: 0, pitch: 0, roll: 0 });
  }

  setLook(look, wear = {}) {
    const c = { skin: LOOKS.skin[look.skin], hair: LOOKS.hair[look.hair], helmet: LOOKS.helmet[look.helmet], shirt: LOOKS.shirt[look.shirt], board: LOOKS.board[look.board] };
    this.board.clear(); this.rig.clear();
    // brädan: rundad planka med uppböjd nos
    const w = 0.27, l = 0.66, s = new THREE.Shape(); s.absarc(0, l, w, 0, Math.PI, false); s.absarc(0, -l, w, Math.PI, Math.PI * 2, false);
    const deck = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10, steps: 1 }).rotateX(Math.PI / 2);
    const sub = new THREE.BufferGeometry().copy(deck); const p = sub.attributes.position;
    for (let i = 0; i < p.count; i++) { const e = Math.abs(p.getZ(i)) - 0.56; if (e > 0) p.setY(i, p.getY(i) + e * 0.5); } sub.computeVertexNormals();
    const cowBoard = wear.cow, col = cowBoard ? '#fffaf2' : c.board, k = new Kit().add(sub, col, [0, 0.34, 0]);
    const grip = new THREE.BoxGeometry(0.44, 0.02, 1.08); k.add(grip, cowBoard ? '#fffaf2' : '#3a3252', [0, 0.37, 0]);
    if (cowBoard) for (const [x, z, r] of [[-0.1, 0.4, 0.14], [0.12, 0.05, 0.12], [-0.12, -0.3, 0.13], [0.1, -0.62, 0.11], [0.05, 0.72, 0.09]]) k.cyl('#33284a', [x, 0.385 + Math.max(0, Math.abs(z) - 0.56) * 0.5, z], [r, r, 0.02], undefined, 12).cyl('#33284a', [x, 0.255 + Math.max(0, Math.abs(z) - 0.56) * 0.5, z], [r, r, 0.02], undefined, 12);
    else k.cyl('#fffaf0', [0, 0.248, 0], [0.17, 0.17, 0.02]).cyl('#ffd02e', [0, 0.244, 0], [0.1, 0.1, 0.02]);
    for (const z of [-0.44, 0.44]) k.box('#c9c5d8', [0, 0.2, z], [0.42, 0.07, 0.1], undefined, 0.03);
    this.board.add(k.mesh());
    this.wheels = [-0.44, 0.44].map(z => { const m = new Kit().cyl(cowBoard ? '#ffb3bd' : '#fffaf0', [-0.24, 0, 0], [0.12, 0.12, 0.14], [0, 0, Math.PI / 2], 14).cyl(cowBoard ? '#ffb3bd' : '#fffaf0', [0.24, 0, 0], [0.12, 0.12, 0.14], [0, 0, Math.PI / 2], 14).box('#ff6f91', [0, 0, 0], [0.64, 0.05, 0.12], undefined, 0.02).mesh(); m.position.set(0, 0.12, z); this.board.add(m); return m; });

    const add = (kit) => { const m = kit.mesh(); this.rig.add(m); return m; }, limb = (color, r) => add(new Kit().add(new THREE.CylinderGeometry(r, r * 0.92, 1, 12), color));
    this.torso = add(new Kit().ball(c.shirt, [0, 0.33, 0], [0.33, 0.4, 0.27]).ball(c.shirt, [0, 0.12, 0.02], [0.35, 0.26, 0.29]).ball('#3f5aa8', [0, -0.06, 0], [0.32, 0.22, 0.27]).add(new THREE.CylinderGeometry(1, 1, 0.1, 28), '#fffaf0', [0, 0.3, 0.005], [0.338, 1, 0.278]).cyl(c.skin, [0, 0.7, 0], [0.1, 0.12, 0.16]));
    if (wear.crab) this.torso.add(new Kit().ring('#ff6f91', [0, 0.02, 0], [0.45, 0.16], [Math.PI / 2, 0, 0]).ring('#fffaf0', [0, 0.02, 0], [0.45, 0.165], [Math.PI / 2, 0, 0.2], 0.6).ring('#fffaf0', [0, 0.02, 0], [0.45, 0.165], [Math.PI / 2, 0, 1.8], 0.6).ring('#fffaf0', [0, 0.02, 0], [0.45, 0.165], [Math.PI / 2, 0, 3.4], 0.6).ring('#fffaf0', [0, 0.02, 0], [0.45, 0.165], [Math.PI / 2, 0, 5], 0.6).mesh());
    this.wings = null;
    if (wear.owl) this.wings = [-1, 1].map(q => { const m = new Kit().ball('#a383b5', [q * 0.42, 0.1, 0], [0.46, 0.24, 0.06], [0, 0, q * 0.5]).ball('#8a6a9e', [q * 0.36, -0.08, -0.02], [0.36, 0.17, 0.05], [0, 0, q * 0.15]).ball('#f3e3cf', [q * 0.26, -0.2, -0.03], [0.24, 0.12, 0.05]).mesh(); m.position.set(q * 0.1, 0.42, -0.26); this.torso.add(m); return m; });

    const h = this.head = new THREE.Group(); this.rig.add(h);
    const H = new Kit().ball(c.skin, [0, 0, 0], [0.37, 0.36, 0.35], undefined, 24).ball(c.skin, [-0.36, -0.04, 0], [0.07, 0.1, 0.08]).ball(c.skin, [0.36, -0.04, 0], [0.07, 0.1, 0.08]).eye([-0.14, 0.0, 0.31], 0.052).eye([0.14, 0.0, 0.31], 0.052)
      .ball('#ff9d8f', [-0.23, -0.11, 0.255], [0.065, 0.045, 0.03]).ball('#ff9d8f', [0.23, -0.11, 0.255], [0.065, 0.045, 0.03]).ball(c.skin, [0, -0.055, 0.35], 0.045).ring('#8c2f3c', [0, -0.12, 0.315], [0.085, 0.018], [-0.25, 0, Math.PI], Math.PI);
    const [style, hc] = c.hair;
    H.ball(hc, [0, 0.03, -0.06], [0.39, 0.36, 0.36]); H.ball(hc, [0.02, 0.2, 0.25], [0.24, 0.075, 0.11]);
    if (style === 'kort') H.ball(hc, [0, -0.12, -0.2], [0.33, 0.2, 0.2]);
    if (style === 'lång') H.ball(hc, [0, -0.32, -0.2], [0.36, 0.42, 0.17]).ball(hc, [-0.31, -0.2, -0.02], [0.09, 0.3, 0.13]).ball(hc, [0.31, -0.2, -0.02], [0.09, 0.3, 0.13]);
    if (style === 'tofsar') for (const q of [-1, 1]) H.ball(hc, [q * 0.47, -0.17, -0.08], [0.15, 0.23, 0.15], [0, 0, q * 0.35]).ring('#25a7dc', [q * 0.4, -0.02, -0.07], [0.055, 0.03], [0, Math.PI / 2, 0]);
    if (style === 'lockar') for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12 - 0.5) * 4.1; H.ball(hc, [Math.sin(a) * 0.37, -0.13 - (i % 2) * 0.13, Math.cos(a) * 0.33], 0.145, undefined, 9); }
    H.dome(c.helmet, [0, 0.1, -0.03], [0.45, 0.42, 0.46], [-0.13, 0, 0]).add(new THREE.CylinderGeometry(0.455, 0.44, 0.07, 28), c.helmet, [0, 0.1, -0.03], [1, 1, 1.02], [-0.13, 0, 0]);
    for (const q of [-0.07, 0.07]) H.add(new THREE.TorusGeometry(0.44, 0.03, 8, 22, Math.PI), '#fffaf0', [q, 0.1, -0.03], [1.03, 0.97, 1], [0, Math.PI / 2, -0.13 * 0]);
    for (const q of [-1, 1]) H.ball('#2b2140', [q * 0.23, 0.4, 0.17], [0.045, 0.03, 0.09], [0.45, 0, -q * 0.5]).rod('#2b2140', [q * 0.36, 0.05, 0.05], [q * 0.13, -0.32, 0.14], 0.022);
    h.add(H.mesh());
    if (wear.moose) antlers(h, 0.36, 0.62);
    if (wear.crown) { const cr = new Kit().ring('#ffc21f', [0, 0, 0], [0.24, 0.045], [Math.PI / 2, 0, 0]).cyl('#ffd84a', [0, 0.04, 0], [0.25, 0.24, 0.12], undefined, 20); for (let i = 0; i < 6; i++) { const a = i * 1.047; cr.cone('#ffc21f', [Math.cos(a) * 0.23, 0.2, Math.sin(a) * 0.23], [0.08, 0.24], undefined, 6).ball(['#e8392e', '#25a7dc'][i % 2], [Math.cos(a) * 0.23, 0.33, Math.sin(a) * 0.23], 0.04, undefined, 8); } const m = cr.mesh(); m.position.y = wear.moose ? 0.56 : 0.5; h.add(m); }

    this.legs = [0, 1].map(() => ({ a: limb('#3f5aa8', 0.13), b: limb('#3f5aa8', 0.115), knee: add(new Kit().ball('#ffd02e', [0, 0, 0], 0.15, undefined, 12)), shoe: add(new Kit().ball('#fffaf0', [0, -0.03, 0.06], [0.13, 0.09, 0.22]).ball('#e8392e', [0, 0.03, 0.03], [0.12, 0.1, 0.18]).box('#fffaf0', [0, 0.1, 0.1], [0.14, 0.03, 0.12], [0.4, 0, 0], 0.01)) }));
    this.arms = [0, 1].map(() => ({ a: limb(c.shirt, 0.095), b: limb(c.skin, 0.075), elbow: add(new Kit().ball('#ffd02e', [0, 0, 0], 0.11, undefined, 12)), hand: add(new Kit().ball(c.skin, [0, 0, 0], 0.115, undefined, 12)) }));
    for (const m of this.rig.children) if (m.isMesh) m.frustumCulled = false;
    this.pose(0.016, 0);
  }

  // ---------- fysik ----------
  surface(x, z) { const g = groundH(x, z); return g < 0.02 ? Math.max(g, 0.02) : g; }
  update(dt, input) {
    const n = Math.max(1, Math.ceil(dt / 0.009)); let jump = input.jump;
    for (let i = 0; i < n; i++) { this.step(dt / n, input, jump); jump = false; }
    this.animate(dt, input);
  }
  step(h, input, jump) {
    let want = this.frozen ? null : input.yaw, mag = want === null ? 0 : input.mag;
    const d = shoreDist(this.x, this.z);
    if (d < -LIMIT + 9) { const home = Math.atan2(-this.x, -this.z); want = home; mag = 0.7; if (d < -LIMIT) { this.x *= 0.9985; this.z *= 0.9985; } }
    const f0x = Math.sin(this.yaw), f0z = Math.cos(this.yaw);
    if (want !== null) {
      const diff = wrap(want - this.yaw), rate = (this.grounded ? 2.9 + 4.5 / (1 + this.speed * 0.35) : 2.2);
      if (Math.abs(diff) > 2 && this.speed > 3) this.speed -= 26 * h;
      const turn = clamp(diff * 7, -rate, rate); this.yaw = wrap(this.yaw + turn * h); this.turn = turn;
    } else this.turn = 0;
    this.boostT = Math.max(0, this.boostT - h);
    const max = (this.boostT > 0 ? RIDE.boost : this.inWater ? 9.5 : RIDE.max), target = max * mag;
    if (this.grounded) {
      if (this.boostT > 0 && !this.frozen) this.speed = Math.max(this.speed, RIDE.boost * 0.9);
      else if (this.speed < target) this.speed = Math.min(target, this.speed + 10.5 * h);
      else this.speed = Math.max(target, this.speed - (this.frozen ? 16 : mag ? (mag < 0.7 ? 11 : 3.2) : 2.2 + this.speed * 0.22) * h);
      const slope = (groundH(this.x + f0x * 0.5, this.z + f0z * 0.5) - groundH(this.x - f0x * 0.5, this.z - f0z * 0.5));
      if (Math.abs(slope) < 1.4 && (mag || this.speed > 0.6)) this.speed -= slope * (slope < 0 ? 13 : 6) * h;
    }
    this.speed = clamp(this.speed, 0, 23);
    this.kx *= Math.exp(-5 * h); this.kz *= Math.exp(-5 * h);
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)];
    let nx = this.x + (f[0] * this.speed + this.kx) * h, nz = this.z + (f[1] * this.speed + this.kz) * h;

    if (this.surface(nx, nz) - this.y > 0.5) { // lodrät kant: glid längs med, annars studsa mjukt
      if (this.surface(nx, this.z) - this.y <= 0.5) nz = this.z; else if (this.surface(this.x, nz) - this.y <= 0.5) nx = this.x;
      else { nx = this.x; nz = this.z; this.bonk(-f[0], -f[1]); }
      this.speed *= Math.exp(-6 * h);
    }
    for (const list of [CIRCLES, this.dynamic]) for (const c of list) {
      const dx = nx - c.x, dz = nz - c.z, R = c.r + 0.42; if (Math.abs(dx) > R || Math.abs(dz) > R || this.y > (c.top ?? 99)) continue;
      const e = Math.hypot(dx, dz); if (e < R) { const ux = dx / (e || 1), uz = dz / (e || 1); nx = c.x + ux * R; nz = c.z + uz * R; this.touch(ux, uz, c); }
    }
    for (const b of BOXES) {
      const s = Math.sin(b.rot), c = Math.cos(b.rot), dx = nx - b.x, dz = nz - b.z, u = dx * c - dz * s, v = dx * s + dz * c, ou = b.hw + 0.4 - Math.abs(u), ov = b.hl + 0.4 - Math.abs(v);
      if (ou > 0 && ov > 0) { let ux, uz; if (ou < ov) { const q = Math.sign(u); ux = c * q; uz = -s * q; nx += ux * ou; nz += uz * ou; } else { const q = Math.sign(v); ux = s * q; uz = c * q; nx += ux * ov; nz += uz * ov; } this.touch(ux, uz, b); }
    }
    // står man och trycker mot en kant får man en vänlig knuff åt sidan
    const moved = Math.hypot(nx - this.x, nz - this.z) / h;
    this.stuckT = want !== null && mag > 0.3 && moved < 1.4 ? (this.stuckT || 0) + h : 0;
    if (this.stuckT > 0.7) { this.stuckN = (this.stuckN || 0) + 1; const q = this.stuckN % 4 < 2 ? 1 : -1; this.kx = f[1] * q * 9 - f[0] * 4; this.kz = -f[0] * q * 9 - f[1] * 4; this.stuckT = 0; }
    this.x = nx; this.z = nz;

    const g = this.surface(nx, nz);
    if (this.grounded) {
      const rise = clamp((g - this.y) / h, -14, 14);
      if (jump && !this.frozen) this.launch(Math.min(13, RIDE.jump + Math.max(0, this.lastRise) * 0.75), 'jump');
      else if (this.lastRise > 1.6 && this.lastRise - rise > 2.6) this.launch(Math.min(10.8, this.lastRise * 1.25 + 1), 'ramp');
      else if (this.y - g > 0.45) this.launch(0.5, 'drop');
      else { this.y = g; this.lastRise = damp(this.lastRise, rise, 60, h); }
    } else {
      this.air += h; this.vy -= RIDE.gravity * h; this.y += this.vy * h;
      if (jump && !this.trick && this.air > 0.08) this.startTrick();
      if (this.y < g && this.vy >= 6) this.y = g;
      if (this.y <= g && this.vy < 6) {
        const v = -this.vy; this.y = g; this.vy = 0; this.grounded = true; this.lastRise = 0; this.landed = clamp(v / 14, 0.25, 1);
        const wet = groundH(nx, nz) < -0.05; this.on(wet ? 'splash' : 'land', { v, air: this.air, trick: this.lastTrick }); this.air = 0; this.lastTrick = null;
      }
    }
    this.inWater = this.grounded && groundH(nx, nz) < -0.05;
    if (this.y - terrainH(nx, nz) < 0.9) for (const b of BOUNCERS) if (Math.hypot(nx - b.x, nz - b.z) < b.r && this.vy <= 0.5) { this.y = g + 0.5; this.launch(b.shroom ? 13.5 : 14.5, 'bounce', b); this.startTrick(); }
    if (this.grounded && this.boostT < 0.4) for (const b of BOOSTS) if (Math.hypot(nx - b.x, nz - b.z) < b.r) { this.boostT = 1.1; this.on('boost', b); }
  }
  launch(vy, why, data) { this.vy = vy; this.grounded = false; this.air = 0; this.lastRise = 0; this.on(why === 'jump' ? 'jump' : why === 'bounce' ? 'bounce' : 'launch', data); if (why === 'ramp' && vy > 7) this.startTrick(); }
  startTrick() { const t = ['kick', 'spin', 'grab'][this.trickN++ % 3]; this.trick = { t: 0, type: t, dur: t === 'grab' ? 0.75 : 0.6 }; this.lastTrick = t; this.on('trick', t); }
  touch(ux, uz, c) {
    const f = Math.sin(this.yaw) * ux + Math.cos(this.yaw) * uz;
    if (c.soft && f < 0) { const q = Math.sign(Math.cos(this.yaw) * ux - Math.sin(this.yaw) * uz) || 1; this.kx = -uz * q * 6; this.kz = ux * q * 6; return; }
    if (f < -0.85 && this.speed > 4.5) { this.on('hit', c); this.bonk(ux, uz); return; }
    if (f < 0) { const tx = Math.sin(this.yaw) - ux * f, tz = Math.cos(this.yaw) - uz * f; this.yaw += wrap(Math.atan2(tx, tz) - this.yaw) * 0.16; this.speed *= 0.985; }
  }
  bonk(ux, uz) { if (this.speed > 3) { this.on('bonk', { v: this.speed }); this.kx = ux * this.speed * 0.7; this.kz = uz * this.speed * 0.7; this.dizzy = 1; } this.speed = 0; this.boostT = 0; }

  // ---------- figur ----------
  animate(dt, input) {
    const e = 0.45, gx = (groundH(this.x + e, this.z) - groundH(this.x - e, this.z)) / (2 * e), gz = (groundH(this.x, this.z + e) - groundH(this.x, this.z - e)) / (2 * e);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), ok = this.grounded && Math.abs(gx) + Math.abs(gz) < 2.4;
    const pitch = this.grounded ? (ok ? -Math.atan(gx * fx + gz * fz) : this.pitch) : clamp(-this.vy * 0.035, -0.4, 0.3), roll = ok ? Math.atan(gx * fz - gz * fx) : 0;
    this.pitch = damp(this.pitch, pitch, this.grounded ? 18 : 6, dt); this.roll = damp(this.roll, roll, 12, dt);
    this.lean = damp(this.lean, clamp((this.turn || 0) * this.speed * 0.012, -0.42, 0.42), 9, dt);
    const accel = this.grounded && !this.inWater && !this.frozen && input.yaw !== null && this.speed < 11.5 && this.boostT <= 0 && this.speed > 0.2;
    this.push = accel || this.push % 1 > 0.05 ? this.push + dt * 1.35 : 0; if (!accel && this.push % 1 < 0.06) this.push = 0; if (!this.grounded || this.inWater) this.push = 0;
    this.landed = Math.max(0, this.landed - dt * 3.2); this.dizzy = Math.max(0, this.dizzy - dt * 1.3); this.cheer = Math.max(0, this.cheer - dt);
    const cr = this.grounded ? 0.18 + this.landed * 0.75 + (this.boostT > 0 ? 0.45 : 0) + (this.speed > 11 ? 0.2 : 0) + (this.inWater ? 0.35 : 0) : this.vy > 2 ? 0.75 : 0.35;
    this.crouch = damp(this.crouch, clamp(cr, 0, 1), 14, dt);
    if (this.trick) { this.trick.t += dt / this.trick.dur; if (this.trick.t >= 1 || (this.grounded && this.trick.t > 0.15)) this.trick = null; }
    const k = this.trick ? smooth(0, 1, this.trick.t) : 0, tt = this.trick?.type;
    this.board.rotation.set(0, 0, tt === 'kick' ? k * Math.PI * 2 : tt === 'grab' ? Math.sin(k * Math.PI) * 0.7 : 0); this.board.position.y = 0.02 + (tt === 'kick' ? Math.sin(k * Math.PI) * 0.1 : 0);
    this.spin = tt === 'spin' ? k * Math.PI * 2 : 0; this.grab = tt === 'grab' ? Math.sin(k * Math.PI) : 0; this.hop = tt === 'kick' ? Math.sin(k * Math.PI) * 0.42 : 0;
    this.wheel += this.speed * dt * 6; for (const w of this.wheels) w.rotation.x = this.wheel;
    this.pose(dt, performance.now() / 1000);
  }
  place(mesh, a, b) { D.subVectors(b, a); const len = D.length(); mesh.position.copy(Mi.addVectors(a, b).multiplyScalar(0.5)); mesh.scale.set(1, len, 1); mesh.quaternion.setFromUnitVectors(UP, D.divideScalar(len || 1)); }
  joint(a, b, L1, L2, bend) { D.subVectors(b, a); const len = Math.min(D.length(), L1 + L2 - 0.001); D.normalize(); const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)); const n = bend.clone().addScaledVector(D, -bend.dot(D)).normalize(); return a.clone().addScaledVector(D, x).addScaledVector(n, y); }
  pose(dt, t) {
    this.root.position.set(this.x, this.y, this.z); this.root.rotation.y = this.yaw + (this.spin || 0) + this.extraYaw;
    this.tilt.rotation.set(this.pitch, 0, this.roll + this.lean + Math.sin(t * 22) * this.dizzy * 0.14);
    const m = this.menu, cr = this.crouch, air = this.grounded ? 0 : 1, idle = Math.sin(t * 2.2) * 0.012;
    const ang = lerp(-0.95, -0.35, m), fr = V(Math.sin(ang), 0, Math.cos(ang)), si = V(Math.cos(ang), 0, -Math.sin(ang));
    const hop = this.hop || 0, sway = Math.sin(t * 13) * Math.min(1, this.speed / 14) * 0.012;
    const hip = V(-0.02, 1.06 - cr * 0.3 + idle + hop + sway - (this.grab || 0) * 0.12, -0.03 - cr * 0.03);
    // fötter
    const ph = this.push % 1, foot = [V(-0.02, 0.44 + hop, 0.36), V(0.02, 0.44 + hop, -0.38)];
    if (this.push > 0) { const a = ph; if (a < 0.5) { const q = a / 0.5; foot[1].set(-0.42, lerp(0.1, 0.12, q) + Math.sin(q * Math.PI) * -0.0, lerp(0.42, -0.72, q)); } else { const q = (a - 0.5) / 0.5, s = smooth(0, 1, q); foot[1].set(lerp(-0.42, 0.02, s), lerp(0.12, 0.44, s) + Math.sin(q * Math.PI) * 0.22, lerp(-0.72, -0.38, s)); } hip.y -= 0.08 * Math.sin(Math.min(1, ph * 2) * Math.PI); }
    const lean = V().copy(fr).multiplyScalar(0.12 + cr * 0.22 - m * 0.12), neck = V(hip.x, hip.y + 0.62 - cr * 0.05, hip.z).add(lean).add(V(0, 0, cr * 0.06 + (this.push > 0 ? 0.1 : 0)));
    this.torso.position.copy(hip); this.torso.rotation.set(0, 0, 0); this.torso.quaternion.setFromUnitVectors(UP, D.subVectors(neck, hip).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, ang));
    this.head.position.copy(neck).add(V(fr.x * 0.05, 0.38, fr.z * 0.05)); this.head.rotation.set(-this.pitch * 0.5 + (air ? 0.12 : 0), lerp(-0.22, 0.02, m) + clamp(this.turn || 0, -1, 1) * 0.28, -this.lean * 0.6 + Math.sin(t * 1.3) * 0.05 * m);
    this.legs.forEach((g, i) => { const q = i ? -1 : 1, a = hip.clone().addScaledVector(si, q * 0.15).add(V(0, -0.02, 0)), b = foot[i].clone().add(V(0, 0.08, 0)), kn = this.joint(a, b, 0.4, 0.42, fr.clone().add(V(0, 0.15, q * 0.35))); this.place(g.a, a, kn); this.place(g.b, kn, b); g.knee.position.copy(kn).addScaledVector(fr, 0.035); g.shoe.position.copy(foot[i]); g.shoe.rotation.y = this.push > 0 && i ? -0.15 : ang * 0.75; });
    // armar
    const flap = this.cheer > 0 ? 1 : 0;
    this.arms.forEach((g, i) => {
      const q = i ? -1 : 1, a = neck.clone().add(V(0, -0.1, 0)).addScaledVector(si, q * 0.3);
      const b = a.clone().addScaledVector(si, q * lerp(0.36, 0.2, m)).add(V(0, -0.3 + air * 0.5 + Math.sin(t * 2.2 + i) * 0.02, 0)).addScaledVector(fr, 0.14 + (this.push > 0 ? Math.sin(ph * Math.PI * 2) * q * 0.2 : 0));
      if (flap || this.wave > 0 && i === 1) b.copy(a).addScaledVector(si, q * (0.2 + Math.sin(t * 13) * 0.13)).add(V(0, 0.46, 0));
      if (this.grab && i) b.lerp(V(-0.3, 0.42, 0.05), this.grab);
      const el = this.joint(a, b, 0.29, 0.29, V(0, -0.6, 0).addScaledVector(si, q * 0.5).addScaledVector(fr, -0.4)); this.place(g.a, a, el); this.place(g.b, el, b); g.elbow.position.copy(el); g.hand.position.copy(b);
    });
    if (this.wings) { const f = air ? Math.sin(t * 26) * 0.7 : Math.sin(t * 2) * 0.12 + 0.1; this.wings[0].rotation.z = -f; this.wings[1].rotation.z = f; }
  }
}

// ---------- konfetti, stänk och målarspår ----------
export class Fx {
  constructor(scene) {
    const mk = (g, n) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#ffffff', emissiveIntensity: 0.12 }), n); m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(m); return { m, n, i: 0, p: Array.from({ length: n }, () => ({ life: 0 })) }; };
    this.balls = mk(new THREE.SphereGeometry(0.16, 8, 6), 140); this.paper = mk(new THREE.BoxGeometry(0.28, 0.03, 0.18), 260);
    this.o = new THREE.Object3D(); this.c = new THREE.Color();
    const N = this.N = 150, S = this.S = 6; this.pts = []; this.colors = null;
    const g = this.tg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * S * 2 * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * S * 2 * 3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(N * S * 6), 1));
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.trail.frustumCulled = false; scene.add(this.trail);
  }
  spawn(pool, o) { const q = pool.p[pool.i = (pool.i + 1) % pool.n]; Object.assign(q, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 14, life: 1, max: 1, s: 1, r: Math.random() * 6, spin: 8, drag: 0.6 }, o); q.max = q.life; pool.m.setColorAt(pool.i, this.c.set(o.color)); pool.m.instanceColor.needsUpdate = true; }
  burst(x, y, z, colors, n = 14, v = 5, s = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = 0.3 + Math.random() * 0.7; this.spawn(this.balls, { x, y, z, vx: Math.cos(a) * v * u, vz: Math.sin(a) * v * u, vy: v * (0.5 + Math.random() * 0.8), color: colors[i % colors.length], life: 0.45 + Math.random() * 0.35, s: s * (0.6 + Math.random() * 0.8) }); } }
  confetti(x, y, z, n = 60) { const c = ['#e8392e', '#ffd02e', '#25a7dc', '#7ccf3a', '#ff6f91', '#8d45c9', '#ffffff']; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.spawn(this.paper, { x, y, z, vx: Math.cos(a) * 6 * u, vz: Math.sin(a) * 6 * u, vy: 7 + Math.random() * 6, g: 9, drag: 1.4, color: c[i % 7], life: 1.8 + Math.random() * 1.2, s: 0.8 + Math.random() * 0.8 }); } }
  update(dt, sk) {
    for (const pool of [this.balls, this.paper]) {
      pool.p.forEach((q, i) => {
        if (q.life > 0) { q.life -= dt; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.spin * dt; this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.r, q.r * 0.7, q.r * 0.3); this.o.scale.setScalar(q.s * Math.min(1, Math.max(0, q.life / q.max) * 3)); } else this.o.scale.setScalar(0);
        this.o.updateMatrix(); pool.m.setMatrixAt(i, this.o.matrix);
      }); pool.m.instanceMatrix.needsUpdate = true;
    }
    // spåret efter brädan
    const T = this.pts, last = T[T.length - 1];
    if (this.colors && sk.speed > 1 && (!last || Math.hypot(sk.x - last.x, sk.z - last.z) > 0.38)) { T.push({ x: sk.x, y: sk.y + 0.11, z: sk.z, nx: Math.cos(sk.yaw), nz: -Math.sin(sk.yaw), c: this.colors, age: 0 }); if (T.length > this.N) T.shift(); }
    for (const p of T) p.age += dt; while (T.length && T[0].age > 5.5) T.shift();
    const P = this.tg.attributes.position, C = this.tg.attributes.color, I = this.tg.index, S = this.S; let v = 0, n = 0;
    T.forEach((p, i) => {
      const w = 0.42 * Math.min(1, (5.5 - p.age) / 2);
      for (let k = 0; k < S; k++) { this.c.set(p.c[k % p.c.length]); for (const e of [0, 1]) { const o = ((k + e) / S - 0.5) * 2 * w; P.setXYZ(v, p.x + p.nx * o, p.y, p.z + p.nz * o); C.setXYZ(v, this.c.r, this.c.g, this.c.b); v++; }
        if (i && Math.hypot(p.x - T[i - 1].x, p.z - T[i - 1].z) < 3) { const a = v - 2, b = a - S * 2; I.setX(n++, a); I.setX(n++, a + 1); I.setX(n++, b); I.setX(n++, b); I.setX(n++, a + 1); I.setX(n++, b + 1); } }
    });
    P.needsUpdate = C.needsUpdate = I.needsUpdate = true; this.tg.setDrawRange(0, n);
  }
}
