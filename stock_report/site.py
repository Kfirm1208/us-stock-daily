"""สร้างหน้าเว็บ: รวม web/index.html + styles.css + js/*.js + Chart.js + ข้อมูล เป็นไฟล์ HTML เดียว
(เปิดดูได้แม้ออฟไลน์) และเขียนไฟล์ข้อมูลรายตัว reports/s/<SYM>.json สำหรับช่องค้นหา"""
import datetime as dt
import json
import re
import urllib.request
from pathlib import Path

from .utils import UA, log

CHARTJS_URL = "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"


def get_chartjs(cache):
    cache = Path(cache)
    if not cache.exists():
        req = urllib.request.Request(CHARTJS_URL, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            cache.write_bytes(r.read())
    return cache.read_text(encoding="utf-8")


def sym_file(sym):
    """ชื่อไฟล์ที่ปลอดภัยสำหรับ URL เช่น ^GSPC -> _GSPC.json, GC=F -> GC_F.json"""
    return re.sub(r"[^A-Za-z0-9.-]", "_", sym) + ".json"


def write_symbol_files(everything, watch, out_dir):
    """เขียนไฟล์รายตัวให้หน้าเว็บโหลดเมื่อค้นหา และคืนดัชนีแบบย่อสำหรับช่องค้นหา
    แต่ละแถว: [sym, name, type, price, chg1d, st, lt, file, in_watchlist]"""
    out = Path(out_dir)
    if out.exists():
        for p in out.glob("*.json"):
            p.unlink()
    out.mkdir(parents=True, exist_ok=True)
    index = []
    for a in everything:
        (out / sym_file(a["sym"])).write_text(json.dumps(a, ensure_ascii=False, separators=(",", ":"), default=str),
                                              encoding="utf-8")
        m = a["m"]
        index.append([a["sym"], a["name"], a["type"], round(m["price"], 4), m["chg1d"] and round(m["chg1d"], 5),
                      a.get("st"), a.get("lt"), sym_file(a["sym"]), int(a["sym"] in watch)])
    log(f"เขียนไฟล์ค้นหา {len(index)} ตัว -> {out}")
    return index


def prune_old(reports, data, date_str, keep_days):
    """ลบรายงาน/ข้อมูลที่เก่ากว่า keep_days วัน (นับจากวันที่ของข้อมูลล่าสุด)"""
    cutoff = dt.date.fromisoformat(date_str) - dt.timedelta(days=keep_days)
    removed = 0
    for p in list(Path(reports).glob("report_*.html")) + list(Path(data).glob("*.json")):
        try:
            d = dt.date.fromisoformat(p.stem.replace("report_", ""))
        except ValueError:
            continue
        if d < cutoff:
            p.unlink()
            removed += 1
    if removed:
        log(f"ลบรายงานเก่ากว่า {keep_days} วัน {removed} ไฟล์")
    return removed


def history_dates(reports, date_str):
    h = sorted((p.stem.replace("report_", "") for p in Path(reports).glob("report_*.html")), reverse=True)
    if date_str not in h:
        h.insert(0, date_str)
    return h


def render_page(web_dir, payload, chartjs):
    """ประกอบหน้า HTML จากไฟล์ใน web/ (ไฟล์ js เรียงตามชื่อ 00-, 01-, ...)"""
    web = Path(web_dir)
    page = (web / "index.html").read_text(encoding="utf-8")
    styles = (web / "styles.css").read_text(encoding="utf-8")
    app = "\n".join(p.read_text(encoding="utf-8") for p in sorted((web / "js").glob("*.js")))
    data = json.dumps(payload, ensure_ascii=False, default=str)
    # ป้องกันข้อความที่มี </script> ปิดแท็กก่อนเวลา
    no_close = lambda s: s.replace("</script", "<\\/script")  # noqa: E731
    page = page.replace("/*__CSS__*/", styles).replace("/*__APP__*/", no_close(app))
    page = page.replace("/*__CHARTJS__*/", no_close(chartjs))
    return page.replace("/*__DATA__*/null", data.replace("</", "<\\/"))


def write_pages(reports, date_str, page):
    reports = Path(reports)
    for name in (f"report_{date_str}.html", "dashboard.html", "index.html"):  # index.html = หน้าแรกของ GitHub Pages
        (reports / name).write_text(page, encoding="utf-8")
    log(f"เสร็จแล้ว -> {reports / 'index.html'}")
