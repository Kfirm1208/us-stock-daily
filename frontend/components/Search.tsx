import { useEffect, useMemo, useRef, useState } from 'react';
import { useDash } from './context';
import { searchUniverse } from '@/lib/search';
import { Chg, Dot, num, typeOf } from '@/lib/format';

/** ช่องค้นหาหุ้น S&P 500, ETF, ดัชนีโลก, ทอง/น้ำมัน/คริปโต (↑↓ เลือก, Enter เปิด, / โฟกัส) */
export default function Search() {
  const { U, openDetail } = useDash();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const items = useMemo(() => searchUniverse(U, q), [U, q]);
  const shown = open && q.trim() !== '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = (document.activeElement?.tagName || '');
      if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(t)) { e.preventDefault(); input.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { box.current?.querySelector('.qitem.act')?.scrollIntoView({ block: 'nearest' }); }, [act]);

  const pick = (i: number) => {
    const u = items[i];
    if (!u) return;
    setQ(''); setOpen(false); input.current?.blur();
    openDetail(u.sym);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = items.length;
      if (n) setAct((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
    } else if (e.key === 'Enter') { e.preventDefault(); pick(Math.max(0, act)); }
    else if (e.key === 'Escape') { setQ(''); input.current?.blur(); }
  };

  return (
    <div className="search" role="search">
      <input
        ref={input} type="search" value={q} autoComplete="off" spellCheck={false}
        placeholder="ค้นหาหุ้น ดัชนี กองทุน เช่น AAPL, Nasdaq, ทองคำ" aria-label="ค้นหาหุ้น ดัชนี กองทุน"
        aria-controls="qres" aria-expanded={shown}
        onChange={(e) => { setQ(e.target.value); setAct(0); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey}
      />
      <kbd>/</kbd>
      {shown && (
        <div id="qres" className="qres" role="listbox" ref={box}>
          {items.length ? (
            <>
              <div className="qhint">ค้นหาได้ {U.length.toLocaleString()} ตัว · ↑↓ เลือก · Enter เปิด</div>
              {items.map((u, i) => (
                <div key={u.sym} className={`qitem ${i === act ? 'act' : ''}`} role="option" aria-selected={i === act}
                  onMouseDown={(e) => { e.preventDefault(); pick(i); }} onMouseEnter={() => setAct(i)}>
                  <div className="s"><Dot color={typeOf(u.type).c} />{u.sym}</div>
                  <div className="n">
                    <div>{u.name}</div>
                    <small>{typeOf(u.type).n}{u.st != null && u.lt != null ? ` · คะแนน สั้น ${u.st.toFixed(0)} / ยาว ${u.lt.toFixed(0)}` : ''}</small>
                  </div>
                  <div className="r">{num(u.price)}<small><Chg x={u.chg1d} /></small></div>
                </div>
              ))}
            </>
          ) : (
            <div className="qempty">ไม่พบ “{q}” — ลองพิมพ์สัญลักษณ์ เช่น MSFT, SPY, ^N225 หรือชื่อบริษัท</div>
          )}
        </div>
      )}
    </div>
  );
}
