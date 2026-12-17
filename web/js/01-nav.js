// ---------- header / nav
$('#meta').textContent = `ข้อมูล ณ ${D.date} · สร้างเมื่อ ${D.generated}`;
$('#hist').innerHTML = D.history.map(h=>`<option value="${h}" ${h===D.date?'selected':''}>รายงาน ${h}</option>`).join('');
$('#hist').onchange = e => location.href = `report_${e.target.value}.html`;
const rendered = {};
function show(t){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on', b.dataset.t===t));
  document.querySelectorAll('section').forEach(s=>s.classList.toggle('on', s.id===t));
  if(!rendered[t]){ rendered[t]=1; ({overview:renderOverview, compare:renderCompare, detail:renderDetail, news:renderNews, summary:renderSummary})[t](); }
  history.replaceState(null,'', t==='detail'&&DET.sym ? '#s='+encodeURIComponent(DET.sym) : '#'+t);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.t));

function sliceIdx(range){
  const n = D.dates.length;
  const map = {'1M':21,'3M':63,'6M':126,'1Y':252,'3Y':756,'5Y':n};
  if(range==='YTD'){ const y=D.date.slice(0,4); const i=D.dates.findIndex(d=>d>=`${y}-01-01`); return Math.max(0,i-1); }
  return Math.max(0, n-1-(map[range]||252));
}
