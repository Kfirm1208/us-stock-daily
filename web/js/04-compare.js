// ---------- compare
function typeLegend(el){ $(el).innerHTML = ['stock','etf','index'].map(k=>TYPE[k]).map(t=>`<span><span class="dot" style="background:${t.c}"></span>${t.n}</span>`).join(''); }
const midLines = { id:'mid', beforeDraw(c, _, o){ if(!o.x) return; const {ctx, chartArea:a, scales:{x,y}} = c; ctx.save(); ctx.strokeStyle='#555'; ctx.setLineDash([4,4]); ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(x.getPixelForValue(o.x),a.top); ctx.lineTo(x.getPixelForValue(o.x),a.bottom); ctx.moveTo(a.left,y.getPixelForValue(o.y)); ctx.lineTo(a.right,y.getPixelForValue(o.y)); ctx.stroke();
  if(o.labels){ ctx.setLineDash([]); ctx.fillStyle='#8a8c91'; ctx.font=`${LBL}px "IBM Plex Sans Thai"`;
    ctx.textAlign='right'; ctx.fillText('ดีทั้งสั้นและยาว', a.right-6, a.top+14); ctx.fillText('เล่นรอบสั้น', a.right-6, a.bottom-8);
    ctx.textAlign='left'; ctx.fillText('รอจังหวะสะสม', a.left+6, a.top+14); ctx.fillText('ระวัง', a.left+6, a.bottom-8); }
  ctx.restore(); } };
const pointLabels = { id:'plabels', afterDatasetsDraw(c){ const {ctx}=c; ctx.save(); ctx.fillStyle=css('--text-primary'); ctx.font=`${LBL}px "IBM Plex Sans Thai"`;
  const pts=[]; c.data.datasets.forEach((ds,i)=>{ if(!c.isDatasetVisible(i)) return; c.getDatasetMeta(i).data.forEach((p,j)=>pts.push({x:p.x,y:p.y,t:ds.data[j].sym})); });
  const boxes = pts.map(p=>({x1:p.x-5,y1:p.y-5,x2:p.x+5,y2:p.y+5}));          // จุดข้อมูลเองห้ามทับ
  const hit = b => boxes.some(o=>b.x1<o.x2 && b.x2>o.x1 && b.y1<o.y2 && b.y2>o.y1);
  const A = c.chartArea, h = LBL+2;
  pts.forEach(p=>{ const w = ctx.measureText(p.t).width;
    for(const [dx,dy] of [[6,-4],[6,h+2],[-w-6,-4],[-w-6,h+2]]){            // ขวาบน, ขวาล่าง, ซ้ายบน, ซ้ายล่าง
      const b={x1:p.x+dx, y1:p.y+dy-h, x2:p.x+dx+w, y2:p.y+dy};
      if(b.x1<A.left||b.x2>A.right+30||b.y1<A.top-4||b.y2>A.bottom||hit(b)) continue;
      boxes.push(b); ctx.fillText(p.t, b.x1, b.y2-2); return; } });          // ชนทุกตำแหน่ง = ไม่แสดงป้าย (แตะจุดเพื่อดู)
  ctx.restore(); } };
function scatterByType(id, fx, fy, xlab, ylab, extra){
  const ds = Object.entries(TYPE).filter(([t])=>t!=='other').map(([t,v])=>({label:v.n, data:scored.filter(a=>a.type===t && fx(a)!=null && fy(a)!=null).map(a=>({x:fx(a),y:fy(a),sym:a.sym})),
    backgroundColor:css(v.c), borderColor:css('--surface-1'), borderWidth:2, pointRadius:SM?5:6, pointHoverRadius:9, pointHitRadius:12}));
  return mk(id, {type:'scatter', data:{datasets:ds}, plugins:[midLines, pointLabels],
    options:{layout:{padding:{right:SM?28:44,top:8}}, scales:{x:{title:{display:true,text:xlab}, ...(extra.x||{})}, y:{title:{display:true,text:ylab}, ...(extra.y||{})}},
      plugins:{mid:extra.mid||{}, tooltip:{callbacks:{label:c=>{const a=by[c.raw.sym]; return extra.tip(a);}}}}}});
}
const CMP = {sel:['SPY','QQQ','NVDA','AAPL','SCHD'].filter(s=>by[s]), colors:{}, range:'1Y'};
function renderCompare(){
  typeLegend('#typelegend'); typeLegend('#typelegend2');
  scatterByType('quad', a=>a.st, a=>a.lt, 'คะแนนระยะสั้น →', 'คะแนนระยะยาว →',
    {x:{min:0,max:100}, y:{min:0,max:100}, mid:{x:50,y:50,labels:true}, tip:a=>`${a.sym} ${a.name}: สั้น ${a.st.toFixed(0)} (${a.st_label}) · ยาว ${a.lt.toFixed(0)} (${a.lt_label})`});
  scatterByType('riskret', a=>a.m.vol1y==null?null:+(a.m.vol1y*100).toFixed(1), a=>a.m.chg1y==null?null:+(a.m.chg1y*100).toFixed(1), 'ความผันผวนต่อปี (%)', 'ผลตอบแทน 1 ปี (%)',
    {x:{ticks:{callback:v=>v+'%'}}, y:{ticks:{callback:v=>v+'%'}}, mid:{x:null}, tip:a=>`${a.sym}: ผลตอบแทน ${pct(a.m.chg1y,1)} · ผันผวน ${(a.m.vol1y*100).toFixed(1)}% · Sharpe ${num(a.m.sharpe)}`});
  const rank = (id,k,lab)=>{ const arr=[...scored].sort((a,b)=>b[k]-a[k]);
    document.getElementById(id+'box').style.height = (arr.length*20+40)+'px';
    mk(id,{type:'bar', data:{labels:arr.map(a=>a.sym), datasets:[{data:arr.map(a=>a[k]), backgroundColor:arr.map(a=>css(TYPE[a.type].c)), borderRadius:4, barPercentage:.75}]},
      options:{indexAxis:'y', scales:{x:{min:0,max:100}, y:{grid:{display:false}, ticks:{autoSkip:false, font:{size:11}}}},
        plugins:{tooltip:{callbacks:{label:c=>{const a=arr[c.dataIndex]; return `${a.name} (${TYPE[a.type].n}): ${a[k].toFixed(0)} – ${a[lab]}`;}}}}}}); };
  rank('rankst','st','st_label'); rank('ranklt','lt','lt_label');
  // performance comparison
  $('#ranges').innerHTML = ['1M','3M','6M','YTD','1Y','3Y','5Y'].map(r=>`<button class="chip ${r===CMP.range?'on':''}" data-r="${r}">${r}</button>`).join('');
  $('#ranges').onclick = e=>{ if(e.target.dataset.r){ CMP.range=e.target.dataset.r; document.querySelectorAll('#ranges .chip').forEach(c=>c.classList.toggle('on',c.dataset.r===CMP.range)); drawCmp(); } };
  CMP.sel.forEach(assignColor);
  drawChips(); drawCmp(); drawTable();
  $('#tfilter').oninput = drawTable; $('#ttype').onchange = drawTable;
}
function assignColor(s){ if(CMP.colors[s]) return; const used=new Set(Object.values(CMP.colors)); CMP.colors[s]=SERIES.find(c=>!used.has(c)); }
function drawChips(){
  $('#cmpchips').innerHTML = [...D.assets, ...EXTRA].map(a=>`<button class="chip ${CMP.sel.includes(a.sym)?'on':''}" data-s="${a.sym}">${CMP.sel.includes(a.sym)?`<span class="dot" style="background:${CMP.colors[a.sym]}"></span>`:''}${a.sym}</button>`).join('');
  $('#cmpchips').onclick = e=>{ const b=e.target.closest('[data-s]'); if(!b) return; const s=b.dataset.s;
    if(CMP.sel.includes(s)){ CMP.sel=CMP.sel.filter(x=>x!==s); delete CMP.colors[s]; }
    else { if(CMP.sel.length>=8) return alert('เลือกได้สูงสุด 8 ตัว'); CMP.sel.push(s); assignColor(s); }
    drawChips(); drawCmp(); };
}
function drawCmp(){
  const s = sliceIdx(CMP.range); const labels = D.dates.slice(s);
  const ds = CMP.sel.map(sym=>{ const c=by[sym].close.slice(s); const b=c.find(v=>v!=null);
    return {label:sym, data:c.map(v=>v==null?null:+((v/b-1)*100).toFixed(2)), borderColor:CMP.colors[sym], backgroundColor:CMP.colors[sym], borderWidth:2, pointRadius:0, tension:.1}; });
  const endLabels = {id:'endl', afterDatasetsDraw(c){ const {ctx}=c; ctx.save(); ctx.font=`${LBL}px "IBM Plex Sans Thai"`; ctx.fillStyle=css('--text-primary');
    const L = c.data.datasets.map((d,i)=>{ const pts=c.getDatasetMeta(i).data; const p=pts[pts.length-1]; const v=d.data[d.data.length-1];
      return p&&v!=null ? {t:`${d.label} ${v>0?'+':''}${v}%`, x:p.x+6, y:p.y+4} : null; }).filter(Boolean).sort((a,b)=>a.y-b.y);
    for(let i=1;i<L.length;i++) if(L[i].y-L[i-1].y<LBL+3) L[i].y=L[i-1].y+LBL+3;  // กันป้ายชื่อซ้อนกัน
    L.forEach(l=>ctx.fillText(l.t,l.x,l.y)); ctx.restore(); }};
  mk('cmp', {type:'line', data:{labels, datasets:ds}, plugins:[endLabels],
    options:{layout:{padding:{right:SM?84:120}}, interaction:{mode:'index',intersect:false}, plugins:{legend:{display:true, labels:{boxWidth:10,boxHeight:10}},
      tooltip:{itemSort:(a,b)=>b.parsed.y-a.parsed.y, callbacks:{label:c=>` ${c.dataset.label}: ${c.parsed.y>0?'+':''}${c.parsed.y}%`}}},
      scales:{x:{ticks:dateTicks(isLong(CMP.range))}, y:{ticks:{callback:v=>v+'%'}}}}});
}
const COLS = [['sym','สัญลักษณ์'],['name','ชื่อ'],['type','ประเภท'],['price','ราคา'],['chg1d','1 วัน'],['chg1w','1 สัปดาห์'],['chg1m','1 เดือน'],['ytd','YTD'],['chg1y','1 ปี'],['cagr3','เฉลี่ย/ปี 3 ปี'],
  ['rsi','RSI'],['vol1y','ผันผวน'],['maxdd1y','Max DD'],['sharpe','Sharpe'],['beta','Beta'],['st','คะแนนสั้น'],['lt','คะแนนยาว'],['total','รวม']];
let sortK='total', sortD=-1;
function val(a,k){ return ['sym','name','type','st','lt','total'].includes(k)?a[k]:a.m[k]; }
function drawTable(){
  const q=$('#tfilter').value.toLowerCase(), t=$('#ttype').value;
  const rows = D.assets.filter(a=>(!t||a.type===t)&&(!q||(a.sym+a.name).toLowerCase().includes(q)))
    .sort((a,b)=>{const x=val(a,sortK),y=val(b,sortK); if(x==null) return 1; if(y==null) return -1; return (x>y?1:x<y?-1:0)*sortD;});
  const P=['chg1d','chg1w','chg1m','ytd','chg1y','cagr3'];
  $('#full').innerHTML = `<thead><tr>${COLS.map(([k,n])=>`<th data-k="${k}">${n}${k===sortK?(sortD>0?' ↑':' ↓'):''}</th>`).join('')}</tr></thead><tbody>` + rows.map(a=>`<tr>`+COLS.map(([k])=>{
    const v=val(a,k);
    if(k==='sym') return `<td><a href="#" class="sym" data-sym="${a.sym}"><span class="dot" style="background:${TYPE[a.type].c}"></span>${a.sym}</a></td>`;
    if(k==='name') return `<td>${esc(a.name)}</td>`; if(k==='type') return `<td>${TYPE[a.type].n}</td>`;
    if(P.includes(k)) return `<td>${chg(v,1)}</td>`; if(k==='vol1y'||k==='maxdd1y') return `<td>${pct(v,1)}</td>`;
    if(k==='rsi') return `<td>${num(v,0)}</td>`; if(['st','lt','total'].includes(k)) return `<td>${v==null?'–':scoreCell(v)}</td>`;
    return `<td>${num(v)}</td>`; }).join('')+`</tr>`).join('') + '</tbody>';
  document.querySelectorAll('#full th').forEach(th=>th.onclick=()=>{ const k=th.dataset.k; sortD = k===sortK?-sortD:-1; sortK=k; drawTable(); });
}
