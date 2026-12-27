// De fem uppdragen. Man startar genom att stanna i ringen och svarar genom att skejta till rätt sak.
import * as THREE from 'three';
import { Kit, clamp, damp, lerp, pick, shuffle, smooth } from './kit.js';
import { terrainH, ZONES, CAR_LOOP, CROSS, blockCircle } from './land.js';
import { HOSTS, balloon, car, lookAtFlat } from './creatures.js';
import { NUMBERS, LETTERS, EASY_LETTERS, SPELL_WORDS, RHYMES, PAINT, MIX } from './words.js';
import { image } from './pictures.js';

class Stopped extends Error {}
const POP = ['#ff6f91', '#25a7dc', '#7ccf3a', '#ff8a1f', '#8d45c9', '#ffd02e'];
export const REWARDS = { crab: ['badring', 'En badring!'], owl: ['vingar', 'Ugglevingar!'], fox: ['regnbåge', 'Ett regnbågsspår!'], cow: ['kobräda', 'En ko-bräda!'], moose: ['älghorn', 'Älghorn!'], crown: ['krona', 'Guldkronan!'] };
const STATIONS = [
  { key: 'crab', color: '#f2503b', icon: 'snäcka', dir: [1, 0] },
  { key: 'owl', color: '#8d45c9', icon: 'A', dir: [-0.844, -0.537] },
  { key: 'fox', color: '#ff8a1f', icon: 'pensel', dir: [0, -1] },
  { key: 'cow', color: '#ff6f91', icon: 'ko', dir: [-0.912, 0.41] },
  { key: 'moose', color: '#35ad4b', icon: 'trafikljus', dir: [0, 1], ring: [44, 49], host: [50.6, 53.4], hostTurn: Math.PI },
];

export class Missions {
  constructor(game) {
    this.g = game; this.scene = game.scene; this.active = null; this.targets = []; this.anims = []; this.waits = []; this.paint = null; this.near = null; this.idle = 0;
    this.stations = STATIONS.map(s => {
      const z = ZONES[s.key], [dx, dz] = s.dir, at = (f, r) => [z.x + dx * f - dz * r, z.z + dz * f + dx * r];
      const host = HOSTS[s.key](), hp = s.host ?? at(-4.5, -6.2), ring = s.ring ?? at(-10.5, 0), hy = terrainH(...hp);
      host.position.set(hp[0], hy, hp[1]); host.rotation.y = Math.atan2(ring[0] - hp[0], ring[1] - hp[1]); this.scene.add(host); blockCircle(hp[0], hp[1], host.r);
      const mat = new THREE.MeshLambertMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 0.35 });
      const rm = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.2, 10, 40).rotateX(Math.PI / 2), mat); rm.position.set(ring[0], terrainH(...ring) + 0.12, ring[1]); this.scene.add(rm);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(2.45, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.4, depthWrite: false })); glow.position.y = 0.02; rm.add(glow);
      const b = balloon(s.color, c => { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); if (s.icon === 'A') { c.fillStyle = s.color; c.font = '170px "Bowlby One", sans-serif'; c.textAlign = 'center'; c.fillText('A', 128, 190); } });
      if (s.icon !== 'A') image(s.icon).then(im => { const m = b.sign.material.map; m.image.getContext('2d').drawImage(im, 44, 44, 168, 168); m.needsUpdate = true; });
      b.position.set(hp[0] - dx * 0.5, hy, hp[1] - dz * 0.5); this.scene.add(b);
      return { ...s, at, yaw: Math.atan2(dx, dz), host, ring, rm, b, joy: 0 };
    });
    // färgpölarna finns alltid, även när man bara leker
    const fx = this.stations[2]; this.puddles = [['red', 1, -6.6], ['yellow', 7.5, 0], ['blue', 1, 6.6]].map(([c, f, r]) => {
      const [x, z] = fx.at(f, r), sh = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = 2.7 + Math.sin(a * 3 + f) * 0.28 + Math.sin(a * 5 + r) * 0.18; i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(q + Math.sin(f) * 0.28 + Math.sin(r) * 0.18, 0); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.06, bevelSegments: 3 }).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: PAINT[c].hex, emissive: PAINT[c].hex, emissiveIntensity: 0.12 })); m.position.set(x, terrainH(x, z) + 0.05, z); m.receiveShadow = true; this.scene.add(m);
      const k = new Kit().cyl('#e9e6f2', [0, 0.75, 0], [0.75, 0.68, 1.5]).ring('#c9c5d8', [0, 1.5, 0], [0.75, 0.07], [Math.PI / 2, 0, 0]).cyl(PAINT[c].hex, [0, 1.46, 0], [0.7, 0.7, 0.1]).cyl(PAINT[c].hex, [0, 0.75, 0], [0.76, 0.72, 0.7]).mesh(), [bx, bz] = fx.at(f + (r ? 1.2 : 4), r * 1.62 || 0); k.position.set(bx, terrainH(bx, bz), bz); this.scene.add(k); blockCircle(bx, bz, 0.85);
      return { c, x, z, m, inside: false };
    });
    // Rävens duk
    const cv = this.easel = document.createElement('canvas'); cv.width = 512; cv.height = 368; this.clearEasel(); this.easelTex = new THREE.CanvasTexture(cv); this.easelTex.colorSpace = THREE.SRGBColorSpace;
    const e = game.world.easel, pm = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 3.38), new THREE.MeshBasicMaterial({ map: this.easelTex })); pm.position.set(e.x, e.y, e.z); this.scene.add(pm);
    this.traffic = new Traffic(game);
  }
  station(k) { return this.stations.find(s => s.key === k); }
  clearEasel() { const c = this.easel.getContext('2d'); c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 512, 368); this.blobs = 0; }
  splat(hex) {
    const c = this.easel.getContext('2d'), [x, y] = [[130, 120], [350, 110], [230, 235], [400, 260], [110, 280]][this.blobs++ % 5]; c.fillStyle = hex;
    c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, r = 68 + Math.sin(a * 7) * 14 + Math.sin(a * 3 + x) * 14; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill();
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + x, r = 95 + (i * 37 % 40); c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 5 + i % 4 * 4, 0, 7); c.fill(); } this.easelTex.needsUpdate = true;
  }

  // ---------- det som händer varje bildruta ----------
  update(dt, t) {
    const { sk, camera, save } = this.g; this.near = null;
    for (const s of this.stations) {
      const d = Math.hypot(sk.x - s.host.position.x, sk.z - s.host.position.z); s.joy = Math.max(0, s.joy - dt); s.host.anim(t + s.color.length, s.joy > 0);
      if (d < 24) lookAtFlat(s.host, sk.x, sk.z, dt);
      const top = s.b.top; top.position.set(Math.sin(t * 0.5 + s.yaw) * 0.6, 12.5 + Math.sin(t * 0.8 + s.yaw) * 0.4, Math.cos(t * 0.4) * 0.5); s.b.string.scale.y = 9.3; s.b.string.rotation.set(Math.cos(t * 0.4) * 0.05, 0, -Math.sin(t * 0.5 + s.yaw) * 0.06); s.b.string.position.y = 0.4;
      const a = Math.atan2(camera.position.x - s.b.position.x, camera.position.z - s.b.position.z); s.b.sign.position.set(Math.sin(a) * 2.62, 0.1, Math.cos(a) * 2.62); s.b.sign.rotation.y = a;
      s.rm.visible = !this.active; s.rm.scale.setScalar(1 + Math.sin(t * 3) * 0.05); s.rm.material.emissiveIntensity = 0.35 + Math.sin(t * 3) * 0.2;
      if (!this.active && Math.hypot(sk.x - s.ring[0], sk.z - s.ring[1]) < 3.3 && sk.grounded) this.near = s;
    }
    for (const p of this.puddles) { const inn = sk.grounded && Math.hypot(sk.x - p.x, sk.z - p.z) < 2.8; p.dwell = inn && !this.paint ? (p.dwell || 0) + dt : 0; if (inn && (!p.inside || p.dwell > 1.8)) this.dip(p.c); p.inside = inn; }
    if (this.paint && !this.active && Math.hypot(sk.x + 4, sk.z + 80) > 75) { this.paint = null; this.g.resetTrail(); }
    for (const o of this.targets) {
      o.t += dt; const s = o.gone ? Math.max(0, 1 - (o.t - o.gone) * 5) : o.t < 0 ? 0 : 1 + Math.sin(Math.min(1, o.t * 2.6) * Math.PI) * 0.25 * (o.t < 0.385 ? 1 : 0) - Math.max(0, 1 - o.t * 5); o.g.scale.setScalar(Math.max(0.001, s));
      o.bump = Math.max(0, (o.bump || 0) - dt * 1.6); o.obj.position.y = o.h + Math.sin(t * 2.2 + o.x) * 0.09 + Math.sin(o.bump * Math.PI) * 0.9; o.obj.rotation.y = Math.atan2(camera.position.x - o.x, camera.position.z - o.z) + Math.sin(o.bump * 12) * o.bump * 0.4;
      const d = Math.hypot(sk.x - o.x, sk.z - o.z); if (d > 2.7) o.armed = true; if (!o.armed && !o.missed && d < 1.95 && o.t > 0) { o.dwell = (o.dwell || 0) + dt; if (o.dwell > 1.6) { o.armed = true; o.dwell = 0; } } if (d > 2.7) o.missed = false; o.hit = o.armed && !o.gone && o.t > 0.3 && d < 1.95 && sk.y < terrainH(o.x, o.z) + 2.4; if (o.hit) o.armed = false;
    }
    this.targets = this.targets.filter(o => { if (o.gone && o.t - o.gone > 0.25) { this.scene.remove(o.g); return false; } return true; });
    this.anims = this.anims.filter(f => !f(dt));
    this.traffic.update(dt, t, this.active?.s.key === 'moose');
    if (this.active) {
      const s = this.active.s, z = ZONES[s.key]; if (Math.hypot(sk.x - z.x, sk.z - z.z) > z.r + 20) { this.stop(true); return; }
      this.idle += dt; if (this.idle > 15 && !this.g.snd.speaking && this.active.again) { this.idle = 0; this.active.again(); }
      for (const w of [...this.waits]) { const v = w.f(dt); if (v) { this.waits.splice(this.waits.indexOf(w), 1); w.ok(v); } }
    }
  }
  dip(c) {
    const { sk, fx, snd } = this.g, mixed = this.paint && MIX[[this.paint, c].sort().join('+')]; this.paint = mixed || c; const hex = PAINT[this.paint].hex;
    fx.colors = [hex]; fx.burst(sk.x, sk.y + 0.3, sk.z, [hex, PAINT[c].hex], 26, 6, 1.3); snd.play('paint'); this.dipped = this.paint; if (mixed && !this.active) snd.chirp('fox_got_' + mixed);
  }

  // ---------- byggstenar för uppdragen ----------
  until(f) { return new Promise((ok, no) => this.waits.push({ f, ok, no })); }
  wait(s) { let t = 0; return this.until(dt => (t += dt) > s); }
  async say(keys, before) { const run = this.active; this.idle = 0; let done = false; this.g.snd.say(keys, run.s.key, before).then(() => { done = true; }); await this.until(() => done); }
  tell(keys, before) { this.idle = 0; this.g.snd.say(keys, this.active.s.key, before); }
  target(obj, x, z, data, delay = 0, h = 0.35, color = '#fffaf0') {
    const g = new THREE.Group(), y = terrainH(x, z); g.position.set(x, y, z); g.add(new Kit().cyl(color, [0, 0.07, 0], [1.8, 1.9, 0.14], undefined, 32).cyl('#fffaf0', [0, 0.1, 0], [1.4, 1.4, 0.12], undefined, 32).mesh(false)); g.add(obj); g.scale.setScalar(0.001); this.scene.add(g);
    const d = Math.hypot(this.g.sk.x - x, this.g.sk.z - z), o = { g, obj, x, z, h, t: -delay, armed: d > 2.7, ...data }; this.targets.push(o); return o;
  }
  clear(keep) { for (const o of this.targets) if (o !== keep && !o.gone) o.gone = Math.max(o.t, 0); }
  letter(ch, x, z, delay, size = 2) { const c = pick(POP), m = new Kit().text(c, [0, 0, 0], String(ch), size, [0, 0, 0], 0.28).mesh(); return this.target(m, x, z, { ch }, delay, 0.4, c); }
  async sign(name, x, z, delay) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 256); c.drawImage(await image(name), 24, 24, 208, 208);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const col = pick(POP), g = new THREE.Group();
    g.add(new Kit().box(col, [0, 1.75, 0], [2.7, 2.7, 0.24], undefined, 0.2).rod(col, [0, 0, 0], [0, 0.5, 0], 0.13).mesh()); const p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: tx })); p.position.set(0, 1.75, 0.13); g.add(p); return this.target(g, x, z, { ch: name }, delay, 0.1, col);
  }
  // Väntar tills barnet åkt till rätt sak. Fel svar: skaka lite och prova igen.
  async choose(right, again, help = () => {}) {
    this.active.again = () => { help(); again(); }; let tries = 0;
    for (;;) {
      const o = await this.until(() => this.targets.find(x => x.hit)); this.idle = 0;
      if (o.ch === right) { this.good(o); return tries; }
      tries++; o.missed = true; o.bump = 0.5; this.g.snd.play('wrong'); this.tell(['oops' + pick([1, 2, 3])]); help(); this.idle = 11; // frågan upprepas efter en liten stund
      if (tries >= 2) for (const x of this.targets) if (x.ch === right) x.bump = 1; // liten hjälp på vägen
    }
  }
  good(o) { const { sk, fx, snd } = this.g; snd.play('right'); fx.confetti(o?.x ?? sk.x, (o ? terrainH(o.x, o.z) : sk.y) + 2, o?.z ?? sk.z, 34); sk.cheer = 1.1; this.active.s.joy = 1.6; }
  look() { this.g.hint(this.active.s.yaw); }
  // Överblick: när man ska välja ser kameran åkaren och alla svar samtidigt. points() ger det som ska synas.
  overview(points) { this.active.points = points; }
  gap(v) { return v * (this.g.camera.aspect < 1 ? 0.84 : 1); } // lite tätare på en stående telefon
  frame() {
    const a = this.active, pts = a?.points?.(); if (!pts?.length) return null; const z = ZONES[a.s.key], [dx, dz] = a.s.dir, { sk } = this.g; if (Math.hypot(sk.x - z.x, sk.z - z.z) > z.r + 7) return null;
    let f0 = 1e9, f1 = -1e9, r0 = 1e9, r1 = -1e9; const box = [], add = (p, low, top, w) => { const x = p.x - z.x, y = p.z - z.z, f = x * dx + y * dz, q = y * dx - x * dz; f0 = Math.min(f0, f); f1 = Math.max(f1, f); r0 = Math.min(r0, q); r1 = Math.max(r1, q); box.push({ f, r: q, low, top, w }); };
    for (const p of pts) add(p, p.low ?? terrainH(p.x, p.z), p.top ?? terrainH(p.x, p.z) + 2.5, p.w ?? 2); add(sk, terrainH(sk.x, sk.z), terrainH(sk.x, sk.z) + 2, 1.2);
    const f = (f0 + f1) / 2, q = (r0 + r1) / 2, [x, y] = a.s.at(f, q); for (const b of box) { b.f -= f; b.r = Math.abs(b.r - q) + b.w; } return { x, z: y, yaw: a.s.yaw, box };
  }

  // ---------- start och slut ----------
  async start(s) {
    if (this.active) return; const { ui, sk, snd, save } = this.g, run = this.active = { s, again: null }; sk.speed = 0; this.idle = 0; this.look(); snd.play('pop'); s.joy = 1;
    try { ui.mission(s); await this.say(s.key + '_hi'); await this[s.key](s, save.levels[s.key] || 0); await this.finish(s); }
    catch (e) { if (!(e instanceof Stopped)) { console.error(e); } }
    if (this.active === run) this.stop(false);
  }
  stop(talk) {
    const w = this.waits; this.waits = []; this.active = null; w.forEach(x => x.no(new Stopped())); this.clear(); for (const a of this.extra || []) this.scene.remove(a); this.extra = []; this.g.guide = null; this.traffic.want = null; this.g.ui.missionOver();
    if (talk) this.g.snd.say('later'); else if (this.g.snd.speaking) this.g.snd.stop(); this.g.resetTrail(!!this.paint);
  }
  async finish(s) {
    const { save, ui, snd, fx, sk } = this.g, first = !save.rewards[s.key]; this.active.again = null; this.clear(); s.joy = 6; sk.cheer = 3; snd.play('fanfare'); fx.confetti(sk.x, sk.y + 3, sk.z, 120); save.levels[s.key] = (save.levels[s.key] || 0) + 1; ui.dots(9, 9);
    if (!first) { this.g.store(); await this.wait(1.2); await this.say(s.key + '_again'); return; }
    save.rewards[s.key] = save.wear[s.key] = true; this.g.store(); this.g.dress(); ui.reward(...REWARDS[s.key]); await this.wait(1.2); await this.say(s.key + '_done'); await this.wait(0.8);
    if (['crab', 'owl', 'fox', 'cow', 'moose'].every(k => save.rewards[k]) && !save.rewards.crown) { save.rewards.crown = save.wear.crown = true; this.g.store(); this.g.dress(); snd.play('fanfare'); for (let i = 0; i < 4; i++) fx.confetti(sk.x, sk.y + 3 + i, sk.z, 60); ui.reward(...REWARDS.crown); await this.wait(1.2); await this.say('crown'); await this.wait(1); }
  }

  // ---------- 1. Krabban: räkna ----------
  async crab(s, level) {
    const { snd, ui, sk } = this.g, rounds = [['collect', clamp(3 + level, 3, 6)], ['count', clamp(2 + Math.floor(Math.random() * 3) + level, 2, 8)], ['collect', clamp(5 + level, 5, 8)], ['count', clamp(3 + Math.floor(Math.random() * 3) + level, 3, 9)]];
    for (const [i, [kind, n]] of rounds.entries()) { ui.dots(i, 4); this.look(); this.overview(null); if (kind === 'collect') await this.collect(s, n); else await this.howMany(s, n); await this.wait(0.5); }
  }
  async collect(s, n) {
    const { snd, ui } = this.g, spots = shuffle([[-3, 8], [1, -8], [2, 0], [4, 9.5], [6, -4], [8, 4], [10, -9], [12, 0], [11, 9], [5, -11.5]]).slice(0, n), shells = spots.map(([f, r], i) => {
      const [x, z] = s.at(f, r), k = new Kit(), c = ['#ffb08a', '#ff8fab', '#ffe08a', '#b7a3ef'][i % 4]; for (let q = -3; q <= 3; q++) k.ball(c, [q * 0.2, 0.62 - Math.abs(q) * 0.055, 0], [0.13, 0.62 - Math.abs(q) * 0.05, 0.2], [0, 0, -q * 0.24], 10); k.box(c, [0, 0.12, 0], [0.5, 0.24, 0.3]); return this.target(k.mesh(), x, z, { ch: 'snäcka' }, 0.12 * i, 0.5, '#ffe2a0');
    }); let got = 0; const show = () => ui.card(Array.from({ length: n }, (_, i) => ui.slot('snäcka', i < got)).join('')); show(); this.tell('collect' + n); this.active.again = () => this.tell('collect' + n);
    while (got < n) {
      const o = await this.until(() => { const left = shells.filter(x => !x.gone), { sk } = this.g; this.g.guide = left.sort((a, b) => Math.hypot(a.x - sk.x, a.z - sk.z) - Math.hypot(b.x - sk.x, b.z - sk.z))[0]; return left.find(x => x.hit); });
      o.gone = o.t; got++; this.idle = 0; show(); snd.play('count', got - 1); this.g.fx.burst(o.x, terrainH(o.x, o.z) + 0.8, o.z, ['#ffd02e', '#fff'], 10, 4); this.tell('n' + got);
    }
    this.g.guide = null; await this.wait(0.75); this.good(); await this.say('got' + n);
  }
  async howMany(s, n) {
    const { snd, ui } = this.g, balls = this.extra = Array.from({ length: n }, (_, i) => {
      const per = this.g.camera.aspect > 1.6 ? 9 : 5, row = Math.floor(i / per), [x, z] = s.at(9.5, (i % per - (Math.min(per, n - row * per) - 1) / 2) * 2.6), y = terrainH(x, z) + 3.6 + row * 2.3, k = new Kit(); ['#e8392e', '#fffaf0', '#2378e0', '#fffaf0', '#ffd02e', '#fffaf0'].forEach((c, j) => k.add(new THREE.SphereGeometry(0.95, 8, 14, j * Math.PI / 3, Math.PI / 3), c)); const m = k.mesh(); m.position.set(x, y + 14, z); m.visible = false; m.rest = { x, z, low: y, top: y + 2.1, w: 1.2 }; this.scene.add(m);
      let v = 0, w = i * 0.28, hop = 0; m.hop = () => { hop = 1; }; this.anims.push(dt => { if (!m.parent) return true; w -= dt; if (w > 0) return false; m.visible = true; if (hop) { v = 6; hop = 0; } v -= 22 * dt; m.position.y += v * dt; m.rotation.x += v * dt * 0.05; if (m.position.y < y + 0.95) { m.position.y = y + 0.95; if (v < -4) snd.play('pop'); v = v < -2 ? -v * 0.45 : 0; } return false; }); return m;
    });
    this.overview(() => [...balls.map(b => b.rest), ...this.targets]); ui.card(ui.slot('boll', true) + '<b>?</b>'); await this.say('crab_look'); await this.wait(0.3 + n * 0.12);
    const opts = new Set([n]); while (opts.size < 3) { const o = n + pick([-2, -1, 1, 2]); if (o > 0 && o < 11) opts.add(o); }
    [...opts].sort((a, b) => a - b).forEach((v, i) => this.letter(v, ...s.at(4.5, this.gap((i - 1) * 5.8)), i * 0.15)); this.tell('crab_which'); const right = n;
    this.active.again = () => this.tell('crab_which'); let tries = 0;
    for (;;) { const o = await this.until(() => this.targets.find(x => x.hit)); this.idle = 0; if (o.ch === right) { this.good(o); this.clear(o); break; } tries++; o.missed = true; o.bump = 0.5; snd.play('wrong'); await this.say(['oops' + pick([1, 3])]); await this.countAloud(balls); }
    ui.card(`${ui.slot('boll', true)}<b>${n}</b>`); await this.countAloud(balls); await this.say('praise' + pick([1, 2, 3, 4])); this.clear(); for (const b of balls) this.scene.remove(b); this.extra = [];
  }
  async countAloud(balls) { await this.say(balls.map((_, i) => 'n' + (i + 1)), i => { balls[i].hop(); this.g.snd.play('count', i); }); }

  // ---------- 2. Ugglan: bokstäver ----------
  async owl(s, level) {
    const { ui, save } = this.g, name = cleanName(save.name), own = shuffle([...new Set(name)]), ask = shuffle([...new Set([...own.slice(0, 2), ...shuffle(EASY_LETTERS).slice(0, 4)])]).slice(0, 3), n = level > 0 ? 4 : 3; this.overview(() => this.targets);
    for (const [i, ch] of ask.entries()) {
      ui.dots(i, 4); this.look(); const opts = shuffle([ch, ...shuffle(EASY_LETTERS.filter(c => c !== ch)).slice(0, n - 1)]); opts.forEach((c, j) => this.letter(c, ...s.at(5 + (j % 2) * 1.5, this.gap((j - (n - 1) / 2) * 5.2) + 1), j * 0.12));
      ui.card(`<b>${level > 0 ? '?' : ch}</b>`); const reveal = () => ui.card(`<b>${ch}</b>`); this.tell('find_' + ch); await this.choose(ch, () => this.tell('find_' + ch), reveal); reveal(); await this.wait(0.4); await this.say(['praise' + pick([1, 2, 3, 4, 5])]); this.clear(); await this.wait(0.5);
    }
    ui.dots(3, 4); this.look(); const word = name.length > 1 ? name : pick(SPELL_WORDS), mine = name.length > 1, L = [...word], spots = shuffle([[1.5, -8], [1.5, -2.7], [1.5, 2.7], [1.5, 8], [7.2, -8], [7.2, -2.7], [7.2, 2.7], [7.2, 8], ...(word.length > 8 ? [[12.6, -7.5], [12.6, -2.5], [12.6, 2.5], [12.6, 7.5]] : [])]).slice(0, L.length); let got = 0;
    const show = () => ui.card((mine ? '' : ui.slot(word.toLowerCase(), true)) + `<em class="${L.length > 6 ? 'long' : ''}">` + L.map((c, i) => `<b class="${i < got ? '' : i === got ? 'next' : 'dim'}">${c}</b>`).join('') + '</em>'); show(); L.forEach((c, i) => this.letter(c, ...s.at(spots[i][0], this.gap(spots[i][1]) + 1.4), i * 0.1));
    const intro = mine ? 'owl_name' : 'spell_' + word, again = () => this.tell(['l_' + L[got]]); await this.say([intro, 'l_' + L[0]]); this.active.again = again;
    while (got < L.length) { const o = await this.until(() => this.targets.find(x => x.hit)); this.idle = 0; if (o.ch === L[got]) { o.gone = o.t; got++; show(); this.g.snd.play('count', got); this.g.fx.confetti(o.x, terrainH(o.x, o.z) + 1.5, o.z, 14); this.tell(got < L.length ? ['l_' + o.ch, 'l_' + L[got]] : ['l_' + o.ch]); } else { o.missed = true; o.bump = 0.5; this.g.snd.play('wrong'); this.tell(['oops3', 'l_' + L[got]]); } }
    await this.wait(0.7); this.good(); await this.say(mine ? 'owl_name_done' : 'spelled_' + word);
  }

  // ---------- 3. Räven: blanda färger ----------
  async fox(s, level) {
    const { ui } = this.g, first = pick(['red', 'yellow', 'blue']), mixes = shuffle(['orange', 'green', 'purple']).slice(0, level > 0 ? 3 : 2), rounds = 1 + mixes.length; this.clearEasel(); this.paint = null; this.g.fx.colors = null; const e = this.g.world.easel, all = [...this.puddles.map(p => ({ x: p.x, z: p.z, top: terrainH(p.x, p.z) + 0.3, w: 2.8 })), { x: e.x, z: e.z, top: e.y + 1.9, w: 2.5 }]; this.overview(() => (this.g.camera.aspect > 1.6 ? all.slice(0, 3) : all)); // duken får bara vara med om det finns plats
    ui.dots(0, rounds); this.look(); ui.card(ui.drop(PAINT[first].hex)); this.dipped = null; this.tell('fox_' + first); this.active.again = () => this.tell('fox_' + first);
    for (;;) { const c = await this.until(() => { const v = this.dipped; this.dipped = null; return v; }); if (c === first) break; this.paint = null; this.tell('fox_' + first); } this.good(); this.splat(PAINT[first].hex); await this.say('praise' + pick([1, 2, 3, 4]));
    for (const [i, want] of mixes.entries()) {
      ui.dots(i + 1, rounds); this.look(); this.paint = null; this.dipped = null; let a = null, tries = 0; const show = (x, y) => ui.card(`${ui.drop(x)}<i>+</i>${ui.drop(y)}<i>=</i>${ui.drop(PAINT[want].hex)}`), ask = () => this.tell(tries > 0 ? 'fox_tip_' + want : 'fox_want_' + want); show(); ask(); this.active.again = ask;
      for (;;) {
        const c = await this.until(() => { const v = this.dipped; this.dipped = null; return v; }); this.idle = 0; if (PAINT[c] && ['red', 'yellow', 'blue'].includes(c)) { a = c; show(PAINT[c].hex); continue; }
        const [p, q] = Object.keys(MIX).find(k => MIX[k] === c).split('+'); show(PAINT[a || p].hex, PAINT[a === p ? q : p].hex);
        if (c === want) { this.good(); this.splat(PAINT[c].hex); await this.say('fox_got_' + c); break; }
        tries++; await this.say(['fox_got_' + c, 'fox_but_' + want]); this.paint = null; this.g.fx.colors = null; a = null; this.dipped = null; show(); ask();
      }
    }
  }

  // ---------- 4. Kossan: rimma ----------
  async cow(s, level) {
    const { ui } = this.g, qs = shuffle(RHYMES).slice(0, level > 0 ? 4 : 3); this.overview(() => this.targets);
    for (const [i, [a, b]] of qs.entries()) {
      ui.dots(i, qs.length); this.look(); const w = shuffle([b, ...shuffle(RHYMES.filter(r => r[0] !== a)).slice(0, 2).map(r => pick(r))]), signs = []; for (const [j, x] of w.entries()) signs.push(await this.sign(x, ...s.at(5.5, this.gap((j - 1) * 6)), j * 0.15));
      const ask = () => this.tell(['rhyme_' + a, ...w.map(x => 'w_' + x)], k => { if (k && signs[k - 1]) signs[k - 1].bump = 1; }); ui.card(ui.slot(a, true)); ask(); await this.choose(b, ask); ui.card(ui.slot(a, true) + ui.slot(b, true)); await this.wait(0.5); await this.say('rhymed_' + a); this.clear(); await this.wait(0.4);
    }
  }

  // ---------- 5. Älgen: vänta på grönt ----------
  async moose(s) {
    const { ui, sk, snd } = this.g, T = this.traffic, near = CROSS.z - 6.6, far = CROSS.z + 6.4; T.want = 'red'; await this.say('moose_rule');
    for (let i = 0; i < 3; i++) {
      ui.dots(i, 3); const from = i % 2 ? far : near, to = i % 2 ? near : far, side = Math.sign(CROSS.z - from); T.want = 'red'; this.g.hint(side > 0 ? 0 : Math.PI); this.stopline(from); ui.card(ui.light('red')); if (i) await this.say('moose_back');
      this.tell('moose_wait'); this.active.again = () => this.tell(T.walk === 'green' ? 'moose_go' : 'moose_wait'); this.g.guide = { x: CROSS.x, z: from }; let held = 0; const need = 2.4 + Math.random() * 2, guard = this.guard(from, side);
      await this.until(dt => { guard(); const there = Math.hypot(sk.x - CROSS.x, sk.z - from) < 4.2 && sk.speed < 7; held = there ? held + dt : Math.max(0, held - dt); return held > need && !snd.speaking; });
      T.want = 'green'; await this.until(() => T.walk === 'green'); ui.card(ui.light('green')); snd.play('tick'); this.tell('moose_go'); this.stopline(to); this.g.guide = { x: CROSS.x, z: to };
      await this.until(() => Math.sign(CROSS.z - side * -CROSS.half - sk.z) !== side && Math.abs(sk.z - to) < 3.6 && Math.abs(sk.x - CROSS.x) < 9); this.g.guide = null; this.good(); await this.say('moose_cross');
    }
  }
  stopline(z) { this.clear(); const o = this.target(new THREE.Group(), CROSS.x, z, { ch: 'stopp' }, 0, 0, '#35ad4b'); return o; }
  guard(from, side) { const { sk, snd } = this.g; return () => { const d = (sk.z - (CROSS.z - side * (CROSS.half + 0.3))) * side; if (d > 0 && d < 7.5 && Math.abs(sk.x - CROSS.x) < 26 && this.traffic.walk === 'red') { sk.kz = -side * 12; sk.speed = 0; sk.boostT = 0; if (!snd.speaking || !this.scold) { this.scold = true; snd.play('whistle'); this.tell('moose_red'); setTimeout(() => { this.scold = false; }, 2500); } } }; }
}
// Förnamnet i versaler. Accenter tas bort (Zoë -> ZOE) men Å, Ä och Ö är egna bokstäver.
export const cleanName = n => {
  let v = (n || '').normalize('NFC').toUpperCase().trim().split(/\s+/)[0]; if (v.length > 12) v = v.split('-')[0];
  return [...v].map(c => 'ÅÄÖ'.includes(c) ? c : c.normalize('NFD')[0]).join('').replace(/[^A-ZÅÄÖ]/g, '').slice(0, 12);
};

// ---------- bilar och trafikljus ----------
class Traffic {
  constructor(game) {
    this.g = game; this.len = CAR_LOOP.getLength(); this.walk = 'red'; this.t = 0; this.want = null; this.clearT = 0;
    let best = 9e9; for (let i = 0; i < 600; i++) { const p = CAR_LOOP.getPointAt(i / 600), d = Math.hypot(p.x - (CROSS.x - 5.4), p.z - CROSS.z); if (d < best) { best = d; this.stopAt = i / 600 * this.len; } }
    this.cars = ['#e8392e', '#ffd02e', '#25a7dc', '#8d45c9'].map((c, i) => { const m = car(c); game.scene.add(m); const b = { x: 0, z: 0, r: 1.35 }, b2 = { x: 0, z: 0, r: 1.35 }; game.sk.dynamic.push(b, b2); return { m, s: this.len * (i / 4 + 0.08), v: 6, b, b2, honk: 0 }; });
    this.heads = [[CROSS.x - 5, CROSS.z - 4.9, Math.PI], [CROSS.x + 5, CROSS.z + 4.9, 0]].map(([x, z, rot]) => {
      const g = new THREE.Group(); g.position.set(x, terrainH(x, z), z); g.rotation.y = rot; g.add(new Kit().cyl('#ffd02e', [0, 1.3, 0], [0.13, 0.16, 2.6]).box('#2b2140', [0, 3.7, 0], [1.5, 2.7, 0.55], undefined, 0.25).box('#2b2140', [0, 4.75, 0.42], [1.25, 0.1, 0.5]).box('#2b2140', [0, 3.6, 0.42], [1.25, 0.1, 0.5]).mesh()); blockCircle(x, z, 0.35);
      const man = go => { const k = new Kit().ball('#fff', [0, 0.36, 0], 0.13, undefined, 10); go ? k.rod('#fff', [0, 0.2, 0], [-0.04, -0.08, 0], 0.1).rod('#fff', [-0.04, -0.1, 0], [0.2, -0.42, 0], 0.06).rod('#fff', [-0.04, -0.1, 0], [-0.24, -0.42, 0], 0.06).rod('#fff', [0, 0.16, 0], [0.24, 0, 0], 0.05).rod('#fff', [0, 0.16, 0], [-0.22, -0.02, 0], 0.05) : k.rod('#fff', [0, 0.18, 0], [0, -0.08, 0], 0.12).rod('#fff', [-0.07, -0.1, 0], [-0.07, -0.42, 0], 0.06).rod('#fff', [0.07, -0.1, 0], [0.07, -0.42, 0], 0.06).rod('#fff', [-0.17, 0.16, 0], [-0.17, -0.12, 0], 0.045).rod('#fff', [0.17, 0.16, 0], [0.17, -0.12, 0], 0.045); return k; };
      const mk = (c, y, go) => { const mat = new THREE.MeshBasicMaterial({ color: c }), d = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24), mat); d.position.set(0, y, 0.29); g.add(d); const m = man(go).mesh(false, new THREE.MeshBasicMaterial({ color: '#2b2140' })); m.position.set(0, y, 0.29); m.scale.z = 0.3; g.add(m); return mat; };
      const h = { red: mk('#ff3b30', 4.25, false), green: mk('#37e06a', 3.12, true) }; game.scene.add(g); return h;
    }); this.lights();
  }
  lights() { for (const h of this.heads) { h.red.color.set(this.walk === 'red' ? '#ff4a3d' : '#4a2030'); h.green.color.set(this.walk === 'green' ? '#3fe873' : '#1f4a33'); } }
  set(w) { if (w !== this.walk) { this.walk = w; this.t = 0; this.lights(); } }
  update(dt, time, mission) {
    this.t += dt; const { sk, snd } = this.g, far = Math.hypot(sk.x - 44, sk.z - 68) > 90;
    if (this.want) { const busy = this.cars.some(c => { const d = c.s - this.stopAt; return d > -1.6 && d < 11; }); if (this.want === 'red') this.set('red'); else { this.hold = true; if (!busy) this.set('green'); } } else { this.hold = false; if (this.t > (this.walk === 'red' ? 8 : 7)) this.set(this.walk === 'red' ? 'green' : 'red'); }
    if (this.want !== 'green') this.hold = false;
    const stop = this.walk === 'green' || this.hold;
    for (const c of this.cars) {
      let v = 7.2; const gap = o => { let d = o - c.s; if (d < 0) d += this.len; return d; };
      if (stop) { const d = gap(this.stopAt); if (d > 1.5 && d < 7) v = Math.min(v, Math.max(0, (d - 2.2) * 1.6)); }
      for (const o of this.cars) if (o !== c) { const d = gap(o.s); if (d < 9) v = Math.min(v, Math.max(0, (d - 4.8) * 1.5)); }
      const dx = sk.x - c.m.position.x, dz = sk.z - c.m.position.z, f = dx * Math.sin(c.m.rotation.y) + dz * Math.cos(c.m.rotation.y), l = Math.abs(dx * Math.cos(c.m.rotation.y) - dz * Math.sin(c.m.rotation.y)); c.honk -= dt;
      if (f > 0 && f < 8 && l < 2.6 && sk.y < c.m.position.y + 2) { v = Math.min(v, Math.max(0, (f - 3.6) * 1.4)); if (f < 5.5 && c.honk < 0) { c.honk = 4; snd.play('horn'); } }
      c.v = damp(c.v, v, v < c.v ? 9 : 2, dt); c.s = (c.s + c.v * dt) % this.len; if (far) continue;
      const p = CAR_LOOP.getPointAt(c.s / this.len), t = CAR_LOOP.getTangentAt(c.s / this.len); c.m.position.set(p.x, terrainH(p.x, p.z) + 0.1 + Math.abs(Math.sin(time * 9 + c.s)) * 0.03 * Math.min(1, c.v), p.z); c.m.rotation.y = Math.atan2(t.x, t.z); for (const w of c.m.wheels) w.rotation.x += c.v * dt * 2.4;
      c.b.x = p.x + t.x * 0.95; c.b.z = p.z + t.z * 0.95; c.b2.x = p.x - t.x * 0.95; c.b2.z = p.z - t.z * 0.95; c.b.top = c.b2.top = c.m.position.y + 1.9;
    }
  }
}
export { NUMBERS, LETTERS, lerp, smooth };
