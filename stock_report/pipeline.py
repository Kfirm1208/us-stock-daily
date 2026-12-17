"""ขั้นตอนทั้งหมดของรายงานประจำวัน: ราคา -> ตัวชี้วัด -> คะแนน -> ข่าว -> สรุป -> หน้าเว็บ"""
import datetime as dt
import json

import pandas as pd

from . import news as news_mod
from .config import load_symbols
from .indicators import compute_metrics
from .prices import fetch_prices
from .scoring import score_assets
from .site import get_chartjs, history_dates, prune_old, render_page, write_pages, write_symbol_files
from .summary import ai_summary, rule_summary
from .utils import log


def analyze(prices, names, types, cfg):
    """คำนวณตัวชี้วัดและคะแนนของทุกตัว; คืน (รายการทั้งหมด, ปฏิทินวันทำการ)"""
    bench = cfg["benchmark"]
    bench_ret = prices[bench]["Close"].pct_change().iloc[-252:] if bench in prices else None
    cal = prices[bench].index if bench in prices else max(prices.values(), key=len).index
    everything = []
    for s, df in prices.items():
        try:
            m = compute_metrics(df, bench_ret, cfg["risk_free_rate"])
        except Exception as e:  # ข้อมูลสั้นเกินไป ฯลฯ
            log(f"  ! คำนวณ {s} ไม่ได้: {e}")
            continue
        c = df["Close"].reindex(cal).ffill()
        everything.append(dict(sym=s, name=names[s], type=types[s], m=m,
                               close=[None if pd.isna(x) else round(float(x), 4 if x < 10 else 2) for x in c]))
    sc = cfg["scoring"]
    score_assets(everything, sc["no_score"], sc["weights"], sc["labels"])  # จัดอันดับเทียบกับทุกตัว
    return everything, cal


def news_payload(news, limit):
    return [dict(title=n["title"], link=n["link"], desc=n["desc"], source=", ".join(sorted(n["sources"]))[:80],
                 date=n["date"].isoformat() if n["date"] else None, cats=n["cats"], sent=n["sent"],
                 impact=n["impact"], impact_label=n["impact_label"], tickers=sorted(n["tickers"]))
            for n in news[:limit]]


def run(settings, use_ai=True, use_news=True, use_universe=True):
    cfg = settings.cfg
    reports, data = settings.reports, settings.data
    reports.mkdir(parents=True, exist_ok=True)
    data.mkdir(parents=True, exist_ok=True)

    names, types, watch = load_symbols(settings, use_universe)
    prices = fetch_prices(list(names), fallback=set(watch), period=cfg["history_period"])
    if not prices:
        raise SystemExit("ดึงข้อมูลราคาไม่ได้เลย - ตรวจสอบอินเทอร์เน็ต")

    everything, cal = analyze(prices, names, types, cfg)
    date_str = f"{cal[-1]:%Y-%m-%d}"
    by_sym = {a["sym"]: a for a in everything}
    assets = [by_sym[s] for s in watch if s in by_sym]
    log(f"วิเคราะห์ {len(everything)} ตัว (รายการหลัก {len(assets)} ตัว) ข้อมูลถึงวันที่ {date_str}")
    universe = write_symbol_files(everything, set(watch), reports / "s")

    news, news_errs = news_mod.get_news(cfg) if use_news else ([], [])
    summary_rule = rule_summary(assets, news, everything)
    summary_ai, ai_note = ai_summary(assets, news, cfg["ai_summary"], date_str) if use_ai else (None, "ปิดด้วย --no-ai")
    log("สรุปข่าวด้วย Claude สำเร็จ" if summary_ai else f"ใช้สรุปแบบอัตโนมัติ (ไม่ใช้ AI): {ai_note}")

    payload = dict(
        date=date_str, generated=f"{dt.datetime.now():%Y-%m-%d %H:%M}",
        dates=[f"{d:%Y-%m-%d}" for d in cal],
        assets=assets, universe=universe,
        labels=[name for _, name in cfg["scoring"]["labels"]],
        news=news_payload(news, cfg["news_max_items"]), cats=news_mod.category_names(),
        summary_rule=summary_rule, summary_ai=summary_ai, ai_note=ai_note, news_errors=news_errs,
    )
    # เก็บสรุปรายวัน (ไม่รวมกราฟราคา/ดัชนีค้นหา) ไว้ดูย้อนหลังใน data/
    slim = {k: v for k, v in payload.items() if k not in ("dates", "universe")}
    slim["assets"] = [{k: v for k, v in a.items() if k != "close"} for a in assets]
    (data / f"{date_str}.json").write_text(json.dumps(slim, ensure_ascii=False, indent=1, default=str), encoding="utf-8")

    prune_old(reports, data, date_str, cfg["keep_days"])
    payload["history"] = history_dates(reports, date_str)
    page = render_page(settings.web, payload, get_chartjs(settings.web / "vendor" / "chart.umd.min.js"))
    write_pages(reports, date_str, page)
    return payload
