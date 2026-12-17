import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def make_prices(days=800, drift=0.0005, vol=0.01, seed=0, start=100.0):
    """ราคาจำลองแบบสุ่มเดิน (ไม่ต้องใช้อินเทอร์เน็ต)"""
    rng = np.random.default_rng(seed)
    idx = pd.bdate_range("2023-01-02", periods=days)
    close = start * np.exp(np.cumsum(rng.normal(drift, vol, days)))
    return pd.DataFrame({"Close": close, "Volume": rng.integers(1_000_000, 2_000_000, days).astype(float)}, index=idx)


@pytest.fixture
def prices():
    return make_prices
