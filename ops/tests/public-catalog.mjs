import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { mergeCatalogProducts } from '../../src/lib/catalogMerge.ts';
import { enrichCatalogProducts } from '../../src/lib/catalogEnrichment.ts';
const read=file=>JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
export function publicCatalogFixture() {
  const data=read('src/content/products/catalog.json');
  const products=enrichCatalogProducts(mergeCatalogProducts(data.products,read('src/content/products/reviewedFullPcs.json')),read('src/content/products/growth-reviewed.json'));
  return {...data,products,entries:products.length,catalogHash:createHash('sha256').update(JSON.stringify(products)).digest('hex')};
}
