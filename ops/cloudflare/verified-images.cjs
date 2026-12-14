const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve, extname } = require('node:path');
const manifest = require('./images.json');

const origin = '/img/';
const allowed = /^\/(?:hotdeals\/(?:11st-\d+|deal-[a-f0-9]{32})\.webp|products\/fullpc\/(?:gmarket|11st|ohou)-\d+\.webp|gmarket-linkprice-banner-320x100\.jpg)$/;

// Only unchanged, published originals are eligible. New and changed images
// continue to use the source selected by the usual product and post checks.
function imageMap(files = manifest, read = readFileSync) {
  const map = {};
  for (const [path, hash] of Object.entries(files)) {
    if (!allowed.test(path) || !/^[0-9a-f]{64}$/.test(hash)) throw Error('Invalid public image record');
    try {
      const bytes = read(resolve(__dirname, '../../public', path.slice(1)));
      if (createHash('sha256').update(bytes).digest('hex') === hash) {
        map[path] = origin + hash + extname(path);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return map;
}

module.exports = { imageMap, manifest };
