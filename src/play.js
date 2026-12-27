// Fri lek: stjärnor, bollar, mjölkpaket att välta, grodor och får.
import * as THREE from 'three';
import { Kit, MAT, clamp, damp, wrap } from './kit.js';
import { groundH, terrainH, starSpots, CIRCLES, NIGHT_PAD, blockCircle } from './land.js';
import { frog, sheep } from './creatures.js';

export class Play {
  constructor(g) {
    this.g = g; const { scene } = g;
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.34 : 0.72; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
    const sg = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.1, bevelSegments: 3 }).translate(0, 0, -0.08);
    this.stars = starSpots().map(p => ({ ...p, got: false, back: 0, pop: 1 })); this.starMesh = new THREE.InstancedMesh(sg, new THREE.MeshLambertMaterial({ color: '#ffd02e', emissive: '#ffb000', emissiveIntensity: 0.45 }), this.stars.length); this.starMesh.frustumCulled = false; this.starMesh.castShadow = true; scene.add(this.starMesh); this.count = 0;
    const ball = (cols, r, x, z) => { const k = new Kit(); cols.forEach((c, j) => k.add(new THREE.SphereGeometry(r, 7, 14, j * Math.PI * 2 / cols.length, Math.PI * 2 / cols.length), c)); const m = k.mesh(); scene.add(m); return { m, r, x, z, hx: x, hz: z, y: groundH(x, z) + r, vx: 0, vy: 0, vz: 0, away: 0 }; };
    const foot = () => { const b = ball(['#fffaf0'], 0.62, -36, 18.5), k = new Kit(); const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = []; for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i); if (seen.some(q => q.distanceTo(v) < 0.1)) continue; seen.push(v); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); k.cyl('#2b2140', v.clone().multiplyScalar(0.585).toArray(), [0.17, 0.2, 0.08], [e.x, e.y, e.z], 5); } b.m.add(k.mesh(false)); b.goal = true; return b; };
    this.balls = [foot(), ball(['#e8392e', '#fffaf0', '#2378e0', '#fffaf0', '#ffd02e', '#fffaf0'], 1.25, 106, 22), ball(['#ff6f91', '#fffaf0', '#ff6f91', '#fffaf0'], 1.0, -20, 21), ball(['#35ad4b', '#ffd02e', '#35ad4b', '#ffd02e'], 1.0, 24, -8)];
    // tio mjölkpaket som käglor
    const pk = new Kit().box('#fffaf0', [0, 0.55, 0], [0.62, 1.1, 0.62], undefined, 0.04).box('#2378e0', [0, 0.42, 0], [0.64, 0.34, 0.64], undefined, 0.03).add(new THREE.CylinderGeometry(0.02, 0.43, 0.36, 4).rotateY(Math.PI / 4), '#fffaf0', [0, 1.27, 0]).box('#fffaf0', [0, 1.48, 0], [0.6, 0.18, 0.06], undefined, 0.02).ball('#35ad4b', [0, 0.82, 0.32], [0.13, 0.13, 0.02]);
    this.pins = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const m = pk.mesh(), x = 21.5 + r * 1.05, z = 18.4 + (i - r / 2) * 1.15; scene.add(m); this.pins.push({ m, x, z, hx: x, hz: z, y: 1.55, tilt: 0, down: false, ax: 1, az: 0, vx: 0, vz: 0, vy: 0 }); } this.pinT = 0;
    this.frogs = Array.from({ length: 7 }, (_, i) => { const m = frog(); scene.add(m); return { m, a: i * 0.9, r: 4.1, hop: 0, i, y: 0 }; });
    this.sheep = [[-76, 26], [-84, 20], [-88, 29], [-79, 17]].map(([x, z], i) => { const m = sheep(); scene.add(m); return { m, x, z, hx: x, hz: z, yaw: i * 1.7, v: 0, t: i * 2, baa: 0 }; });
    this.moo = 0; this.onPad = false;
  }
  update(dt, t) {
    const { sk, fx, snd, world, ui } = this.g, o = this.o ||= new THREE.Object3D();
    this.stars.forEach((s, i) => {
      if (s.got) { s.pop = Math.max(0, s.pop - dt * 5); s.back -= dt; if (s.back < 0 && Math.hypot(sk.x - s.x, sk.z - s.z) > 30) s.got = false; } else s.pop = Math.min(1, s.pop + dt * 2);
      if (!s.got && Math.hypot(sk.x - s.x, sk.z - s.z) < 1.5 && Math.abs(sk.y + 1 - s.y) < 1.9) { s.got = true; s.back = 150; this.count++; snd.play('star'); fx.burst(s.x, s.y, s.z, ['#ffd02e', '#fff'], 14, 5); ui.stars(this.count); if (this.count % 10 === 0) { fx.confetti(sk.x, sk.y + 3, sk.z, 80); snd.play('right'); snd.chirp('stars' + Math.min(40, this.count)); } }
      o.position.set(s.x, s.y + Math.sin(t * 2 + i) * 0.12, s.z); o.rotation.set(0, t * 1.8 + i, 0); o.scale.setScalar(Math.max(0.001, s.pop)); o.updateMatrix(); this.starMesh.setMatrixAt(i, o.matrix);
    }); this.starMesh.instanceMatrix.needsUpdate = true;

    const counting = this.g.missions.active?.s.key === 'crab'; // bara Krabbans egna bollar ska synas när man räknar
    for (const [bi, b] of this.balls.entries()) {
      b.m.visible = !(counting && bi); if (!b.m.visible) continue;
      const dx = b.x - sk.x, dz = b.z - sk.z, d = Math.hypot(dx, dz), R = b.r + 0.6;
      if (d < R && Math.abs(b.y - sk.y - 0.6) < b.r + 1) { const ux = dx / (d || 1), uz = dz / (d || 1), p = Math.max(4, sk.speed * 1.35); b.vx = ux * p; b.vz = uz * p; b.vy = 2.5 + sk.speed * 0.32; b.x = sk.x + ux * R; b.z = sk.z + uz * R; snd.play('pop'); }
      const g = Math.max(0, groundH(b.x, b.z)) + b.r; b.vy -= 17 * dt; b.y += b.vy * dt; if (b.y < g) { b.y = g; b.vy = b.vy < -3 ? -b.vy * 0.55 : 0; const f = Math.exp(-0.9 * dt); b.vx *= f; b.vz *= f; const e = 0.6; if (Math.hypot(b.vx, b.vz) > 0.4) { b.vx -= (groundH(b.x + e, b.z) - groundH(b.x - e, b.z)) * 5 * dt; b.vz -= (groundH(b.x, b.z + e) - groundH(b.x, b.z - e)) * 5 * dt; } }
      const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (groundH(nx, nz) + b.r - b.y > 0.7) { b.vx *= -0.6; b.vz *= -0.6; } else { b.x = nx; b.z = nz; }
      for (const c of CIRCLES) { const ex = b.x - c.x, ez = b.z - c.z, q = c.r + b.r * 0.8; if (Math.abs(ex) < q && Math.abs(ez) < q) { const h = Math.hypot(ex, ez); if (h < q && h > 0) { const ux = ex / h, uz = ez / h, v = b.vx * ux + b.vz * uz; b.x = c.x + ux * q; b.z = c.z + uz * q; if (v < 0) { b.vx -= 1.6 * v * ux; b.vz -= 1.6 * v * uz; } } } }
      const sp = Math.hypot(b.vx, b.vz); if (sp > 0.05) { this.ax ||= new THREE.Vector3(); b.m.rotateOnWorldAxis(this.ax.set(b.vz / sp, 0, -b.vx / sp), sp * dt / b.r); } b.m.position.set(b.x, b.y, b.z);
      if (b.goal && b.x > -38.6 && b.x < -33.4 && b.z < 9.3 && b.z > 7.4 && b.y < 4.2) { b.away = 99; snd.play('cheer'); snd.chirp('goal'); fx.confetti(-36, 5, 9, 90); sk.cheer = 1.6; b.goalT = 1.2; b.goal = false; }
      if (b.goalT) { b.vx *= 0.9; b.vz *= 0.9; b.goalT -= dt; if (b.goalT <= 0) { b.goalT = 0; b.goal = true; this.home(b); } }
      b.away = Math.hypot(b.x - b.hx, b.z - b.hz) > 14 && Math.hypot(b.x - sk.x, b.z - sk.z) > 22 ? b.away + dt : b.goalT ? b.away : 0; if (b.away > 8 && !b.goalT) this.home(b);
    }

    let down = 0; for (const p of this.pins) {
      const hit = (x, z, r, v) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r && !p.down && v > 2) { p.down = true; p.vx = dx / (d || 1) * v * 0.8; p.vz = dz / (d || 1) * v * 0.8; p.vy = 3 + v * 0.25; p.ax = p.vz; p.az = -p.vx; const l = Math.hypot(p.ax, p.az) || 1; p.ax /= l; p.az /= l; snd.play('clatter'); } };
      if (sk.y < 2.8) hit(sk.x, sk.z, 0.95, sk.speed); for (const b of this.balls) if (b.y < 4) hit(b.x, b.z, b.r + 0.35, Math.hypot(b.vx, b.vz)); for (const q of this.pins) if (q !== p && q.down && Math.hypot(q.vx, q.vz) > 2) hit(q.x, q.z, 0.8, Math.hypot(q.vx, q.vz) * 0.9);
      if (p.down) { down++; p.vy -= 17 * dt; p.y = Math.max(1.55 + p.tilt * 0.2, p.y + p.vy * dt); if (p.y <= 1.56 + p.tilt * 0.2) { p.vy = 0; p.vx *= Math.exp(-3 * dt); p.vz *= Math.exp(-3 * dt); } p.x += p.vx * dt; p.z += p.vz * dt; p.tilt = Math.min(1.5, p.tilt + dt * 7); }
      p.m.position.set(p.x, p.y, p.z); p.m.quaternion.setFromAxisAngle(this.q ||= new THREE.Vector3(), 0); this.q.set(p.ax, 0, p.az); p.m.quaternion.setFromAxisAngle(this.q, p.tilt);
    }
    if (down === 10 && !this.strike) { this.strike = true; snd.play('cheer'); snd.chirp('strike'); fx.confetti(23, 4, 18.4, 90); sk.cheer = 1.6; }
    if (down) { this.pinT += dt; if (this.pinT > 9 && Math.hypot(sk.x - 23, sk.z - 18.4) > 7) { this.pinT = 0; this.strike = false; for (const p of this.pins) Object.assign(p, { x: p.hx, z: p.hz, y: 3, down: false, tilt: 0, vx: 0, vz: 0, vy: 0 }); } } else for (const p of this.pins) p.y = damp(p.y, 1.55, 8, dt);

    const dF = Math.hypot(sk.x, sk.z), fast = dF < 14; this.frogT = (this.frogT || 0) + dt * (fast ? 1.9 : 0.55); // små grodorna hoppar runt stången
    for (const f of this.frogs) { const ph = (this.frogT + f.i * 0.14) % 1, n = Math.floor(this.frogT + f.i * 0.14); if (n !== f.n) { f.n = n; if (fast && f.i % 3 === 0) snd.play('croak', f.i); } const h = ph < 0.55 ? ph / 0.55 : 1, a = (n + h) * 0.16 + f.i * Math.PI * 2 / 7; f.m.position.set(Math.cos(a) * f.r, 1.56 + Math.sin(h * Math.PI) * (fast ? 0.75 : 0.35), Math.sin(a) * f.r); f.m.rotation.y = -a; f.m.scale.set(1, 1 - Math.max(0, 0.2 - Math.abs(ph - 0.75)) * 0.9, 1); if (sk.y < 2.4 && Math.hypot(sk.x - f.m.position.x, sk.z - f.m.position.z) < 0.9) f.m.position.y += 1.3; }

    for (const s of this.sheep) {
      const dx = s.x - sk.x, dz = s.z - sk.z, d = Math.hypot(dx, dz); s.t -= dt; s.baa -= dt; let want = s.yaw;
      if (d < 7) { want = Math.atan2(dx, dz); s.v = damp(s.v, 7.5, 4, dt); if (s.baa < 0) { s.baa = 4 + Math.random() * 3; snd.play('baa'); } } else { s.v = damp(s.v, s.t > 0 ? 0 : 1.2, 3, dt); if (s.t < -2.5) { s.t = 2 + Math.random() * 4; s.turn = Math.random() * 6.28; } want = s.turn ?? s.yaw; }
      if (Math.hypot(s.x + 83, s.z - 24) > 12) want = Math.atan2(-83 - s.x, 24 - s.z); s.yaw += clamp(wrap(want - s.yaw), -4 * dt, 4 * dt); s.x += Math.sin(s.yaw) * s.v * dt; s.z += Math.cos(s.yaw) * s.v * dt; s.m.position.set(s.x, terrainH(s.x, s.z) + Math.abs(Math.sin(t * 9 + s.hx)) * 0.05 * s.v, s.z); s.m.rotation.y = s.yaw;
    }
    this.moo -= dt; if (this.moo < 0 && Math.hypot(sk.x + 58, sk.z - 41) < 13 && !snd.speaking) { this.moo = 16; snd.play('moo'); }

    // piano, studs och sol/måne
    for (const [i, p] of world.tiles.entries()) { const on = sk.y < 1.75 && Math.abs(sk.x - p.x) < p.w / 2 && Math.abs(sk.z - p.z) < p.d / 2 + 0.1; if (on && !p.on) { p.glow = 1; snd.play('tile', i); } p.on = on; }
    const pad = Math.hypot(sk.x - NIGHT_PAD.x, sk.z - NIGHT_PAD.z) < NIGHT_PAD.r && sk.grounded; if (pad && !this.onPad) { this.g.isNight = !this.g.isNight; snd.play(this.g.isNight ? 'night' : 'day'); snd.chirp(this.g.isNight ? 'night' : 'day'); fx.burst(sk.x, sk.y + 0.5, sk.z, ['#ffd02e', '#fff4cf'], 26, 6); } this.onPad = pad;
  }
  home(b) { this.g.fx.burst(b.x, b.y, b.z, ['#fff'], 8, 3); Object.assign(b, { x: b.hx, z: b.hz, y: groundH(b.hx, b.hz) + 5, vx: 0, vy: 0, vz: 0, away: 0 }); }
}
