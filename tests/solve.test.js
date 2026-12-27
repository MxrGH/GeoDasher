// A bot searches over button inputs using the real engine to prove each level is beatable
// (and, separately, that every coin can be reached).
require('../js/engine.js');
require('../js/levels.js');
const GD = globalThis.GD;

// hold = ticks between input changes: 14 is ~58 ms, so a pass never needs frame-perfect timing.
function solve(level, wantCoin, hold = 14, limit = 600000) {
  const c = GD.compile(level);
  const coinX = wantCoin == null ? null : level.objects[wantCoin].x;
  const actions = level.platformer
    ? [{ right: 1 }, { right: 1, jump: 1 }, {}, { jump: 1 }]
    : [{}, { jump: 1 }];
  const seen = new Set();
  const stack = [GD.newState(level)];
  let nodes = 0, best = 0;
  while (stack.length && nodes < limit) {
    const s = stack.pop();
    best = Math.max(best, s.x);
    for (let i = actions.length - 1; i >= 0; i--) {
      const n = GD.clone(s);
      for (let k = 0; k < hold && !n.dead && !n.won; k++) GD.step(c, n, actions[i]);
      nodes++;
      if (n.dead) continue;
      if (coinX != null && !n.coins.includes(wantCoin) && n.x > coinX + 1.5 && !level.platformer) continue;
      if (n.won) { if (wantCoin == null || n.coins.includes(wantCoin)) return { ok: true, time: n.time }; continue; }
      if (n.time > 90) continue;
      const key = [level.platformer ? '' : Math.round(n.time * 24), Math.round(n.x * 5), Math.round(n.y * 6), Math.round(n.vy),
        n.grav, n.mode, +n.held, +n.buffer, +n.ground, wantCoin != null && n.coins.includes(wantCoin) ? 1 : 0].join();
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push(n);
    }
  }
  return { ok: false, stuckAt: Math.round(best), end: c.end };
}

let failed = 0;
const check = (label, r) => {
  console.log(`${r.ok ? 'PASS' : 'FAIL'} ${label} ${r.ok ? r.time.toFixed(1) + 's' : `stuck at x=${r.stuckAt}/${r.end}`}`);
  if (!r.ok) failed++;
};
for (const lv of GD.levels) {
  check(lv.name, solve(lv));
  check(`  ${lv.name} on an offset timing grid`, solve(lv, null, 17));
  const noCoin = lv.objects.filter(o => o.t !== 'coin');
  check(`  ${lv.name} without touching coins`, solve(Object.assign({}, lv, { objects: noCoin })));
  lv.objects.forEach((o, i) => { if (o.t === 'coin') check(`  coin at x=${o.x}`, solve(lv, i)); });
}
const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 25 + i)).toISOString().slice(0, 10));
const badDays = days.filter(d => !solve(GD.daily(d)).ok);
console.log(badDays.length ? `FAIL daily levels: ${badDays}` : 'PASS 60 daily levels');
process.exit(failed || badDays.length ? 1 : 0);
