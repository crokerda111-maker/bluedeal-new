import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { priceBenefits } from '../../src/lib/priceBenefits.ts';
import { filterPrices, readPriceFilters } from '../../src/lib/priceFilters.ts';

registerHooks({ resolve(specifier, context, next) {
  if (['./affiliate', './dailyPc', './pcModelNames', './priceBenefits'].includes(specifier)) {
    return next(`${specifier}.ts`, context);
  }
  return next(specifier, context);
} });
const { bestSinglePartDiscount, chooseDailyPartQuote } = await import('../../src/lib/dailyPartQuote.ts');

const offer={id:'fixture',name:'Fixture',price:400000,shippingFee:3000,couponPrice:376000,couponNote:'당일 발급 쿠폰',couponStartsOn:'2026-11-20',couponEndsOn:'2026-11-25',cardPrice:366000,cardNote:'쿠폰+대상 카드',cardRequiresCoupon:true,cardEndsOn:'2026-11-30'};

test('a coupon+card quote expires at the earlier coupon deadline in Korea time',()=>{
  assert.equal(priceBenefits(offer,Date.parse('2026-11-21T12:00:00+09:00'))[1].endsOn,'2026-11-25');
  assert.ok(priceBenefits(offer,Date.parse('2026-11-25T23:59:59+09:00')).every(q=>q.state==='observed'));
  assert.ok(priceBenefits(offer,Date.parse('2026-11-26T00:00:00+09:00')).every(q=>q.state==='expired'));
});

test('the conditional basket applies one observed discount without assuming coupons stack', () => {
  const parts = [
    { model: 'RAM', ordinary: { total: 600000 }, discounts: [{ kind: 'coupon', total: 580000 }] },
    { model: 'SSD', ordinary: { total: 200000 }, discounts: [{ kind: 'card', total: 170000 }] },
  ];
  const example = bestSinglePartDiscount(parts);
  assert.equal(example.model, 'SSD');
  assert.equal(example.saved, 30000);
  assert.equal(bestSinglePartDiscount([]), undefined);
});
test('coupon-only dates do not expire an independent card quote',()=>{
  const quotes=priceBenefits({...offer,cardRequiresCoupon:false},Date.parse('2026-11-27T00:00:00+09:00'));
  assert.equal(quotes[0].state,'expired');assert.equal(quotes[1].state,'observed');
});
test('conditional offers never replace baseline sorting or imply universally available discounts',()=>{
  const items=[offer,{id:'other',name:'Other',price:390000,shippingFee:3000}];
  assert.deepEqual(filterPrices(items,'motherboard',readPriceFilters({})).map(i=>i.id),['other','fixture']);
  assert.equal(offer.price,400000);
  assert.equal(priceBenefits({...offer,couponNote:undefined,cardNote:undefined},Date.now()).length,0);
});

test('an instant quote ends at the exact Korea-time cutoff, not midnight',()=>{
  const instant={...offer,instantPrice:350000,instantNote:'일부 회원 적용',instantEndsAt:'2026-11-28T04:00:00+09:00'};
  const before=priceBenefits(instant,Date.parse('2026-11-28T03:59:59+09:00'))[0];
  assert.equal(before.kind,'instant');assert.equal(before.state,'observed');
  assert.equal(before.endsAt,instant.instantEndsAt);assert.equal(before.endsOn,undefined);
  assert.equal(priceBenefits(instant,Date.parse('2026-11-28T04:00:00+09:00'))[0].state,'expired');
  assert.deepEqual(filterPrices([instant,{id:'other',name:'Other',price:390000,shippingFee:3000}],'cpu',readPriceFilters({})).map(i=>i.id),['other','fixture']);
});

test('combined card quotes respect an exact coupon cutoff',()=>{
  const mixed={...offer,couponEndsOn:undefined,couponEndsAt:'2026-11-25T04:00:00+09:00'};
  const quotes=priceBenefits(mixed,Date.parse('2026-11-25T04:00:00+09:00'));
  assert.ok(quotes.every(q=>q.state==='expired'));
  assert.equal(quotes[1].endsAt,mixed.couponEndsAt);assert.equal(quotes[1].endsOn,undefined);
});

test('the daily parts basket discards a newer sellout and compares coupon and card prices with delivery', () => {
  const now = Date.parse('2026-11-25T10:00:00+09:00');
  const checkedAt = '2026-11-25T09:00:00+09:00';
  const base = { model: 'Test 1TB', quantity: 1, price: 390000, shipping: 3000, checkedAt,
    availabilityCheckedAt: checkedAt, availability: 'in-stock', source: 'https://www.11st.co.kr/products/10001', goCode: 'base' };
  const sale = { ...base, price: 400000, shipping: 5000, source: 'https://www.11st.co.kr/products/10002', goCode: 'promo', benefits: offer };
  const cheap = { ...base, price: 330000, source: 'https://www.11st.co.kr/products/10003' };
  const soldOut = { ...cheap, availability: 'out-of-stock', availabilityCheckedAt: '2026-11-25T09:20:00+09:00' };
  const basket = chooseDailyPartQuote([cheap, sale, soldOut, base], 1, now);
  assert.equal(basket.total, 393000);
  assert.equal(basket.goCode, 'base');
  assert.deepEqual(basket.discounts.map(({ kind, total, goCode }) => [kind, total, goCode]),
    [['coupon', 381000, 'promo'], ['card', 371000, 'promo']]);
  assert.equal(chooseDailyPartQuote([soldOut, { ...cheap, quantity: 2 }], 2, now), undefined);
  assert.deepEqual(chooseDailyPartQuote([{ ...sale, quantity: 2 }], 2, now).discounts, []);
  const twoUnitSale = { ...sale, quantity: 2, orderBenefits: { couponPrice: 760000, couponNote: '두 개 주문 합계에서 4만원 할인' } };
  assert.deepEqual(chooseDailyPartQuote([twoUnitSale], 2, now).discounts.map(({ kind, total }) => [kind, total]), [['coupon', 765000]]);
  assert.equal(chooseDailyPartQuote([twoUnitSale, { ...twoUnitSale, price: null, shipping: null,
    availability: 'out-of-stock', availabilityCheckedAt: '2026-11-25T09:25:00+09:00' }], 2, now), undefined);
  assert.equal(chooseDailyPartQuote([{ ...base, checkedAt: '2026-11-24T23:59:59+09:00' }], 1, now), undefined);
});

test('ordinary basket price uses the automatic order price including shipping and ignores uncertain stacking', () => {
  const checkedAt = '2026-11-30T09:00:00+09:00';
  const now = Date.parse(checkedAt);
  const regular = { model: 'Fixture', quantity: 1, price: 100000, shipping: 0, checkedAt,
    availabilityCheckedAt: checkedAt, availability: 'in-stock', source: 'https://www.11st.co.kr/products/10001' };
  const promotion = { ...regular, price: 110000, shipping: 3000, source: 'https://www.11st.co.kr/products/10002',
    orderBenefits: { instantApplied: true, instantPrice: 88000, instantNote: 'Public order total',
      instantEndsAt: '2026-11-30T17:00:00+09:00', cardPrice: 85000, cardNote: 'One qualified card payment' } };
  const membership = { ...regular, source: 'https://www.11st.co.kr/products/10003',
    benefits: { instantPrice: 90000, instantNote: 'Member checkout only' } };
  const result = chooseDailyPartQuote([regular, promotion, membership], 1, now);
  assert.equal(result.total, 100000);
  assert.equal(result.ordinary.total, 91000);
  assert.equal(result.ordinary.source, promotion.source);
  assert.equal(bestSinglePartDiscount([result]).saved, 3000);
  assert.equal(chooseDailyPartQuote([regular, promotion], 1, Date.parse('2026-11-30T17:00:00+09:00')).ordinary.total, 100000);
});

test('a verified Hi-Mart product can replace a sold-out source in the basket', () => {
  const checkedAt = '2026-11-30T09:24:00+09:00';
  const now = Date.parse(checkedAt);
  const source = 'https://www.e-himart.co.kr/app/goods/goodsDetail?goodsNo=0059138354';
  const live = { model: 'PSU Black', quantity: 1, price: 59000, shipping: 3000, checkedAt,
    availabilityCheckedAt: checkedAt, availability: 'in-stock', source };
  const sold = { ...live, availability: 'out-of-stock', source: 'https://www.compuzone.co.kr/product/product_detail.htm?ProductNo=1215616' };
  const otherPath = { ...live, price: 10000, source: 'https://www.e-himart.co.kr/app/display/main' };
  const unverifiedQuery = { ...live, price: 10000, source: source + '&redirect=elsewhere' };
  assert.equal(chooseDailyPartQuote([live, sold, otherPath, unverifiedQuery], 1, now).ordinary.total, 62000);
});
