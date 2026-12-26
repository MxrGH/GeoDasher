import assert from 'node:assert';
import { createServer } from '../server/server.js';

const server = createServer({ dbFile: ':memory:', ownerKey: 'test-owner-key' });
server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, body, token, method) => {
    const r = await fetch(base + '/api/' + p, { method: method || (body ? 'POST' : 'GET'), body: body && JSON.stringify(body), headers: token ? { Authorization: 'Bearer ' + token } : {} });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  try {
    const password = 'secret123';
    assert.strictEqual((await call('register', { name: 'MxrMC', password })).status, 403, 'name is reserved');
    assert.strictEqual((await call('register', { name: 'MxrMC', password, ownerKey: 'guess' })).status, 403);
    const boss = await call('register', { name: 'MxrMC', password, ownerKey: 'test-owner-key' });
    assert.ok(boss.owner);
    const fan = await call('register', { name: 'fan', password });
    assert.strictEqual(fan.owner, false);
    assert.strictEqual((await call('login', { name: 'fan', password: 'wrong-pass' })).status, 401);
    await call('save', { save: { orbs: 5 } }, fan.token);
    assert.strictEqual((await call('save', null, fan.token)).save.orbs, 5);

    const level = { name: 'T', song: 500476, objects: [{ t: 'spike', x: 3, y: 0 }, { t: '<script>', x: 1, y: 1 }] };
    const { id } = await call('levels', { level }, fan.token);
    assert.strictEqual((await call('levels/' + id)).level.objects.length, 1);
    assert.strictEqual((await call(`levels/${id}/rate`, { stars: 5 }, fan.token)).status, 403, 'only the owner rates');
    assert.strictEqual((await call(`levels/${id}/rate`, { stars: 5 })).status, 401);
    assert.ok((await call(`levels/${id}/rate`, { stars: 5, difficulty: 'Hard' }, boss.token)).ok);
    const listed = (await call('levels?rated=1')).levels[0];
    assert.deepStrictEqual([listed.stars, listed.difficulty, listed.song], [5, 'Hard', 500476]);

    await call(`levels/${id}/comments`, { text: 'nice' }, boss.token);
    const [comment] = (await call(`levels/${id}/comments`)).comments;
    assert.deepStrictEqual([comment.text, comment.owner], ['nice', 1]);
    assert.strictEqual((await call('comments/' + comment.id, null, fan.token, 'DELETE')).status, 403);
    await call(`levels/${id}/like`, {}, boss.token);
    await call(`levels/${id}/score`, { time: 12.5 }, fan.token);
    await call(`levels/${id}/score`, { time: 20 }, fan.token);
    assert.strictEqual((await call('levels/' + id)).scores[0].time, 12.5);
    assert.strictEqual((await call('levels?tab=awarded')).levels.length, 1);
    assert.strictEqual((await call('levels?diff=Hard&length=Tiny&by=fan&tab=trending')).levels.length, 1);
    assert.strictEqual((await call('levels?diff=Demon')).levels.length, 0);
    assert.strictEqual((await call('levels?length=XL')).levels.length, 0);
    assert.strictEqual((await call('users?q=fa')).users[0].name, 'fan');
    assert.strictEqual((await call('users/fan')).levels.length, 1);
    const updated = await call('levels', { level, update: id }, fan.token);
    assert.deepStrictEqual([updated.id, updated.version], [id, 2]);
    assert.strictEqual((await call('levels?tab=awarded')).levels.length, 0, 'updates need a new rating');
    await call(`levels/${id}/score`, { time: 12.5 }, fan.token);
    assert.strictEqual((await call('news', { title: 'x' }, fan.token)).status, 403, 'only the owner posts news');
    assert.strictEqual((await call('news', { title: 'x', type: 'text/html' }, boss.token)).status, 400);
    const post = await call('news', { title: 'Hi', body: 'b', type: 'image/png' }, boss.token);
    await call(`news/${post.id}/chunk`, { seq: 0, data: Buffer.from('abc').toString('base64') }, boss.token);
    await call(`news/${post.id}/chunk`, { seq: 1, data: Buffer.from('def').toString('base64'), last: true }, boss.token);
    const media = await fetch(`${base}/api/news/${post.id}/media`);
    assert.strictEqual(await media.text(), 'abcdef');
    assert.strictEqual(media.headers.get('content-type'), 'image/png');
    assert.ok((await call('levels/' + id, null, boss.token, 'DELETE')).ok);
    assert.strictEqual((await call('levels/' + id)).status, 404);
    for (const p of ['/server/server.js', '/server/data.sqlite', '/cloud/api.js']) assert.strictEqual((await fetch(base + p)).status, 404);
    console.log('PASS server tests');
  } catch (e) { console.error(e); process.exitCode = 1; }
  server.close();
});
