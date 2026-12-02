"""Deterministic public price queue. No model, credentials, Git or publishing calls."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import time
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

from ops.catalog.public_fetch import PublicFetch, SourceStopped
from ops.catalog.seorin_offer import parse_offer

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_STATE = ROOT.parent / 'outputs/bluedeal-price-operations'
KST = timezone(timedelta(hours=9))
ORIGIN = 'https://www.seorinexpress.com'
INTERVAL = timedelta(hours=24)
# Scheduled editorial slots have a 12-hour overnight gap. Start rechecks before
# the 24-hour freshness deadline, rather than waiting until it has expired.
REFRESH_AFTER = timedelta(hours=12)
ADAPTER = 'seorin-single-option-v1'


@contextmanager
def queue_lock(directory):
    # OS releases the exclusive lock after a crash; no stale lock-file guessing.
    with (directory / 'refresh.lock').open('a+b') as handle:
        if handle.tell() == 0:
            handle.write(b'0')
            handle.flush()
        handle.seek(0)
        try:
            if os.name == 'nt':
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise ValueError('REFRESH_ALREADY_RUNNING') from None
        yield


def utcnow():
    return datetime.now(timezone.utc)


def instant(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        return parsed.astimezone(timezone.utc) if parsed.tzinfo else None
    except ValueError:
        return None


def read(path, default=None):
    try:
        return json.loads(path.read_text(encoding='utf-8-sig'))
    except FileNotFoundError:
        if default is not None:
            return default
        raise


def atomic_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=path.parent, suffix='.tmp', delete=False) as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2)
        stream.write('\n')
        temporary = Path(stream.name)
    try:
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def signature(row):
    return sha256(json.dumps([row[k] for k in ('productId', 'offerId', 'name', 'url', 'category')], ensure_ascii=False).encode()).hexdigest()


def source_id(url):
    parsed = urlsplit(url)
    query = parse_qs(parsed.query, keep_blank_values=True)
    value = query.get('goodsNo', [''])[0]
    if (parsed.scheme == 'https' and parsed.netloc == 'www.seorinexpress.com'
            and parsed.path == '/goods/goods_view.php' and not parsed.fragment
            and query == {'goodsNo': [value]} and re.fullmatch(r'\d{10}', value)):
        return value
    return None


def load_targets(root=ROOT):
    products = {p['id']: p for p in read(root / 'src/content/products/catalog.json')['products']}
    products.update({p['id']: p for p in read(root / 'src/content/products/reviewedFullPcs.json')})
    owners = {}
    for product in products.values():
        for listing in product['listings']:
            if listing['id'] in owners:
                raise ValueError('DUPLICATE_OFFER_OWNER')
            owners[listing['id']] = product
    links = read(root / 'src/content/outbound.generated.json')
    categories = read(root / 'src/content/priceSnapshot.schema.json')['categories']
    targets, ids = [], set()
    for category in categories:
        for row in read(root / f'src/content/prices/{category}.json')['items']:
            owner = owners.get(row['id'])
            url = links.get(row.get('goCode', ''), {}).get('originalUrl', '')
            parsed = urlsplit(url)
            if (row['id'] in ids or not owner or owner['category'] != category
                    or not parsed.hostname or parsed.scheme != 'https' or parsed.username or parsed.password):
                raise ValueError('INVALID_CATALOG_IDENTITY')
            if type(row.get('price')) is not int or row['price'] <= 0:
                raise ValueError('INVALID_PREVIOUS_PRICE')
            ids.add(row['id'])
            target = {'productId': owner['id'], 'offerId': row['id'], 'name': row['name'],
                      'category': category, 'url': url, 'host': parsed.hostname,
                      'previousPrice': row['price'], 'previousCheckedAt': row.get('checkedAt'),
                      'previousAvailabilityAt': row.get('availabilityCheckedAt'),
                      'availability': row.get('availability', 'unknown'), 'sourceId': source_id(url)}
            target['identity'] = signature(target)
            targets.append(target)
    return targets


def age_days(row, now):
    checked = instant(row['previousCheckedAt'])
    return (now - checked).total_seconds() / 86400 if checked and checked <= now else None


def active_entry(row, state):
    entry = state.get('offers', {}).get(row['offerId'], {})
    return entry if entry.get('identity') == row['identity'] else {}


def import_access_evidence(state, path, now):
    """Reuse known stops. Do not probe a blocked market via a different transport."""
    evidence = read(path, {})
    for row in evidence.get('market_access', []):
        if row.get('state') not in ('robots-restricted', 'provider-restricted'):
            continue
        checked = instant(row.get('checked_at'))
        parsed = urlsplit(row.get('origin', ''))
        if not checked or checked > now or parsed.scheme != 'https' or not parsed.hostname:
            continue
        existing = state.setdefault('sources', {}).get(parsed.hostname, {})
        if instant(existing.get('attemptedAt')) and instant(existing['attemptedAt']) > checked:
            continue
        state['sources'][parsed.hostname] = {'state': 'blocked', 'reason': row['state'],
            'attemptedAt': checked.isoformat(), 'retryAfter': None, 'failures': 1,
            'evidence': 'existing-maintenance-market-access', 'reviewRequired': True}


def classify(row, state, now):
    entry = active_entry(row, state)
    block = state.get('sources', {}).get(row['host'], {})
    checked = instant(row['previousCheckedAt'])
    if checked is None or checked > now:
        return 'invalid-observation'
    if block.get('state') == 'blocked':
        return 'source-blocked'
    retry = instant(block.get('retryAfter'))
    if retry and retry > now:
        return 'source-backoff'
    last_review = instant(entry.get('reviewedAt'))
    if last_review and last_review + INTERVAL > now:
        return 'review-cooldown'
    if entry.get('status') == 'review-required':
        return 'review-required'
    if not row['sourceId']:
        return 'manual-review' if checked + INTERVAL <= now else 'fresh-manual'
    observation = entry.get('observation', {})
    observed = instant(observation.get('checkedAt'))
    if observed and observed > now:
        return 'invalid-observation'
    comparison = instant(row.get('previousAvailabilityAt')) if observation.get('state') == 'sold-out' else checked
    if observed and (comparison is None or observed > comparison) and observed + INTERVAL > now:
        return 'pending-publication'
    stock = instant(row.get('previousAvailabilityAt')) if row['availability'] == 'out-of-stock' else None
    if max(t for t in (checked, stock, observed) if t is not None) + REFRESH_AFTER > now:
        return 'fresh'
    return 'due'


def inventory(targets, state, now):
    rows = []
    for row in targets:
        entry = active_entry(row, state)
        rows.append({**row, 'queueState': classify(row, state, now), 'ageDays': age_days(row, now),
                     'lastAttemptAt': entry.get('attemptedAt'), 'reviewedAt': entry.get('reviewedAt'),
                     'reason': entry.get('reason'), 'retryAfter': state.get('sources', {}).get(row['host'], {}).get('retryAfter')})
    rows.sort(key=lambda r: (instant(r.get('reviewedAt')) or datetime.min.replace(tzinfo=timezone.utc),
                             -(r['ageDays'] if r['ageDays'] is not None else 100000), r['offerId']))
    return rows


def summarize(rows):
    sources = defaultdict(Counter)
    for row in rows:
        sources[row['host']]['total'] += 1
        sources[row['host']]['olderThan7d'] += int(row['ageDays'] is None or row['ageDays'] > 7)
        sources[row['host']][row['queueState']] += 1
    return {'total': len(rows), 'within24h': sum(r['ageDays'] is not None and 0 <= r['ageDays'] < 1 for r in rows),
            'olderThan7d': sum(r['ageDays'] is None or r['ageDays'] > 7 for r in rows),
            'olderThan7dOutOfStock': sum((r['ageDays'] is None or r['ageDays'] > 7) and r['availability'] == 'out-of-stock' for r in rows),
            'olderThan7dNotKnownOutOfStock': sum((r['ageDays'] is None or r['ageDays'] > 7) and r['availability'] != 'out-of-stock' for r in rows),
            'supported': sum(bool(r['sourceId']) for r in rows), 'states': dict(Counter(r['queueState'] for r in rows)),
            'sources': dict(sources)}


def candidates(targets, state, now):
    result = []
    for target in targets:
        observation = active_entry(target, state).get('observation', {})
        when = instant(observation.get('checkedAt'))
        public = instant(target['previousAvailabilityAt'] if observation.get('state') == 'sold-out' else target['previousCheckedAt'])
        if (when and now - INTERVAL < when <= now and (not public or when > public)
                and observation.get('state') in ('confirmed', 'sold-out')):
            result.append(observation)
    return result


def export(directory, targets, state, now):
    rows = inventory(targets, state, now)
    report = {'schemaVersion': 1, 'dataScope': 'local-checkout', 'checkedAt': now.astimezone(KST).isoformat(), 'summary': summarize(rows), 'rows': rows}
    atomic_json(directory / 'queue.json', report)
    atomic_json(directory / 'observations.json', {'schemaVersion': 1, 'adapter': ADAPTER,
                'checkedOn': now.astimezone(KST).date().isoformat(), 'rows': candidates(targets, state, now)})
    review = [r for r in rows if r['queueState'] in ('manual-review', 'review-required', 'invalid-observation')]
    atomic_json(directory / 'review-next.json', {'checkedAt': report['checkedAt'], 'total': len(review), 'rows': review[:6]})
    atomic_json(directory / 'access-review.json', {'checkedAt': report['checkedAt'],
                'sources': state.get('sources', {}), 'rows': [r for r in rows if r['queueState'] == 'source-blocked']})
    return report


def clean_reason(error):
    reason = str(error)
    return reason if re.fullmatch(r'[A-Z_a-z0-9:\[\]-]{1,100}', reason) else 'DETAIL_VALIDATION_FAILED'


def record_stop(state, host, reason, now):
    previous = state.setdefault('sources', {}).get(host, {})
    failures = previous.get('failures', 0) + 1
    transient = reason == 'network-unavailable' or bool(re.fullmatch(r'http-5\d\d-stopped', reason))
    state['sources'][host] = {'state': 'backoff' if transient else 'blocked', 'reason': reason,
        'attemptedAt': now.isoformat(), 'failures': failures,
        'retryAfter': (now + timedelta(hours=min(24, 2 ** min(failures - 1, 5)))).isoformat() if transient else None}


def collect(targets, state, directory, *, limit=160, clock=utcnow, monotonic=time.monotonic, client_factory=None):
    now = clock()
    report = {'runId': uuid4().hex, 'dataScope': 'local-checkout', 'startedAt': now.astimezone(KST).isoformat(), 'status': 'running',
              'attempted': 0, 'confirmed': 0, 'soldOut': 0, 'reviewRequired': 0, 'sourceStopped': 0,
              'aiCalls': 0, 'published': False, 'adapter': ADAPTER, 'rows': []}
    due = [row for row in inventory(targets, state, now) if row['queueState'] == 'due'][:limit]
    report['planned'] = len(due)
    def checkpoint():
        atomic_json(directory / 'state.json', state)
        atomic_json(directory / 'runs' / (report['runId'] + '.json'), report)
        atomic_json(directory / 'last-run.json', report)
    checkpoint()
    started = monotonic()
    client = (client_factory or (lambda: PublicFetch(ORIGIN, max_age_seconds=900)))() if due else None
    if due:
        try:
            client.robots()
            if not 0 <= client.delay <= 30:
                raise SourceStopped('crawl-delay-review')
        except SourceStopped as error:
            record_stop(state, due[0]['host'], clean_reason(error), clock())
            report['sourceStopped'] += 1
            report['status'] = 'source-stopped'
            due = []
    for target in due:
        if monotonic() - started > 900:
            report['status'] = 'budget-paused'
            break
        attempted = clock()
        entry = {'identity': target['identity'], 'attemptedAt': attempted.isoformat(), 'status': 'running'}
        state.setdefault('offers', {})[target['offerId']] = entry
        report['attempted'] += 1
        checkpoint()
        try:
            raw, charset = client.get(target['url'])
            observed = getattr(client, 'observed_at', None) or clock()
            source = {'url': target['url'], 'sourceId': target['sourceId'], 'listName': target['name'], 'observedAt': observed.isoformat()}
            parsed = parse_offer(raw.decode(charset or 'utf-8', errors='strict'), source)
            result = {**{k: target[k] for k in ('category', 'productId', 'offerId', 'url', 'sourceId', 'previousPrice', 'previousCheckedAt')},
                      **parsed, 'name': target['name'], 'identity': target['identity'],
                      'evidenceSha256': sha256(raw).hexdigest(), 'adapter': ADAPTER}
            if result['state'] == 'confirmed' and result.get('availability') != 'in-stock':
                result.update(state='review-required', reason='STOCK_UNVERIFIED')
            if result['state'] == 'confirmed' and abs(result['price'] / target['previousPrice'] - 1) > .30:
                result.update(state='review-required', reason='PRICE_CHANGE_OVER_30_PERCENT')
            entry.update(status=result['state'], reason=result.get('reason'), observation=result)
            report['rows'].append(result)
            if result['state'] == 'confirmed':
                report['confirmed'] += 1
            elif result['state'] == 'sold-out':
                report['soldOut'] += 1
            else:
                report['reviewRequired'] += 1
            state.setdefault('sources', {}).pop(target['host'], None)
        except SourceStopped as error:
            reason = clean_reason(error)
            entry.update(status='source-stopped', reason=reason)
            report['rows'].append({'offerId': target['offerId'], 'state': 'source-stopped', 'reason': reason, 'attemptedAt': attempted.isoformat()})
            if reason in ('http-404-stopped', 'http-410-stopped'):
                entry.update(status='review-required', reason='PRODUCT_PAGE_UNAVAILABLE')
                report['reviewRequired'] += 1
                checkpoint()
                continue
            record_stop(state, target['host'], reason, clock())
            report['sourceStopped'] += 1
            report['status'] = 'source-stopped'
            checkpoint()
            break
        except (ValueError, UnicodeError, KeyError, TypeError, AttributeError) as error:
            entry.update(status='review-required', reason=clean_reason(error), errorClass=type(error).__name__)
            report['rows'].append({'offerId': target['offerId'], 'state': 'review-required', 'reason': entry['reason'], 'attemptedAt': attempted.isoformat()})
            report['reviewRequired'] += 1
        checkpoint()
    if report['status'] == 'running':
        report['status'] = 'review-required' if report['reviewRequired'] else 'collected' if report['attempted'] else 'no-due-offers'
    report['completedAt'] = clock().astimezone(KST).isoformat()
    report['summary'] = export(directory, targets, state, clock())['summary']
    checkpoint()
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description='가격 대기열과 검증된 공개 판매처 관측. 자동 게시 없음.')
    parser.add_argument('command', choices=('plan', 'collect', 'record-review'))
    parser.add_argument('--state-dir', type=Path, default=DEFAULT_STATE)
    parser.add_argument('--limit', type=int, default=160)
    parser.add_argument('--offer-id')
    parser.add_argument('--outcome', choices=('manual-pending', 'access-blocked', 'identity-changed', 'verified-in-production'))
    parser.add_argument('--note', help='계정 정보 없이 실제 검토 결과만 입력')
    args = parser.parse_args(argv)
    directory = args.state_dir.resolve()
    if directory == ROOT or directory.is_relative_to(ROOT / 'src') or directory.is_relative_to(ROOT / '.git') or not 1 <= args.limit <= 160:
        parser.error('별도 상태 폴더와 1~160 한도를 사용하세요.')
    directory.mkdir(parents=True, exist_ok=True)
    try:
        with queue_lock(directory):
            targets = load_targets()
            state = read(directory / 'state.json', {'schemaVersion': 1, 'offers': {}, 'sources': {}})
            if state.get('schemaVersion') != 1 or not isinstance(state.get('offers'), dict) or not isinstance(state.get('sources'), dict):
                raise ValueError('INVALID_STATE')
            import_access_evidence(state, ROOT.parent / 'bluedeal-new/ops/private/maintenance/last-health.local.json', utcnow())
            if args.command == 'collect':
                result = collect(targets, state, directory, limit=args.limit)
            else:
                if args.command == 'record-review':
                    target = next((r for r in targets if r['offerId'] == args.offer_id), None)
                    if not target or not args.outcome or not args.note or len(args.note) > 1000:
                        raise ValueError('REVIEW_FIELDS_REQUIRED')
                    entry = active_entry(target, state).copy()
                    entry.update(identity=target['identity'], reviewedAt=utcnow().isoformat(), status='manual-reviewed', reason=args.outcome, note=args.note)
                    state['offers'][target['offerId']] = entry
                    if args.outcome == 'access-blocked':
                        record_stop(state, target['host'], 'manual-access-blocked', utcnow())
                    atomic_json(directory / 'reviews' / (uuid4().hex + '.json'), {'offerId': target['offerId'], **entry})
                atomic_json(directory / 'state.json', state)
                result = export(directory, targets, state, utcnow())
                result = {'status': args.command, 'summary': result['summary']}
            print(json.dumps({key: value for key, value in result.items() if key != 'rows'}, ensure_ascii=False))
            return 2 if result.get('status') == 'source-stopped' else 0
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({'status': 'failed', 'reason': clean_reason(error), 'published': False}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
