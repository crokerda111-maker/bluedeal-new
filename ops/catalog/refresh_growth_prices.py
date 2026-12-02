"""Manually recheck the 30 reviewed public Seorin offers without publishing.

    python -m ops.catalog.refresh_growth_prices --dry-run
    python -m ops.catalog.refresh_growth_prices --output ops/private/growth-price-observations.json

Only the observations file is written. The ordinary price, shipping and stock
must pass the existing strict parser. Personal discounts are never applied.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ops.catalog.public_fetch import PublicFetch, SourceStopped
from ops.catalog.seorin_offer import parse_offer

WATCHLIST = ROOT / "ops/catalog/growth-watchlist.json"
DEFAULT_OUTPUT = ROOT / "ops/private/growth-price-observations.json"
ORIGIN = "https://www.seorinexpress.com"
KST = timezone(timedelta(hours=9))
FIELDS = {"category", "productId", "offerId", "name", "url", "sourceId"}
CATEGORIES = {"ssd", "psu", "cooler", "case"}


def read_json(file: Path):
    return json.loads(file.read_text(encoding="utf-8-sig"))


def validate_watchlist(data: dict) -> list[dict]:
    """Accept only the explicitly reviewed 30 identities, never arbitrary URLs."""
    rows = data.get("items") if isinstance(data, dict) else None
    if not isinstance(data, dict) or data.get("schemaVersion") != 1 or not isinstance(rows, list) or len(rows) != 30:
        raise ValueError("INVALID_WATCHLIST")
    offers, source_ids = set(), set()
    for row in rows:
        if not isinstance(row, dict) or set(row) != FIELDS or row["category"] not in CATEGORIES:
            raise ValueError("INVALID_WATCHLIST_ROW")
        for key in ("productId", "offerId"):
            if not isinstance(row[key], str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,160}", row[key]):
                raise ValueError("INVALID_CATALOG_ID")
        if not isinstance(row["name"], str) or not row["name"].strip() or len(row["name"]) > 500:
            raise ValueError("INVALID_PRODUCT_NAME")
        if not isinstance(row["sourceId"], str) or not re.fullmatch(r"\d{10}", row["sourceId"]):
            raise ValueError("INVALID_SOURCE_ID")
        if not isinstance(row["url"], str):
            raise ValueError("INVALID_PUBLIC_URL")
        parsed = urlsplit(row["url"])
        if (parsed.scheme != "https" or parsed.hostname != "www.seorinexpress.com" or
                parsed.username or parsed.password or parsed.port or parsed.fragment or
                parsed.path != "/goods/goods_view.php" or
                parse_qs(parsed.query, keep_blank_values=True) != {"goodsNo": [row["sourceId"]]}):
            raise ValueError("INVALID_PUBLIC_URL")
        if row["offerId"] in offers or row["sourceId"] in source_ids:
            raise ValueError("DUPLICATE_WATCHLIST_ID")
        offers.add(row["offerId"])
        source_ids.add(row["sourceId"])
    return [dict(row) for row in rows]


def load_targets(root: Path = ROOT, watchlist: Path = WATCHLIST) -> list[dict]:
    rows = validate_watchlist(read_json(watchlist))
    products = read_json(root / "src/content/products/catalog.json")["products"]
    additional = root / "src/content/products/reviewedFullPcs.json"
    if additional.exists():
        known = {product["id"] for product in products}
        products += [product for product in read_json(additional) if product["id"] not in known]
    owners = {listing["id"]: product for product in products for listing in product["listings"]}
    links = read_json(root / "src/content/outbound.generated.json")
    prices = {
        row["id"]: row
        for category in CATEGORIES
        for row in read_json(root / f"src/content/prices/{category}.json")["items"]
    }
    for row in rows:
        owner, offer = owners.get(row["offerId"]), prices.get(row["offerId"])
        if (not owner or owner["id"] != row["productId"] or owner["category"] != row["category"] or
                not offer or links.get(offer.get("goCode", ""), {}).get("originalUrl") != row["url"]):
            raise ValueError("CATALOG_IDENTITY_CHANGED")
        price = offer.get("price")
        if not isinstance(price, int) or isinstance(price, bool) or price <= 0:
            raise ValueError("INVALID_PREVIOUS_PRICE")
        row["oldPrice"] = price
    return rows


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def safe_reason(error: Exception) -> str:
    value = str(error)
    return value if re.fullmatch(r"[A-Z_]+(?::[A-Za-z0-9_\[\]]+)?", value) else "DETAIL_VALIDATION_FAILED"


def observe_targets(targets: list[dict], client: PublicFetch, clock=now_utc) -> dict:
    if not targets:
        raise ValueError("EMPTY_TARGETS")
    rows = []
    try:
        client.robots()
    except SourceStopped as error:
        reason = str(error)
        reason = reason if re.fullmatch(r"[a-z0-9-]+", reason) else "source-stopped"
        return {"checkedOn": clock().astimezone(KST).date().isoformat(),
                "rows": [{**targets[0], "state": "source-stopped", "reason": reason}]}
    for target in targets:
        try:
            body, charset = client.get(target["url"])
            observed = clock()
            if observed.tzinfo is None or observed.utcoffset() is None:
                raise ValueError("MISSING_OBSERVATION_TIMEZONE")
            source = {"url": target["url"], "sourceId": target["sourceId"],
                      "listName": target["name"], "observedAt": observed.astimezone(timezone.utc).isoformat()}
            parsed = parse_offer(body.decode(charset or "utf-8", errors="replace"), source)
            rows.append({**target, **parsed})
        except SourceStopped as error:
            reason = str(error)
            reason = reason if re.fullmatch(r"[a-z0-9-]+", reason) else "source-stopped"
            rows.append({**target, "state": "source-stopped", "reason": reason})
            break
        except (ValueError, UnicodeError, KeyError, TypeError, AttributeError) as error:
            rows.append({**target, "state": "review-required", "reason": safe_reason(error)})
    return {"checkedOn": clock().astimezone(KST).date().isoformat(), "rows": rows}


def output_path(value: str | None, root: Path = ROOT) -> Path:
    destination = Path(value) if value else root / "ops/private/growth-price-observations.json"
    if not destination.is_absolute():
        destination = root / destination
    destination = destination.resolve()
    protected = [root / "src", root / ".git", root / "node_modules", root / "ops/catalog"]
    if destination.suffix.lower() != ".json" or any(destination.is_relative_to(p.resolve()) for p in protected):
        raise ValueError("OUTPUT_MUST_BE_A_SEPARATE_JSON_REPORT")
    return destination


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="검토한 공개 상품 30개의 가격 관측 후보만 저장합니다. 게시·배포하지 않습니다.")
    parser.add_argument("--output", help="저장할 JSON 파일. 생략 시 ops/private/growth-price-observations.json")
    parser.add_argument("--dry-run", action="store_true", help="목록과 기존 상품 연결만 검증. 네트워크·파일 쓰기 없음")
    args = parser.parse_args(argv)
    try:
        targets = load_targets()
        destination = output_path(args.output)
        if args.dry_run:
            print(f"[검증 완료] 공개 상품 {len(targets)}개 · 네트워크 요청 없음 · 파일 변경 없음")
            return 0
        result = observe_targets(targets, PublicFetch(ORIGIN))
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        confirmed = sum(row["state"] == "confirmed" for row in result["rows"])
        stopped = any(row["state"] == "source-stopped" for row in result["rows"])
        print(f"[검토 후보 저장] 확정 {confirmed}개 · 보류 {len(result['rows']) - confirmed}개 · 게시·배포 없음")
        return 2 if stopped else 0 if confirmed == len(targets) else 1
    except (OSError, ValueError, KeyError, TypeError):
        print("[중단] 목록·상품 연결·출력 위치 또는 파일 권한을 확인하세요. 서비스 가격은 변경하지 않았습니다.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
