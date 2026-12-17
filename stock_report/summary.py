"""สรุปตลาดและข่าวประจำวัน: แบบกฎอัตโนมัติ (ใช้ได้เสมอ) และแบบ Claude (ถ้าเปิดใน config และมี API key)"""
from .news import CATS
from .utils import fmt_pct


def rule_summary(assets, news, everything=()):
    by = {a["sym"]: a for a in assets}
    lines = []
    idx = [s for s in ("^GSPC", "^IXIC", "^DJI", "^RUT") if s in by]
    if idx:
        lines.append("ดัชนีหลักวันล่าสุด: " + ", ".join(f"{by[s]['name']} {fmt_pct(by[s]['m']['chg1d'])}" for s in idx))
    if "^VIX" in by:
        v = by["^VIX"]["m"]["price"]
        mood = "ตลาดสงบ ความกลัวต่ำ" if v < 15 else "ความกังวลปานกลาง" if v < 22 else "ความกลัวสูง ตลาดผันผวน"
        lines.append(f"VIX อยู่ที่ {v:.1f} → {mood}")
    tradable = [a for a in assets if a["type"] != "index"]
    mv = sorted(tradable, key=lambda a: a["m"]["chg1d"] or 0)
    if mv:
        lines.append("ขึ้นแรงสุด: " + ", ".join(f"{a['sym']} {fmt_pct(a['m']['chg1d'])}" for a in mv[::-1][:3])
                     + " | ลงแรงสุด: " + ", ".join(f"{a['sym']} {fmt_pct(a['m']['chg1d'])}" for a in mv[:3]))
    scored = [a for a in tradable if "st" in a]
    if scored:
        lines.append("คะแนนระยะสั้นสูงสุด: " + ", ".join(
            f"{a['sym']} ({a['st']:.0f})" for a in sorted(scored, key=lambda a: -a["st"])[:3]))
        lines.append("คะแนนระยะยาวสูงสุด: " + ", ".join(
            f"{a['sym']} ({a['lt']:.0f})" for a in sorted(scored, key=lambda a: -a["lt"])[:3]))
    wide = [a for a in everything if "st" in a and a["type"] in ("stock", "etf")]
    if len(wide) > len(scored):
        lines.append("คะแนนรวมสูงสุดทั้งตลาด (S&P 500 + ETF): " + ", ".join(
            f"{a['sym']} ({a['total']:.0f})" for a in sorted(wide, key=lambda a: -a["total"])[:5]))
    if news:
        cnt = {}
        for n in news:
            for c in n["cats"]:
                cnt[c] = cnt.get(c, 0) + 1
        catname = {c: nm for c, nm, _ in CATS}
        top = sorted(cnt.items(), key=lambda x: -x[1])[:4]
        lines.append("ประเด็นข่าวที่ถูกพูดถึงมาก: " + ", ".join(f"{catname.get(c, 'อื่นๆ')} ({k})" for c, k in top))
        pos = sum(n["sent"] == "บวก" for n in news[:40])
        neg = sum(n["sent"] == "ลบ" for n in news[:40])
        tone = "ค่อนข้างบวก" if pos > neg * 1.3 else "ค่อนข้างลบ" if neg > pos * 1.3 else "ผสม/เป็นกลาง"
        lines.append(f"โทนข่าวสำคัญ 40 อันดับแรก: บวก {pos} / ลบ {neg} → {tone}")
    return lines


def ai_summary(assets, news, ai_cfg, date_str):
    """คืน (ข้อความสรุป หรือ None, เหตุผลที่ไม่ได้ใช้ AI)"""
    if not ai_cfg.get("enabled"):
        return None, "ปิดไว้ใน config"
    try:
        import anthropic
    except ImportError:
        return None, "ยังไม่ได้ติดตั้งแพ็กเกจ anthropic (pip install anthropic)"
    mk = []
    for a in assets:
        m = a["m"]
        mk.append(f"{a['sym']} ({a['name']}): 1D {fmt_pct(m['chg1d'])}, 1M {fmt_pct(m['chg1m'])}, "
                  f"1Y {fmt_pct(m['chg1y'])}, RSI {m['rsi']:.0f}"
                  + (f", คะแนนสั้น {a['st']:.0f}, ยาว {a['lt']:.0f}" if "st" in a else ""))
    hl = [f"- [{n['impact_label']}|{','.join(n['cats'])}|{n['sent']}] {n['title']} ({n['source']})"
          + (f" tickers={','.join(sorted(n['tickers']))}" if n["tickers"] else "") for n in news[:60]]
    prompt = (
        "คุณเป็นนักวิเคราะห์ตลาดหุ้นสหรัฐ เขียนสรุปตลาดและข่าวประจำวันเป็นภาษาไทยสำหรับนักลงทุนรายย่อย\n"
        "ใช้เฉพาะข้อมูลด้านล่าง ห้ามแต่งตัวเลขหรือข่าวเพิ่ม\n\n"
        "รูปแบบ (ใช้หัวข้อขึ้นต้นด้วย ## และรายการขึ้นต้นด้วย - เท่านั้น ไม่ต้องใช้ตัวหนา):\n"
        "## ภาพรวมตลาด (2-3 ประโยค)\n## ข่าวสำคัญที่อาจกระทบตลาด (5-8 ข้อ แต่ละข้อบอกว่าเป็นข่าวอะไร และอาจกระทบหุ้น/กลุ่มใด ทางบวกหรือลบ)\n"
        "## มุมมองระยะสั้น\n## มุมมองระยะยาว\n## สิ่งที่ต้องติดตามต่อ\n\n"
        "ปิดท้ายด้วยประโยคเตือนสั้นๆ ว่าไม่ใช่คำแนะนำการลงทุน\n\n"
        f"ข้อมูลตลาด ณ {date_str}:\n" + "\n".join(mk) + "\n\nพาดหัวข่าว (เรียงตามผลกระทบที่ประเมิน):\n" + "\n".join(hl)
    )
    try:
        client = anthropic.Anthropic()
        resp = client.beta.messages.create(
            model=ai_cfg.get("model", "claude-opus-5-5"),
            max_tokens=ai_cfg.get("max_tokens", 8000),
            output_config={"effort": ai_cfg.get("effort", "low")},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            messages=[{"role": "user", "content": prompt}],
        )
        if resp.stop_reason == "refusal":
            return None, "โมเดลปฏิเสธคำขอ"
        text = "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()
        return (text or None), None if text else "ไม่ได้รับข้อความตอบกลับ"
    except anthropic.AuthenticationError:
        return None, "ยังไม่ได้ลงชื่อเข้าใช้ Claude API (ant auth login หรือตั้ง ANTHROPIC_API_KEY)"
    except anthropic.RateLimitError:
        return None, "ติด rate limit ของ Claude API"
    except anthropic.APIStatusError as e:
        return None, f"Claude API error {e.status_code}"
    except anthropic.APIConnectionError:
        return None, "เชื่อมต่อ Claude API ไม่ได้"
    except Exception as e:  # เช่น ไม่พบ credentials เลย
        return None, f"ใช้ Claude ไม่ได้: {str(e)[:120]}"
