// Profiles, progress, shop, achievements and the optional online API.
(function () {
  const GD = window.GD;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

  const fresh = () => ({ progress: {}, orbs: 0, attempts: 0, jumps: 0, myLevels: [], owned: ['c0', 'c1', 'f0', 'f3'],
    icon: { primary: '#4dff88', secondary: '#3bc8ff', face: 0 }, achievements: [], settings: { volume: 0.5, hitboxes: false, ghost: true }, server: '' });
  const clean = l => Object.assign(GD.sanitize(l), { id: String(l.id), verified: !!l.verified });

  const COLORS = ['#4dff88', '#3bc8ff', '#ff6bd6', '#ffd93b', '#ff4d4d', '#b06bff', '#ff7a3b', '#ffffff', '#222233',
    '#00e5c0', '#c6ff3b', '#2f6bff', '#ff2e88', '#8b5a2b', '#9aa0b5', '#ffc9a3'];
  const SHOP = [
    ...COLORS.map((c, i) => ({ id: 'c' + i, kind: 'color', value: c, cost: i < 2 ? 0 : 60 * i, need: i === 7 || i === 8 ? { stars: 12 } : i > 13 ? { coins: 9 } : null })),
    ...Array.from({ length: 20 }, (_, i) => ({ id: 'f' + i, kind: 'face', value: i, cost: i < 4 && i !== 1 && i !== 2 ? 0 : 80 + i * 25,
      need: i === 2 ? { moons: 3 } : i > 17 ? { stars: 30 } : i > 14 ? { stars: 15 } : null })),
  ];

  const store = {
    user: read('gd.session', null),
    data: null,
    accounts: () => read('gd.accounts', {}),
    load() {
      const d = read('gd.save.' + (this.user || 'guest'), {});
      this.data = Object.assign(fresh(), d);
      this.data.owned = [...new Set([...fresh().owned, ...this.data.owned])];
      this.data.settings = Object.assign(fresh().settings, d.settings);
    },
    save() { write('gd.save.' + (this.user || 'guest'), this.data); },
    async hash(password, salt) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
      return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
    },
    check(name, password) {
      if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('Name: 3-16 letters, numbers or _');
      if (password.length < 6) throw new Error('Password needs 6+ characters');
    },
    async register(name, password) {
      this.check(name, password);
      const all = this.accounts(), id = name.toLowerCase();
      if (all[id] || id === 'guest') throw new Error('That name is taken on this device');
      const salt = Array.from(crypto.getRandomValues(new Uint8Array(12))).join('.');
      all[id] = { name, salt, hash: await this.hash(password, salt) };
      write('gd.accounts', all);
      const carry = this.user ? null : this.data; // keep guest progress on first sign-up
      this.user = id; write('gd.session', id); this.load();
      if (carry) { this.data = carry; this.save(); }
    },
    async login(name, password) {
      const id = name.toLowerCase(), a = this.accounts()[id];
      if (!a || (await this.hash(password, a.salt)) !== a.hash) throw new Error('Wrong name or password');
      this.user = id; write('gd.session', id); this.load();
    },
    logout() { this.user = null; write('gd.session', null); this.load(); },
    get name() { return this.user ? this.accounts()[this.user]?.name || this.user : 'Guest'; },

    totals() {
      let stars = 0, moons = 0, coins = 0;
      for (const lv of GD.levels) {
        const p = this.data.progress[lv.id];
        if (!p) continue;
        coins += p.coins.length;
        if (p.best === 100) lv.platformer ? (moons += lv.stars) : (stars += lv.stars);
      }
      // Daily stars persist after the day passes.
      for (const [id, p] of Object.entries(this.data.progress)) if (id.startsWith('daily-') && p.best === 100) stars += 4;
      // Levels rated by the owner.
      for (const p of Object.values(this.data.progress)) if (p.award && p.best === 100) p.award.platformer ? (moons += p.award.stars) : (stars += p.award.stars);
      return { stars, moons, coins };
    },
    record(level, pct, coins, time) {
      const p = this.data.progress[level.id] || (this.data.progress[level.id] = { best: 0, practice: 0, coins: [] });
      if (pct > p.best) { this.data.orbs += Math.round((pct - p.best) * (level.official ? level.stars : 1)); p.best = pct; }
      if (level.onlineId) p.award = level.stars ? { stars: level.stars, platformer: !!level.platformer } : null;
      if (pct === 100) {
        for (const c of coins) if (!p.coins.includes(c)) p.coins.push(c);
        if (time && (!p.time || time < p.time)) p.time = time;
      }
      this.save();
    },

    shop: SHOP,
    get isOwner() { return !!this.token?.owner; },
    owns(item) { return this.isOwner || this.data.owned.includes(item.id); },
    unlocked(item) {
      if (this.isOwner) return true;
      const t = this.totals();
      return !item.need || Object.entries(item.need).every(([k, v]) => t[k] >= v);
    },
    buy(item) {
      if (this.owns(item)) return true;
      if (!this.unlocked(item) || this.data.orbs < item.cost) return false;
      this.data.orbs -= item.cost; this.data.owned.push(item.id); this.save(); return true;
    },

    achievements: [
      ['first', 'First Clear', 'Finish any level', (s, d) => Object.values(d.progress).some(p => p.best === 100)],
      ['stars10', 'Stargazer', 'Earn 10 stars', s => s.stars >= 10],
      ['stars26', 'Constellation', 'Earn 26 stars', s => s.stars >= 26],
      ['moon', 'Moonwalker', 'Earn your first moons', s => s.moons > 0],
      ['coins9', 'Treasure Hunter', 'Collect 9 secret coins', s => s.coins >= 9],
      ['tries', 'Never Give Up', 'Make 100 attempts', (s, d) => d.attempts >= 100],
      ['jumps', 'Bunny', 'Jump 1000 times', (s, d) => d.jumps >= 1000],
      ['maker', 'Architect', 'Save a level in the editor', (s, d) => d.myLevels.length > 0],
    ],
    newAchievements() {
      const s = this.totals();
      const got = this.achievements.filter(a => !this.data.achievements.includes(a[0]) && a[3](s, this.data));
      got.forEach(a => this.data.achievements.push(a[0]));
      if (got.length) this.save();
      return got.map(a => a[1]);
    },

    // ---- online ----
    get token() { return read('gd.token', null); },
    get serverURL() { return (this.data.server || GD.SERVER || '').replace(/\/$/, ''); },
    async api(path, body, method) {
      const res = await fetch(this.serverURL + '/api/' + path, {
        method: method || (body ? 'POST' : 'GET'),
        headers: Object.assign({ 'Content-Type': 'application/json' }, this.token ? { Authorization: 'Bearer ' + this.token.token } : {}),
        body: body ? JSON.stringify(body) : undefined,
      }).catch(() => { throw new Error('No server reachable. Check the Server URL in Settings.'); });
      const json = await res.json().catch(() => { throw new Error('No GeoDasher server at that address'); });
      if (!res.ok) throw new Error(json.error || 'Request failed');
      return json;
    },
    async onlineAuth(kind, name, password, ownerKey) {
      this.check(name, password);
      // Stretch the password here: free cloud servers allow very little CPU time per request.
      const stretched = await this.hash(password, 'geodasher:' + name.toLowerCase());
      const r = await this.api(kind, { name, password: stretched, ownerKey: ownerKey || undefined });
      write('gd.token', { token: r.token, name: r.name, owner: r.owner, server: this.serverURL });
    },
    onlineLogout() { write('gd.token', null); },
    cloudSave() { return this.api('save', { save: this.data }); },
    async cloudLoad() {
      const { save } = await this.api('save');
      if (!save) throw new Error('No cloud save yet');
      const d = Object.assign(fresh(), save, { server: this.data.server });
      d.myLevels = (Array.isArray(d.myLevels) ? d.myLevels : []).map(clean);
      this.data = d; this.save();
    },
  };
  store.load();
  GD.store = store;
})();
