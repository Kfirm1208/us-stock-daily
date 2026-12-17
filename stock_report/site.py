"""ข้อมูลสำหรับหน้าเว็บ (Next.js ใน frontend/): เขียนไฟล์ JSON ลง frontend/public/data/

    latest.json        ข้อมูลวันล่าสุดทั้งหมด (ราคาย้อนหลัง, คะแนน, ข่าว, สรุป, ดัชนีค้นหา)
    days/DATE.json     สรุปรายวันย้อนหลัง (สำเนาจาก data/) ใช้กับตัวเลือก "รายงานย้อนหลัง"
    s/SYM.json         ข้อมูลรายตัวสำหรับช่องค้นหา
"""
import datetime as dt
import json
import re
import shutil
from pathlib import Path

from .utils import log


def sym_file(sym):
    """ชื่อไฟล์ที่ปลอดภัยสำหรับ URL เช่น ^GSPC -> _GSPC.json, GC=F -> GC_F.json"""
    return re.sub(r"[^A-Za-z0-9.-]", "_", sym) + ".json"


def dump(obj, path, pretty=False):
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, default=str,
                                     **({"indent": 1} if pretty else {"separators": (",", ":")})), encoding="utf-8")


def write_symbol_files(everything, watch, out_dir):
    """เขียนไฟล์รายตัวให้หน้าเว็บโหลดเมื่อค้นหา และคืนดัชนีแบบย่อสำหรับช่องค้นหา
    แต่ละแถว: [sym, name, type, price, chg1d, st, lt, file, in_watchlist]"""
    out = Path(out_dir)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    index = []
    for a in everything:
        dump(a, out / sym_file(a["sym"]))
        m = a["m"]
        index.append([a["sym"], a["name"], a["type"], round(m["price"], 4), m["chg1d"] and round(m["chg1d"], 5),
                      a.get("st"), a.get("lt"), sym_file(a["sym"]), int(a["sym"] in watch)])
    log(f"เขียนไฟล์ค้นหา {len(index)} ตัว -> {out}")
    return index


def prune_old(data_dir, date_str, keep_days):
    """ลบสรุปรายวันที่เก่ากว่า keep_days วัน (นับจากวันที่ของข้อมูลล่าสุด)"""
    cutoff = dt.date.fromisoformat(date_str) - dt.timedelta(days=keep_days)
    removed = 0
    for p in Path(data_dir).glob("*.json"):
        try:
            d = dt.date.fromisoformat(p.stem)
        except ValueError:
            continue
        if d < cutoff:
            p.unlink()
            removed += 1
    if removed:
        log(f"ลบข้อมูลเก่ากว่า {keep_days} วัน {removed} ไฟล์")
    return removed


def history_dates(data_dir, date_str):
    h = []
    for p in Path(data_dir).glob("*.json"):
        try:
            dt.date.fromisoformat(p.stem)
            h.append(p.stem)
        except ValueError:
            pass
    if date_str not in h:
        h.append(date_str)
    return sorted(h, reverse=True)


def write_site_data(site_dir, payload, data_dir):
    """latest.json + สำเนาสรุปรายวันทั้งหมดใน days/"""
    site = Path(site_dir)
    site.mkdir(parents=True, exist_ok=True)
    dump(payload, site / "latest.json")
    days = site / "days"
    if days.exists():
        shutil.rmtree(days)
    days.mkdir()
    for d in payload["history"]:
        src = Path(data_dir) / f"{d}.json"
        if src.exists():
            shutil.copyfile(src, days / src.name)
    log(f"เขียนข้อมูลหน้าเว็บ -> {site} (ย้อนหลัง {len(payload['history'])} วัน)")
