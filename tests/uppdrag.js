// Körs i webbläsaren: en provåkare spelar igenom alla uppdrag i snabbspolning, med ett felsvar i varje.
// await (await import('/tests/uppdrag.js')).run(['crab','owl','fox','cow','moose'], 'Maja')
import { RHYMES, MIX } from '../src/words.js';
export async function run(list, name = '') {
  const g = window.spel, m = g.missions, out = {}, realSay = g.snd.say; g.paused = true; g.save.name = name; if (g.mode === 'menu') g.play(); g.snd.stop();
  let last = '', lines = []; g.snd.say = async (keys, who, before = () => {}) => { const L = [keys].flat(); for (const [i, k] of L.entries()) { lines.push(k); if (/^(fox_(red|yellow|blue|want|tip)|rhyme_)/.test(k)) last = k; before(i, k); await 0; } return true; };
  const errs = []; const onErr = e => errs.push(String(e.message || e.reason)); addEventListener('error', onErr); addEventListener('unhandledrejection', onErr); const ce = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ')); ce(...a); };
  const go = (x, z) => g.goTo(x, z), prim = { red: 0, yellow: 1, blue: 2 };
  for (const key of list) {
    const s = m.station(key); lines = []; last = ''; g.teleport(s.ring[0], s.ring[1], s.yaw); g.advance(1 / 60); if (m.near !== s) { out[key] = 'ringen hittades inte'; continue; } g.paused = false; g.press(); g.paused = true;
    let t = 0, wrong = 0, needWrong = true, leg = 0; const max = 260;
    while (m.active && t < max) {
      const card = document.getElementById('card'), live = m.targets.filter(o => !o.gone && o.t > 0 && o.ch !== undefined && o.ch !== 'stopp');
      if (key === 'moose' && needWrong && lines.includes('moose_wait')) { go(44, 66); if (lines.includes('moose_red')) needWrong = false; }
      else if (g.guide) go(g.guide.x, g.guide.z);
      else if (key === 'fox') { const k = last.split('_').at(-1); let want = k in prim ? [k] : Object.keys(MIX).find(q => MIX[q] === k)?.split('+') || []; if (want.length === 2 && needWrong) { const other = ['red', 'yellow', 'blue'].find(c => !want.includes(c)); want = [want[0], other]; if (lines.some(q => q.startsWith('fox_but'))) needWrong = false; } const c = want.length === 1 ? want[0] : m.paint === want[0] ? want[1] : want[0]; const p = m.puddles[prim[c]]; if (p) go(p.x, p.z); }
      else if (live.length) { const ans = key === 'crab' ? m.extra.length : key === 'owl' ? (card.querySelector('b.next')?.textContent || lines.findLast(q => q.startsWith('find_'))?.slice(5)) : RHYMES.find(r => 'rhyme_' + r[0] === last)?.[1]; let o = live.find(q => q.ch === ans); const w = live.find(q => q.ch !== ans); if (needWrong && w && lines.some(q => /^(crab_which|find_|rhyme_)/.test(q))) { o = w; if (lines.some(q => q.startsWith('oops'))) { needWrong = false; wrong++; if (key === 'owl' && card.querySelector('b')?.textContent !== ans) errs.push('ingen hjälp med bokstaven ' + ans); } } if (o) go(o.x, o.z); }
      for (let i = 0; i < 6; i++) { g.advance(1 / 60); t += 1 / 60; await 0; await 0; await 0; } if (++leg % 5 === 0) await new Promise(r => setTimeout(r, 0));
    }
    out[key] = { klar: !m.active && !!g.save.rewards[key], sekunder: Math.round(t), kvar: m.targets.length, felsvar: lines.filter(q => /oops|fox_but|moose_red/.test(q)).length, repliker: lines.join(' ').slice(0, 420) };
    for (let i = 0; i < 60; i++) g.advance(1 / 60);
  }
  g.snd.say = realSay; g.paused = false; console.error = ce; return { out, fel: errs, priser: Object.keys(g.save.rewards) };
}
