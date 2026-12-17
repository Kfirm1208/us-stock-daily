# ระบบสรุปหุ้นสหรัฐรายวัน

## รันบน Cloud (GitHub Actions + GitHub Pages)
- รันอัตโนมัติ 06:30 น. เวลาไทย วันอังคาร–เสาร์ (`.github/workflows/daily.yml`) หรือกด **Actions → Daily US stock report → Run workflow**
- แดชบอร์ดอยู่ที่ `https://<ชื่อผู้ใช้>.github.io/<ชื่อ repo>/` · รายงานย้อนหลังถูก commit ไว้ใน `reports/` และ `data/` (เก็บย้อนหลัง 90 วัน ปรับได้ที่ `keep_days` ใน `config.json`)
- ตั้งค่าครั้งแรก: **Settings → Pages → Source = GitHub Actions**
- (ไม่บังคับ) ให้ Claude สรุปข่าว: **Settings → Secrets and variables → Actions → New secret** ชื่อ `ANTHROPIC_API_KEY`

## รันในเครื่อง (ถ้าต้องการ)
```
pip install -r requirements.txt
python daily_report.py          # สร้างรายงาน -> reports/index.html
```
ตัวเลือก: `--no-ai` (ไม่ใช้ Claude สรุปข่าว), `--no-news` (ข้ามข่าว)

## ไฟล์
| ไฟล์ | หน้าที่ |
|---|---|
| `config.json` | รายชื่อหุ้น/ดัชนี/ETF, แหล่งข่าว RSS, ตั้งค่า AI (เพิ่ม/ลบตัวได้ที่นี่) |
| `daily_report.py` | ดึงราคา → คำนวณตัวชี้วัด → ให้คะแนน → ดึงข่าว → สรุป → สร้าง HTML |
| `template.html` | หน้าตาแดชบอร์ด |
| `reports/dashboard.html` | รายงานล่าสุด · `reports/report_YYYY-MM-DD.html` = รายงานย้อนหลัง |
| `data/YYYY-MM-DD.json` | ตัวเลขและข่าวของแต่ละวัน (ไว้วิเคราะห์ต่อ) |
| `.github/workflows/daily.yml` | ตั้งเวลารันบน GitHub Actions และเผยแพร่ขึ้น GitHub Pages |

## วิธีคิดคะแนน (0–100)
**ระยะสั้น**: ราคา vs SMA20/50 (30) · โมเมนตัม 1 สัปดาห์/1 เดือนเทียบตัวอื่น (25) · MACD (20) · RSI (15) · วอลุ่ม (10)
**ระยะยาว**: ราคา vs SMA200 + SMA50/200 (25) · ผลตอบแทน 1 ปี/CAGR 3 ปี (30) · Sharpe + Max Drawdown (25) · ความผันผวนต่ำ (10) · ระยะห่างจากจุดสูงสุด 52 สัปดาห์ (10)
≥70 น่าสนใจ · 55–70 ทยอยสะสม/ติดตาม · 40–55 เป็นกลาง · <40 ระวัง

## สรุปข่าวด้วย Claude (ไม่บังคับ)
`pip install anthropic` แล้วลงชื่อเข้าใช้ Claude Console ด้วย `ant auth login` (หรือตั้ง `ANTHROPIC_API_KEY`)
ถ้าไม่ได้ตั้งค่า ระบบจะใช้สรุปแบบอัตโนมัติจากกฎแทน
ค่าใช้จ่าย API คิดกับบัญชี Console (ไม่ใช่แพ็กเกจ claude.ai)

> เป็นเครื่องมือช่วยวิเคราะห์เชิงสถิติจากข้อมูลย้อนหลัง ไม่ใช่คำแนะนำการลงทุน
