import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { mergeCatalogProducts } from '../../src/lib/catalogMerge.ts';
import { enrichCatalogProducts } from '../../src/lib/catalogEnrichment.ts';
import { latestPriceCheck, normalizeOfferSpecifications } from '../../src/lib/priceFreshness.ts';
import { observedPriceHistory } from '../../src/lib/priceHistory.ts';
import { listingSearchMetadata, publicContentSummary } from '../../src/lib/searchMetadata.ts';
import { priceRecordPage, listingPriceHref, pageQueryHref } from '../../src/lib/pricePagination.ts';
import { readSavedProducts, toggleSavedProduct } from '../../src/lib/savedProducts.ts';
import { GUIDE_POSTS } from '../../src/content/guides.ts';
const read = file => JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
const products=enrichCatalogProducts(mergeCatalogProducts(read('src/content/products/catalog.json').products,read('src/content/products/reviewedFullPcs.json')),read('src/content/products/growth-reviewed.json'));
const hooks=registerHooks({resolve(specifier,context,next){return next(['./productFilters','./productBuyingNotes'].includes(specifier)?specifier+'.ts':specifier,context);}});
const {assessComponentQuality}=await import('../../src/lib/componentQuality.ts');hooks.deregister();

test('reviewed exact SSD facts reach both the model rubric and every owned seller offer',()=>{
  const pro=products.find(p=>p.id==='curated-samsung-990-pro-2tb');
  const criteria=assessComponentQuality(pro).criteria;
  assert.equal(criteria.find(c=>c.label==='TLC 낸드 확인').met,true);
  assert.equal(criteria.find(c=>c.label==='NVMe 순차 읽기 5,000MB/s 이상').met,true);
  assert.equal(criteria.find(c=>c.label==='제조사 보증 5년 이상').met,true);
  assert.equal(pro.manufacturerPartNumber,'MZ-V9P2T0BW');
  const evo=products.find(p=>p.id==='curated-samsung-990-evo-plus-1tb');
  const ids=new Set(evo.listings.map(l=>l.id));
  const offers=normalizeOfferSpecifications(read('src/content/prices/ssd.json').items,products).filter(o=>ids.has(o.id));
  assert.ok(offers.length>=2);assert.ok(offers.every(o=>o.ssdDram==='absent'));
});

test('merged production catalog owns every price observation exactly once',()=>{
  const owners=products.flatMap(p=>p.listings.map(l=>l.id));
  const categories=read('src/content/priceSnapshot.schema.json').categories;
  const offers=categories.flatMap(c=>read(`src/content/prices/${c}.json`).items);
  assert.equal(new Set(products.map(p=>p.id)).size,products.length);
  for(const offer of offers)assert.equal(owners.filter(id=>id===offer.id).length,1,offer.id);
});

test('freshness summaries use actual observations and never the file generation timestamp',()=>{
  assert.equal(latestPriceCheck([{id:'a',checkedAt:'2026-11-25T03:00:00Z'},{id:'b',checkedAt:'2026-12-02T05:00:00Z'}]),'2026-12-02T05:00:00Z');
  for(const category of read('src/content/priceSnapshot.schema.json').categories){const data=read(`src/content/prices/${category}.json`);assert.equal(data.updatedAt,latestPriceCheck(data.items),category);}
});

test('two sparse observations cannot masquerade as a 7-day low; daily coverage and fresh current quote are required',()=>{
  const now=Date.parse('2026-12-02T03:00:00Z');const item={id:'fixture',price:100,checkedAt:new Date(now).toISOString()};
  const sparse=[{offerId:'fixture',price:80,checkedAt:'2026-11-22T03:00:00Z'},{offerId:'fixture',price:100,checkedAt:item.checkedAt}];
  assert.equal(observedPriceHistory(item,sparse,now).low7d,null);
  const daily=Array.from({length:7},(_,i)=>({offerId:'fixture',price:100-i,checkedAt:new Date(now-i*86400000).toISOString()}));
  assert.equal(observedPriceHistory(item,daily,now).low7d,94);
  assert.equal(observedPriceHistory(item,daily,now).low30d,null);
  assert.equal(observedPriceHistory(item,daily,now+25*3600000).low7d,null);
});

test('unfiltered continuation pages have their own canonical, while searches stay noindex and metadata is bounded',()=>{
  assert.deepEqual(listingSearchMetadata('/prices/ssd',{page:'2',q:'',sort:'total-asc'},5),{page:2,filtered:false,canonical:'/prices/ssd?page=2'});
  assert.equal(listingSearchMetadata('/prices/ssd',{q:'990',page:'2'},5).filtered,true);
  assert.equal(listingSearchMetadata('/prices/ssd',{page:'999999'},5).canonical,'/prices/ssd?page=5');
  assert.equal(listingSearchMetadata('/prices/ssd',{page:['2','3']},5).filtered,true);
  assert.equal(publicContentSummary('## 설명 https://example.test/ 비공개검색어아님','fallback'),'설명 비공개검색어아님');
});

test('record pagination can reveal a deep-linked offer and preserves filters without keeping a stale target',()=>{
  const items=Array.from({length:35},(_,i)=>({id:`offer-${i}`}));
  assert.equal(priceRecordPage(items,{offer:'offer-30'}).page,3);
  assert.ok(priceRecordPage(items,{offer:'offer-30'}).items.some(x=>x.id==='offer-30'));
  assert.equal(listingPriceHref('/prices/ssd#offer-30'),'/prices/ssd?offer=offer-30#offer-30');
  assert.equal(pageQueryHref('/prices/ssd',{q:'990',offer:'offer-30'},'recordPage',2,'price-records'),'/prices/ssd?q=990&recordPage=2#price-records');
});

test('saved IDs are bounded and contain only public identifiers; removal keeps the remaining order',()=>{
  assert.deepEqual(readSavedProducts('["valid-id","../admin","valid-id",123]'),['valid-id']);
  assert.deepEqual(readSavedProducts('{bad'),[]);
  assert.equal(readSavedProducts(JSON.stringify(Array.from({length:40},(_,i)=>'id-'+i))).length,30);
  assert.deepEqual(toggleSavedProduct(['a','b'],'a'),['b']);
});

test('all four guides have usable sections, exact source references and live internal product targets',()=>{
  assert.equal(GUIDE_POSTS.length,4);
  for(const guide of GUIDE_POSTS){assert.ok(guide.description&&guide.faq.length&&guide.sections.length>=3);for(const section of guide.sections)for(const index of section.sourceIndexes??[])assert.match(guide.sources[index].url,/^https:\/\//);for(const link of guide.relatedLinks??[])if(link.href.startsWith('/products/'))assert.ok(products.some(p=>link.href==='/products/'+p.id),link.href);}
});

test('manufacturer heat pipe dimensions retain the pipe count in cooler scoring',()=>{
  const cooler=products.find(p=>p.id==='maker-thermalright-cooler-f9e3ebbfd1b8975f');
  assert.equal(assessComponentQuality(cooler).criteria.find(c=>c.label==='히트파이프 5개 이상').met,true);
});

test('manufacturer warranty range can establish a minimum without assuming a local term',()=>{
  const cooler=products.find(p=>p.id==='maker-thermalright-cooler-c2fee3f0d5577fe1');
  assert.equal(assessComponentQuality(cooler).criteria.find(c=>c.label==='제조사 보증 3년 이상').met,true);
});
