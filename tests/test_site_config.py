import json

from stock_report.config import deep_merge, load_settings, load_symbols
from stock_report.site import history_dates, prune_old, sym_file, write_site_data, write_symbol_files


def test_deep_merge_keeps_defaults():
    m = deep_merge({"a": 1, "b": {"x": 1, "y": 2}}, {"b": {"y": 3}})
    assert m == {"a": 1, "b": {"x": 1, "y": 3}}


def test_repo_config_and_symbols():
    s = load_settings()
    assert s.cfg["benchmark"] == "SPY" and s.cfg["scoring"]["labels"]
    names, types, watch = load_symbols(s)
    assert "AAPL" in watch and len(names) > len(watch)
    assert set(types.values()) <= {"stock", "etf", "index", "other"}
    _, _, watch_only = load_symbols(s, include_universe=False)
    assert watch_only == watch


def test_sym_file():
    assert sym_file("^GSPC") == "_GSPC.json"
    assert sym_file("GC=F") == "GC_F.json"
    assert sym_file("BRK-B") == "BRK-B.json"


def test_prune_old_and_history(tmp_path):
    d = tmp_path / "d"
    d.mkdir()
    for day in ("2026-09-17", "2026-09-18", "2026-12-17"):
        (d / f"{day}.json").write_text("{}")
    (d / "notes.json").write_text("{}")
    assert prune_old(d, "2026-12-17", 90) == 1
    assert history_dates(d, "2026-12-18") == ["2026-12-18", "2026-12-17", "2026-09-18"]


def test_write_site_data(tmp_path):
    data, site = tmp_path / "data", tmp_path / "site"
    data.mkdir()
    (data / "2026-12-16.json").write_text('{"date": "2026-12-16"}')
    payload = {"date": "2026-12-17", "history": ["2026-12-17", "2026-12-16"], "x": "ไทย"}
    write_site_data(site, payload, data)
    assert json.loads((site / "latest.json").read_text(encoding="utf-8"))["x"] == "ไทย"
    assert [p.name for p in (site / "days").iterdir()] == ["2026-12-16.json"]


def test_write_symbol_files(tmp_path):
    a = dict(sym="^GSPC", name="S&P 500", type="index", m={"price": 6000.123456, "chg1d": 0.0123456}, st=50.0, lt=60.0)
    idx = write_symbol_files([a], {"^GSPC"}, tmp_path / "s")
    assert idx == [["^GSPC", "S&P 500", "index", 6000.1235, 0.01235, 50.0, 60.0, "_GSPC.json", 1]]
    assert json.loads((tmp_path / "s" / "_GSPC.json").read_text(encoding="utf-8"))["sym"] == "^GSPC"
