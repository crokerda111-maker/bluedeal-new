import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { publicApiSnapshots } from '../cloudflare/build-public-api.mjs';
import { publicRoutes, withPublicApi } from '../cloudflare/public-api.mjs';
import { serve } from '../cloudflare/policy.mjs';

const sha = '3b'.repeat(20);
const preview = { BLUEDEAL_STAGE: 'preview' };
const prod = {
  BLUEDEAL_STAGE: 'production', BLUEDEAL_GOOGLE_MEMBER_LOGIN: '1',
  ADMIN_PASSWORD: 'fixture', BLUEDEAL_GOOGLE_CLIENT_ID: 'fixture', BLUEDEAL_GOOGLE_CLIENT_SECRET: 'fixture',
  BLUEDEAL_MEMBER_KEY: '0'.repeat(64), BLUEDEAL_OWNER_ALIAS: 'a'.repeat(64),
  AFFILIATE_LINKS_JSON: '[]', KV_REST_API_URL: 'https://kv.invalid', KV_REST_API_TOKEN: 'fixture',
};
const snapshots = await (async () => {
  const previous = process.env.VERCEL_GIT_COMMIT_SHA;
  process.env.VERCEL_GIT_COMMIT_SHA = sha;
  try { return await publicApiSnapshots(); }
  finally {
    if (previous === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA = previous;
  }
})();

test('only public route bodies are embedded in the same revision', () => {
  assert.deepEqual(Object.keys(snapshots), [
    '/api/version', '/api/prices/status', '/api/products/status', '/api/prices/observations',
  ]);
  const version = JSON.parse(snapshots['/api/version']);
  const prices = JSON.parse(snapshots['/api/prices/status']);
  const products = JSON.parse(snapshots['/api/products/status']);
  const { observations } = JSON.parse(snapshots['/api/prices/observations']);
  assert.equal(version.commit, sha);
  assert.equal(prices.commit, sha);
  assert.equal(version.version, prices.version);
  assert.match(products.catalogHash, /^[a-f0-9]{64}$/);
  assert.match(prices.snapshotHash, /^[a-f0-9]{64}$/);
  assert.ok(observations.length && observations.length <= prices.itemCount);
  const raw = JSON.stringify(snapshots);
  assert.doesNotMatch(raw, /(?:originalUrl|affiliateUrl|passwordHash|accessToken|https?:\/\/)/i);
  assert.ok(gzipSync(raw).length < 256 * 1024, 'Review the Workers bundle budget before extending the snapshot');
});

const app = withPublicApi({ fetch: () => new Response('fallback', { status: 418 }) }, snapshots);
function handle(path, { method = 'GET', env = preview, stage = env.BLUEDEAL_STAGE, host = 'preview.invalid' } = {}) {
  const req = new Request('https://' + host + path, { method });
  return serve(req, env, {}, stage, app);
}

test('GET and HEAD run inside the normal preview and production policy', async () => {
  for (const path of publicRoutes) {
    for (const options of [{}, { env: prod, host: 'bluedeal.co.kr' }]) {
      for (const method of ['GET', 'HEAD']) {
        const response = await handle(path, { ...options, method });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('content-type'), 'application/json');
        assert.equal(response.headers.get('cache-control'), 'private, no-store');
        assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
        assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(response.headers.has('set-cookie'), false);
        assert.equal(await response.text(), method === 'HEAD' ? '' : snapshots[path]);
      }
    }
    assert.equal((await handle(path, { env: prod, host: 'www.bluedeal.co.kr' })).status, 308);
    assert.equal((await handle(path, { env: prod })).status, 421);
    assert.equal((await handle(path, { host: 'bluedeal.co.kr' })).status, 421);
    assert.equal((await handle(path, { env: { ...preview, ADMIN_PASSWORD: 'fixture' } })).status, 503);
    assert.equal((await handle(path, { env: { ...prod, KV_REST_API_TOKEN: '' }, host: 'bluedeal.co.kr' })).status, 503);
    assert.equal((await handle(path, { stage: 'production' })).status, 503);
    assert.equal((await handle(path, { method: 'POST' })).status, 405);
    assert.equal((await handle(path, { env: prod, host: 'bluedeal.co.kr', method: 'POST' })).status, 418);
  }
});

test('other paths and query-bearing requests keep the Next handler', async () => {
  for (const path of ['/api/version/', '/api/version?check=1', '/api/prices/status/more', '/api/products/saved',
    '/api/member', '/api/posts', '/api/home-feed', '/api/prices/observations?after=1', '/prices', '/go/example']) {
    assert.equal((await handle(path)).status, 418, path);
  }
});
