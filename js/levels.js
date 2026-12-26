// Built-in levels and the daily level. All layouts are original to GeoDasher.
(function (root) {
  const GD = root.GD || (root.GD = {});

  function builder() {
    const objects = [];
    let x = 14;
    const add = (t, dx, y) => objects.push({ t, x: x + dx, y: y || 0 });
    const b = {
      add,
      gap(n) { x += n; return b; },
      spikes(n = 1, gap = 7) { for (let i = 0; i < n; i++) add('spike', i); x += n + gap; return b; },
      step(w = 3, gap = 7) { for (let i = 0; i < w; i++) add('block', i); x += w + gap; return b; },
      stairs(n = 3) {
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) for (let h = 0; h <= i; h++) add('block', i * 4 + j, h);
        x += n * 4 + 8; return b;
      },
      pad(kind = 'yellow') { add('pad_' + kind, 0); add('spike', 2); add('spike', 3); x += 12; return b; },
      orb(kind = 'yellow') { for (let i = 2; i < 7; i++) add('spike', i); add('orb_' + kind, 3.6, 1.8); x += 15; return b; },
      portal(t) { add(t, 0, 0); x += 6; return b; },
      coin(y = 2) { add('coin', 0, y); return b; },
      // Flying corridor: pairs of pillars leaving a generous gap, alternating heights.
      pillars(n, heights = [2, 4, 3, 5], open = 4, gap = 9) {
        for (let i = 0; i < n; i++) {
          const low = heights[i % heights.length];
          for (let h = 0; h < low - 1; h++) add('block', 0, h);
          add('spike', 0, low - 1);
          for (let h = low + open + 1; h < 10; h++) add('block', 0, h);
          if (low + open < 10) add('spikeD', 0, low + open);
          x += gap;
        }
        return b;
      },
      saws(n, gap = 9) { for (let i = 0; i < n; i++) { add('saw', 0, i % 2 ? 9 : 0); add('saw', 0, i % 2 ? 8 : 1); x += gap; } return b; },
      // Alternating floor and ceiling spikes for gravity-switching modes.
      teeth(n, gap = 9) { for (let i = 0; i < n; i++) { const up = i % 2; for (let k = 0; k < 2; k++) add(up ? 'spikeD' : 'spike', k, up ? 9 : 0); x += gap; } return b; },
      // Three spikes in a row: the classic precision jump.
      triple(n = 1, gap = 9) { for (let i = 0; i < n; i++) b.spikes(3, gap); return b; },
      // Tap each ring in turn to stay above a long spike pit.
      chain(n = 3, kind = 'yellow') {
        for (let i = 2; i < 3 + n * 4; i++) add('spike', i);
        for (let i = 0; i < n; i++) add('orb_' + kind, 3.4 + i * 4.1, 1.8);
        x += 11 + n * 4; return b;
      },
      // Pads carry you across a pit with no input.
      bounce(n = 3) { for (let i = 0; i < n; i++) { add('pad_yellow', i * 7); for (let k = 2; k < 4; k++) add('spike', i * 7 + k); } x += n * 7 + 8; return b; },
      // Floating slabs over spikes.
      hops(n = 4) { for (let i = 0; i < n * 5; i++) add('spike', i + 3); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) add('slab', 3 + i * 5 + k, 0); x += n * 5 + 10; return b; },
      // Blue ring flips you to the ceiling side of a corridor, a portal brings you back.
      flip(len = 14) {
        add('grav_up', 0, 3); for (let i = 2; i < len + 6; i++) add('block', i, 7);
        add('spikeD', Math.floor(len / 2) + 3, 6); add('grav_down', len + 5, 4); x += len + 16; return b;
      },
      done(meta) { x += 6; add('end', 0, 0); return Object.assign({ objects }, meta); },
    };
    return b;
  }

  const meta = (id, name, difficulty, stars, color, bpm, seed, extra) =>
    Object.assign({ id, name, difficulty, stars, color, bpm, seed, official: true, author: 'GeoDasher' }, extra);

  const levels = [
    builder().spikes(1).spikes(1).spikes(2).step(4).coin().spikes(1).spikes(2).stairs(3).spikes(1).coin().spikes(2)
      .step(5).spikes(1).spikes(2).coin().spikes(1).step(3).spikes(2)
      .done(meta('neon-start', 'First Spark', 'Easy', 2, 210, 124, 3)),
    builder().spikes(1).pad().spikes(2).coin(2).pad('pink').orb().step(4).spikes(2).orb('pink').coin()
      .portal('mode_ship').pillars(6).coin(5).portal('mode_cube').gap(8).spikes(2).pad().spikes(3)
      .done(meta('pad-party', 'Spring Riot', 'Normal', 3, 320, 132, 11)),
    builder().spikes(2).orb().portal('mode_ball').gap(4).teeth(6).coin(4).portal('mode_cube').gap(10).stairs(3)
      .portal('mode_ufo').pillars(6, [2, 3, 4, 3], 5, 10).coin(4).portal('mode_cube').gap(10).spikes(3).orb().coin()
      .spikes(2).done(meta('gravity-garden', 'Upside Grove', 'Hard', 5, 130, 140, 23)),
    builder().portal('speed_2').spikes(3, 9).portal('mode_wave').gap(4).pillars(8, [2, 4, 3, 5], 4, 9).coin(5)
      .portal('mode_robot').gap(10).spikes(2, 9).step(3, 9).coin().portal('mode_spider').gap(4).teeth(6, 10).coin(4)
      .portal('mode_swing').gap(4).saws(5, 11).portal('mode_cube').gap(10).portal('speed_1').spikes(3).orb('red')
      .done(meta('pulse-overdrive', 'Heartbeat Rush', 'Harder', 7, 20, 152, 41)),
    builder().portal('speed_2').spikes(3, 8).pad('red').orb().portal('mode_ship').pillars(8, [1, 5, 2, 4], 4, 10).coin(5)
      .portal('size_mini').portal('mode_wave').gap(4).pillars(8, [3, 4, 2, 4], 4, 8).coin(5).portal('size_normal')
      .portal('mode_ball').gap(4).teeth(8, 9).coin(4).portal('mode_cube').portal('grav_down').gap(10)
      .portal('speed_3').spikes(2, 10).spikes(3, 10).pad().spikes(3, 10)
      .done(meta('void-circuit', 'Hollow Engine', 'Insane', 9, 265, 165, 57)),
  ];

  levels.push(
    builder().spikes(1).triple(1).step(4).chain(2).coin().hops(3).triple(2).bounce(3).coin(3).stairs(3).chain(3, 'pink').coin().triple(1)
      .done(meta('triple-threat', 'Three Fangs', 'Normal', 4, 45, 136, 63)),
    builder().chain(3).portal('mode_ball').gap(4).teeth(8, 8).coin(4).portal('mode_cube').gap(10).flip(16).coin().bounce(4).portal('mode_ufo')
      .pillars(8, [2, 4, 3, 5], 4, 10).coin(5).portal('mode_cube').gap(10).hops(4).triple(2)
      .done(meta('orbital', 'Ringleader', 'Hard', 6, 300, 144, 77)),
    builder().portal('speed_2').triple(2, 10).portal('mode_ship').pillars(10, [2, 5, 3, 1, 4], 4, 9).coin(5).portal('mode_wave').gap(4)
      .pillars(10, [3, 1, 4, 2], 4, 8).coin(4).portal('mode_cube').gap(10).portal('speed_1').chain(4).coin().hops(5).portal('speed_2').triple(3, 10)
      .done(meta('wave-temple', 'Zigzag Shrine', 'Harder', 8, 180, 158, 91)),
    builder().portal('speed_3').triple(2, 11).portal('mode_spider').gap(4).teeth(10, 9).coin(4).portal('mode_wave').portal('size_mini').gap(4)
      .pillars(10, [3, 4, 2, 4], 3, 8).coin(4).portal('size_normal').portal('mode_swing').gap(4).saws(8, 10).portal('mode_ship')
      .portal('size_mini').pillars(8, [2, 4, 3, 5], 4, 10).coin(5).portal('size_normal').portal('mode_cube').portal('grav_down').gap(12)
      .portal('speed_2').triple(2, 11).bounce(3)
      .done(meta('demon-gate', 'Inferno Keep', 'Demon', 10, 355, 174, 13)),
  );
  levels.sort((a, b) => a.stars - b.stars);

  // Platformer levels (move left/right) award moons instead of stars.
  function platform(id, name, moons, color, seed, spec) {
    const objects = [];
    const add = (t, x, y) => objects.push({ t, x, y });
    spec(add);
    return Object.assign(meta(id, name, moons > 4 ? 'Hard' : 'Normal', moons, color, 110, seed), { platformer: true, objects });
  }
  levels.push(
    platform('moon-steps', 'Lunar Ladder', 3, 180, 71, add => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) add('block', 8 + i * 6 + j, i);
      add('coin', 15, 3); add('coin', 27, 6); add('spike', 36, 0); add('spike', 37, 0);
      add('pad_yellow', 42, 0); add('coin', 44, 3); add('end', 52, 0);
    }),
    platform('crater-run', 'Comet Alley', 5, 50, 83, add => {
      [10, 18, 19, 28, 29, 40].forEach(x => add('spike', x, 0));
      for (let j = 0; j < 3; j++) { add('block', 33 + j, 1); add('block', 46 + j, 2); }
      add('coin', 14, 2); add('coin', 34, 3); add('orb_yellow', 43, 2); add('coin', 47, 4);
      add('spike', 54, 0); add('spike', 55, 0); add('end', 64, 0);
    }),
  );

  // Daily level: same date gives the same level for everyone.
  function daily(date) {
    const key = date || new Date().toISOString().slice(0, 10);
    let n = 0;
    for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = m => { n = (n * 1664525 + 1013904223) >>> 0; return (n >>> 16) % m; };
    const b = builder();
    const parts = [() => b.spikes(1 + rnd(3), 8), () => b.step(3 + rnd(3), 8), () => b.pad(), () => b.orb(), () => b.stairs(2 + rnd(2))];
    for (let i = 0; i < 18; i++) { if (i % 6 === 2) b.coin(2); parts[rnd(parts.length)](); }
    return b.done(meta('daily-' + key, 'Daily ' + key, 'Daily', 4, rnd(360), 128 + rnd(30), n % 1000));
  }

  // Never trust imported or downloaded level data.
  function sanitize(raw) {
    if (!raw || !Array.isArray(raw.objects) || raw.objects.length > 5000) throw new Error('Invalid level data');
    const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d);
    const objects = raw.objects
      .filter(o => o && GD.TYPES.includes(o.t) && Number.isFinite(o.x) && Number.isFinite(o.y))
      .map(o => ({ t: o.t, x: num(o.x, 0, 5000, 0), y: num(o.y, 0, 30, 0) }));
    return {
      name: String(raw.name || 'Untitled').slice(0, 30), version: Math.round(num(raw.version, 1, 999, 1)), author: String(raw.author || 'Guest').slice(0, 20),
      color: num(raw.color, 0, 360, 200), bpm: num(raw.bpm, 80, 200, 128), seed: num(raw.seed, 0, 9999, 1),
      song: Math.round(num(raw.song, 0, 99999999, 0)), speed: Math.round(num(raw.speed, 0, 3, 1)), mode: GD.MODES.includes(raw.mode) ? raw.mode : 'cube',
      platformer: !!raw.platformer, objects,
    };
  }

  Object.assign(GD, { levels, daily, sanitize });
  if (typeof module !== 'undefined') module.exports = GD;
})(typeof globalThis !== 'undefined' ? globalThis : this);
