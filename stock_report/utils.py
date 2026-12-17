"""ฟังก์ชันช่วยที่ใช้ร่วมกันหลายโมดูล"""
import datetime as dt

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"


def log(msg):
    print(f"[{dt.datetime.now():%H:%M:%S}] {msg}", flush=True)


def fmt_pct(x):
    return "n/a" if x is None else f"{x*100:+.2f}%"
