import numpy as np
import pandas as pd

from stock_report.indicators import compute_metrics, ret_n, rsi


def test_rsi_bounds_and_extremes():
    up = pd.Series(np.arange(1, 100, dtype=float))
    assert rsi(up).iloc[-1] > 99
    zig = pd.Series([100 + (i % 2) for i in range(100)], dtype=float)
    assert 40 < rsi(zig).iloc[-1] < 60


def test_ret_n():
    c = pd.Series([100.0, 110.0, 121.0])
    assert abs(ret_n(c, 1) - 0.10) < 1e-9
    assert abs(ret_n(c, 2) - 0.21) < 1e-9
    assert ret_n(c, 5) is None


def test_compute_metrics_fields(prices):
    df = prices(days=800, drift=0.001)
    bench = prices(days=800, seed=1)["Close"].pct_change().iloc[-252:]
    m = compute_metrics(df, bench, risk_free_rate=0.04)
    for k in ("price", "chg1d", "chg1y", "sma20", "sma50", "sma200", "rsi", "vol1y", "maxdd1y", "sharpe", "beta", "cagr3"):
        assert m[k] is not None, k
    assert m["price"] == df["Close"].iloc[-1]
    assert -1 <= m["maxdd1y"] <= 0
    assert 0 <= m["rsi"] <= 100
    assert m["dist_high"] <= 0


def test_compute_metrics_short_history(prices):
    m = compute_metrics(prices(days=120))
    assert m["sma200"] is None and m["chg1y"] is None and m["cagr3"] is None and m["beta"] is None
