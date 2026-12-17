"""ข่าวสำคัญทั่วโลก: ดึง RSS, ตัดข่าวซ้ำ/เก่า, จัดหมวด, ประเมินทิศทางและผลกระทบ

ปรับคำค้นของแต่ละหมวดหรือคำบวก/ลบได้ที่ค่าคงที่ด้านล่าง
"""
import datetime as dt
import email.utils
import html
import re
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

from .utils import UA, log

# (รหัสหมวด, ชื่อภาษาไทย, คำค้น) - ข่าวหนึ่งข่าวอยู่ได้หลายหมวด
CATS = [
    ("fed", "ดอกเบี้ย/เฟด", ["fed ", "federal reserve", "powell", "rate cut", "rate hike", "interest rate", "fomc",
                           "treasury yield", "bond yield", "central bank", "ecb", "bank of japan", "boj"]),
    ("macro", "เศรษฐกิจมหภาค", ["inflation", "cpi", "pce", "gdp", "jobs report", "payroll", "unemployment",
                               "jobless", "retail sales", "recession", "consumer confidence", "pmi", "economy"]),
    ("geo", "ภูมิรัฐศาสตร์/การค้า", ["tariff", "sanction", "war", "china", "russia", "ukraine", "iran", "israel",
                                    "taiwan", "trade deal", "trade war", "election", "white house", "trump",
                                    "geopolit", "missile", "conflict", "middle east"]),
    ("energy", "พลังงาน/สินค้าโภคภัณฑ์", ["oil", "opec", "crude", "natural gas", "gold", "copper", "commodit", "brent"]),
    ("tech", "เทคโนโลยี/AI", ["ai ", "artificial intelligence", "chip", "semiconductor", "nvidia", "openai",
                              "data center", "cloud", "software", "apple", "microsoft", "google", "meta", "tesla"]),
    ("earnings", "ผลประกอบการ", ["earnings", "revenue", "profit", "quarter", "guidance", "eps", "results",
                                "forecast", "outlook", "beats", "misses"]),
    ("crypto", "คริปโต", ["bitcoin", "crypto", "ethereum", "stablecoin"]),
    ("market", "ตลาดหุ้น", ["stock", "s&p", "nasdaq", "dow", "wall street", "shares", "rally", "selloff", "sell-off"]),
]
CAT_WEIGHT = {"fed": 3.0, "macro": 2.6, "geo": 2.4, "energy": 1.8, "earnings": 1.8, "tech": 1.6, "market": 1.2, "crypto": 1.0}
POS = ["surge", "soar", "rally", "jump", "gain", "rise", "rises", "record high", "beat", "beats", "upgrade", "strong",
       "boost", "rebound", "optimism", "cut rates", "rate cut", "eases", "cools", "deal", "growth", "higher", "climb"]
NEG = ["plunge", "tumble", "slump", "fall", "falls", "drop", "sink", "miss", "misses", "downgrade", "weak", "fear",
       "recession", "war", "sanction", "tariff", "layoff", "cut jobs", "crash", "selloff", "sell-off", "warns",
       "warning", "concern", "probe", "lawsuit", "hike", "lower", "slide", "risk", "crisis", "default", "inflation"]
HIGH_IMPACT = ["fed", "powell", "inflation", "cpi", "jobs report", "payroll", "recession", "tariff", "war",
               "sanction", "opec", "default", "crisis", "bank of japan", "rate"]


def parse_date(s):
    if not s:
        return None
    try:
        d = email.utils.parsedate_to_datetime(s)
        if d.tzinfo is None:
            d = d.replace(tzinfo=dt.timezone.utc)
        return d
    except Exception:
        try:
            return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception:
            return None


def strip_html(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def fetch_feed(feed):
    try:
        req = urllib.request.Request(feed["url"], headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=15) as r:
            root = ET.fromstring(r.read())
    except Exception as e:
        return feed, [], str(e)
    items = []
    for it in root.iter("item"):
        title = strip_html(it.findtext("title"))
        if not title:
            continue
        src = it.findtext("source") or feed["name"]
        # Google News ต่อท้ายชื่อแหล่งข่าวด้วย " - Source"
        if "news.google.com" in feed["url"] and " - " in title:
            title, src = title.rsplit(" - ", 1)
        items.append(dict(
            title=title, link=(it.findtext("link") or "").strip(),
            desc=strip_html(it.findtext("description"))[:300],
            date=parse_date(it.findtext("pubDate")), source=src.strip(), feed=feed["name"],
            ticker=feed.get("ticker"),
        ))
    return feed, items, None


def analyze_news(items, stock_names=None, max_age_hours=36, now=None):
    """stock_names: {สัญลักษณ์: ชื่อบริษัท} ใช้จับคู่ข่าวกับหุ้น"""
    now = now or dt.datetime.now(dt.timezone.utc)
    max_age = dt.timedelta(hours=max_age_hours)
    seen, out = {}, []
    name_map = {}
    for sym, nm in (stock_names or {}).items():  # จับคู่ชื่อบริษัทเฉพาะหุ้นรายตัว
        name_map[sym] = [nm.split()[0].lower()]
    for n in items:
        if n["date"] and now - n["date"] > max_age:
            continue
        key = re.sub(r"[^a-z0-9]", "", n["title"].lower())[:80]
        if key in seen:
            seen[key]["sources"].add(n["source"])
            if n["ticker"]:
                seen[key]["tickers"].add(n["ticker"])
            continue
        text = " " + (n["title"] + " " + n["desc"]).lower() + " "
        cats = [c for c, _, kws in CATS if any(k in text for k in kws)]
        if not cats:
            cats = ["market"] if n["ticker"] else ["other"]
        p = sum(1 for k in POS if re.search(r"\b" + re.escape(k) + r"\b", text))
        q = sum(1 for k in NEG if re.search(r"\b" + re.escape(k) + r"\b", text))
        sent = "บวก" if p > q else "ลบ" if q > p else "กลาง"
        tick = {n["ticker"]} if n["ticker"] else set()
        for sym, kws in name_map.items():
            if (len(sym) > 2 and re.search(r"\b" + re.escape(sym.lower()) + r"\b", text)) or any(
                    re.search(r"\b" + re.escape(k) + r"\b", text) for k in kws if len(k) > 3):
                tick.add(sym)
        rec = dict(n, cats=cats, sent=sent, pos=p, neg=q, sources={n["source"]}, tickers=tick)
        seen[key] = rec
        out.append(rec)
    for r in out:
        age_h = (now - r["date"]).total_seconds() / 3600 if r["date"] else 24
        base = max(CAT_WEIGHT.get(c, 0.6) for c in r["cats"])
        t = r["title"].lower()
        hi = sum(1 for k in HIGH_IMPACT if k in t)
        r["impact"] = round(base + 0.8 * hi + 0.7 * (len(r["sources"]) - 1) + 0.4 * len(r["tickers"])
                            + max(0, 1.5 - age_h / 16), 2)
        r["impact_label"] = "สูง" if r["impact"] >= 4.5 else "กลาง" if r["impact"] >= 3 else "ต่ำ"
    out.sort(key=lambda r: -r["impact"])
    return out


def category_names():
    return {c: nm for c, nm, _ in CATS} | {"other": "อื่นๆ"}


def get_news(cfg):
    """ดึงและวิเคราะห์ข่าวตาม config; คืน (ข่าวเรียงตามผลกระทบ, รายการแหล่งที่ดึงไม่ได้)"""
    stocks = cfg["watchlist"].get("stock", {})
    feeds = list(cfg["news_feeds"])
    if cfg.get("ticker_news_for_stocks"):
        for sym in stocks:
            feeds.append({"name": f"Yahoo {sym}", "ticker": sym,
                          "url": f"https://feeds.finance.yahoo.com/rss/2.0/headline?s={sym}&region=US&lang=en-US"})
    log(f"ดึงข่าวจาก {len(feeds)} แหล่ง ...")
    allitems, errs = [], []
    with ThreadPoolExecutor(max_workers=10) as ex:
        for feed, items, err in ex.map(fetch_feed, feeds):
            if err:
                errs.append(f"{feed['name']}: {err[:80]}")
            allitems.extend(items)
    for e in errs:
        log(f"  ! {e}")
    news = analyze_news(allitems, stocks, cfg["news_max_age_hours"])
    log(f"ได้ข่าว {len(news)} รายการ (หลังตัดซ้ำ/ข่าวเก่า)")
    return news, errs
