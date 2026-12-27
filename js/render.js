(function () {
  const GD = window.GD;
  const PAD = { yellow: '#ffd93b', pink: '#ff6bd6', red: '#ff4d4d', blue: '#3bc8ff', green: '#4dff88', dash: '#b7ff3b' };
  const MODE = { cube: '#4dff88', ship: '#ff6bd6', ball: '#ff7a3b', ufo: '#ffb23b', wave: '#3be8ff', robot: '#e8e8e8', spider: '#b06bff', swing: '#ffe23b' };
  // Speed portals are chevrons: one pointing back for slow, then 1 to 4 pointing forward.
  const SPEED = [['#ffd34a', '#ff8a1e'], ['#6fe6ff', '#2b9be8'], ['#8dff5a', '#35b52a'], ['#ff9cf5', '#e04ad6'], ['#ff6a4a', '#c81f22']];
  const HUES = [210, 320, 130, 30, 265, 0]; // background colour triggers
  function speedPortal(g, n, cx, cy, u, time) {
    const count = Math.max(1, n), dir = n === 0 ? -1 : 1, step = u * 0.52, h = u * 1.15, w = u * 0.62, t = u * 0.36;
    g.translate(cx + Math.sin(time * 5) * u * 0.05 * dir, cy); g.scale(dir, 1);
    g.lineJoin = 'miter';
    const tag = count * step * 0.5 + u * 0.3;
    g.beginPath(); g.roundRect(tag - u * 0.35, -u * 0.34, u * 0.95, u * 0.68, u * 0.34); g.fillStyle = '#fff'; g.strokeStyle = '#0b0620'; g.lineWidth = u * 0.09; g.fill(); g.stroke();
    for (let i = 0; i < count; i++) {
      const x = tag + u * 0.3 + (i - (count - 1) / 2) * u * 0.11 - u * 0.09;
      poly(g, [[x, -u * 0.2], [x + u * 0.07, -u * 0.2], [x + u * 0.2, 0], [x + u * 0.07, u * 0.2], [x, u * 0.2], [x + u * 0.13, 0]], '#0b0620');
    }
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * step - w / 2;
      const pts = [[x, -h], [x + t, -h], [x + w + t * 0.5, 0], [x + t, h], [x, h], [x + w - t * 0.5, 0]];
      g.lineWidth = u * 0.22; poly(g, pts, null, '#0b0620');
      g.lineWidth = u * 0.11; poly(g, pts, null, '#fff');
      poly(g, pts, SPEED[n][0]);
      poly(g, [[x + w - t * 0.5, 0], [x + w + t * 0.5, 0], [x + t, h], [x, h]], SPEED[n][1]);
    }
  }
  // Big chomping jaws that loom behind the level. Decoration only.
  function monster(g, cx, base, u, time, hang) {
    g.translate(cx, base); if (hang) g.scale(1, -1);
    const bite = (0.5 + 0.5 * Math.sin(time * 6)) * u * 0.55;
    g.lineWidth = u * 0.1; g.lineJoin = 'miter';
    const teeth = (y, d) => { for (let i = -3; i < 3; i++) poly(g, [[i * u * 0.55, y], [i * u * 0.55 + u * 0.27, y + d], [i * u * 0.55 + u * 0.55, y]], '#fff', '#0b0620'); };
    poly(g, [[-u * 1.9, 0], [-u * 1.7, -u * 0.9], [u * 1.7, -u * 0.9], [u * 1.9, 0]], '#140a1e', '#ff3355');
    teeth(-u * 0.9, -u * 0.55);
    const top = -u * 2 - bite;
    poly(g, [[-u * 1.8, top], [-u * 2.1, top - u * 1.5], [-u * 1.1, top - u], [0, top - u * 1.7], [u * 1.1, top - u], [u * 2.1, top - u * 1.5], [u * 1.8, top]], '#140a1e', '#ff3355');
    teeth(top, u * 0.55);
    for (const x of [-0.75, 0.75]) {
      poly(g, [[x * u - u * 0.42, top - u * 0.75], [x * u + u * 0.42, top - u * (x < 0 ? 0.5 : 1)], [x * u + u * 0.42 * (x < 0 ? 1 : -1), top - u * 0.3], [x * u - u * 0.42 * (x < 0 ? 1 : -1), top - u * 0.3]], '#ffe23b');
      circle(g, x * u, top - u * 0.45, u * 0.09, '#0b0620');
    }
  }

  function poly(g, pts, fill, stroke) {
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }
  function circle(g, x, y, r, fill, stroke) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }

  function glow(g, color, r) { g.shadowColor = color; g.shadowBlur = r; }

  // px,py = top-left of the object's grid cell on screen, u = pixels per block.
  // n says which neighbouring cells are also solid, so touching blocks merge into one structure.
  function drawObject(g, o, px, py, u, time, hue, n = {}) {
    const t = o.t, cx = px + u / 2, cy = py + u / 2;
    g.save(); g.lineJoin = 'round'; g.lineWidth = Math.max(1, u * 0.07);
    if (t === 'block' || t === 'slab') {
      const h = t === 'slab' ? u / 2 : u;
      const fill = g.createLinearGradient(0, py, 0, py + h);
      fill.addColorStop(0, `hsl(${hue},65%,${n.u ? 9 : 26}%)`); fill.addColorStop(1, `hsl(${hue},70%,8%)`);
      g.fillStyle = fill; g.fillRect(px, py, u + 0.6, h + 0.6);
      g.strokeStyle = `hsla(${hue},90%,60%,.18)`; g.beginPath(); g.moveTo(px, py + h); g.lineTo(px + h, py); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = u * 0.09; glow(g, `hsl(${hue},100%,65%)`, u * 0.35); g.beginPath();
      const edge = (x1, y1, x2, y2) => { g.moveTo(x1, y1); g.lineTo(x2, y2); };
      if (!n.u) edge(px, py, px + u, py);
      if (!n.d) edge(px, py + h, px + u, py + h);
      if (!n.l) edge(px, py, px, py + h);
      if (!n.r) edge(px + u, py, px + u, py + h);
      g.stroke();
    } else if (t === 'spike' || t === 'spikeD') {
      const base = t === 'spike' ? py + u : py, tip = t === 'spike' ? py + u * 0.04 : py + u * 0.96;
      const fill = g.createLinearGradient(0, base, 0, tip);
      fill.addColorStop(0, `hsl(${hue},80%,35%)`); fill.addColorStop(0.55, '#08080f');
      glow(g, `hsl(${hue},100%,60%)`, u * 0.3);
      poly(g, [[px + u * 0.04, base], [cx, tip], [px + u * 0.96, base]], fill, '#fff');
    } else if (t === 'saw') {
      const pts = [];
      for (let i = 0; i < 24; i++) { const a = time * 5 + (i * Math.PI) / 12, r = u * (i % 2 ? 0.38 : 0.56) * (i % 2 ? 1 : 1); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      glow(g, `hsl(${hue},100%,60%)`, u * 0.4); poly(g, pts, '#0b0b16', '#fff');
      circle(g, cx, cy, u * 0.22, `hsl(${hue},80%,35%)`, '#fff'); circle(g, cx, cy, u * 0.07, '#fff');
    } else if (t.startsWith('orb_')) {
      const c = PAD[t.slice(4)];
      glow(g, c, u * 0.6); circle(g, cx, cy, u * 0.3, c); circle(g, cx, cy, u * 0.15, '#fff');
      g.strokeStyle = '#fff'; g.setLineDash([u * 0.35, u * 0.2]); g.lineDashOffset = -time * u * 1.5; circle(g, cx, cy, u * 0.47, null, '#fff');
    } else if (t.startsWith('pad_')) {
      const c = PAD[t.slice(4)];
      glow(g, c, u * 0.6); g.fillStyle = c; g.beginPath(); g.ellipse(cx, py + u, u * 0.46, u * 0.24, 0, Math.PI, 0); g.fill();
      for (let i = 0; i < 3; i++) { const k = (time * 1.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.fillRect(cx + (i - 1) * u * 0.25 - u * 0.04, py + u * (0.75 - k * 0.8), u * 0.08, u * 0.08); }
    } else if (t === 'coin') {
      const w = Math.abs(Math.cos(time * 3)) * 0.34 + 0.08;
      glow(g, '#ffd93b', u * 0.5);
      for (const [k, c] of [[1, '#b8860b'], [0.78, '#ffd93b'], [0.4, '#fff3b0']]) { g.beginPath(); g.ellipse(cx, cy, u * w * k, u * 0.42 * k, 0, 0, 7); g.fillStyle = c; g.fill(); }
    } else if (t === 'end') { for (let i = -12; i < 8; i++) { g.fillStyle = i & 1 ? '#fff' : '#111'; g.fillRect(px, py + i * u, u * 0.3, u); g.fillStyle = i & 1 ? '#111' : '#fff'; g.fillRect(px + u * 0.3, py + i * u, u * 0.3, u); } }
    else if (t === 'monster' || t === 'monsterD') monster(g, cx, t === 'monster' ? py + u : py, u, time + o.x, t === 'monsterD');
    else if (t.startsWith('color_')) { // only the editor draws triggers
      g.strokeStyle = '#fff'; poly(g, [[cx, py + u * 0.1], [px + u * 0.9, cy], [cx, py + u * 0.9], [px + u * 0.1, cy]], `hsl(${HUES[+t.slice(6)]},90%,55%)`, '#fff');
    }
    else if (t.startsWith('speed_')) speedPortal(g, +t.slice(6), cx, cy - u, u, time);
    else if (t === 'deco') { g.translate(cx, cy); g.rotate(time); glow(g, `hsl(${hue},100%,70%)`, u * 0.4); g.strokeStyle = '#fff'; g.strokeRect(-u * 0.25, -u * 0.25, u * 0.5, u * 0.5); }
    else {
      let c;
      if (t.startsWith('mode_')) c = MODE[t.slice(5)];
      else if (t.startsWith('grav_')) c = t === 'grav_up' ? '#ffd93b' : '#3bc8ff';
      else c = t === 'size_mini' ? '#ff6bd6' : '#4dff88';
      const py2 = cy - u;
      const core = g.createRadialGradient(cx, py2, 0, cx, py2, u * 1.4);
      core.addColorStop(0, '#fff'); core.addColorStop(0.3, c + 'aa'); core.addColorStop(1, c + '00');
      g.fillStyle = core; g.beginPath(); g.ellipse(cx, py2, u * 0.45, u * 1.55, 0, 0, 7); g.fill();
      glow(g, c, u * 0.7);
      for (let i = 0; i < 2; i++) { g.strokeStyle = i ? '#fff' : c; g.lineWidth = u * (i ? 0.06 : 0.2); g.beginPath(); g.ellipse(cx, py2, u * (0.55 - i * 0.12), u * (1.65 - i * 0.2), 0, time * (i ? -3 : 2), time * (i ? -3 : 2) + 5); g.stroke(); }
    }
    g.restore();
  }

  // Original icon designs. Coordinates are in units of half the icon size.
  const R = (x, y, w, h) => ['r', x, y, w, h], P = (...p) => ['p', p], C = (x, y, r, dark) => ['c', x, y, r, dark];
  const eyes = y => [R(-.45, y, .28, .28), R(.17, y, .28, .28)];
  const FACES = [
    [...eyes(-.35), R(-.45, .2, .9, .18)], [R(-.55, -.35, 1.1, .3)], [C(0, -.05, .4), C(.1, -.05, .15, 1)],
    [...eyes(-.3), P(-.45, .15, .45, .15, 0, .55)], [P(-.55, -.45, -.1, -.2, -.45, -.05), P(.55, -.45, .1, -.2, .45, -.05), R(-.3, .25, .6, .15)],
    [P(0, -.55, .55, 0, 0, .55, -.55, 0)], [R(-.15, -.6, .3, 1.2), R(-.6, -.15, 1.2, .3)], [C(-.28, -.15, .2), C(.28, -.15, .2), R(-.35, .25, .7, .12)],
    [P(-.5, .5, 0, -.55, .5, .5)], [R(-.55, -.55, .45, .45), R(.1, .1, .45, .45), R(.1, -.55, .45, .45), R(-.55, .1, .45, .45)],
    [P(.1, -.6, -.4, .1, 0, .1, -.1, .6, .4, -.1, 0, -.1)], [C(0, 0, .55), C(0, 0, .33, 1), C(0, 0, .13)],
    [P(-.6, -.1, -.3, -.4, 0, -.1, -.3, .2), P(.6, -.1, .3, -.4, 0, -.1, .3, .2), R(-.4, .3, .8, .18)],
    [P(-.55, .35, -.55, -.45, -.25, -.1, 0, -.5, .25, -.1, .55, -.45, .55, .35)], [...eyes(-.4), R(-.5, .15, 1, .4), C(-.2, .35, .08, 1), C(.2, .35, .08, 1)],
    [P(-.55, -.55, .55, -.55, -.55, .55)], [R(-.55, -.45, 1.1, .2), R(-.55, -.1, 1.1, .2), R(-.55, .25, 1.1, .2)],
    [P(0, -.6, .17, -.17, .6, 0, .17, .17, 0, .6, -.17, .17, -.6, 0, -.17, -.17)], [C(-.25, -.15, .26), C(.3, -.2, .14), P(-.4, .3, .45, .2, .2, .55)],
    [P(-.55, -.3, -.1, -.3, -.3, .05), P(.55, -.3, .1, -.3, .3, .05), P(-.45, .25, -.2, .45, 0, .25, .2, .45, .45, .25, 0, .6)],
  ];
  function drawFace(g, n, h, color) {
    for (const [kind, ...d] of FACES[n] || FACES[0]) {
      g.fillStyle = color;
      if (kind === 'r') g.fillRect(d[0] * h, d[1] * h, d[2] * h, d[3] * h);
      else if (kind === 'c') circle(g, d[0] * h, d[1] * h, d[2] * h, d[3] ? '#0b0620' : color);
      else { const pts = []; for (let i = 0; i < d[0].length; i += 2) pts.push([d[0][i] * h, d[0][i + 1] * h]); poly(g, pts, color); }
    }
  }
  Object.assign(GD, { drawFace, FACE_COUNT: FACES.length });

  // A sky with a slow sun, two mountain ridges and drifting diamonds, all pulsing with the music.
  function background(g, W, H, hue, camX, beat) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `hsl(${(hue + 30) % 360},75%,8%)`); grad.addColorStop(1, `hsl(${hue},85%,${34 + beat * 8}%)`);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    const rnd = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
    g.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) { g.globalAlpha = 0.25 + rnd(i) * 0.5; const s = H * 0.002 * (1 + rnd(i + 9) * 2); g.fillRect((((rnd(i + 1) * W - camX * 2) % W) + W) % W, rnd(i + 2) * H * 0.6, s, s); }
    g.globalAlpha = 1;
    const sunY = H * 0.5, r = H * (0.2 + beat * 0.008);
    const sun = g.createLinearGradient(0, sunY - r, 0, sunY + r);
    sun.addColorStop(0, '#fff2a8'); sun.addColorStop(1, `hsl(${(hue + 100) % 360},100%,62%)`);
    g.save(); g.beginPath(); g.rect(0, 0, W, H); 
    for (let i = 0; i < 6; i++) g.rect(0, sunY + r * (i * 0.16 + 0.1), W, r * (0.02 + i * 0.012));
    g.clip('evenodd'); circle(g, W * 0.68, sunY, r, sun); g.restore();
    for (let layer = 0; layer < 2; layer++) {
      const step = H * (0.19 + layer * 0.05), off = camX * (4 + layer * 9), first = Math.floor(off / step);
      const pts = [[-step, H]];
      for (let i = first - 1; i < first + W / step + 3; i++) pts.push([i * step - off, H * (0.55 + layer * 0.14) - rnd(i * 3 + layer * 71) * H * 0.2 * (i & 1 ? 1 : 0.35)]);
      pts.push([W + step * 2, H]);
      g.lineWidth = H * 0.004;
      poly(g, pts, `hsl(${(hue + 15) % 360},60%,${17 - layer * 7}%)`, `hsla(${hue},100%,70%,${0.5 + beat * 0.4})`);
    }
    g.strokeStyle = `hsla(${hue},100%,80%,.3)`; g.lineWidth = H * 0.003;
    for (let i = 0; i < 9; i++) {
      const span = W * 1.3, x = (((rnd(i + 40) * span - camX * (12 + i)) % span) + span) % span - W * 0.1, s = H * (0.012 + rnd(i + 50) * 0.025) * (1 + beat * 0.3);
      g.save(); g.translate(x, H * (0.1 + rnd(i + 60) * 0.45)); g.rotate(camX * 0.05 + i); g.strokeRect(-s, -s, s * 2, s * 2); g.restore();
    }
  }

  function ground(g, W, top, u, hue, camX, beat, flip) {
    const h = u * 6, y = flip ? top - h : top;
    g.fillStyle = `hsl(${hue},75%,11%)`; g.fillRect(0, y, W, h);
    const size = u * 2, off = ((camX * u) % size + size) % size;
    g.strokeStyle = `hsla(${hue},90%,60%,.35)`; g.lineWidth = u * 0.05;
    for (let x = -off; x < W; x += size) {
      const ty = flip ? top - size : top;
      g.strokeRect(x + u * 0.12, ty + u * 0.2, size - u * 0.24, size - u * 0.32);
      g.strokeRect(x + u * 0.55, ty + u * 0.62, size - u * 1.1, size - u * 1.16);
    }
    g.save(); g.shadowColor = `hsl(${hue},100%,70%)`; g.shadowBlur = u * (0.4 + beat * 0.6);
    g.fillStyle = '#fff'; g.fillRect(0, top - u * 0.05, W, u * 0.1); g.restore();
  }

    const cache = new Map();
  const STATIC = /^(block|slab|spike|spikeD|pad_)/;
  function drawCached(g, o, px, py, u, time, hue, n = {}) {
    if (!STATIC.test(o.t) || o.t.startsWith('pad_')) return drawObject(g, o, px, py, u, time, hue, n);
    const key = [o.t, Math.round(u), Math.round(hue), +!!n.u, +!!n.d, +!!n.l, +!!n.r].join();
    let c = cache.get(key);
    if (!c) {
      if (cache.size > 400) cache.clear();
      c = document.createElement('canvas'); c.width = c.height = Math.ceil(u * 2);
      drawObject(c.getContext('2d'), o, u / 2, u / 2, u, 0, hue, n); cache.set(key, c);
    }
    g.drawImage(c, px - u / 2, py - u / 2);
  }
    // Hue at position x: the level colour until a trigger, then blended over a few blocks.
  function hueAt(triggers, base, x) {
    let from = base, to = base, at = -99;
    for (const o of triggers) { if (o.x > x) break; from = to; to = HUES[+o.t.slice(6)]; at = o.x; }
    const k = Math.min(1, (x - at) / 5), d = ((to - from + 540) % 360) - 180;
    return Math.round((from + d * k + 360) % 360);
  }
  Object.assign(GD, { drawObject, drawCached, background, ground, hueAt });
})();
