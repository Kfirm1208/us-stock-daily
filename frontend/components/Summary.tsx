import { Fragment } from 'react';
import { useDash } from './context';
import NewsCard, { SentTag } from './NewsCard';

/** ข้อความที่มี **ตัวหนา** */
function Inline({ s }: { s: string }) {
  return <>{s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))}</>;
}

/** markdown แบบง่ายจาก Claude: ## หัวข้อ, - รายการ, ย่อหน้า */
function Markdown({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { out.push(<ul key={out.length}>{list.map((l, i) => <li key={i}><Inline s={l} /></li>)}</ul>); list = []; } };
  for (const line of text.split('\n')) {
    const l = line.trim();
    if (!l) { flush(); continue; }
    if (l.startsWith('#')) { flush(); out.push(<h3 key={out.length}>{l.replace(/^#+\s*/, '')}</h3>); }
    else if (/^[-*•]\s/.test(l)) list.push(l.replace(/^[-*•]\s/, ''));
    else { flush(); out.push(<p key={out.length}><Inline s={l} /></p>); }
  }
  flush();
  return <>{out}</>;
}

export default function Summary() {
  const { D } = useDash();
  return (
    <section id="summary" className="on">
      <div className="grid g2">
        <div className="card summary">
          <h2>สรุปข่าวและตลาดประจำวันที่ {D.date}</h2>
          {D.summary_ai ? (
            <>
              <p className="sub">เรียบเรียงโดย Claude จากข้อมูลราคาและพาดหัวข่าวของวันนี้</p>
              <Markdown text={D.summary_ai} />
            </>
          ) : (
            <>
              <p className="sub">สรุปอัตโนมัติจากข้อมูล{D.ai_note ? ` (ยังไม่ได้ใช้ AI สรุป: ${D.ai_note})` : ''}</p>
              <h3>ภาพรวม</h3>
              <ul>{D.summary_rule.map((l, i) => <li key={i}>{l}</li>)}</ul>
              {Object.keys(D.cats).map((c) => {
                const L = D.news.filter((n) => n.cats[0] === c).slice(0, 3);
                if (!L.length) return null;
                return (
                  <Fragment key={c}>
                    <h3>{D.cats[c]}</h3>
                    <ul>{L.map((n, i) => (
                      <li key={i}><SentTag s={n.sent} />{' '}
                        <a href={n.link} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{n.title}</a>{' '}
                        <span className="muted">({n.source})</span></li>
                    ))}</ul>
                  </Fragment>
                );
              })}
            </>
          )}
        </div>
        <div className="card">
          <h2>ข่าวผลกระทบสูงสุด 10 อันดับ</h2><p className="sub">เรียงตามคะแนนผลกระทบ</p>
          <div className="news">{D.news.length ? D.news.slice(0, 10).map((n, i) => <NewsCard key={i} n={n} />) : <p className="muted">ไม่มีข่าว</p>}</div>
        </div>
      </div>
    </section>
  );
}
