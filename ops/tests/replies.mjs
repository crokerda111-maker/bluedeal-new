import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server.js';

const hooks = registerHooks({ resolve(name, context, next) {
  if (name === 'server-only') return { shortCircuit: true, url: 'data:text/javascript,export{}' };
  if (name === 'next/server') return next('next/server.js', context);
  if (context.parentURL?.includes('/src/') && name.startsWith('.')) {
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } };
    return next(name + '.ts', context);
  }
  return next(name, context);
} });
const route = await import('../../src/app/api/posts/[id]/replies/route.ts');
const { createAdminCookieValue } = await import('../../src/lib/adminAuth.ts');
const { WRITER_SESSION, writerReturnPath } = await import('../../src/lib/memberWrite.ts');
const { deleteOnlinePost, listOnlinePostsByBoard } = await import('../../src/lib/onlinePosts.ts');
hooks.deregister();

// No Redis service or network calls. The optional Lua runner exercises the
// actual scripts emitted by the API, including the order of keys and values.
const runner = fileURLToPath(new URL('replies-lua.py', import.meta.url));
const python = spawnSync('python', ['-X', 'utf8', '-B', '-c', 'import sys, lupa.lua51; print(sys.executable)'], { encoding: 'utf8' });
const withLua = { skip: python.status === 0 ? false : 'Install Python lupa for Lua 5.1 transaction checks' };
const random = () => randomBytes(32).toString('hex');
const origin = 'https://bluedeal.co.kr';
const indexKey = 'bd:replies:index:topic';
const rowsKey = 'bd:replies:items:topic';
const countKey = 'bd:replies:count:topic';
const postKey = 'bd:post:topic';
const post = { boardKey: 'it', id: 'topic', title: '소식', type: 'news', createdAt: new Date().toISOString() };
const limitPrefix = 'bd:replies:limit:';

function fixture(t) {
  const alias = random(), account = random(), token = random();
  const sessionKey = 'bd:member:session:' + createHash('sha256').update(token).digest('hex');
  const cookie = WRITER_SESSION + '=' + token;
  const profile = { alias, nickname: 'Blue테스트' };
  t.mock.property(process, 'env', {
    VERCEL_ENV: 'production', ADMIN_PASSWORD: random(), BLUEDEAL_GOOGLE_MEMBER_LOGIN: '1',
    BLUEDEAL_GOOGLE_CLIENT_ID: 'test', BLUEDEAL_GOOGLE_CLIENT_SECRET: 'test', BLUEDEAL_MEMBER_KEY: random(),
    KV_REST_API_URL: 'https://redis.invalid', KV_REST_API_TOKEN: 'test',
  });
  const db = {
    [postKey]: JSON.stringify(post),
    [sessionKey]: JSON.stringify({ id: account, issuedAt: Date.now() - 2000 }),
    ['bd:member:author:' + alias]: account,
    ['bd:member:profile:' + account]: JSON.stringify(profile),
    'bd:member:nickname:v1:ready': '1',
    'bd:member:nickname:v1': { 'blue테스트': account },
  };
  const fixture = { alias, account, cookie, sessionKey, db, calls: [], expires: {}, errors: [] };
  const run = cmd => {
    const [verb, key, ...args] = cmd;
    fixture.calls.push(cmd);
    switch (verb) {
      case 'GET': return db[key] ?? null;
      case 'MGET': return [key, ...args].map(k => db[k] ?? null);
      case 'HGET': return db[key]?.[args[0]] ?? null;
      case 'DEL': return [key, ...args].reduce((total, k) => total + Number(delete db[k]), 0);
      case 'ZREM': return 1;
      case 'ZREVRANGE': return ['topic'];
      case 'EVAL': {
        if (fixture.mock) return fixture.mock(cmd);
        fixture.race?.();
        const result = spawnSync(python.stdout.trim(), ['-X', 'utf8', '-B', runner], {
          encoding: 'utf8', input: JSON.stringify({ db, expires: fixture.expires, command: cmd }),
        });
        if (result.status !== 0) throw result.error ?? new Error(result.stderr ?? 'Python unavailable');
        const state = JSON.parse(result.stdout);
        for (const k of Object.keys(db)) delete db[k];
        Object.assign(db, state.db);
        fixture.expires = state.expires;
        return state.result;
      }
      default: throw new Error('Unexpected command ' + verb);
    }
  };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    try {
      assert.ok(['https://redis.invalid/', 'https://redis.invalid/pipeline', 'https://redis.invalid/multi-exec'].includes(url));
      assert.equal(init.cache, 'no-store');
      const cmd = JSON.parse(init.body);
      return Response.json(url.endsWith('/') ? { result: run(cmd) } : cmd.map(item => ({ result: run(item) })));
    } catch (error) {
      fixture.errors.push(error);
      throw error;
    }
  });
  fixture.request = async (method, body, { auth = cookie, id = 'topic', query = '', headers = {} } = {}) => {
    const req = new NextRequest(origin + '/api/posts/topic/replies' + query, {
      method, headers: { host: 'bluedeal.co.kr', cookie: auth, origin, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    const response = await route[method](req, { params: Promise.resolve({ id }) });
    if (fixture.errors.length) throw fixture.errors[0];
    assert.match(response.headers.get('cache-control'), /private, no-store/);
    assert.equal(response.headers.get('vary'), 'Cookie');
    const data = await response.json();
    const text = JSON.stringify(data);
    for (const secret of [alias, account, token, 'PRIVATE_BODY', 'bd:member:', 'PRIVATE_BACKEND']) assert.ok(!text.includes(secret));
    return { status: response.status, ...data };
  };
  return fixture;
}

test('reply inputs are bounded, same-origin and never supply a nickname or alias', async t => {
  const f = fixture(t);
  const message = { content: '질문' };
  for (const content of [' ', '\u200B', 'a'.repeat(501), 'a\n'.repeat(17), '스크립트\u0000', {}, false]) {
    assert.equal((await f.request('POST', { content })).status, 400);
  }
  assert.equal((await f.request('POST', { ...message, alias: random() })).status, 400);
  assert.equal((await f.request('POST', { ...message, author: '관리자' })).status, 400);
  assert.equal((await f.request('POST', { content: 'a'.repeat(5000) })).status, 413);
  assert.equal((await f.request('POST', message, { headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await f.request('POST', message, { headers: { origin: 'https://different.invalid' } })).status, 403);
  assert.equal((await f.request('DELETE', { replyId: 'a'.repeat(32) }, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  for (const query of ['?page=0', '?page=1&page=2', '?page=2e2', '?alias=x']) {
    assert.equal((await f.request('GET', undefined, { query })).status, 400);
  }
  assert.equal((await f.request('GET', undefined, { id: 'a:b' })).status, 400);
  assert.equal((await f.request('POST', message, { auth: '' })).status, 401);
  assert.equal((await f.request('POST', message, { auth: 'bd_admin=' + createAdminCookieValue() })).status, 401);
  assert.equal(f.calls.length, 0);
  for (const path of ['/it/topic', '/community/free/abc-123', '/community/hotdeal/write']) assert.equal(writerReturnPath(path), path);
  for (const path of ['/contact/topic', '/community/junk/id', '/it/../admin', '//other.invalid', '/community/free/a?next=/admin']) {
    assert.equal(writerReturnPath(path), '/login');
  }
});

test('reply payloads omit account details and fail closed on malformed storage results', async t => {
  const f = fixture(t);
  const row = { id: 'a'.repeat(32), alias: f.alias, author: '이름', createdAt: post.createdAt, content: '답변', extra: 'PRIVATE_BODY' };
  f.mock = () => [1, 1, JSON.stringify(row)];
  assert.equal((await f.request('GET')).replies[0].canDelete, true);
  assert.equal((await f.request('GET', undefined, { auth: '' })).replies[0].canDelete, false);
  f.mock = () => [1, 1];
  assert.equal((await f.request('GET')).status, 503);
  f.mock = () => 'PRIVATE_BACKEND';
  assert.equal((await f.request('POST', { content: '테스트' })).status, 503);
  f.db['bd:member:suspension:' + f.account] = new Date(Date.now() + 60000).toISOString();
  assert.equal((await f.request('POST', { content: '금지' })).status, 403);
  assert.equal((await f.request('DELETE', { replyId: row.id })).status, 403);
});

test('public thread supports registered writers, author deletion and atomic post cleanup', withLua, async t => {
  const f = fixture(t);
  const message = { content: '  <b>그대로</b>\r\n메모  ' };
  assert.equal((await f.request('POST', message)).status, 201);
  assert.equal(f.db[countKey], '1');
  assert.equal((await listOnlinePostsByBoard('it'))[0].replyCount, 1);
  const page = await f.request('GET');
  assert.equal(page.total, 1);
  const [reply] = page.replies;
  assert.equal(reply.author, 'Blue테스트');
  assert.equal(reply.content, '<b>그대로</b>\n메모');
  assert.equal(reply.canDelete, true);
  assert.equal((await f.request('GET', undefined, { auth: '' })).replies[0].canDelete, false);
  assert.equal((await f.request('DELETE', { replyId: reply.id }, { auth: '' })).status, 401);
  assert.equal((await f.request('DELETE', { replyId: reply.id })).status, 200);
  assert.equal((await f.request('DELETE', { replyId: reply.id })).status, 404);
  assert.equal(f.db[countKey], undefined);
  assert.equal((await f.request('POST', message)).errorCode, 'REPLY_DELAY');
  assert.deepEqual(Object.values(f.expires).sort((a,b) => a - b), [10, 120, 3600]);
  const prefix = limitPrefix + f.account;
  delete f.db[prefix + ':last'];
  assert.equal((await f.request('POST', { content: '<B>그대로</B> 메모' })).errorCode, 'REPLY_DUPLICATE');
  f.db[prefix + ':hour'] = '60';
  assert.equal((await f.request('POST', { content: '새 답변' })).errorCode, 'REPLY_LIMIT');
  delete f.db[prefix + ':hour'];
  assert.equal((await f.request('POST', { content: '새 답변' })).status, 201);
  assert.equal(await deleteOnlinePost('topic'), true);
  for (const key of [postKey, rowsKey, indexKey, countKey]) assert.equal(f.db[key], undefined);
  assert.equal((await f.request('GET')).status, 404);
});

test('only the exact author alias or administrator can delete, and page bounds adapt to removal', withLua, async t => {
  const f = fixture(t);
  const other = random();
  const body = { author: 'Blue테스트', alias: other, content: '같은 닉네임', createdAt: post.createdAt };
  f.db[indexKey] = {};
  f.db[rowsKey] = {};
  for (let i = 1; i <= 16; i++) {
    const id = String(i).padStart(32, '0');
    f.db[indexKey][id] = i;
    f.db[rowsKey][id] = JSON.stringify({ ...body, id });
  }
  const second = await f.request('GET', undefined, { query: '?page=4' });
  assert.equal(second.page, 2);
  assert.equal(second.replies.length, 1);
  const reply = { replyId: second.replies[0].id };
  assert.equal(second.replies[0].canDelete, false);
  assert.equal((await f.request('DELETE', reply)).status, 403);
  const admin = { auth: 'bd_admin=' + createAdminCookieValue() };
  assert.equal((await f.request('DELETE', reply, admin)).status, 200);
  assert.equal(f.db[countKey], '15');
  process.env.BLUEDEAL_OWNER_ALIAS = f.alias;
  const first = await f.request('GET', undefined, { query: '?page=2' });
  assert.equal(first.page, 1);
  assert.equal(first.replies.length, 15);
  assert.ok(first.replies.every(r => r.canDelete));
  assert.equal((await f.request('DELETE', { replyId: first.replies[0].id })).status, 200);
  assert.equal(f.db[countKey], '14');
});

test('visibility, suspension and session guards run in the mutation transaction', withLua, async t => {
  const f = fixture(t);
  const message = { content: '내용' };
  for (const changes of [{ boardKey: 'inquiry' }, { isPrivate: true }, { passwordHash: 'hidden' }, { id: 'other' }, { boardKey: 'unknown' }]) {
    f.db[postKey] = JSON.stringify({ ...post, ...changes });
    assert.equal((await f.request('GET')).status, 404);
    assert.equal((await f.request('POST', message)).status, 404);
  }
  f.db[postKey] = JSON.stringify({ ...post, boardKey: 'free' });
  const saved = structuredClone(f.db);
  for (const [key, value, expected] of [
    [postKey, JSON.stringify({ ...post, isPrivate: true }), 404],
    [f.sessionKey, undefined, 401],
    ['bd:member:revoked:' + f.account, Date.now().toString(), 401],
    ['bd:member:suspension:' + f.account, 'suspended', 403],
    ['bd:member:author:' + f.alias, random(), 401],
    ['bd:member:nickname:v1', {}, 401],
  ]) {
    f.race = () => { f.db[key] = value; };
    assert.equal((await f.request('POST', message)).status, expected);
    assert.equal(f.db[countKey], undefined);
    assert.equal(f.db[rowsKey], undefined);
    assert.equal(f.db[indexKey], undefined);
    if (saved[key] === undefined) delete f.db[key];
    else f.db[key] = saved[key];
  }
});
