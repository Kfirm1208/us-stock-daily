import { useRef, useState } from 'react';
import { useDash } from './context';
import { cssVar, dateTicks, isLong, rsiBand, rsiSeries, sma, useChart } from '@/lib/chart';
import { sliceIdx } from '@/lib/data';
import { Chg, Pill, num, pct, typeOf } from '@/lib/format';
import type { Asset, Reason } from '@/lib/types';
import NewsCard from './NewsCard';

const RANGES = ['3M', '6M', '1Y', '3Y', '5Y'];

function Stat({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="card kpi"><div className="label">{k}</div><div className="big">{children}</div></div>;
}

function Why({ arr }: { arr?: Reason[] }) {
  if (!arr?.length) return <li className="muted">—</li>;
  return <>{arr.map(([s, t], i) => (
    <li key={i}><span className={s === '+' ? 'up' : s === '-' ? 'down' : 'muted'}>{s === '+' ? '▲' : s === '-' ? '▼' : '•'}</span> {t}</li>
  ))}</>;
}

function PriceCharts({ a }: { a: Asset }) {
  const [range, setRange] = useState('1Y');
  const { D } = useDash();
  const price = useRef<HTMLCanvasElement>(null);
  const rsi = useRef<HTMLCanvasElement>(null);
  const s = sliceIdx(D, range);
  const L = D.dates.slice(s);
  const line = (label: string, data: (number | null)[], col: string, w = 2, dash?: number[]) =>
    ({ label, data: data.slice(s), borderColor: col, backgroundColor: col, borderWidth: w, pointRadius: 0, borderDash: dash, tension: 0.1 });
  useChart(price, () => ({
    type: 'line',
    data: { labels: L, datasets: [
      line('ราคา', a.close, cssVar('--text-primary')), line('SMA20', sma(a.close, 20), cssVar('--series-1'), 1.5),
      line('SMA50', sma(a.close, 50), cssVar('--series-2'), 1.5), line('SMA200', sma(a.close, 200), cssVar('--series-7'), 1.5, [5, 4])] },
    options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, labels: { boxWidth: 10, boxHeight: 10 } } }, scales: { x: { ticks: dateTicks(isLong(range)) } } },
  }), [a, range, D]);
  useChart(rsi, () => ({
    type: 'line',
    data: { labels: L, datasets: [line('RSI', rsiSeries(a.close), cssVar('--series-3'))] },
    plugins: [rsiBand],
    options: {
      interaction: { mode: 'index', intersect: false },
      scales: { y: { min: 0, max: 100, ticks: { stepSize: 30, callback: (v: any) => ([0, 30, 70, 100].includes(v) ? v : '') } }, x: { ticks: dateTicks(isLong(range)) } },
    },
  }), [a, range, D]);
  return (
    <>
      <div className="card">
        <h2>ราคาและเส้นค่าเฉลี่ย</h2><p className="sub">SMA20 / SMA50 / SMA200</p>
        <div className="toolbar">
          <div className="seg" role="group" aria-label="ช่วงเวลา">
            {RANGES.map((r) => <button key={r} className={`chip ${r === range ? 'on' : ''}`} onClick={() => setRange(r)}>{r}</button>)}
          </div>
        </div>
        <div className="chartbox tall"><canvas ref={price} /></div>
      </div>
      <div className="card">
        <h2>RSI (14)</h2><p className="sub">เหนือ 70 = ซื้อมากเกินไป · ต่ำกว่า 30 = ขายมากเกินไป</p>
        <div className="chartbox short"><canvas ref={rsi} /></div>
      </div>
    </>
  );
}

export default function Detail() {
  const { D, by, extras, detailSym, setDetailSym, addToCompare } = useDash();
  const a = by.get(detailSym) || D.assets[0];
  if (!a) return <section id="detail" className="on"><p className="muted">ไม่มีข้อมูล</p></section>;
  const m = a.m;
  const opt = (x: Asset) => <option key={x.sym} value={x.sym}>{x.sym} – {x.name}</option>;
  const rel = D.news.filter((n) => n.tickers.includes(a.sym)).slice(0, 12);
  return (
    <section id="detail" className="on">
      <div className="toolbar">
        <select aria-label="เลือกตัวที่จะดู" value={a.sym} onChange={(e) => setDetailSym(e.target.value)}>
          {extras.length > 0 && <optgroup label="ที่ค้นหา">{extras.map(opt)}</optgroup>}
          <optgroup label="รายการหลัก">{D.assets.map(opt)}</optgroup>
        </select>
        <button className="chip" onClick={() => addToCompare(a.sym)}>+ เพิ่มในกราฟเปรียบเทียบ</button>
        <span className="muted" id="dname">{a.name} · {typeOf(a.type).n}</span>
      </div>
      <div className="grid g4">
        <Stat k="ราคาล่าสุด">{num(m.price)}</Stat>
        <Stat k="1 วัน / 1 เดือน"><Chg x={m.chg1d} /> <span className="sub2"><Chg x={m.chg1m} d={1} /></span></Stat>
        <Stat k="1 ปี / เฉลี่ย 3 ปี"><Chg x={m.chg1y} d={1} /> <span className="sub2"><Chg x={m.cagr3} d={1} /></span></Stat>
        <Stat k="ห่างจุดสูงสุด 52 สัปดาห์">{pct(m.dist_high, 1)}</Stat>
        <Stat k="RSI / Beta">{num(m.rsi, 0)} <span className="sub2 muted">β {num(m.beta)}</span></Stat>
        <Stat k="ผันผวน / Max DD 1 ปี">{pct(m.vol1y, 0)} <span className="sub2 muted">{pct(m.maxdd1y, 0)}</span></Stat>
        {a.st != null && a.lt != null && <>
          <Stat k="คะแนน สั้น / ยาว">{a.st.toFixed(0)} / {a.lt.toFixed(0)}</Stat>
          <Stat k="มุมมอง"><span className="sub2">สั้น: <Pill label={a.st_label} labels={D.labels} /><br />ยาว: <Pill label={a.lt_label} labels={D.labels} /></span></Stat>
        </>}
      </div>
      <PriceCharts a={a} />
      <div className="grid g2">
        <div className="card">
          <h2>เหตุผลคะแนนระยะสั้น {a.st != null && <Pill label={a.st_label} labels={D.labels}>{a.st.toFixed(0)} · {a.st_label}</Pill>}</h2>
          <ul className="reasons">{a.st != null ? <Why arr={a.why_st} /> : <li className="muted">ไม่ได้ให้คะแนน (ใช้เป็นตัวชี้วัดตลาด เช่น ความกลัว ดอกเบี้ย ค่าเงิน)</li>}</ul>
        </div>
        <div className="card">
          <h2>เหตุผลคะแนนระยะยาว {a.lt != null && <Pill label={a.lt_label} labels={D.labels}>{a.lt.toFixed(0)} · {a.lt_label}</Pill>}</h2>
          <ul className="reasons">{a.lt != null && <Why arr={a.why_lt} />}</ul>
        </div>
      </div>
      <div className="card">
        <h2>ข่าวที่เกี่ยวข้อง</h2>
        <div className="news">{rel.length ? rel.map((n, i) => <NewsCard key={i} n={n} />) : <p className="muted">ไม่พบข่าวที่เกี่ยวข้องโดยตรงในรอบนี้</p>}</div>
      </div>
    </section>
  );
}
