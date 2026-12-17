// ---------- overview
function renderOverview(){
  const idx = D.assets.filter(a=>a.type==='index');
  $('#idxcards').innerHTML = idx.map(a=>`<div class="card kpi"><div class="label">${esc(a.name)}</div>
    <div class="big">${num(a.m.price)}</div><div class="row">${chg(a.m.chg1d)} <span class="muted">วันนี้</span></div><div class="row">${chg(a.m.chg1m,1)} <span class="muted">1 เดือน</span></div>
    <div class="chartbox spark"><canvas id="sp_${a.sym.replace(/\W/g,'')}"></canvas></div></div>`).join('');
  const s = sliceIdx('3M');
  idx.forEach(a=>{
    const data = a.close.slice(s); const up = data[data.length-1] >= data[0];
    const col = a.sym==='^VIX' ? css('--series-4') : (up?css('--good'):css('--critical'));
    mk('sp_'+a.sym.replace(/\W/g,''), {type:'line', data:{labels:D.dates.slice(s), datasets:[{data, borderColor:col, borderWidth:2, pointRadius:0, tension:.2}]},
      options:{scales:{x:{display:false},y:{display:false}}, plugins:{tooltip:{mode:'index',intersect:false, callbacks:{label:c=>num(c.parsed.y)}}}, interaction:{mode:'index',intersect:false}}});
  });
  $('#quick').innerHTML = D.summary_rule.map(l=>`<li><span class="muted">•</span><span>${esc(l)}</span></li>`).join('');
  const tr = D.assets.filter(a=>a.type!=='index' && a.m.chg1d!=null).sort((a,b)=>b.m.chg1d-a.m.chg1d);
  const mv = tr.length>12 ? [...tr.slice(0,6), ...tr.slice(-6)] : tr;
  mk('movers', {type:'bar', data:{labels:mv.map(a=>a.sym), datasets:[{data:mv.map(a=>+(a.m.chg1d*100).toFixed(2)),
     backgroundColor:mv.map(a=>a.m.chg1d>=0?css('--good'):css('--critical')), borderRadius:4, barPercentage:.7}]},
    options:{indexAxis:'y', scales:{x:{ticks:{callback:v=>v+'%'}}, y:{grid:{display:false}}},
      plugins:{tooltip:{callbacks:{label:c=>`${by[c.label].name}: ${c.parsed.x>0?'+':''}${c.parsed.x}%`}}}}});
  const top = (k,el)=>{ const L = k==='st'?'st_label':'lt_label';
    $(el).innerHTML = `<thead><tr><th>สัญลักษณ์</th><th class="hide-sm">ชื่อ</th><th>คะแนน</th><th>มุมมอง</th><th class="hide-sm">1 เดือน</th><th>1 ปี</th></tr></thead><tbody>` +
      [...scored].filter(a=>a.type!=='index').sort((a,b)=>b[k]-a[k]).slice(0,5).map(a=>`<tr><td><a href="#" class="sym" data-sym="${a.sym}">${a.sym}</a></td><td class="hide-sm">${esc(a.name)}</td>
      <td>${scoreCell(a[k])}</td><td><span class="pill ${lblcls(a[L])}">${a[L]}</span></td><td class="hide-sm">${chg(a.m.chg1m,1)}</td><td>${chg(a.m.chg1y,1)}</td></tr>`).join('') + '</tbody>'; };
  top('st','#topst'); top('lt','#toplt');
}
document.addEventListener('click', e=>{ const s=e.target.closest('[data-sym]'); if(s){ e.preventDefault(); openDetail(s.dataset.sym);} });
