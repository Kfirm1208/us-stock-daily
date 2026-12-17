// เว็บแบบ static (next build -> out/) เพื่อวางบน GitHub Pages ได้ฟรี
// BASE_PATH = path ของ repo บน Pages เช่น /us-stock-daily (ว่าง = รันที่ root ตอนพัฒนา)
const base = process.env.BASE_PATH || '';

/** @type {import('next').NextConfig} */
export default {
  output: 'export',
  basePath: base,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: base },
  eslint: { ignoreDuringBuilds: true },
};
