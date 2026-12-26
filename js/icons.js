// Player skins for all 8 game modes (5 shells x 8 emblems each = 320) and the difficulty faces.
(function () {
  const GD = window.GD, INK = '#0b0620', PER_MODE = 40;
  const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  const paint = (g, fill) => { g.fillStyle = fill; g.fill(); g.stroke(); };
  const dot = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 7); paint(g, fill); };
  const poly = (g, pts, fill) => { path(g, pts); paint(g, fill); };

  // Five shell shapes for square bodies: plain, clipped, rounded, notched, shield.
  function shell(g, v, h, fill) {
    if (v === 0) poly(g, [[-h, -h], [h, -h], [h, h], [-h, h]], fill);
    else if (v === 1) { const c = h * 0.45; poly(g, [[-h + c, -h], [h, -h], [h, h - c], [h - c, h], [-h, h], [-h, -h + c]], fill); }
    else if (v === 2) { g.beginPath(); g.roundRect(-h, -h, h * 2, h * 2, h * 0.55); paint(g, fill); }
    else if (v === 3) poly(g, [[-h, -h], [-h * 0.3, -h], [0, -h * 0.7], [h * 0.3, -h], [h, -h], [h, h], [-h, h]], fill);
    else poly(g, [[-h, -h], [h, -h], [h, h * 0.3], [0, h], [-h, h * 0.3]], fill);
  }
  function emblem(g, n, h, a, b, v) {
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-h * 0.68, -h * 0.82, h * 1.36, h * 0.2);
    g.save(); g.lineWidth *= 0.7; g.strokeStyle = INK;
    g.fillStyle = b; g.fillRect(-h * 0.66, -h * 0.66, h * 1.32, h * 1.32); g.strokeRect(-h * 0.66, -h * 0.66, h * 1.32, h * 1.32);
    GD.drawFace(g, n, h * (v === 4 ? 0.85 : 0.95), '#fff');
    g.restore();
  }

  function drawSkin(g, mode, n, h, c) {
    const v = n % 5, face = (Math.floor(n / 5) + GD.MODES.indexOf(mode) * 3) % GD.FACE_COUNT;
    const g5 = Math.floor(n / 5), swap = g5 % 2 === 1;
    const a = swap ? c.secondary : c.primary, b = swap ? c.primary : c.secondary;
    const mini = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth /= s; shell(g, v, h, a); emblem(g, face, h, a, b, v); g.restore(); };
    if (mode === 'cube') { shell(g, v, h, a); emblem(g, face, h, a, b, v); }
    else if (mode === 'ship') {
      mini(-h * 0.1, -h * 0.35, 0.55);
      const hull = [
        [[-1.25, .05], [.5, .05], [1.4, .35], [.7, .85], [-.95, .85]], [[-1.3, -.3], [-.7, .15], [1.45, .3], [.4, .9], [-1.05, .8]],
        [[-1.15, .1], [1.0, .0], [1.45, .5], [1.0, .9], [-1.15, .7]], [[-1.4, -.1], [-.5, .2], [.6, -.05], [1.35, .55], [-.9, .95]],
        [[-1.2, .15], [1.5, .4], [-.2, .55], [.3, .95], [-1.2, .8]]][v];
      poly(g, hull.map(([x, y]) => [x * h, y * h]), b); dot(g, -h * 0.55, h * 0.48, h * 0.17, '#fff');
    } else if (mode === 'ball') {
      dot(g, 0, 0, h, a);
      const k = [0, 6, 4, 8, 5][v];
      for (let i = 0; i < k; i++) { g.save(); g.rotate((i * 6.283) / k); poly(g, [[-h * 0.2, -h * 0.98], [h * 0.2, -h * 0.98], [0, -h * 0.62]], b); g.restore(); }
      dot(g, 0, 0, h * 0.6, b); GD.drawFace(g, face, h * 0.62, '#fff');
    } else if (mode === 'ufo') {
      g.beginPath(); g.arc(0, -h * 0.1, h * 0.72, Math.PI, 0); paint(g, 'rgba(190,240,255,.75)');
      mini(0, -h * 0.3, 0.34);
      g.beginPath(); g.ellipse(0, h * 0.3, h * 1.3, h * (0.42 + v * 0.03), 0, 0, 7); paint(g, a);
      for (let i = -v - 1; i <= v + 1; i++) dot(g, (i * h) / (v + 2), h * 0.34, h * 0.09, i % 2 ? b : '#fff');
    } else if (mode === 'wave') {
      const shape = [[[-1, -.85], [1.15, 0], [-1, .85], [-.45, 0]], [[-1.1, -.9], [.2, -.35], [1.2, 0], [.2, .35], [-1.1, .9], [-.6, 0]],
        [[-.9, -.9], [1.2, 0], [-.9, .9]], [[-1.1, -.55], [-.3, -.4], [0, -.9], [1.2, 0], [0, .9], [-.3, .4], [-1.1, .55]],
        [[-1, -1], [0, -.3], [1.2, 0], [0, .3], [-1, 1], [-.7, .25], [-1.2, 0], [-.7, -.25]]][v];
      poly(g, shape.map(([x, y]) => [x * h, y * h]), a); dot(g, -h * 0.05, 0, h * 0.34, b);
      if (g5 > 3) for (const s of [-1, 1]) dot(g, -h * 0.75, s * h * (0.3 + (g5 - 4) * 0.08), h * 0.13, '#fff'); GD.drawFace(g, face, h * 0.34, '#fff');
    } else if (mode === 'robot') {
      for (const s of [-1, 1]) poly(g, [[s * h * .25, h * .35], [s * h * .75, h * .35], [s * h * (.95 + v * .04), h], [s * h * .3, h]], b);
      mini(0, -h * 0.25, 0.72);
      if (v > 1) { poly(g, [[-h * .08, -h * .97], [h * .08, -h * .97], [h * .08, -h * 1.3], [-h * .08, -h * 1.3]], b); dot(g, 0, -h * 1.35, h * .13, '#fff'); }
    } else if (mode === 'spider') {
      g.save(); g.lineWidth = h * 0.3; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [col, w] of [[INK, 0.34], [b, 0.18]]) { g.strokeStyle = col; g.lineWidth = h * w;
        for (const d of [-1, -.45, .45, 1]) { g.beginPath(); g.moveTo(d * h * .3, h * .1); g.lineTo(d * h * 1.1, -h * (.1 + v * .07)); g.lineTo(d * h * 1.3, h); g.stroke(); } }
      g.restore(); mini(0, -h * 0.05, 0.68);
    } else {
      for (const s of [-1, 1]) poly(g, [[-h * .4, s * h * .35], [-h * (1.3 + v * .06), s * h * (.95 - v * .08)], [-h * .9, s * h * .1]], b);
      dot(g, h * 0.1, 0, h * 0.75, a); dot(g, h * 0.1, 0, h * 0.46, b);
      for (let i = 0; i <= g5 % 4; i++) dot(g, h * 0.1 + Math.cos(i * 1.57 + g5) * h * 0.62, Math.sin(i * 1.57 + g5) * h * 0.62, h * 0.1, '#fff'); g.save(); g.translate(h * .1, 0); GD.drawFace(g, face, h * .5, '#fff'); g.restore();
    }
  }

  function drawPlayer(g, x, y, s, mode, angle, grav, icon, face) {
    g.save(); g.translate(x, y); g.scale(face || 1, grav);
    g.strokeStyle = INK; g.lineWidth = Math.max(1.5, s * 0.075); g.lineJoin = 'round';
    if (mode === 'cube') g.rotate((angle * Math.PI) / 180);
    else if (mode === 'ball') g.rotate(x / (s / 2));
    else if (mode === 'wave') g.rotate(angle);
    drawSkin(g, mode, (icon.skins && icon.skins[mode]) || 0, s / 2, icon);
    g.restore();
  }

  const DIFFS = { 'N/A': '#9aa0b5', Auto: '#ffd93b', Easy: '#3bc8ff', Normal: '#57e02d', Hard: '#ffb51f', Harder: '#ff6a3b', Insane: '#ff4fc3', 'Easy Demon': '#a45cff', 'Medium Demon': '#d64bc8', Demon: '#e0443a', 'Insane Demon': '#e0246a', 'Extreme Demon': '#a50f24' };
  function drawDifficulty(g, name, x, y, r) {
    const col = DIFFS[name] || DIFFS['N/A'], tier = /Demon$/.test(name) ? ['Easy Demon', 'Medium Demon', 'Demon', 'Insane Demon', 'Extreme Demon'].indexOf(name) : -1;
    g.save(); g.translate(x, y); g.strokeStyle = INK; g.lineWidth = r * 0.12; g.lineJoin = 'round'; g.lineCap = 'round';
    if (tier >= 0) for (const s of [-1, 1]) {
      poly(g, [[s * r * .35, -r * .7], [s * r * (1 + tier * .05), -r * (1.05 + tier * .08)], [s * r * .85, -r * .3]], '#f3e6c4');
      if (tier > 2) poly(g, [[s * r * .9, 0], [s * r * 1.3, -r * .3], [s * r * .95, r * .35]], '#f3e6c4');
    }
    if (name === 'Insane' || name === 'Harder') poly(g, [[-r * .5, -r * .72], [-r * .25, -r * 1.2], [0, -r * .85], [r * .25, -r * 1.2], [r * .5, -r * .72]], col);
    dot(g, 0, 0, r, col);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-r * .3, -r * .55, r * .38, r * .18, -0.4, 0, 7); g.fill();
    const line = pts => { g.beginPath(); pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a * r, b * r)); g.stroke(); };
    const eye = (s, h) => { g.beginPath(); g.ellipse(s * r * .36, -r * .1, r * .14, r * h, 0, 0, 7); g.fillStyle = INK; g.fill(); };
    const mouth = (a, b, fill) => { g.beginPath(); g.arc(0, r * a, r * b, 0.15, Math.PI - 0.15); if (fill) { g.closePath(); paint(g, fill); } else g.stroke(); };
    if (name === 'N/A') { g.fillStyle = INK; g.font = `${r * 1.1}px Lilita, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, r * .08); }
    else if (name === 'Auto') { line([[-.55, -.15], [-.35, -.3], [-.15, -.15]]); line([[.15, -.15], [.35, -.3], [.55, -.15]]); mouth(.1, .35, INK); }
    else if (name === 'Easy') { eye(-1, .2); eye(1, .2); mouth(.02, .52, '#fff'); }
    else if (name === 'Normal') { eye(-1, .18); eye(1, .18); mouth(.08, .42); }
    else if (name === 'Hard') { eye(-1, .14); eye(1, .14); line([[-.35, .45], [.35, .45]]); }
    else if (tier >= 0) {
      for (const s of [-1, 1]) poly(g, [[s * r * .65, -r * (.34 + tier * .03)], [s * r * .12, -r * .12], [s * r * .28, r * .06], [s * r * .55, -r * .02]], tier > 1 ? '#fff36b' : '#fff');
      if (tier === 0) mouth(.12, .42, '#fff');
      else {
        const teeth = 3 + tier, w = .66, pts = [[-w * r, r * .25]];
        for (let i = 1; i < teeth * 2; i++) pts.push([(-w + (w * 2 * i) / (teeth * 2)) * r, r * (i % 2 ? .42 : .25)]);
        pts.push([w * r, r * .25], [r * .4, r * (.66 + tier * .04)], [-r * .4, r * (.66 + tier * .04)]);
        poly(g, pts, '#fff');
      }
    } else {
      eye(-1, .13); eye(1, .13);
      const t = name === 'Harder' ? .1 : .22;
      line([[-.62, -.4 - t / 2], [-.14, -.28 + t / 2]]); line([[.62, -.4 - t / 2], [.14, -.28 + t / 2]]);
      if (name === 'Harder') line([[-.38, .52], [0, .38], [.38, .52]]);
      else poly(g, [[-r * .5, r * .28], [r * .5, r * .28], [r * .32, r * .65], [-r * .32, r * .65]], '#fff');
    }
    g.restore();
  }
  Object.assign(GD, { drawPlayer, drawSkin, drawDifficulty, DIFFS, SKINS_PER_MODE: PER_MODE });
})();
