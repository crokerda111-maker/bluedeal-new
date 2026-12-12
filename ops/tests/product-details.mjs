import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { productVerificationStatus } from '../../src/lib/productVerificationStatus.ts';
import { enrichCatalogProducts } from '../../src/lib/catalogEnrichment.ts';
import { detailCoverage, reviewDisposition } from '../catalog/detail-coverage.mjs';
import { applyDetailReview } from '../catalog/apply-detail-review.mjs';
import { root, read, catalogProducts, assessComponentQuality } from '../catalog/detail-catalog.mjs';

const now = Date.parse('2026-12-02T08:00:00Z');
const recent = '2026-12-02T07:00:00Z', stale = '2026-11-21T07:00:00Z';
const quote = { id: 'test', price: 10000, checkedAt: recent, availability: 'in-stock', availabilityCheckedAt: recent };
test('price and stock observations have separate freshness, with partial seller coverage', () => {
  const status = productVerificationStatus([quote, { ...quote, id: 'old', checkedAt: stale, availabilityCheckedAt: stale }], now);
  assert.equal(status.price, '24시간 이내 가격 확인 1/2곳');
  assert.match(status.stock, /판매 가능 1곳.*재확인 필요 1곳/);
  const sold = productVerificationStatus([{ ...quote, checkedAt: stale, availability: 'out-of-stock' }], now);
  assert.equal(sold.price, '품절 판매처의 이전 가격 기록');
  assert.equal(sold.priceCheckedAt, stale); assert.equal(sold.stockCheckedAt, recent);
});
test('missing, stale, invalid, and future observations cannot display fresh verification', () => {
  assert.equal(productVerificationStatus([], now).price, '확인된 가격 기록 없음');
  assert.equal(productVerificationStatus([{ ...quote, checkedAt: stale }], now).price, '가격 재확인 필요');
  const invalid = productVerificationStatus([{ ...quote, checkedAt: '2099-01-01', availabilityCheckedAt: '2099-01-01', updatedAt: recent }], now);
  assert.equal(invalid.priceCheckedAt, null); assert.equal(invalid.stockCheckedAt, null);
  assert.equal(productVerificationStatus([{ ...quote, price: 0 }], now).price, '확인된 가격 기록 없음');
});
const products = catalogProducts();
test('exact-model overlays reach the catalog without promoting independent evidence', () => {
  const data = read('src/content/products/growth-reviewed.json');
  const entries = data.products.filter(entry => entry.expectedName);
  assert.ok(entries.length >= 6);
  for (const entry of entries) {
    const product = products.find(product => product.id === entry.id);
    assert.equal(product.name, entry.expectedName);
    for (const fact of entry.facts) {
      assert.ok(product.facts.some(value => value.key === fact.key && value.value === fact.value && value.source.url === (fact.source ?? entry.source)));
    }
  }
  const board = products.find(product => product.id === 'reviewed-gigabyte-b650m-k');
  assert.equal(board.facts.find(fact => fact.key === 'memorySlots').value, '4');
  assert.ok(assessComponentQuality(board).criteria.some(criterion => /실측|레인/.test(criterion.label) && criterion.met === null));
  const kioxia = products.find(product => product.id === 'reviewed-ssd-kioxia-exceria-heatsink-2tb');
  assert.ok(kioxia.facts.filter(fact => fact.key === 'dram').every(fact => fact.source.kind !== 'manufacturer-specifications'));
});
test('per-product review dates preserve older evidence and exact identity', () => {
  const product = products[0], entry = { id: product.id, expectedName: product.name, checkedOn: '2026-11-01', headline: 'h', facts: [], source: 'https://example.com/spec' };
  const result = enrichCatalogProducts([product], { checkedOn: '2026-12-02', products: [entry] })[0];
  assert.equal(result.sources.find(source => source.url === entry.source).observedAt, '2026-11-01T00:00:00+09:00');
  assert.throws(() => enrichCatalogProducts([product], { checkedOn: '2026-12-02', products: [{ ...entry, expectedName: 'another model' }] }), /MISMATCH/);
});
test('review import rejects wrong models, future dates and manufacturer-backed test claims atomically', () => {
  const existing = read('src/content/products/growth-reviewed.json');
  const entry = { ...existing.products.find(entry => entry.expectedName), checkedOn: new Date(now).toISOString().slice(0, 10) };
  const before = JSON.stringify(existing);
  for (const invalid of [{ ...entry, expectedName: 'wrong' }, { ...entry, checkedOn: '2099-01-01' }, { ...entry, facts: [{ key: 'vrmThermalTest', value: '지원', label: '실측', source: entry.source }] }]) {
    assert.throws(() => applyDetailReview(products, existing, { products: [entry, invalid] }, now));
    assert.equal(JSON.stringify(existing), before);
  }
  const next = applyDetailReview(products, existing, { products: [entry] }, now);
  assert.deepEqual(next.products.find(value => !value.expectedName), existing.products.find(value => !value.expectedName));
});
test('family identity, seller conditions and independent measurements are separate gaps; derived notes count', () => {
  const fixture = { ...products[0], kind: 'product-family', manufacturerPartNumber: null, specifications: [{label: '판매 구성 표기', value: '보증 확인 필요'}] };
  const gaps = detailCoverage(fixture, { hasPhoto: true, hasBuyingNotes: true, criteria: [{label: '발열 실측', met: null}] });
  assert.ok(gaps.some(gap => gap.field === 'exact-model')); assert.ok(!gaps.some(gap => gap.field === 'part-number'));
  assert.ok(gaps.some(gap => gap.kind === 'seller-condition')); assert.ok(!gaps.some(gap => gap.kind === 'measurement'));
  assert.ok(!gaps.some(gap => gap.field === 'buying-notes' || gap.field === 'photo'));
});
test('a held field never blocks other gaps; changed evidence and elapsed holds reopen work', () => {
  const row = { fingerprint: 'one', gaps: [{field: 'dram'}, {field: 'photo'}] };
  const receipt = { fingerprint: 'one', fields: ['dram'], nextReviewAt: '2026-12-09T08:00:00Z', reason: 'not disclosed' };
  assert.deepEqual(reviewDisposition(row, [receipt], now).pendingGaps, [{field: 'photo'}]);
  assert.equal(reviewDisposition(row, [{...receipt, fields: ['dram', 'photo']}], now).status, 'held');
  assert.equal(reviewDisposition({...row, fingerprint: 'two'}, [receipt], now).pendingGaps.length, 2);
  assert.equal(reviewDisposition(row, [receipt], now + 8*86400000).pendingGaps.length, 2);
});
test('queue persists complete catalog coverage, review holds and excludes a concurrent writer', () => {
  const parent = path.join(root, 'ops/private'); fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(path.join(parent, 'detail-test-'));
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const run = (...args) => spawnSync(process.execPath, ['--experimental-strip-types', 'ops/catalog/detail-queue.mjs', ...args, '--state-dir', dir], { cwd: root, encoding: 'utf8', env });
  try {
    assert.equal(run('plan').status, 0);
    const queue = JSON.parse(fs.readFileSync(path.join(dir, 'queue.json'), 'utf8'));
    assert.equal(queue.summary.totalProducts, products.length); assert.equal(new Set(queue.products.map(row => row.productId)).size, products.length);
    const row = queue.products[0];
    const receipt = { productId: row.productId, fingerprint: row.fingerprint, fields: row.gaps.map(gap => gap.field), checkedAt: new Date().toISOString(), outcome: 'exact-option-needed', reason: 'fixture', sources: ['https://example.com/spec'] };
    const input = path.join(dir, 'receipt.json'); fs.writeFileSync(input, JSON.stringify(receipt));
    assert.equal(run('record-review', '--input', input).status, 0);
    assert.ok(!JSON.parse(fs.readFileSync(path.join(dir, 'review-next.json'), 'utf8')).products.some(next => next.productId === row.productId));
    fs.mkdirSync(path.join(dir, '.detail-queue.lock')); assert.notEqual(run('plan').status, 0);
  } finally {
    // Keep cleanup constrained to this test's generated directory.
    assert.ok(path.resolve(dir).startsWith(path.resolve(parent) + path.sep));
    const clean = directory => { for (const item of fs.readdirSync(directory, { withFileTypes: true })) { const target = path.join(directory, item.name); if (item.isDirectory()) clean(target); else fs.unlinkSync(target); } fs.rmdirSync(directory); };
    clean(dir);
  }
});
