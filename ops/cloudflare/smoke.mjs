import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { publicRoutes } from './public-api.mjs';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8787');
if (origin.hostname !== '127.0.0.1' && !(origin.protocol === 'https:' && /^bluedeal-preview\.[a-z0-9-]+\.workers\.dev$/.test(origin.hostname))) throw Error('Use localhost or the preview Worker only');
const sha = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const check = async (path, status = 200, type = 'text', method = 'GET') => {
  const response = await fetch(new URL(path, origin), { method, redirect: 'manual', signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, status, path + ' returned ' + response.status);
  if (!path.startsWith('/_next/static/')) {
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/, path);
    assert.match(response.headers.get('cache-control') || '', /no-store/, path);
  }
  if (publicRoutes.includes(path)) {
    assert.match(response.headers.get('content-type') || '', /^application\/json\b/, path);
    assert.equal(response.headers.has('set-cookie'), false, path);
  }
  console.log('OK', status, method === 'HEAD' ? 'HEAD ' + path : path.split('?')[0]);
  return response[type]();
};
for (let retry = 0; retry < 40; retry++) {
  try {
    const r = await fetch(new URL('/api/version', origin), { redirect: 'manual', signal: AbortSignal.timeout(5000) });
    // A previous deployment or the initial Worker may still serve a 200 during rollout.
    if (r.status === 200 && r.headers.get('content-type')?.includes('application/json')) {
      if ((await r.json()).commit === sha) break;
    } else {
      await r.body?.cancel();
    }
  } catch {}
  await sleep(750);
}
for (const path of ['/api/version', '/api/prices/status']) {
  const data = await check(path, 200, 'json');
  assert.equal(data.commit, sha);
  if (path === '/api/prices/status') {
    assert.match(data.snapshotHash, /^[a-f0-9]{64}$/);
    assert.equal(data.itemCount, data.categories.reduce((sum, category) => sum + category.itemCount, 0));
    assert.ok(data.itemCount > 0);
  }
}
const catalog = await check('/api/products/status', 200, 'json');
assert.match(catalog.catalogHash, /^[a-f0-9]{64}$/);
assert.equal(catalog.entries, Object.values(catalog.categoryCounts).reduce((sum, count) => sum + count, 0));
assert.ok(catalog.entries > 0);
const { observations } = await check('/api/prices/observations', 200, 'json');
assert.ok(observations.length > 0 && observations.every(row => row.productId && Number.isSafeInteger(row.price)));
for (const path of publicRoutes) assert.equal(await check(path, 200, 'text', 'HEAD'), '', path);
assert.match(await check('/robots.txt'), /Disallow: \//);
assert.match(await check('/'), /내 예산에 맞는 PC/);
assert.match(await check('/prices'), /부품별 상품·가격비교/);
assert.match(await check('/prices?sort=total-asc'), /data-product-id=/);
const ram = await check('/prices/ram');
const found = ram.match(/data-product-id="([a-z0-9-]+)"/);
assert.ok(found);
const detail = await check('/products/' + found[1]);
assert.ok(detail.includes('https://bluedeal.co.kr/products/' + found[1]));
const urls = JSON.parse(readFileSync(new URL('../../src/content/outbound.generated.json', import.meta.url)));
const item = Object.values(urls).find(row => row.merchant === 'compuzone') || Object.values(urls)[0];
const redirect = await fetch(new URL('/go/' + item.code, origin), { redirect: 'manual', signal: AbortSignal.timeout(15000) });
assert.equal(redirect.status, 302);
assert.match(redirect.headers.get('cache-control') || '', /no-store/);
assert.equal(new URL(redirect.headers.get('location')).hostname, new URL(item.originalUrl).hostname);
console.log('OK 302 static outbound destination (not followed)');
const photo = await check('/_next/image?url=%2Fgmarket-linkprice-banner-320x100.jpg&w=384&q=75', 200, 'arrayBuffer');
assert.ok(photo.byteLength > 100);
assert.match(await check('/privacy'), /Cloudflare/);
assert.match(await check('/login'), /로그인/);
await check('/api/internal/daily-pc', 404);
await check('/api/member/google', 404);
const image = await check('/opengraph-image', 200, 'arrayBuffer');
assert.equal(Buffer.from(image).subarray(1, 4).toString(), 'PNG');
console.log('Workers preview HTTP checks passed');
