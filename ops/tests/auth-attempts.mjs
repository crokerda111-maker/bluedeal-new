import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { registerHooks } from 'node:module';
import test from 'node:test';

const hooks = registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'server-only') return { shortCircuit: true, url: 'data:text/javascript,export{}' };
  return next(specifier === './kvRest' ? './kvRest.ts' : specifier, context);
} });
const { limitAuthenticationAttempt } = await import('../../src/lib/authAttempts.ts');
hooks.deregister();

const forwarded = {
  'user-agent': 'Cloudflare-Workers',
  'cf-connecting-ip': '192.0.2.1',
  'x-vercel-forwarded-for': '198.51.100.2, 198.51.100.3',
  'x-forwarded-for': '203.0.113.3',
};

function fixture(t, { worker = false, vercel = false } = {}) {
  const token = 'fixture-only';
  t.mock.property(process, 'env', {
    VERCEL: vercel ? '1' : '', KV_REST_API_URL: 'https://kv.invalid', KV_REST_API_TOKEN: token,
  });
  if (worker) t.mock.getter(globalThis, 'navigator', () => ({ userAgent: 'Cloudflare-Workers' }));
  const kv = t.mock.method(globalThis, 'fetch', async () => Response.json([{ result: 1 }, { result: 1 }, { result: 300 }]));
  return async (headers, expected) => {
    assert.equal(await limitAuthenticationAttempt({ headers: new Headers(headers) }, 'admin-login'), null);
    const [[operation, key]] = JSON.parse(kv.mock.calls.at(-1).arguments[1].body);
    assert.equal(operation, 'INCR');
    const digest = createHmac('sha256', token).update('bluedeal-auth-attempt-v1:' + expected).digest('hex');
    assert.equal(key, 'bd:auth-attempt:v1:admin-login:' + digest);
  };
}

test('Workers use only CF-Connecting-IP, even with inherited Vercel settings', async t => {
  const check = fixture(t, { worker: true, vercel: true });
  await check(forwarded, '192.0.2.1');
  await check({ ...forwarded, 'cf-connecting-ip': '2001:DB8::A' }, '2001:db8::a');
});

test('missing, invalid or multiple Workers addresses share the unknown counter', async t => {
  const check = fixture(t, { worker: true });
  await check({ 'x-forwarded-for': forwarded['x-forwarded-for'] }, 'unknown');
  for (const value of ['invalid', '192.0.2.1, 192.0.2.2', 'fe80::1%eth0']) {
    await check({ ...forwarded, 'cf-connecting-ip': value }, 'unknown');
  }
});

test('Vercel retains its original forwarding precedence and ignores Cloudflare headers', async t => {
  const check = fixture(t, { vercel: true });
  await check(forwarded, '198.51.100.2');
  await check({ 'x-forwarded-for': forwarded['x-forwarded-for'] }, '203.0.113.3');
  await check({ 'cf-connecting-ip': forwarded['cf-connecting-ip'] }, 'unknown');
});

test('unauthenticated forwarding headers cannot change the local counter', async t => {
  const check = fixture(t);
  await check(forwarded, 'local');
  await check({}, 'local');
});
