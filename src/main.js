// Startar spelet: kamera, styrning, ljus och själva spelslingan.
import * as THREE from 'three';
import { Kit, SKATER_VIEW, clamp, damp, lerp, smooth, wrap } from './kit.js';
import { groundH, terrainH, START } from './land.js';
import { buildWorld, tickWorld } from './world.js';
import { Skater, Fx } from './skater.js';
import { Missions } from './missions.js';
import { Play } from './play.js';
import { Sound } from './sound.js';
import { UI } from './ui.js';

const KEY = 'skateon-1', fresh = () => ({ name: '', look: { skin: 1, hair: 0, helmet: 0, shirt: 0, board: 0 }, rewards: {}, wear: {}, levels: {}, sound: { music: true, voice: true }, seen: false });
const save = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) for (const k in save) if (s[k] !== undefined) save[k] = typeof save[k] === 'object' ? { ...save[k], ...s[k] } : s[k]; } catch {}
const RAINBOW = ['#e8392e', '#ff8a1f', '#ffd02e', '#35ad4b', '#2378e0', '#8d45c9'];
const canvas = document.getElementById('c'), touch = matchMedia('(pointer: coarse)').matches;

const g = window.spel = { save, isNight: false, night: 0, mode: 'menu', paused: false, guide: null, store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} } };

async function boot() {
  const nextFrame = () => new Promise(r => setTimeout(r, 0));
  const renderer = g.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); let ratio = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = g.scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cdeff5', 90, 330);
  const camera = g.camera = new THREE.PerspectiveCamera(52, 1, 0.3, 1400);
  const sun = new THREE.DirectionalLight('#fff1d2', 2.3), sky = new THREE.HemisphereLight('#e6f6ff', '#d2bfb0', 2.35); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target, sky);
  const snd = g.snd = new Sound(); Object.assign(snd.on, save.sound);
  g.dress = keep => { sk.setLook(save.look, save.wear); if (!g.missions?.paint) g.resetTrail(); }; g.resetTrail = keepPaint => { if (!keepPaint) { if (g.missions) g.missions.paint = null; g.fx.colors = save.wear.fox ? RAINBOW : null; } };
  await document.fonts.load('40px "Bowlby One"').catch(() => {}); const ui = g.ui = new UI(g); ui.progress(0.05); await nextFrame();
  const world = g.world = buildWorld(scene); ui.progress(0.2); await nextFrame();
  const sk = g.sk = new Skater(scene), fx = g.fx = new Fx(scene); g.dress(); const missions = g.missions = new Missions(g), play = g.toys = new Play(g);
  snd.onLine = (t, w) => ui.line(t, w); await snd.load(v => ui.progress(0.2 + v * 0.75));

  // ---------- det som händer på brädan ----------
  sk.on = (e, d) => {
    if (e === 'jump') snd.play('jump'); if (e === 'launch' && sk.vy > 4) { snd.play('jump'); if (sk.vy > 7.5) snd.chirp(Math.random() < 0.5 ? 'wohoo' : 'trick_big'); }
    if (e === 'trick') snd.play('trick'); if (e === 'land') { snd.play('land', clamp(d.v / 16, 0, 1)); fx.burst(sk.x, sk.y + 0.1, sk.z, ['#fff6e0', '#e9dcc0'], Math.round(4 + d.v), 2.4, 0.8); if (d.trick) { if (Math.random() < 0.6) snd.chirp('trick_' + d.trick); if (d.air > 1) { sk.cheer = 0.9; fx.confetti(sk.x, sk.y + 1, sk.z, 18); } } }
    if (e === 'splash') { snd.play('splash'); fx.burst(sk.x, 0.2, sk.z, ['#bfeef5', '#ffffff', '#6fd0de'], 34, 6.5, 1.3); } if (e === 'bounce') { snd.play('bounce'); const b = world.bouncers.find(q => q.x === d.x && q.z === d.z); if (b) b.squash = 1; }
    if (e === 'boost') { snd.play('boost'); fx.burst(sk.x, sk.y + 0.3, sk.z, ['#ff6f91', '#ffd02e', '#ff8a1f'], 18, 5); } if (e === 'bonk') { snd.play('bonk'); fx.burst(sk.x + Math.sin(sk.yaw) * 0.6, sk.y + 1.4, sk.z + Math.cos(sk.yaw) * 0.6, ['#ffd02e', '#fff'], 9, 3.5); }
  };

  // ---------- styrning: finger/mus, tangentbord och handkontroll ----------
  const keys = {}, ptr = { id: null, x: 0, y: 0, t: 0 }, ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), finger = document.getElementById('finger'); let jump = false, auto = null, camYaw = START.yaw, hint = null, padWas = false;
  g.hint = yaw => { hint = { yaw, t: 1.5 }; };
  const press = () => { snd.unlock(); if (g.mode !== 'play' || g.paused) return; if (missions.near) missions.start(missions.near); else jump = true; }; g.press = press;
  const jb = document.getElementById('jump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); press(); jb.classList.add('down'); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) jb.addEventListener(e, () => jb.classList.remove('down')); jb.addEventListener('click', e => { if (e.detail === 0) press(); });
  const ground = (x, y) => { v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(v2, camera); const { origin: o, direction: d } = ray.ray; const dy = Math.min(d.y, -0.045), t = (sk.y + 0.4 - o.y) / dy; return { x: o.x + d.x * t, z: o.z + d.z * t }; };
  canvas.addEventListener('pointerdown', e => { snd.unlock(); if (g.mode !== 'play' || ptr.id !== null) return; ptr.id = e.pointerId; ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); auto = null; try { canvas.setPointerCapture(e.pointerId); } catch {} finger.hidden = false; });
  addEventListener('pointermove', e => { if (e.pointerId === ptr.id) { ptr.x = e.clientX; ptr.y = e.clientY; } });
  const up = e => { if (e.pointerId !== ptr.id) return; if (performance.now() - ptr.t < 280) auto = { ...ground(ptr.x, ptr.y), t: 3 }; ptr.id = null; finger.hidden = true; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (e.target.closest?.('input')) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) { if (k !== ' ' || g.mode === 'play' && !document.getElementById('settings').contains(e.target)) e.preventDefault(); } if (e.repeat) return; keys[k] = true; if (k === ' ' || (k === 'enter' && g.mode === 'play' && e.target === document.body)) press(); if (k === 'escape') { if (missions.active) missions.stop(true); else ui.closeSettings(); } });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (!snd.ctx) return; if (document.hidden) snd.ctx.suspend(); else snd.ctx.resume(); });
  function input(dt) {
    let x = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), y = (keys.arrowup || keys.w ? 1 : 0) - (keys.arrowdown || keys.s ? 1 : 0); const out = { yaw: null, mag: 0, jump }; jump = false;
    const pad = navigator.getGamepads?.()?.[0]; if (pad) { if (Math.hypot(pad.axes[0], pad.axes[1]) > 0.25) { x = pad.axes[0]; y = -pad.axes[1]; } if (pad.buttons[14]?.pressed) x = -1; if (pad.buttons[15]?.pressed) x = 1; if (pad.buttons[12]?.pressed) y = 1; if (pad.buttons[13]?.pressed) y = -1; const b = pad.buttons[0]?.pressed; if (b && !padWas) { press(); out.jump ||= jump; jump = false; } padWas = b; }
    if (g.mode !== 'play') return { yaw: null, mag: 0, jump: false };
    if (x || y) { auto = null; out.yaw = camYaw + Math.atan2(-x, y); out.mag = clamp(Math.hypot(x, y), 0.4, 1); return out; }
    let p = null; if (ptr.id !== null) { p = ground(ptr.x, ptr.y); finger.style.transform = `translate(${ptr.x}px,${ptr.y}px)`; } else if (auto) { p = auto; auto.t -= dt; if (auto.t < 0) auto = null; }
    if (p) { const dx = p.x - sk.x, dz = p.z - sk.z, d = Math.hypot(dx, dz); if (d > 1.1) { out.yaw = Math.atan2(dx, dz); out.mag = clamp((d - 0.7) / 5, 0.2, 1); } else auto = null; } return out;
  }

  // ---------- lägen ----------
  const off = { x: 0, y: 0, tx: 0, ty: 0 }; let turnT = 0;
  function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 64 : 52; const p = document.getElementById('panel').getBoundingClientRect(); if (g.mode === 'menu') { const side = p.left > w * 0.3; off.tx = side ? (w - p.left) / 2 : 0; off.ty = side ? 0 : (h - p.top) / 2 - h * 0.03; } else off.tx = off.ty = 0; camera.updateProjectionMatrix(); }
  g.play = () => { snd.unlock(); if (g.mode === 'play') return; g.mode = 'play'; ui.mode('play'); layout(); turnT = 1; snd.play('jump'); sk.wave = 0; document.activeElement?.blur?.(); if (!save.seen) { save.seen = true; g.store(); snd.say(['welcome', touch ? 'how' : 'how_keys', 'balloons']); } else if (!g.greeted) snd.say('welcome'); g.greeted = true; };
  g.openMenu = () => { if (missions.active) missions.stop(false); snd.stop(); g.mode = 'menu'; ui.mode('menu'); ui.sync(); sk.speed = 0; auto = null; ptr.id = null; finger.hidden = true; layout(); };
  g.reset = () => { if (missions.active) missions.stop(false); const s = fresh(); Object.assign(save, s, { seen: true }); document.getElementById('name').value = ''; g.store(); g.dress(); ui.sync(); };
  addEventListener('resize', layout); new ResizeObserver(layout).observe(document.getElementById('panel'));

  const arrowShape = (c, k, up) => new Kit().add(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0.85], [0.75, 0], [0.32, 0], [0.32, -0.75], [-0.32, -0.75], [-0.32, 0], [-0.75, 0]].map(q => new THREE.Vector2(q[0] * k, (q[1] - 0.02) * k))), { depth: 0.1, bevelEnabled: false }).rotateX(Math.PI / 2 - 0.75), c, [0, up, -up]);
  // en liten pil som visar vägen när man letar efter något
  const arrow = new THREE.Mesh(arrowShape('#ffffff', 1.22, -0.05).add(arrowShape('#ff8a1f', 1, 0.05).geometry(), '#ff8a1f').geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })); arrow.visible = false; scene.add(arrow);

  const DAY = { top: '#2f9be0', low: '#d9f4f3', fog: '#cdeff5', sun: '#fff1d2', si: 2.3, hs: '#e6f6ff', hg: '#d2bfb0', hi: 2.35 }, NIGHT = { top: '#141046', low: '#5a4a9c', fog: '#43398a', sun: '#b9c4ff', si: 1.1, hs: '#8f8cf0', hg: '#4b3f7a', hi: 1.25 }, ca = new THREE.Color(), cb = new THREE.Color(), mix = (k, n) => ca.set(DAY[k]).lerp(cb.set(NIGHT[k]), n);
  let hud = 0.16; const dots = document.getElementById('dots'); // hur stor del av höjden som kortet högst upp täcker
  // Minsta avstånd där allt i F.box syns mellan kortet högst upp och textraden längst ner.
  function fit(F, gy) {
    const tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect;
    for (let d = 11; d < 56; d += 0.5) { const back = d * 0.93, up = 1.5 + d * 0.4, L = Math.hypot(back, up - 1.6), c = back / L, s = (up - 1.6) / L; if (F.box.every(b => [b.low, b.top].every(y => { const a = b.f + back, v = y - gy - up, z = a * c - v * s, n = (a * s + v * c) / (z * tv) - 0.8 * hud; return z > 1 && b.r < z * th * 0.95 && n < 0.96 - 2 * hud && n > -0.8; }))) return d; }
    return 56;
  }
  const cam = new THREE.Vector3(), look = new THREE.Vector3(); let last = performance.now(), T = 0, slow = 0, frames = 0, camY = sk.y, over = null, overK = 0, overT = 0, O = 20, hudN = 0; cam.set(START.x, 5, START.z + 9); look.set(START.x, 2, START.z);
  function frame(now) {
    requestAnimationFrame(frame); let dt = Math.min(0.05, (now - last) / 1000); last = now; if (dt <= 0) return; if (!document.hidden && (g.mode !== 'menu' || frames++ > 60)) tune(dt); if (g.paused) dt = 0.0001; g.advance(dt); renderer.render(scene, camera);
  }
  function tune(dt) { slow = slow * 0.985 + (dt > 0.024 ? 0.015 : 0); if (slow > 0.6 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); renderer.setPixelRatio(ratio); layout(); slow = 0; } else if (slow > 0.75 && renderer.shadowMap.enabled && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; slow = 0; } }
  g.advance = dt => {
    T += dt; const inp = input(dt), menu = g.mode === 'menu'; sk.menu = damp(sk.menu, menu ? 1 : 0, 6, dt); turnT = Math.max(0, turnT - dt * 1.5); sk.wave = menu && T % 7 < 1.6 ? 1 : 0;
    const face = menu ? wrap(Math.atan2(camera.position.x - sk.x, camera.position.z - sk.z) - sk.yaw) : 0; sk.extraYaw = menu ? sk.extraYaw + wrap(face - sk.extraYaw) * (1 - Math.exp(-7 * dt)) : sk.extraYaw * Math.exp(-6 * dt); sk.frozen = menu;
    sk.update(dt, inp); missions.update(dt, T); play.update(dt, T); fx.update(dt, sk); if (sk.inWater && sk.speed > 3 && Math.random() < dt * 40) fx.burst(sk.x - Math.sin(sk.yaw) * 0.8, 0.1, sk.z - Math.cos(sk.yaw) * 0.8, ['#ffffff', '#bfeef5'], 2, 2.5, 0.8); if (sk.boostT > 0.2 && Math.random() < dt * 40) fx.burst(sk.x, sk.y + 0.2, sk.z, ['#ffd02e', '#ff8a1f'], 1, 2, 0.8);
    snd.roll(menu ? 0 : sk.speed, sk.grounded, sk.inWater); snd.tick(g.isNight); ui.action(!menu && missions.near);

    // kameran följer lugnt efter
    // överblick under frågorna (se Missions.frame)
    const F = missions.frame(); if (F) { over = F; overT = 2.5; } else overT = missions.active ? overT - dt : 0; overK = damp(overK, overT > 0 ? 1 : 0, 2.6, dt); if (overK < 0.002) over = null; const wide = over && overT > 0; if (F && ++hudN % 12 === 0) { const b = dots.getBoundingClientRect(); if (b.height) hud = clamp(b.bottom / innerHeight, 0.05, 0.45); } if (!menu) off.ty = wide ? -0.4 * hud * innerHeight : 0;
    const diff = wrap(sk.yaw - camYaw); if (wide) { camYaw += wrap(over.yaw - camYaw) * (1 - Math.exp(-3.5 * dt)); hint = null; } else if (hint) { hint.t -= dt; if (sk.speed < 4 || inp.yaw === null) camYaw += wrap(hint.yaw - camYaw) * (1 - Math.exp(-4.5 * dt)); if (hint.t < 0) hint = null; } else if (!menu) camYaw += diff * (1 - Math.exp(-dt * (0.35 + Math.min(1, sk.speed / 9) * 1.9) * (Math.abs(diff) > 2.4 ? 0.35 : 1))) * (sk.speed > 0.8 ? 1 : 0);
    const tall = camera.aspect < 1, D = menu ? (tall ? 7.2 : 6) : (tall ? 11 : 8.4) + sk.speed * 0.16, H = menu ? 1.9 : (tall ? 5.8 : 4.3) + sk.speed * 0.05, yaw = menu ? camYaw + Math.sin(T * 0.25) * 0.12 : camYaw; camY = damp(camY, sk.y, sk.grounded ? 9 : 3.2, dt); let cx = sk.x - Math.sin(yaw) * D, cz = sk.z - Math.cos(yaw) * D, cy = Math.max(camY + H, groundH(cx, cz) + 1.3, 1.2), lx = sk.x + Math.sin(yaw) * (menu ? 0 : 3.2), lz = sk.z + Math.cos(yaw) * (menu ? 0 : 3.2), ly = menu ? sk.y + 1.25 : lerp(camY, sk.y, 0.5) + 1.7;
    if (over) { const e = smooth(0, 1, overK), gy = groundH(over.x, over.z); O = damp(O, fit(over, gy), overK < 0.05 ? 60 : 5, dt); cx = lerp(cx, over.x - Math.sin(yaw) * O * 0.93, e); cz = lerp(cz, over.z - Math.cos(yaw) * O * 0.93, e); cy = lerp(cy, gy + 1.5 + O * 0.4, e); lx = lerp(lx, over.x, e); lz = lerp(lz, over.z, e); ly = lerp(ly, gy + 1.6, e); }
    const k = 1 - Math.exp(-(menu ? 4 : 11) * dt); cam.x += (cx - cam.x) * k; cam.z += (cz - cam.z) * k; cam.y += (cy - cam.y) * (1 - Math.exp(-6 * dt)); look.x += (lx - look.x) * k; look.z += (lz - look.z) * k; look.y += (ly - look.y) * k;
    camera.position.copy(cam); camera.lookAt(look); camera.updateMatrixWorld(); SKATER_VIEW.value.set(sk.x, sk.y + 1.2, sk.z).applyMatrix4(camera.matrixWorldInverse); off.x = damp(off.x, off.tx, 5, dt); off.y = damp(off.y, off.ty, 5, dt); if (Math.abs(off.x) + Math.abs(off.y) > 0.5) camera.setViewOffset(innerWidth, innerHeight, off.x, off.y, innerWidth, innerHeight); else if (camera.view) camera.clearViewOffset();

    arrow.visible = !!g.guide && Math.hypot(g.guide.x - sk.x, g.guide.z - sk.z) > 4; if (arrow.visible) { const a = Math.atan2(g.guide.x - sk.x, g.guide.z - sk.z); arrow.position.set(sk.x + Math.sin(a) * 1.3, sk.y + 2.9 + Math.sin(T * 6) * 0.1, sk.z + Math.cos(a) * 1.3); arrow.rotation.y = a; }
    g.night = damp(g.night, g.isNight ? 1 : 0, 1.6, dt); const n = g.night; world.sky.material.uniforms.top.value.copy(mix('top', n)); world.sky.material.uniforms.low.value.copy(mix('low', n)); world.sky.material.uniforms.night.value = n; scene.fog.color.copy(mix('fog', n)); sun.color.copy(mix('sun', n)); sun.intensity = lerp(DAY.si, NIGHT.si, n); sky.color.copy(mix('hs', n)); sky.groundColor.copy(mix('hg', n)); sky.intensity = lerp(DAY.hi, NIGHT.hi, n); world.winMat.emissiveIntensity = n * 1.1; world.lampMat.emissiveIntensity = 0.15 + n * 1.1; world.cloudMat.emissiveIntensity = lerp(0.42, 0.02, n);
    const sx = Math.round(sk.x + Math.sin(camYaw) * 9), sz = Math.round(sk.z + Math.cos(camYaw) * 9); sun.target.position.set(sx, 0, sz); sun.position.set(sx + 38, 66, sz + 30); tickWorld(world, dt, T, camera.position, n);
  };
  g.goTo = (x, z) => { auto = { x, z, t: 3 }; };
  g.teleport = (x, z, yaw = sk.yaw) => { Object.assign(sk, { x, z, yaw, y: sk.surface(x, z), speed: 0, vy: 0, grounded: true, boostT: 0 }); camYaw = yaw; cam.set(x - Math.sin(yaw) * 9, sk.y + 5, z - Math.cos(yaw) * 9); look.set(x, sk.y + 1.5, z); camY = sk.y; auto = null; };
  layout(); off.x = off.tx; off.y = off.ty; ui.mode('menu'); renderer.compile(scene, camera); ui.progress(1); requestAnimationFrame(t => { last = t; frame(t); });
}
boot().catch(e => { console.error(e); const m = document.getElementById('fail'); m.hidden = false; });
