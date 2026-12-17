import datetime as dt

from stock_report.news import analyze_news, parse_date, strip_html

NOW = dt.datetime(2026, 12, 17, 12, tzinfo=dt.timezone.utc)


def item(title, hours=1, source="X", ticker=None, desc=""):
    return dict(title=title, link="http://x", desc=desc, date=NOW - dt.timedelta(hours=hours),
                source=source, feed="f", ticker=ticker)


def test_helpers():
    assert strip_html("<b>A &amp; B</b>  c") == "A & B c"
    assert parse_date("Wed, 16 Dec 2026 10:00:00 GMT").year == 2026
    assert parse_date("bad") is None


def test_categories_sentiment_dedupe_age():
    items = [
        item("Fed signals rate cut as inflation cools", source="A"),
        item("Fed signals rate cut as inflation cools", source="B"),        # ซ้ำ -> รวมแหล่ง
        item("Nvidia shares plunge on chip export warning"),
        item("Old story about oil", hours=100),                               # เก่าเกิน -> ตัดทิ้ง
    ]
    out = analyze_news(items, {"NVDA": "Nvidia"}, max_age_hours=36, now=NOW)
    assert len(out) == 2
    fed = next(n for n in out if "Fed" in n["title"])
    assert "fed" in fed["cats"] and fed["sources"] == {"A", "B"}
    nv = next(n for n in out if "Nvidia" in n["title"])
    assert nv["sent"] == "ลบ" and "NVDA" in nv["tickers"] and "tech" in nv["cats"]
    assert out == sorted(out, key=lambda r: -r["impact"])
    assert all(n["impact_label"] in ("สูง", "กลาง", "ต่ำ") for n in out)
