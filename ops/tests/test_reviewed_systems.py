"""Keep incomplete BOMs and conditional payment totals out of ordinary-price facts."""
import json
from pathlib import Path
import unittest
from ops.catalog.apply_reviewed_systems import validate_offers
from ops.catalog.store import merchant_identity
from ops.collector.build_prices import parse_now
ROOT=Path(__file__).resolve().parents[2]
read=lambda p:json.loads((ROOT/p).read_text(encoding='utf-8'))

class ReviewedSystems(unittest.TestCase):
    def test_incomplete_scope_and_unknown_bom_remain_explicit(self):
        r=read('ops/catalog/systems-review-2026-11-21.json')
        self.assertEqual(r['totalCandidatePosts'],dict(halfpc=8,fullpc=101))
        for category in ['halfpc','fullpc']:
            reviewed=sum(p['category']==category for p in r['posts'])
            self.assertEqual(r['reviewedPosts'][category],reviewed)
            self.assertEqual(r['remainingPosts'][category],r['totalCandidatePosts'][category]-reviewed)
        models=read('src/content/products/reviewed-systems.json')
        self.assertTrue(models)
        findings={
            '4638008638':(1,['12GB GRE 모델']),
            '4529465563':(2,['SSD 출고 품번과 낸드 유형']),
            '4338417409':(1,['기본 파워가 그래픽카드 권장 출력을 밑돎','기본 메모리 24GB 한 장']),
            '4577329514':(1,['SSD 낸드와 파워 출고 품번']),
        }
        reviews={p['productId']:p for p in read('src/content/fullPcReviews.json')}
        documented={m['id'] for m in models if m['strengths'] or m['issues']}
        self.assertEqual(documented,{'reviewed-fullpc-gmarket-'+code for code in findings})
        for m in models:
            self.assertIsNone(m['reviewSummary'])
            self.assertEqual(m['reviewSources'],[])
            if m['id'] in documented:
                count,titles=findings[m['id'].split('-')[-1]]
                self.assertEqual(len(m['strengths']),count)
                self.assertEqual([i['title'] for i in m['issues']],titles)
                self.assertIn(m['id'],reviews)
                for finding in m['strengths']+m['issues']:
                    self.assertTrue(finding['conditions'] and (finding.get('detail') or finding.get('summary')))
                    self.assertTrue(any(s['kind']=='retailer-component-table' for s in finding['sources']))
                    self.assertTrue(all(s['url'].startswith('https://') and s['observedAt'] for s in finding['sources']))
            specs={s['label']:s['value'] for s in m['specifications']}
            if '정확한 전체 부품 목록(BOM)' in specs:
                self.assertEqual(specs['정확한 전체 부품 목록(BOM)'],'추가 확인 필요')
            elif m['id']=='reviewed-halfpc-kream-1109437':
                self.assertEqual(m['listings'],[])
                self.assertIn('판매처 일시 품절 표시',m['features'])
            else:
                self.assertGreaterEqual(len(specs),8,m['id'])
                self.assertTrue(any(s['kind']=='retailer-component-table' for s in m['sources']) or
                                (m['id'] in reviews and any(s['kind']=='retailer-listing' for s in m['sources'])),m['id'])
        halfpc=[m for m in models if m['category']=='halfpc']
        followup=read('ops/catalog/halfpc-option-review-2026-11-22.json')
        self.assertEqual({m['id'] for m in halfpc if m['listings']},{c['productId'] for c in followup['checks'] if c['verifiedListingIds']}|{'reviewed-halfpc-gmarket-4707868341'})
        self.assertFalse(any('0067428712' in m['id'] for m in models))
        for post in r['posts']:
            if any(c['status']=='model-identity-insufficient' for c in post['merchantChecks']):self.assertEqual(post['modelIds']+post['verifiedListingIds'],[])

    def test_price_types_and_shipping_are_not_inferred_from_benefit_labels(self):
        items=[p for p in read('src/content/prices/fullpc.json')['items'] if p['id'].startswith('reviewed-fullpc-')]
        actual={p['id']:(p['price'],p['shippingFee']) for p in items if p['source']=='G마켓'}
        preserved={'reviewed-fullpc-gmarket-4805310267-offer':(3765850,0),'reviewed-fullpc-gmarket-4864796475-offer':(1614340,0),'reviewed-fullpc-gmarket-4653902503-offer':(5956750,0),'reviewed-fullpc-gmarket-4653892370-offer':(2392600,0)}
        history=read('src/content/price-history.json')['observations']
        reviews={p['productId']:p for p in read('src/content/fullPcReviews.json')}
        indexed={p['id']:p for p in items}
        for p in items:
            self.assertIn(dict(offerId=p['id'],price=p['price'],shippingFee=p['shippingFee'],checkedAt=p['checkedAt']),history)
            if p['availability']!='unknown':
                self.assertIn(p['availability'],('in-stock','out-of-stock'))
                self.assertTrue(parse_now(p['availabilityCheckedAt']))
            if p.get('couponPrice') is not None:
                self.assertLess(p['couponPrice'],p['price'])
                self.assertTrue(p['couponNote'])
        # bc847e1 captured the original 1,614,340 KRW unit quote on November 21.
        key='reviewed-fullpc-gmarket-4864796475-offer'
        original=preserved.pop(key)
        for offer_id,initial in preserved.items():
            item=indexed[offer_id]
            self.assertEqual(item['source'],'G마켓')
            if item['checkedAt'].startswith('2026-11-21'):
                self.assertEqual(actual[offer_id],initial)
                self.assertEqual(item['availability'],'unknown')
            else:
                self.assertGreater(parse_now(item['checkedAt']),parse_now('2026-11-21T23:59:59Z'))
                self.assertEqual(item['spec'],reviews[offer_id[:-6]]['priceOption'])
        quote=indexed[key]
        source=next(p for p in read('ops/catalog/systems-review-2026-11-21.json')['posts'] if key in p['verifiedListingIds'])
        self.assertEqual(source['merchantChecks'][0]['observedAt'],'2026-11-21T08:59:05.190Z')
        self.assertEqual(source['merchantChecks'][0]['status'],'unit-quote-observed')
        refreshed=parse_now('2026-11-27T12:42:00.000Z')
        self.assertGreaterEqual(parse_now(quote['checkedAt']),refreshed)
        self.assertEqual(quote['spec'],reviews[key[:-6]]['priceOption'])
        self.assertIn('CY146KF5616G1000G_261102',quote['spec'])
        if parse_now(quote['checkedAt'])==refreshed:
            self.assertEqual(actual[key],(1630000,0))
            self.assertEqual(quote['price']-original[0],15660)
            self.assertEqual((quote['couponPrice'],quote['cardPrice'],quote['cardRequiresCoupon']),(1494600,1360090,True))
            self.assertEqual((quote['availability'],quote['availabilityCheckedAt']),('in-stock',quote['checkedAt']))
        lotte=[r for r in items if r['source']=='롯데온']
        self.assertEqual({(r['price'],r['cardPrice']) for r in lotte},{(2040000,1717530),(2269000,2105520)})
        self.assertTrue(all('couponPrice' not in r and 'instantPrice' not in r for r in lotte))
        self.assertTrue(all('조건' in r['cardNote'] and '기간' in r['cardNote'] for r in lotte))
        ordinary=next(r for r in items if r['source']=='오늘의집')
        self.assertEqual(ordinary['id'],'reviewed-fullpc-ohou-4100098-offer')
        self.assertEqual(ordinary['spec'],reviews[ordinary['id'][:-6]]['priceOption'])
        if ordinary['checkedAt']=='2026-11-23T15:24:39.518Z':
            self.assertEqual((ordinary['price'],ordinary['shippingFee']),(2399000,0))
            self.assertIn('제주20,000원',ordinary['shippingNote'])
        self.assertTrue(all(r['availability']=='unknown' for r in lotte))
        november={'reviewed-fullpc-11st-8148462758-offer':(4500000,4320000),'reviewed-fullpc-11st-3165988782-offer':(6394800,6138920),'reviewed-fullpc-11st-9450696630-offer':(6099000,5855040),'reviewed-fullpc-11st-9480175624-offer':(4399000,4223040),'reviewed-fullpc-11st-8813146141-offer':(4579430,4396260),'reviewed-fullpc-11st-9423305936-offer':(3348710,3214770),'reviewed-fullpc-11st-9566586450-offer':(3196510,3068650)}
        for key,initial in november.items():
            quote=indexed[key]
            self.assertEqual(quote['source'],'11번가')
            if quote['availability']=='unknown':
                self.assertEqual((quote['price'],quote['couponPrice']),initial)
            else:
                self.assertEqual(quote['spec'],reviews[key[:-6]]['priceOption'])
                self.assertGreater(parse_now(quote['checkedAt']),parse_now('2026-11-22T00:00:00Z'))
                if key.endswith('9423305936-offer') and quote['checkedAt']=='2026-11-28T02:20:52.454Z':
                    self.assertEqual((quote['price'],quote['couponPrice']),(3348710,2946870))
                elif quote['checkedAt'] in {'2026-11-29T13:46:00Z','2026-11-23T15:19:32.574Z'}:
                    self.assertEqual((quote['price'],quote['couponPrice']),initial)
        self.assertFalse(any(token in p['id'] for p in items for token in ['8564907426','8564950916']))

    def test_conditional_unit_total_must_match_its_own_kind_and_source(self):
        checked='2026-11-21T01:00:00Z';url='https://www.lotteon.com/p/product/LO123'
        row=dict(id='fixture',productId='model',category='fullpc',sourceKey='lotteon:LO123',url=url,seller='Fixture',spec='Exact configuration',price=100,cardPrice=90,cardNote='조건·기간 미확인',shippingFee=0,checkedAt=checked,quantityOneVerified=True,quantityOneTotal=90,quantityTotalKind='card',quantityVerifiedAt=checked,availability='unknown')
        models={'model':dict(category='fullpc',sources=[dict(url=url,kind='retailer-listing',observedAt=checked)])};now=parse_now('2026-11-21T12:00:00Z')
        self.assertEqual(validate_offers([row],models,now),{'fixture'})
        for change in [dict(quantityTotalKind='ordinary'),dict(quantityOneTotal=89),dict(quantityOneVerified=False),dict(cardNote=''),dict(shippingFee=None),dict(sourceKey='lotteon:LO999'),dict(cardRequiresCoupon=True)]:
            with self.assertRaises(ValueError):validate_offers([dict(row,**change)],models,now)
        coupon={k:v for k,v in row.items() if not k.startswith('card')}
        coupon.update(couponPrice=90,couponNote='자동쿠폰 조건 미확인',quantityTotalKind='coupon',preCouponDisplayed=100,autoCouponDisplayed=10,couponBaselineMatches=True)
        self.assertEqual(validate_offers([coupon],models,now),{'fixture'})
        for change in [dict(preCouponDisplayed=101),dict(autoCouponDisplayed=9),dict(couponBaselineMatches=False)]:
            with self.assertRaises(ValueError):validate_offers([dict(coupon,**change)],models,now)

    def test_ohou_identity_rejects_deceptive_domains_other_routes_or_tracking(self):
        good='https://store.ohou.se/goods/4100098'
        self.assertEqual(merchant_identity(good),('ohou','4100098'))
        for bad in [good+'?token=x',good.replace('store.ohou.se','store.ohou.se.evil.invalid'),good.replace('/goods/','/orders/'),good.replace('4100098','abc')]:
            with self.assertRaises(ValueError):merchant_identity(bad)

if __name__=='__main__':unittest.main()
