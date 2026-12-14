import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import images from './verified-images.cjs';

const origin = process.argv[2] || 'https://bluedeal-assets.pages.dev';
if (!/^https:\/\/(?:bluedeal-preview\.[a-z0-9-]+\.workers\.dev|bluedeal-assets\.pages\.dev)\/?$/.test(origin)) {
  throw Error('Unrecognized asset host');
}
const entries = Object.entries(images.imageMap());
assert.ok(entries.length > 0);
if (origin.includes('pages.dev')) assert.equal(entries.length, Object.keys(images.manifest).length, 'Repack modified photos before publishing a new manifest');
let verified = 0;
async function check() {
  while (entries.length) {
    const [path, url] = entries.pop();
    const response = await fetch(new URL(url, origin), { redirect: 'error', signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type')?.split(';')[0], path.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', path);
    assert.match(response.headers.get('cache-control') || '', /\bimmutable\b/i, path);
    assert.equal(createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex'), images.manifest[path], path);
    verified++;
  }
}
await Promise.all(Array.from({ length: 4 }, check));
console.log('Cloudflare verified public image bytes, types and immutable cache headers:', verified);
