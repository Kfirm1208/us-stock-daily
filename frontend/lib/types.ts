// รูปแบบข้อมูลที่ Python (stock_report/pipeline.py) เขียนไว้ใน public/data/latest.json

export type Reason = [string, string]; // ['+' | '-' | '·', ข้อความ]

export interface Metrics {
  price: number;
  [key: string]: number | string | null;
}

export interface Asset {
  sym: string;
  name: string;
  type: string; // stock | etf | index | other
  m: Metrics;
  close: (number | null)[];
  st?: number;
  lt?: number;
  total?: number;
  why_st?: Reason[];
  why_lt?: Reason[];
  st_label?: string;
  lt_label?: string;
}

export interface NewsItem {
  title: string;
  link: string;
  desc: string;
  source: string;
  date: string | null;
  cats: string[];
  sent: string; // บวก | ลบ | กลาง
  impact: number;
  impact_label: string; // สูง | กลาง | ต่ำ
  tickers: string[];
}

// แถวในดัชนีค้นหา: [sym, name, type, price, chg1d, st, lt, file, in_watchlist]
export type UniverseRow = [string, string, string, number, number | null, number | null, number | null, string, number];

export interface Payload {
  date: string;
  generated: string;
  dates: string[];
  assets: Asset[];
  universe: UniverseRow[];
  labels: string[];
  news: NewsItem[];
  cats: Record<string, string>;
  summary_rule: string[];
  summary_ai: string | null;
  ai_note: string | null;
  news_errors: string[];
  history: string[];
  latestDate: string; // เพิ่มฝั่งเว็บ: วันที่ล่าสุดที่มี (ต่างจาก date เมื่อดูย้อนหลัง)
}

export interface USym {
  sym: string;
  name: string;
  type: string;
  price: number;
  chg1d: number | null;
  st: number | null;
  lt: number | null;
  file?: string;
  watch: number;
}

export type Tab = 'overview' | 'compare' | 'detail' | 'news' | 'summary';
