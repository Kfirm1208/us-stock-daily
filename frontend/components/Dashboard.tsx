'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadPayload, loadSymbol, universeOf } from '@/lib/data';
import { seriesColors, setupCharts } from '@/lib/chart';
import type { Asset, Payload, Tab } from '@/lib/types';
import { DashCtx, type Cmp, type Dash } from './context';
import Header from './Header';
import Overview from './Overview';
import Compare from './Compare';
import Detail from './Detail';
import News from './News';
import Summary from './Summary';

const TABS: Tab[] = ['overview', 'compare', 'detail', 'news', 'summary'];

function assignColor(colors: Record<string, string>, sym: string) {
  if (colors[sym]) return colors;
  const used = new Set(Object.values(colors));
  return { ...colors, [sym]: seriesColors().find((c) => !used.has(c)) || '#888' };
}

export default function Dashboard() {
  const [D, setD] = useState<Payload | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [extras, setExtras] = useState<Asset[]>([]);
  const [detailSym, setDetailSym] = useState('');
  const [cmp, setCmpState] = useState<Cmp>({ sel: [], colors: {}, range: '1Y' });

  // โหลดข้อมูล: ?date=YYYY-MM-DD = รายงานย้อนหลัง
  useEffect(() => {
    setupCharts();
    const date = new URLSearchParams(location.search).get('date');
    loadPayload(date)
      .then((p) => {
        setD(p);
        const sel = ['SPY', 'QQQ', 'NVDA', 'AAPL', 'SCHD'].filter((s) => p.assets.some((a) => a.sym === s));
        setCmpState({ sel, colors: sel.reduce(assignColor, {} as Record<string, string>), range: '1Y' });
        const first = p.assets.find((a) => a.type === 'stock' && a.st != null) || p.assets[0];
        setDetailSym(first?.sym || '');
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  const by = useMemo(() => new Map([...(D?.assets || []), ...extras].map((a) => [a.sym, a])), [D, extras]);
  const U = useMemo(() => (D ? universeOf(D) : []), [D]);

  const show = useCallback((t: Tab) => setTab(t), []);
  const setCmp = useCallback((f: (c: Cmp) => Cmp) => setCmpState(f), []);

  const openDetail = useCallback(async (sym: string) => {
    if (!D) return;
    if (!by.has(sym)) {
      const u = U.find((x) => x.sym === sym);
      try {
        if (!u) throw new Error('ไม่พบสัญลักษณ์นี้');
        const a = await loadSymbol(u, D.dates.length);
        setExtras((xs) => [a, ...xs.filter((x) => x.sym !== sym)]);
      } catch (e) {
        alert(`โหลดข้อมูล ${sym} ไม่ได้ (${(e as Error).message})`);
        return;
      }
    }
    setDetailSym(sym);
    setTab('detail');
    window.scrollTo(0, 0);
  }, [D, by, U]);

  const addToCompare = useCallback((sym: string) => {
    setCmpState((c) => {
      let sel = c.sel.includes(sym) ? c.sel : [...c.sel, sym];
      if (sel.length > 8) sel = sel.slice(sel.length - 8);
      const colors = Object.fromEntries(Object.entries(c.colors).filter(([s]) => sel.includes(s)));
      return { ...c, sel, colors: assignColor(colors, sym) };
    });
    setTab('compare');
    setTimeout(() => document.getElementById('cmp')?.scrollIntoView({ block: 'center' }), 50);
  }, []);

  // เปิดแท็บตาม URL (#overview, #s=AAPL ...) ตอนโหลด และเมื่อ # ใน URL เปลี่ยน (แก้ลิงก์เอง / กดย้อนกลับ)
  const [booted, setBooted] = useState(false);
  const openRef = useRef(openDetail);
  openRef.current = openDetail;
  useEffect(() => {
    if (!D) return; // D ถูกตั้งครั้งเดียวตอนโหลด จึงผูก listener ครั้งเดียว
    const apply = () => {
      const h = location.hash.slice(1);
      if (h.startsWith('s=')) openRef.current(decodeURIComponent(h.slice(2)));
      else if ((TABS as string[]).includes(h)) setTab(h as Tab);
    };
    setBooted(true);
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [D]);

  // เก็บแท็บ/ตัวที่ดูไว้ใน URL เพื่อแชร์ลิงก์ได้
  useEffect(() => {
    if (!booted) return;
    const h = tab === 'detail' && detailSym ? '#s=' + encodeURIComponent(detailSym) : '#' + tab;
    history.replaceState(null, '', location.pathname + location.search + h);
  }, [tab, detailSym, booted]);

  if (err) return <p className="loading">โหลดข้อมูลไม่ได้: {err}</p>;
  if (!D) return <p className="loading">กำลังโหลดข้อมูล…</p>;

  const ctx: Dash = {
    D, by, extras, U, tab, show, detailSym, setDetailSym, openDetail, cmp, setCmp, addToCompare,
    scored: D.assets.filter((a) => a.st != null),
  };
  return (
    <DashCtx.Provider value={ctx}>
      <Header />
      {D.date !== D.latestDate && (
        <div className="banner">
          กำลังดูรายงานย้อนหลังวันที่ {D.date} · ช่องค้นหาแสดงข้อมูลล่าสุด · <a href={location.pathname}>กลับไปวันล่าสุด ({D.latestDate})</a>
        </div>
      )}
      <main>
        {tab === 'overview' && <Overview />}
        {tab === 'compare' && <Compare />}
        {tab === 'detail' && <Detail />}
        {tab === 'news' && <News />}
        {tab === 'summary' && <Summary />}
        <p className="disc">ข้อมูลราคาจาก Yahoo Finance · ข่าวจาก RSS ของสำนักข่าวต่างๆ · คะแนนคำนวณจากสถิติย้อนหลังเท่านั้น ไม่ใช่คำแนะนำการลงทุน ผลตอบแทนในอดีตไม่ได้รับประกันอนาคต</p>
      </main>
    </DashCtx.Provider>
  );
}
