const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gd-')), 'db.json');
const server = require('../server/server.js');

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, body, token) => {
    const r = await fetch(base + p, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: token ? { Authorization: 'Bearer ' + token } : {} });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  try {
    const user = { name: 'tester', password: 'secret123' };
    const { json } = await call('/api/register', user);
    assert.ok(json.token);
    assert.strictEqual((await call('/api/register', user)).status, 409);
    assert.strictEqual((await call('/api/login', { ...user, password: 'nope-nope' })).status, 401);
    assert.strictEqual((await call('/api/save', { save: { orbs: 5 } })).status, 401);
    await call('/api/save', { save: { orbs: 5 } }, json.token);
    assert.strictEqual((await call('/api/save', null, json.token)).json.save.orbs, 5);
    const level = { name: 'T', objects: [{ t: 'spike', x: 3, y: 0 }, { t: '<script>', x: 1, y: 1 }] };
    const { id } = (await call('/api/levels', { level }, json.token)).json;
    assert.strictEqual((await call('/api/levels/' + id)).json.level.objects.length, 1);
    await call('/api/score', { level: id, time: 12.5 }, json.token);
    assert.strictEqual((await call('/api/levels/' + id)).json.scores[0].time, 12.5);
    for (const p of ['/server/server.js', '/server/data.json', '/..%2f..%2fetc%2fpasswd']) assert.strictEqual((await call(p)).status, 404);
    console.log('PASS server tests');
  } catch (e) { console.error(e); process.exitCode = 1; }
  server.close();
});
