import { useDash } from './context';
import { ago } from '@/lib/format';
import type { NewsItem } from '@/lib/types';
import SymLink from './SymLink';

export function SentTag({ s }: { s: string }) {
  return s === 'บวก' ? <span className="up">▲ บวก</span> : s === 'ลบ' ? <span className="down">▼ ลบ</span> : <span className="muted">• กลาง</span>;
}

export default function NewsCard({ n }: { n: NewsItem }) {
  const { D } = useDash();
  const imp = n.impact_label === 'สูง' ? 'l4' : n.impact_label === 'กลาง' ? 'l2' : 'l3';
  return (
    <div className="nitem">
      <a className="t" href={n.link} target="_blank" rel="noopener noreferrer">{n.title}</a>
      <div className="nmeta">
        <span className={`pill ${imp}`}>ผลกระทบ{n.impact_label}</span> <SentTag s={n.sent} />{' '}
        <span>{n.cats.map((c) => D.cats[c] || c).join(' · ')}</span>
        {n.tickers.length > 0 && (
          <span>เกี่ยวกับ:{' '}
            {n.tickers.map((t, i) => (
              <span key={t}>{i > 0 && ', '}<SymLink sym={t} style={{ color: 'var(--series-1)', fontWeight: 400 }} /></span>
            ))}
          </span>
        )}
        <span>{n.source}</span>
        <span>{ago(n.date)}</span>
      </div>
      {n.desc && n.desc !== n.title && <p>{n.desc}</p>}
    </div>
  );
}
