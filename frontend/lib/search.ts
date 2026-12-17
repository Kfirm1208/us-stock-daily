import type { USym } from './types';

const norm = (s: string) => s.toLowerCase().replace(/[\^=.\-\s]/g, '');

/** ค้นหาจากสัญลักษณ์/ชื่อ: ตรงทั้งคำ > ขึ้นต้นด้วย > มีคำนี้; ตัวใน watchlist ได้ลำดับก่อน */
export function searchUniverse(U: USym[], q: string, limit = 10): USym[] {
  const ql = q.trim().toLowerCase(), qn = norm(q);
  if (!ql) return [];
  const out: [number, USym][] = [];
  for (const u of U) {
    const s = u.sym.toLowerCase(), sn = norm(u.sym), n = u.name.toLowerCase();
    const r = s === ql || sn === qn ? 0 : qn && sn.startsWith(qn) ? 1 : n.startsWith(ql) ? 2 : n.includes(' ' + ql) ? 3 : n.includes(ql) ? 4 : qn && sn.includes(qn) ? 5 : -1;
    if (r >= 0) out.push([r - (u.watch ? 0.5 : 0), u]);
  }
  return out
    .sort((a, b) => a[0] - b[0] || a[1].sym.length - b[1].sym.length || a[1].sym.localeCompare(b[1].sym))
    .slice(0, limit)
    .map((x) => x[1]);
}
