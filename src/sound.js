// Röst, ljudeffekter och musik. Allt utom rösten görs direkt i webbläsaren.
import { VOICE } from './voice-index.js';
const C5 = 523.25, semi = n => C5 * 2 ** (n / 12), SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
export const PITCH = { me: 1.05, crab: 1.2, owl: 1.0, fox: 1.1, cow: 0.92, moose: 0.83 };

export class Sound {
  constructor() { this.on = { music: true, voice: true }; this.cache = {}; this.talk = 0; this.src = null; this.onLine = () => {}; this.speaking = false; }
  async load(progress = () => {}) {
    try {
      if (window.ROST_BASE64) { this.bytes = Uint8Array.from(atob(window.ROST_BASE64), c => c.charCodeAt(0)); progress(1); return; }
      const r = await fetch('vendor/voice.mp3'); if (!r.ok) throw new Error(r.status);
      const total = Object.values(VOICE).reduce((a, v) => a + v[1], 0), rd = r.body.getReader(), out = new Uint8Array(total); let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; out.set(value.subarray(0, total - n), n); n += value.length; progress(Math.min(1, n / total)); }
      this.bytes = out;
    } catch (e) { console.warn('rösten kunde inte laddas', e); progress(1); }
  }
  unlock() { // måste ske i ett tryck
    if (this.ctx) { this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.master = g(0.9, comp); this.sfx = g(0.5, this.master); this.voice = g(1.25, this.master); this.music = g(this.on.music ? 0.2 : 0, this.master);
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = buf;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true; this.rollF = c.createBiquadFilter(); this.rollF.type = 'bandpass'; this.rollF.frequency.value = 300; this.rollF.Q.value = 0.7; this.rollG = g(0, this.sfx); n.connect(this.rollF).connect(this.rollG); n.start();
    this.beat = 0; this.next = c.currentTime + 0.3; c.resume();
  }
  setMusic(v) { this.on.music = v; if (this.ctx) this.music.gain.setTargetAtTime(v ? 0.2 : 0, this.ctx.currentTime, 0.2); }

  // ---------- röst ----------
  async buffer(key) {
    const v = VOICE[key]; if (!v || !this.ctx || !this.bytes) return null;
    try { return this.cache[key] ||= await this.ctx.decodeAudioData(this.bytes.slice(v[0], v[0] + v[1]).buffer); } catch { return null; }
  }
  stop() { this.talk++; try { this.src?.stop(); } catch {} this.src = null; this.speaking = false; if (this.ctx) this.music.gain.setTargetAtTime(this.on.music ? 0.2 : 0, this.ctx.currentTime, 0.3); }
  // Säger replikerna i ordning. Ny replik avbryter den gamla. before(i) körs när replik i börjar.
  async say(keys, who = 'me', before = () => {}) {
    this.stop(); const me = this.talk, list = [keys].flat().filter(k => VOICE[k]); this.speaking = true;
    if (this.ctx && this.on.voice) this.music.gain.setTargetAtTime(this.on.music ? 0.07 : 0, this.ctx.currentTime, 0.1);
    for (const [i, k] of list.entries()) {
      const b = this.on.voice ? await this.buffer(k) : null; if (me !== this.talk) return false;
      this.onLine(VOICE[k][2], who); before(i, k);
      await new Promise(done => {
        if (b && this.ctx.state === 'running') { const s = this.src = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = PITCH[who]; s.connect(this.voice); s.onended = done; s.start(); setTimeout(done, b.duration / PITCH[who] * 1000 + 700); }
        else setTimeout(done, 500 + VOICE[k][2].length * 52);
      });
      if (me !== this.talk) return false;
    }
    this.stop(); return true;
  }
  // En kort kommentar som aldrig avbryter någon annan.
  chirp(key) { if (!this.speaking) this.say(key); }

  // ---------- effekter ----------
  tone(f, t = 0.2, { type = 'sine', v = 0.4, to = f, at = 0, a = 0.005, out = this.sfx } = {}) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), s = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t + 0.05);
  }
  noise(t = 0.2, { f = 1000, to = f, q = 1, v = 0.4, type = 'bandpass', at = 0, a = 0.004 } = {}) {
    if (!this.ctx) return; const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), s = c.currentTime + at; n.buffer = this.noiseBuf; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + t); n.connect(b).connect(g).connect(this.sfx); n.start(s, Math.random()); n.stop(s + t + 0.05);
  }
  play(name, x = 0) {
    const P = {
      jump: () => { this.noise(0.07, { f: 2400, v: 0.7 }); this.tone(170, 0.1, { type: 'triangle', to: 90, v: 0.6 }); this.tone(320, 0.22, { to: 680, v: 0.16 }); },
      land: () => { this.noise(0.12, { f: 700, to: 200, v: 0.35 + x * 0.5 }); this.tone(120, 0.12, { to: 60, v: 0.4 + x * 0.3 }); },
      trick: () => this.noise(0.4, { f: 500, to: 2600, v: 0.16, q: 2, a: 0.15 }),
      bounce: () => { this.tone(150, 0.5, { to: 720, v: 0.4, type: 'triangle' }); this.tone(300, 0.5, { to: 1440, v: 0.12 }); },
      boost: () => { this.noise(0.7, { f: 400, to: 3200, v: 0.35, q: 1.5, a: 0.1 }); [0, 4, 7, 12].forEach((n, i) => this.tone(semi(n - 12), 0.18, { type: 'square', v: 0.07, at: i * 0.05 })); },
      bonk: () => { this.tone(260, 0.16, { to: 130, v: 0.5, type: 'triangle' }); this.tone(400, 0.28, { to: 190, v: 0.18, at: 0.07 }); },
      splash: () => { this.noise(0.6, { f: 2200, to: 500, v: 0.45, q: 0.6 }); this.tone(300, 0.2, { to: 900, v: 0.12, at: 0.08 }); },
      star: () => { this.tone(semi(12), 0.16, { v: 0.22 }); this.tone(semi(19), 0.35, { v: 0.2, at: 0.07 }); },
      tile: () => this.pluck(semi(SCALE[x] - 12), 0.9, this.sfx, 0.7),
      pop: () => this.tone(420, 0.1, { to: 900, v: 0.25 }),
      count: () => this.tone(semi(SCALE[Math.min(7, x)]), 0.3, { v: 0.3, type: 'triangle' }),
      right: () => [0, 4, 7, 12].forEach((n, i) => this.pluck(semi(n), 0.6, this.sfx, 0.55, i * 0.08)),
      wrong: () => { this.tone(300, 0.2, { to: 250, v: 0.22, type: 'triangle' }); this.tone(240, 0.3, { to: 200, v: 0.22, type: 'triangle', at: 0.18 }); },
      fanfare: () => { [0, 0, 0, 4, 7, 4, 7, 12].forEach((n, i) => { const at = [0, 0.13, 0.26, 0.39, 0.6, 0.8, 0.93, 1.06][i]; this.tone(semi(n), i > 6 ? 1.1 : 0.2, { type: 'sawtooth', v: 0.09, at }); this.tone(semi(n - 12), i > 6 ? 1.1 : 0.2, { type: 'square', v: 0.06, at }); }); this.noise(1.2, { f: 6000, v: 0.12, at: 1.06, q: 0.4 }); },
      cheer: () => { this.noise(1.5, { f: 900, to: 1400, v: 0.35, q: 0.7, a: 0.2 }); [0, 1, 2].forEach(i => this.tone(700 + i * 130, 0.7, { to: 1100 + i * 90, v: 0.05, at: i * 0.12 })); },
      paint: () => { this.noise(0.35, { f: 900, to: 260, v: 0.4, q: 3 }); this.tone(180, 0.25, { to: 420, v: 0.25, at: 0.05 }); },
      croak: () => [0, 0.1].forEach(at => this.tone(190 + x * 40, 0.08, { type: 'sawtooth', v: 0.1, to: 240 + x * 40, at })),
      moo: () => this.tone(175, 1.1, { type: 'sawtooth', to: 118, v: 0.13, a: 0.2 }),
      baa: () => { for (let i = 0; i < 7; i++) this.tone(400 - i * 8, 0.07, { type: 'sawtooth', v: 0.06, at: i * 0.075 }); },
      horn: () => { for (const at of [0, 0.2]) { this.tone(392, 0.15, { type: 'square', v: 0.08, at }); this.tone(494, 0.15, { type: 'square', v: 0.08, at }); } },
      whistle: () => { this.tone(2100, 0.35, { v: 0.14, to: 2250 }); this.tone(2200, 0.35, { v: 0.1, to: 2050 }); },
      clatter: () => [0, 0.05, 0.12, 0.2].forEach(at => this.noise(0.08, { f: 1100 + Math.random() * 1600, v: 0.35, q: 3, at })),
      night: () => [12, 7, 4, 0].forEach((n, i) => this.pluck(semi(n), 1.2, this.sfx, 0.4, i * 0.14)),
      day: () => [0, 4, 7, 12].forEach((n, i) => this.pluck(semi(n), 1.2, this.sfx, 0.4, i * 0.14)),
      tick: () => this.tone(900, 0.05, { v: 0.18, type: 'square' }),
    }; P[name]?.();
  }
  roll(speed, ground, water) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.rollG.gain.setTargetAtTime(ground ? Math.min(0.42, speed * 0.032) : 0, t, 0.05); this.rollF.frequency.setTargetAtTime(water ? 1100 + speed * 30 : 180 + speed * 34, t, 0.08);
  }
  // ---------- musik: en liten sommarvisa som hittar på sig själv ----------
  pluck(f, t, out, v = 0.5, at = 0) { this.tone(f, t, { type: 'triangle', v, at, out }); this.tone(f * 2, t * 0.5, { v: v * 0.3, at, out }); }
  tick(night) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.on.music) { if (this.ctx) this.next = this.ctx.currentTime + 0.1; return; }
    const step = night ? 0.36 : 0.27;
    if (this.next < this.ctx.currentTime - 1) this.next = this.ctx.currentTime;
    while (this.next < this.ctx.currentTime + 0.35) {
      const b = this.beat++, at = this.next - this.ctx.currentTime, bar = Math.floor(b / 8), i = b % 8, root = [0, 5, 7, 0, -3, 5, 7, 0][bar % 8], m = this.music;
      if (i % 4 === 0) this.pluck(semi(root - 24 + (i ? 7 : 0)), 0.7, m, 0.75, at);
      if ([2, 3, 6, 7].includes(i)) for (const n of [0, root === -3 ? 3 : 4, 7]) this.pluck(semi(root - 12 + n), 0.22, m, i % 2 ? 0.13 : 0.24, at + (i % 2 ? 0.03 : 0));
      if (i === 0 && bar % 2 === 0) this.motif = Array.from({ length: 8 }, (_, q) => (q % 2 ? Math.random() < 0.35 : Math.random() < 0.8) ? [0, 2, 4, 7, 9, 12][Math.floor(Math.random() * 6)] : null);
      const n = this.motif?.[i]; if (n != null && bar % 8 !== 7) this.pluck(semi(n), 0.5, m, night ? 0.2 : 0.36, at);
      this.next += step * (i % 2 ? 0.88 : 1.12);
    }
  }
}
