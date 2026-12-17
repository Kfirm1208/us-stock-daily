import { createContext, useContext } from 'react';
import type { Asset, Payload, Tab, USym } from '@/lib/types';

export interface Cmp { sel: string[]; colors: Record<string, string>; range: string }

export interface Dash {
  D: Payload;
  by: Map<string, Asset>;   // ทุกตัวที่โหลดแล้ว (watchlist + ที่ค้นหา)
  scored: Asset[];          // watchlist ที่มีคะแนน
  extras: Asset[];          // ตัวที่โหลดเพิ่มจากการค้นหา
  U: USym[];                // ดัชนีค้นหาทั้งหมด
  tab: Tab;
  show: (t: Tab) => void;
  detailSym: string;
  setDetailSym: (s: string) => void;
  openDetail: (sym: string) => void;
  cmp: Cmp;
  setCmp: (f: (c: Cmp) => Cmp) => void;
  addToCompare: (sym: string) => void;
}

export const DashCtx = createContext<Dash | null>(null);
export function useDash(): Dash {
  const d = useContext(DashCtx);
  if (!d) throw new Error('DashCtx missing');
  return d;
}
