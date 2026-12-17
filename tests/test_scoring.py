from stock_report.indicators import compute_metrics
from stock_report.scoring import label, pct_rank, score_assets


def _assets(prices, n=6):
    out = []
    for i in range(n):
        df = prices(days=800, drift=-0.001 + i * 0.0005, seed=i)
        out.append(dict(sym=f"S{i}", m=compute_metrics(df)))
    return out


def test_pct_rank():
    assert pct_rank([1, 2, 3, 4]) == [0.25, 0.5, 0.75, 1.0]
    assert pct_rank([1, None])[1] == 0.5
    assert pct_rank([1, 2], higher_better=False) == [1.0, 0.5]


def test_label_thresholds():
    assert label(80) == "น่าสนใจ"
    assert label(60) == "ทยอยสะสม/ติดตาม"
    assert label(45) == "เป็นกลาง"
    assert label(10) == "ระวัง"
    assert label(50, [[50, "A"], [0, "B"]]) == "A"


def test_scores_range_and_order(prices):
    assets = _assets(prices)
    score_assets(assets)
    for a in assets:
        assert 0 <= a["st"] <= 100 and 0 <= a["lt"] <= 100
        assert a["total"] == round(0.4 * a["st"] + 0.6 * a["lt"], 1)
        assert a["why_st"] and a["why_lt"]
    # แนวโน้มขาขึ้นแรงสุดควรได้คะแนนระยะยาวสูงกว่าขาลงแรงสุด
    assert assets[-1]["lt"] > assets[0]["lt"]


def test_no_score_and_weights(prices):
    assets = _assets(prices, 4)
    score_assets(assets, no_score={"S0"}, weights={"short": 1.0, "long": 0.0})
    assert "st" not in assets[0]
    assert all(a["total"] == a["st"] for a in assets[1:])
