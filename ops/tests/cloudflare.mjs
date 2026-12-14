import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { serve } from '../cloudflare/policy.mjs';

const config = JSON.parse(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8'));
const preview = config.vars;
const prod = {
  ...config.env.production.vars,
  BLUEDEAL_OWNER_ALIAS: 'a'.repeat(64),
  ADMIN_PASSWORD: 'fixture', BLUEDEAL_GOOGLE_CLIENT_ID: 'fixture', BLUEDEAL_GOOGLE_CLIENT_SECRET: 'fixture',
  BLUEDEAL_MEMBER_KEY: '0'.repeat(64), AFFILIATE_LINKS_JSON: '[]', KV_REST_API_URL: 'https://kv.invalid', KV_REST_API_TOKEN: 'fixture',
};
const handle = async (url, env = preview, method = 'GET', stage = env.BLUEDEAL_STAGE) => {
  const handler = { fetch: () => new Response('passed', { headers: { 'Cache-Control': 'public', 'Set-Cookie': 'test=1' } }) };
  return serve(new Request('https://' + url, { method }), env, {}, stage, handler);
};

test('Workers staging never receives production routes, secrets or a clock', async () => {
  for (const cfg of [config, config.env.production]) {
    assert.ok(!cfg.routes && !cfg.route && !cfg.triggers);
    assert.equal(cfg.services[0].service, cfg.name);
  }
  assert.equal(config.env.production.workers_dev, false);
  assert.notEqual(config.name, config.env.production.name);
  assert.equal((await handle('bluedeal.co.kr')).status, 421);
  assert.equal((await handle('demo.invalid', { ...preview, KV_REST_API_TOKEN: 'fixture' })).status, 503);
  assert.equal((await handle('demo.invalid', { ...preview, BLUEDEAL_OWNER_ALIAS: prod.BLUEDEAL_OWNER_ALIAS })).status, 503);
  assert.equal((await handle('demo.invalid', preview, 'GET', 'production')).status, 503);
});
test('preview blocks writes and indexing', async () => {
  for (const method of ['POST', 'PATCH', 'DELETE', 'PUT']) assert.equal((await handle('demo.invalid/api/member', preview, method)).status, 405);
  for (const path of ['/admin', '/api/member/google', '/api/internal/daily-pc']) assert.equal((await handle('demo.invalid' + path)).status, 404);
  assert.match(await (await handle('demo.invalid/robots.txt')).text(), /Disallow: \/\n/);
  const res = await handle('demo.invalid/prices');
  assert.equal(await res.text(), 'passed');
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/);
  assert.match(res.headers.get('Cache-Control'), /no-store/);
});
test('production guards the canonical host and existing session keys', async () => {
  const rel = '/prices/ram?q=ddr5';
  const redirect = await handle('www.bluedeal.co.kr' + rel, prod);
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), 'https://bluedeal.co.kr' + rel);
  assert.equal((await handle('demo.invalid', prod)).status, 421);
  assert.equal((await handle('bluedeal.co.kr', { ...prod, BLUEDEAL_MEMBER_KEY: '' })).status, 503);
  assert.equal((await handle('bluedeal.co.kr', { ...prod, BLUEDEAL_OWNER_ALIAS: 'missing' })).status, 503);
  assert.equal((await handle('bluedeal.co.kr', { ...prod, BLUEDEAL_MEMBER_NEXT_KEY: 'invalid' })).status, 503);
  const ok = await handle('bluedeal.co.kr/api/member', prod, 'POST');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('set-cookie'), 'test=1');
  assert.match(ok.headers.get('cache-control'), /no-store/);
});
