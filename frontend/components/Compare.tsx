import { useRef, useState } from 'react';
import { useDash } from './context';
import { SM, cssVar, dateTicks, endLabels, isLong, midLines, pointLabels, seriesColors, useChart } from '@/lib/chart';
import { sliceIdx } from '@/lib/data';
import { Chg, Dot, Score, TYPE, num, pct, typeOf } from '@/lib/format';
import type { Asset } from '@/lib/types';
import SymLink from './SymLink';

const PLOT_TYPES = ['stock', 'etf', 'index'];

function TypeLegend() {
  return (
    <div className="legend">
      {PLOT_TYPES.map((k) => <span key={k}><Dot color={TYPE[k].c} />{TYPE[k].n}</span>)}
    </div>
  );
}

type Getter = (a: Asset) => number | null;
function Scatter({ fx, fy, xlab, ylab, extra }: {
  fx: Getter; fy: Getter; xlab: string; ylab: string;
  extra: { x?: object; y?: object; mid: object; tip: (a: Asset) => string };
}) {
  const { scored, by } = useDash();
  const ref = useRef<HTMLCanvasElement>(null);
  useChart(ref, () => ({
    type: 'scatter',
    data: {
      datasets: PLOT_TYPES.map((t) => ({
        label: TYPE[t].n,
        data: scored.filter((a) => a.type === t && fx(a) != null && fy(a) != null).map((a) => ({ x: fx(a), y: fy(a), sym: a.sym })),
        backgroundColor: cssVar(TYPE[t].c), borderColor: cssVar('--surface-1'), borderWidth: 2,
        pointRadius: SM ? 5 : 6, pointHoverRadius: 9, pointHitRadius: 12,
      })),
    },
    plugins: [midLines, pointLabels],
    options: {
      layout: { padding: { right: SM ? 28 : 44, top: 8 } },
      scales: { x: { title: { display: true, text: xlab }, ...(extra.x || {}) }, y: { title: { display: true, text: ylab }, ...(extra.y || {}) } },
      plugins: { mid: extra.mid, tooltip: { callbacks: { label: (c: any) => extra.tip(by.get(c.raw.sym)!) } } },
    },
  }), [scored]);
  return <div className="chartbox tall"><canvas ref={ref} /></div>;
}

function Rank({ k }: { k: 'st' | 'lt' }) {
  const { scored } = useDash();
  const ref = useRef<HTMLCanvasElement>(null);
  const arr = [...scored].sort((a, b) => (b[k] ?? 0) - (a[k] ?? 0));
  const lab = k === 'st' ? 'st_label' : 'lt_label';
  useChart(ref, () => ({
    type: 'bar',
    data: {
      labels: arr.map((a) => a.sym),
      datasets: [{ data: arr.map((a) => a[k]), backgroundColor: arr.map((a) => cssVar(typeOf(a.type).c)), borderRadius: 4, barPercentage: 0.75 }],
    },
    options: {
      indexAxis: 'y',
      scales: { x: { min: 0, max: 100 }, y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } } },
      plugins: { tooltip: { callbacks: { label: (c: any) => { const a = arr[c.dataIndex]; return `${a.name} (${typeOf(a.type).n}): ${(a[k] ?? 0).toFixed(0)} – ${a[lab]}`; } } } },
    },
  }), [scored]);
  return <div className="chartbox tall" style={{ height: arr.length * 20 + 40 }}><canvas ref={ref} /></div>;
}

const RANGES = ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y'];

function Performance() {
  const { D, by, extras, cmp, setCmp } = useDash();
  const ref = useRef<HTMLCanvasElement>(null);
  useChart(ref, () => {
    const s = sliceIdx(D, cmp.range);
    const datasets = cmp.sel.filter((sym) => by.has(sym)).map((sym) => {
      const c = by.get(sym)!.close.slice(s);
      const b = c.find((v) => v != null) ?? 1;
      return { label: sym, data: c.map((v) => (v == null ? null : +((v / b - 1) * 100).toFixed(2))), borderColor: cmp.colors[sym], backgroundColor: cmp.colors[sym], borderWidth: 2, pointRadius: 0, tension: 0.1 };
    });
    return {
      type: 'line',
      data: { labels: D.dates.slice(s), datasets },
      plugins: [endLabels],
      options: {
        layout: { padding: { right: SM ? 84 : 120 } },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: true, labels: { boxWidth: 10, boxHeight: 10 } },
          tooltip: { itemSort: (a: any, b: any) => b.parsed.y - a.parsed.y, callbacks: { label: (c: any) => ` ${c.dataset.label}: ${c.parsed.y > 0 ? '+' : ''}${c.parsed.y}%` } },
        },
        scales: { x: { ticks: dateTicks(isLong(cmp.range)) }, y: { ticks: { callback: (v: any) => v + '%' } } },
      },
    };
  }, [D, cmp, by]);

  const toggle = (sym: string) => setCmp((c) => {
    if (c.sel.includes(sym)) {
      const colors = { ...c.colors }; delete colors[sym];
      return { ...c, sel: c.sel.filter((x) => x !== sym), colors };
    }
    if (c.sel.length >= 8) { alert('เลือกได้สูงสุด 8 ตัว'); return c; }
    const used = new Set(Object.values(c.colors));
    return { ...c, sel: [...c.sel, sym], colors: { ...c.colors, [sym]: seriesColors().find((x) => !used.has(x)) || '#888' } };
  });

  return (
    <div className="card">
      <h2>เปรียบเทียบผลตอบแทนสะสม</h2>
      <p className="sub">ปรับฐานให้เริ่มที่ 0% ณ ต้นช่วง · เลือกได้สูงสุด 8 ตัว · ค้นหาตัวอื่นแล้วกด “เพิ่มในกราฟเปรียบเทียบ” ได้</p>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="ช่วงเวลา">
          {RANGES.map((r) => <button key={r} className={`chip ${r === cmp.range ? 'on' : ''}`} onClick={() => setCmp((c) => ({ ...c, range: r }))}>{r}</button>)}
        </div>
      </div>
      <div className="chips">
        {[...D.assets, ...extras].map((a) => (
          <button key={a.sym} className={`chip ${cmp.sel.includes(a.sym) ? 'on' : ''}`} onClick={() => toggle(a.sym)}>
            {cmp.sel.includes(a.sym) && <Dot color={cmp.colors[a.sym]} />}{a.sym}
          </button>
        ))}
      </div>
      <div className="chartbox tall"><canvas id="cmp" ref={ref} /></div>
    </div>
  );
}

const COLS: [string, string][] = [['sym', 'สัญลักษณ์'], ['name', 'ชื่อ'], ['type', 'ประเภท'], ['price', 'ราคา'], ['chg1d', '1 วัน'], ['chg1w', '1 สัปดาห์'], ['chg1m', '1 เดือน'], ['ytd', 'YTD'], ['chg1y', '1 ปี'], ['cagr3', 'เฉลี่ย/ปี 3 ปี'],
  ['rsi', 'RSI'], ['vol1y', 'ผันผวน'], ['maxdd1y', 'Max DD'], ['sharpe', 'Sharpe'], ['beta', 'Beta'], ['st', 'คะแนนสั้น'], ['lt', 'คะแนนยาว'], ['total', 'รวม']];
const PCT = ['chg1d', 'chg1w', 'chg1m', 'ytd', 'chg1y', 'cagr3'];
const OWN = ['sym', 'name', 'type', 'st', 'lt', 'total'];
const val = (a: Asset, k: string) => (OWN.includes(k) ? (a as unknown as Record<string, unknown>)[k] : a.m[k]) as string | number | null | undefined;

function FullTable() {
  const { D } = useDash();
  const [q, setQ] = useState('');
  const [t, setT] = useState('');
  const [sort, setSort] = useState<{ k: string; d: number }>({ k: 'total', d: -1 });
  const rows = D.assets
    .filter((a) => (!t || a.type === t) && (!q || (a.sym + a.name).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => {
      const x = val(a, sort.k), y = val(b, sort.k);
      if (x == null) return 1;
      if (y == null) return -1;
      return ((x as number) > (y as number) ? 1 : (x as number) < (y as number) ? -1 : 0) * sort.d;
    });
  const cell = (a: Asset, k: string) => {
    const v = val(a, k);
    if (k === 'sym') return <SymLink sym={a.sym}><Dot color={typeOf(a.type).c} />{a.sym}</SymLink>;
    if (k === 'name') return a.name;
    if (k === 'type') return typeOf(a.type).n;
    if (PCT.includes(k)) return <Chg x={v} d={1} />;
    if (k === 'vol1y' || k === 'maxdd1y') return pct(v, 1);
    if (k === 'rsi') return num(v, 0);
    if (k === 'st' || k === 'lt' || k === 'total') return <Score v={v as number | undefined} />;
    return num(v);
  };
  return (
    <div className="card">
      <h2>ตารางเปรียบเทียบทั้งหมด</h2><p className="sub">คลิกหัวคอลัมน์เพื่อเรียง</p>
      <div className="toolbar">
        <input placeholder="ค้นหาสัญลักษณ์/ชื่อ" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={t} onChange={(e) => setT(e.target.value)}>
          <option value="">ทุกประเภท</option><option value="stock">หุ้น</option><option value="etf">กองทุน ETF</option><option value="index">ดัชนี</option>
        </select>
      </div>
      <div className="tablewrap">
        <table id="full">
          <thead><tr>{COLS.map(([k, n]) => (
            <th key={k} onClick={() => setSort((s) => ({ k, d: k === s.k ? -s.d : -1 }))}>{n}{k === sort.k ? (sort.d > 0 ? ' ↑' : ' ↓') : ''}</th>
          ))}</tr></thead>
          <tbody>{rows.map((a) => <tr key={a.sym}>{COLS.map(([k]) => <td key={k}>{cell(a, k)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export default function Compare() {
  return (
    <section id="compare" className="on">
      <div className="grid g2">
        <div className="card">
          <h2>แผนที่ความน่าลงทุน: ระยะสั้น × ระยะยาว</h2>
          <p className="sub">มุมขวาบน = ดีทั้งสองแบบ · ขวาล่าง = เล่นรอบสั้น · ซ้ายบน = รอจังหวะสะสม · ซ้ายล่าง = ระวัง</p>
          <TypeLegend />
          <Scatter fx={(a) => a.st ?? null} fy={(a) => a.lt ?? null} xlab="คะแนนระยะสั้น →" ylab="คะแนนระยะยาว →"
            extra={{ x: { min: 0, max: 100 }, y: { min: 0, max: 100 }, mid: { x: 50, y: 50, labels: true },
              tip: (a) => `${a.sym} ${a.name}: สั้น ${a.st?.toFixed(0)} (${a.st_label}) · ยาว ${a.lt?.toFixed(0)} (${a.lt_label})` }} />
        </div>
        <div className="card">
          <h2>ความเสี่ยง vs ผลตอบแทน (1 ปี)</h2>
          <p className="sub">แกนนอน = ความผันผวนต่อปี (ยิ่งขวายิ่งเสี่ยง) · แกนตั้ง = ผลตอบแทน 1 ปี</p>
          <TypeLegend />
          <Scatter
            fx={(a) => (a.m.vol1y == null ? null : +((a.m.vol1y as number) * 100).toFixed(1))}
            fy={(a) => (a.m.chg1y == null ? null : +((a.m.chg1y as number) * 100).toFixed(1))}
            xlab="ความผันผวนต่อปี (%)" ylab="ผลตอบแทน 1 ปี (%)"
            extra={{ x: { ticks: { callback: (v: any) => v + '%' } }, y: { ticks: { callback: (v: any) => v + '%' } }, mid: { x: null },
              tip: (a) => `${a.sym}: ผลตอบแทน ${pct(a.m.chg1y, 1)} · ผันผวน ${((a.m.vol1y as number) * 100).toFixed(1)}% · Sharpe ${num(a.m.sharpe)}` }} />
        </div>
      </div>
      <div className="grid g2">
        <div className="card"><h2>อันดับคะแนนระยะสั้น</h2><p className="sub">คะแนน 0–100</p><Rank k="st" /></div>
        <div className="card"><h2>อันดับคะแนนระยะยาว</h2><p className="sub">คะแนน 0–100</p><Rank k="lt" /></div>
      </div>
      <Performance />
      <FullTable />
    </section>
  );
}
