import assert from 'node:assert/strict';
import test from 'node:test';
import images from '../cloudflare/verified-images.cjs';

test('only matching, uploaded image paths use Cloudflare', () => {
  const [path, digest] = Object.entries(images.manifest)[0];
  assert.equal(images.imageMap()[path], '/img/' + digest + path.slice(path.lastIndexOf('.')));
  const entry = { [path]: digest };
  assert.deepEqual(images.imageMap(entry, () => Buffer.from('replaced')), {});
  assert.deepEqual(images.imageMap(entry, () => { throw Object.assign(Error(), { code: 'ENOENT' }); }), {});
  for (const key of ['/../file.webp', '/google.html', 'https://outside.invalid/a.jpg', path + '?v=2', '/hotdeals/../secret']) {
    assert.throws(() => images.imageMap({ [key]: digest }, () => assert.fail('unexpected read')), /Invalid public image/);
  }
  assert.throws(() => images.imageMap({ [path]: 'bad' }), /Invalid public image/);
});
