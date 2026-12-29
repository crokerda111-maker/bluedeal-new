import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {linkDistributorOffers, linkReviewedDistributorOffers} from '../catalog/distributor-review.mjs';
const review=JSON.parse(fs.readFileSync(new URL('../../src/content/products/distributor-retail-reviewed.json',import.meta.url),'utf8'));
const catalog=JSON.parse(fs.readFileSync(new URL('../../src/content/products/catalog.json',import.meta.url),'utf8')).products;
const prices=['ssd','psu','case','cooler'].map(category=>JSON.parse(fs.readFileSync(new URL('../../src/content/prices/'+category+'.json',import.meta.url),'utf8')));
const history=JSON.parse(fs.readFileSync(new URL('../../src/content/price-history.json',import.meta.url),'utf8'));
const outbound=JSON.parse(fs.readFileSync(new URL('../../src/content/outbound.generated.json',import.meta.url),'utf8'));
test('every reviewed merchant quote belongs to exactly one selected product',()=>{
  const result=linkReviewedDistributorOffers(catalog,review,prices,history,outbound);
  for(const link of review.links){const owners=result.filter(p=>p.listings.some(l=>l.id===link.listingId));assert.equal(owners.length,1);assert.equal(owners[0].id,link.productId);assert.equal(owners[0].domesticState,'listing-observed');}
});
test('unknown quotes, wrong owners, categories and observation times cannot be linked',()=>{
  const product={id:'a',category:'ssd',kind:'model',domesticState:'unverified',listings:[]};
  const quote={id:'q',source:'서린 공식몰',seller:'서린씨앤아이',checkedAt:'2026-11-22T00:00:00Z',goCode:'abcdefgh'};
  const link={productId:'a',listingId:'q',checkedAt:quote.checkedAt};
  assert.throws(()=>linkDistributorOffers([product],[link],[]));
  assert.throws(()=>linkDistributorOffers([product],[{...link,checkedAt:'2026-11-21'}],[{category:'ssd',items:[quote]}]));
  assert.throws(()=>linkDistributorOffers([product],[link],[{category:'psu',items:[quote]}]));
  assert.throws(()=>linkDistributorOffers([product,{...product,id:'b',listings:[{id:'q'}]}],[link],[{category:'ssd',items:[quote]}]));
});
test('unverified personal discounts never replace the recorded ordinary price',()=>{
  for(const link of review.links){const offer=prices.flatMap(p=>p.items).find(p=>p.id===link.listingId);assert.ok(offer.price>0);assert.ok(offer.shippingFee>=0);assert.ok(offer.priceNote.includes('쿠폰'));assert.equal(offer.couponPrice,undefined);assert.equal(offer.cardPrice,undefined);}
});

function refreshFixture() {
  const url = 'https://www.seorinexpress.com/goods/goods_view.php?goodsNo=122';
  const original = { offerId:'offer', checkedAt:'2026-11-01T12:00:00.123456Z', price:100000, shippingFee:2500 };
  const latest = { ...original, checkedAt:'2026-11-03T12:00:00.321456+00:00', price:99000, shippingFee:0 };
  const link = { productId:'model', listingId:'offer', checkedAt:original.checkedAt };
  const decision = { ...link, sourceId:'122', category:'ssd', priceState:'confirmed', checkedAt:original.checkedAt.replace('Z','+00:00'),
    price:original.price, shippingFee:original.shippingFee };
  const product = { id:'model', category:'ssd', kind:'model', domesticState:'unverified', listings:[] };
  const quote = { id:'offer', source:'서린 공식몰', seller:'서린씨앤아이', checkedAt:latest.checkedAt,
    price:latest.price, shippingFee:latest.shippingFee, goCode:'abcdefgh', name:'Exact 1TB' };
  const source = { url, kind:'retailer-listing', observedAt:decision.checkedAt, label:'서린 공식몰 · Exact 1TB' };
  const audit = { schemaVersion:1, decisions:[decision], links:[link], additions:[{ id:product.id, sources:[source] }], enrichments:[] };
  const rows = [original, latest];
  const endpoint = { code:quote.goCode, merchant:'seorinexpress', originalUrl:url };
  const products = [product];
  const payloads = [{ category:'ssd', items:[quote] }];
  const apply = () => linkReviewedDistributorOffers(products, audit, payloads, { schemaVersion:1, observations:rows },
    { abcdefgh:endpoint }, Date.parse('2026-11-04T00:00:00Z'));
  return { apply, products, audit, payloads, quote, decision, link, source, rows, endpoint, original, latest };
}

test('a new observed price is linkable without overwriting the original identity review or storing a price in the model', () => {
  const f = refreshFixture();
  const before = structuredClone({ audit:f.audit, prices:f.payloads, history:f.rows });
  assert.throws(() => linkDistributorOffers(f.products, f.audit.links, f.payloads), /INVALID_DISTRIBUTOR_OFFER_LINK/);
  const [model] = f.apply();
  assert.deepEqual(model.listings, [{ id:'offer', merchant:'서린 공식몰', seller:'서린씨앤아이', pricePage:'/prices/ssd#offer' }]);
  assert.deepEqual({ audit:f.audit, prices:f.payloads, history:f.rows }, before);
  assert.deepEqual(f.products[0].listings, []);
});

test('a refreshed merchant listing needs both exact prices, option, timestamps, merchant route and unique ownership', () => {
  const edits = [
    f => f.rows.shift(),
    f => f.rows.pop(),
    f => f.rows.push({ ...f.latest, price:1 }),
    f => f.rows.push({ ...f.latest, checkedAt:'2026-11-03T18:00:00Z' }),
    f => { f.original.price++; },
    f => { f.latest.shippingFee++; },
    f => { f.link.checkedAt = f.link.checkedAt.replace('456Z','459Z'); },
    f => { f.decision.priceState = 'pending'; },
    f => { f.decision.category = 'psu'; },
    f => { f.source.observedAt = f.latest.checkedAt; },
    f => { f.quote.name = 'Exact 2TB'; },
    f => { f.quote.source = 'Other'; },
    f => { f.quote.seller = 'Other'; },
    f => { f.endpoint.originalUrl = f.endpoint.originalUrl.replace('122','123'); },
    f => { f.endpoint.merchant = 'other'; },
    f => { f.endpoint.code = 'wrong'; },
    f => { f.payloads[0].items.push({ ...f.quote }); },
    f => {
      f.products[0].listings = [{ id:'offer' }];
      f.products.unshift({ ...f.products[0], id:'other' });
    },
  ];
  for (const stamp of ['2026-11-04T12:00:00Z', '2026-10-30T00:00:00Z', '2026-11-03', 'invalid']) {
    edits.push(f => { f.latest.checkedAt = f.quote.checkedAt = stamp; });
  }
  for (const edit of edits) {
    const f = refreshFixture();
    edit(f);
    assert.throws(f.apply, /INVALID_DISTRIBUTOR_OFFER_LINK/, edit.toString());
  }
});
