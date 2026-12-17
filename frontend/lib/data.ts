import type { Asset, Payload, USym } from './types';

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

async function getJSON<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}/data/${path}`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`โหลด ${path} ไม่ได้ (HTTP ${r.status})`);
  return r.json() as Promise<T>;
}

/** โหลดข้อมูลวันล่าสุด หรือวันที่เลือกย้อนหลัง
 *  วันย้อนหลังเก็บเฉพาะตัวเลข/ข่าว ส่วนกราฟราคาใช้ราคาย้อนหลังชุดล่าสุดตัดถึงวันนั้น */
export async function loadPayload(date?: string | null): Promise<Payload> {
  const latest = await getJSON<Omit<Payload, 'latestDate'>>('latest.json');
  const base: Payload = { ...latest, latestDate: latest.date };
  if (!date || date === latest.date) return base;
  const day = await getJSON<Partial<Payload>>(`days/${date}.json`);
  const cut = latest.dates.findIndex((d) => d > date);
  const end = cut < 0 ? latest.dates.length : cut;
  const closes = new Map(latest.assets.map((a) => [a.sym, a.close]));
  return {
    ...base,
    ...day,
    latestDate: latest.date,
    history: latest.history,
    universe: latest.universe,
    labels: day.labels || latest.labels,
    dates: latest.dates.slice(0, end),
    assets: (day.assets || []).map((a) => ({ ...a, close: (closes.get(a.sym) || []).slice(0, end) })),
  } as Payload;
}

/** ข้อมูลรายตัวสำหรับสัญลักษณ์ที่ค้นหา (นอก watchlist) */
export async function loadSymbol(u: USym, dates: number): Promise<Asset> {
  if (!u.file) throw new Error('ไม่พบสัญลักษณ์นี้');
  const a = await getJSON<Asset>(`s/${u.file}`);
  return { ...a, close: a.close.slice(0, dates) };
}

export function universeOf(D: Payload): USym[] {
  if (D.universe?.length)
    return D.universe.map((r) => ({ sym: r[0], name: r[1], type: r[2], price: r[3], chg1d: r[4], st: r[5], lt: r[6], file: r[7], watch: r[8] }));
  return D.assets.map((a) => ({ sym: a.sym, name: a.name, type: a.type, price: a.m.price, chg1d: a.m.chg1d as number | null, st: a.st ?? null, lt: a.lt ?? null, watch: 1 }));
}

/** index เริ่มต้นของช่วงเวลา เช่น 1M, 1Y, YTD */
export function sliceIdx(D: Payload, range: string): number {
  const n = D.dates.length;
  const map: Record<string, number> = { '1M': 21, '3M': 63, '6M': 126, '1Y': 252, '3Y': 756, '5Y': n };
  if (range === 'YTD') {
    const y = D.date.slice(0, 4);
    const i = D.dates.findIndex((d) => d >= `${y}-01-01`);
    return Math.max(0, i - 1);
  }
  return Math.max(0, n - 1 - (map[range] ?? 252));
}
