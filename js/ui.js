(function () {
  const GD = window.GD, S = GD.store;
  const menu = document.getElementById('menu'), over = document.getElementById('overlay');
  const VERSION = '3.0.0';
  const CHANGELOG = [
    ['3.0.0', 'Online accounts and levels on a new server, C physics engine, rebuilt levels, chevron speed portals, monsters, colour switches, new songs, loading tips.'],
    ['2.2.0', 'Hand-drawn icons, new font and logo, recorded button sounds, chunkier panels.'],
    ['2.1.0', 'New menu artwork, creator hub, search with filters, rebuilt editor, five demon faces.'],
    ['2.0.0', 'New look, loading screen, 320 skins, difficulty faces, new music and sounds, news, creator profiles, Recent and Awarded tabs, daily rewards, level updates.'],
    ['1.2.0', 'Geometry Dash style layout, four trick levels, kinder corner collisions.'],
    ['1.1.0', 'Windows exe, online server, owner tools, comments, Newgrounds songs.'],
    ['1.0.0', 'First release.'],
  ];

  // All text goes through textContent, so names from other players cannot inject HTML.
  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids.filter(k => k != null && k !== false));
    return n;
  }
  const btn = (label, fn, cls = '') => el('button', { onclick: () => { GD.audio.sfx('click'); fn(); }, className: cls }, label);
  function toast(text) {
    const t = el('div', { className: 'toast' }, text);
    document.body.append(t); setTimeout(() => t.remove(), 3000);
  }
  const attempt = async (fn, done) => { try { await fn(); done?.(); } catch (e) { GD.audio.sfx('deny'); toast(e.message); } };
  const crown = (name, isOwner) => (isOwner ? '👑 ' : '') + name;
  function canvas(w, h, draw, cls) {
    const c = el('canvas', { width: w, height: h, className: cls || '' });
    draw(c.getContext('2d'));
    return c;
  }
  const badge = (name, size = 64) => canvas(size, size, g => GD.drawDifficulty(g, name, size / 2, size / 2 + size * 0.05, size * 0.36), 'badge');
  const icon = (mode, size, n) => canvas(size, size, g => GD.drawPlayer(g, size / 2, size / 2, size * 0.66, mode, 0, 1,
    n == null ? S.data.icon : Object.assign({}, S.data.icon, { skins: { [mode]: n } })));

  function overlay(title, lines, buttons) {
    over.replaceChildren(el('div', { className: 'panel' }, el('h2', {}, title), ...lines.map(l => (typeof l === 'string' ? el('p', {}, l) : l)),
      el('div', { className: 'row' }, ...buttons.map(([t, f]) => btn(t, f)))));
    over.hidden = false;
    document.activeElement?.blur();
  }
  const hideOverlay = () => { over.hidden = true; over.replaceChildren(); };

  // Square icon button used by the menus.
  function square(label, name, to, cls = '', size = 96) {
    const b = btn('', typeof to === 'function' ? to : () => show(to), 'sq ' + cls);
    b.append(GD.glyph(name, size), ...(label ? [el('span', {}, label)] : [])); b.title = label || name;
    return b;
  }
  const corners = () => ['tl', 'tr', 'bl', 'br'].map(c => el('i', { className: 'corner ' + c }));

  // ---------- popping icons on the main menu ----------
  function popper() {
    const layer = el('div', { className: 'poplayer' });
    const spawn = mode => {
      const size = 44 + Math.random() * 34, c = icon(mode, Math.round(size));
      c.className = 'floater';
      // Each icon drifts, spins and bounces off the screen edges until popped.
      let x = Math.random() * (innerWidth - size), y = Math.random() * (innerHeight * 0.65), a = 0;
      let vx = (40 + Math.random() * 70) * (Math.random() < 0.5 ? -1 : 1), vy = (30 + Math.random() * 60) * (Math.random() < 0.5 ? -1 : 1);
      const spin = (Math.random() - 0.5) * 120;
      let before = performance.now();
      const move = now => {
        if (!c.isConnected) return;
        const dt = Math.min(0.05, (now - before) / 1000); before = now;
        x += vx * dt; y += vy * dt; a += spin * dt;
        if (x < 0 || x > innerWidth - size) { vx = -vx; x = Math.max(0, Math.min(innerWidth - size, x)); }
        if (y < 0 || y > innerHeight * 0.72) { vy = -vy; y = Math.max(0, Math.min(innerHeight * 0.72, y)); }
        c.style.transform = `translate(${x}px,${y}px) rotate(${a}deg)`;
        requestAnimationFrame(move);
      };
      c.style.transform = `translate(${x}px,${y}px)`;
      requestAnimationFrame(now => { before = now; requestAnimationFrame(move); });
      c.onpointerdown = () => {
        GD.audio.sfx('pop'); S.data.pops++; S.save();
        const r = c.getBoundingClientRect();
        for (let i = 0; i < 14; i++) {
          const bit = el('i', { className: 'bit' });
          bit.style.cssText = `left:${r.x + r.width / 2}px;top:${r.y + r.height / 2}px;background:${i % 2 ? S.data.icon.primary : S.data.icon.secondary};--x:${Math.cos(i * 0.45) * 90}px;--y:${Math.sin(i * 0.45) * 90}px`;
          document.body.append(bit); setTimeout(() => bit.remove(), 600);
        }
        c.remove(); setTimeout(() => layer.isConnected && spawn(mode), 1200);
        S.newAchievements().forEach(a => toast('Achievement: ' + a));
      };
      layer.append(c);
    };
    GD.MODES.forEach(spawn);
    return layer;
  }

  // ---------- screen frame ----------
  function stats() {
    const t = S.totals();
    return el('div', { className: 'stats' }, el('b', {}, S.isOwner ? crown(S.token.name, true) : S.name),
      el('span', { className: 'star' }, `★ ${t.stars}`), el('span', { className: 'moon' }, `☾ ${t.moons}`),
      el('span', { className: 'coin' }, `● ${t.coins}`), el('span', { className: 'orb' }, `◉ ${S.data.orbs}`));
  }
  function screen(title, ...content) {
    GD.editor.close();
    menu.hidden = false;
    menu.replaceChildren(...corners(), stats(), el('div', { className: 'panel wide' },
      el('div', { className: 'head' }, btn('◀ Back', () => show('home'), 'red'), el('h2', {}, title), el('span', {})), ...content));
  }
  const hide = () => { menu.hidden = true; hideOverlay(); };
  function play(level, back, practice) { hide(); GD.game.start(level, { practice, onExit: () => show(back) }); }

  function card(level, back) {
    const p = S.data.progress[level.id] || { best: 0, practice: 0, coins: [] };
    const coins = level.objects.filter(o => o.t === 'coin').length;
    const c = el('div', { className: 'card' }, badge(level.difficulty || 'N/A', 56), el('h3', {}, level.name),
      el('p', {}, level.official ? `${level.stars} ${level.platformer ? '☾' : '★'}` : `by ${level.author || S.name} · v${level.version || 1}`),
      el('p', {}, `Coins ${'●'.repeat(Math.min(p.coins.length, coins))}${'○'.repeat(Math.max(0, coins - p.coins.length))}`),
      el('div', { className: 'meter' }, el('i', { style: `width:${p.best}%` }), el('span', {}, `${p.best}%`)),
      el('div', { className: 'row' }, btn('Play', () => play(level, back), 'go'), btn('Practice', () => play(level, back, true), 'blue')));
    return c;
  }

  // ---------- online helpers ----------
  function songDialog(id) {
    if (!id) return toast('Set a Newgrounds song ID first');
    const file = el('input', { type: 'file', accept: 'audio/*' });
    const done = () => { hideOverlay(); toast('Song ready'); };
    file.onchange = () => attempt(() => GD.songs.put(id, file.files[0]), done);
    const lines = window.desktop
      ? ['Press the button, then use the Download button on the Newgrounds page. The game picks the file up.', btn('Open Newgrounds', () => attempt(async () => {
        const data = await window.desktop.getSong(id);
        await GD.songs.put(id, new Blob([data], { type: 'audio/mpeg' }));
      }, done), 'go')]
      : ['Download the MP3 from the Newgrounds page, then choose the file here.', el('a', { href: GD.songs.page(id), target: '_blank', rel: 'noopener', textContent: 'Open song page' })];
    overlay(`Newgrounds song ${id}`, [...lines, 'Or choose a file you already have:', file], [['Close', hideOverlay]]);
  }
  function rateDialog(info, reload) {
    let diff = info.difficulty || 'Normal';
    const stars = el('select', {}, ...Array.from({ length: 11 }, (_, i) => el('option', { value: i }, i ? `${i} stars / moons` : 'Unrated (N/A)')));
    stars.value = info.stars;
    const faces = el('div', { className: 'faces' }, ...Object.keys(GD.DIFFS).filter(d => d !== 'N/A').map(d => {
      const b = el('button', { className: 'face' + (d === diff ? ' on' : ''), onclick: () => { diff = d; [...faces.children].forEach(x => x.classList.toggle('on', x === b)); } }, badge(d, 56), el('small', {}, d));
      return b;
    }));
    overlay(`Rate ${info.name}`, [faces, stars], [['Save rating', () => attempt(() => S.api(`levels/${info.id}/rate`, { stars: +stars.value, difficulty: diff }), () => { hideOverlay(); reload(); })], ['Cancel', hideOverlay]]);
  }
  async function comments(info) {
    await attempt(async () => {
      const r = await S.api(`levels/${info.id}/comments`);
      const box = el('input', { placeholder: 'Write a comment', maxLength: 200 });
      const rows = r.comments.map(c => el('div', { className: 'comment' }, el('b', {}, crown(c.name, c.owner) + ': '), c.text,
        (S.isOwner || S.token?.name === c.name) && btn('✖', () => attempt(() => S.api('comments/' + c.id, null, 'DELETE'), () => comments(info)), 'red')));
      overlay(`Comments on ${info.name}`, [...(rows.length ? rows : ['No comments yet']), box],
        [['Post', () => attempt(() => S.api(`levels/${info.id}/comments`, { text: box.value }), () => comments(info))], ['Close', hideOverlay]]);
    });
  }
  const playOnline = info => attempt(async () => {
    const r = await S.api('levels/' + info.id);
    play(Object.assign(GD.sanitize(r.level), { id: 'online-' + info.id, onlineId: info.id, stars: r.stars, difficulty: r.difficulty || 'N/A' }), 'online');
  });
  function onlineRow(info, reload) {
    const p = S.data.progress['online-' + info.id];
    if (p) { p.award = info.stars ? { stars: info.stars, platformer: !!info.platformer } : null; S.save(); }
    return el('div', { className: 'listrow' },
      el('div', { className: 'diff' }, badge(info.stars ? info.difficulty : 'N/A', 68), el('small', {}, info.stars ? `${info.stars} ${info.platformer ? '☾' : '★'}` : 'N/A')),
      el('div', { className: 'meta' }, el('h3', {}, info.name), el('p', {}, `by ${crown(info.author, info.authorOwner)} · v${info.version}`),
        el('p', {}, `♥ ${info.likes} · ⬇ ${info.downloads}${info.song ? ` · ♪ ${info.song}` : ''}${p?.best ? ` · your best ${p.best}%` : ''}`)),
      el('div', { className: 'row' },
        btn('Play', () => playOnline(info), 'go'),
        S.isOwner ? btn('★ Rate', () => rateDialog(info, reload), 'gold') : null,
        info.song ? btn('♪', () => songDialog(info.song), 'blue') : null,
        btn(`Chat ${info.comments}`, () => comments(info), 'blue'),
        btn('♥', () => attempt(() => S.api(`levels/${info.id}/like`, {}), reload), 'pink'),
        btn('Times', () => attempt(async () => {
          const r = await S.api('levels/' + info.id);
          overlay('Fastest clears', r.scores.length ? r.scores.map((s, i) => `${i + 1}. ${crown(s.name, s.owner)}: ${s.time.toFixed(2)}s`) : ['No clears yet'], [['Close', hideOverlay]]);
        })),
        S.isOwner || S.token?.name === info.author ? btn('Delete', () => confirm(`Delete "${info.name}" from the server?`) && attempt(() => S.api('levels/' + info.id, null, 'DELETE'), reload), 'red') : null));
  }

  async function profile(name) {
    await attempt(async () => {
      const u = await S.api('users/' + encodeURIComponent(name));
      const s = u.stats;
      overlay(crown(u.name, u.owner), [s ? `★ ${+s.stars || 0}   ☾ ${+s.moons || 0}   ● ${+s.coins || 0}` : 'No cloud save uploaded yet',
        ...(u.levels.length ? u.levels.map(l => el('div', { className: 'comment' }, badge(l.stars ? l.difficulty : 'N/A', 34), ` ${l.name} `, btn('Play', () => { hideOverlay(); playOnline(l); }, 'go'))) : ['No levels yet'])], [['Close', hideOverlay]]);
    });
  }

  async function uploadNews(title, body, file) {
    if (file && file.size > 15e6) throw new Error('Files must be under 15 MB');
    const post = await S.api('news', { title, body, type: file?.type || null });
    if (!file) return;
    const step = 450000, total = Math.ceil(file.size / step);
    for (let seq = 0; seq < total; seq++) {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(file.slice(seq * step, (seq + 1) * step)); });
      await S.api(`news/${post.id}/chunk`, { seq, data, last: seq === total - 1 });
      toast(`Uploading ${Math.round(((seq + 1) / total) * 100)}%`);
    }
  }

  async function loadMedia(id, node) {
    try {
      const { type, chunks } = await S.api(`news/${id}/media`);
      const parts = chunks.map(c => Uint8Array.from(atob(c), ch => ch.charCodeAt(0)));
      node.src = URL.createObjectURL(new Blob(parts, { type }));
    } catch { node.replaceWith(el('p', {}, 'Could not load the attachment')); }
  }

  // ---------- screens ----------
  let levelIndex = 0, current = 'home', shopMode = 'cube', filters = { tab: 'recent', q: '' };
  const paint = color => { menu.style.backgroundColor = color; };
  const screens = {
    home() {
      menu.hidden = false;
      const round = (name, label, to) => square('', name, to, 'round', 60);
      const chest = square('Daily', 'chest', 'rewards', 'daily' + (S.rewardReady ? ' ready' : ''), 72);
      menu.replaceChildren(popper(), stats(), el('div', { className: 'title' },
        el('h1', { className: 'logo', ariaLabel: 'GeoDasher' }, ...[...'GEODASHER'].map((ch, i) => el(i < 3 ? 'span' : 'b', { style: `--i:${i}` }, ch))),
        el('div', { className: 'tiles' }, square('', 'kit', 'shop', 'side'), square('', 'play', 'levels', 'main', 160), square('', 'tools', 'creator', 'side'))),
        chest,
        el('div', { className: 'ground' }, el('div', { className: 'runner' }, icon('cube', 54)),
          el('div', { className: 'dockbar' }, round('cup', 'Trophies', 'awards'), round('gear', 'Options', 'settings'), round('bars', 'Profile', 'account'), round('paper', 'News', 'news'),
            round('moon', 'Moon Zone', 'moons'), round('clock', 'Daily Run', 'daily'), round('star', 'Faces', 'faces')),
          btn(`v${VERSION} · what's new`, () => show('versions'), 'ghost')));
      menu.classList.add('scenery');
      paint('#7a2ee6');
    },
    creator() {
      screen('Creator Menu', el('div', { className: 'hub' },
        square('Levels', 'folder', 'create', 'go', 110), square('My Online', 'server', () => { filters = { tab: 'recent', by: S.token?.name || '', q: '' }; S.token ? show('results') : (toast('Log in to your online account first'), show('account')); }, 'go', 110),
        square('Editor', 'tools', () => { hide(); GD.editor.open(); }, 'go', 110), square('Awarded', 'star', () => { filters = { tab: 'awarded', q: '' }; show('results'); }, 'go', 110),
        square('Creators', 'person', () => { filters = { tab: 'users', q: '' }; show('results'); }, 'go', 110), square('Search', 'search', 'online', 'go', 110)));
      paint('#b9a300');
    },
    levels() {
      const list = GD.levels.filter(l => !l.platformer);
      levelIndex = (levelIndex + list.length) % list.length;
      const level = list[levelIndex], p = S.data.progress[level.id] || { best: 0, practice: 0, coins: [] };
      const coins = level.objects.filter(o => o.t === 'coin').length;
      const go = d => { levelIndex += d; show('levels'); };
      const meter = (label, value, cls) => el('div', {}, el('h3', {}, label), el('div', { className: 'meter ' + cls }, el('i', { style: `width:${value}%` }), el('span', {}, `${value}%`)));
      const banner = btn('', () => play(level, 'levels'), 'banner');
      banner.append(badge(level.difficulty, 92), el('strong', {}, level.name),
        el('div', { className: 'reward' }, el('span', { className: 'star' }, `${level.stars} ★`), el('span', { className: 'coins' }, '●'.repeat(Math.min(coins, p.coins.length)) + '○'.repeat(Math.max(0, coins - p.coins.length)))));
      menu.hidden = false;
      menu.replaceChildren(...corners(), btn('◀', () => show('home'), 'back'), btn('‹', () => go(-1), 'side-arrow left'), btn('›', () => go(1), 'side-arrow right'),
        el('div', { className: 'stage' }, banner, meter('Normal Mode', p.best, ''), meter('Practice Mode', p.practice, 'practice'),
          el('div', { className: 'row' }, btn('Practice', () => play(level, 'levels', true), 'blue')),
          el('div', { className: 'dots' }, ...list.map((_, i) => el('i', { className: i === levelIndex ? 'on' : '', onclick: () => { levelIndex = i; show('levels'); } })))));
      paint(`hsl(${level.color},85%,36%)`);
    },
    moons() { screen('Moon Zone', el('p', {}, 'Platformer levels: A/D or arrows to move, Space to jump.'), el('div', { className: 'grid' }, ...GD.levels.filter(l => l.platformer).map(l => card(l, 'moons')))); },
    daily() { screen('Daily Run', el('p', {}, 'A fresh level every day (UTC), worth 4 stars.'), el('div', { className: 'grid' }, card(Object.assign(GD.daily(), { difficulty: 'Normal' }), 'daily'))); },
    faces() {
      screen('Difficulty Faces', el('div', { className: 'faces big' }, ...Object.keys(GD.DIFFS).map(d => el('div', { className: 'face' }, badge(d, 110), el('b', {}, d === 'N/A' ? 'N/A (unrated)' : d)))),
        el('p', {}, 'Unrated levels give 0 stars. Rated levels add their stars to your total the first time you beat them.'));
    },
    rewards() {
      const r = S.data.reward, chest = canvas(180, 150, g => {
        g.strokeStyle = '#0b0620'; g.lineWidth = 7; g.lineJoin = 'round';
        const box = (x, y, w, h, c, rr) => { g.beginPath(); g.roundRect(x, y, w, h, rr); g.fillStyle = c; g.fill(); g.stroke(); };
        box(20, 25, 140, 55, '#c0742b', [40, 40, 4, 4]); box(20, 75, 140, 60, '#9a5a1e', 6); box(78, 62, 24, 34, '#ffd93b', 5);
      }, S.rewardReady ? 'chest ready' : 'chest');
      screen('Daily Reward', chest, el('p', {}, `Streak: ${r.streak} day(s). Each day in a row adds 25 orbs, up to 250.`),
        S.rewardReady ? btn('Open chest', () => { const n = S.claimReward(); GD.audio.sfx('reward'); toast(`+${n} orbs!`); S.newAchievements().forEach(a => toast('Achievement: ' + a)); show('rewards'); }, 'go big') : el('p', {}, 'Come back tomorrow (resets at midnight UTC).'));
    },
    news() {
      const list = el('div', { className: 'newslist' }, el('p', {}, 'Loading…'));
      const title = el('input', { placeholder: 'Headline', maxLength: 80 }), body = el('textarea', { placeholder: 'What happened?', rows: 3, maxLength: 2000 });
      const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm' });
      const form = S.isOwner ? el('div', { className: 'card' }, el('h3', {}, '👑 Post news'), title, body, el('p', {}, 'Image or video (PNG, JPG, GIF, WEBP, MP4, WEBM, max 15 MB)'), file,
        btn('Publish', () => attempt(() => uploadNews(title.value, body.value, file.files[0]), () => show('news')), 'go')) : null;
      screen('News', ...(form ? [form] : []), list);
      attempt(async () => {
        const { news } = await S.api('news');
        list.replaceChildren(...(news.length ? news.map(n => {
          const media = n.type ? el(n.type.startsWith('video/') ? 'video' : 'img', { controls: true, className: 'media' }) : null;
          if (media) loadMedia(n.id, media);
          return el('article', { className: 'card' }, el('h3', {}, n.title), el('small', {}, new Date(n.created).toLocaleDateString()), el('p', {}, n.body),
            media,
            S.isOwner ? btn('Delete', () => confirm('Delete this post?') && attempt(() => S.api('news/' + n.id, null, 'DELETE'), () => show('news')), 'red') : null);
        }) : [el('p', {}, 'No news yet.')]));
      });
    },
    create() {
      const list = S.data.myLevels.map(l => {
        const c = card(l, 'create');
        c.lastChild.append(btn('Edit', () => { hide(); GD.editor.open(l); }, 'gold'), btn('Delete', () => {
          if (!confirm(`Delete "${l.name}"?`)) return;
          S.data.myLevels = S.data.myLevels.filter(x => x !== l); S.save(); show('create');
        }, 'red'));
        return c;
      });
      screen('My Levels', el('div', { className: 'row' }, btn('+ New level', () => { hide(); GD.editor.open(); }, 'go big')),
        list.length ? el('div', { className: 'grid' }, ...list) : el('p', {}, 'No levels yet. Make one!'));
    },
    shop() {
      const d = S.data;
      const need = item => (item.need ? Object.entries(item.need).map(([k, v]) => `${v} ${k}`).join() : '');
      const cell = (item, selected, pick, art) => {
        const owned = S.owns(item);
        const b = btn('', () => {
          if (!S.buy(item)) { GD.audio.sfx('deny'); return toast(S.unlocked(item) ? 'Not enough orbs' : `Needs ${need(item)}`); }
          pick(); d.icon.skins = d.skins; S.save(); show('shop');
        }, 'cell' + (selected ? ' on' : '') + (owned ? '' : ' locked'));
        if (art) b.append(art); else b.style.background = item.value;
        if (!owned) b.append(el('small', {}, S.unlocked(item) ? `◉${item.cost}` : need(item)));
        return b;
      };
      const tabs = el('div', { className: 'tabs' }, ...GD.MODES.map(m => { const b = btn('', () => { shopMode = m; show('shop'); }, m === shopMode ? 'on' : ''); b.append(icon(m, 44), el('small', {}, m)); return b; }));
      const skins = Array.from({ length: GD.SKINS_PER_MODE }, (_, n) => cell(S.skin(shopMode, n), (d.skins[shopMode] || 0) === n, () => { d.skins[shopMode] = n; }, icon(shopMode, 48, n)));
      const colors = (title, key) => el('div', {}, el('h3', {}, title), el('div', { className: 'row' }, ...S.shop.map(i => cell(i, d.icon[key] === i.value, () => { d.icon[key] = i.value; }))));
      paint('#4a4f5c'); screen('Icon Kit', icon(shopMode, 120), el('p', {}, `${GD.SKINS_PER_MODE * GD.MODES.length} skins. Earn orbs from new bests and daily rewards.`), tabs,
        el('div', { className: 'row skins' }, ...skins), colors('Main color', 'primary'), colors('Trim color', 'secondary'));
    },
    awards() {
      S.newAchievements();
      const got = S.data.achievements.length;
      screen('Trophies', el('p', {}, `${got} / ${S.achievements.length} unlocked · Attempts ${S.data.attempts} · Jumps ${S.data.jumps}`), el('div', { className: 'grid' }, ...S.achievements.map(([id, name, desc]) => {
        const on = S.data.achievements.includes(id);
        return el('div', { className: 'card trophy' + (on ? '' : ' locked') }, el('i', {}, on ? '🏆' : '🔒'), el('h3', {}, name), el('p', {}, desc));
      })));
    },
    account() {
      const t = S.totals();
      const tally = el('div', { className: 'tally' }, ...[['★', t.stars, 'Stars'], ['☾', t.moons, 'Moons'], ['●', t.coins, 'Coins'], ['◉', S.data.orbs, 'Orbs']].map(([m, v, l]) => el('div', {}, el('b', {}, `${m} ${v}`), el('small', {}, l))));
      const field = (placeholder, type, autocomplete) => el('input', { placeholder, type: type || 'text', autocomplete: autocomplete || 'off' });
      let card;
      if (S.token) {
        const old = field('Current password', 'password'), pass = field('New password', 'password');
        card = el('div', { className: 'card' }, el('h3', {}, `Signed in as ${crown(S.token.name, S.isOwner)}`), el('div', { className: 'row' },
          btn('Upload save', () => attempt(() => S.cloudSave(), () => toast('Saved to cloud')), 'go'),
          btn('Download save', () => confirm('Replace progress on this device with the cloud save?') && attempt(() => S.cloudLoad(), () => show('account')), 'blue'),
          btn('Log out', () => { S.onlineLogout(); show('account'); }, 'red')),
          old, pass, btn('Change password', () => attempt(() => S.changePassword(old.value, pass.value), () => { toast('Password changed'); show('account'); }), 'blue'));
      } else {
        const name = field('Username', 'text', 'username'), pass = field('Password', 'password', 'current-password');
        const go = kind => attempt(() => S.onlineAuth(kind, name.value.trim(), pass.value), () => { toast('Welcome!'); show('account'); });
        card = el('div', { className: 'card' }, el('h3', {}, 'Your account'), el('p', {}, 'Cloud save, publishing, likes and comments.'), name, pass,
          el('div', { className: 'row' }, btn('Log in', () => go('login'), 'go'), btn('Register', () => go('register'), 'blue')));
      }
      screen('Profile', icon('cube', 110), tally, el('div', { className: 'grid' }, card));
    },
    online() {
      const box = el('input', { placeholder: 'Enter a level name or creator', value: filters.q || '' });
      const go = tab => { filters = { tab, q: box.value, diff: filters.diff, length: filters.length }; show('results'); };
      box.onkeydown = e => { if (e.key === 'Enter') go('recent'); };
      const quick = (label, name, tab) => { const b = btn('', () => go(tab), 'go quick'); b.append(GD.glyph(name, 34), el('span', {}, label)); return b; };
      const faces = ['N/A', 'Auto', 'Easy', 'Normal', 'Hard', 'Harder', 'Insane', 'Demon'];
      const pick = (key, value) => { filters[key] = filters[key] === value ? '' : value; filters.q = box.value; show('online'); };
      screen('Search', el('div', { className: 'row searchbar' }, box, square('', 'search', () => go('recent'), 'go mini', 34), square('', 'person', () => { filters = { tab: 'users', q: box.value }; show('results'); }, 'blue mini', 34)),
        el('h3', {}, 'Quick Search'),
        el('div', { className: 'quickgrid' }, quick('Downloads', 'down', 'downloads'), quick('Most Liked', 'heart', 'popular'), quick('Trending', 'fire', 'trending'), quick('Recent', 'clock', 'recent'), quick('Awarded', 'star', 'awarded'), quick('Creators', 'person', 'users')),
        el('h3', {}, 'Filters'),
        el('div', { className: 'strip' }, ...faces.map(d => { const b = btn('', () => pick('diff', d), 'filter' + (filters.diff === d ? ' on' : '')); b.append(badge(d, 46), el('small', {}, d)); return b; })),
        el('div', { className: 'strip' }, ...['Tiny', 'Short', 'Medium', 'Long', 'XL'].map(n => btn(n, () => pick('length', n), 'filter text' + (filters.length === n ? ' on' : '')))));
      paint('#1146c8');
    },
    results() {
      const { tab, q = '', diff, length, by } = filters;
      const list = el('div', { className: 'list' }, el('p', {}, 'Loading…'));
      const titles = { downloads: 'Most Downloaded', popular: 'Most Liked', trending: 'Trending', recent: 'Recent', awarded: 'Awarded', users: 'Creators' };
      screen(by ? 'My Online Levels' : titles[tab] || 'Results', list);
      menu.querySelector('.head button').onclick = () => show('online');
      paint('#1146c8');
      attempt(async () => {
        if (tab === 'users') {
          const { users } = await S.api('users?q=' + encodeURIComponent(q));
          list.replaceChildren(...(users.length ? users.map(u => el('div', { className: 'listrow' }, el('div', { className: 'meta' }, el('h3', {}, crown(u.name, u.owner)), el('p', {}, `${u.levels} levels · ${u.awarded} awarded`)), btn('View', () => profile(u.name), 'go'))) : [el('p', {}, 'No creators found.')]));
        } else {
          const query = new URLSearchParams(Object.entries({ tab, q, diff, length, by }).filter(([, v]) => v));
          const { levels } = await S.api('levels?' + query);
          list.replaceChildren(...(levels.length ? levels.map(i => onlineRow(i, () => show('results'))) : [el('p', {}, 'No levels found.')]));
        }
      });
    },
    versions() { screen('Versions', el('p', {}, 'Icons: game-icons.net (Lorc, Delapouite and others), CC BY 3.0. Sounds: Kenney. Font: Lilita One.'), ...CHANGELOG.map(([v, text]) => el('div', { className: 'card' }, el('h3', {}, 'v' + v), el('p', {}, text)))); },
    settings() {
      const s = S.data.settings;
      const opt = (label, key, type) => {
        const i = el('input', type === 'range' ? { type, min: 0, max: 1, step: 0.05, value: s[key] } : { type, checked: s[key] });
        i.oninput = () => { s[key] = type === 'range' ? +i.value : i.checked; S.save(); };
        i.onchange = () => GD.audio.sfx('coin');
        return el('label', {}, label, i);
      };
      screen('Options', opt('Music volume', 'volume', 'range'), opt('Sound effects', 'sfx', 'range'), opt('Ghost of your best run', 'ghost', 'checkbox'), opt('Show hitboxes', 'hitboxes', 'checkbox'));
    },
  };
  function show(name) { GD.game.stop(); hideOverlay(); current = name; menu.classList.remove('scenery'); menu.dataset.screen = name; paint('#1f56d6'); screens[name](); menu.scrollTop = 0; }
  addEventListener('keydown', e => {
    if (menu.hidden || current !== 'levels' || !over.hidden) return;
    const d = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
    if (d) { levelIndex += d; show('levels'); }
  });
  let hovered = null;
  addEventListener('pointerover', e => {
    const b = e.target.closest?.('button');
    if (b && b !== hovered && e.pointerType === 'mouse') GD.audio.sfx('hover');
    hovered = b;
  });

  GD.ui = { el, btn, badge, songDialog, toast, overlay, hideOverlay, show, hide, VERSION };
  document.getElementById('pause').onclick = () => GD.game.pause();
  document.getElementById('cp').onclick = () => GD.game.checkpoint();
  show('home');
  const TIPS = ['Hold jump to bounce again the moment you land.', 'Tap a ring while you touch it to jump in mid-air.', 'Coins are always optional. Look for rings floating over safe ground.',
    'Practice mode: Z drops a checkpoint, X removes it.', 'The robot jumps higher the longer you hold.', 'One chevron pointing back slows you down. Four pointing forward is the fastest.',
    'The spider snaps to the other side. Check what is above you first.', 'Pop the icons on the main menu.'];
  const tip = document.getElementById('tip');
  let shown = Math.floor(Math.random() * TIPS.length);
  const nextTip = () => { if (tip) tip.textContent = 'Tip: ' + TIPS[shown++ % TIPS.length]; };
  nextTip();
  // Keep the loading screen up until the font is ready and there has been time to read a tip.
  Promise.all([document.fonts.load('20px Lilita').catch(() => {}), new Promise(r => setTimeout(r, 3000))]).then(() => {
    show('home');
    const l = document.getElementById('loading');
    l.classList.add('done'); setTimeout(() => l.remove(), 500);
  });
  // Refresh the signed-in account (name and owner status) from the server.
  if (S.token) S.api('me').catch(e => { if (/Log in/.test(e.message)) { S.onlineLogout(); show(current); } });
})();
