(function () {
  const GD = window.GD, ui = () => GD.ui;
  const canvas = document.getElementById('game');
  const g = canvas.getContext('2d');
  let ed = null, raf = 0;

  const blank = () => ({ id: 'my-' + Date.now().toString(36), name: 'My Level', color: 200, bpm: 128, seed: Date.now() % 1000, style: 0,
    speed: 1, song: 0, mode: 'cube', platformer: false, objects: [{ t: 'end', x: 60, y: 0 }], verified: false });

  function open(level) {
    close();
    ed = { level: level ? JSON.parse(JSON.stringify(level)) : blank(), tool: 'block', mode: 'build', sel: null, camX: -2, camY: -3.6, zoom: 1, undo: [], redo: [], drag: null };
    document.body.classList.add('editing');
    buildBar();
    raf = requestAnimationFrame(draw);
  }
  function close() { cancelAnimationFrame(raf); ed = null; document.body.classList.remove('editing'); }

  const unit = () => (canvas.height / 16) * ed.zoom;
  function cell(e) {
    const r = canvas.getBoundingClientRect(), k = canvas.width / r.width, u = unit();
    return { x: Math.floor((e.clientX - r.left) * k / u + ed.camX), y: Math.floor((canvas.height - (e.clientY - r.top) * k) / u + ed.camY) };
  }
  function snapshot() {
    ed.undo.push(JSON.stringify(ed.level.objects)); if (ed.undo.length > 100) ed.undo.shift();
    ed.redo = [];
  }
  function history(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(ed.level.objects)); ed.level.objects = JSON.parse(from.pop()); ed.level.verified = false;
  }
  function apply(p) {
    const L = ed.level;
    if (p.x < 0 || p.y < 0 || p.y > 29 || p.x > 4999) return;
    const at = L.objects.findIndex(o => o.x === p.x && o.y === p.y);
    if (ed.mode === 'edit' && ed.tool !== 'erase') { ed.sel = at >= 0 ? L.objects[at] : null; return; }
    if (ed.tool === 'erase') { if (at >= 0) { L.objects.splice(at, 1); L.verified = false; } return; }
    if (at >= 0 && L.objects[at].t === ed.tool) return;
    if (ed.tool === 'end') L.objects = L.objects.filter(o => o.t !== 'end');
    else if (ed.tool === 'coin' && L.objects.filter(o => o.t === 'coin').length >= 3) return ui().toast('Max 3 coins');
    const i = L.objects.findIndex(o => o.x === p.x && o.y === p.y);
    if (i >= 0) L.objects.splice(i, 1);
    L.objects.push({ t: ed.tool, x: p.x, y: p.y }); L.verified = false;
  }

  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (!ed) return;
    canvas.setPointerCapture(e.pointerId);
    if (ed.tool === 'pan' || e.button === 1 || e.shiftKey) ed.drag = { pan: true, x: e.clientX, y: e.clientY };
    else {
      snapshot(); ed.drag = { pan: false };
      const keep = ed.tool; if (e.button === 2 || ed.mode === 'delete') ed.tool = 'erase';
      ed.drag.tool = ed.tool; apply(cell(e)); ed.tool = keep;
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (ed) ed.hover = cell(e);
    if (!ed || !ed.drag) return;
    if (ed.drag.pan) {
      const k = canvas.width / canvas.clientWidth / unit();
      ed.camX -= (e.clientX - ed.drag.x) * k; ed.camY += (e.clientY - ed.drag.y) * k;
      ed.drag.x = e.clientX; ed.drag.y = e.clientY;
    } else { const keep = ed.tool; ed.tool = ed.drag.tool; apply(cell(e)); ed.tool = keep; }
  });
  addEventListener('pointerup', () => { if (ed) ed.drag = null; });
  canvas.addEventListener('wheel', e => {
    if (!ed) return;
    e.preventDefault();
    if (e.ctrlKey) ed.zoom = Math.max(0.4, Math.min(2.5, ed.zoom * (e.deltaY > 0 ? 0.9 : 1.1)));
    else ed.camX += (e.deltaX + e.deltaY) / 60;
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!ed || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? history(ed.redo, ed.undo) : history(ed.undo, ed.redo); }
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { e.preventDefault(); history(ed.redo, ed.undo); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') ed.camX += 4;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') ed.camX -= 4;
    else if (e.code === 'ArrowUp') ed.camY += 2;
    else if (e.code === 'ArrowDown') ed.camY -= 2;
  });

  function draw(now) {
    if (!ed) return;
    raf = requestAnimationFrame(draw);
    const W = canvas.width, H = canvas.height, u = unit(), L = ed.level;
    const sx = x => (x - ed.camX) * u, sy = y => H - (y - ed.camY) * u;
    GD.background(g, W, H, L.color, ed.camX, 0);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath();
    for (let x = Math.floor(ed.camX); x < ed.camX + W / u + 1; x++) { g.moveTo(sx(x), 0); g.lineTo(sx(x), H); }
    for (let y = Math.floor(ed.camY); y < ed.camY + H / u + 1; y++) { g.moveTo(0, sy(y)); g.lineTo(W, sy(y)); }
    g.stroke();
    g.fillStyle = '#fff'; g.fillRect(0, sy(0), W, 3); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, sy(GD.CEIL), W, 2);
    g.strokeStyle = '#4dff88'; g.strokeRect(sx(0), sy(1), u, u);
    for (const o of L.objects) if (sx(o.x) > -u * 2 && sx(o.x) < W + u) GD.drawObject(g, o, sx(o.x), sy(o.y + 1), u, now / 1000, L.color);
    const h = ed.hover;
    if (ed.sel && L.objects.includes(ed.sel)) { g.strokeStyle = '#35e0f0'; g.lineWidth = 4; g.strokeRect(sx(ed.sel.x), sy(ed.sel.y + 1), u, u); }
    const slider = document.getElementById('scrub');
    if (slider && document.activeElement !== slider) slider.value = ed.camX;
    if (h && ed.tool !== 'pan' && ed.mode === 'build') {
      g.globalAlpha = 0.45; if (ed.tool !== 'erase') GD.drawObject(g, { t: ed.tool }, sx(h.x), sy(h.y + 1), u, now / 1000, L.color); g.globalAlpha = 1;
      g.strokeStyle = ed.tool === 'erase' ? '#ff5470' : '#8dfb3f'; g.lineWidth = 3; g.strokeRect(sx(h.x), sy(h.y + 1), u, u);
    }
    g.fillStyle = '#fff'; g.font = `${canvas.height * 0.022}px Lilita, sans-serif`;
    g.fillText(`${L.name} · ${L.objects.length} objects · x ${h ? h.x : 0}  y ${h ? h.y : 0}`, canvas.width * 0.15, canvas.height * 0.15);
  }

  function save() {
    const d = GD.store.data, i = d.myLevels.findIndex(l => l.id === ed.level.id);
    const copy = JSON.parse(JSON.stringify(ed.level));
    if (i >= 0) d.myLevels[i] = copy; else d.myLevels.push(copy);
    GD.store.save(); GD.store.newAchievements(); ui().toast('Saved');
  }

  // Play from the start (a full clear verifies the level) or from the left edge of the view.
  function test(fromHere) {
    const keep = { level: ed.level, camX: ed.camX, camY: ed.camY, tool: ed.tool, undo: ed.undo, redo: ed.redo, zoom: ed.zoom };
    close(); ui().hide();
    GD.game.start(keep.level, { editor: true, practice: false, startX: fromHere ? Math.max(0, keep.camX + 2) : 0,
      onExit: () => { ui().hide(); open(keep.level); Object.assign(ed, keep, { level: ed.level }); ed.level.verified = keep.level.verified; } });
    if (!fromHere) GD.game.onVerified(() => { keep.level.verified = true; });
  }

  function settings() {
    const L = ed.level, el = ui().el;
    const field = (label, key, type, extra) => {
      const input = el(type === 'select' ? 'select' : 'input', type === 'select' ? {} : { type });
      if (type === 'select') extra.forEach(([v, t]) => input.append(el('option', { value: v }, t)));
      if (type === 'checkbox') input.checked = L[key]; else input.value = L[key];
      input.onchange = () => {
        L[key] = type === 'checkbox' ? input.checked : type === 'number' || key === 'speed' || key === 'style' ? +input.value : input.value;
        Object.assign(L, GD.sanitize(L), { id: L.id, onlineId: L.onlineId }); L.verified = false;
      };
      return el('label', {}, label, input);
    };
    ui().overlay('Level settings', [
      field('Name', 'name', 'text'), field('Color (0-360)', 'color', 'number'), field('Tempo (BPM)', 'bpm', 'number'), field('Music seed', 'seed', 'number'), field('Music style', 'style', 'select', ['Bounce', 'Spring', 'Stomp', 'Float', 'Circus', 'Rush', 'Temple', 'Machine', 'Keep'].map((n, i) => [i, n])), field('Newgrounds song ID (0 = generated music)', 'song', 'number'), ui().btn('Get this song', () => ui().songDialog(L.song)),
      field('Start mode', 'mode', 'select', GD.MODES.map(m => [m, m])), field('Start speed', 'speed', 'select', [[0, 'slow'], [1, 'normal'], [2, 'fast'], [3, 'very fast'], [4, 'extreme']]),
      field('Platformer', 'platformer', 'checkbox'),
    ], [['Done', ui().hideOverlay]]);
  }

  function share() {
    const el = ui().el, box = el('textarea', { rows: 6, value: JSON.stringify(ed.level) });
    ui().overlay('Level code', ['Copy this to share, or paste a code and press Load.', box], [
      ['Copy', () => navigator.clipboard?.writeText(box.value).then(() => ui().toast('Copied'), () => box.select())],
      ['Load', () => {
        try { const next = GD.sanitize(JSON.parse(box.value)); snapshot(); Object.assign(ed.level, next, { verified: false, onlineId: ed.level.onlineId }); ui().hideOverlay(); }
        catch { ui().toast('That is not a valid level code'); }
      }],
      ['Close', ui().hideOverlay],
    ]);
  }

  async function publish() {
    if (!ed.level.verified) return ui().toast('Beat it from the start first (▶ Test) to verify');
    try {
      const r = await GD.store.api('levels', { level: ed.level, update: ed.level.onlineId });
      ed.level.onlineId = r.id; ed.level.version = r.version || 1; save();
      ui().toast(r.version > 1 ? `Updated to version ${r.version}` : 'Published!');
    } catch (e) { ui().toast(e.message); }
  }

  // Move, copy or remove the object picked in Edit mode.
  function nudge(dx, dy, copy) {
    const o = ed.sel, L = ed.level;
    if (!o || !L.objects.includes(o)) return ui().toast('Tap an object first');
    const x = o.x + dx, y = o.y + dy;
    if (x < 0 || y < 0 || y > 29 || x > 4999 || L.objects.some(n => n !== o && n.x === x && n.y === y)) return ui().toast('No room there');
    if (copy && (o.t === 'end' || (o.t === 'coin' && L.objects.filter(n => n.t === 'coin').length >= 3))) return ui().toast('Cannot copy that');
    snapshot(); L.verified = false;
    // Replace rather than mutate so that undo snapshots stay accurate.
    const moved = { t: o.t, x, y };
    if (copy) L.objects.push(moved); else L.objects[L.objects.indexOf(o)] = moved;
    ed.sel = moved;
  }

  function buildBar() {
    const el = ui().el, bar = document.getElementById('editorbar'), pal = document.getElementById('palette'), cats = document.getElementById('cats');
    const text = (label, fn, cls = '') => el('button', { onclick: () => { GD.audio.sfx('click'); fn(); }, className: cls }, label);
    const round = (name, title, fn) => { const b = text('', fn, 'round go'); b.title = title; b.append(GD.glyph(name, 34)); return b; };
    const zoom = k => { ed.zoom = Math.max(0.4, Math.min(2.5, ed.zoom * k)); };
    const scrub = el('input', { type: 'range', id: 'scrub', min: -2, max: Math.max(80, ...ed.level.objects.map(o => o.x + 10)), step: 1 });
    scrub.oninput = () => { ed.camX = +scrub.value; };
    bar.replaceChildren(
      round('undo', 'Undo', () => history(ed.undo, ed.redo)), round('redo', 'Redo', () => history(ed.redo, ed.undo)),
      round('trash', 'Delete selected', () => { if (!ed.sel) return ui().toast('Tap an object in Edit mode first'); snapshot(); ed.level.objects = ed.level.objects.filter(o => o !== ed.sel); ed.sel = null; ed.level.verified = false; }),
      scrub, round('gear', 'Level settings', settings), round('pause', 'Save and exit', () => { save(); close(); ui().show('create'); }));
    document.getElementById('side').replaceChildren(
      round('play', 'Test from start', () => test(false)), round('flag', 'Test from here', () => test(true)), round('zoomin', 'Zoom in', () => zoom(1.25)), round('zoomout', 'Zoom out', () => zoom(0.8)),
      round('down', 'Save', save), round('paper', 'Level code', share), round('server', 'Publish', publish));

    const CATS = [['block', /^(block|slab|deco|end|coin|monster.*|color_.*)$/], ['spike', /^(spike|spikeD|saw)$/], ['orb_yellow', /^orb_/], ['pad_yellow', /^pad_/], ['mode_cube', /^mode_/], ['speed_1', /^(speed|grav|size)_/]];
    const thumb = (t, size) => {
      const c = el('canvas', { width: size, height: size }), g = c.getContext('2d');
      if (/^(mode|speed|grav|size)_/.test(t)) GD.drawObject(g, { t }, size * 0.35, size * 0.6, size * 0.28, 0, 200);
      else GD.drawObject(g, { t }, size * 0.15, size * 0.15, size * 0.7, 0, 200);
      return c;
    };
    const fillPalette = index => {
      [...cats.children].forEach((c, i) => c.classList.toggle('on', i === index));
      pal.replaceChildren(...GD.TYPES.filter(t => CATS[index][1].test(t)).map(t => {
        const b = el('button', { title: t.replace('_', ' '), className: t === ed.tool ? 'on' : '' }, thumb(t, 44));
        b.onclick = () => { GD.audio.sfx('click'); ed.tool = t; setMode('build'); [...pal.children].forEach(x => x.classList.toggle('on', x === b)); };
        return b;
      }));
    };
    cats.replaceChildren(...CATS.map(([t], i) => { const b = text('', () => { setMode('build'); fillPalette(i); }); b.append(thumb(t, 30)); return b; }));

    const modes = document.getElementById('modes');
    const setMode = mode => {
      ed.mode = mode; if (mode !== 'edit') ed.sel = null;
      [...modes.children].forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
      document.body.dataset.edit = mode;
    };
    modes.replaceChildren(...['build', 'edit', 'delete'].map(m => { const b = text(m.toUpperCase(), () => setMode(m), m === 'build' ? 'blue' : 'go'); b.dataset.mode = m; return b; }));
    document.getElementById('nudge').replaceChildren(text('◀', () => nudge(-1, 0)), text('▲', () => nudge(0, 1)), text('▼', () => nudge(0, -1)), text('▶', () => nudge(1, 0)), text('Copy', () => nudge(1, 0, true)));
    fillPalette(0); setMode('build');
  }

  GD.editor = { open, close };
})();
