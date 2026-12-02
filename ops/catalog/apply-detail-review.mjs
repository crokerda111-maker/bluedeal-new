import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

export function applyDetailReview(products, existing, packet, now = Date.now()) {
  if (!Array.isArray(packet.products) || !packet.products.length) throw new Error('EMPTY_DETAIL_REVIEW');
  const ids = new Set();
  const url = value => { try { const parsed = new URL(value); return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port; } catch { return false; } };
  const entries = packet.products.map(entry => {
    const product = products.find(product => product.id === entry.id);
    if (!product || entry.expectedName !== product.name || ids.has(entry.id)) throw new Error('DETAIL_MODEL_MISMATCH');
    ids.add(entry.id);
    const time = Date.parse(`${entry.checkedOn}T00:00:00+09:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedOn ?? '') || !Number.isFinite(time) || time > now || now - time > 7 * 86_400_000) throw new Error('DETAIL_CHECK_DATE_INVALID');
    if (![entry.headline, entry.advantage, entry.caution].every(value => typeof value === 'string' && value.trim()) || !url(entry.source)) throw new Error('DETAIL_CONTENT_REQUIRED');
    if (!Array.isArray(entry.facts) || !entry.facts.length || entry.facts.length > 100 || new Set(entry.facts.map(fact => fact.key)).size !== entry.facts.length) throw new Error('DETAIL_FACTS_INVALID');
    const previous = existing.products.find(value => value.id === entry.id);
    if (previous?.facts.some(fact => !entry.facts.some(next => next.key === fact.key))) throw new Error('DETAIL_EXISTING_FACTS_REQUIRE_REVIEW');
    for (const fact of entry.facts) {
      if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(fact.key) || typeof fact.value !== 'string' || !fact.value.trim() || typeof fact.label !== 'string' || !fact.label.trim() || !url(fact.source ?? entry.source)) throw new Error('DETAIL_FACT_INVALID');
      // This file is a manufacturer-specification overlay. Independent measurements belong in their own sourced records.
      if (/Test$|Benchmark$|Thermals$|fixedMemoryDie/.test(fact.key)) throw new Error('INDEPENDENT_EVIDENCE_REQUIRED');
    }
    return Object.fromEntries(Object.entries({ id: entry.id, expectedName: entry.expectedName, checkedOn: entry.checkedOn,
      headline: entry.headline, advantage: entry.advantage, caution: entry.caution, source: entry.source,
      manufacturerPartNumber: entry.manufacturerPartNumber, facts: entry.facts }).filter(([, value]) => value !== undefined));
  });
  // Validate the entire batch before replacing anything; preserve untouched entries and their dates.
  return { ...existing, products: [...existing.products.filter(entry => !ids.has(entry.id)), ...entries] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const input = process.argv[2];
  if (!input) throw new Error('Usage: apply-detail-review.mjs <verified-review.json>');
  const { root, read, baseProducts } = await import('./detail-catalog.mjs');
  const target = path.join(root, 'src/content/products/growth-reviewed.json');
  const next = applyDetailReview(baseProducts(), read('src/content/products/growth-reviewed.json'), JSON.parse(fs.readFileSync(path.resolve(input), 'utf8')));
  const temporary = `${target}.${randomUUID()}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(next, null, 2) + '\n');
  fs.renameSync(temporary, target);
  console.log(JSON.stringify({ reviewedProducts: next.products.length }));
}
