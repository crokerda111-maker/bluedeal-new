"""Protect selected configurations and conditional totals from misleading prices."""
import json,unittest
from datetime import datetime
from pathlib import Path
R=Path(__file__).resolve().parents[2]
read=lambda p:json.loads((R/p).read_text(encoding='utf-8'))

class HalfPcFollowup(unittest.TestCase):
    def test_selected_parts_and_conditional_totals_stay_bound_to_the_listing(self):
        review=read('ops/catalog/halfpc-option-review-2026-11-22.json')
        products={p['id']:p for p in read('src/content/products/catalog.json')['products']}
        items={p['id']:p for p in read('src/content/prices/halfpc.json')['items']}
        outbound=read('src/content/outbound.generated.json')
        history=read('src/content/price-history.json')['observations']
        at='2026-11-27T12:42:00.000Z'
        expected={
            'reviewed-halfpc-gmarket-4653763736':(2162090,1984130),
            'reviewed-halfpc-gmarket-4653764404':(2220540,2037900),
            'reviewed-halfpc-gmarket-4653763522':(1928340,1769080),
            'reviewed-halfpc-11st-8847096814':(2003780,1923630),
            'reviewed-halfpc-gmarket-4707868341':(1905000,1747600),
        }
        checks={c['productId']:c for c in review['checks']}
        self.assertEqual(len(checks),5)
        self.assertEqual({c['productId'] for c in checks.values() if c['verifiedListingIds']},
                         set(expected)-{'reviewed-halfpc-gmarket-4707868341'})
        self.assertEqual(set(items),{key+'-offer' for key in expected})
        for key,prices in expected.items():
            model=products[key]
            self.assertEqual(model['category'],'halfpc')
            self.assertEqual((model['strengths'],model['issues'],model['reviewSummary']),([],[],None))
            item=items[key+'-offer']
            self.assertEqual([s['id'] for s in model['listings']],[item['id']])
            check=checks.get(key)
            source=check['source'] if check else 'https://item.gmarket.co.kr/Item?goodscode=4707868341'
            self.assertEqual(outbound[item['goCode']]['originalUrl'],source)
            observed=item['checkedAt']
            self.assertGreaterEqual(datetime.fromisoformat(observed),datetime.fromisoformat(at))
            self.assertIn(dict(offerId=item['id'],checkedAt=observed,price=item['price'],shippingFee=item['shippingFee']),history)
            self.assertTrue(any(s['url']==source and s['observedAt']==observed and s['kind']=='retailer-listing' for s in model['sources']))
            if observed==at:
                self.assertEqual(item['availabilityCheckedAt'],at)
                self.assertEqual((item['price'],item['couponPrice']),prices)
                self.assertEqual((item['shippingFee'],item['availability']),(0,'in-stock'))
                self.assertNotIn('cardPrice',item)
                self.assertNotIn('cardEndsAt',item)
            if 'couponPrice' in item:
                self.assertLess(item['couponPrice'],item['price'])
                self.assertTrue(item['couponNote'])
            if check:
                self.assertEqual(check['verifiedListingIds'],[item['id']])
                self.assertLess(datetime.fromisoformat(check['observedAt']),datetime.fromisoformat(at))
            if 'gmarket' in key and observed==at:
                self.assertIn('8%',item['couponNote'])
                self.assertIn('5,000원',item['couponNote'])
                self.assertIn('주문서',item['couponNote'])
            if not check:
                self.assertIn('270K Plus',item['spec'])
                self.assertIn('DAVEN D7 MESH 블랙',item['spec'])
                self.assertTrue(any('DRX70' in note and 'DAVEN D7' in note for note in model['notes']))
            elif 'selectedOptions' in check:
                # The November 22 card campaign and original RAM belong to the old observation.
                promo=check['cardPromotion']
                self.assertEqual((promo['minimumPayment'],promo['maximumDiscount'],promo['endsLabel']),(300000,10000,'~11/30'))
                self.assertFalse(promo['exactEndTimeVerified'] or promo['eligibilityVerified'] or promo['stackingVerified'])
                choices={c['field']:c['value'] for c in check['selectedOptions']}
                self.assertEqual(len(choices),5)
                if key.endswith(('4653763736','4653763522')):
                    self.assertEqual(choices['메모리'],'킹뱅크 DDR5 6000 32GB 블랙 (16GBx2)')
                    choices['메모리']='타무즈 DDR5-5600 CL46 32GB (16GB×2)'
                selected={s['label'].split(' · ')[1]:s['value'] for s in model['specifications'] if s['label'].startswith('확인한 선택 · ')}
                self.assertEqual(selected,choices)
                self.assertEqual(item['spec'],' · '.join(field+' '+value for field,value in choices.items()))
                self.assertIn('프리도스',item['spec'])
            else:
                self.assertFalse(check['optionalAddonsSelected'])
                self.assertFalse(check['couponConditionsVerified'])
                self.assertEqual((check['couponBefore'],check['couponAfter']),prices)
                self.assertEqual(check['couponBefore']-check['couponAfter'],check['couponAmount'])
                if observed==at:
                    self.assertEqual(item['price']-item['couponPrice'],check['couponAmount'])
                    self.assertIn('자격·중복',item['couponNote'])
                self.assertIn('7800X3D',item['spec'])

    def test_same_title_does_not_merge_different_cases_or_unverified_headlines(self):
        models={p['id']:p for p in read('src/content/products/catalog.json')['products']}
        black=models['reviewed-halfpc-gmarket-4653763736']
        white=models['reviewed-halfpc-gmarket-4653764404']
        self.assertNotEqual(black['id'],white['id'])
        specs=lambda m:' '.join(s['value'] for s in m['specifications'])
        self.assertIn('DAVEN D7',specs(black));self.assertIn('DLX21',specs(white))
        self.assertIn('타무즈',specs(black));self.assertNotIn('킹뱅크',specs(black));self.assertIn('PNY',specs(white))
        kream=models['reviewed-halfpc-kream-1109437']
        self.assertEqual(kream['listings'],[])
        original=next(c for c in read('ops/catalog/halfpc-option-review-2026-11-22.json')['checks'] if c['productId']==kream['id'])
        self.assertEqual((original['status'],original['verifiedListingIds']),('headline-benefits-and-unit-unconfirmed',[]))
        self.assertIn('판매처 일시 품절 표시',kream['features'])
        self.assertTrue(any(s['url']==original['source'] and s['kind']=='retailer-availability' and
                            s['observedAt']=='2026-11-27T12:42:00.000Z' for s in kream['sources']))

if __name__=='__main__':unittest.main()
