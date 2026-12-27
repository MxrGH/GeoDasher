// Level and state glue around the C physics engine (engine/engine.c). No DOM, so tests run it too.
(function (root) {
  const GD = root.GD || (root.GD = {});
  const DT = 1 / 240;
  const SPEEDS = [8.4, 10.4, 12.9, 15.6, 19.2];
  const MODES = ['cube', 'ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing'];
  const CEIL = 10;          // ceiling height for flying/rolling modes
  const G = 93;

  const TYPES = ['block', 'slab', 'spike', 'spikeD', 'saw', 'coin', 'end', 'deco',
    'orb_yellow', 'orb_pink', 'orb_red', 'orb_blue', 'orb_green', 'orb_dash',
    'pad_yellow', 'pad_pink', 'pad_red', 'pad_blue',
    'grav_down', 'grav_up', 'size_normal', 'size_mini',
    ...MODES.map(m => 'mode_' + m), ...SPEEDS.map((_, i) => 'speed_' + i),
    'monster', 'monsterD', ...[0, 1, 2, 3, 4, 5].map(i => 'color_' + i)];

  function hitbox(o) {
    const { t, x, y } = o;
    if (t === 'block') return [x, y, x + 1, y + 1];
    if (t === 'slab') return [x, y + 0.5, x + 1, y + 1];
    if (t === 'spike') return [x + 0.35, y, x + 0.65, y + 0.55];
    if (t === 'spikeD') return [x + 0.35, y + 0.45, x + 0.65, y + 1];
    if (t === 'saw') return [x + 0.15, y + 0.15, x + 0.85, y + 0.85];
    if (t.startsWith('pad_')) return [x + 0.1, y, x + 0.9, y + 0.35];
    if (t.startsWith('orb_')) return [x - 0.15, y - 0.15, x + 1.15, y + 1.15];
    if (t === 'coin') return [x, y, x + 1, y + 1];
    if (t === 'end') return [x, -100, x + 1, 100];
    if (t === 'deco' || t.startsWith('monster') || t.startsWith('color_')) return null;
    return [x, y - 2, x + 1, y + 4]; // portals are tall
  }

  if (typeof module !== 'undefined' && !root.GD_WASM) require('./wasm.js');
  const bytes = typeof atob === 'function' ? Uint8Array.from(atob(root.GD_WASM), ch => ch.charCodeAt(0)) : Buffer.from(root.GD_WASM, 'base64');
  let active = null; // the state the engine is stepping, for its callbacks
  const wasm = new WebAssembly.Instance(new WebAssembly.Module(bytes), { env: {
    used: id => +active.used.includes(id), use: id => { active.used.push(id); },
    coin: id => { if (!active.coins.includes(id)) active.coins.push(id); },
  } }).exports;
  const FIELDS = ['x', 'y', 'vx', 'vy', 'mode', 'grav', 'mini', 'speed', 'ground', 'dead', 'won', 'held', 'buffer', 'dash', 'robot', 'time', 'angle', 'face', 'late', 'coyote'];
  const BOOL = new Set(['mini', 'ground', 'dead', 'won', 'held', 'buffer', 'dash', 'late']);
  const mem = new Float64Array(wasm.memory.buffer, wasm.state(), FIELDS.length);
  let loaded = null;

  function compile(level) {
    const items = [];
    level.objects.forEach((o, id) => { const box = hitbox(o); if (box) items.push({ t: TYPES.indexOf(o.t), id, box }); });
    items.sort((a, b) => a.box[0] - b.box[0]);
    let end = 0;
    for (const o of level.objects) if (o.t === 'end') { end = o.x; break; }
    if (!end) end = level.objects.reduce((m, o) => Math.max(m, o.x), 20) + 10;
    return { level, items, end };
  }

  function newState(level) {
    return {
      x: 0, y: 0, vx: 0, vy: 0, mode: level.mode || 'cube', grav: 1, mini: false,
      speed: level.speed == null ? 1 : level.speed, ground: true, dead: false, won: false,
      held: false, buffer: false, dash: false, robot: 0, used: [], coins: [], time: 0, angle: 0, face: 1, late: false, coyote: 0,
    };
  }
  const clone = s => Object.assign({}, s, { used: s.used.slice(), coins: s.coins.slice() });
  const size = s => (s.mini ? 0.55 : 0.9);

  // input: { jump, left, right }
  function step(c, s, input) {
    if (s.dead || s.won) return s;
    if (loaded !== c) {
      wasm.reset(c.level.platformer ? 1 : 0, c.end);
      for (const it of c.items) wasm.add(it.t, it.id, ...it.box);
      loaded = c;
    }
    for (let i = 0; i < FIELDS.length; i++) { const f = FIELDS[i]; mem[i] = f === 'mode' ? MODES.indexOf(s.mode) : +s[f]; }
    active = s;
    wasm.step(input.jump ? 1 : 0, input.left ? 1 : 0, input.right ? 1 : 0);
    for (let i = 0; i < FIELDS.length; i++) { const f = FIELDS[i]; s[f] = f === 'mode' ? MODES[mem[i]] : BOOL.has(f) ? !!mem[i] : mem[i]; }
    return s;
  }

  const progress = (c, s) => (s.won ? 100 : Math.max(0, Math.min(99, Math.floor((s.x / c.end) * 100))));

  Object.assign(GD, { DT, SPEEDS, MODES, TYPES, CEIL, compile, newState, clone, step, size, hitbox, progress });
  if (typeof module !== 'undefined') module.exports = GD;
})(typeof globalThis !== 'undefined' ? globalThis : this);
