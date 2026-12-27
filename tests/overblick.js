// Körs i webbläsaren: är åkaren och alla svar i bild när överblickskameran fått två sekunder på sig?
// const klart = (await import('/tests/overblick.js')).watch(); ...kör uppdrag...; klart()
export function watch() {
  const g = window.spel, step = g.advance, seen = {}, v = g.camera.position.clone(); let t = 0, last = '';
  g.advance = dt => {
    step(dt); const m = g.missions, F = m.frame(), id = F && m.active.s.key + m.targets.length + (m.extra?.length || 0); if (id !== last) { last = id; t = 0; } if (!F) return; if ((t += dt) < 2) return;
    const top = 1 - 2 * document.getElementById('dots').getBoundingClientRect().bottom / innerHeight, k = m.active.s.key, r = seen[k] ||= { bilder: 0, utanför: 0, värst: 0 }; r.bilder++; let bad = 0;
    for (const p of [...m.active.points(), g.sk]) for (const y of [p.low ?? 1.5, p.top ?? 4]) { v.set(p.x, y, p.z).project(g.camera); const e = Math.max(Math.abs(v.x) - 1, v.y - top, -0.95 - v.y); bad = Math.max(bad, e); } if (bad > 0) r.utanför++; r.värst = Math.max(r.värst, +bad.toFixed(2));
  };
  return () => { g.advance = step; return seen; };
}
