"""คำสั่ง:  python -m stock_report [--no-ai] [--no-news] [--no-universe] [--config FILE] [--out DIR]"""
import argparse
import sys

from .config import load_settings
from .pipeline import run


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(prog="python -m stock_report", description="สรุปหุ้น/ดัชนี/กองทุนสหรัฐรายวัน")
    ap.add_argument("--no-ai", action="store_true", help="ไม่ใช้ Claude สรุปข่าว")
    ap.add_argument("--no-news", action="store_true", help="ข้ามการดึงข่าว")
    ap.add_argument("--no-universe", action="store_true", help="วิเคราะห์เฉพาะ watchlist (เร็ว, ช่องค้นหาจะมีแค่รายการหลัก)")
    ap.add_argument("--config", help="ไฟล์ตั้งค่า (ค่าเริ่มต้น config.json)")
    ap.add_argument("--out", help="เขียน reports/ และ data/ ไปที่โฟลเดอร์นี้แทน (สำหรับทดสอบ)")
    a = ap.parse_args(argv)
    settings = load_settings(a.config, out_dir=a.out)
    run(settings, use_ai=not a.no_ai, use_news=not a.no_news, use_universe=not a.no_universe)
