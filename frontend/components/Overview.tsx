import { useRef } from 'react';
import { useDash } from './context';
import { cssVar, useChart } from '@/lib/chart';
import { sliceIdx } from '@/lib/data';
import { Chg, Pill, Score, num } from '@/lib/format';
import type { Asset } from '@/lib/types';
import SymLink from './SymLink';

function Spark({ a }: { a: Asset }) {
  const { D } = useDash();
  const ref = useRef<HTMLCanvasElement>(null);
  useChart(ref, () => {
    const s = sliceIdx(D, '3M');
    const data = a.close.slice(s);
    const up = (data[data.length - 1] ?? 0) >= (data[0] ?? 0);
    const col = a.sym === '^VIX' ? cssVar('--series-4') : up ? cssVar('--good') : cssVar('--critical');
    return {
      type: 'line',
      data: { labels: D.dates.slice(s), datasets: [{ data, borderColor: col, borderWidth: 2, pointRadius: 0, tension: 0.2 }] },
      options: {
        scales: { x: { display: false }, y: { display: false } },
        interaction: { mode: 'index', intersect: false },
        plugins: { tooltip: { mode: 'index', intersect: false, callbacks: { label: (c: any) => num(c.parsed.y) } } },
      },
    };
  }, [D, a]);
  return <div className="chartbox spark"><canvas ref={ref} /></div>;
}

function Movers() {
  const { D, by } = useDash();
  const ref = useRef<HTMLCanvasElement>(null);
  useChart(ref, () => {
    const tr = D.assets.filter((a) => a.type !== 'index' && a.m.chg1d != null).sort((a, b) => (b.m.chg1d as number) - (a.m.chg1d as number));
    const mv = tr.length > 12 ? [...tr.slice(0, 6), ...tr.slice(-6)] : tr;
    return {
      type: 'bar',
      data: {
        labels: mv.map((a) => a.sym),
        datasets: [{
          data: mv.map((a) => +((a.m.chg1d as number) * 100).toFixed(2)),
          backgroundColor: mv.map((a) => ((a.m.chg1d as number) >= 0 ? cssVar('--good') : cssVar('--critical'))),
          borderRadius: 4, barPercentage: 0.7,
        }],
      },
      options: {
        indexAxis: 'y',
        scales: { x: { ticks: { callback: (v: any) => v + '%' } }, y: { grid: { display: false } } },
        plugins: { tooltip: { callbacks: { label: (c: any) => `${by.get(c.label)?.name}: ${c.parsed.x > 0 ? '+' : ''}${c.parsed.x}%` } } },
      },
    };
  }, [D]);
  return <div className="chartbox"><canvas ref={ref} /></div>;
}

function TopTable({ k }: { k: 'st' | 'lt' }) {
  const { D, scored } = useDash();
  const L = k === 'st' ? 'st_label' : 'lt_label';
  const rows = scored.filter((a) => a.type !== 'index').sort((a, b) => (b[k] ?? 0) - (a[k] ?? 0)).slice(0, 5);
  return (
    <table>
      <thead><tr><th>สัญลักษณ์</th><th className="hide-sm">ชื่อ</th><th>คะแนน</th><th>มุมมอง</th><th className="hide-sm">1 เดือน</th><th>1 ปี</th></tr></thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.sym}>
            <td><SymLink sym={a.sym} /></td>
            <td className="hide-sm">{a.name}</td>
            <td><Score v={a[k]} /></td>
            <td><Pill label={a[L]} labels={D.labels} /></td>
            <td className="hide-sm"><Chg x={a.m.chg1m} d={1} /></td>
            <td><Chg x={a.m.chg1y} d={1} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Overview() {
  const { D } = useDash();
  const idx = D.assets.filter((a) => a.type === 'index');
  return (
    <section id="overview" className="on">
      <div className="sec-title">ดัชนีหลัก</div>
      <div className="grid g4">
        {idx.map((a) => (
          <div className="card kpi" key={a.sym}>
            <div className="label">{a.name}</div>
            <div className="big">{num(a.m.price)}</div>
            <div className="row"><Chg x={a.m.chg1d} /> <span className="muted">วันนี้</span></div>
            <div className="row"><Chg x={a.m.chg1m} d={1} /> <span className="muted">1 เดือน</span></div>
            <Spark a={a} />
          </div>
        ))}
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>สรุปตลาดวันนี้</h2><p className="sub">สร้างอัตโนมัติจากข้อมูลราคาและข่าว</p>
          <ul className="reasons">{D.summary_rule.map((l, i) => <li key={i}><span className="muted">•</span><span>{l}</span></li>)}</ul>
        </div>
        <div className="card"><h2>ขึ้น/ลงแรงสุดวันนี้ (หุ้น & ETF)</h2><p className="sub">% เปลี่ยนแปลง 1 วัน</p><Movers /></div>
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>น่าสนใจระยะสั้น (Top 5)</h2><p className="sub">ถือไม่กี่วัน–ไม่กี่สัปดาห์: แนวโน้ม 20/50 วัน, โมเมนตัม, MACD, RSI, วอลุ่ม</p>
          <div className="tablewrap free"><TopTable k="st" /></div>
        </div>
        <div className="card">
          <h2>น่าสนใจระยะยาว (Top 5)</h2><p className="sub">ถือเป็นปี: SMA200, ผลตอบแทน 1–3 ปี, Sharpe, Drawdown, ความผันผวน</p>
          <div className="tablewrap free"><TopTable k="lt" /></div>
        </div>
      </div>
    </section>
  );
}
