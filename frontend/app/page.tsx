'use client';
import dynamic from 'next/dynamic';

// แดชบอร์ดทำงานฝั่งเบราว์เซอร์ทั้งหมด (โหลดข้อมูล JSON + วาดกราฟด้วย Chart.js)
const Dashboard = dynamic(() => import('@/components/Dashboard'), {
  ssr: false,
  loading: () => <p className="loading">กำลังโหลด…</p>,
});

export default function Page() {
  return <Dashboard />;
}
