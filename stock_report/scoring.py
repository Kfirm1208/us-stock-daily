"""ให้คะแนนระยะสั้น/ระยะยาว (0-100) โดยเทียบเปอร์เซ็นไทล์กับทุกตัวที่ให้คะแนน

ระยะสั้น = แนวโน้ม 20/50 วัน 30 + โมเมนตัม 25 + MACD 20 + RSI 15 + วอลุ่ม 10
ระยะยาว  = แนวโน้ม SMA200 25 + ผลตอบแทน 1-3 ปี 30 + Sharpe/Drawdown 25 + ความผันผวน 10 + ระยะห่างจุดสูงสุด 10
"""
import pandas as pd

DEFAULT_LABELS = [[70, "น่าสนใจ"], [55, "ทยอยสะสม/ติดตาม"], [40, "เป็นกลาง"], [0, "ระวัง"]]


def pct_rank(values, higher_better=True):
    """คืนค่าเปอร์เซ็นไทล์ 0..1 ของแต่ละค่า (None -> 0.5)"""
    s = pd.Series(values, dtype=float)
    rk = s.rank(pct=True, ascending=higher_better)
    return [0.5 if pd.isna(x) else float(x) for x in rk]


def score_assets(assets, no_score=(), weights=None, labels=None):
    """เพิ่ม st, lt, total, why_st, why_lt, st_label, lt_label ให้แต่ละตัว (ยกเว้นตัวใน no_score)"""
    weights = weights or {"short": 0.4, "long": 0.6}
    labels = labels or DEFAULT_LABELS
    no_score = set(no_score)
    sc = [a for a in assets if a["sym"] not in no_score]
    if not sc:
        return
    M = [a["m"] for a in sc]
    rk = {
        "1m": pct_rank([m["chg1m"] for m in M]),
        "1w": pct_rank([m["chg1w"] for m in M]),
        "1y": pct_rank([m["chg1y"] for m in M]),
        "3y": pct_rank([m["cagr3"] if m["cagr3"] is not None else m["chg1y"] for m in M]),
        "sharpe": pct_rank([m["sharpe"] for m in M]),
        "mdd": pct_rank([m["maxdd1y"] for m in M]),  # ค่าติดลบน้อยกว่า = ดีกว่า
        "vol": pct_rank([m["vol1y"] for m in M], higher_better=False),
    }
    for i, a in enumerate(sc):
        m = a["m"]
        st, lt, why_st, why_lt = 0.0, 0.0, [], []
        p = m["price"]
        # ---------- ระยะสั้น (แนวโน้ม 20/50 วัน, โมเมนตัม, MACD, RSI, วอลุ่ม)
        if p > m["sma20"]:
            st += 10; why_st.append(("+", "ราคายืนเหนือเส้นค่าเฉลี่ย 20 วัน"))
        else:
            why_st.append(("-", "ราคาต่ำกว่าเส้นค่าเฉลี่ย 20 วัน"))
        if m["sma20"] > m["sma50"]:
            st += 10; why_st.append(("+", "SMA20 อยู่เหนือ SMA50 (แนวโน้มระยะสั้นขาขึ้น)"))
        if p > m["sma50"]:
            st += 10
        st += 15 * rk["1m"][i] + 10 * rk["1w"][i]
        if m["macd_hist"] > 0:
            st += 10
        if m["macd_hist"] > m["macd_hist_prev"]:
            st += 10
        if m["macd_cross"] == "golden":
            why_st.append(("+", "MACD เพิ่งตัดขึ้นเหนือเส้นสัญญาณ"))
        elif m["macd_cross"] == "death":
            why_st.append(("-", "MACD เพิ่งตัดลงใต้เส้นสัญญาณ"))
        elif m["macd_hist"] > 0:
            why_st.append(("+", "MACD อยู่เหนือเส้นสัญญาณ (โมเมนตัมเป็นบวก)"))
        else:
            why_st.append(("-", "MACD อยู่ใต้เส้นสัญญาณ (โมเมนตัมเป็นลบ)"))
        m1 = m["chg1m"] or 0
        if rk["1m"][i] >= 0.75:
            why_st.append(("+", f"ผลตอบแทน 1 เดือน {m1*100:+.1f}% อยู่กลุ่มแข็งแกร่งที่สุด"))
        elif rk["1m"][i] <= 0.25:
            why_st.append(("-", f"ผลตอบแทน 1 เดือน {m1*100:+.1f}% อยู่กลุ่มอ่อนแอที่สุด"))
        r = m["rsi"]
        if 30 <= r <= 70:
            why_st.append(("·", f"RSI {r:.0f} อยู่ในโซนปกติ"))
        if r > 70:
            st += 3; why_st.append(("-", f"RSI {r:.0f} ซื้อมากเกินไป (Overbought) เสี่ยงพักฐาน"))
        elif r >= 65:
            st += 10
        elif r >= 45:
            st += 15
        elif r >= 35:
            st += 8
        elif r >= 30:
            st += 6
        else:
            st += 10; why_st.append(("+", f"RSI {r:.0f} ขายมากเกินไป (Oversold) มีโอกาสรีบาวด์"))
        vr = m["volratio"]
        if vr is not None and vr > 1.2 and (m["chg1w"] or 0) > 0:
            st += 10; why_st.append(("+", f"วอลุ่มสูงกว่าปกติ {vr:.1f} เท่าพร้อมราคาขึ้น"))
        elif vr is not None and 0.8 <= vr <= 1.2:
            st += 5
        else:
            st += 2
        # ---------- ระยะยาว (SMA200, ผลตอบแทน 1-3 ปี, Sharpe, Drawdown, ความผันผวน)
        if m["sma200"] is not None:
            if p > m["sma200"]:
                lt += 12; why_lt.append(("+", "ราคาเหนือเส้นค่าเฉลี่ย 200 วัน (ขาขึ้นระยะยาว)"))
            else:
                why_lt.append(("-", "ราคาต่ำกว่าเส้นค่าเฉลี่ย 200 วัน (ขาลงระยะยาว)"))
            if m["sma50"] > m["sma200"]:
                lt += 13
        if m["cross50_200"] == "golden":
            why_lt.append(("+", "เกิด Golden Cross (SMA50 ตัดขึ้น SMA200) ล่าสุด"))
        elif m["cross50_200"] == "death":
            why_lt.append(("-", "เกิด Death Cross (SMA50 ตัดลง SMA200) ล่าสุด"))
        lt += 12 * rk["1y"][i] + 18 * rk["3y"][i] + 15 * rk["sharpe"][i] + 10 * rk["mdd"][i] + 10 * rk["vol"][i]
        dh = m["dist_high"]
        lt += 10 if dh >= -0.10 else 6 if dh >= -0.20 else 2
        if m["sharpe"] is not None and m["sharpe"] > 1:
            why_lt.append(("+", f"ผลตอบแทนต่อความเสี่ยงดี (Sharpe {m['sharpe']:.2f})"))
        if m["maxdd1y"] < -0.30:
            why_lt.append(("-", f"เคยร่วงหนักถึง {m['maxdd1y']*100:.0f}% ในรอบปี"))
        if m["cagr3"] is not None:
            why_lt.append(("+" if m["cagr3"] > 0.10 else "-" if m["cagr3"] < 0 else "·",
                           f"ผลตอบแทนเฉลี่ยต่อปี 3 ปี {m['cagr3']*100:.1f}%"))
        a["st"], a["lt"] = round(st, 1), round(lt, 1)
        a["total"] = round(weights["short"] * st + weights["long"] * lt, 1)
        a["why_st"], a["why_lt"] = why_st, why_lt
        a["st_label"], a["lt_label"] = label(st, labels), label(lt, labels)


def label(score, labels=None):
    """labels: [[เกณฑ์ขั้นต่ำ, ชื่อป้าย], ...] เรียงจากสูงไปต่ำ"""
    labels = labels or DEFAULT_LABELS
    for threshold, name in labels:
        if score >= threshold:
            return name
    return labels[-1][1]
