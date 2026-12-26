// Local / self-hosted server (Node 22.13+). Serves the game and runs the same API as the cloud.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { handle } from '../cloud/api.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');

function openDB(file) {
  const sql = new DatabaseSync(file);
  sql.exec(fs.readFileSync(path.join(ROOT, 'cloud/schema.sql'), 'utf8'));
  // Upgrade databases made by version 1.
  for (const col of ['version INTEGER NOT NULL DEFAULT 1', 'rated_at INTEGER', 'len INTEGER NOT NULL DEFAULT 0']) try { sql.exec('ALTER TABLE levels ADD COLUMN ' + col); } catch { /* already there */ }
  // The small part of Cloudflare D1's interface that the API uses.
  return { prepare: q => ({ bind: (...a) => ({
    first: async () => sql.prepare(q).get(...a) ?? null,
    all: async () => ({ results: sql.prepare(q).all(...a) }),
    run: async () => ({ meta: { last_row_id: Number(sql.prepare(q).run(...a).lastInsertRowid) } }),
  }) }) };
}

export function createServer({ dbFile = process.env.DB_FILE || path.join(HERE, 'data.sqlite'), ownerKey = process.env.OWNER_KEY } = {}) {
  const env = { DB: openDB(dbFile), OWNER_KEY: ownerKey };
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (!url.pathname.startsWith('/api/')) {
        // Only the game's own files are public; the database and server code are not.
        const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        if (!/^(index\.html|js\/[\w-]+\.js|css\/[\w-]+\.(css|woff2))$/.test(rel) || !fs.existsSync(path.join(ROOT, rel))) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(rel)] });
        return res.end(fs.readFileSync(path.join(ROOT, rel)));
      }
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 1e6) return req.destroy(); chunks.push(c); }
      const headers = {};
      if (req.headers.authorization) headers.Authorization = req.headers.authorization;
      headers['CF-Connecting-IP'] = req.socket.remoteAddress;
      const r = await handle(new Request(url, { method: req.method, headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(400); res.end(); }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const port = process.env.PORT || 8080;
  createServer().listen(port, () => console.log(`GeoDasher running at http://localhost:${port}`));
}
