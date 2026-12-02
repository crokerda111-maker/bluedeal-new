import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import { mergeCatalogProducts } from '../../src/lib/catalogMerge.ts';
import { enrichCatalogProducts } from '../../src/lib/catalogEnrichment.ts';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
export const baseProducts = () => mergeCatalogProducts(read('src/content/products/catalog.json').products, read('src/content/products/reviewedFullPcs.json'));
export const catalogProducts = () => enrichCatalogProducts(baseProducts(), read('src/content/products/growth-reviewed.json'));
const hooks = registerHooks({resolve(specifier, context, next) {
  return next(['./productFilters', './productBuyingNotes'].includes(specifier) ? specifier + '.ts' : specifier, context);
}});
export const { getProductBuyingNotes } = await import('../../src/lib/productBuyingNotes.ts');
export const { assessComponentQuality } = await import('../../src/lib/componentQuality.ts');
hooks.deregister();
