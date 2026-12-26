// Menu artwork: button glyphs, corner blocks and the tiled backdrop. All drawn in code.
(function () {
  const GD = window.GD, INK = '#08131a';
  const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  const shape = (g, pts, fill) => { path(g, pts); g.stroke(); g.fillStyle = fill; g.fill(); };
  const rect = (g, x, y, w, h, fill, r = 5) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); g.fillStyle = fill; g.fill(); };
  const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = fill; g.fill(); };
  const Y = '#ffd92e', C = '#35e0f0', W = '#fff';
  // Each glyph is drawn in a 100x100 box.
  const glyphs = {
    play: g => shape(g, [[24, 12], [88, 50], [24, 88]], Y),
    kit: g => { rect(g, 14, 14, 72, 72, Y, 8); rect(g, 28, 32, 14, 14, C, 2); rect(g, 58, 32, 14, 14, C, 2); rect(g, 30, 62, 40, 9, C, 2); },
    tools: g => { for (const s of [1, -1]) { g.save(); g.translate(50, 50); g.rotate(s * 0.78); rect(g, -7, -30, 14, 72, s > 0 ? C : Y); s > 0 ? shape(g, [[-22, -44], [20, -44], [20, -24], [-22, -24]], '#cfe8ee') : shape(g, [[-18, -46], [-6, -46], [-6, -34], [6, -34], [6, -46], [18, -46], [18, -22], [-18, -22]], '#cfe8ee'); g.restore(); } },
    folder: g => { shape(g, [[10, 28], [40, 28], [48, 40], [90, 40], [90, 84], [10, 84]], '#f0a21c'); shape(g, [[10, 84], [22, 50], [97, 50], [86, 84]], Y); },
    server: g => { rect(g, 20, 10, 42, 80, '#cfd8dc'); for (let i = 0; i < 3; i++) { rect(g, 28, 20 + i * 15, 26, 7, '#607d8b', 2); } disc(g, 68, 66, 20, C); shape(g, [[68, 52], [80, 66], [73, 66], [73, 78], [63, 78], [63, 66], [56, 66]], W); },
    search: g => { g.save(); g.translate(66, 66); g.rotate(-0.78); rect(g, -8, 0, 16, 36, Y, 6); g.restore(); disc(g, 42, 42, 30, C); disc(g, 42, 42, 18, '#d9fbff'); },
    star: g => shape(g, Array.from({ length: 10 }, (_, i) => { const a = -1.571 + (i * Math.PI) / 5, r = i % 2 ? 19 : 43; return [50 + Math.cos(a) * r, 53 + Math.sin(a) * r]; }), Y),
    moon: g => { g.beginPath(); g.arc(50, 50, 36, 0.9, 5.4); g.quadraticCurveTo(38, 50, 72, 78); g.closePath(); g.stroke(); g.fillStyle = C; g.fill(); },
    cup: g => { shape(g, [[26, 14], [74, 14], [68, 52], [56, 62], [56, 74], [70, 86], [30, 86], [44, 74], [44, 62], [32, 52]], Y); for (const s of [-1, 1]) { g.beginPath(); g.arc(50 + s * 27, 30, 11, 0, 7); g.stroke(); } },
    gear: g => { shape(g, Array.from({ length: 32 }, (_, i) => { const a = (i * Math.PI) / 16, r = i % 4 < 2 ? 42 : 31; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; }), Y); disc(g, 50, 50, 13, '#3c8d0f'); },
    bars: g => [[14, 52], [40, 22], [66, 38]].forEach(([x, y], i) => rect(g, x, y, 20, 86 - y, [C, Y, '#ff6bd6'][i], 3)),
    paper: g => { rect(g, 18, 14, 64, 74, '#f6e7bd', 6); for (let i = 0; i < 4; i++) rect(g, 28, 28 + i * 14, i % 2 ? 34 : 44, 5, '#8a6a3a', 2); },
    chest: g => { rect(g, 12, 20, 76, 30, '#2fa8e8', 14); rect(g, 12, 46, 76, 40, '#1878c0', 4); rect(g, 41, 38, 18, 24, Y, 3); },
    person: g => { disc(g, 50, 32, 18, Y); shape(g, [[16, 88], [22, 62], [38, 54], [62, 54], [78, 62], [84, 88]], C); },
    heart: g => { g.beginPath(); g.moveTo(50, 84); g.bezierCurveTo(-6, 44, 26, -2, 50, 30); g.bezierCurveTo(74, -2, 106, 44, 50, 84); g.stroke(); g.fillStyle = '#ff5c8a'; g.fill(); },
    down: g => shape(g, [[36, 12], [64, 12], [64, 46], [84, 46], [50, 88], [16, 46], [36, 46]], C),
    fire: g => { shape(g, [[50, 8], [66, 34], [76, 26], [86, 58], [74, 84], [50, 92], [26, 84], [14, 60], [30, 34], [38, 48]], '#ff8a1e'); shape(g, [[50, 48], [64, 68], [58, 84], [42, 84], [36, 68]], Y); },
    clock: g => { disc(g, 50, 50, 38, W); g.beginPath(); g.moveTo(50, 26); g.lineTo(50, 50); g.lineTo(68, 60); g.stroke(); },
    undo: g => turn(g, 1), redo: g => turn(g, -1),
    trash: g => { rect(g, 40, 10, 20, 14, '#cfd8dc', 3); rect(g, 18, 22, 64, 12, '#cfd8dc', 3); shape(g, [[26, 38], [74, 38], [68, 90], [32, 90]], '#cfd8dc'); },
    zoomin: g => { glyphs.search(g); g.fillStyle = INK; g.fillRect(30, 38, 24, 8); g.fillRect(38, 30, 8, 24); },
    zoomout: g => { glyphs.search(g); g.fillStyle = INK; g.fillRect(30, 38, 24, 8); },
    pause: g => { rect(g, 24, 16, 18, 68, W, 3); rect(g, 58, 16, 18, 68, W, 3); },
    flag: g => { rect(g, 22, 10, 9, 80, '#cfd8dc', 3); shape(g, [[31, 14], [84, 30], [31, 50]], Y); },
  };
  function turn(g, dir) {
    g.save(); g.translate(50, 50); g.scale(dir, 1);
    g.beginPath(); g.moveTo(-18, -34); g.lineTo(-44, -10); g.lineTo(-18, 14); g.lineTo(-18, 0); g.quadraticCurveTo(22, -6, 26, 38); g.quadraticCurveTo(58, -22, -18, -20); g.closePath();
    g.stroke(); g.fillStyle = Y; g.fill(); g.restore();
  }
  function glyph(name, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.scale(size / 100, size / 100); g.strokeStyle = INK; g.lineWidth = 10; g.lineJoin = 'round'; g.lineCap = 'round';
    (glyphs[name] || glyphs.star)(g);
    return c;
  }
  // Glossy blocks that frame the screen corners.
  function corner() {
    const c = document.createElement('canvas'); c.width = c.height = 200;
    const g = c.getContext('2d'); g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round';
    for (const [x, y, w, h, col] of [[0, 138, 62, 62, '#22d3e8'], [62, 160, 90, 40, '#63e817'], [0, 66, 40, 72, '#63e817']]) {
      rect(g, x + 3, y - 3, w, h, col, 6); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x + 10, y + 3, w - 14, 9); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 8, y + h - 16, w - 10, 9);
    }
    return c.toDataURL();
  }
  // Large offset slabs, tinted by CSS background-color underneath.
  function tiles() {
    const c = document.createElement('canvas'); c.width = c.height = 480;
    const g = c.getContext('2d');
    const boxes = [[0, 0, 200, 120], [200, 0, 120, 120], [320, 0, 160, 240], [0, 120, 120, 200], [120, 120, 200, 200], [320, 240, 160, 80], [0, 320, 240, 160], [240, 320, 120, 160], [360, 320, 120, 160]];
    for (const [x, y, w, h] of boxes) {
      const shade = g.createLinearGradient(x, y, x, y + h); shade.addColorStop(0, 'rgba(255,255,255,.12)'); shade.addColorStop(1, 'rgba(0,0,0,.1)');
      g.fillStyle = shade; g.fillRect(x + 4, y + 4, w - 8, h - 8);
    }
    return c.toDataURL();
  }
  document.documentElement.style.setProperty('--corner', `url(${corner()})`);
  document.documentElement.style.setProperty('--tiles', `url(${tiles()})`);
  GD.glyph = glyph;
})();
