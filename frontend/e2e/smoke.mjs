// ทดสอบหน้าเว็บที่ build แล้วด้วยเบราว์เซอร์จริง (ใช้ใน CI): node e2e/smoke.mjs http://127.0.0.1:8080/us-stock-daily/
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2];
const errors = [];
const log = (...a) => console.log(...a);
mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();

async function check(name, cond, msg) { if (!(await cond)) errors.push(`${name}: ${msg}`); }

for (const [name, viewport] of [['desktop', { width: 1280, height: 900 }], ['mobile', { width: 375, height: 812 }]]) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(`${name} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  page.on('dialog', (d) => { errors.push(`${name} dialog: ${d.message()}`); d.dismiss(); });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#overview .kpi', { timeout: 30000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/${name}-overview.png` });
  await check(name, (await page.locator('#overview canvas').count()) >= 5, 'overview charts missing');

  const tabs = ['compare', 'detail', 'news', 'summary'];
  for (let i = 0; i < tabs.length; i++) {
    await page.click(`nav button:nth-child(${i + 2})`);
    await page.waitForSelector(`section#${tabs[i]}`);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `shots/${name}-${tabs[i]}.png`, fullPage: tabs[i] !== 'news' });
    const text = await page.locator(`section#${tabs[i]}`).innerText();
    await check(name, text.length > 200, `${tabs[i]} looks empty (${text.length} chars)`);
    const ow = await overflow();
    await check(name, ow <= 1, `${tabs[i]} horizontal overflow ${ow}px`);
    log(name, tabs[i], 'ok', text.length, 'chars');
  }
  await check(name, page.url().endsWith('#summary'), `hash not updated: ${page.url()}`);

  // ค้นหาตัวใน watchlist
  await page.fill('input[type=search]', 'apple');
  await page.waitForSelector('.qitem');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#dname')?.textContent?.includes('Apple'), null, { timeout: 10000 });
  await check(name, page.url().includes('#s=AAPL'), `search did not open AAPL: ${page.url()}`);

  // ค้นหาตัวนอก watchlist (โหลดจาก s/TESTX.json) แล้วเพิ่มในกราฟเปรียบเทียบ
  await page.fill('input[type=search]', 'testx');
  await page.waitForSelector('.qitem');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#dname')?.textContent?.includes('Test Extra'), null, { timeout: 10000 });
  await page.screenshot({ path: `shots/${name}-search-detail.png` });
  await page.click('text=+ เพิ่มในกราฟเปรียบเทียบ');
  await page.waitForSelector('section#compare');
  await check(name, (await page.locator('#compare .chip.on', { hasText: 'TESTX' }).count()) === 1, 'TESTX not added to comparison');

  // ลิงก์ตรงไปยังรายตัว
  await page.goto(url + '#s=MSFT', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#dname')?.textContent?.includes('Microsoft'), null, { timeout: 15000 });

  // รายงานย้อนหลัง
  const hist = await page.locator('.hist option').allTextContents();
  await check(name, hist.length >= 2, `history options: ${hist.length}`);
  await page.selectOption('.hist select', { index: 1 });
  await page.waitForSelector('.banner', { timeout: 15000 });
  await page.waitForSelector('#overview .kpi');
  await page.screenshot({ path: `shots/${name}-history.png` });
  log(name, 'search, deep link, history ok');
  await page.close();
}
await browser.close();
if (errors.length) { console.error('FAILED:\n' + errors.join('\n')); process.exit(1); }
log('ALL OK');
