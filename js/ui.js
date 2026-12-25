(function () {
  const GD = window.GD, S = GD.store;
  const menu = document.getElementById('menu'), over = document.getElementById('overlay');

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
  const attempt = async (fn, done) => { try { await fn(); done?.(); } catch (e) { toast(e.message); } };

  function overlay(title, lines, buttons) {
    over.replaceChildren(el('div', { className: 'panel' }, el('h2', {}, title), ...lines.map(l => (typeof l === 'string' ? el('p', {}, l) : l)),
      el('div', { className: 'row' }, ...buttons.map(([t, f]) => btn(t, f)))));
    over.hidden = false;
    document.activeElement?.blur();
  }
  const hideOverlay = () => { over.hidden = true; over.replaceChildren(); };

  function stats() {
    const t = S.totals();
    return el('div', { className: 'stats' }, `👤 ${S.name}`, el('span', {}, `★ ${t.stars}`), el('span', {}, `☾ ${t.moons}`),
      el('span', {}, `🪙 ${t.coins}`), el('span', {}, `◉ ${S.data.orbs}`));
  }
  function screen(title, ...content) {
    GD.editor.close();
    menu.hidden = false;
    menu.replaceChildren(stats(), el('div', { className: 'panel wide' }, el('div', { className: 'row between' }, el('h2', {}, title), btn('← Menu', () => show('home'))), ...content));
  }
  const hide = () => { menu.hidden = true; hideOverlay(); };

  function play(level, back, practice) { hide(); GD.game.start(level, { practice, onExit: () => show(back) }); }

  function card(level, back) {
    const p = S.data.progress[level.id] || { best: 0, practice: 0, coins: [] };
    const coins = level.objects.filter(o => o.t === 'coin').length;
    const c = el('div', { className: 'card' },
      el('h3', {}, level.name),
      el('p', {}, level.official ? `${level.difficulty} · ${level.stars}${level.platformer ? ' ☾' : ' ★'}` : `by ${level.author || S.name}${level.platformer ? ' · platformer' : ''}`),
      el('p', {}, `Coins ${'●'.repeat(Math.min(p.coins.length, coins))}${'○'.repeat(Math.max(0, coins - p.coins.length))}${p.time ? ` · best ${p.time.toFixed(2)}s` : ''}`),
      el('div', { className: 'bar' }, el('i', { style: `width:${p.best}%` })),
      el('p', {}, `Normal ${p.best}% · Practice ${p.practice}%`),
      el('div', { className: 'row' }, btn('▶ Play', () => play(level, back), 'go'), btn('Practice', () => play(level, back, true))));
    c.style.borderColor = `hsl(${level.color},90%,65%)`;
    return c;
  }

  const screens = {
    home() {
      menu.hidden = false;
      menu.replaceChildren(stats(), el('h1', {}, 'GEO', el('b', {}, 'DASHER')),
        el('div', { className: 'grid home' },
          btn('▶ Levels', () => show('levels'), 'go big'), btn('☾ Platformer', () => show('moons'), 'big'), btn('📅 Daily', () => show('daily'), 'big'),
          btn('✏ Create', () => show('create'), 'big'), btn('🌐 Online', () => show('online'), 'big'), btn('🎨 Icon shop', () => show('shop'), 'big'),
          btn('🏆 Achievements', () => show('awards'), 'big'), btn('👤 Account', () => show('account'), 'big'), btn('⚙ Settings', () => show('settings'), 'big')),
        el('p', { className: 'hint' }, 'Space / click / tap to jump. Hold to keep jumping. Esc to pause.'));
    },
    levels() { screen('Levels', el('div', { className: 'grid' }, ...GD.levels.filter(l => !l.platformer).map(l => card(l, 'levels')))); },
    moons() { screen('Platformer levels', el('p', {}, 'Move with A/D or arrows, jump with Space. Earn moons.'), el('div', { className: 'grid' }, ...GD.levels.filter(l => l.platformer).map(l => card(l, 'moons')))); },
    daily() { screen('Daily level', el('p', {}, 'A new level every day (UTC), worth 4 stars.'), el('div', { className: 'grid' }, card(GD.daily(), 'daily'))); },
    create() {
      const list = S.data.myLevels.map(l => {
        const c = card(l, 'create');
        c.lastChild.append(btn('Edit', () => { hide(); GD.editor.open(l); }), btn('Delete', () => {
          if (!confirm(`Delete "${l.name}"?`)) return;
          S.data.myLevels = S.data.myLevels.filter(x => x !== l); S.save(); show('create');
        }));
        return c;
      });
      screen('My levels', el('div', { className: 'row' }, btn('+ New level', () => { hide(); GD.editor.open(); }, 'go')),
        list.length ? el('div', { className: 'grid' }, ...list) : el('p', {}, 'No levels yet. Make one!'));
    },
    shop() {
      const d = S.data, preview = el('canvas', { width: 120, height: 120 });
      GD.drawPlayer(preview.getContext('2d'), 60, 60, 80, 'cube', 0, 1, d.icon);
      const row = (title, kind, key) => el('div', {}, el('h3', {}, title), el('div', { className: 'row' }, ...S.shop.filter(i => i.kind === kind).map(item => {
        const owned = d.owned.includes(item.id);
        const need = item.need ? Object.entries(item.need).map(([k, v]) => `${v} ${k}`).join() : '';
        const b = btn(owned ? (d.icon[key] === item.value ? '✔' : ' ') : !S.unlocked(item) ? `🔒 ${need}` : `◉ ${item.cost}`, () => {
          if (!S.buy(item)) return toast(S.unlocked(item) ? 'Not enough orbs' : `Needs ${need}`);
          d.icon[key] = item.value; S.save(); show('shop');
        }, 'swatch');
        if (kind === 'color') b.style.background = item.value; else b.prepend(['Classic ', 'Visor ', 'Cyclops '][item.value]);
        return b;
      })));
      screen('Icon shop', el('p', {}, 'Earn orbs (◉) by setting new bests.'), preview, row('Main color', 'color', 'primary'), row('Accent color', 'color', 'secondary'), row('Face', 'face', 'face'));
    },
    awards() {
      S.newAchievements();
      screen('Achievements', el('div', { className: 'grid' }, ...S.achievements.map(([id, name, desc]) =>
        el('div', { className: 'card' + (S.data.achievements.includes(id) ? '' : ' locked') }, el('h3', {}, name), el('p', {}, desc)))),
        el('p', {}, `Attempts: ${S.data.attempts} · Jumps: ${S.data.jumps}`));
    },
    account() {
      const form = (title, note, onLogin, onRegister) => {
        const name = el('input', { placeholder: 'Username', autocomplete: 'username' }), pass = el('input', { type: 'password', placeholder: 'Password' });
        const go = fn => attempt(() => fn(name.value.trim(), pass.value), () => { toast('Welcome!'); show('account'); });
        return el('div', { className: 'card' }, el('h3', {}, title), el('p', {}, note), name, pass, el('div', { className: 'row' }, btn('Log in', () => go(onLogin)), btn('Register', () => go(onRegister))));
      };
      const local = S.user
        ? el('div', { className: 'card' }, el('h3', {}, 'Device profile'), el('p', {}, `Signed in as ${S.name}`), btn('Log out', () => { S.logout(); show('account'); }))
        : form('Device profile', 'Separate progress per player, stored in this browser.', (n, p) => S.login(n, p), (n, p) => S.register(n, p));
      const online = S.token
        ? el('div', { className: 'card' }, el('h3', {}, 'Online account'), el('p', {}, `Signed in as ${S.token.name}`), el('div', { className: 'row' },
          btn('Upload save', () => attempt(() => S.cloudSave(), () => toast('Saved to cloud'))),
          btn('Download save', () => confirm('Replace progress on this device with the cloud save?') && attempt(() => S.cloudLoad(), () => show('account'))),
          btn('Log out', () => { S.onlineLogout(); show('account'); })))
        : form('Online account', 'Cloud save and publishing. Needs the GeoDasher server.', (n, p) => S.onlineAuth('login', n, p), (n, p) => S.onlineAuth('register', n, p));
      screen('Account', el('div', { className: 'grid' }, local, online));
    },
    online() {
      const list = el('div', { className: 'grid' }), search = el('input', { placeholder: 'Search levels or creators' });
      const load = () => attempt(async () => {
        const { levels } = await S.api('levels?q=' + encodeURIComponent(search.value));
        list.replaceChildren(...levels.map(info => el('div', { className: 'card' }, el('h3', {}, info.name), el('p', {}, `by ${info.author} · ♥ ${info.likes} · ⬇ ${info.downloads}`),
          el('div', { className: 'row' },
            btn('▶ Play', () => attempt(async () => {
              const r = await S.api('levels/' + info.id);
              play(Object.assign(GD.sanitize(r.level), { id: 'online-' + info.id, onlineId: info.id }), 'online');
            }), 'go'),
            btn('♥ Like', () => attempt(() => S.api('like', { level: info.id }), load)),
            btn('Times', () => attempt(async () => {
              const r = await S.api('levels/' + info.id);
              overlay('Fastest clears', r.scores.length ? r.scores.map((s, i) => `${i + 1}. ${s.name}: ${s.time.toFixed(2)}s`) : ['No clears yet'], [['Close', hideOverlay]]);
            }))))));
        if (!levels.length) list.replaceChildren(el('p', {}, 'No levels found.'));
      });
      search.onchange = load;
      screen('Online levels', el('div', { className: 'row' }, search, btn('Search', load)), list);
      load();
    },
    settings() {
      const s = S.data.settings;
      const opt = (label, key, type) => {
        const i = el('input', type === 'range' ? { type, min: 0, max: 1, step: 0.05, value: s[key] } : { type, checked: s[key] });
        i.oninput = () => { s[key] = type === 'range' ? +i.value : i.checked; S.save(); };
        return el('label', {}, label, i);
      };
      const server = el('input', { value: S.data.server, placeholder: 'blank = same address as this page' });
      server.onchange = () => { S.data.server = server.value.trim(); S.onlineLogout(); S.save(); };
      screen('Settings', opt('Volume', 'volume', 'range'), opt('Ghost of your best run', 'ghost', 'checkbox'), opt('Show hitboxes', 'hitboxes', 'checkbox'), el('label', {}, 'Server URL', server));
    },
  };
  function show(name) { GD.game.stop(); hideOverlay(); screens[name](); }

  GD.ui = { el, toast, overlay, hideOverlay, show, hide };
  document.getElementById('pause').onclick = () => GD.game.pause();
  document.getElementById('cp').onclick = () => GD.game.checkpoint();
  show('home');
})();
