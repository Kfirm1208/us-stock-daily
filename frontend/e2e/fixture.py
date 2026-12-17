"""ใช้ใน CI เท่านั้น: เพิ่มข้อมูลทดสอบให้ข้อมูลที่เพิ่งสร้าง
- สัญลักษณ์ปลอม TESTX ที่ต้องโหลดจาก s/ (ทดสอบการค้นหานอก watchlist)
- รายงานย้อนหลังปลอม 1 วัน (ทดสอบตัวเลือก ?date=)"""
import json
import shutil
import sys
from pathlib import Path

site = Path(sys.argv[1])
latest = json.loads((site / "latest.json").read_text(encoding="utf-8"))
src = json.loads((site / "s" / "AAPL.json").read_text(encoding="utf-8"))
src.update(sym="TESTX", name="Test Extra Corp")
(site / "s" / "TESTX.json").write_text(json.dumps(src), encoding="utf-8")
latest["universe"].append(["TESTX", "Test Extra Corp", "stock", src["m"]["price"], src["m"]["chg1d"], src.get("st"), src.get("lt"), "TESTX.json", 0])
past = latest["dates"][-30]
shutil.copyfile(site / "days" / f"{latest['date']}.json", site / "days" / f"{past}.json")
latest["history"].append(past)
(site / "latest.json").write_text(json.dumps(latest, ensure_ascii=False), encoding="utf-8")
print("fixture ok, past day", past)
