"""Storage classification, variant drift and conditional offer boundary."""
import json
from pathlib import Path
import unittest

from ops.catalog.apply_reviewed_ssds import validate_offers
from ops.catalog.store import merchant_identity
from ops.collector.build_prices import parse_now

ROOT=Path(__file__).resolve().parents[2]
read=lambda p:json.loads((ROOT/p).read_text(encoding='utf-8'))


class ReviewedSsds(unittest.TestCase):
    def test_all_posts_keep_ssd_accessory_and_hdd_nas_distinct(self):
        data=read('ops/catalog/ssd-review-2026-11-21.json')
        self.assertEqual(len(data['posts']),65)
        self.assertEqual(len({p['post'] for p in data['posts']}),65)
        self.assertEqual(sorted(data['counts'].values()),[4,17,44])
        self.assertEqual(sum(data['outcomes'].values()),65)
        for post in data['posts']:
            self.assertFalse(post['originalPromotionVerified'])
            self.assertFalse(post['verifiedListingIds'] and post['alternativeListingIds'])
            if post['disposition']!='내장·외장 SSD 후보':
                self.assertEqual(post['modelIds'],[])
                self.assertEqual(post['verifiedListingIds'],[])

    def test_imported_capacity_drift_and_ended_prices_do_not_become_offers(self):
        models=read('src/content/products/reviewed-ssds.json')
        prices=read('src/content/prices/ssd.json')['items']
        cohort_ids={s['id'] for p in models for s in p['listings']}
        retail=read('src/content/products/distributor-retail-reviewed.json')
        retail_ids={d['listingId'] for d in retail['decisions'] if d['category']=='ssd' and d['priceState']=='confirmed'}
        original={'samsung-990-evo-plus-1tb','samsung-990-pro-2tb',
            'reviewed-acer-predator-gm9000-2tb-retailer-gmarket-4691332268',
            'reviewed-kioxia-exceria-plus-g3-2tb-retailer-gmarket-4764168146',
            'reviewed-kioxia-exceria-plus-g4-2tb-retailer-icoda-1601142',
            'reviewed-kioxia-exceria-pro-g2-2tb-retailer-gmarket-4653850525',
            'reviewed-samsung-9100-pro-1tb-mz-vap1t0bw-gmarket-4392204970'}
        added={
            'reviewed-samsung-9100-pro-1tb-mz-vap1t0bw-11st-8125841945':('MZ-VAP1T0BW',1000,'present'),
            'retail-gmarket-4374455422':('LSC11K2T04G8',2048,'present'),
            'retail-11st-7769997577':('LSC11K2T04G8',2048,'present'),
            'retail-gmarket-4683818847':('MZ-V9S1T0BW',1000,'absent'),
            'retail-11st-9613337419':('MZ-V9S1T0BW',1000,'absent'),
            'retail-11st-9387431846':('MZ-V9S1T0BW',1000,'absent'),
        }
        self.assertEqual(cohort_ids,original|set(added))
        catalog=read('src/content/products/catalog.json')['products']
        g3=next(m for m in catalog if m['id']=='reviewed-kioxia-exceria-g3-2tb')
        self.assertEqual([s['id'] for s in g3['listings']],['ssd-gmarket-4764162825'])
        self.assertEqual({r['id'] for r in prices},cohort_ids|retail_ids|{'ssd-gmarket-4764162825'})
        history=read('src/content/price-history.json')['observations']
        for p in prices:
            self.assertIn(dict(offerId=p['id'],checkedAt=p['checkedAt'],price=p['price'],shippingFee=p['shippingFee']),history)
            if p['id'] in added:
                model,capacity,dram=added[p['id']]
                self.assertIn(model,p['spec'])
                self.assertEqual((p['capacityGB'],p['ssdDram']),(capacity,dram))
        for token in ['lexar-nm710-500gb','tipro9000','crucial-t500','sandisk-ssd-plus','seagate-game-drive-external']:
            model=next(p for p in models if token in p['id'])
            self.assertEqual(model['listings'],[])
        lexar=next(p for p in models if 'lexar-nm710' in p['id'])
        self.assertIn('500GB',lexar['name'])
        self.assertIn('512GB',str(lexar['notes']))
        pro=next(p for p in prices if 'exceria-pro-g2' in p['id'])
        self.assertNotIn('capacityGB',pro)
        self.assertEqual(pro['ssdDram'],'unknown')

    def test_coupon_combination_does_not_outlive_the_earlier_coupon(self):
        prices=read('src/content/prices/ssd.json')['items']
        gm=next(p for p in prices if 'gm9000' in p['id'])
        initial=parse_now('2026-11-21T06:36:02.312Z')
        self.assertGreaterEqual(parse_now(gm['checkedAt']),initial)
        if parse_now(gm['checkedAt'])==initial:
            self.assertEqual((gm['price'],gm['couponPrice'],gm['cardPrice']),(721690,577340,525380))
            self.assertEqual((gm['couponEndsOn'],gm['cardEndsOn']),('2026-11-24','2026-11-24'))
            self.assertTrue(gm['cardRequiresCoupon'])
            self.assertIn('발급 당일',gm['couponNote'])
        if gm.get('cardRequiresCoupon'):
            self.assertLess(gm['cardPrice'],gm['couponPrice'])
            self.assertLess(gm['couponPrice'],gm['price'])
            self.assertLessEqual(gm['cardEndsOn'],gm['couponEndsOn'])
        # November 27 capacity-specific evidence supersedes the original unknown flag.
        model=next(m for m in read('src/content/products/reviewed-ssds.json') if any(s['id']==gm['id'] for s in m['listings']))
        specs={s['label']:s['value'] for s in model['specifications']}
        self.assertEqual((gm['ssdDram'],gm['capacityGB'],specs['전용 DRAM']),('present',2000,'2GB 전용 DRAM'))
        self.assertEqual(specs['제조사 참고 품번'],'BL.9BWWR.130')
        for kind,suffix in [('manufacturer-specifications','Predator-GM9000-Specifications.pdf'),('independent-review','acer-predator-gm9000-2tb-ssd-review')]:
            self.assertTrue(any(s['kind']==kind and s['url'].endswith(suffix) and parse_now(s['observedAt'])>initial for s in model['sources']))
        sam=next(p for p in prices if p['id'].endswith('gmarket-4392204970'))
        self.assertEqual(sam['ssdDram'],'present')
        self.assertIn('MZ-VAP1T0BW',sam['spec'])
        if sam['checkedAt']=='2026-11-25T12:26:12.779Z':
            self.assertEqual(sam['cardEndsOn'],'2026-11-30')
            self.assertEqual(sam['price']-sam['cardPrice'],1500)
            self.assertIn('NH농협카드',sam['cardNote'])
        other=next(p for p in prices if p['id'].endswith('11st-8125841945'))
        if other['checkedAt']=='2026-11-25T12:26:11.806Z':
            self.assertNotIn('cardEndsOn',other)
            self.assertNotIn('cardPrice',other)

    def test_icoda_identity_and_observation_validation_reject_drift(self):
        url='https://usr.icoda.co.kr/item/view/1601142'
        self.assertEqual(merchant_identity(url),('icoda','1601142'))
        for bad in [url+'?tracking=1',url.replace('usr.icoda.co.kr','usr.icoda.co.kr.evil.invalid'),url.replace('/item/view/','/item/other/')]:
            with self.assertRaises(ValueError):merchant_identity(bad)
        row=dict(id='fixture',productId='model',sourceKey='icoda:1601142',category='ssd',url=url,seller='Fixture',spec='2TB',price=100,shippingFee=0,checkedAt='2026-11-21T01:00:00Z',ssdDram='unknown')
        now=parse_now('2026-11-21T02:00:00Z')
        self.assertEqual(validate_offers([row],{'model':{}},now),{'fixture'})
        for change in [dict(sourceKey='icoda:123'),dict(productId='other'),dict(checkedAt='2026-11-22T01:00:00Z'),dict(ssdDram='assumed')]:
            with self.assertRaises(ValueError):validate_offers([dict(row,**change)],{'model':{}},now)


if __name__=='__main__':unittest.main()
