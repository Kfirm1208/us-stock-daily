import { cssVar } from './chart';

export const TYPE: Record<string, { n: string; c: string }> = {
  stock: { n: 'หุ้น', c: 'var(--series-1)' },
  etf: { n: 'กองทุน ETF', c: 'var(--series-2)' },
  index: { n: 'ดัชนี', c: 'var(--series-3)' },
  other: { n: 'ทอง/น้ำมัน/คริปโต/ค่าเงิน', c: 'var(--series-4)' },
};
export const typeOf = (t: string) => TYPE[t] || TYPE.other;

type N = number | string | null | undefined;
const isNum = (x: N): x is number => typeof x === 'number' && Number.isFinite(x);

export const pct = (x: N, d = 2) => (isNum(x) ? `${x > 0 ? '+' : ''}${(x * 100).toFixed(d)}%` : '–');
export const num = (x: N, d = 2) => (isNum(x) ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');

/** % เปลี่ยนแปลงพร้อมลูกศรและสีขึ้น/ลง */
export function Chg({ x, d = 2 }: { x: N; d?: number }) {
  if (!isNum(x)) return <span>–</span>;
  return <span className={x > 0 ? 'up' : x < 0 ? 'down' : ''}>{x > 0 ? '▲ ' : x < 0 ? '▼ ' : ''}{pct(x, d)}</span>;
}

/** คะแนน 0-100 พร้อมแถบสี */
export function Score({ v }: { v: number | null | undefined }) {
  if (v == null) return <span>–</span>;
  const c = v >= 70 ? cssVar('--good') : v >= 55 ? cssVar('--series-1') : v >= 40 ? '#8a8c91' : cssVar('--critical');
  return (
    <span className="score">
      <b>{v.toFixed(0)}</b>
      <span className="bar"><i style={{ width: `${v}%`, background: c }} /></span>
    </span>
  );
}

/** ป้ายคำแนะนำ: สีตามลำดับใน config.json (scoring.labels) ดีที่สุด = l1 ... แย่ที่สุด = l4 */
export function Pill({ label, labels, children }: { label?: string; labels: string[]; children?: React.ReactNode }) {
  if (!label) return null;
  const i = labels.indexOf(label);
  return <span className={`pill ${i < 0 ? 'l3' : 'l' + Math.min(4, i + 1)}`}>{children ?? label}</span>;
}

export function Dot({ color }: { color: string }) {
  return <span className="dot" style={{ background: color }} />;
}

export function ago(iso: string | null) {
  if (!iso) return '';
  const h = (Date.now() - new Date(iso).getTime()) / 36e5;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} นาทีก่อน` : h < 24 ? `${Math.round(h)} ชม.ก่อน` : `${Math.round(h / 24)} วันก่อน`;
}
