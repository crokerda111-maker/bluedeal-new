"""Rules shared by the private editor inbox and complete-PC discovery."""
from datetime import datetime, timedelta
import re
from urllib.parse import parse_qs, urlsplit


def source_url(post):
    """Keep the bulletin board's post identity, without any tracking parameters."""
    post_id = post.get("post_id")
    original = post.get("post_url")
    if not isinstance(post_id, str) or not re.fullmatch(r"[0-9]{1,24}", post_id):
        return None
    if not isinstance(original, str) or len(original) > 500 or re.search(r"[\s\\\x00-\x1f]", original):
        return None
    try:
        parts = urlsplit(original)
        if parts.scheme != "https" or not parts.netloc:
            return None
        location = parts.netloc + parts.path
        if post.get("source") == "ppomppu" and location == "www.ppomppu.co.kr/zboard/view.php":
            params = parse_qs(parts.query, keep_blank_values=True, max_num_fields=16)
            if params.get("id") == ["ppomppu"] and params.get("no") == [post_id]:
                return f"https://www.ppomppu.co.kr/zboard/view.php?id=ppomppu&no={post_id}"
        if ((post.get("source") == "quasarzone" and location == f"quasarzone.com/bbs/qb_saleinfo/views/{post_id}")
                or (post.get("source") == "coolenjoy" and location == f"coolenjoy.net/bbs/jirum/{post_id}")):
            return "https://" + location
    except ValueError:
        pass
    return None


def excluded_title(title):
    return bool(re.search(r"(?:래플|응모|추첨|모음전|가격\s*상이|외\s*다수|상품\s*모음)"
                          r"|(?:^|[\s\[(【])(?:판매\s*)?(?:종료|품절|마감)(?:$|[\s\])】!])", title))


def recent_listing_time(post, now):
    """Latest possible publication time, capped by the actual observation."""
    # Missing status in legacy snapshots is unknown. Rebuild from source evidence.
    if post.get("ended") is not False or post.get("ended_in_heading") or post.get("offer_kind") != "listing":
        return None
    if excluded_title(str(post.get("title", ""))):
        return None
    try:
        lower = datetime.fromisoformat(post["posted_lower"])
        upper = datetime.fromisoformat(post["posted_upper"])
        observed = datetime.fromisoformat(post["reported_observed_at"])
    except (KeyError, TypeError, ValueError):
        return None
    if not all(stamp.tzinfo is not None for stamp in (lower, upper, observed)):
        return None
    if not lower <= observed <= now or not timedelta(0) < upper - lower <= timedelta(days=1):
        return None
    # A date-only post from this morning has tomorrow at midnight as its
    # exclusive upper bound. Neither date precision nor crawl time is invented.
    at = min(upper, observed)
    return at if at > now - timedelta(days=7) else None
