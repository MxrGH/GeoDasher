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

  // px,py = top-left of the object's grid cell on screen, u = pixels per block
  function drawObject(g, o, px, py, u, time, hue) {
    const t = o.t, cx = px + u / 2, cy = py + u / 2;
    g.lineWidth = Math.max(1, u * 0.06);
    if (t === 'block' || t === 'slab') {
      const h = t === 'slab' ? u / 2 : u;
      g.fillStyle = `hsl(${hue},60%,12%)`; g.fillRect(px, py, u, h);
      g.strokeStyle = `hsl(${hue},100%,75%)`; g.strokeRect(px + 1, py + 1, u - 2, h - 2);
      g.strokeStyle = `hsla(${hue},100%,70%,.25)`; g.strokeRect(px + u * 0.22, py + h * 0.22, u * 0.56, h * 0.56);
    } else if (t === 'spike') poly(g, [[px, py + u], [cx, py], [px + u, py + u]], '#0b0b16', '#fff');
    else if (t === 'spikeD') poly(g, [[px, py], [cx, py + u], [px + u, py]], '#0b0b16', '#fff');
    else if (t === 'saw') {
      const pts = [];
      for (let i = 0; i < 20; i++) { const a = time * 5 + (i * Math.PI) / 10, r = u * (i % 2 ? 0.36 : 0.52); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      poly(g, pts, '#0b0b16', '#fff'); circle(g, cx, cy, u * 0.14, '#fff');
    } else if (t.startsWith('orb_')) {
      const c = PAD[t.slice(4)];
      circle(g, cx, cy, u * 0.28, c); circle(g, cx, cy, u * (0.42 + 0.04 * Math.sin(time * 8)), null, c);
      if (t === 'orb_dash') poly(g, [[cx - u * 0.1, cy - u * 0.14], [cx + u * 0.16, cy], [cx - u * 0.1, cy + u * 0.14]], '#123');
    } else if (t.startsWith('pad_')) {
      g.fillStyle = PAD[t.slice(4)]; g.beginPath(); g.ellipse(cx, py + u, u * 0.45, u * 0.22, 0, Math.PI, 0); g.fill();
    } else if (t === 'coin') {
      const w = Math.abs(Math.cos(time * 3)) * 0.32 + 0.08;
      g.beginPath(); g.ellipse(cx, cy, u * w, u * 0.4, 0, 0, Math.PI * 2);
      g.fillStyle = '#ffd93b'; g.fill(); g.strokeStyle = '#fff'; g.stroke();
    } else if (t === 'end') { for (let i = -12; i < 8; i++) { g.fillStyle = i & 1 ? '#fff' : '#4dff88'; g.fillRect(px, py + i * u, u * 0.3, u); } }
    else if (t === 'deco') poly(g, [[cx, py], [px + u, cy], [cx, py + u], [px, cy]], null, `hsla(${hue},100%,80%,.6)`);
    else {
      let c, label;
      if (t.startsWith('mode_')) { c = MODE[t.slice(5)]; label = t.slice(5).toUpperCase(); }
      else if (t.startsWith('speed_')) { c = SPEED[+t.slice(6)]; label = '»'.repeat(+t.slice(6) + 1); }
      else if (t.startsWith('grav_')) { c = t === 'grav_up' ? '#ffd93b' : '#3bc8ff'; label = t === 'grav_up' ? '▲' : '▼'; }
      else { c = '#ff6bd6'; label = t === 'size_mini' ? 'MINI' : 'BIG'; }
      g.beginPath(); g.ellipse(cx, cy - u, u * 0.4, u * 1.5, 0, 0, Math.PI * 2);
      g.strokeStyle = c; g.lineWidth = u * 0.16; g.stroke(); g.fillStyle = c + '33'; g.fill();
      g.fillStyle = '#fff'; g.font = `bold ${u * 0.26}px sans-serif`; g.textAlign = 'center'; g.fillText(label, cx, py - u * 2.65);
    }
  }

  function drawPlayer(g, x, y, s, mode, angle, grav, icon, face) {
    g.save(); g.translate(x, y); g.scale(face || 1, grav);
    const h = s / 2, a = icon.primary, b = icon.secondary;
    g.lineWidth = Math.max(1.5, s * 0.08);
    const face_ = () => {
      g.fillStyle = b;
      if (icon.face === 1) { g.fillRect(-h * 0.5, -h * 0.35, h, h * 0.3); }
      else if (icon.face === 2) { circle(g, 0, -h * 0.1, h * 0.38, b); circle(g, h * 0.1, -h * 0.1, h * 0.14, '#111'); }
      else { g.fillRect(-h * 0.45, -h * 0.35, h * 0.28, h * 0.28); g.fillRect(h * 0.17, -h * 0.35, h * 0.28, h * 0.28); g.fillRect(-h * 0.45, h * 0.2, h * 0.9, h * 0.18); }
    };
    const box = () => { g.fillStyle = a; g.fillRect(-h, -h, s, s); g.strokeStyle = '#000'; g.strokeRect(-h, -h, s, s); face_(); };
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

  function background(g, W, H, hue, camX, beat) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `hsl(${hue},70%,${14 + beat * 7}%)`); grad.addColorStop(1, `hsl(${(hue + 50) % 360},70%,${24 + beat * 8}%)`);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (let layer = 1; layer <= 3; layer++) {
      g.fillStyle = `hsla(${hue},80%,${60 + layer * 5}%,${0.04 + layer * 0.015})`;
      const size = 60 + layer * 45, gap = size * 2.4, off = (camX * layer * 9) % gap;
      for (let i = -1; i < W / gap + 2; i++) {
        const x = i * gap - off + layer * 70, y = H * 0.75 - size - ((i * 37 + layer * 53) % 7) * 18;
        g.fillRect(x, y - (beat * layer * 5), size, H);
      }
    }
  }

  Object.assign(GD, { drawObject, drawPlayer, background });
})();
