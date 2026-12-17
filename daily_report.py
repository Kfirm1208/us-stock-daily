# -*- coding: utf-8 -*-
"""
ระบบสรุปหุ้น / ดัชนี / กองทุน (ETF) สหรัฐรายวัน
------------------------------------------------
- ดึงราคาย้อนหลัง 5 ปีจาก Yahoo Finance
- คำนวณตัวชี้วัดทางเทคนิคและความเสี่ยง แล้วให้คะแนน "ระยะสั้น" และ "ระยะยาว"
- ดึงข่าวสำคัญทั่วโลกจาก RSS, จัดหมวด, ประเมินผลกระทบ / ทิศทางข่าว
- สรุปข่าวรายวันเป็นภาษาไทย (แบบกฎอัตโนมัติ หรือใช้ Claude ถ้าตั้งค่าไว้)
- สร้างแดชบอร์ด HTML: reports/dashboard.html (ล่าสุด) และ reports/report_YYYY-MM-DD.html

วิธีใช้:  python daily_report.py            (ปกติ)
          python daily_report.py --no-ai    (ไม่ใช้ Claude สรุปข่าว)
          python daily_report.py --no-news  (ข้ามข่าว)

หมายเหตุ: เป็นเครื่องมือช่วยวิเคราะห์เชิงสถิติเท่านั้น ไม่ใช่คำแนะนำการลงทุน
"""
import argparse
import datetime as dt
import email.utils
import html
import json
import math
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd

BASE = Path(__file__).resolve().parent
REPORTS = BASE / "reports"
DATA = BASE / "data"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def log(msg):
    print(f"[{dt.datetime.now():%H:%M:%S}] {msg}", flush=True)


# ---------------------------------------------------------------- price data
def fetch_yahoo_chart(sym, rng="5y"):
    """ดึงข้อมูลจาก Yahoo chart API โดยตรง (ใช้เมื่อ yfinance ใช้ไม่ได้)"""
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.request.quote(sym)}"
           f"?range={rng}&interval=1d&includeAdjustedClose=true")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        j = json.load(r)
    res = j["chart"]["result"][0]
    idx = pd.to_datetime(res["timestamp"], unit="s").normalize()
    q = res["indicators"]["quote"][0]
    adj = res["indicators"].get("adjclose", [{}])[0].get("adjclose") or q["close"]
    df = pd.DataFrame({"Close": adj, "Volume": q.get("volume")}, index=idx)
    return df[~df.index.duplicated(keep="last")].dropna(subset=["Close"])


def fetch_prices(symbols, fallback=None):
    out = {}
    try:
        import yfinance as yf
        log(f"ดาวน์โหลดราคา {len(symbols)} ตัวผ่าน yfinance ...")
        raw = yf.download(symbols, period="5y", interval="1d", auto_adjust=True,
                          group_by="ticker", progress=False, threads=True)
        for s in symbols:
            try:
                df = raw[s][["Close", "Volume"]].dropna(subset=["Close"])
                if len(df) > 30:
                    df.index = pd.to_datetime(df.index).tz_localize(None).normalize()
                    out[s] = df
            except Exception:
                pass
    except Exception as e:
        log(f"yfinance ใช้ไม่ได้ ({e}) -> ใช้ Yahoo chart API แทน")
    missing = [s for s in symbols if s not in out and (fallback is None or s in fallback)]
    skipped = [s for s in symbols if s not in out and s not in missing]
    if skipped:
        log(f"  ข้าม {len(skipped)} ตัวที่ไม่มีข้อมูล: {', '.join(skipped[:15])}{' ...' if len(skipped) > 15 else ''}")
    if missing:
        log(f"ดึงตรงจาก Yahoo chart API: {', '.join(missing)}")
        for s in missing:
            try:
                out[s] = fetch_yahoo_chart(s)
            except Exception as e:
                log(f"  ! ดึง {s} ไม่ได้: {e}")
    return out


# ---------------------------------------------------------------- indicators
def rsi(close, n=14):
    d = close.diff()
    up = d.clip(lower=0).ewm(alpha=1 / n, adjust=False).mean()
    dn = (-d.clip(upper=0)).ewm(alpha=1 / n, adjust=False).mean()
    rs = up / dn.replace(0, np.nan)
    return 100 - 100 / (1 + rs)


def ret_n(c, n):
    return float(c.iloc[-1] / c.iloc[-1 - n] - 1) if len(c) > n else None


def compute_metrics(df, bench_ret):
    c = df["Close"].astype(float)
    v = df["Volume"].astype(float) if "Volume" in df else pd.Series(dtype=float)
    last = float(c.iloc[-1])
    sma20, sma50, sma200 = (c.rolling(n).mean() for n in (20, 50, 200))
    ema12, ema26 = c.ewm(span=12, adjust=False).mean(), c.ewm(span=26, adjust=False).mean()
    macd = ema12 - ema26
    hist = macd - macd.ewm(span=9, adjust=False).mean()
    r = c.pct_change()
    r1y = r.iloc[-252:].dropna()
    vol1y = float(r1y.std() * math.sqrt(252)) if len(r1y) > 20 else None
    w = c.iloc[-252:]
    mdd = float((w / w.cummax() - 1).min())
    ytd_base = c[c.index < pd.Timestamp(c.index[-1].year, 1, 1)]
    ytd = float(last / ytd_base.iloc[-1] - 1) if len(ytd_base) else None
    yrs = (c.index[-1] - c.index[0]).days / 365.25
    cagr3 = float((last / c.iloc[-757]) ** (1 / 3) - 1) if len(c) > 757 else None
    cagr5 = float((last / c.iloc[0]) ** (1 / yrs) - 1) if yrs > 4.5 else None
    beta = None
    if bench_ret is not None:
        j = pd.concat([r1y, bench_ret], axis=1, join="inner").dropna()
        if len(j) > 60 and j.iloc[:, 1].var() > 0:
            beta = float(j.cov().iloc[0, 1] / j.iloc[:, 1].var())
    volratio = None
    if len(v.dropna()) > 50 and v.iloc[-50:].mean() > 0:
        volratio = float(v.iloc[-5:].mean() / v.iloc[-50:].mean())

    def cross(a, b, look=10):
        s = np.sign((a - b).dropna())
        s = s.iloc[-(look + 1):]
        if len(s) < 2:
            return None
        ch = s.diff().fillna(0)
        if (ch > 0).any():
            return "golden"
        if (ch < 0).any():
            return "death"
        return None

    ret1y = ret_n(c, 252)
    m = dict(
        price=last,
        chg1d=ret_n(c, 1), chg1w=ret_n(c, 5), chg1m=ret_n(c, 21), chg3m=ret_n(c, 63),
        chg6m=ret_n(c, 126), ytd=ytd, chg1y=ret1y, cagr3=cagr3, cagr5=cagr5,
        sma20=float(sma20.iloc[-1]), sma50=float(sma50.iloc[-1]),
        sma200=float(sma200.iloc[-1]) if len(c) >= 200 else None,
        rsi=float(rsi(c).iloc[-1]),
        macd_hist=float(hist.iloc[-1]), macd_hist_prev=float(hist.iloc[-2]),
        vol1y=vol1y, maxdd1y=mdd,
        sharpe=((ret1y - CFG["risk_free_rate"]) / vol1y) if (ret1y is not None and vol1y) else None,
        high52=float(w.max()), low52=float(w.min()), dist_high=float(last / w.max() - 1),
        beta=beta, volratio=volratio,
        cross50_200=cross(sma50, sma200) if len(c) >= 210 else None,
        macd_cross=cross(macd, macd.ewm(span=9, adjust=False).mean(), 3),
    )
    return {k: (None if isinstance(x, float) and (math.isnan(x) or math.isinf(x)) else x) for k, x in m.items()}


def pct_rank(values, higher_better=True):
    """คืนค่าเปอร์เซ็นไทล์ 0..1 ของแต่ละค่า (None -> 0.5)"""
    s = pd.Series(values, dtype=float)
    rk = s.rank(pct=True, ascending=higher_better)
    return [0.5 if pd.isna(x) else float(x) for x in rk]


NOSCORE = {"^VIX", "^TNX", "DX-Y.NYB", "THB=X"}  # ตัววัดความกลัว/อัตราผลตอบแทน/ค่าเงิน ไม่ให้คะแนนลงทุน


def score_assets(assets):
    sc = [a for a in assets if a["sym"] not in NOSCORE]
    M = [a["m"] for a in sc]
    rk = {
        "1m": pct_rank([m["chg1m"] for m in M]),
        "1w": pct_rank([m["chg1w"] for m in M]),
        "1y": pct_rank([m["chg1y"] for m in M]),
        "3y": pct_rank([m["cagr3"] if m["cagr3"] is not None else m["chg1y"] for m in M]),
        "sharpe": pct_rank([m["sharpe"] for m in M]),
        "mdd": pct_rank([m["maxdd1y"] for m in M]),  # ค่าติดลบน้อยกว่า = ดีกว่า
        "vol": pct_rank([m["vol1y"] for m in M], higher_better=False),
    }
    for i, a in enumerate(sc):
        m = a["m"]
        st, lt, why_st, why_lt = 0.0, 0.0, [], []
        p = m["price"]
        # ---------- ระยะสั้น (แนวโน้ม 20/50 วัน, โมเมนตัม, MACD, RSI, วอลุ่ม)
        if p > m["sma20"]:
            st += 10; why_st.append(("+", "ราคายืนเหนือเส้นค่าเฉลี่ย 20 วัน"))
        else:
            why_st.append(("-", "ราคาต่ำกว่าเส้นค่าเฉลี่ย 20 วัน"))
        if m["sma20"] > m["sma50"]:
            st += 10; why_st.append(("+", "SMA20 อยู่เหนือ SMA50 (แนวโน้มระยะสั้นขาขึ้น)"))
        if p > m["sma50"]:
            st += 10
        st += 15 * rk["1m"][i] + 10 * rk["1w"][i]
        if m["macd_hist"] > 0:
            st += 10
        if m["macd_hist"] > m["macd_hist_prev"]:
            st += 10
        if m["macd_cross"] == "golden":
            why_st.append(("+", "MACD เพิ่งตัดขึ้นเหนือเส้นสัญญาณ"))
        elif m["macd_cross"] == "death":
            why_st.append(("-", "MACD เพิ่งตัดลงใต้เส้นสัญญาณ"))
        elif m["macd_hist"] > 0:
            why_st.append(("+", "MACD อยู่เหนือเส้นสัญญาณ (โมเมนตัมเป็นบวก)"))
        else:
            why_st.append(("-", "MACD อยู่ใต้เส้นสัญญาณ (โมเมนตัมเป็นลบ)"))
        m1 = m["chg1m"] or 0
        if rk["1m"][i] >= 0.75:
            why_st.append(("+", f"ผลตอบแทน 1 เดือน {m1*100:+.1f}% อยู่กลุ่มแข็งแกร่งที่สุด"))
        elif rk["1m"][i] <= 0.25:
            why_st.append(("-", f"ผลตอบแทน 1 เดือน {m1*100:+.1f}% อยู่กลุ่มอ่อนแอที่สุด"))
        r = m["rsi"]
        if 30 <= r <= 70:
            why_st.append(("·", f"RSI {r:.0f} อยู่ในโซนปกติ"))
        if r > 70:
            st += 3; why_st.append(("-", f"RSI {r:.0f} ซื้อมากเกินไป (Overbought) เสี่ยงพักฐาน"))
        elif r >= 65:
            st += 10
        elif r >= 45:
            st += 15
        elif r >= 35:
            st += 8
        elif r >= 30:
            st += 6
        else:
            st += 10; why_st.append(("+", f"RSI {r:.0f} ขายมากเกินไป (Oversold) มีโอกาสรีบาวด์"))
        vr = m["volratio"]
        if vr is not None and vr > 1.2 and (m["chg1w"] or 0) > 0:
            st += 10; why_st.append(("+", f"วอลุ่มสูงกว่าปกติ {vr:.1f} เท่าพร้อมราคาขึ้น"))
        elif vr is not None and 0.8 <= vr <= 1.2:
            st += 5
        else:
            st += 2
        # ---------- ระยะยาว (SMA200, ผลตอบแทน 1-3 ปี, Sharpe, Drawdown, ความผันผวน)
        if m["sma200"] is not None:
            if p > m["sma200"]:
                lt += 12; why_lt.append(("+", "ราคาเหนือเส้นค่าเฉลี่ย 200 วัน (ขาขึ้นระยะยาว)"))
            else:
                why_lt.append(("-", "ราคาต่ำกว่าเส้นค่าเฉลี่ย 200 วัน (ขาลงระยะยาว)"))
            if m["sma50"] > m["sma200"]:
                lt += 13
        if m["cross50_200"] == "golden":
            why_lt.append(("+", "เกิด Golden Cross (SMA50 ตัดขึ้น SMA200) ล่าสุด"))
        elif m["cross50_200"] == "death":
            why_lt.append(("-", "เกิด Death Cross (SMA50 ตัดลง SMA200) ล่าสุด"))
        lt += 12 * rk["1y"][i] + 18 * rk["3y"][i] + 15 * rk["sharpe"][i] + 10 * rk["mdd"][i] + 10 * rk["vol"][i]
        dh = m["dist_high"]
        lt += 10 if dh >= -0.10 else 6 if dh >= -0.20 else 2
        if m["sharpe"] is not None and m["sharpe"] > 1:
            why_lt.append(("+", f"ผลตอบแทนต่อความเสี่ยงดี (Sharpe {m['sharpe']:.2f})"))
        if m["maxdd1y"] < -0.30:
            why_lt.append(("-", f"เคยร่วงหนักถึง {m['maxdd1y']*100:.0f}% ในรอบปี"))
        if m["cagr3"] is not None:
            why_lt.append(("+" if m["cagr3"] > 0.10 else "-" if m["cagr3"] < 0 else "·",
                           f"ผลตอบแทนเฉลี่ยต่อปี 3 ปี {m['cagr3']*100:.1f}%"))
        a["st"], a["lt"] = round(st, 1), round(lt, 1)
        a["total"] = round(0.4 * st + 0.6 * lt, 1)
        a["why_st"], a["why_lt"] = why_st, why_lt
        a["st_label"], a["lt_label"] = label(st), label(lt)


def label(s):
    if s >= 70:
        return "น่าสนใจ"
    if s >= 55:
        return "ทยอยสะสม/ติดตาม"
    if s >= 40:
        return "เป็นกลาง"
    return "ระวัง"


# ---------------------------------------------------------------- news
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


def analyze_news(items, names):
    now = dt.datetime.now(dt.timezone.utc)
    max_age = dt.timedelta(hours=CFG["news_max_age_hours"])
    seen, out = {}, []
    name_map = {}
    for sym, nm in CFG["watchlist"]["stock"].items():  # จับคู่ชื่อบริษัทเฉพาะหุ้นรายตัว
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


def get_news(names):
    feeds = list(CFG["news_feeds"])
    if CFG.get("ticker_news_for_stocks"):
        for sym in CFG["watchlist"]["stock"]:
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
    news = analyze_news(allitems, names)
    log(f"ได้ข่าว {len(news)} รายการ (หลังตัดซ้ำ/ข่าวเก่า)")
    return news, errs


# ---------------------------------------------------------------- summaries
def fmt_pct(x):
    return "n/a" if x is None else f"{x*100:+.2f}%"


def rule_summary(assets, news, everything=()):
    by = {a["sym"]: a for a in assets}
    lines = []
    idx = [s for s in ("^GSPC", "^IXIC", "^DJI", "^RUT") if s in by]
    if idx:
        lines.append("ดัชนีหลักวันล่าสุด: " + ", ".join(f"{by[s]['name']} {fmt_pct(by[s]['m']['chg1d'])}" for s in idx))
    if "^VIX" in by:
        v = by["^VIX"]["m"]["price"]
        mood = "ตลาดสงบ ความกลัวต่ำ" if v < 15 else "ความกังวลปานกลาง" if v < 22 else "ความกลัวสูง ตลาดผันผวน"
        lines.append(f"VIX อยู่ที่ {v:.1f} → {mood}")
    tradable = [a for a in assets if a["type"] != "index"]
    mv = sorted(tradable, key=lambda a: a["m"]["chg1d"] or 0)
    if mv:
        lines.append("ขึ้นแรงสุด: " + ", ".join(f"{a['sym']} {fmt_pct(a['m']['chg1d'])}" for a in mv[::-1][:3])
                     + " | ลงแรงสุด: " + ", ".join(f"{a['sym']} {fmt_pct(a['m']['chg1d'])}" for a in mv[:3]))
    scored = [a for a in tradable if "st" in a]
    if scored:
        lines.append("คะแนนระยะสั้นสูงสุด: " + ", ".join(
            f"{a['sym']} ({a['st']:.0f})" for a in sorted(scored, key=lambda a: -a["st"])[:3]))
        lines.append("คะแนนระยะยาวสูงสุด: " + ", ".join(
            f"{a['sym']} ({a['lt']:.0f})" for a in sorted(scored, key=lambda a: -a["lt"])[:3]))
    wide = [a for a in everything if "st" in a and a["type"] in ("stock", "etf")]
    if len(wide) > len(scored):
        lines.append("คะแนนรวมสูงสุดทั้งตลาด (S&P 500 + ETF): " + ", ".join(
            f"{a['sym']} ({a['total']:.0f})" for a in sorted(wide, key=lambda a: -a["total"])[:5]))
    if news:
        cnt = {}
        for n in news:
            for c in n["cats"]:
                cnt[c] = cnt.get(c, 0) + 1
        catname = {c: nm for c, nm, _ in CATS}
        top = sorted(cnt.items(), key=lambda x: -x[1])[:4]
        lines.append("ประเด็นข่าวที่ถูกพูดถึงมาก: " + ", ".join(f"{catname.get(c, 'อื่นๆ')} ({k})" for c, k in top))
        pos = sum(n["sent"] == "บวก" for n in news[:40])
        neg = sum(n["sent"] == "ลบ" for n in news[:40])
        tone = "ค่อนข้างบวก" if pos > neg * 1.3 else "ค่อนข้างลบ" if neg > pos * 1.3 else "ผสม/เป็นกลาง"
        lines.append(f"โทนข่าวสำคัญ 40 อันดับแรก: บวก {pos} / ลบ {neg} → {tone}")
    return lines


def ai_summary(assets, news):
    if not CFG.get("ai_summary", {}).get("enabled"):
        return None, "ปิดไว้ใน config"
    try:
        import anthropic
    except ImportError:
        return None, "ยังไม่ได้ติดตั้งแพ็กเกจ anthropic (pip install anthropic)"
    by = {a["sym"]: a for a in assets}
    mk = []
    for a in assets:
        m = a["m"]
        mk.append(f"{a['sym']} ({a['name']}): 1D {fmt_pct(m['chg1d'])}, 1M {fmt_pct(m['chg1m'])}, "
                  f"1Y {fmt_pct(m['chg1y'])}, RSI {m['rsi']:.0f}"
                  + (f", คะแนนสั้น {a['st']:.0f}, ยาว {a['lt']:.0f}" if "st" in a else ""))
    hl = [f"- [{n['impact_label']}|{','.join(n['cats'])}|{n['sent']}] {n['title']} ({n['source']})"
          + (f" tickers={','.join(sorted(n['tickers']))}" if n["tickers"] else "") for n in news[:60]]
    prompt = (
        "คุณเป็นนักวิเคราะห์ตลาดหุ้นสหรัฐ เขียนสรุปตลาดและข่าวประจำวันเป็นภาษาไทยสำหรับนักลงทุนรายย่อย\n"
        "ใช้เฉพาะข้อมูลด้านล่าง ห้ามแต่งตัวเลขหรือข่าวเพิ่ม\n\n"
        "รูปแบบ (ใช้หัวข้อขึ้นต้นด้วย ## และรายการขึ้นต้นด้วย - เท่านั้น ไม่ต้องใช้ตัวหนา):\n"
        "## ภาพรวมตลาด (2-3 ประโยค)\n## ข่าวสำคัญที่อาจกระทบตลาด (5-8 ข้อ แต่ละข้อบอกว่าเป็นข่าวอะไร และอาจกระทบหุ้น/กลุ่มใด ทางบวกหรือลบ)\n"
        "## มุมมองระยะสั้น\n## มุมมองระยะยาว\n## สิ่งที่ต้องติดตามต่อ\n\n"
        "ปิดท้ายด้วยประโยคเตือนสั้นๆ ว่าไม่ใช่คำแนะนำการลงทุน\n\n"
        f"ข้อมูลตลาด ณ {DATE_STR}:\n" + "\n".join(mk) + "\n\nพาดหัวข่าว (เรียงตามผลกระทบที่ประเมิน):\n" + "\n".join(hl)
    )
    try:
        client = anthropic.Anthropic()
        resp = client.beta.messages.create(
            model=CFG["ai_summary"].get("model", "claude-opus-5-5"),
            max_tokens=8000,
            output_config={"effort": "low"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            messages=[{"role": "user", "content": prompt}],
        )
        if resp.stop_reason == "refusal":
            return None, "โมเดลปฏิเสธคำขอ"
        text = "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()
        return (text or None), None if text else "ไม่ได้รับข้อความตอบกลับ"
    except anthropic.AuthenticationError:
        return None, "ยังไม่ได้ลงชื่อเข้าใช้ Claude API (ant auth login หรือตั้ง ANTHROPIC_API_KEY)"
    except anthropic.RateLimitError:
        return None, "ติด rate limit ของ Claude API"
    except anthropic.APIStatusError as e:
        return None, f"Claude API error {e.status_code}"
    except anthropic.APIConnectionError:
        return None, "เชื่อมต่อ Claude API ไม่ได้"
    except Exception as e:  # เช่น ไม่พบ credentials เลย
        return None, f"ใช้ Claude ไม่ได้: {str(e)[:120]}"


# ---------------------------------------------------------------- main
def get_chartjs():
    """ฝัง Chart.js ลงในไฟล์รายงาน เพื่อให้เปิดดูได้แม้ออฟไลน์"""
    p = BASE / "chart.umd.min.js"
    if not p.exists():
        url = "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            p.write_bytes(r.read())
    return p.read_text(encoding="utf-8").replace("</script", "<\\/script")


def sym_file(sym):
    return re.sub(r"[^A-Za-z0-9.-]", "_", sym) + ".json"


def write_symbol_files(everything, watch):
    """เขียนไฟล์ reports/s/<SYM>.json ให้หน้าเว็บโหลดเมื่อค้นหา และคืนดัชนีสำหรับช่องค้นหา"""
    out = REPORTS / "s"
    if out.exists():
        for p in out.glob("*.json"):
            p.unlink()
    out.mkdir(exist_ok=True)
    index = []
    for a in everything:
        (out / sym_file(a["sym"])).write_text(json.dumps(a, ensure_ascii=False, separators=(",", ":"), default=str),
                                              encoding="utf-8")
        m = a["m"]
        index.append([a["sym"], a["name"], a["type"], round(m["price"], 4), m["chg1d"] and round(m["chg1d"], 5),
                      a.get("st"), a.get("lt"), sym_file(a["sym"]), int(a["sym"] in watch)])
    log(f"เขียนไฟล์ค้นหา {len(index)} ตัว -> {out}")
    return index


def prune_old(keep_days):
    """ลบรายงาน/ข้อมูลที่เก่ากว่า keep_days วัน (นับจากวันที่ของข้อมูลล่าสุด)"""
    cutoff = dt.date.fromisoformat(DATE_STR) - dt.timedelta(days=keep_days)
    removed = 0
    for p in list(REPORTS.glob("report_*.html")) + list(DATA.glob("*.json")):
        try:
            d = dt.date.fromisoformat(p.stem.replace("report_", ""))
        except ValueError:
            continue
        if d < cutoff:
            p.unlink()
            removed += 1
    if removed:
        log(f"ลบรายงานเก่ากว่า {keep_days} วัน {removed} ไฟล์")


def main():
    global CFG, DATE_STR
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-ai", action="store_true")
    ap.add_argument("--no-news", action="store_true")
    args = ap.parse_args()
    CFG = json.loads((BASE / "config.json").read_text(encoding="utf-8"))
    REPORTS.mkdir(exist_ok=True)
    DATA.mkdir(exist_ok=True)

    wl = CFG["watchlist"]
    names, types = {}, {}
    for t, d in wl.items():
        for s, n in d.items():
            names[s], types[s] = n, t
    watch = list(names)
    # รายชื่อที่ค้นหาได้บนเว็บ (S&P 500 + ETF + ดัชนีโลก + สินค้าโภคภัณฑ์/คริปโต)
    uni_path = BASE / "universe.json"
    if uni_path.exists():
        for t, d in json.loads(uni_path.read_text(encoding="utf-8")).items():
            for s, n in d.items():
                names.setdefault(s, n); types.setdefault(s, t)
    prices = fetch_prices(list(names), fallback=set(watch))
    if not prices:
        log("ดึงข้อมูลราคาไม่ได้เลย - ตรวจสอบอินเทอร์เน็ต")
        sys.exit(1)

    bench = CFG["benchmark"]
    bench_ret = prices[bench]["Close"].pct_change().iloc[-252:] if bench in prices else None
    cal = prices[bench].index if bench in prices else max(prices.values(), key=len).index
    last_date = cal[-1]
    DATE_STR = f"{last_date:%Y-%m-%d}"

    everything = []
    for s, df in prices.items():
        try:
            m = compute_metrics(df, bench_ret)
        except Exception as e:  # ข้อมูลสั้นเกินไป ฯลฯ
            log(f"  ! คำนวณ {s} ไม่ได้: {e}")
            continue
        c = df["Close"].reindex(cal).ffill()
        everything.append(dict(sym=s, name=names[s], type=types[s], m=m,
                               close=[None if pd.isna(x) else round(float(x), 4 if x < 10 else 2) for x in c]))
    score_assets(everything)  # คะแนนจัดอันดับเทียบกับทุกตัวในจักรวาล
    by_sym = {a["sym"]: a for a in everything}
    assets = [by_sym[s] for s in watch if s in by_sym]
    log(f"วิเคราะห์ {len(everything)} ตัว (รายการหลัก {len(assets)} ตัว) ข้อมูลถึงวันที่ {DATE_STR}")
    universe = write_symbol_files(everything, set(watch))

    news, news_errs = ([], []) if args.no_news else get_news(names)
    summary_rule = rule_summary(assets, news, everything)
    summary_ai, ai_note = (None, "ปิดด้วย --no-ai") if args.no_ai else ai_summary(assets, news)
    if summary_ai:
        log("สรุปข่าวด้วย Claude สำเร็จ")
    else:
        log(f"ใช้สรุปแบบอัตโนมัติ (ไม่ใช้ AI): {ai_note}")

    payload = dict(
        date=DATE_STR, generated=f"{dt.datetime.now():%Y-%m-%d %H:%M}",
        dates=[f"{d:%Y-%m-%d}" for d in cal],
        assets=assets,
        universe=universe,
        news=[dict(title=n["title"], link=n["link"], desc=n["desc"], source=", ".join(sorted(n["sources"]))[:80],
                   date=n["date"].isoformat() if n["date"] else None, cats=n["cats"], sent=n["sent"],
                   impact=n["impact"], impact_label=n["impact_label"], tickers=sorted(n["tickers"]))
              for n in news[:250]],
        cats={c: nm for c, nm, _ in CATS} | {"other": "อื่นๆ"},
        summary_rule=summary_rule, summary_ai=summary_ai, ai_note=ai_note, news_errors=news_errs,
    )
    # เก็บสรุปรายวัน (ไม่รวมกราฟราคา) ไว้ดูย้อนหลัง
    slim = {k: v for k, v in payload.items() if k not in ("dates", "universe")}
    slim["assets"] = [{k: v for k, v in a.items() if k != "close"} for a in assets]
    (DATA / f"{DATE_STR}.json").write_text(json.dumps(slim, ensure_ascii=False, indent=1, default=str), encoding="utf-8")

    prune_old(CFG.get("keep_days", 90))
    history = sorted((p.stem.replace("report_", "") for p in REPORTS.glob("report_*.html")), reverse=True)
    if DATE_STR not in history:
        history.insert(0, DATE_STR)
    payload["history"] = history

    tpl = (BASE / "template.html").read_text(encoding="utf-8")
    js = json.dumps(payload, ensure_ascii=False, default=str).replace("</", "<\\/")
    page = tpl.replace("/*__DATA__*/null", js).replace("/*__CHARTJS__*/", get_chartjs())
    (REPORTS / f"report_{DATE_STR}.html").write_text(page, encoding="utf-8")
    (REPORTS / "dashboard.html").write_text(page, encoding="utf-8")
    (REPORTS / "index.html").write_text(page, encoding="utf-8")  # หน้าแรกของ GitHub Pages
    log(f"เสร็จแล้ว -> {REPORTS / 'dashboard.html'}")


CFG, DATE_STR = {}, ""
if __name__ == "__main__":
    main()
