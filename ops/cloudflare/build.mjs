import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import images from './verified-images.cjs';

const target = process.argv[2];
if (!['preview', 'production'].includes(target)) throw new Error('Specify preview or production');
const sha = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (!/^[a-f0-9]{40}$/i.test(sha)) throw new Error('Missing commit hash');
if (!existsSync('node_modules/.bin/opennextjs-cloudflare')) throw new Error('Run npm run cf:tools first');
const env = {
  ...process.env, BLUEDEAL_WORKERS_TARGET: target, BLUEDEAL_BUILD_SHA: sha,
  BLUEDEAL_GOOGLE_MEMBER_LOGIN: target === 'production' ? '1' : '0',
  NEXT_TELEMETRY_DISABLED: '1', WRANGLER_SEND_METRICS: 'false',
};
// Deployment secrets belong in runtime bindings only. Never bake them into SSG.
for (const key of Object.keys(env)) {
  if (/^(ADMIN_PASSWORD|KV_|UPSTASH_|REDIS_|BLUEDEAL_MEMBER_|BLUEDEAL_OWNER_|BLUEDEAL_GOOGLE_CLIENT_|AFFILIATE_LINKS_JSON|CRON_SECRET|OUTBOUND_INGEST_SECRET)/.test(key)) delete env[key];
}
const result = spawnSync('opennextjs-cloudflare', ['build', ...(target === 'production' ? ['--env', 'production'] : [])], {
  env, stdio: 'inherit', shell: process.platform === 'win32',
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
// Load the normalized route data in a fresh Node process without CI credentials.
execFileSync(process.execPath, ['ops/cloudflare/build-public-api.mjs'], {
  env: { NODE_ENV: 'production', VERCEL_GIT_COMMIT_SHA: sha }, stdio: 'inherit',
});
writeFileSync(resolve('.open-next/blue-stage.mjs'), 'export default ' + JSON.stringify(target) + ';\n');
// No private data, Worker invocation, transformations or cross-origin requests.
mkdirSync('.open-next/assets/img', { recursive: true });
for (const [path, url] of Object.entries(images.imageMap())) {
  copyFileSync('public' + path, '.open-next/assets' + url);
}
appendFileSync('.open-next/assets/_headers', [
  '', '/_next/static/*', '  Cache-Control: public,max-age=31536000,immutable',
  '/img/*', '  Cache-Control: public,max-age=31536000,immutable',
  '/*', '  X-Content-Type-Options: nosniff', '  X-Frame-Options: DENY',
  ...(target === 'preview' ? ['  X-Robots-Tag: noindex, nofollow'] : []), '',
].join('\n'));
