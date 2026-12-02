import test from 'node:test';
import assert from 'node:assert/strict';
import {applyObservation} from '../catalog/apply-observation.mjs';
const now=Date.parse('2026-12-02T07:00:00Z');
const item={id:'offer',name:'Exact 1TB',price:100000,shippingFee:2500,checkedAt:'2026-11-20T00:00:00Z',availabilityCheckedAt:'2026-11-20T00:00:00Z',couponPrice:90000,cardPrice:80000};
const row={state:'confirmed',offerId:'offer',productId:'model',name:item.name,url:'https://merchant.example/item/1',previousPrice:100000,previousCheckedAt:item.checkedAt,price:99000,shippingFee:2500,quantityOneVerified:true,quantityOneTotal:99000,ordinaryDeliveredKRW:101500,availability:'in-stock',checkedAt:new Date(now).toISOString(),shippingNote:'verified shipping',priceNote:'ordinary price'};
const apply=(change={},source=item)=>applyObservation(source,{...row,...change},row.url,'model',now);
test('new actual quote removes stale personal benefits and preserves unrelated facts',()=>{
  const next=apply({}, {...item,ssdDram:'present'});
  assert.equal(next.price,99000);assert.equal(next.ssdDram,'present');assert.equal(next.checkedAt,row.checkedAt);
  assert.ok(!('couponPrice' in next));assert.ok(!('cardPrice' in next));assert.equal(item.price,100000);
});
test('sold out only changes availability and does not create price history',()=>{
  const stock={...row,state:'sold-out',availability:'out-of-stock',reason:'merchant sold out'};delete stock.price;
  const next=applyObservation(item,stock,row.url,'model',now);
  assert.equal(next.price,item.price);assert.equal(next.checkedAt,item.checkedAt);assert.equal(next.availabilityCheckedAt,row.checkedAt);assert.equal(next.availability,'out-of-stock');
});
test('newer public data or changed URL/name/owner cannot be silently overwritten',()=>{
  for(const change of [{previousPrice:1},{previousCheckedAt:'2026-11-21T00:00:00Z'},{name:'Exact 2TB'},{url:'https://other.example'},{productId:'other'}])assert.throws(()=>apply(change));
  assert.throws(()=>apply({}, {...item,price:120000}));
});
test('unverified shipping, stock, quantity, future or expired checks are rejected',()=>{
  for(const change of [{shippingFee:null},{quantityOneVerified:false},{ordinaryDeliveredKRW:99000},{availability:'unknown'},{checkedAt:'2027-01-01T00:00:00Z'},{adapter:'seorin-single-option-v1',evidenceSha256:'a'.repeat(64),checkedAt:'2026-12-01T07:00:00Z'}])assert.throws(()=>apply(change));
});
