from datetime import datetime, timezone, timedelta
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from ops.maintenance import review_inbox
from ops.maintenance.review_inbox import feed_rows, fresh_alerts, price_review


class ReviewInboxTest(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 11, 23, 14, 30, tzinfo=timezone.utc)
        self.offer = {
            'id': 'test-pc', 'productId': 'fixture-pc', 'category': 'fullpc', 'name': 'Fixture PC',
            'option': '32 GB', 'seller': 'test seller', 'source': 'test store',
            'checkedAt': (self.now - timedelta(hours=2)).isoformat(), 'price': 2_000_000,
            'shipping': 0, 'availability': 'in-stock',
        }

    def test_unchanged_releases_and_option_changes_do_not_generate_price_alerts(self):
        state = {}
        self.assertEqual(price_review([self.offer], state, self.now), [])
        self.assertEqual(price_review([self.offer], state, self.now), [])
        changed = {**self.offer, 'price': 1_800_000, 'checkedAt': self.now.isoformat()}
        events = price_review([changed], state, self.now)
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]['priority'], 'breaking')
        self.assertEqual(price_review([changed], state, self.now), events)
        other_option = {**changed, 'option': '64 GB', 'price': 1_500_000, 'checkedAt': (self.now + timedelta(minutes=1)).isoformat()}
        self.assertEqual(price_review([other_option], state, self.now + timedelta(minutes=1)), events)

    def test_unknown_stock_missing_shipping_and_old_quotes_cannot_trigger_price_alerts(self):
        new = {**self.offer, 'price': 1_700_000, 'checkedAt': self.now.isoformat()}
        for changes in [{'checkedAt': (self.now - timedelta(days=8)).isoformat()},
                        {'availability': 'unknown'}, {'shipping': None}, {'name': None}, {'id': []}]:
            self.assertEqual(price_review([{**self.offer, **changes}, new], {}, self.now), [])

    def test_network_errors_do_not_send_cached_price_alerts(self):
        state = {}
        new = {**self.offer, 'price': 1_700_000, 'checkedAt': self.now.isoformat()}
        price_review([self.offer, new], state, self.now)
        root = review_inbox.ROOT / '.test-tmp'
        root.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=root) as directory, patch.object(review_inbox, 'feed_allowed', return_value=False), \
                patch.object(review_inbox, 'price_rows', side_effect=OSError('offline')):
            inbox, alerts = review_inbox.collect_inbox(Path(directory), state, self.now)
        self.assertEqual(inbox['collection_state'], 'failed')
        self.assertEqual(len(inbox['price_changes']), 1)
        self.assertEqual(alerts, [])

    def test_newer_stock_check_supersedes_old_alert(self):
        state = {}
        new = {**self.offer, 'price': 1_700_000, 'checkedAt': self.now.isoformat()}
        inbox = {'news': [], 'price_status': '수집됨', 'price_changes': price_review([self.offer, new], state, self.now)}
        self.assertEqual(len(fresh_alerts(inbox, state, self.now)), 1)
        later = self.now + timedelta(minutes=5)
        price_review([{**new, 'availability': 'out-of-stock', 'checkedAt': later.isoformat()}], state, later)
        self.assertEqual(fresh_alerts(inbox, state, later), [])

    def test_quotes_are_scoped_and_same_event_is_only_dispatched_once(self):
        xml = b'''<rss><channel><item><title>NVIDIA board reinstates Jensen Huang as CEO</title>
        <link>https://nvidianews.nvidia.com/news/test?utm=foo</link><pubDate>Mon, 23 Nov 2026 14:00:00 GMT</pubDate>
        <description>This article body must stay outside the review queue.</description></item></channel></rss>'''
        rows = feed_rows(xml, 'NVIDIA', {'nvidianews.nvidia.com'}, self.now)
        self.assertEqual(rows[0]['url'], 'https://nvidianews.nvidia.com/news/test')
        self.assertNotIn('description', rows[0])
        self.assertEqual(feed_rows(xml, 'Other', {'example.com'}, self.now), [])
        same = {**rows[0], 'id': 'different-url', 'title': 'Jensen Huang returns as CEO of Nvidia'}
        inbox = {'news': rows + [same], 'price_changes': []}
        pending = fresh_alerts(inbox, {}, self.now)
        self.assertEqual(len(pending), 1)
        self.assertEqual(fresh_alerts(inbox, {'attempted': {pending[0]['alert_id']: self.now.isoformat()}}, self.now), [])
        with self.assertRaises(ValueError):
            feed_rows(b'<!DOCTYPE rss><rss/>', 'NVIDIA', set(), self.now)
