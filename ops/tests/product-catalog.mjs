import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { searchCatalog, summarizeCatalog, catalogHref } from '../../src/lib/productCatalog.ts';
import { productFacetValues } from '../../src/lib/productFilters.ts';

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(['./productFilters', './productBuyingNotes'].includes(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { getProductBuyingNotes } = await import('../../src/lib/productBuyingNotes.ts');
const { assessComponentQuality } = await import('../../src/lib/componentQuality.ts');
hooks.deregister();

const catalog=JSON.parse(fs.readFileSync(new URL('../../src/content/products/catalog.json',import.meta.url),'utf8'));
const products=catalog.products;

test('single-part rubrics show exactly five sourced criteria and never score unverified variants', () => {
  for (const product of products) {
    const evaluation = assessComponentQuality(product);
    if (['fullpc', 'halfpc', 'bundle'].includes(product.category)) {
      assert.equal(evaluation, undefined);
      continue;
    }
    assert.equal(evaluation.criteria.length, 5, product.id);
    assert.ok(evaluation.criteria.every(check => check.met === null || check.evidence?.length), product.id);
    assert.ok(evaluation.points <= evaluation.checked && evaluation.max <= 5, product.id);
    if (!evaluation.exact || evaluation.checked < 5) assert.equal(evaluation.score, null, product.id);
  }
});

test('the SSD rubric distinguishes documented absence from a missing or conflicting DRAM result', () => {
  const product = products.find(entry => entry.id === 'reviewed-fanxiang-s880-1tb');
  const dram = candidate => assessComponentQuality(candidate).criteria.find(criterion => criterion.label === '전용 DRAM 탑재');
  assert.equal(dram(product).met, false);
  assert.equal(dram({ ...product, facts: [], sources: [] }).met, null);
  assert.equal(dram({ ...product, facts: [...product.facts,
    { ...product.facts.find(fact => fact.key === 'dram'), value: 'present' },
  ] }).met, null);
});

test('every exported entry has stable unique page and management identifiers',()=>{
  assert.equal(products.length,catalog.entries);
  assert.equal(new Set(products.map(p=>p.id)).size,products.length);
  assert.equal(new Set(products.map(p=>p.referenceCode)).size,products.length);
  assert.ok(products.every(p=>/^[a-z0-9-]+$/.test(p.id)&&/^BD-[A-F0-9]{10}$/.test(p.referenceCode)));
});

test('case photos use exact catalog options and reviewed default components',()=>{
  const editorial=JSON.parse(fs.readFileSync(new URL('../../src/content/products/editorial.json',import.meta.url),'utf8')).entries;
  const reviews=JSON.parse(fs.readFileSync(new URL('../../src/content/fullPcReviews.json',import.meta.url),'utf8'));
  const cases=editorial.filter(entry=>entry.photo);
  const catalogIds=editorial.flatMap(entry=>entry.catalogIds??[]);
  const partNames=editorial.flatMap(entry=>entry.partNames??[]);
  assert.equal(new Set(catalogIds).size,catalogIds.length);
  assert.equal(new Set(partNames).size,partNames.length);
  assert.ok(catalogIds.every(id=>products.some(p=>p.id===id)));
  assert.ok(reviews.filter(review=>review.configuration).every(review=>cases.some(entry=>entry.partNames?.includes(review.parts.case))));
  for (const expected of ['darkFlash DRX70 MESH RGB 강화유리 블랙','잘만 i8 백사십 터보 블랙','LIAN LI LANCOOL 207 블랙',
    'Fractal Design Pop 2 Air Black TG RGB','1STPlayer 와칠 WA7-K RGB 블랙']) {
    assert.ok(cases.some(entry=>entry.partNames?.includes(expected)),expected);
  }
  const black=cases.find(entry=>entry.catalogIds?.includes('distributor-seorin-1000008774')).photo;
  const white=cases.find(entry=>entry.catalogIds?.includes('distributor-seorin-1000008773')).photo;
  assert.notEqual(black.src,white.src);
  assert.match(black.alt,/블랙/);
  assert.match(white.alt,/화이트/);
  const shopPhotos=JSON.parse(fs.readFileSync(new URL('../../src/content/products/casePhotos.json',import.meta.url),'utf8'));
  const detailedPhotos=new Set(cases.flatMap(entry=>entry.catalogIds??[]));
  assert.ok(Object.keys(shopPhotos).every(id=>products.some(p=>p.id===id&&p.category==='case')&&!detailedPhotos.has(id)));
  for(const [id,photo] of Object.entries(shopPhotos)){
    const product=products.find(p=>p.id===id);
    assert.equal(photo.alt,product.name+' 케이스 외관');
    assert.equal(photo.source,product.sources[0].url);
    assert.equal(new URL(photo.src).protocol,'https:');
  }
  for(const entry of cases){
    assert.equal(new URL(entry.photo.src).protocol,'https:');
    assert.equal(new URL(entry.photo.source).protocol,'https:');
    assert.ok(entry.advantage&&entry.caution);
  }
});

test('manufacturer case families expose exact option photos without altering retail variants',()=>{
  const map=JSON.parse(fs.readFileSync(new URL('../../src/content/products/caseOptions.json',import.meta.url),'utf8'));
  const families=products.filter(p=>p.category==='case'&&p.kind==='product-family');
  assert.deepEqual(Object.keys(map).sort(),families.map(p=>p.id).sort());
  for(const options of Object.values(map)){
    assert.ok(options.length);
    assert.equal(new Set(options.map(v=>v.label)).size,options.length);
    for(const option of options){
      assert.equal(new URL(option.src).protocol,'https:');
      assert.equal(new URL(option.source).hostname,'www.fractal-design.com');
    }
  }
  const terra=map['maker-fractal-case-9a12830c6b1dbfab'];
  assert.deepEqual(terra.map(v=>v.label).sort(),['Terra Graphite','Terra Jade','Terra Silver']);
  assert.equal(new Set(terra.map(v=>v.src)).size,3);
});

test('each single-part detail has usable buying notes with a source', () => {
  const entries = JSON.parse(fs.readFileSync(new URL('../../src/content/products/editorial.json', import.meta.url), 'utf8')).entries;
  const editorial = new Map(entries.flatMap(entry => (entry.catalogIds ?? []).map(id => [id, entry])));
  const standalone = products.filter(product => !['fullpc', 'halfpc', 'bundle'].includes(product.category));
  for (const product of standalone) {
    const published = editorial.get(product.id);
    if (published) {
      assert.equal(new URL(published.source).protocol, 'https:');
      assert.ok(published.advantage && published.caution, product.id);
      continue;
    }
    const notes = getProductBuyingNotes(product);
    assert.ok(notes?.advantage && notes.caution && notes.sources.length, product.id);
  }
});

test('board catalog facets use the manufacturer-verified NVMe slots and separate similarly named variants', () => {
  const { boards } = JSON.parse(fs.readFileSync(new URL('../../src/content/products/motherboard-expansion.json',import.meta.url),'utf8'));
  const media = JSON.parse(fs.readFileSync(new URL('../../src/content/products/motherboard-media.json',import.meta.url),'utf8'));
  const verifiedOffers = JSON.parse(fs.readFileSync(new URL('../../src/content/products/component-verified-retail.json', import.meta.url), 'utf8'));
  const registered = products.filter(product => product.category === 'motherboard');
  assert.deepEqual(boards.flatMap(board => board.ids).sort(), registered.map(product => product.id).sort());
  assert.deepEqual(Object.keys(media).sort(), registered.map(product => product.id).sort());
  for (const board of boards) {
    assert.equal(new Set(board.slots.map(([slot]) => slot)).size, board.slots.length);
    for (const id of board.ids) {
      const product = registered.find(row => row.id === id);
      const fact = product.facts.find(row => row.key === 'nvmeSlots');
      assert.equal(fact.value, String(board.slots.length), id);
      assert.equal(fact.source.url, board.source, id);
      const chipset = product.specifications.find(spec => spec.label === '칩셋').value;
      assert.deepEqual(productFacetValues(product).platform, [chipset.split(' ')[0]], id);
      assert.equal(new URL(media[id].gallery).protocol, 'https:', id);
      assert.deepEqual(productFacetValues(product).boardColor, media[id].white ? ['white'] : undefined, id);
      assert.notEqual(media[id].main, media[id].pcb, id);
      for (const url of [media[id].main, media[id].pcb]) assert.equal(new URL(url).protocol, 'https:', id);
      if (board.newModel) assert.deepEqual(product.listings.map(listing => listing.id),
        verifiedOffers.filter(offer => offer.productId === id).map(offer => offer.listingId), id);
    }
  }
  const byId = id => boards.find(board => board.ids.includes(id));
  assert.equal(byId('reviewed-gigabyte-b850-aorus-elite-p-ice').slots.length, 4);
  assert.equal(byId('reviewed-gigabyte-b850m-aorus-elite-wifi6e-ice').slots.length, 2);
  assert.equal(byId('reviewed-asrock-b850m-pro-a-wifi').asrockAm5, true);
  assert.equal(byId('reviewed-asrock-b860m-livemixer-wifi').asrockAm5, undefined);
});

test('specification notes preserve option uncertainty and scope GPU notices to supported chips', () => {
  const product = products.find(row => row.category === 'gpu' && row.facts?.some(fact => fact.key === 'chip' && fact.value === 'RTX 5060 Ti'));
  const capacity = product.facts.find(fact => fact.key === 'capacity');
  const conflicting = { ...product, facts: [...product.facts, { ...capacity, value: capacity.value === '8' ? '16' : '8' }] };
  const notes = getProductBuyingNotes(conflicting);
  assert.match(notes.advantage, /판매 옵션의 용량/);
  assert.doesNotMatch(notes.advantage, /(?:8|16)GB/);
  assert.match(notes.issue.source, /5665$/);
  assert.ok(!getProductBuyingNotes(products.find(row => row.facts?.some(fact => fact.key === 'chip' && fact.value === 'RTX 5080'))).issue);
  const invalid = { ...product, sources: [], facts: product.facts.map(fact => ({ ...fact, source: { ...fact.source, observedAt: null } })) };
  assert.equal(getProductBuyingNotes(invalid), undefined);
});

test('models, wattage options and families are counted separately',()=>{
  const summary=summarizeCatalog(products);
  assert.equal(summary.models+summary.outputOptions+summary.families,summary.entries);
  assert.equal(summary.discontinued,38);
  const reviewedCooling=JSON.parse(fs.readFileSync(new URL('../../src/content/products/reviewed-cooling.json',import.meta.url),'utf8'));
  const retail=JSON.parse(fs.readFileSync(new URL('../../src/content/products/distributor-retail-reviewed.json',import.meta.url),'utf8'));
  assert.equal(summary.categoryCounts.cooler,242+reviewedCooling.length+retail.additions.filter(p=>p.category==='cooler').length);
  const reviewedCpus=JSON.parse(fs.readFileSync(new URL('../../src/content/products/reviewed-cpus.json',import.meta.url),'utf8'));
  assert.equal(summary.categoryCounts.cpu,reviewedCpus.length+1); // Separate Intel issue dossier.
});

test('all pages of the catalog expose every entry exactly once',()=>{
  const ids=[];const first=searchCatalog(products,{});
  for(let page=1;page<=first.totalPages;page++) ids.push(...searchCatalog(products,{page:String(page)}).items.map(p=>p.id));
  assert.equal(ids.length,products.length);assert.equal(new Set(ids).size,products.length);
});

test('category, brand and excluded discontinued filter compose without implying stock',()=>{
  const psus=searchCatalog(products,{category:'psu',brand:'Seasonic',lifecycle:'exclude-discontinued'},1000);
  assert.equal(psus.total,53);
  assert.ok(psus.items.every(p=>p.lifecycle==='listed-current'&&p.domesticState==='unverified'));
});

test('Unicode-normalized multiple search terms match names and known features',()=>{
  const a=searchCatalog(products,{q:'ＰＥＥＲＬＥＳＳ black',category:'cooler'},1000);
  assert.ok(a.total>0);assert.ok(a.items.every(p=>p.name.toLowerCase().includes('peerless')&&p.name.toLowerCase().includes('black')));
  const b=searchCatalog(products,{q:'CPU 공랭',category:'cooler'},1000);
  assert.ok(b.total>0);
  assert.ok(b.items.every(p=>p.subtype==='cpu-air-cooler'));
  assert.ok(b.items.some(p=>p.id==='reviewed-thermalright-pa120-se-refurb-retailer'));
  assert.deepEqual(b.items.map(p=>p.id),searchCatalog(products,{q:'공랭 CPU',category:'cooler'},1000).items.map(p=>p.id));
});

test('invalid pages and duplicate query values are bounded and deterministic',()=>{
  for(const page of ['-1','1.5','Infinity','999999999999', ['2','3']]) assert.equal(searchCatalog(products,{page}).page,1);
  assert.equal(searchCatalog(products,{page:'999999'}).page,searchCatalog(products,{}).totalPages);
  assert.equal(searchCatalog(products,{category:'not-a-category'}).total,0);
  assert.equal(searchCatalog(products,{category:['cpu','gpu']}).total,products.length);
});

test('pagination links preserve filters and escape text as query parameters',()=>{
  const href=catalogHref({q:'RAM & DDR5',category:'ram',brand:'G.SKILL',lifecycle:''},2);
  const url=new URL(href,'https://bluedeal.co.kr');
  assert.equal(url.searchParams.get('q'),'RAM & DDR5');assert.equal(url.searchParams.get('page'),'2');
});

test('public records separate current offers and scores from sourced review summaries',()=>{
  for(const product of products){
    assert.equal(Boolean(product.reviewSummary?.trim()),product.reviewSources.length>0);
    for(const field of ['price','rating','score','stock','affiliateUrl','goCode','qualityScore']) assert.ok(!(field in product));
    assert.ok(product.sources.length>0);
    for(const source of [...product.sources,...product.reviewSources]){const url=new URL(source.url);assert.equal(url.protocol,'https:');assert.equal(url.username,'');assert.equal(url.password,'');}
  }
});

test('the reviewed Intel issue belongs only to the exact Intel model',()=>{
  const reviewed=products.flatMap(product=>product.issues
    .filter(issue=>/Vmin Shift/i.test(issue.title)).map(issue=>({productId:product.id,issue})));
  assert.deepEqual(reviewed.map(entry=>entry.productId),['intel-core-i7-14700k']);
  assert.ok(reviewed[0].issue.conditions.includes('모든 개별 CPU'));
});

test('case families and mismatched PSU labels retain visible uncertainty',()=>{
  assert.ok(products.filter(p=>p.kind==='product-family').every(p=>p.notes.some(note=>note.includes('제품군'))));
  assert.ok(products.some(p=>p.category==='psu'&&p.notes.some(note=>note.includes('출력'))));
});
