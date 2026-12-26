(function () {
  const GD = window.GD;
  const PAD = { yellow: '#ffd93b', pink: '#ff6bd6', red: '#ff4d4d', blue: '#3bc8ff', green: '#4dff88', dash: '#b7ff3b' };
  const MODE = { cube: '#4dff88', ship: '#ff6bd6', ball: '#ff7a3b', ufo: '#ffb23b', wave: '#3be8ff', robot: '#e8e8e8', spider: '#b06bff', swing: '#ffe23b' };
  const SPEED = ['#ffb23b', '#3bc8ff', '#4dff88', '#ff6bd6'];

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
    else if (t === 'deco') { g.translate(cx, cy); g.rotate(time); glow(g, `hsl(${hue},100%,70%)`, u * 0.4); g.strokeStyle = '#fff'; g.strokeRect(-u * 0.25, -u * 0.25, u * 0.5, u * 0.5); }
    else {
      let c, label;
      if (t.startsWith('mode_')) { c = MODE[t.slice(5)]; label = t.slice(5).toUpperCase(); }
      else if (t.startsWith('speed_')) { c = SPEED[+t.slice(6)]; label = '»'.repeat(+t.slice(6) + 1); }
      else if (t.startsWith('grav_')) { c = t === 'grav_up' ? '#ffd93b' : '#3bc8ff'; label = t === 'grav_up' ? '▲' : '▼'; }
      else { c = '#ff6bd6'; label = t === 'size_mini' ? 'MINI' : 'BIG'; }
      const py2 = cy - u;
      const core = g.createRadialGradient(cx, py2, 0, cx, py2, u * 1.4);
      core.addColorStop(0, '#fff'); core.addColorStop(0.3, c + 'aa'); core.addColorStop(1, c + '00');
      g.fillStyle = core; g.beginPath(); g.ellipse(cx, py2, u * 0.45, u * 1.55, 0, 0, 7); g.fill();
      glow(g, c, u * 0.7);
      for (let i = 0; i < 2; i++) { g.strokeStyle = i ? '#fff' : c; g.lineWidth = u * (i ? 0.06 : 0.2); g.beginPath(); g.ellipse(cx, py2, u * (0.55 - i * 0.12), u * (1.65 - i * 0.2), 0, time * (i ? -3 : 2), time * (i ? -3 : 2) + 5); g.stroke(); }
      g.shadowBlur = 0; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = u * 0.1; g.font = `${u * 0.34}px Russo, sans-serif`; g.textAlign = 'center';
      g.strokeText(label, cx, py - u * 2.75); g.fillText(label, cx, py - u * 2.75);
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

  function drawPlayer(g, x, y, s, mode, angle, grav, icon, face) {
    g.save(); g.translate(x, y); g.scale(face || 1, grav);
    const h = s / 2, a = icon.primary, b = icon.secondary;
    g.lineWidth = Math.max(1.5, s * 0.08);
    const face_ = () => GD.drawFace(g, icon.face, h, b);
    const box = () => { g.fillStyle = '#000'; g.fillRect(-h, -h, s, s); g.fillStyle = a; g.fillRect(-h * 0.86, -h * 0.86, s * 0.86, s * 0.86); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-h * 0.86, -h * 0.86, s * 0.86, s * 0.14); g.strokeStyle = b; g.strokeRect(-h * 0.66, -h * 0.66, s * 0.66, s * 0.66); face_(); };
    if (mode === 'cube') { g.rotate((angle * Math.PI) / 180); box(); }
    else if (mode === 'ball') { g.rotate(x / h); circle(g, 0, 0, h, a, '#000'); face_(); }
    else if (mode === 'ship') { g.save(); g.scale(0.55, 0.55); g.translate(0, -h * 0.6); box(); g.restore(); poly(g, [[-h * 1.2, 0], [h * 1.3, h * 0.2], [h * 0.5, h * 0.8], [-h, h * 0.8]], b, '#000'); }
    else if (mode === 'ufo') { circle(g, 0, -h * 0.2, h * 0.65, b, '#000'); g.beginPath(); g.ellipse(0, h * 0.35, h * 1.2, h * 0.5, 0, 0, 7); g.fillStyle = a; g.fill(); g.stroke(); }
    else if (mode === 'wave') { g.rotate(angle); poly(g, [[-h, -h * 0.8], [h, 0], [-h, h * 0.8], [-h * 0.4, 0]], a, '#fff'); }
    else if (mode === 'robot') { g.scale(1, 0.75); g.translate(0, -h * 0.3); box(); g.fillStyle = b; g.fillRect(-h * 0.8, h, h * 0.45, h * 0.7); g.fillRect(h * 0.35, h, h * 0.45, h * 0.7); }
    else if (mode === 'spider') { g.strokeStyle = b; for (const d of [-1, -0.4, 0.4, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(d * h, h * 0.2); g.lineTo(d * h * 1.3, h); g.stroke(); } circle(g, 0, -h * 0.1, h * 0.7, a, '#000'); face_(); }
    else { circle(g, 0, 0, h * 0.7, a, '#000'); poly(g, [[-h * 1.4, -h * 0.5], [-h * 0.6, 0], [-h * 1.4, h * 0.5]], b); }
    g.restore();
  }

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

  Object.assign(GD, { drawObject, drawPlayer, background, ground });
})();
