import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { registerHooks } from 'node:module';
import test from 'node:test';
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
const { hasAdminAccess, createAdminCookieValue } = await import('../../src/lib/adminAuth.ts');
const { writerReturnPath, WRITER_SESSION } = await import('../../src/lib/memberWrite.ts');
const member = await import('../../src/app/api/member/route.ts');
const status = await import('../../src/app/api/admin/status/route.ts');
const logout = await import('../../src/app/api/admin/logout/route.ts');
const posts = await import('../../src/app/api/posts/[id]/route.ts');
const moderation = await import('../../src/app/api/admin/member-suspension/[id]/route.ts');
const affiliate = await import('../../src/app/api/internal/affiliate/import/route.ts');
const blog = await import('../../src/app/api/blog/[slug]/route.ts');
hooks.deregister();

function fixture(t) {
  const random = () => randomBytes(32).toString('hex');
  const alias = random(), id = random(), session = random();
  const env = {
    VERCEL_ENV: 'production', ADMIN_PASSWORD: random(), BLUEDEAL_OWNER_ALIAS: alias,
    BLUEDEAL_GOOGLE_MEMBER_LOGIN: '1', BLUEDEAL_GOOGLE_CLIENT_ID: 'fixture', BLUEDEAL_GOOGLE_CLIENT_SECRET: 'fixture',
    BLUEDEAL_MEMBER_KEY: random(), KV_REST_API_URL: 'https://redis.invalid', KV_REST_API_TOKEN: 'fixture',
  };
  t.mock.property(process, 'env', env);
  const sessionKey = 'bd:member:session:' + createHash('sha256').update(session).digest('hex');
  const author = 'bd:member:author:' + alias, profile = 'bd:member:profile:' + id;
  const db = new Map([
    [sessionKey, JSON.stringify({ id, issuedAt: Date.now() - 1200 })],
    [author, id], [profile, JSON.stringify({ alias, nickname: 'fixture' })],
    ['bd:member:nickname:v1:ready', '1'], ['bd:member:nickname:v1:fixture', id],
  ]);
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.ok(['https://redis.invalid/', 'https://redis.invalid/pipeline'].includes(url));
    const cmd = JSON.parse(init.body);
    function run([verb, key, field]) {
      if (verb === 'DEL') return { result: Number(db.delete(key)) };
      assert.ok(['GET', 'HGET'].includes(verb));
      return { result: db.get(field ? key + ':' + field : key) ?? null };
    }
    return Response.json(url.endsWith('pipeline') ? cmd.map(run) : run(cmd));
  });
  const cookie = WRITER_SESSION + '=' + session;
  const req = (auth = cookie, host = 'bluedeal.co.kr', method = 'GET') =>
    new NextRequest('https://' + host + '/api/member', { method, headers: { host, cookie: auth } });
  return { env, alias, id, db, sessionKey, author, profile, req, cookie, random };
}

test('the pinned owner gets both status flags and no independent password cookie', async t => {
  const f = fixture(t);
  for (const handler of [status.GET, member.GET]) {
    const res = await handler(f.req());
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /private, no-store/);
    assert.equal(res.headers.get('set-cookie'), null);
    const data = await res.json();
    assert.equal(data.admin, true);
    assert.ok(!JSON.stringify(data).includes(f.alias) && !JSON.stringify(data).includes(f.id));
  }
  assert.equal(writerReturnPath('/admin'), '/admin');
  assert.equal(writerReturnPath('/admin/other'), '/login');
  assert.equal(writerReturnPath('//example.com/admin'), '/login');
});

test('same nickname, changed member, wrong origin and nonproduction cannot grant owner rights', async t => {
  const f = fixture(t);
  assert.equal(await hasAdminAccess(f.req('')), false);
  assert.equal(await hasAdminAccess(f.req(f.cookie, 'preview.invalid')), false);
  f.env.VERCEL_ENV = 'preview';
  assert.equal(await hasAdminAccess(f.req()), false);
  f.env.VERCEL_ENV = 'production';
  f.env.BLUEDEAL_OWNER_ALIAS = f.random();
  assert.equal(await hasAdminAccess(f.req()), false);
  delete f.env.BLUEDEAL_OWNER_ALIAS;
  assert.equal(await hasAdminAccess(f.req()), false);
  f.env.BLUEDEAL_OWNER_ALIAS = f.alias;
  f.db.set(f.author, f.random());
  assert.equal(await hasAdminAccess(f.req()), false);
  f.db.delete(f.author);
  assert.equal(await hasAdminAccess(f.req()), false);
});

test('revocation, suspension, withdrawal, nickname conflict and expired sessions fail closed', async t => {
  const f = fixture(t);
  for (const [key, value] of [
    ['bd:member:revoked:' + f.id, String(Date.now())],
    ['bd:member:suspension:' + f.id, 'active'],
    ['bd:member:nickname:v1:fixture', f.random()],
    [f.sessionKey, JSON.stringify({ id: f.id, issuedAt: Date.now() - 604801000 })],
    [f.sessionKey, 'corrupt'],
    [f.profile, null],
  ]) {
    const previous = f.db.get(key);
    f.db.set(key, value);
    assert.equal(await hasAdminAccess(f.req()), false);
    f.db.set(key, previous);
  }
  assert.equal(await hasAdminAccess(f.req()), true);
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  assert.equal(await hasAdminAccess(f.req()), false);
  assert.equal(await hasAdminAccess(f.req('bd_admin=' + createAdminCookieValue())), true);
  assert.equal(await hasAdminAccess(f.req('bd_admin=invalid')), false);
});

test('only the owner can read private inquiries and pass the edit, moderation and affiliate guards', async t => {
  const f = fixture(t);
  f.db.set('bd:post:example', JSON.stringify({ id: 'example', boardKey: 'inquiry', isPrivate: true,
    content: 'private test inquiry', passwordHash: 'fixture hash' }));
  const ctx = { params: Promise.resolve({ id: 'example' }) };
  const res = await posts.GET(f.req(), ctx);
  const { post } = await res.json();
  assert.equal(post.content, 'private test inquiry');
  assert.ok(!Object.hasOwn(post, 'passwordHash'));
  assert.equal((await moderation.GET(f.req(), ctx)).status, 200);
  // Missing or malformed test input must stop at validation, without writing.
  for (const route of [posts.PUT, blog.PUT, affiliate.POST]) {
    assert.equal((await route(f.req(), ctx)).status, 415);
  }
  f.env.BLUEDEAL_OWNER_ALIAS = f.random();
  assert.equal((await posts.GET(f.req(), ctx)).status, 401);
  assert.equal((await affiliate.POST(f.req())).status, 401);
  for (const route of [posts.PUT, posts.DELETE, blog.PUT, blog.DELETE, moderation.GET, moderation.PUT, moderation.DELETE]) {
    assert.equal((await route(f.req(), ctx)).status, 403);
  }
});

for (const [method, handle] of [['POST', logout.POST], ['DELETE', member.DELETE]]) {
  test(method + ' logout clears both browser credentials and revokes the member session', async t => {
    const f = fixture(t);
    const res = await handle(f.req(f.cookie + '; bd_admin=' + createAdminCookieValue(), 'bluedeal.co.kr', method));
    assert.equal(res.status, 200);
    for (const name of ['bd_admin', WRITER_SESSION]) assert.equal(res.cookies.get(name)?.maxAge, 0);
    assert.equal(f.db.has(f.sessionKey), false);
    assert.equal(await hasAdminAccess(f.req()), false);
  });
}
