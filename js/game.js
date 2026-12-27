// Runs one level: input, fixed-step simulation, practice checkpoints, ghost and drawing.
(function () {
  const GD = window.GD;
  const canvas = document.getElementById('game');
  const g = canvas.getContext('2d');
  const input = { jump: false, left: false, right: false };
  let run = null, raf = 0, last = 0, acc = 0;

  function fit() {
    const r = window.devicePixelRatio || 1;
    canvas.width = innerWidth * r; canvas.height = innerHeight * r;
  }
  addEventListener('resize', fit); fit();

  const keyMap = { Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    if (!run || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (keyMap[e.code]) { input[keyMap[e.code]] = true; e.preventDefault(); }
    else if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    else if (e.repeat) return;
    else if (e.code === 'KeyR') restart();
    else if (e.code === 'KeyZ' && run.practice) checkpoint();
    else if (e.code === 'KeyX' && run.practice) run.checkpoints.pop();
  });
  addEventListener('keyup', e => { if (keyMap[e.code]) input[keyMap[e.code]] = false; });
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); if (run) input.jump = true; });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { input.jump = false; });
  addEventListener('blur', () => { input.jump = input.left = input.right = false; if (run && !run.paused && !run.over) togglePause(); });
  for (const b of document.querySelectorAll('[data-hold]')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); input[b.dataset.hold] = true; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { input[b.dataset.hold] = false; });
  }

  function start(level, opts = {}) {
    stop();
    const c = GD.compile(level);
    const before = GD.store.data.progress[level.id]?.best || 0;
    run = { level, c, practice: !!opts.practice, onExit: opts.onExit, startX: opts.startX || 0, editor: !!opts.editor,
      shownBest: before, flash: 0, attempt: 0, checkpoints: [], deaths: [], ghost: null, bestX: 0, paused: false, over: false, camX: 0, camY: 0, particles: [] };
    document.body.classList.add('playing');
    document.body.classList.toggle('platformer', !!level.platformer);
    const solid = new Set(level.objects.filter(o => o.t === 'block').map(o => o.x + ',' + o.y));
    const has = (x, y) => solid.has(x + ',' + y);
    run.triggers = level.objects.filter(o => o.t.startsWith('color_')).sort((a, b) => a.x - b.x);
    run.near = o => ({ u: has(o.x, o.y + 1), d: has(o.x, o.y - 1), l: has(o.x - 1, o.y), r: has(o.x + 1, o.y) });
    restart(true);
    last = performance.now(); acc = 0;
    raf = requestAnimationFrame(frame);
  }

  function restart(full) {
    const d = GD.store.data;
    const cp = run.practice && run.checkpoints[run.checkpoints.length - 1];
    if (cp) run.s = GD.clone(cp);
    else {
      run.s = GD.newState(run.level);
      if (run.startX) run.s.x = run.startX;
      GD.audio.play(run.level);
    }
    run.s.held = input.jump; run.s.buffer = false;
    run.attempt++; d.attempts++; run.trace = []; run.tick = 0; run.dead = 0; run.over = false; run.paused = false; run.rings = []; run.squash = 0;
    if (full === true) run.attempt = 1;
    GD.ui.hideOverlay();
  }

  function checkpoint() { if (!run.s.dead) run.checkpoints.push(GD.clone(run.s)); }

  function togglePause() {
    if (run.over) return;
    run.paused = !run.paused;
    if (!run.paused) { GD.ui.hideOverlay(); return; }
    input.jump = false;
    GD.ui.overlay('Paused', [`${run.level.name}: ${GD.progress(run.c, run.s)}%`,
      'Space/click: jump · R: restart · practice: Z place / X remove checkpoint'], [
      ['Resume', togglePause],
      ['Restart', () => { run.checkpoints = []; restart(); }],
      [run.practice ? 'Normal mode' : 'Practice mode', () => { run.practice = !run.practice; run.checkpoints = []; run.startX = 0; restart(); }],
      ...(run.practice ? [['Place checkpoint', () => { checkpoint(); togglePause(); }]] : []),
      ['Exit', exit],
    ]);
  }

  function die() {
    const s = run.s;
    GD.audio.sfx('die'); if (!run.practice) GD.audio.stop();
    const pct = GD.progress(run.c, s);
    if (!run.editor && !run.startX) {
      if (run.practice) { const p = GD.store.data.progress[run.level.id]; if (p) p.practice = Math.max(p.practice, pct); GD.store.save(); }
      else GD.store.record(run.level, pct, [], 0);
    }
    const best = GD.store.data.progress[run.level.id]?.best;
    if (!run.practice && !run.editor && pct > (run.shownBest ?? best ?? 0)) run.flash = 1.2;
    run.shownBest = Math.max(pct, run.shownBest ?? 0, best ?? 0); run.lastPct = pct;
    run.deaths.push([s.x, s.y]); if (run.deaths.length > 200) run.deaths.shift();
    if (s.x > run.bestX && !run.practice) { run.bestX = s.x; run.ghost = run.trace; }
    for (let i = 0; i < 26; i++) run.particles.push({ x: s.x + 0.45, y: s.y + 0.45, vx: Math.cos(i) * (3 + (i % 5)), vy: Math.sin(i) * (3 + (i % 7)), life: 0.6 });
    run.rings.push({ x: s.x + 0.45, y: s.y + 0.45, life: 1, big: true });
    run.dead = 0.7;
  }

  function win() {
    const s = run.s, lv = run.level;
    run.over = true; GD.audio.stop(); GD.audio.sfx('win');
    const counted = !run.practice && !run.editor && !run.startX;
    const t0 = GD.store.totals();
    if (counted) GD.store.record(lv, 100, s.coins, s.time);
    const lines = [`Attempts: ${run.attempt} · Time: ${s.time.toFixed(2)}s · Coins: ${s.coins.length}`];
    if (run.practice) lines.push('Practice clear. Now beat it for real!');
    else if (counted) {
      const t1 = GD.store.totals(), daily = String(lv.id).startsWith('daily-');
      const stars = t1.stars - t0.stars, moons = t1.moons - t0.moons;
      if (stars > 0) lines.push(`+${stars} stars (total ${t1.stars})`);
      else if (moons > 0) lines.push(`+${moons} moons (total ${t1.moons})`);
      else if (!lv.official && !lv.stars && !daily) lines.push('N/A rating: 0 stars');
      else lines.push('Already rewarded');
    }
    const got = GD.store.newAchievements();
    if (got.length) lines.push('Achievement: ' + got.join(', '));
    GD.ui.overlay('LEVEL COMPLETE', [GD.ui.badge(lv.difficulty || 'N/A', 96), ...lines], [['Play again', () => { run.checkpoints = []; run.attempt = 0; restart(); }], ['Exit', exit]]);
    if (counted && GD.store.token && lv.onlineId) GD.store.api(`levels/${lv.onlineId}/score`, { time: s.time }).catch(() => {});
    if (run.editor && !run.practice && !run.startX) run.onVerified?.();
  }

  function frame(now) {
    if (!run) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!run.paused && !run.over) {
      acc += dt;
      while (acc >= GD.DT && !run.over) {
        acc -= GD.DT;
        if (run.dead > 0) { run.dead -= GD.DT; if (run.dead <= 0) restart(); continue; }
        const s = run.s, coins = s.coins.length, wasGround = s.ground, used = s.used.length, mode = s.mode;
        run.prev = { x: s.x, y: s.y };
        GD.step(run.c, s, input);
        if (wasGround && !s.ground && input.jump) GD.store.data.jumps++;
        if (!wasGround && s.ground) run.squash = 1;
        if (!wasGround && s.ground && s.mode === 'cube')
          for (let i = 0; i < 5; i++) run.particles.push({ x: s.x + 0.2 * i, y: s.y + (s.grav > 0 ? 0 : 0.9), vx: i - 3, vy: 2 * s.grav, life: 0.25 });
        if (s.used.length > used) {
          const t = run.level.objects[s.used[s.used.length - 1]]?.t || '';
          const o = run.level.objects[s.used[s.used.length - 1]];
          run.rings.push({ x: o.x + 0.5, y: o.y + (/^(mode|speed|grav|size)_/.test(t) ? 1.5 : 0.5), life: 1, big: !t.startsWith('orb_') && !t.startsWith('pad_') });
          if (t.startsWith('orb_')) GD.audio.sfx('orb'); else if (s.mode !== mode || t.startsWith('speed_') || t.startsWith('grav_')) GD.audio.sfx('portal');
        }
        if (s.coins.length > coins) GD.audio.sfx('coin');
        if (run.tick++ % 8 === 0) run.trace.push([s.x, s.y]);
        if (s.dead) die(); else if (s.won) win();
      }
      for (const p of run.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 14 * dt; p.life -= dt; }
      run.particles = run.particles.filter(p => p.life > 0);
      for (const r of run.rings) r.life -= dt * 2.6;
      run.rings = run.rings.filter(r => r.life > 0);
      run.squash = Math.max(0, run.squash - dt * 7);
    }
    draw(now / 1000);
  }

  function draw(time) {
    const real = run.s, d = GD.store.data, { level, c } = run;
    const k = Math.min(1, acc / GD.DT), p = run.prev;
    const s = p && !run.paused && !run.over && run.dead <= 0 && Math.abs(real.y - p.y) < 0.5 ? Object.assign({}, real, { x: p.x + (real.x - p.x) * k, y: p.y + (real.y - p.y) * k }) : real;
    const W = canvas.width, H = canvas.height, u = Math.min(H / 13, W / 18);
    const groundY = H - u * 2;
    run.camX = Math.max(-3, s.x - (W / u) * 0.3);
    const wantY = Math.max(0, s.y - (groundY / u) * 0.65);
    run.camY += (wantY - run.camY) * 0.09;
    g.save();
    if (run.dead > 0.45) g.translate((Math.random() - 0.5) * u * 0.25, (Math.random() - 0.5) * u * 0.25);
    const sx = x => (x - run.camX) * u, sy = y => groundY - (y - run.camY) * u;
    const hue = GD.hueAt(run.triggers, level.color, s.x), beat = GD.audio.beat();
    GD.background(g, W, H, hue, run.camX, beat);

    GD.ground(g, W, sy(0), u, hue, run.camX, beat);
    if (!['cube', 'robot'].includes(s.mode)) GD.ground(g, W, sy(GD.CEIL), u, hue, run.camX, beat, true);

    // Monsters go behind everything else.
    for (const o of level.objects) if (o.t.startsWith('monster') && sx(o.x) > -u * 4 && sx(o.x) < W + u * 4) GD.drawObject(g, o, sx(o.x), sy(o.y + 1), u, time, hue);
    for (let i = 0; i < level.objects.length; i++) {
      const o = level.objects[i], px = sx(o.x);
      if (px < -u * 3 || px > W + u * 2 || o.t.startsWith('monster') || o.t.startsWith('color_')) continue;
      if (o.t === 'coin' && s.coins.includes(i)) continue;
      GD.drawCached(g, o, px, sy(o.y + 1), u, time, hue, run.near(o));
    }
    if (d.settings.hitboxes || run.practice) {
      g.strokeStyle = '#ff0'; g.lineWidth = 1;
      for (const o of level.objects) { const b = GD.hitbox(o); if (b && d.settings.hitboxes) g.strokeRect(sx(b[0]), sy(b[3]), (b[2] - b[0]) * u, (b[3] - b[1]) * u); }
      for (const cp of run.checkpoints) GD.drawObject(g, { t: 'deco' }, sx(cp.x), sy(cp.y + 1), u, time, 120);
    }
    // Death markers show where you keep failing.
    g.fillStyle = 'rgba(255,60,60,.6)';
    if (run.practice) for (const [x, y] of run.deaths) g.fillRect(sx(x), sy(y + 0.5), u * 0.2, u * 0.2);

    const size = GD.size(s);
    const ghost = d.settings.ghost && run.ghost?.[Math.floor(run.tick / 8)];
    if (ghost && !level.platformer) { g.globalAlpha = 0.25; GD.drawPlayer(g, sx(ghost[0] + size / 2), sy(ghost[1] + size / 2), size * u, 'cube', 0, 1, d.icon); g.globalAlpha = 1; }

    g.strokeStyle = d.icon.secondary; g.lineWidth = u * (s.mode === 'wave' ? 0.2 : 0.1); g.globalAlpha = 0.6;
    g.beginPath(); run.trace.slice(-18).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](sx(x + size / 2), sy(y + size / 2)));
    g.stroke(); g.globalAlpha = 1;
    if (run.dead <= 0) { // a quick squash on landing
      const k = run.squash * 0.22, px = sx(s.x + size / 2), feet = sy(s.y + (s.grav > 0 ? 0 : size)), mid = sy(s.y + size / 2);
      g.save(); g.translate(px, feet); g.scale(1 + k, 1 - k); g.translate(-px, -feet);
      GD.drawPlayer(g, px, mid, size * u, s.mode, s.mode === 'wave' ? Math.atan2(-s.vy, s.vx || 1) * (level.platformer ? s.face : 1) : s.angle, s.grav, d.icon, s.face);
      g.restore();
    }
    for (const r of run.rings) {
      g.strokeStyle = `rgba(255,255,255,${r.life})`; g.lineWidth = u * 0.14 * r.life; g.beginPath();
      g.arc(sx(r.x), sy(r.y), u * (0.3 + (1 - r.life) * (r.big ? 2.4 : 1)), 0, 7); g.stroke();
    }
    g.fillStyle = d.icon.primary;
    for (const p of run.particles) g.fillRect(sx(p.x), sy(p.y), u * 0.16, u * 0.16);

    g.restore();
    const pct = GD.progress(c, s);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(W * 0.3, u * 0.3, W * 0.4, u * 0.25);
    g.fillStyle = d.icon.primary; g.fillRect(W * 0.3, u * 0.3, W * 0.4 * (pct / 100), u * 0.25);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `${u * 0.4}px Lilita, sans-serif`;
    g.fillText(pct + '%', W * 0.71, u * 0.55);
    if (run.flash > 0) {
      run.flash -= 1 / 60;
      g.textAlign = 'center'; g.lineWidth = u * 0.18; g.strokeStyle = '#000'; g.font = `${u * 1.1}px Lilita, sans-serif`;
      g.strokeText(`NEW BEST ${run.lastPct}%`, W / 2, H * 0.35); g.fillText(`NEW BEST ${run.lastPct}%`, W / 2, H * 0.35); g.textAlign = 'left';
      g.font = `${u * 0.4}px Lilita, sans-serif`;
    }
    g.fillText(`${run.practice ? 'PRACTICE · ' : ''}Attempt ${run.attempt}`, u * 0.4, u * 0.6);
  }

  function stop() {
    cancelAnimationFrame(raf); run = null; GD.audio.stop();
    input.jump = input.left = input.right = false;
    document.body.classList.remove('playing', 'platformer');
  }
  function exit() {
    const back = run.onExit;
    GD.store.newAchievements(); GD.store.save();
    stop(); GD.ui.hideOverlay(); back?.();
  }

  GD.game = { start, stop, pause: () => run && togglePause(), checkpoint: () => run?.practice && checkpoint(),
    onVerified(fn) { if (run) run.onVerified = fn; } };
})();
