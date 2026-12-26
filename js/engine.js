// Pure game simulation: no DOM, so the browser and the test bot run the same physics.
(function (root) {
  const GD = root.GD || (root.GD = {});
  const DT = 1 / 240;
  const SPEEDS = [8.4, 10.4, 12.9, 15.6];
  const MODES = ['cube', 'ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing'];
  const CEIL = 10;          // ceiling height for flying/rolling modes
  const G = 93;

  const TYPES = ['block', 'slab', 'spike', 'spikeD', 'saw', 'coin', 'end', 'deco',
    'orb_yellow', 'orb_pink', 'orb_red', 'orb_blue', 'orb_green', 'orb_dash',
    'pad_yellow', 'pad_pink', 'pad_red', 'pad_blue',
    'grav_down', 'grav_up', 'size_normal', 'size_mini',
    ...MODES.map(m => 'mode_' + m), ...SPEEDS.map((_, i) => 'speed_' + i)];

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
    if (t === 'deco') return null;
    return [x, y - 2, x + 1, y + 4]; // portals are tall
  }

  // Objects are bucketed by column so collision cost does not grow with level length.
  function compile(level) {
    const cols = new Map();
    level.objects.forEach((o, id) => {
      const box = hitbox(o);
      if (!box) return;
      const item = { o, id, box };
      for (let c = Math.floor(box[0]); c <= Math.floor(box[2]); c++) {
        if (!cols.has(c)) cols.set(c, []);
        cols.get(c).push(item);
      }
    });
    let end = 0;
    for (const o of level.objects) if (o.t === 'end') { end = o.x; break; }
    if (!end) end = level.objects.reduce((m, o) => Math.max(m, o.x), 20) + 10;
    return { level, cols, end };
  }

  function newState(level) {
    return {
      x: 0, y: 0, vx: 0, vy: 0, mode: level.mode || 'cube', grav: 1, mini: false,
      speed: level.speed == null ? 1 : level.speed, ground: true, dead: false, won: false,
      held: false, buffer: false, dash: false, robot: 0, used: [], coins: [], time: 0, angle: 0, face: 1,
    };
  }
  const clone = s => Object.assign({}, s, { used: s.used.slice(), coins: s.coins.slice() });

  const size = s => (s.mini ? 0.55 : 0.9);
  const over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  function nearby(c, x0, x1) {
    const out = [], seen = new Set();
    for (let i = Math.floor(x0); i <= Math.floor(x1); i++)
      for (const it of c.cols.get(i) || []) if (!seen.has(it.id)) { seen.add(it.id); out.push(it); }
    return out;
  }

  // Jump the spider to the next surface in the gravity direction; hazards on the way kill.
  function teleport(c, s) {
    const w = size(s), dir = -s.grav; // after flipping, travel this way
    let target = dir > 0 ? CEIL - w : 0;
    const items = nearby(c, s.x, s.x + w);
    for (const { o, box } of items) {
      if (o.t !== 'block' && o.t !== 'slab') continue;
      if (box[0] >= s.x + w || box[2] <= s.x) continue;
      if (dir > 0 && box[1] >= s.y + w - 0.01) target = Math.min(target, box[1] - w);
      if (dir < 0 && box[3] <= s.y + 0.01) target = Math.max(target, box[3]);
    }
    const sweep = [s.x, Math.min(s.y, target), s.x + w, Math.max(s.y, target) + w];
    for (const { o, box } of items)
      if ((o.t.startsWith('spike') || o.t === 'saw') && over(sweep, box)) s.dead = true;
    s.y = target; s.grav = -s.grav; s.vy = 0; s.ground = true;
  }

  // input: { jump, left, right }
  function step(c, s, input) {
    if (s.dead || s.won) return s;
    const jump = !!input.jump;
    const press = jump && !s.held;
    if (press) s.buffer = true;
    if (!jump) { s.buffer = false; s.dash = false; s.robot = 0; }
    s.held = jump;
    s.time += DT;

    const platformer = !!c.level.platformer;
    const sp = SPEEDS[s.speed];
    s.vx = platformer ? ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 7.5 : sp;
    if (s.vx) s.face = s.vx > 0 ? 1 : -1;

    const m = s.mode, gd = s.grav, k = s.mini ? 1.25 : 1;
    if (s.dash) s.vy = 0;
    else if (m === 'cube') {
      if (press) s.late = s.coyote > 0;
      if (jump && (s.ground || (s.late && s.coyote > 0))) { s.coyote = 0; s.late = false; s.vy = 20 * gd * (s.mini ? 0.82 : 1); s.ground = false; s.buffer = false; }
      s.vy -= G * gd * DT;
    } else if (m === 'ship') {
      const push = (jump ? 40 : -34) * gd * k;
      s.vy += push * (s.vy * push < 0 ? 1.45 : 1) * DT;
      s.vy = Math.max(-11, Math.min(11, s.vy));
    } else if (m === 'ball') {
      if (s.buffer && s.ground) { s.grav = -gd; s.vy = -6 * gd; s.ground = false; s.buffer = false; }
      s.vy -= 58 * s.grav * DT;
    } else if (m === 'ufo') {
      if (press) { s.vy = 12.5 * gd; s.buffer = false; }
      s.vy -= 48 * gd * k * DT;
    } else if (m === 'wave') {
      s.vy = (jump ? 1 : -1) * gd * (platformer ? 9 : sp) * (s.mini ? 1.8 : 1);
    } else if (m === 'robot') {
      if (press && s.ground) { s.robot = 0.22; s.ground = false; s.buffer = false; }
      if (s.robot > 0) { s.vy = 11.5 * gd; s.robot = Math.max(0, s.robot - DT); }
      else s.vy -= G * gd * DT;
    } else if (m === 'spider') {
      if (s.buffer && s.ground) { s.buffer = false; teleport(c, s); }
      s.vy -= G * s.grav * DT;
    } else if (m === 'swing') {
      if (press) { s.grav = -gd; s.buffer = false; s.vy *= 0.5; }
      s.vy -= 46 * s.grav * DT;
      s.vy = Math.max(-12, Math.min(12, s.vy));
    }
    if (m !== 'wave' && !s.dash) s.vy = Math.max(-26, Math.min(26, s.vy));

    const w = size(s);
    const flying = m === 'ship' || m === 'ufo' || m === 'swing';
    const prevY = s.y;
    s.x = Math.max(0, s.x + s.vx * DT);
    s.y += s.vy * DT;
    if (s.ground && s.vy <= 0 && s.grav > 0 || s.ground && s.vy >= 0 && s.grav < 0) s.coyote = 0.05;
    else s.coyote = Math.max(0, (s.coyote || 0) - DT);
    s.ground = false;

    // Arena bounds
    if (s.y <= 0) {
      s.y = 0;
      if (s.grav > 0) { s.ground = true; if (s.vy < 0) s.vy = 0; }
      else if (m === 'cube' || m === 'robot') s.dead = true;
      else if (s.vy < 0) s.vy = 0;
    }
    if (m !== 'cube' && m !== 'robot') {
      if (s.y + w >= CEIL) {
        s.y = CEIL - w;
        if (s.grav < 0) s.ground = true;
        if (s.vy > 0) s.vy = 0;
      }
    } else if (s.y > 30) s.dead = true;

    const items = nearby(c, s.x - 0.3, s.x + w + 0.3);
    let box = [s.x, s.y, s.x + w, s.y + w];

    for (const it of items) {
      const t = it.o.t;
      if ((t !== 'block' && t !== 'slab') || !over(box, it.box)) continue;
      const b = it.box;
      if (m === 'wave') { s.dead = true; break; }
      const tol = 0.22 + Math.abs(s.y - prevY);
      const fromTop = prevY >= b[3] - tol, fromBelow = prevY + w <= b[1] + tol;
      if (fromTop && (s.grav > 0 || flying || m === 'ball' || m === 'spider')) {
        s.y = b[3]; if (s.vy < 0) s.vy = 0; if (s.grav > 0) s.ground = true;
      } else if (fromBelow && (s.grav < 0 || flying || m === 'ball' || m === 'spider')) {
        s.y = b[1] - w; if (s.vy > 0) s.vy = 0; if (s.grav < 0) s.ground = true;
      } else if (platformer && s.vx !== 0) {
        s.x = s.vx > 0 ? b[0] - w : b[2];
      } else {
        const inset = w * 0.22;
        if (over([s.x + inset, s.y + inset, s.x + w - inset, s.y + w - inset], b)) { s.dead = true; break; }
        continue;
      }
      box = [s.x, s.y, s.x + w, s.y + w];
    }

    for (const it of items) {
      if (s.dead) break;
      const t = it.o.t, id = it.id;
      if (t === 'block' || t === 'slab' || !over(box, it.box)) continue;
      if (t === 'spike' || t === 'spikeD' || t === 'saw') { s.dead = true; continue; }
      if (t === 'end') { s.won = true; continue; }
      if (t === 'coin') { if (!s.coins.includes(id)) s.coins.push(id); continue; }
      if (s.used.includes(id)) continue;
      const g = s.grav;
      if (t.startsWith('orb_')) {
        if (!s.buffer) continue;
        s.buffer = false; s.ground = false; s.robot = 0;
        if (t === 'orb_yellow') s.vy = 20 * g;
        else if (t === 'orb_pink') s.vy = 15 * g;
        else if (t === 'orb_red') s.vy = 25 * g;
        else if (t === 'orb_blue') { s.grav = -g; s.vy = -8 * g; }
        else if (t === 'orb_green') { s.grav = -g; s.vy = -20 * g; }
        else if (t === 'orb_dash') { s.dash = true; s.vy = 0; }
      } else if (t.startsWith('pad_')) {
        s.ground = false;
        if (t === 'pad_yellow') s.vy = 24 * g;
        else if (t === 'pad_pink') s.vy = 16 * g;
        else if (t === 'pad_red') s.vy = 26 * g;
        else { s.grav = -g; s.vy = -10 * g; }
      } else if (t === 'grav_down') s.grav = 1;
      else if (t === 'grav_up') s.grav = -1;
      else if (t === 'size_mini') s.mini = true;
      else if (t === 'size_normal') s.mini = false;
      else if (t.startsWith('mode_')) { s.mode = t.slice(5); s.vy *= 0.4; s.robot = 0; s.dash = false; }
      else if (t.startsWith('speed_')) s.speed = +t.slice(6);
      s.used.push(id);
    }

    if (!platformer && s.x >= c.end) s.won = true;
    // Cube spins half a turn per jump and eases flat on landing.
    if (s.mode === 'cube') {
      if (!s.ground) s.angle += 415 * DT * s.grav * s.face;
      else s.angle += (Math.round(s.angle / 90) * 90 - s.angle) * Math.min(1, DT * 28);
    }
    return s;
  }

  const progress = (c, s) => (s.won ? 100 : Math.max(0, Math.min(99, Math.floor((s.x / c.end) * 100))));

  Object.assign(GD, { DT, SPEEDS, MODES, TYPES, CEIL, compile, newState, clone, step, size, hitbox, progress });
  if (typeof module !== 'undefined') module.exports = GD;
})(typeof globalThis !== 'undefined' ? globalThis : this);
