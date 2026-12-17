import json

from stock_report.config import ROOT, deep_merge, load_settings, load_symbols
from stock_report.site import prune_old, render_page, sym_file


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


def test_prune_old(tmp_path):
    r, d = tmp_path / "r", tmp_path / "d"
    r.mkdir(); d.mkdir()
    for day in ("2026-09-17", "2026-09-18", "2026-12-17"):
        (r / f"report_{day}.html").write_text("x"); (d / f"{day}.json").write_text("{}")
    (r / "index.html").write_text("x")
    assert prune_old(r, d, "2026-12-17", 90) == 2
    assert sorted(p.name for p in r.iterdir()) == ["index.html", "report_2026-09-18.html", "report_2026-12-17.html"]


def test_render_page_inlines_everything():
    page = render_page(ROOT / "web", {"date": "2026-12-17", "x": "</script><b>"}, "/*chart*/")
    for marker in ("/*__CSS__*/", "/*__APP__*/", "/*__CHARTJS__*/", "/*__DATA__*/"):
        assert marker not in page
    assert "/*chart*/" in page and "const D = {" in page
    assert "<\\/script><b>" in page  # ข้อมูลปิดแท็ก script ก่อนเวลาไม่ได้
    json.loads(page.split("const D = ")[1].split(";\n")[0].replace("<\\/", "</"))
