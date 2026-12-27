// Built-in levels and the daily level. All layouts are original to GeoDasher.
(function (root) {
  const GD = root.GD || (root.GD = {});

  function builder() {
    const objects = [];
    let x = 14;
    const add = (t, dx, y) => objects.push({ t, x: x + dx, y: y || 0 });
    const many = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
    const b = {
      add,
      gap(n) { x += n; return b; },
      portal(t) { add(t, 0, 0); x += 5; return b; },
      color(i) { add('color_' + i, 0, 0); return b; },
      monster(dx = 0, y = 0, hang) { add(hang ? 'monsterD' : 'monster', dx, y); return b; },
      spikes(n = 1, gap = 7) { many(n, i => add('spike', i)); x += n + gap; return b; },
      step(w = 3, gap = 7) { many(w, i => add('block', i)); x += w + gap; return b; },
      stairs(n = 3) { many(n, i => many(3, j => many(i + 1, h => add('block', i * 4 + j, h)))); x += n * 4 + 8; return b; },
      // Climb high ledges, then drop back down.
      towers(n = 3) { many(n, i => { const h = [1, 2, 1, 2][i % 4]; many(4, j => many(h, k => add('block', i * 8 + j, k))); add('spike', i * 8 + 5); }); x += n * 8 + 8; return b; },
      pad(kind = 'yellow') { add('pad_' + kind, 0); add('spike', 2); add('spike', 3); x += 12; return b; },
      // Pads carry you across pits with no input.
      bounce(n = 3, gap = 7) { many(n, i => { add('pad_yellow', i * gap); add('spike', i * gap + 2); add('spike', i * gap + 3); }); x += n * gap + 8; return b; },
      springs(n = 3) { many(n, i => { add(i % 2 ? 'pad_pink' : 'pad_yellow', i * 9); add('spike', i * 9 + 2); if (!(i % 2)) add('spike', i * 9 + 3); }); x += n * 9 + 8; return b; },
      orb(kind = 'yellow') { many(4, i => add('spike', i + 2)); add('orb_' + kind, 3.4, 1.8); x += 14; return b; },
      // Tap each ring in turn to stay above a long spike pit.
      chain(n = 3, kind = 'yellow') { const d = kind === 'pink' ? 3.6 : 4.45, len = Math.round(n * d); many(len + 1, i => add('spike', i + 2)); many(n, i => add('orb_' + kind, 3.4 + i * d, 1.8)); x += 11 + len; return b; },
      // Slab islands over a spike lake.
      islands(n = 3) { many(n * 6, i => add('spike', i + 4)); many(n, i => many(3, k => add('slab', 4 + i * 6 + k, 0))); x += n * 6 + 12; return b; },
      // Optional coin: a ring floats over safe ground. Ignore it, or use it to reach the coin.
      secret() { add('orb_yellow', 2, 1.8); add('coin', 4.4, 4.1); x += 12; return b; },
      // Optional coin high up in open air, for flying sections.
      stash(y = 8.4) { add('coin', 5, y); x += 12; return b; },
      // Flying corridor of pillars leaving a generous opening.
      pillars(n, heights = [2, 4, 3, 5], open = 4.5, gap = 10) {
        many(n, i => {
          const low = heights[i % heights.length];
          many(low - 1, h => add('block', 0, h));
          add('spike', 0, low - 1);
          const top = Math.ceil(low + open);
          add('spikeD', 0, top);
          for (let h = top + 1; h < 10; h++) add('block', 0, h);
          x += gap;
        });
        return b;
      },
      saws(n, gap = 10) { many(n, i => { add('saw', 0, i % 2 ? 9 : 0); add('saw', 0, i % 2 ? 8 : 1); x += gap; }); return b; },
      // Floor and ceiling spikes in turn, for gravity-switching modes.
      teeth(n, gap = 9) { many(n, i => { const up = i % 2; many(2, k => add(up ? 'spikeD' : 'spike', k, up ? 9 : 0)); x += gap; }); return b; },
      // A raised ceiling you flip up to, then drop back from.
      flip(len = 14) { add('grav_up', 0, 0); many(len + 4, i => add('block', i + 2, 7)); add('spikeD', Math.floor(len / 2) + 3, 6); add('grav_down', len + 5, 4); x += len + 16; return b; },
      done(meta) { x += 6; add('end', 0, 0); return Object.assign({ objects }, meta); },
    };
    return b;
  }

  const meta = (id, name, difficulty, stars, color, bpm, seed, extra) =>
    Object.assign({ id, name, difficulty, stars, color, bpm, seed, official: true, author: 'GeoDasher' }, extra);

  // Each level is built around its own idea, so no two play alike.
  const levels = [
    // Learning to jump: single spikes, ledges and one friendly pad.
    builder().spikes(1, 9).spikes(1, 9).step(4, 9).spikes(2, 9).secret().color(1).stairs(3).spikes(1, 9).step(6, 8).pad()
      .color(2).secret().towers(3).spikes(2, 9).color(0).step(3, 8).spikes(1, 8).secret().spikes(2, 8)
      .done(meta('neon-start', 'First Spark', 'Easy', 2, 210, 118, 3, { style: 0 })),
    // Springs and rings: the floor does the jumping.
    builder().bounce(3).color(3).springs(4).orb().secret().portal('speed_2').color(4).bounce(4, 8).orb('pink').chain(2)
      .portal('speed_1').color(1).pad('red').gap(6).springs(3).secret().chain(3, 'pink').secret().bounce(2)
      .done(meta('pad-party', 'Spring Riot', 'Normal', 3, 320, 130, 11, { style: 1 })),
    // Monster den: slow, heavy, precise triples under gnashing jaws.
    builder().portal('speed_0').monster(2, 4).spikes(1, 8).spikes(2, 8).monster(4, 4).spikes(2, 8).step(3, 8).secret()
      .portal('speed_1').color(5).monster(3, 4).spikes(3, 9).monster(6, 4).towers(4).secret().monster(4, 4).spikes(3, 9)
      .monster(2, 4).islands(3).spikes(3, 9).secret().monster(2, 4).spikes(2, 9).spikes(3, 9)
      .done(meta('triple-threat', 'Three Fangs', 'Normal', 4, 0, 108, 63, { style: 2 })),
    // Upside down: gravity portals and the ball.
    builder().flip(14).color(2).flip(18).portal('mode_ball').gap(4).teeth(6).stash(4.5).teeth(5).color(4).portal('mode_cube').gap(9)
      .flip(12).secret().portal('mode_ball').gap(4).teeth(7, 8).stash(4.5).portal('mode_cube').gap(9).flip(20).secret()
      .done(meta('gravity-garden', 'Upside Grove', 'Hard', 5, 130, 136, 23, { style: 3 })),
    // Ring circus: orb chains and UFO hoops.
    builder().chain(2).color(1).chain(3, 'pink').secret().portal('mode_ufo').color(3).pillars(6, [2, 3, 4, 3], 5, 10).stash()
      .pillars(5, [3, 2, 4], 5, 10).portal('mode_cube').gap(9).color(4).chain(4).secret().chain(3).portal('mode_ufo')
      .pillars(6, [1, 4, 2, 3], 5, 10).stash().portal('mode_cube').gap(9).chain(2, 'pink')
      .done(meta('orbital', 'Ringleader', 'Hard', 6, 300, 146, 77, { style: 4 })),
    // Gear shifts: every speed, with the robot's long and short hops.
    builder().portal('speed_0').spikes(2, 7).portal('speed_2').color(1).spikes(2, 10).portal('mode_robot').gap(10).spikes(2, 10)
      .step(3, 10).secret().spikes(3, 10).portal('speed_3').color(3).spikes(2, 12).towers(3).portal('mode_cube').gap(12).color(5)
      .spikes(3, 11).secret().portal('speed_4').color(4).spikes(1, 14).pad().gap(6).spikes(2, 14).portal('speed_1').color(0)
      .portal('mode_robot').gap(9).step(4, 9).secret().spikes(3, 9)
      .done(meta('pulse-overdrive', 'Heartbeat Rush', 'Harder', 7, 20, 150, 41, { style: 5 })),
    // Temple of the wave: tight zigzags, then tiny.
    builder().portal('mode_wave').gap(6).color(4).pillars(8, [2, 4, 3, 5], 4.5, 9).stash().color(1).pillars(8, [4, 2, 5, 3], 4.5, 9)
      .portal('size_mini').color(2).pillars(8, [3, 4, 2, 4], 3.5, 8).stash(7.5).portal('size_normal').color(3)
      .portal('speed_2').pillars(9, [1, 3, 5, 3], 4.5, 10).stash().portal('speed_1').portal('mode_cube').gap(10).secret()
      .done(meta('wave-temple', 'Zigzag Shrine', 'Harder', 8, 180, 156, 91, { style: 6 })),
    // The machine: ship tunnels, swing copter and saw blades.
    builder().portal('mode_ship').gap(6).color(5).pillars(8, [2, 5, 3, 4], 4.5, 11).stash().saws(5, 11).color(4)
      .portal('mode_swing').gap(6).saws(7, 11).stash(4.5).teeth(5, 11).color(2).portal('mode_ship').portal('speed_2')
      .pillars(8, [3, 1, 4, 2], 4.5, 12).stash().portal('mode_swing').gap(6).teeth(6, 12).portal('speed_1').portal('mode_cube')
      .portal('grav_down').gap(10).secret().spikes(3, 9)
      .done(meta('void-circuit', 'Hollow Engine', 'Insane', 9, 265, 164, 57, { style: 7 })),
    // The keep: spider, monsters and red speed.
    builder().portal('speed_2').color(5).monster(2, 4).spikes(3, 10).portal('mode_spider').gap(6).color(4).teeth(8, 10).stash(4.5)
      .monster(2, 3, true).teeth(6, 9).portal('mode_wave').portal('size_mini').gap(6).color(3).pillars(8, [3, 4, 2, 4], 3.5, 8)
      .portal('size_normal').portal('mode_ship').gap(6).color(5).monster(8, 0).pillars(8, [3, 2, 4, 3], 4.5, 11).stash()
      .portal('mode_ball').portal('speed_3').gap(8).color(1).teeth(8, 11).portal('mode_cube').portal('grav_down').gap(12)
      .portal('speed_4').color(5).monster(3, 4).spikes(2, 13).monster(3, 4).spikes(2, 13).portal('speed_2').monster(2, 4).spikes(3, 10).secret()
      .done(meta('demon-gate', 'Inferno Keep', 'Demon', 10, 355, 174, 13, { style: 8 })),
  ];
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
    const all = [() => b.spikes(1 + rnd(3), 8), () => b.step(3 + rnd(3), 8), () => b.pad(), () => b.orb(), () => b.stairs(2 + rnd(2)),
      () => b.chain(2 + rnd(2)), () => b.towers(2 + rnd(2)), () => b.springs(2 + rnd(2)), () => b.islands(2)];
    const parts = [all[0], ...[1, 2, 3].map(() => all[1 + rnd(all.length - 1)])]; // a different mix each day
    for (let i = 0; i < 18; i++) { if (i % 6 === 2) b.secret().color(rnd(6)); parts[rnd(parts.length)](); }
    return b.done(meta('daily-' + key, 'Daily ' + key, 'Daily', 4, rnd(360), 128 + rnd(30), n % 1000, { style: rnd(9) }));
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
      song: Math.round(num(raw.song, 0, 99999999, 0)), speed: Math.round(num(raw.speed, 0, 4, 1)), mode: GD.MODES.includes(raw.mode) ? raw.mode : 'cube',
      platformer: !!raw.platformer, style: Math.round(num(raw.style, 0, 8, 0)), objects,
    };
  }

  Object.assign(GD, { levels, daily, sanitize });
  if (typeof module !== 'undefined') module.exports = GD;
})(typeof globalThis !== 'undefined' ? globalThis : this);
