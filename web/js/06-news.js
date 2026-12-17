// ---------- news
const sentTag = s => s==='บวก'?'<span class="up">▲ บวก</span>':s==='ลบ'?'<span class="down">▼ ลบ</span>':'<span class="muted">• กลาง</span>';
const impTag = l => `<span class="pill ${l==='สูง'?'l4':l==='กลาง'?'l2':'l3'}">ผลกระทบ${l}</span>`;
function ago(iso){ if(!iso) return ''; const h=(Date.now()-new Date(iso))/36e5; return h<1?`${Math.max(1,Math.round(h*60))} นาทีก่อน`:h<24?`${Math.round(h)} ชม.ก่อน`:`${Math.round(h/24)} วันก่อน`; }
function newsItem(n){ return `<div class="nitem"><a class="t" href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a>
  <div class="nmeta">${impTag(n.impact_label)} ${sentTag(n.sent)} <span>${n.cats.map(c=>D.cats[c]||c).join(' · ')}</span>${n.tickers.length?`<span>เกี่ยวกับ: ${n.tickers.map(t=>`<a href="#" data-sym="${t}" style="color:var(--series-1);font-weight:400">${t}</a>`).join(', ')}</span>`:''}<span>${esc(n.source)}</span><span>${ago(n.date)}</span></div>
  ${n.desc&&n.desc!==n.title?`<p>${esc(n.desc)}</p>`:''}</div>`; }
function renderNews(){
  $('#ncat').innerHTML = '<option value="">ทุกหมวด</option>' + Object.entries(D.cats).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  const draw = ()=>{ const c=$('#ncat').value, i=$('#nimp').value, s=$('#nsent').value, q=$('#nq').value.toLowerCase();
    const L = D.news.filter(n=>(!c||n.cats.includes(c))&&(!i||n.impact_label===i)&&(!s||n.sent===s)&&(!q||(n.title+' '+n.tickers.join(' ')+' '+n.desc).toLowerCase().includes(q)));
    $('#ncount').textContent = `${L.length} ข่าว`; $('#nlist').innerHTML = L.slice(0,150).map(newsItem).join('') || '<p class="muted">ไม่มีข่าวตามเงื่อนไข</p>'; };
  ['#ncat','#nimp','#nsent'].forEach(s=>$(s).onchange=draw); $('#nq').oninput=draw; draw();
  const keys = Object.keys(D.cats).filter(k=>D.news.some(n=>n.cats.includes(k)));
  const cnt = s => keys.map(k=>D.news.filter(n=>n.cats.includes(k)&&n.sent===s).length);
  mk('ncats',{type:'bar', data:{labels:keys.map(k=>D.cats[k]), datasets:[
      {label:'บวก',data:cnt('บวก'),backgroundColor:css('--good'),borderColor:css('--surface-1'),borderWidth:{right:2},borderSkipped:false},
      {label:'กลาง',data:cnt('กลาง'),backgroundColor:'#5a5a5a',borderColor:css('--surface-1'),borderWidth:{right:2},borderSkipped:false},
      {label:'ลบ',data:cnt('ลบ'),backgroundColor:css('--critical'),borderRadius:{topRight:4,bottomRight:4},borderSkipped:false}]},
    options:{indexAxis:'y', scales:{x:{stacked:true}, y:{stacked:true, grid:{display:false}}}, plugins:{legend:{display:true,labels:{boxWidth:10,boxHeight:10}}, tooltip:{mode:'index',intersect:false}}}});
}
