"""ตัวชี้วัดทางเทคนิคและความเสี่ยงจากราคาย้อนหลังของแต่ละตัว"""
import math

import numpy as np
import pandas as pd


def rsi(close, n=14):
    d = close.diff()
    up = d.clip(lower=0).ewm(alpha=1 / n, adjust=False).mean()
    dn = (-d.clip(upper=0)).ewm(alpha=1 / n, adjust=False).mean()
    rs = up / dn.replace(0, np.nan)
    out = 100 - 100 / (1 + rs)
    return out.mask((dn == 0) & (up > 0), 100.0)  # ไม่มีวันลงเลย = RSI 100


def ret_n(c, n):
    return float(c.iloc[-1] / c.iloc[-1 - n] - 1) if len(c) > n else None


def compute_metrics(df, bench_ret=None, risk_free_rate=0.04):
    """df: DataFrame ที่มีคอลัมน์ Close (และ Volume ถ้ามี) เรียงตามวันที่; bench_ret: ผลตอบแทนรายวันของ benchmark"""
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
        sharpe=((ret1y - risk_free_rate) / vol1y) if (ret1y is not None and vol1y) else None,
        high52=float(w.max()), low52=float(w.min()), dist_high=float(last / w.max() - 1),
        beta=beta, volratio=volratio,
        cross50_200=cross(sma50, sma200) if len(c) >= 210 else None,
        macd_cross=cross(macd, macd.ewm(span=9, adjust=False).mean(), 3),
    )
    return {k: (None if isinstance(x, float) and (math.isnan(x) or math.isinf(x)) else x) for k, x in m.items()}
