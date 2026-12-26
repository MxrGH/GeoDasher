// Menu artwork: button glyphs, corner blocks and the tiled backdrop. All drawn in code.
(function () {
  const GD = window.GD, INK = '#08131a';
  const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  const shape = (g, pts, fill) => { path(g, pts); g.stroke(); g.fillStyle = fill; g.fill(); };
  const rect = (g, x, y, w, h, fill, r = 5) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); g.fillStyle = fill; g.fill(); };
  const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = fill; g.fill(); };
  const Y = '#ffd92e', C = '#35e0f0', W = '#fff';
  const TONES = { gold: ['#fff46b', '#ffa30f'], cyan: ['#bdfcff', '#17b8ee'], white: ['#ffffff', '#b9c8d8'], pink: ['#ffb3d9', '#f0307a'], fire: ['#ffe14a', '#ff4d12'] };
  const TONE = { server: 'cyan', search: 'cyan', moon: 'cyan', person: 'cyan', down: 'cyan', chest: 'gold', heart: 'pink', fire: 'fire', clock: 'white', trash: 'white', pause: 'white', paper: 'white', zoomin: 'cyan', zoomout: 'cyan' };
  function glyph(name, size) {
    const c = document.createElement('canvas'); c.width = c.height = size * 2; c.style.width = c.style.height = size + 'px';
    const g = c.getContext('2d'), path = new Path2D(GD.GLYPHS[name] || GD.GLYPHS.star), [top, bottom] = TONES[TONE[name] || 'gold'];
    g.scale((size * 2) / 600, (size * 2) / 600); g.translate(44, 40); g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = 64; g.save(); g.translate(0, 22); g.stroke(path); g.restore(); g.stroke(path);
    const fill = g.createLinearGradient(0, 40, 0, 470); fill.addColorStop(0, top); fill.addColorStop(0.5, top); fill.addColorStop(0.52, bottom); fill.addColorStop(1, bottom);
    g.fillStyle = fill; g.fill(path);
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
