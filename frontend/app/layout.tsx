import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'สรุปตลาดหุ้นสหรัฐรายวัน',
  description: 'สรุปหุ้น ดัชนี กองทุนสหรัฐรายวัน พร้อมคะแนนระยะสั้น/ยาว และข่าวสำคัญทั่วโลก',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#18191c' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
