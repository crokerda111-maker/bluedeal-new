"""Compare a dated review with the full, independently refreshed price feed."""
from collections import defaultdict
from datetime import datetime, timezone
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def instant(value):
    stamp = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if stamp.tzinfo is None:
        raise ValueError('Missing observation timezone')
    return stamp


def checked_cohort(test, category, items, expected_additions):
    name = 'cooling' if category == 'cooler' else category
    review = read(f'ops/catalog/{name}-review-2026-11-21.json')
    original = set(review.get('legacyListingIds', []))
    for post in review['posts']:
        original.update(post['verifiedListingIds'])
        original.update(post.get('alternativeListingIds', []))
    original.update(row['id'] for row in review.get('retainedHistory', []))
    confirmed = read('src/content/products/distributor-retail-reviewed.json')['decisions']
    retail = {r['listingId'] for r in confirmed if r['category'] == category and r['priceState'] == 'confirmed'}
    supplements = read('src/content/products/component-verified-retail.json')
    extra = {r['listingId']: r for r in supplements if r['listingId'].startswith(category + '-')}
    test.assertEqual(set(extra), set(expected_additions))
    test.assertEqual(len(items), len({p['id'] for p in items}))
    test.assertEqual({p['id'] for p in items}, original | retail | set(extra))

    owners = defaultdict(list)
    for product in read('src/content/products/catalog.json')['products']:
        for listing in product['listings']:
            owners[listing['id']].append(product)
    observations = defaultdict(list)
    for row in read('src/content/price-history.json')['observations']:
        observations[row['offerId']].append(row)
    outbound = read('src/content/outbound.generated.json')
    initial_quotes = {}
    for item in items:
        key = item['id']
        test.assertEqual(len(owners[key]), 1, key)
        model = owners[key][0]
        test.assertEqual(model['category'], category)
        rows = observations[key]
        current = instant(item['checkedAt'])
        test.assertTrue(rows, key)
        test.assertEqual(max(instant(row['checkedAt']) for row in rows), current)
        test.assertLessEqual(current, datetime.now(timezone.utc))
        test.assertEqual([(r['price'], r['shippingFee']) for r in rows if r['checkedAt'] == item['checkedAt']],
                         [(item['price'], item['shippingFee'])], key)
        url = outbound[item['goCode']]['originalUrl']
        if key in extra:
            proof = extra[key]
            test.assertEqual(model['id'], proof['productId'])
            test.assertEqual(item['seller'], proof['seller'])
            test.assertEqual(url, proof['source']['url'])
            test.assertEqual(proof['source']['kind'], 'retailer-listing')
            test.assertEqual(proof['source']['observedAt'], proof['checkedAt'])
            test.assertIn(proof['source'], model['sources'])
            test.assertIn(proof['checkedAt'], [r['checkedAt'] for r in rows])
            test.assertGreater(instant(proof['checkedAt']), instant('2026-11-22T00:00:00Z'))
        if key in original and category in ('case', 'cooler'):
            archived = next(m for m in review['models'] if any(l['id'] == key for l in m['listings']))
            test.assertEqual(archived['id'], model['id'])
            sources = [s for s in archived['sources'] if s['url'] == url and s['kind'] == 'retailer-listing']
            test.assertEqual(len(sources), 1)
            source = sources[0]
            checked = instant(source['observedAt'])
            old = [row for row in rows if instant(row['checkedAt']) == checked]
            test.assertEqual(len(old), 1)
            initial_quotes[item['name']] = old[0]['price'], old[0]['shippingFee']
            if current == checked:
                test.assertEqual(item['availability'], 'unknown')
            else:
                test.assertEqual(item['availability'], 'in-stock')
                test.assertEqual(instant(item['availabilityCheckedAt']), current)
                test.assertFalse(any(field in item for field in ['couponPrice', 'cardPrice', 'instantPrice']))
    return [row for row in items if row['id'] in original], initial_quotes
