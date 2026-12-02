import { readFile } from 'node:fs/promises';
import { mergeCatalogProducts } from '../../src/lib/catalogMerge.ts';
import { enrichCatalogProducts } from '../../src/lib/catalogEnrichment.ts';
import { priceFreshness } from '../../src/lib/priceFreshness.ts';
const read=async name=>JSON.parse(await readFile(new URL('../../'+name,import.meta.url),'utf8'));
const products=enrichCatalogProducts(mergeCatalogProducts((await read('src/content/products/catalog.json')).products,await read('src/content/products/reviewedFullPcs.json')),await read('src/content/products/growth-reviewed.json'));
const categories=(await read('src/content/priceSnapshot.schema.json')).categories;
const files=await Promise.all(categories.map(async category=>({category,...await read(`src/content/prices/${category}.json`)})));
const now=Date.now();
const offers=files.flatMap(file=>file.items);
const mapped=new Set(products.flatMap(product=>product.listings.map(listing=>listing.id)));
const history=await read('src/content/price-history.json');
console.log(JSON.stringify({checkedAt:new Date(now).toISOString(),catalog:products.length,offers:offers.length,orphanOffers:offers.filter(item=>!mapped.has(item.id)).length,
  freshness:priceFreshness(offers,now),retainedRealObservations:history.observations.length,categories:files.map(file=>({category:file.category,...priceFreshness(file.items,now)}))},null,2));
