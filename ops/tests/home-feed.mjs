import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const hooks = registerHooks({ resolve(name, context, next) {
  if (name === 'server-only') return { shortCircuit: true, url: 'data:text/javascript,export{}' };
  if (name === 'next/server') return next('next/server.js', context);
  if (context.parentURL?.includes('/src/') && name.startsWith('.')) {
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } };
    return next(name + '.ts', context);
  }
  return next(name, context);
} });
const { GET } = await import('../../src/app/api/home-feed/route.ts');
const { ALL_BOARDS } = await import('../../src/lib/boardConfig.ts');
hooks.deregister();

const now = Date.now();
const minutes = offset => new Date(now + offset * 60_000).toISOString();
const feed = (q = '') => GET(new Request('https://bluedeal.co.kr/api/home-feed' + q));
const boardNames = ALL_BOARDS.map(b => b.key).filter(key => key !== 'inquiry');

function fixture(t) {
  t.mock.property(process, 'env', { KV_REST_API_URL: 'https://redis.invalid', KV_REST_API_TOKEN: 'test' });
  const indexes = new Map();
  const db = new Map();
  const commands = [];
  const signals = new Set();
  const failures = new Set();
  function add(board, id, data = {}) {
    const key = 'bd:board:' + board + ':posts';
    if (!indexes.has(key)) indexes.set(key, []);
    indexes.get(key).push(id);
    db.set('bd:post:' + id, JSON.stringify({
      id, boardKey: board, title: id, type: 'general', createdAt: minutes(-1),
      content: 'PRIVATE_BODY', authorName: '공개 회원', ...data,
    }));
  }
  t.mock.method(globalThis, 'fetch', async (url, { method, body, signal, cache }) => {
    assert.equal(url, 'https://redis.invalid/');
    assert.equal(method, 'POST');
    assert.equal(cache, 'no-store');
    assert.ok(signal instanceof AbortSignal);
    signals.add(signal);
    const [verb, ...args] = JSON.parse(body);
    commands.push([verb, ...args]);
    if (failures.has(args[0]) || failures.has('*')) return Response.json({ error: 'PRIVATE_DATABASE_ERROR' }, { status: 503 });
    if (verb === 'ZREVRANGE') return Response.json({ result: (indexes.get(args[0]) ?? []).slice(args[1], args[2] + 1) });
    assert.equal(verb, 'MGET');
    return Response.json({ result: args.map(key => db.get(key) ?? null) });
  });
  return { db, commands, add, signals, failures };
}

function hotdeal(overrides = {}) {
  return {
    hotdeal: {
      price: 48000, shipping: 0, option: '화이트', conditions: '카드 할인 /go/PRIVATE_CODE',
      checkedAt: minutes(-10), validUntil: minutes(60),
      priceEvidence: { basis: 'history', count: 3, low: 47000 },
      image: 'https://gdimg.gmarket.co.kr/990101966/still/600',
      ...overrides,
    },
    hotdealClicks: 12345,
    extra: { store: 'G마켓', dealLink: '/go/PRIVATE_CODE', category: 'pc', notesSource: 'PRIVATE_SOURCE' },
  };
}

test('only public summaries and counts are read, bounded per board with a shared timeout', async t => {
  const f = fixture(t);
  f.add('inquiry', 'PRIVATE_INQUIRY');
  f.add('hardware', 'PRIVATE_MOVED', { boardKey: 'inquiry' });
  f.add('hardware', 'PRIVATE_WRONG', { id: 'another-id' });
  f.add('hardware', 'PRIVATE_LOCKED', { passwordHash: 'PRIVATE_HASH' });
  f.add('hardware', 'PRIVATE_FLAG', { isPrivate: true });
  f.add('hardware', 'PRIVATE_BROKEN');
  f.db.set('bd:post:PRIVATE_BROKEN', '{bad');
  f.add('hardware', 'write');
  f.add('hardware', '../PRIVATE_PATH');
  f.add('hardware', 'pc', { title: 'RTX ５０７０ 추천 https://PRIVATE.invalid', type: 'question', createdAt: minutes(-5) });
  f.add('it', 'chip', { type: 'news', createdAt: minutes(-3), authorName: 'PRIVATE@example.com' });
  f.db.set('bd:replies:count:pc', '5');
  for (let i = 0; i < 20; i++) f.add('free', 'free' + i);
  const result = await feed();
  assert.match(result.headers.get('cache-control'), /no-store/);
  const data = await result.json();
  assert.equal(data.failedCount, 0);
  assert.deepEqual(data.deals, []);
  assert.deepEqual(data.recentDeals, []);
  assert.doesNotMatch(JSON.stringify(data), /PRIVATE|@example/);
  assert.equal(data.posts.filter(item => item.boardKey === 'free').length, 12);
  assert.deepEqual(data.posts.slice(-2).map(p => [p.href, p.typeLabel, p.replyCount]), [
    ['/it/chip', '뉴스', 0], ['/community/hardware/pc', '질문', 5],
  ]);
  assert.equal(f.signals.size, 1);
  assert.equal(f.commands.length, boardNames.length + 3);
  assert.doesNotMatch(JSON.stringify(f.commands), /bd:board:inquiry:/);
  const search = await (await feed('?q=' + encodeURIComponent('질문 rtX5070'))).json();
  assert.deepEqual(search.posts.map(p => p.title), ['RTX ５０７０ 추천']);
});

test('only qualified deals enter the feed, separating active, expired and stale price checks', async t => {
  const f = fixture(t);
  f.add('hotdeal', 'active', hotdeal());
  f.add('hotdeal', 'expired', hotdeal({ checkedAt: minutes(-240), validUntil: minutes(-1) }));
  f.add('hotdeal', 'recheck', hotdeal({
    checkedAt: minutes(-120), priceEvidence: undefined, image: 'https://PRIVATE.invalid/pixel',
    sourceReview: { name: 'PRIVATE_NAME', url: 'https://PRIVATE.invalid/', publishedAt: minutes(-1480), basis: 'published-discount' },
  }));
  f.add('hotdeal', 'PRIVATE_UNCHECKED', hotdeal({ priceEvidence: undefined }));
  f.add('hotdeal', 'PRIVATE_COSTLY', hotdeal({ price: 98000 }));
  f.add('hotdeal', 'PRIVATE_FUTURE', hotdeal({ checkedAt: minutes(3) }));
  f.add('hotdeal', 'PRIVATE_LENGTH', hotdeal({ validUntil: minutes(1600) }));
  f.add('hotdeal', 'PRIVATE_MALFORMED', hotdeal({ sourceReview: { publishedAt: {} } }));
  f.db.set('bd:out:click:PRIVATE_CODE', '9');
  const data = await (await feed()).json();
  assert.doesNotMatch(JSON.stringify(data), /PRIVATE|\/go\//);
  assert.deepEqual(data.posts.map(p => p.title), ['active']);
  assert.deepEqual(data.deals.map(d => [d.title, d.status, d.clicks, d.price, d.category]), [['active', 'active', 9, '48,000원', 'PC']]);
  assert.match(data.deals[0].image, /gdimg\.gmarket\.co\.kr/);
  assert.deepEqual(data.recentDeals.map(d => [d.title, d.status, d.clicks, d.checkedAt]), [
    ['recheck', 'recheck', 0, minutes(-120)], ['expired', 'expired', 0, minutes(-240)],
  ]);
  assert.equal(data.recentDeals[0].image, null);
  assert.equal(f.commands.length, boardNames.length + 2);
  f.failures.add('bd:out:click:PRIVATE_CODE');
  const withFailedCounts = await (await feed('?q=' + encodeURIComponent('G마켓 카드'))).json();
  assert.equal(withFailedCounts.deals[0].clicks, 0);
  assert.equal(withFailedCounts.failedCount, 0);
});

test('partial and complete loss of storage remain distinguishable from empty results', async t => {
  const f = fixture(t);
  f.add('free', 'public');
  f.failures.add('bd:board:hotdeal:posts');
  const data = await (await feed()).json();
  assert.equal(data.failedCount, 1);
  assert.equal(data.deals, null);
  assert.equal(data.posts[0].title, 'public');
  assert.doesNotMatch(JSON.stringify(data), /PRIVATE/);
  f.failures.add('*');
  assert.deepEqual(await (await feed()).json(), { deals: null, posts: [], recentDeals: [], failedCount: boardNames.length });
});

test('invalid search parameters do not perform storage reads', async t => {
  const f = fixture(t);
  assert.equal((await feed('?q=pc&q=x')).status, 400);
  assert.equal((await feed('?q=' + 'a'.repeat(101))).status, 400);
  assert.equal(f.commands.length, 0);
});
