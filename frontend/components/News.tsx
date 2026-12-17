import { useMemo, useRef, useState } from 'react';
import { useDash } from './context';
import { cssVar, useChart } from '@/lib/chart';
import NewsCard from './NewsCard';

function CatChart() {
  const { D } = useDash();
  const ref = useRef<HTMLCanvasElement>(null);
  useChart(ref, () => {
    const keys = Object.keys(D.cats).filter((k) => D.news.some((n) => n.cats.includes(k)));
    const cnt = (s: string) => keys.map((k) => D.news.filter((n) => n.cats.includes(k) && n.sent === s).length);
    const surface = cssVar('--surface-1');
    return {
      type: 'bar',
      data: {
        labels: keys.map((k) => D.cats[k]),
        datasets: [
          { label: 'บวก', data: cnt('บวก'), backgroundColor: cssVar('--good'), borderColor: surface, borderWidth: { right: 2 }, borderSkipped: false },
          { label: 'กลาง', data: cnt('กลาง'), backgroundColor: '#5a5a5a', borderColor: surface, borderWidth: { right: 2 }, borderSkipped: false },
          { label: 'ลบ', data: cnt('ลบ'), backgroundColor: cssVar('--critical'), borderRadius: { topRight: 4, bottomRight: 4 }, borderSkipped: false },
        ],
      },
      options: {
        indexAxis: 'y',
        scales: { x: { stacked: true }, y: { stacked: true, grid: { display: false } } },
        plugins: { legend: { display: true, labels: { boxWidth: 10, boxHeight: 10 } }, tooltip: { mode: 'index', intersect: false } },
      },
    };
  }, [D]);
  return <div className="chartbox"><canvas ref={ref} /></div>;
}

export default function News() {
  const { D } = useDash();
  const [cat, setCat] = useState('');
  const [imp, setImp] = useState('');
  const [sent, setSent] = useState('');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const ql = q.toLowerCase();
    return D.news.filter((n) => (!cat || n.cats.includes(cat)) && (!imp || n.impact_label === imp) && (!sent || n.sent === sent)
      && (!ql || (n.title + ' ' + n.tickers.join(' ') + ' ' + n.desc).toLowerCase().includes(ql)));
  }, [D, cat, imp, sent, q]);
  return (
    <section id="news" className="on">
      <div className="toolbar">
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="หมวดข่าว">
          <option value="">ทุกหมวด</option>
          {Object.entries(D.cats).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={imp} onChange={(e) => setImp(e.target.value)} aria-label="ระดับผลกระทบ">
          <option value="">ทุกระดับผลกระทบ</option><option>สูง</option><option>กลาง</option><option>ต่ำ</option>
        </select>
        <select value={sent} onChange={(e) => setSent(e.target.value)} aria-label="ทิศทางข่าว">
          <option value="">ทุกทิศทาง</option><option>บวก</option><option>ลบ</option><option>กลาง</option>
        </select>
        <input placeholder="ค้นหาข่าว / ticker" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="muted">{list.length} ข่าว</span>
      </div>
      <div className="grid g2">
        <div className="card"><h2>จำนวนข่าวตามหมวด</h2><p className="sub">แยกโทนบวก / กลาง / ลบ (ประเมินจากคำในพาดหัว)</p><CatChart /></div>
        <div className="card">
          <h2>วิธีอ่านระดับผลกระทบ</h2>
          <ul className="reasons">
            <li><b>สูง</b> – ข่าวนโยบายการเงิน เงินเฟ้อ การจ้างงาน สงคราม/ภาษีการค้า หรือถูกรายงานหลายสำนัก มักกระทบทั้งตลาด</li>
            <li><b>กลาง</b> – ผลประกอบการ, พลังงาน, เทคโนโลยี กระทบรายกลุ่ม/รายตัว</li>
            <li><b>ต่ำ</b> – ข่าวทั่วไป / ความเห็น</li>
            <li className="muted">ทิศทางบวก/ลบเป็นการประเมินอัตโนมัติจากคำในข่าว ควรอ่านเนื้อหาจริงประกอบ</li>
          </ul>
        </div>
      </div>
      <div className="news">{list.length ? list.slice(0, 150).map((n, i) => <NewsCard key={i} n={n} />) : <p className="muted">ไม่มีข่าวตามเงื่อนไข</p>}</div>
    </section>
  );
}
