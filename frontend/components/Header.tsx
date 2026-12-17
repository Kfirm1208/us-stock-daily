import { useDash } from './context';
import Search from './Search';
import type { Tab } from '@/lib/types';

const NAV: [Tab, string][] = [
  ['overview', 'ภาพรวม'],
  ['compare', 'วิเคราะห์ & จัดอันดับ'],
  ['detail', 'รายตัว'],
  ['news', 'ข่าวสำคัญทั่วโลก'],
  ['summary', 'สรุปข่าววันนี้'],
];

export default function Header() {
  const { D, tab, show } = useDash();
  const pick = (d: string) => {
    location.href = location.pathname + (d === D.latestDate ? '' : `?date=${d}`);
  };
  return (
    <header>
      <div className="hwrap">
        <h1>สรุปตลาดหุ้นสหรัฐรายวัน</h1>
        <div className="meta">ข้อมูล ณ {D.date} · สร้างเมื่อ {D.generated}</div>
        <Search />
        <div className="hist">
          <select aria-label="รายงานย้อนหลัง" value={D.date} onChange={(e) => pick(e.target.value)}>
            {D.history.map((h) => <option key={h} value={h}>รายงาน {h}</option>)}
          </select>
        </div>
        <nav aria-label="เมนู">
          {NAV.map(([t, n]) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => show(t)}>{n}</button>
          ))}
        </nav>
      </div>
    </header>
  );
}
