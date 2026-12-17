const D = /*__DATA__*/null;
const $ = s => document.querySelector(s);
const TYPE = {stock:{n:'หุ้น',c:'var(--series-1)'}, etf:{n:'กองทุน ETF',c:'var(--series-2)'}, index:{n:'ดัชนี',c:'var(--series-3)'}, other:{n:'ทอง/น้ำมัน/คริปโต/ค่าเงิน',c:'var(--series-4)'}};
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v.replace(/var\((.*)\)/,'$1')).trim();
const SERIES = [1,2,3,4,5,6,7,8].map(i=>css(`--series-${i}`));
const by = Object.fromEntries(D.assets.map(a=>[a.sym,a]));
const scored = D.assets.filter(a=>a.st!=null);
const pct = (x,d=2) => x==null?'–':`${x>0?'+':''}${(x*100).toFixed(d)}%`;
const arrow = x => x==null?'':x>0?'▲ ':x<0?'▼ ':'';
const cls = x => x==null?'':x>0?'up':x<0?'down':'';
const chg = (x,d) => `<span class="${cls(x)}">${arrow(x)}${pct(x,d)}</span>`;
const num = (x,d=2) => x==null?'–':x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
// สีป้ายคำแนะนำตามลำดับใน config.json (scoring.labels): ดีที่สุด = l1 ... แย่ที่สุด = l4
const lblcls = l => { const i=(D.labels||[]).indexOf(l); return i<0?'l3':'l'+Math.min(4,i+1); };
const esc = s => (s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

Chart.defaults.color = css('--text-secondary');
Chart.defaults.borderColor = css('--grid');
Chart.defaults.font.family = '"IBM Plex Sans Thai", system-ui, sans-serif';
const SM = matchMedia('(max-width:600px)').matches;   // จอมือถือ
Chart.defaults.font.size = SM ? 11 : 12.5;
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.titleFont = {size:13}; Chart.defaults.plugins.tooltip.bodyFont = {size:13};
const LBL = SM ? 10 : 12;                               // ขนาดป้ายชื่อบนกราฟ
// วันที่บนแกน X แบบสั้น: ช่วงยาวแสดง เดือน/ปี, ช่วงสั้นแสดง วัน/เดือน
const dateTicks = long => ({maxTicksLimit:SM?5:8, maxRotation:0, autoSkipPadding:12,
  callback(v){ const d=this.getLabelForValue(v); return long ? `${d.slice(5,7)}/${d.slice(2,4)}` : `${d.slice(8,10)}/${d.slice(5,7)}`; }});
const isLong = r => !['1M','3M'].includes(r);
const scoreCell = v => { const c = v>=70?css('--good'):v>=55?css('--series-1'):v>=40?'#8a8c91':css('--critical');
  return `<span class="score"><b>${v.toFixed(0)}</b><span class="bar"><i style="width:${v}%;background:${c}"></i></span></span>`; };
Chart.defaults.plugins.legend.display = false;
Chart.defaults.plugins.tooltip.backgroundColor = '#000d';
Chart.defaults.maintainAspectRatio = false;
const charts = {};
function mk(id, cfg){ if(charts[id]) charts[id].destroy(); charts[id] = new Chart(document.getElementById(id), cfg); return charts[id]; }
