// GeoDasher API. The same code runs on Cloudflare Workers (D1) and locally (server/server.js).
import '../js/engine.js';
import '../js/levels.js';
const GD = globalThis.GD;

const RESERVED = ['mxr', 'mxrmc', 'mxrgh']; // only the holder of OWNER_KEY can register these
const DIFFICULTIES = ['Auto', 'Easy', 'Normal', 'Hard', 'Harder', 'Insane', 'Easy Demon', 'Medium Demon', 'Demon', 'Insane Demon', 'Extreme Demon'];
const MEDIA = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm'];
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' };

class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));

const hits = new Map(); // best-effort brute-force brake (per server instance)
function throttle(ip) {
  const minute = Math.floor(Date.now() / 60000);
  const h = hits.get(ip);
  if (!h || h.minute !== minute) hits.set(ip, { minute, n: 1 });
  else if (++h.n > 40) throw new Fail(429, 'Slow down');
  if (hits.size > 5000) hits.clear();
}

async function route(req, env, url) {
  const db = env.DB, method = req.method, parts = url.pathname.slice(5).split('/');
  const one = (sql, ...a) => db.prepare(sql).bind(...a).first();
  const all = async (sql, ...a) => (await db.prepare(sql).bind(...a).all()).results;
  const run = (sql, ...a) => db.prepare(sql).bind(...a).run();

  const bearer = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const user = bearer ? await one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ?', await sha(bearer)) : null;
  const me = () => { if (!user) throw new Fail(401, 'Log in to your online account first'); return user; };
  const owner = () => { if (!me().owner) throw new Fail(403, 'Only the owner can do that'); return user; };

  let body = {};
  if (method === 'POST') {
    throttle(req.headers.get('CF-Connecting-IP') || 'local');
    const text = await req.text();
    if (text.length > 900000) throw new Fail(413, 'Too large');
    try { body = JSON.parse(text || '{}') || {}; } catch { throw new Fail(400, 'Bad JSON'); }
  }
  const [head, id, sub] = parts;
  const starsOf = async uid => (await one('SELECT save FROM users WHERE id = ?', uid))?.save;

  if (head === 'users' && method === 'GET') {
    if (!id) {
      const q = '%' + (url.searchParams.get('q') || '').slice(0, 16).replace(/[%_]/g, '') + '%';
      return { users: await all(`SELECT u.name, u.owner, COUNT(l.id) AS levels, COALESCE(SUM(l.stars > 0), 0) AS awarded
        FROM users u LEFT JOIN levels l ON l.user = u.id WHERE u.name LIKE ? GROUP BY u.id ORDER BY awarded DESC, levels DESC, u.id LIMIT 60`, q) };
    }
    const u = await one('SELECT id, name, owner FROM users WHERE lower = ?', id.toLowerCase());
    if (!u) throw new Fail(404, 'User not found');
    let stats = null;
    try { stats = JSON.parse(await starsOf(u.id))?.stats || null; } catch { /* no cloud save */ }
    const levels = await all('SELECT id, name, stars, difficulty, platformer FROM levels WHERE user = ? ORDER BY id DESC LIMIT 30', u.id);
    return { name: u.name, owner: u.owner, stats, levels };
  }

  if (head === 'news') {
    if (!id && method === 'GET') return { news: await all('SELECT id, title, body, type, created FROM news WHERE ready = 1 ORDER BY id DESC LIMIT 20') };
    if (!id && method === 'POST') {
      owner();
      const title = String(body.title || '').trim().slice(0, 80), text = String(body.body || '').trim().slice(0, 2000);
      const type = body.type ? String(body.type) : null;
      if (!title) throw new Fail(400, 'News needs a title');
      if (type && !MEDIA.includes(type)) throw new Fail(400, 'Use PNG, JPG, GIF, WEBP, MP4 or WEBM');
      const r = await run('INSERT INTO news (title, body, type, created, ready) VALUES (?, ?, ?, ?, ?)', title, text, type, Date.now(), type ? 0 : 1);
      return { id: r.meta.last_row_id };
    }
    if (sub === 'chunk' && method === 'POST') {
      owner();
      const seq = Number(body.seq);
      if (!Number.isInteger(seq) || seq < 0 || seq >= 40 || typeof body.data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(body.data)) throw new Fail(400, 'Bad upload');
      await run('INSERT OR REPLACE INTO media (news, seq, data) VALUES (?, ?, ?)', +id, seq, body.data);
      if (body.last) await run('UPDATE news SET ready = 1 WHERE id = ?', +id);
      return { ok: true };
    }
    if (!sub && method === 'DELETE') {
      owner();
      await run('DELETE FROM media WHERE news = ?', +id); await run('DELETE FROM news WHERE id = ?', +id);
      return { ok: true };
    }
  }

  if (method === 'POST' && (head === 'register' || head === 'login')) {
    const { name, password, ownerKey } = body;
    if (typeof name !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Fail(400, 'Name: 3-16 letters, numbers or _');
    if (typeof password !== 'string' || password.length < 6 || password.length > 200) throw new Fail(400, 'Password needs 6+ characters');
    const lower = name.toLowerCase();
    let u = await one('SELECT * FROM users WHERE lower = ?', lower);
    if (head === 'register') {
      if (u) throw new Fail(409, 'Name taken');
      const reserved = RESERVED.includes(lower);
      const isOwner = !!env.OWNER_KEY && typeof ownerKey === 'string' && (await sha(ownerKey)) === (await sha(env.OWNER_KEY));
      if (ownerKey && !isOwner) throw new Fail(403, 'Wrong owner key');
      if (reserved && !isOwner) throw new Fail(403, 'That name is reserved for the owner');
      if (isOwner && !reserved) throw new Fail(400, 'The owner name must be one of: ' + RESERVED.join(', '));
      const salt = random();
      await run('INSERT INTO users (name, lower, salt, hash, owner) VALUES (?, ?, ?, ?, ?)', name, lower, salt, await sha(salt + password), isOwner ? 1 : 0);
      u = await one('SELECT * FROM users WHERE lower = ?', lower);
    } else if (!u || (await sha(u.salt + password)) !== u.hash) throw new Fail(401, 'Wrong name or password');
    const token = random();
    await run('INSERT INTO sessions (token, user) VALUES (?, ?)', await sha(token), u.id);
    return { token, name: u.name, owner: !!u.owner };
  }

  if (head === 'save') {
    me();
    if (method === 'POST') { await run('UPDATE users SET save = ? WHERE id = ?', JSON.stringify(body.save ?? null), user.id); return { ok: true }; }
    return { save: JSON.parse(user.save || 'null') };
  }

  if (head === 'levels' && !id) {
    if (method === 'GET') {
      const q = '%' + (url.searchParams.get('q') || '').slice(0, 30).replace(/[%_]/g, '') + '%';
      const tab = url.searchParams.get('tab');
      const rated = url.searchParams.get('rated') || tab === 'awarded' ? 'AND l.stars > 0' : '';
      const order = tab === 'awarded' ? 'l.rated_at DESC, l.id DESC' : tab === 'popular' ? 'likes DESC, l.downloads DESC' : tab === 'downloads' ? 'l.downloads DESC, l.id DESC'
        : tab === 'trending' ? `(SELECT COUNT(*) FROM likes k WHERE k.level = l.id) * 1000000 + l.id DESC` : 'l.id DESC';
      const where = [], args = [q, q];
      const diff = url.searchParams.get('diff');
      if (diff === 'N/A') where.push('l.stars = 0');
      else if (diff === 'Demon') where.push("l.difficulty LIKE '%Demon'");
      else if (DIFFICULTIES.includes(diff)) { where.push('l.difficulty = ?'); args.push(diff); }
      const band = { Tiny: [0, 100], Short: [100, 250], Medium: [250, 500], Long: [500, 1000], XL: [1000, 1e6] }[url.searchParams.get('length')];
      if (band) where.push(`l.len >= ${band[0]} AND l.len < ${band[1]}`);
      if (url.searchParams.get('by')) { where.push('u.lower = ?'); args.push(url.searchParams.get('by').toLowerCase()); }
      const extra = where.map(w => ' AND ' + w).join('');
      const levels = await all(`SELECT l.id, l.name, l.platformer, l.song, l.stars, l.difficulty, l.downloads, l.version, u.name AS author, u.owner AS authorOwner,
        (SELECT COUNT(*) FROM likes k WHERE k.level = l.id) AS likes, (SELECT COUNT(*) FROM comments c WHERE c.level = l.id) AS comments
        FROM levels l JOIN users u ON u.id = l.user WHERE (l.name LIKE ? OR u.name LIKE ?) ${rated}${extra} ORDER BY ${order} LIMIT 60`, ...args);
      return { levels };
    }
    if (method === 'POST') {
      me();
      let level;
      try { level = GD.sanitize(body.level); } catch { throw new Fail(400, 'Invalid level'); }
      level.author = user.name;
      const old = Number(body.update) ? await one('SELECT * FROM levels WHERE id = ? AND user = ?', Number(body.update), user.id) : null;
      if (old) {
        // A changed level is a new version: it loses its rating and old times until reviewed again.
        level.version = old.version + 1;
        await run('UPDATE levels SET name = ?, platformer = ?, song = ?, data = ?, len = ?, version = ?, stars = 0, difficulty = NULL, rated_at = NULL WHERE id = ?',
          level.name, level.platformer ? 1 : 0, level.song, JSON.stringify(level), lengthOf(level), level.version, old.id);
        await run('DELETE FROM scores WHERE level = ?', old.id);
        return { id: old.id, version: level.version };
      }
      if ((await one('SELECT COUNT(*) AS n FROM levels WHERE user = ?', user.id)).n >= 50) throw new Fail(400, 'Level limit reached');
      const r = await run('INSERT INTO levels (user, name, platformer, song, data, len) VALUES (?, ?, ?, ?, ?, ?)', user.id, level.name, level.platformer ? 1 : 0, level.song, JSON.stringify(level), lengthOf(level));
      return { id: r.meta.last_row_id };
    }
  }

  if (head === 'levels' && id) {
    const level = await one('SELECT * FROM levels WHERE id = ?', +id);
    if (!level) throw new Fail(404, 'Level not found');

    if (!sub && method === 'GET') {
      await run('UPDATE levels SET downloads = downloads + 1 WHERE id = ?', level.id);
      const scores = await all('SELECT u.name, u.owner, s.time FROM scores s JOIN users u ON u.id = s.user WHERE s.level = ? ORDER BY s.time LIMIT 10', level.id);
      return { level: JSON.parse(level.data), stars: level.stars, difficulty: level.difficulty, scores };
    }
    if (!sub && method === 'DELETE') {
      me();
      if (level.user !== user.id && !user.owner) throw new Fail(403, 'Not your level');
      for (const table of ['comments', 'likes', 'scores']) await run(`DELETE FROM ${table} WHERE level = ?`, level.id);
      await run('DELETE FROM levels WHERE id = ?', level.id);
      return { ok: true };
    }
    if (sub === 'comments' && method === 'GET')
      return { comments: await all('SELECT c.id, c.text, c.created, u.name, u.owner FROM comments c JOIN users u ON u.id = c.user WHERE c.level = ? ORDER BY c.id DESC LIMIT 50', level.id) };
    if (sub === 'comments' && method === 'POST') {
      me();
      const text = String(body.text || '').trim().slice(0, 200);
      if (!text) throw new Fail(400, 'Write something first');
      const last = await one('SELECT created FROM comments WHERE user = ? ORDER BY id DESC LIMIT 1', user.id);
      if (!user.owner && last && Date.now() - last.created < 10000) throw new Fail(429, 'Wait a few seconds between comments');
      await run('INSERT INTO comments (level, user, text, created) VALUES (?, ?, ?, ?)', level.id, user.id, text, Date.now());
      return { ok: true };
    }
    if (sub === 'like' && method === 'POST') { me(); await run('INSERT OR IGNORE INTO likes (level, user) VALUES (?, ?)', level.id, user.id); return { ok: true }; }
    if (sub === 'score' && method === 'POST') {
      // Reported by the player's game, so this leaderboard is friendly rather than cheat-proof.
      me();
      const time = +body.time;
      if (!(time > 0.5 && time < 3600)) throw new Fail(400, 'Invalid time');
      await run('INSERT INTO scores (level, user, time) VALUES (?, ?, ?) ON CONFLICT(level, user) DO UPDATE SET time = MIN(time, excluded.time)', level.id, user.id, time);
      return { ok: true };
    }
    if (sub === 'rate' && method === 'POST') {
      owner();
      const stars = Number(body.stars);
      if (!Number.isInteger(stars) || stars < 0 || stars > 10) throw new Fail(400, 'Stars must be 0-10');
      const difficulty = stars && DIFFICULTIES.includes(body.difficulty) ? body.difficulty : null;
      await run('UPDATE levels SET stars = ?, difficulty = ?, rated_at = ? WHERE id = ?', stars, difficulty, stars ? Date.now() : null, level.id);
      return { ok: true };
    }
  }

  if (head === 'comments' && id && method === 'DELETE') {
    me();
    const c = await one('SELECT * FROM comments WHERE id = ?', +id);
    if (!c) throw new Fail(404, 'Comment not found');
    if (c.user !== user.id && !user.owner) throw new Fail(403, 'Not your comment');
    await run('DELETE FROM comments WHERE id = ?', c.id);
    return { ok: true };
  }
  throw new Fail(404, 'Not found');
}

const lengthOf = level => Math.round(level.objects.reduce((m, o) => Math.max(m, o.x), 0));

async function serveMedia(db, id) {
  const item = await db.prepare('SELECT type FROM news WHERE id = ? AND ready = 1').bind(id).first();
  if (!item?.type || !MEDIA.includes(item.type)) return new Response('Not found', { status: 404, headers: CORS });
  const { results } = await db.prepare('SELECT data FROM media WHERE news = ? ORDER BY seq').bind(id).all();
  const parts = results.map(r => Uint8Array.from(atob(r.data), c => c.charCodeAt(0)));
  return new Response(new Blob(parts, { type: item.type }), { headers: { 'Content-Type': item.type, 'X-Content-Type-Options': 'nosniff', ...CORS } });
}

export async function handle(req, env) {
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    const media = url.pathname.match(/^\/api\/news\/(\d+)\/media$/);
    if (media && req.method === 'GET') return await serveMedia(env.DB, +media[1]);
    return json(await route(req, env, url));
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Server error' }, 500);
  }
}
export default { fetch: handle };
