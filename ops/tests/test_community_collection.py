"""End-to-end local fixtures. No live sites, scheduled tasks, model calls, or posts."""
from collections import defaultdict
from datetime import datetime, timedelta
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from ops.maintenance import review_inbox as inbox, scheduled
from ops.maintenance.fullpc_discovery import read_recent_post_links
from ops.maintenance.listing import recent_listing_time, source_url
from ops.hotdeals import inspect_post_links as details
from ops.hotdeals.parsers import record
from ops.hotdeals.store import Store


NOW = datetime.fromisoformat('2026-12-25T11:30:00+09:00')
QZ = 'https://quasarzone.com/bbs/qb_saleinfo/views/'
PP = 'https://www.ppomppu.co.kr/zboard/view.php?id=ppomppu&no='


class CollectionTest(unittest.TestCase):
    def setUp(self):
        temp = scheduled.ROOT / '.test-tmp'
        temp.mkdir(exist_ok=True)
        folder = TemporaryDirectory(dir=temp, prefix='community-collection-')
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.post = {
            'source': 'quasarzone', 'post_id': '5', 'post_url': QZ + '5', 'category': 'fullpc',
            'title': '완본체', 'ended': False, 'offer_kind': 'listing',
            'posted_lower': '2026-12-25T00:00:00+09:00', 'posted_upper': '2026-12-26T00:00:00+09:00',
            'reported_observed_at': NOW.isoformat(), 'date_precision': 'day',
        }

    def test_direct_scheduler_import_can_build_private_index(self):
        code = ("import sys; sys.path.insert(0, 'ops/maintenance'); import scheduled; "
                "from ops.maintenance.candidate_index import build_index; "
                "from pathlib import Path; build_index(Path(sys.argv[1]))")
        subprocess.run([sys.executable, '-I', '-B', '-c', code, str(self.root)],
                       cwd=scheduled.ROOT, check=True, timeout=15)
        self.assertTrue((self.root / 'ops/private/catalog-review/summary.local.json').is_file())

    def test_sqlite_archive_to_editor_inbox_only_open_single_listings(self):
        store = Store(self.root / 'ops/private/hotdeal-watch')
        try:
            job = store.new_job(NOW - timedelta(days=7), NOW, ['quasarzone', 'ppomppu'])
            for source, base in [('quasarzone', QZ), ('ppomppu', PP)]:
                rows = [record(source, str(i), base + str(i), title, '12/25', 'KRW 100', NOW, ended=i == 3)
                        for i, title in enumerate(['RTX 5070', 'RTX 5070', 'RTX 5070', 'RTX 5070 추첨',
                                                   'RTX 5070 모음전', '[종료] RTX 5070'], start=1)]
                store.ingest_page(job['id'], source, 1, rows, has_next=False)
        finally:
            store.close()
        folder = self.root / 'ops/private/catalog-review'
        scheduled.atomic_json(folder / 'gpu-post-links.local.json',
                              {'posts': [{'post_id': '1', 'post_url': QZ + '1', 'ended_in_heading': True}]})

        def health(_):
            scheduled.atomic_json(self.root / 'ops/private/maintenance/last-health.local.json', {
                'checked_at': NOW.isoformat(), 'state': 'failed', 'failures': ['PUBLIC_ENDPOINT:/prices'],
                'warnings': [], 'new_findings': [], 'recent': {'state': 'complete'},
            })
            return 2

        with patch.object(details, 'Transport') as transport:
            result = scheduled.execute('collect', root=self.root, now=NOW, health_runner=health)
            transport.assert_not_called()
        self.assertEqual(result['state'], 'failed')
        self.assertEqual(result['catalog_review']['unique_pc_posts'], 12)
        records = json.loads((folder / 'candidates.local.json').read_text(encoding='utf-8'))
        self.assertEqual(sum(row['ended'] for row in records), 2)
        leads = inbox.deal_candidates(self.root, NOW)
        self.assertEqual({row['url'] for row in leads}, {QZ + '2', PP + '1', PP + '2'})
        self.assertEqual(len({row['id'] for row in leads}), 3)
        self.assertTrue(all(row['reported_at'] == NOW.isoformat() and not row['publication_authorized']
                            and 'price' not in row for row in leads))
        self.assertEqual(inbox.deal_status(self.root, NOW), '수집됨')
        self.assertNotEqual(inbox.deal_status(self.root, NOW + timedelta(hours=25)), '수집됨')

    def test_only_consistent_source_links_and_intervals(self):
        self.assertEqual(source_url({**self.post, 'post_url': QZ + '5?utm=foo#comment'}), QZ + '5')
        for url in [PP + '5', QZ + '6', QZ.replace('.com/', '.com.example.net/') + '5', 'http://unknown.test/5']:
            self.assertIsNone(source_url({**self.post, 'post_url': url}))
        self.assertIsNone(source_url({**self.post, 'source': 'ppomppu', 'post_url': PP + '5&no=6'}))
        self.assertEqual(recent_listing_time(self.post, NOW), NOW)
        for changes in [{'ended': None}, {'offer_kind': None}, {'posted_lower': '2026-12-25T14:00:00+09:00'},
                        {'reported_observed_at': '2026-12-25'}, {'posted_upper': '2027-12-25T00:00:00+09:00'}]:
            self.assertIsNone(recent_listing_time({**self.post, **changes}, NOW))
        self.assertIsNone(recent_listing_time(self.post, NOW + timedelta(days=8)))

    def test_network_pause_is_resumable_access_denial_is_not(self):
        with patch.object(details, 'Transport') as transport:
            transport.return_value.load_robots.side_effect = [details.NetworkPause('offline'), details.CrawlStop('blocked')]
            args = (self.root, [self.post], NOW, defaultdict(list), set())
            self.assertEqual(read_recent_post_links(*args), 'network-unavailable')
            self.assertEqual(read_recent_post_links(*args), 'access-stopped')
            self.assertEqual(read_recent_post_links(*args), 'access-stopped')
            self.assertEqual(transport.call_count, 2)
            transport.return_value.get.assert_not_called()

    def test_orphaned_validators_are_not_sent_and_a_fresh_body_can_be_reused(self):
        feeds = {'News': ('https://open.test/rss', {'open.test'})}
        state = {'feeds': {'News': {'items': [], 'etag': 'old', 'modified': 'old'}}}
        xml = b'<rss><item><title>New GPU driver</title><link>https://open.test/release</link>' \
              b'<pubDate>2026-12-25T10:00:00+09:00</pubDate></item></rss>'
        with patch.object(inbox, 'RSS', feeds), patch.object(inbox, 'feed_allowed', return_value=True), \
                patch.object(inbox, 'request', side_effect=[(200, {'ETag': 'new'}, xml), (304, {}, b'')]) as fetch:
            first, _ = inbox.news_review(state, NOW)
            cached, _ = inbox.news_review(state, NOW)
        initial = fetch.call_args_list[0].args[1]
        self.assertNotIn('If-None-Match', initial)
        self.assertNotIn('If-Modified-Since', initial)
        self.assertEqual(fetch.call_args_list[1].args[1]['If-None-Match'], 'new')
        self.assertEqual(len(first), 1)
        self.assertEqual(first, cached)

    def test_cache_miss_and_unknown_errors_report_only_safe_reasons(self):
        feeds = {'News': ('https://open.test/rss', {'open.test'})}
        with patch.object(inbox, 'RSS', feeds), patch.object(inbox, 'feed_allowed', return_value=True), \
                patch.object(inbox, 'request', side_effect=[(304, {}, b''), ValueError('test-only-nonpublic')]):
            self.assertEqual(inbox.news_review({}, NOW), ([], {'News': 'FEED_CACHE_MISSING'}))
            self.assertEqual(inbox.news_review({}, NOW), ([], {'News': 'ValueError'}))

    def test_blocked_feed_does_not_submit_cache_or_silence_other_sources(self):
        feeds = {'Blocked': ('https://blocked.test/rss', {'blocked.test'}),
                 'Open': ('https://open.test/rss', {'open.test'})}
        old = {'id': 'hidden', 'priority': 'breaking', 'published_at': NOW.isoformat(),
               'title': 'CPU recall', 'source': 'Blocked', 'url': 'https://blocked.test/example'}
        state = {'feeds': {'Blocked': {'items': [old]}}}
        xml = b'<rss><item><title>New GPU driver</title><link>https://open.test/release</link>' \
              b'<pubDate>2026-12-25T10:00:00+09:00</pubDate></item></rss>'
        with patch.object(inbox, 'RSS', feeds), patch.object(inbox, 'feed_allowed', side_effect=[False, True]), \
                patch.object(inbox, 'request', return_value=(200, {}, xml)) as fetch:
            news, status = inbox.news_review(state, NOW)
        self.assertEqual(fetch.call_count, 1)
        self.assertEqual(status['Blocked'], 'robots 제한')
        self.assertEqual([row['source'] for row in news], ['Open'])
        topic, = inbox.discussion_candidates(news * 2, NOW)
        self.assertEqual(topic['board'], 'issue')
        self.assertFalse(topic['publication_authorized'])
        self.assertEqual(inbox.discussion_candidates(news, NOW + timedelta(days=4)), [])
