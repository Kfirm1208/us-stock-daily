"""ดึงราคาปิด (ปรับปันผล/แตกหุ้นแล้ว) และวอลุ่มรายวันจาก Yahoo Finance"""
import json
import urllib.request

import pandas as pd

from .utils import UA, log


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


def fetch_prices(symbols, fallback=None, period="5y"):
    """ดึงทีละชุดผ่าน yfinance; ตัวที่ขาดและอยู่ใน fallback จะลองดึงตรงจาก chart API อีกครั้ง"""
    out = {}
    try:
        import yfinance as yf
        log(f"ดาวน์โหลดราคา {len(symbols)} ตัวผ่าน yfinance ...")
        raw = yf.download(symbols, period=period, interval="1d", auto_adjust=True,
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
                out[s] = fetch_yahoo_chart(s, period)
            except Exception as e:
                log(f"  ! ดึง {s} ไม่ได้: {e}")
    return out
