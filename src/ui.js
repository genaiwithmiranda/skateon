// Knappar, klistermärken och garderoben.
import { svg } from './pictures.js';
import { LOOKS } from './skater.js';
import { REWARDS } from './missions.js';

const $ = id => document.getElementById(id);
const hairIcon = ([style, c]) => `<svg viewBox="0 0 40 40" aria-hidden="true">${{ kort: '', lång: `<path d="M7 18h26v17q-13 5-26 0z" fill="${c}"/>`, tofsar: `<circle cx="5" cy="24" r="6" fill="${c}"/><circle cx="35" cy="24" r="6" fill="${c}"/>`, lockar: [6, 11, 29, 34].map((x, i) => `<circle cx="${x}" cy="${i % 3 ? 30 : 23}" r="6" fill="${c}"/>`).join('') }[style]}<circle cx="20" cy="22" r="13" fill="#f6cfa8"/><path d="M7 21Q7 6 20 6t13 15q-7-7-14-7-6 1-12 7z" fill="${c}"/><circle cx="15" cy="24" r="1.8" fill="#2b2140"/><circle cx="25" cy="24" r="1.8" fill="#2b2140"/></svg>`;
const NAMES = { skin: 'Hud', hair: 'Hår', helmet: 'Hjälm', shirt: 'Tröja', board: 'Bräda' };

export class UI {
  constructor(g) {
    this.g = g; const { save } = g;
    $('looks').innerHTML = Object.keys(NAMES).map(k => `<div class="row" role="radiogroup" aria-label="${NAMES[k]}"><span>${NAMES[k]}</span><div>${LOOKS[k].map((v, i) => `<button type="button" role="radio" class="sw ${k === 'hair' ? 'hair' : ''}" data-k="${k}" data-i="${i}" aria-label="${NAMES[k]} ${i + 1}" ${k === 'hair' ? '' : `style="background:${v}"`}>${k === 'hair' ? hairIcon(v) : ''}</button>`).join('')}</div></div>`).join('');
    $('prizes').innerHTML = Object.entries(REWARDS).map(([k, [pic, label]]) => `<button type="button" class="prize" data-r="${k}" aria-label="${label}">${svg(pic)}</button>`).join('');
    $('looks').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; g.snd.unlock(); save.look[b.dataset.k] = +b.dataset.i; g.store(); g.dress(true); g.snd.play('pop'); this.sync(); });
    $('prizes').addEventListener('click', e => { const b = e.target.closest('.prize'); if (!b) return; g.snd.unlock(); const k = b.dataset.r; if (!save.rewards[k]) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); g.snd.play('wrong'); return; } save.wear[k] = !save.wear[k]; g.store(); g.dress(true); g.snd.play('pop'); this.sync(); });
    const name = $('name'); name.value = save.name || ''; name.addEventListener('input', () => { save.name = name.value; g.store(); }); name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') name.blur(); });
    $('go').addEventListener('click', () => g.play()); $('wardrobe').addEventListener('click', () => g.openMenu()); $('gear').addEventListener('click', () => { $('settings').hidden = false; g.paused = true; }); $('close').addEventListener('click', () => this.closeSettings());
    $('settings').addEventListener('click', e => { if (e.target.id === 'settings') this.closeSettings(); });
    for (const k of ['music', 'voice']) { const b = $(k); b.setAttribute('aria-pressed', save.sound[k]); b.addEventListener('click', () => { save.sound[k] = !save.sound[k]; b.setAttribute('aria-pressed', save.sound[k]); g.snd.on.voice = save.sound.voice; g.snd.setMusic(save.sound.music); if (!save.sound.voice) g.snd.stop(); g.store(); }); }
    const fs = $('full'); if (!document.fullscreenEnabled) fs.hidden = true; fs.addEventListener('click', () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { fs.hidden = true; }); });
    $('reset').addEventListener('click', e => { const b = e.currentTarget; if (b.dataset.sure) { g.reset(); b.textContent = 'Börja om från början'; delete b.dataset.sure; this.closeSettings(); } else { b.dataset.sure = 1; b.textContent = 'Säker? Priserna försvinner'; setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Börja om från början'; } }, 4000); } });
    $('leave').addEventListener('click', () => g.missions.stop(true)); $('again').addEventListener('click', () => { const a = g.missions.active?.again; if (a) a(); });
    this.sync();
  }
  closeSettings() { $('settings').hidden = true; this.g.paused = false; }
  sync() { const { save } = this.g; for (const b of document.querySelectorAll('.sw')) b.setAttribute('aria-checked', save.look[b.dataset.k] === +b.dataset.i); for (const b of document.querySelectorAll('.prize')) { b.classList.toggle('got', !!save.rewards[b.dataset.r]); b.setAttribute('aria-pressed', !!save.wear[b.dataset.r]); } }
  progress(v) { $('bar').style.transform = `scaleX(${v})`; if (v >= 1) { document.body.classList.add('ready'); $('go').disabled = false; } }
  mode(m) { document.body.dataset.mode = m; }
  slot(pic, on) { return `<span class="slot ${on ? '' : 'dim'}">${svg(pic)}</span>`; }
  drop(hex) { return `<span class="drop"><svg viewBox="0 0 40 48" aria-hidden="true"><path d="M20 3q16 20 16 29a16 14 0 0 1-32 0Q4 23 20 3z" fill="${hex || '#fff'}" stroke="#2b2140" stroke-width="3" ${hex ? '' : 'stroke-dasharray="4 4"'}/>${hex ? '' : '<text x="20" y="39" text-anchor="middle" font-size="20" fill="#2b2140">?</text>'}</svg></span>`; }
  light(c) { return `<span class="lamp ${c}"><i></i><i></i></span>`; }
  mission(s) { document.body.classList.add('on-mission'); $('card').innerHTML = ''; $('dots').innerHTML = ''; $('card').hidden = true; }
  missionOver() { document.body.classList.remove('on-mission'); $('card').hidden = true; }
  card(html) { const c = $('card'); c.innerHTML = html; c.hidden = false; }
  dots(i, n) { $('dots').innerHTML = i >= n ? '' : Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join(''); }
  stars(n) { const s = $('stars'); s.querySelector('b').textContent = n; s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); }
  reward(pic, label) { const r = $('reward'); $('rewardPic').innerHTML = svg(pic); $('rewardText').textContent = label; r.hidden = true; void r.offsetWidth; r.hidden = false; clearTimeout(this.rt); this.rt = setTimeout(() => { r.hidden = true; }, 4600); this.sync(); }
  line(text, who) {
    // rösten behöver små bokstäver för att läsa rätt, men textraden visar stora (utom när bokstaven är hemlig)
    const secret = $('card').textContent === '?', big = x => (secret ? x : x.toUpperCase()); text = text.replace(/^Hitta bokstaven (.)\. ., som/, (_, x) => `Hitta bokstaven ${big(x)}, som`).replace(/^(\p{L})([.!]?)$/u, (_, x, e) => x.toUpperCase() + e);
    const c = $('caption'); c.textContent = text; c.hidden = false; clearTimeout(this.ct); this.ct = setTimeout(() => { c.hidden = true; }, 1400 + text.length * 75); }
  action(near) { const b = $('jump'); if (this.wasNear === !!near) return; this.wasNear = !!near; b.classList.toggle('start', !!near); b.setAttribute('aria-label', near ? 'Starta uppdraget' : 'Hoppa'); }
}
