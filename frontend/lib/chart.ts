import Chart from 'chart.js/auto';
import type { ChartConfiguration, Plugin } from 'chart.js';
import { useEffect, type RefObject } from 'react';

export const cssVar = (v: string) =>
  typeof window === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(v.replace(/var\((.*)\)/, '$1')).trim();

export const SM = typeof window !== 'undefined' && matchMedia('(max-width:600px)').matches; // จอมือถือ
export const LBL = SM ? 10 : 12; // ขนาดป้ายชื่อบนกราฟ
export const FONT = '"IBM Plex Sans Thai", system-ui, sans-serif';

let ready = false;
/** ค่าเริ่มต้นของ Chart.js ให้เข้ากับธีมมืด (เรียกครั้งเดียวก่อนวาดกราฟแรก) */
export function setupCharts() {
  if (ready || typeof window === 'undefined') return;
  ready = true;
  const d = Chart.defaults;
  d.color = cssVar('--text-secondary');
  d.borderColor = cssVar('--grid');
  d.font.family = FONT;
  d.font.size = SM ? 11 : 12.5;
  d.maintainAspectRatio = false;
  d.plugins.legend.display = false;
  d.plugins.tooltip.padding = 10;
  d.plugins.tooltip.titleFont = { size: 13 };
  d.plugins.tooltip.bodyFont = { size: 13 };
  d.plugins.tooltip.backgroundColor = '#000d';
}

export const seriesColors = () => [1, 2, 3, 4, 5, 6, 7, 8].map((i) => cssVar(`--series-${i}`));

/** วาดกราฟลง canvas และทำลายทิ้งเมื่อข้อมูลเปลี่ยน/ออกจากหน้า */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useChart(ref: RefObject<HTMLCanvasElement | null>, make: () => ChartConfiguration<any, any, any> | null, deps: unknown[]) {
  useEffect(() => {
    if (!ref.current) return;
    setupCharts();
    const cfg = make();
    if (!cfg) return;
    const c = new Chart(ref.current, cfg);
    return () => c.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** วันที่บนแกน X แบบสั้น: ช่วงยาวแสดง เดือน/ปี, ช่วงสั้นแสดง วัน/เดือน */
export const dateTicks = (long: boolean) => ({
  maxTicksLimit: SM ? 5 : 8,
  maxRotation: 0,
  autoSkipPadding: 12,
  callback(this: { getLabelForValue(v: number): string }, v: string | number) {
    const d = this.getLabelForValue(Number(v));
    return long ? `${d.slice(5, 7)}/${d.slice(2, 4)}` : `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  },
});
export const isLong = (r: string) => !['1M', '3M'].includes(r);

type Pt = { x: number; y: number };
type Box = { x1: number; y1: number; x2: number; y2: number };

/** เส้นแบ่งกลาง (และชื่อ 4 มุม) ของกราฟ scatter */
export const midLines: Plugin<'scatter'> = {
  id: 'mid',
  beforeDraw(c, _a, o: { x?: number | null; y?: number; labels?: boolean }) {
    if (o.x == null || o.y == null) return;
    const { ctx, chartArea: a, scales: { x, y } } = c;
    ctx.save();
    ctx.strokeStyle = '#555';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x.getPixelForValue(o.x), a.top);
    ctx.lineTo(x.getPixelForValue(o.x), a.bottom);
    ctx.moveTo(a.left, y.getPixelForValue(o.y));
    ctx.lineTo(a.right, y.getPixelForValue(o.y));
    ctx.stroke();
    if (o.labels) {
      ctx.setLineDash([]);
      ctx.fillStyle = '#8a8c91';
      ctx.font = `${LBL}px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('ดีทั้งสั้นและยาว', a.right - 6, a.top + 14);
      ctx.fillText('เล่นรอบสั้น', a.right - 6, a.bottom - 8);
      ctx.textAlign = 'left';
      ctx.fillText('รอจังหวะสะสม', a.left + 6, a.top + 14);
      ctx.fillText('ระวัง', a.left + 6, a.bottom - 8);
    }
    ctx.restore();
  },
};

/** ชื่อสัญลักษณ์ข้างจุด: ลองวาง 4 ตำแหน่ง ถ้าชนทุกตำแหน่งก็ไม่แสดง (แตะจุดเพื่อดู) */
export const pointLabels: Plugin<'scatter'> = {
  id: 'plabels',
  afterDatasetsDraw(c) {
    const { ctx } = c;
    ctx.save();
    ctx.fillStyle = cssVar('--text-primary');
    ctx.font = `${LBL}px ${FONT}`;
    const pts: (Pt & { t: string })[] = [];
    c.data.datasets.forEach((ds, i) => {
      if (!c.isDatasetVisible(i)) return;
      c.getDatasetMeta(i).data.forEach((p, j) => pts.push({ x: p.x, y: p.y, t: (ds.data[j] as unknown as { sym: string }).sym }));
    });
    const boxes: Box[] = pts.map((p) => ({ x1: p.x - 5, y1: p.y - 5, x2: p.x + 5, y2: p.y + 5 }));
    const hit = (b: Box) => boxes.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1);
    const A = c.chartArea;
    const h = LBL + 2;
    pts.forEach((p) => {
      const w = ctx.measureText(p.t).width;
      for (const [dx, dy] of [[6, -4], [6, h + 2], [-w - 6, -4], [-w - 6, h + 2]]) {
        const b = { x1: p.x + dx, y1: p.y + dy - h, x2: p.x + dx + w, y2: p.y + dy };
        if (b.x1 < A.left || b.x2 > A.right + 30 || b.y1 < A.top - 4 || b.y2 > A.bottom || hit(b)) continue;
        boxes.push(b);
        ctx.fillText(p.t, b.x1, b.y2 - 2);
        return;
      }
    });
    ctx.restore();
  },
};

/** ชื่อและ % ท้ายเส้นของกราฟเปรียบเทียบ (เลื่อนไม่ให้ซ้อนกัน) */
export const endLabels: Plugin<'line'> = {
  id: 'endl',
  afterDatasetsDraw(c) {
    const { ctx } = c;
    ctx.save();
    ctx.font = `${LBL}px ${FONT}`;
    ctx.fillStyle = cssVar('--text-primary');
    const L = c.data.datasets
      .map((d, i) => {
        const pts = c.getDatasetMeta(i).data;
        const p = pts[pts.length - 1];
        const v = d.data[d.data.length - 1] as number | null;
        return p && v != null ? { t: `${d.label} ${v > 0 ? '+' : ''}${v}%`, x: p.x + 6, y: p.y + 4 } : null;
      })
      .filter((x): x is { t: string; x: number; y: number } => !!x)
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < L.length; i++) if (L[i].y - L[i - 1].y < LBL + 3) L[i].y = L[i - 1].y + LBL + 3;
    L.forEach((l) => ctx.fillText(l.t, l.x, l.y));
    ctx.restore();
  },
};

/** แถบโซน RSI 30-70 */
export const rsiBand: Plugin<'line'> = {
  id: 'band',
  beforeDraw(c) {
    const { ctx, chartArea: a, scales: { y } } = c;
    ctx.save();
    ctx.fillStyle = '#ffffff0a';
    ctx.fillRect(a.left, y.getPixelForValue(70), a.right - a.left, y.getPixelForValue(30) - y.getPixelForValue(70));
    ctx.restore();
  },
};

/** SMA และ RSI คำนวณในเบราว์เซอร์จากราคาเต็มชุด */
export function sma(full: (number | null)[], n: number) {
  return full.map((_, i) => {
    if (i < n - 1) return null;
    let s = 0, c = 0;
    for (let j = i - n + 1; j <= i; j++) { const v = full[j]; if (v != null) { s += v; c++; } }
    return c === n ? +(s / n).toFixed(2) : null;
  });
}
export function rsiSeries(full: (number | null)[]) {
  const r: (number | null)[] = [];
  let ag = 0, al = 0;
  for (let i = 0; i < full.length; i++) {
    const cur = full[i], prev = full[i - 1];
    if (i === 0 || cur == null || prev == null) { r.push(null); continue; }
    const d = cur - prev;
    ag = ag * (13 / 14) + Math.max(d, 0) / 14;
    al = al * (13 / 14) + Math.max(-d, 0) / 14;
    r.push(i < 28 ? null : +(100 - 100 / (1 + ag / (al || 1e-9))).toFixed(1));
  }
  return r;
}
