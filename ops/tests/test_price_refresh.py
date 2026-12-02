import copy
from datetime import datetime, timedelta, timezone
from pathlib import Path
import tempfile
import unittest
from ops.catalog import price_refresh as refresh
from ops.catalog.public_fetch import SourceStopped
from ops.tests.test_seorin_offer import fixture, SOURCE

NOW = datetime(2026, 12, 2, 7, tzinfo=timezone.utc)


def target(number='1000000001', **overrides):
    row = {'productId': 'p' + number, 'offerId': 'o' + number, 'name': 'Sample 1TB',
           'category': 'ssd', 'url': SOURCE['url'].replace('1000000001', number),
           'host': 'www.seorinexpress.com', 'previousPrice': 200000,
           'previousCheckedAt': (NOW - timedelta(days=10)).isoformat(),
           'previousAvailabilityAt': None, 'availability': 'in-stock', 'sourceId': number}
    row.update(overrides)
    row['identity'] = refresh.signature(row)
    return row


def state():
    return {'schemaVersion': 1, 'offers': {}, 'sources': {}}


class Client:
    delay = 3
    def __init__(self, body=None, stop=None):
        self.body = (body or fixture()).encode()
        self.stop = stop
        self.calls = 0
    def robots(self):
        pass
    def get(self, url):
        self.calls += 1
        if self.stop:
            raise SourceStopped(self.stop)
        return self.body, 'utf-8'


class PriceRefreshTests(unittest.TestCase):
    def run_collect(self, targets, data, client):
        with tempfile.TemporaryDirectory() as folder:
            return refresh.collect(targets, data, Path(folder), clock=lambda: NOW, client_factory=lambda: client)

    def test_only_exact_original_single_sku_urls_are_automated(self):
        self.assertEqual(refresh.source_id(SOURCE['url']), '1000000001')
        for url in [SOURCE['url'] + '&goodsNo=1000000002', SOURCE['url'] + '&option=2',
                    SOURCE['url'].replace('www.', ''), SOURCE['url'].replace('https', 'http'),
                    SOURCE['url'].replace('.com', '.com.evil'), SOURCE['url'] + '#other']:
            self.assertIsNone(refresh.source_id(url))

    def test_fresh_and_unsupported_quotes_are_not_fetched(self):
        rows = [target(previousCheckedAt=NOW.isoformat()), target('1000000002', sourceId=None)]
        client = Client()
        report = self.run_collect(rows, state(), client)
        self.assertEqual(report['attempted'], 0)
        self.assertEqual(client.calls, 0)
        self.assertEqual(refresh.classify(rows[1], state(), NOW), 'manual-review')

    def test_recheck_starts_before_24h_deadline_to_cover_overnight_schedule_gap(self):
        self.assertEqual(refresh.classify(target(previousCheckedAt=(NOW-timedelta(hours=13)).isoformat()),state(),NOW),'due')
        self.assertEqual(refresh.classify(target(previousCheckedAt=(NOW-timedelta(hours=11)).isoformat()),state(),NOW),'fresh')

    def test_confirmed_is_pending_until_published_and_not_fetched_again(self):
        row, data, client = target(), state(), Client()
        report = self.run_collect([row], data, client)
        self.assertEqual(report['confirmed'], 1)
        candidate = refresh.candidates([row], data, NOW)[0]
        self.assertEqual(candidate['price'], 200000)
        self.assertEqual(candidate['checkedAt'], NOW.isoformat())
        self.assertEqual(len(candidate['evidenceSha256']), 64)
        self.assertEqual(refresh.classify(row, data, NOW), 'pending-publication')
        self.run_collect([row], data, client)
        self.assertEqual(client.calls, 1)
        row['previousCheckedAt'] = NOW.isoformat()
        self.assertEqual(refresh.candidates([row], data, NOW), [])
        self.assertEqual(refresh.classify(row, data, NOW), 'fresh')

    def test_sold_out_does_not_invent_current_price(self):
        row, data = target(), state()
        client = Client(fixture().replace('<button class="btn_add_order">바로구매</button>', '<button>품절</button>'))
        self.assertEqual(self.run_collect([row], data, client)['soldOut'], 1)
        observation = refresh.candidates([row], data, NOW)[0]
        self.assertNotIn('price', observation)
        row.update(availability='out-of-stock', previousAvailabilityAt=NOW.isoformat())
        self.assertEqual(refresh.candidates([row], data, NOW), [])
        self.assertEqual(refresh.classify(row, data, NOW), 'fresh')
        self.assertEqual(row['previousCheckedAt'], (NOW - timedelta(days=10)).isoformat())

    def test_options_unknown_stock_and_price_jump_require_review(self):
        bodies = [fixture().replace("'setOptionFl':'n'", "'setOptionFl':'y'"),
                  fixture().replace("'setStockFl':'y'", "'setStockFl':'n'"), fixture(400000)]
        for body in bodies:
            data = state()
            self.assertEqual(self.run_collect([target()], data, Client(body))['reviewRequired'], 1)
            self.assertEqual(refresh.candidates([target()], data, NOW), [])

    def test_changed_product_name_is_not_reused(self):
        row, data = target(), state()
        self.run_collect([row], data, Client())
        changed = target(name='Sample 2TB')
        self.assertEqual(refresh.candidates([changed], data, NOW), [])
        self.assertEqual(refresh.classify(changed, data, NOW), 'due')

    def test_policy_stop_blocks_entire_source_without_repeated_requests(self):
        rows = [target(), target('1000000002')]
        data, client = state(), Client(stop='http-403-stopped')
        report = self.run_collect(rows, data, client)
        self.assertEqual(report['sourceStopped'], 1)
        self.assertEqual(client.calls, 1)
        self.run_collect(rows, data, client)
        self.assertEqual(client.calls, 1)
        self.assertTrue(all(refresh.classify(row, data, NOW) == 'source-blocked' for row in rows))

    def test_transient_failure_has_backoff_and_can_resume(self):
        row, data, client = target(), state(), Client(stop='network-unavailable')
        self.run_collect([row], data, client)
        self.assertEqual(refresh.classify(row, data, NOW), 'source-backoff')
        self.assertEqual(refresh.classify(row, data, NOW + timedelta(hours=2)), 'due')

    def test_oldest_is_first_and_limit_leaves_next_batch(self):
        rows = [target('1000000002', previousCheckedAt=(NOW - timedelta(days=8)).isoformat()), target()]
        data, client = state(), Client()
        with tempfile.TemporaryDirectory() as folder:
            report = refresh.collect(rows, data, Path(folder), limit=1, clock=lambda: NOW, client_factory=lambda: client)
        self.assertEqual(report['confirmed'], 1)
        self.assertIn(rows[1]['offerId'], data['offers'])
        self.assertNotIn(rows[0]['offerId'], data['offers'])

    def test_future_and_expired_observations_are_not_candidates(self):
        row, data = target(), state()
        self.run_collect([row], data, Client())
        self.assertEqual(refresh.candidates([row], data, NOW - timedelta(seconds=1)), [])
        self.assertEqual(refresh.candidates([row], data, NOW + timedelta(days=2)), [])
        self.assertEqual(refresh.classify(target(previousCheckedAt=(NOW + timedelta(hours=1)).isoformat()), data, NOW), 'invalid-observation')

    def test_queue_lock_prevents_concurrent_collectors(self):
        with tempfile.TemporaryDirectory() as folder:
            with refresh.queue_lock(Path(folder)):
                with self.assertRaises(ValueError):
                    with refresh.queue_lock(Path(folder)):
                        pass

    def test_existing_policy_stop_is_imported_and_not_refetched(self):
        data = state()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'access.json'
            refresh.atomic_json(path, {'market_access': [{'origin': refresh.ORIGIN, 'state': 'robots-restricted', 'checked_at': NOW.isoformat()}]})
            refresh.import_access_evidence(data, path, NOW)
        self.assertEqual(refresh.classify(target(), data, NOW), 'source-blocked')

    def test_missing_single_product_does_not_block_entire_source(self):
        data = state()
        report = self.run_collect([target(), target('1000000002')], data, Client(stop='http-404-stopped'))
        self.assertEqual(report['attempted'], 2)
        self.assertEqual(report['reviewRequired'], 2)
        self.assertEqual(data['sources'], {})


if __name__ == '__main__':
    unittest.main()
