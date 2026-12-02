// Public GET requests only; never follows a purchase link or submits a form.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { read, catalogProducts } from '../catalog/detail-catalog.mjs';
import { productVerificationStatus } from '../../src/lib/productVerificationStatus.ts';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3126');
assert.ok(base.protocol === 'https:' || (base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname)));
assert.equal(base.username + base.password + base.search + base.hash, '');
const get = async route => { const response = await fetch(new URL(route, base), { redirect: 'error', signal: AbortSignal.timeout(30000) }); assert.equal(response.status, 200, route); return response; };
const products = catalogProducts();
const status = await (await get('/api/products/status')).json();
assert.equal(status.catalogHash, createHash('sha256').update(JSON.stringify(products)).digest('hex'));
const version = await (await get('/api/version')).json();
assert.equal(version.version, read('package.json').version);
const allOffers = read('src/content/priceSnapshot.schema.json').categories.flatMap(category => read(`src/content/prices/${category}.json`).items);
const productOffers = product => allOffers.filter(offer => product.listings.some(listing => listing.id === offer.id));
const reviewed = read('src/content/products/growth-reviewed.json').products.filter(entry => entry.expectedName);
const samples = new Set(reviewed.map(entry => entry.id));
const freshSample = products.find(product => productVerificationStatus(productOffers(product), Date.now()).price.startsWith('24시간 이내'));
if (freshSample) samples.add(freshSample.id);
for (const label of ['확인된 가격 기록 없음', '가격 재확인 필요', '품절 판매처의 이전 가격 기록']) {
  const sample = products.find(product => productVerificationStatus(productOffers(product), Date.now()).price === label);
  if (sample) samples.add(sample.id);
}
for (const id of samples) {
  const product = products.find(product => product.id === id);
  const $ = load(await (await get(`/products/${id}`)).text());
  assert.equal($('h1').first().text(), product.name);
  assert.equal($('[data-product-verification]').length, 1);
  const verification = productVerificationStatus(productOffers(product), Date.now());
  const text = $('[data-product-verification]').text();
  assert.ok(text.includes(verification.price), `${id}: ${verification.price}`);
  assert.ok(text.includes(verification.stock), `${id}: ${verification.stock}`);
  const entry = reviewed.find(entry => entry.id === id);
  if (entry) {
    assert.ok($('article').text().includes(entry.headline));
    assert.ok($('article').text().includes(entry.caution));
    for (const fact of entry.facts) {
      assert.ok($('dt').toArray().some(node => $(node).text() === fact.label), `${id}: ${fact.label}`);
      assert.ok($('a').toArray().some(node => $(node).attr('href') === (fact.source ?? entry.source)), `${id}: missing source`);
    }
  }
  console.log(JSON.stringify({ id, price: verification.price, stock: verification.stock }));
}
console.log(JSON.stringify({ origin: base.origin, version, catalogHash: status.catalogHash, detailPagesChecked: samples.size, result: 'PASS' }));
