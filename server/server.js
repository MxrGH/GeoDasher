// Optional online server, no dependencies: serves the game, accounts, cloud saves, level sharing and leaderboards.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('../js/engine.js');
require('../js/levels.js');
const GD = globalThis.GD;

const ROOT = path.join(__dirname, '..');
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data.json');
let db = { users: {}, levels: [], tokens: {} };
if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); // fail loudly rather than overwrite a damaged file
const persist = () => { fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db)); fs.renameSync(DB_FILE + '.tmp', DB_FILE); };

const fail = (code, message) => Object.assign(new Error(message), { code });
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const scrypt = (password, salt) => new Promise((ok, no) => crypto.scrypt(password, salt, 32, (e, k) => (e ? no(e) : ok(k))));

const hits = new Map(); // simple per-address rate limit
setInterval(() => hits.clear(), 60000).unref();

async function api(req, url, body) {
  const route = url.pathname.slice(5);
  const uid = db.tokens[sha((req.headers.authorization || '').replace('Bearer ', ''))];
  const me = () => { if (!uid) throw fail(401, 'Log in to your online account first'); return db.users[uid]; };

  if (req.method === 'POST' && (route === 'register' || route === 'login')) {
    const { name, password } = body;
    if (typeof name !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(name)) throw fail(400, 'Name: 3-16 letters, numbers or _');
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) throw fail(400, 'Password needs 6-100 characters');
    const id = '@' + name.toLowerCase(); // prefix avoids clashes with object built-ins
    if (route === 'register') {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = (await scrypt(password, salt)).toString('hex');
      if (db.users[id]) throw fail(409, 'Name taken');
      db.users[id] = { name, salt, hash, save: null };
    } else {
      const u = db.users[id];
      if (!u || !crypto.timingSafeEqual(await scrypt(password, u.salt), Buffer.from(u.hash, 'hex'))) throw fail(401, 'Wrong name or password');
    }
    const token = crypto.randomBytes(32).toString('hex');
    db.tokens[sha(token)] = id; persist();
    return { token, name: db.users[id].name };
  }
  if (route === 'save') {
    const u = me();
    if (req.method === 'POST') { u.save = body.save || null; persist(); return { ok: true }; }
    return { save: u.save };
  }
  if (route === 'levels' && req.method === 'GET') {
    const q = (url.searchParams.get('q') || '').toLowerCase();
    return { levels: db.levels.filter(l => (l.level.name + ' ' + l.author).toLowerCase().includes(q))
      .sort((a, b) => b.likes.length - a.likes.length || b.id - a.id).slice(0, 60)
      .map(l => ({ id: l.id, name: l.level.name, author: l.author, likes: l.likes.length, downloads: l.downloads })) };
  }
  if (route === 'levels' && req.method === 'POST') {
    const u = me();
    let level;
    try { level = GD.sanitize(body.level); } catch { throw fail(400, 'Invalid level'); }
    level.author = u.name;
    if (db.levels.filter(l => l.owner === uid).length >= 50) throw fail(400, 'Level limit reached');
    const id = db.levels.reduce((m, l) => Math.max(m, l.id), 0) + 1;
    db.levels.push({ id, owner: uid, author: u.name, level, likes: [], downloads: 0, scores: {} }); persist();
    return { id };
  }
  const find = id => db.levels.find(l => l.id === +id) || (() => { throw fail(404, 'Level not found'); })();
  if (route.startsWith('levels/') && req.method === 'GET') {
    const l = find(route.slice(7));
    l.downloads++; persist();
    return { level: l.level, scores: Object.values(l.scores).sort((a, b) => a.time - b.time).slice(0, 10) };
  }
  if (route === 'like' && req.method === 'POST') {
    me(); const l = find(body.level);
    if (!l.likes.includes(uid)) l.likes.push(uid);
    persist(); return { ok: true };
  }
  if (route === 'score' && req.method === 'POST') {
    // Times are reported by the client, so treat this leaderboard as friendly, not cheat-proof.
    const u = me(), l = find(body.level), time = +body.time;
    if (!(time > 0.5 && time < 3600)) throw fail(400, 'Invalid time');
    if (!l.scores[uid] || time < l.scores[uid].time) l.scores[uid] = { name: u.name, time };
    persist(); return { ok: true };
  }
  throw fail(404, 'Not found');
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return send(400, { error: 'Bad request' }); }

  if (!url.pathname.startsWith('/api/')) {
    // Only the game's own files are public; the database and server code are not.
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!/^(index\.html|js\/[\w-]+\.js|css\/[\w-]+\.css)$/.test(rel)) return send(404, { error: 'Not found' });
    return fs.readFile(path.join(ROOT, rel), (err, file) => {
      if (err) return send(404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': MIME[path.extname(rel)] }); res.end(file);
    });
  }

  // Lets a game hosted elsewhere (e.g. GitHub Pages) use this server; auth is by header, not cookies.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (req.method === 'POST') {
    const ip = req.socket.remoteAddress;
    hits.set(ip, (hits.get(ip) || 0) + 1);
    if (hits.get(ip) > 60) return send(429, { error: 'Slow down' });
  }
  const chunks = []; let size = 0;
  req.on('data', d => { size += d.length; if (size > 1e6) req.destroy(); else chunks.push(d); });
  req.on('end', async () => {
    try {
      let body = {};
      if (size) { try { body = JSON.parse(Buffer.concat(chunks)) || {}; } catch { throw fail(400, 'Bad JSON'); } }
      send(200, await api(req, url, body));
    } catch (e) {
      if (!e.code || typeof e.code !== 'number') console.error(e);
      send(typeof e.code === 'number' ? e.code : 500, { error: typeof e.code === 'number' ? e.message : 'Server error' });
    }
  });
});

if (require.main === module) {
  const port = process.env.PORT || 8080;
  server.listen(port, () => console.log(`GeoDasher running at http://localhost:${port}`));
}
module.exports = server;
