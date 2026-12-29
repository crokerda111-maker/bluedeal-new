"""Current tuple totals and unavailable base choices must remain distinct."""
import copy,json,unittest
from pathlib import Path
from ops.catalog.apply_reviewed_systems import validate_offers
from ops.collector.build_prices import parse_now
R=Path(__file__).resolve().parents[2]
read=lambda p:json.loads((R/p).read_text(encoding='utf-8'))

class PcSelectedOptions(unittest.TestCase):
    def test_every_new_price_belongs_to_its_observed_selected_tuple(self):
        review=read('ops/catalog/pc-option-review-2026-11-21.json');checks=review['checks']
        self.assertEqual((len(checks),review['verifiedQuotes'],review['defaultOptionUnavailable'],review['selectionFields']),(16,13,3,51))
        items={r['id']:r for r in read('src/content/prices/fullpc.json')['items']}
        outbound=read('src/content/outbound.generated.json')
        expected={'3951478263':3723290,'4428358112':5744430,'4577261087':5637820,'4463680822':3616480,'4427752068':3498930,'4355054602':3085000,'4432429738':3375530,'4685925482':2456380,'4427748101':2288000,'4638008638':3616960,'4366263439':5659230,'4890427920':5769120,'4895851667':2835000}
        # Re-observations supersede only their own original option tuple.
        updated={
            '3951478263':('2026-11-24T09:08:21.518Z',3723290,None,3721290,'NH농협카드'),
            '4355054602':('2026-11-27T12:42:00.000Z',3149340,2867400,2667400,'11월 30일'),
            '4685925482':('2026-11-27T13:13:01.622Z',2499890,2294900,2094900,'11월 30일'),
            '4638008638':('2026-12-01T19:21:00+09:00',2989020,2744900,2544900,'12월 4일'),
            '4366263439':('2026-11-27T13:13:01.622Z',5380320,4944900,4744900,'11월 30일'),
        }
        history=read('src/content/price-history.json')['observations']
        reviews={r['productId']:r for r in read('src/content/fullPcReviews.json')}
        products={p['id']:p for p in read('src/content/products/catalog.json')['products']}
        seen=set()
        for check in checks:
            if not check['verifiedListingIds']:continue
            self.assertEqual(len(check['verifiedListingIds']),1)
            item=items[check['verifiedListingIds'][0]];code=check['source'].split('goodscode=')[1]
            self.assertEqual(outbound[item['goCode']]['originalUrl'],check['source'])
            self.assertEqual((item['id'],item['seller'],item['shippingFee']),(check['productId']+'-offer',check['seller'],0))
            self.assertIn(dict(offerId=item['id'],checkedAt=item['checkedAt'],price=item['price'],shippingFee=0),history)
            observed=parse_now(item['checkedAt'])
            if code not in updated and observed==parse_now(check['observedAt']):
                self.assertEqual((item['price'],item['availability']),(expected[code],'unknown'))
                self.assertEqual(parse_now(item['checkedAt']),parse_now(check['observedAt']))
                self.assertEqual(item['price']-item['cardPrice'],10000)
                self.assertIn('추가 확인',item['cardNote'])
                for choice in check['selectedOptions']:self.assertIn(choice['field']+': '+choice['value'],item['spec'])
            elif code in updated and observed==parse_now(updated[code][0]):
                at,price,coupon,card,condition=updated[code]
                self.assertGreater(parse_now(at),parse_now(check['observedAt']))
                self.assertEqual((item['checkedAt'],item['availabilityCheckedAt'],item['availability']),(at,at,'in-stock'))
                self.assertEqual((item['price'],item.get('couponPrice'),item['cardPrice']),(price,coupon,card))
                self.assertIn(condition,item['cardNote'])
                if coupon is not None:
                    self.assertIn('쿠폰' if code!='4638008638' else '월첫세일',item['couponNote'])
                    self.assertEqual(coupon-card,200000)
            else:
                previous=updated[code][0] if code in updated else check['observedAt']
                self.assertGreater(observed,parse_now(previous))
                model=products[check['productId']]
                self.assertTrue(any(s['kind']=='retailer-listing' and s['url']==check['source'] and
                                    parse_now(s['observedAt'])==observed for s in model['sources']))
                if code not in updated and check['productId'] in reviews:
                    self.assertEqual(item['spec'],reviews[check['productId']]['priceOption'])
                elif code not in updated:
                    for choice in check['selectedOptions']:
                        self.assertIn(choice['field']+': '+choice['value'],item['spec'])
                for kind in ('coupon','card'):
                    if kind+'Price' in item:
                        self.assertLess(item[kind+'Price'],item['price'])
                        self.assertTrue(item[kind+'Note'])
            if code in updated:
                if code in {'3951478263','4355054602','4638008638'}:
                    self.assertEqual(reviews[check['productId']]['priceOption'],item['spec'])
                else:
                    model=products[check['productId']]
                    for kind in ['retailer-listing','retailer-component-table']:
                        self.assertTrue(any(s['kind']==kind and parse_now(s['observedAt'])==observed and
                            (kind!='retailer-listing' or s['url']==check['source']) for s in model['sources']))
                    fields={s['label'].split(' · ')[1]:s['value'] for s in model['specifications'] if s['label'].startswith('판매처 부품표 · ')}
                    self.assertEqual(item['spec'],' · '.join(fields[k] for k in ('CPU','그래픽카드','메인보드','메모리','SSD','운영체제')))
                    self.assertEqual((fields['케이스'],fields['쿨러'],fields['파워']),
                        ('ABKO G20 EPIC','Cooler Master Hyper 620S ARGB','NZXT C650 80 PLUS Gold') if code=='4685925482'
                        else ('DAVEN D7 Mesh 세븐팬 블랙','Cooler Master Hyper 620S ARGB','쿨러마스터 MWE GOLD 850 V3 ATX3.1 블랙'))
            self.assertNotRegex(item['spec'],r'\b\d+_')
            seen.add(code)
        self.assertEqual(seen,set(expected))
        gre=next(i for i in items.values() if i['id'].endswith('4638008638-offer'))
        self.assertIn('GRE 12GB',gre['name']);self.assertNotIn('RX9070XT',gre['name'])
        sud=next(i for i in items.values() if i['id'].endswith('4895851667-offer'))
        self.assertIn('7800X3D',sud['name']);self.assertIn('5060 Ti',sud['name']);self.assertNotIn('32GB',sud['name'])

    def test_unavailable_defaults_do_not_turn_header_prices_into_quotes(self):
        review=read('ops/catalog/pc-option-review-2026-11-21.json')
        products={m['id']:m for m in read('src/content/products/catalog.json')['products']}
        unavailable=[c for c in review['checks'] if c['status']=='default-option-out-of-stock']
        self.assertEqual(len(unavailable),3)
        for check in unavailable:
            m=products[check['productId']]
            self.assertEqual(m['listings'],[]);self.assertEqual(m['lifecycle'],'unknown')
            self.assertIn('품절',check['blockedChoice'])
            self.assertTrue(any('품절' in s['value'] for s in m['specifications']))

    def test_missing_or_ambiguous_selection_evidence_is_rejected(self):
        at='2026-11-21T01:00:00Z';url='https://item.gmarket.co.kr/Item?goodscode=123'
        row=dict(id='fixture',productId='model',category='fullpc',sourceKey='gmarket:123',url=url,seller='Fixture',spec='RAM 변경없음',price=100,shippingFee=0,checkedAt=at,quantityOneVerified=True,quantityOneTotal=100,quantityTotalKind='ordinary',quantityVerifiedAt=at,availability='unknown',optionSelectionVerified=True,selectedOptions=[dict(field='RAM',value='변경없음')])
        models={'model':dict(category='fullpc',sources=[dict(url=url,kind='retailer-listing',observedAt=at)])};now=parse_now('2026-11-21T12:00:00Z')
        self.assertEqual(validate_offers([row],models,now),{'fixture'})
        for change in [dict(optionSelectionVerified=False),dict(selectedOptions=[]),dict(selectedOptions=[{}]),dict(selectedOptions=[dict(field='RAM',value='')]),dict(selectedOptions=[*row['selectedOptions'],*row['selectedOptions']])]:
            with self.assertRaises(ValueError):validate_offers([dict(row,**change)],models,now)

    def test_selected_black_coupon_total_keeps_its_before_price_and_conditions(self):
        review=read('ops/catalog/pc-followup-review-2026-11-22.json')
        quoted=next(c for c in review['checks'] if c['verifiedListingIds'])
        item=next(i for i in read('src/content/prices/fullpc.json')['items'] if i['id']==quoted['verifiedListingIds'][0])
        self.assertEqual((item['price'],item['couponPrice']),(3196510,3068650))
        self.assertEqual(item['price']-item['couponPrice'],quoted['couponAmount'])
        self.assertEqual(quoted['selectedOptions'],[dict(field='색상선택',value='블랙')])
        self.assertIn('색상선택: 블랙',item['spec'])
        self.assertFalse(quoted['couponConditionsVerified'])
        self.assertIn('추가 확인',item['couponNote'])

    def test_seller_component_table_does_not_become_a_verified_quote_or_quality_score(self):
        review=read('ops/catalog/pc-followup-review-2026-11-22.json')
        pending=next(c for c in review['checks'] if not c['verifiedListingIds'])
        product=next(p for p in read('src/content/products/catalog.json')['products'] if p['id']==pending['productId'])
        self.assertTrue(pending['quantityOneVerified']);self.assertFalse(pending['sellerVerified'])
        self.assertEqual(pending['unitTotalObserved'],5593000)
        self.assertEqual((product['listings'],product['strengths'],product['issues'],product['reviewSummary']),([],[],[],None))
        self.assertEqual(len(pending['sellerComponentSpecifications']),8)
        for spec in pending['sellerComponentSpecifications']:self.assertIn(spec,product['specifications'])
        self.assertTrue(any(s['url']==pending['componentTableSource'] and s['kind']=='retailer-component-table' for s in product['sources']))
        self.assertIn('OS 포함 범위·라이선스',pending['unconfirmedFields'])
        self.assertFalse(any('0058108391' in p['id'] for p in read('src/content/prices/fullpc.json')['items']))

if __name__=='__main__':unittest.main()
