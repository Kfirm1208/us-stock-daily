"""โหลดการตั้งค่า: config.json ทับค่าเริ่มต้นใน DEFAULTS (ใส่เฉพาะค่าที่ต้องการเปลี่ยนก็พอ)"""
import copy
import json
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DEFAULTS = {
    "benchmark": "SPY",               # ใช้คำนวณ beta และเป็นปฏิทินวันทำการ
    "risk_free_rate": 0.04,           # ใช้คำนวณ Sharpe
    "history_period": "5y",           # ช่วงราคาย้อนหลังที่ดึง
    "watchlist": {},                  # รายการหลักบนหน้าแรก {ประเภท: {สัญลักษณ์: ชื่อ}}
    "universe_file": "universe.json", # รายชื่อที่ค้นหาได้บนเว็บ (ว่าง = ไม่มี)
    "scoring": {
        "no_score": ["^VIX", "^TNX", "DX-Y.NYB", "THB=X"],  # ไม่ให้คะแนนลงทุน (ตัววัดความกลัว/ดอกเบี้ย/ค่าเงิน)
        "weights": {"short": 0.4, "long": 0.6},              # คะแนนรวม = short*ระยะสั้น + long*ระยะยาว
        "labels": [[70, "น่าสนใจ"], [55, "ทยอยสะสม/ติดตาม"], [40, "เป็นกลาง"], [0, "ระวัง"]],
    },
    "news_feeds": [],
    "ticker_news_for_stocks": True,   # ดึงข่าว Yahoo รายหุ้นใน watchlist เพิ่ม
    "news_max_age_hours": 36,
    "news_max_items": 250,
    "ai_summary": {"enabled": False, "model": "claude-opus-5-5", "effort": "low", "max_tokens": 8000},
    "keep_days": 90,                  # เก็บรายงานย้อนหลังกี่วัน
    "paths": {"reports": "reports", "data": "data", "web": "web"},
}


def deep_merge(base, override):
    out = copy.deepcopy(base)
    for k, v in override.items():
        out[k] = deep_merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


@dataclass
class Settings:
    cfg: dict
    root: Path

    def path(self, key):
        return self.root / self.cfg["paths"][key]

    @property
    def reports(self):
        return self.path("reports")

    @property
    def data(self):
        return self.path("data")

    @property
    def web(self):
        return self.root / self.cfg["paths"]["web"]


def load_settings(config_path=None, root=ROOT, out_dir=None):
    """out_dir: เขียน reports/ และ data/ ไปที่โฟลเดอร์อื่น (ใช้ตอนทดสอบ)"""
    config_path = Path(config_path) if config_path else root / "config.json"
    user = json.loads(config_path.read_text(encoding="utf-8")) if config_path.exists() else {}
    cfg = deep_merge(DEFAULTS, user)
    s = Settings(cfg, root)
    if out_dir:
        out = Path(out_dir).resolve()
        cfg["paths"]["reports"] = str(out / "reports")
        cfg["paths"]["data"] = str(out / "data")
        cfg["paths"]["web"] = str(root / cfg["paths"]["web"])
    return s


def load_symbols(settings, include_universe=True):
    """คืน (names, types, watch): ชื่อ/ประเภทของทุกสัญลักษณ์ และรายการหลักตามลำดับใน config"""
    names, types = {}, {}
    for t, d in settings.cfg["watchlist"].items():
        for s, n in d.items():
            names[s], types[s] = n, t
    watch = list(names)
    uf = settings.cfg.get("universe_file")
    if include_universe and uf and (settings.root / uf).exists():
        for t, d in json.loads((settings.root / uf).read_text(encoding="utf-8")).items():
            for s, n in d.items():
                names.setdefault(s, n)
                types.setdefault(s, t)
    return names, types, watch
