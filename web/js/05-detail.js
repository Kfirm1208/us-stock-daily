// ---------- detail
let DET = {sym:null, range:'1Y'};
async function openDetail(sym){
  try { await loadSym(sym); } catch(e){ alert(`โหลดข้อมูล ${sym} ไม่ได้ (${e.message})`); return; }
  DET.sym=sym; rendered.detail=0; show('detail'); window.scrollTo(0,0);
}
function renderDetail(){
  if(!DET.sym) DET.sym = (scored.find(a=>a.type==='stock')||D.assets[0]).sym;
  const opt = a=>`<option value="${a.sym}" ${a.sym===DET.sym?'selected':''}>${a.sym} – ${esc(a.name)}</option>`;
  $('#dsel').innerHTML = (EXTRA.length?`<optgroup label="ที่ค้นหา">${EXTRA.map(opt).join('')}</optgroup>`:'') + `<optgroup label="รายการหลัก">${D.assets.map(opt).join('')}</optgroup>`;
  $('#dcmp').onclick = ()=>addToCompare(DET.sym);
  $('#dsel').onchange = e=>{ DET.sym=e.target.value; renderDetail(); };
  $('#dranges').innerHTML = ['3M','6M','1Y','3Y','5Y'].map(r=>`<button class="chip ${r===DET.range?'on':''}" data-r="${r}">${r}</button>`).join('');
  $('#dranges').onclick = e=>{ if(e.target.dataset.r){ DET.range=e.target.dataset.r; renderDetail(); } };
  const a = by[DET.sym], m = a.m;
  $('#dname').textContent = `${a.name} · ${TYPE[a.type].n}`;
  const stat = (k,v)=>`<div class="card kpi"><div class="label">${k}</div><div class="big">${v}</div></div>`;
  $('#dstats').innerHTML = stat('ราคาล่าสุด', num(m.price)) + stat('1 วัน / 1 เดือน', `${chg(m.chg1d)} <span class="sub2">${chg(m.chg1m,1)}</span>`) +
    stat('1 ปี / เฉลี่ย 3 ปี', `${chg(m.chg1y,1)} <span class="sub2">${chg(m.cagr3,1)}</span>`) +
    stat('ห่างจุดสูงสุด 52 สัปดาห์', pct(m.dist_high,1)) + stat('RSI / Beta', `${num(m.rsi,0)} <span class="sub2 muted">β ${num(m.beta)}</span>`) +
    stat('ผันผวน / Max DD 1 ปี', `${pct(m.vol1y,0)} <span class="sub2 muted">${pct(m.maxdd1y,0)}</span>`) +
    (a.st!=null ? stat('คะแนน สั้น / ยาว', `${a.st.toFixed(0)} / ${a.lt.toFixed(0)}`) + stat('มุมมอง', `<span class="sub2">สั้น: <span class="pill ${lblcls(a.st_label)}">${a.st_label}</span><br>ยาว: <span class="pill ${lblcls(a.lt_label)}">${a.lt_label}</span></span>`) : '');
  // price + SMAs computed in browser from full series
  const full = a.close; const sma = n => full.map((_,i)=>{ if(i<n-1) return null; let s=0,c=0; for(let j=i-n+1;j<=i;j++){ if(full[j]!=null){s+=full[j];c++;} } return c===n?+(s/n).toFixed(2):null; });
  const s = sliceIdx(DET.range), L = D.dates.slice(s);
  const line = (lab,data,col,w=2,dash)=>({label:lab,data:data.slice(s),borderColor:col,backgroundColor:col,borderWidth:w,pointRadius:0,borderDash:dash,tension:.1});
  mk('dprice',{type:'line', data:{labels:L, datasets:[line('ราคา',full,css('--text-primary'),2), line('SMA20',sma(20),css('--series-1'),1.5), line('SMA50',sma(50),css('--series-2'),1.5), line('SMA200',sma(200),css('--series-7'),1.5,[5,4])]},
    options:{interaction:{mode:'index',intersect:false}, plugins:{legend:{display:true,labels:{boxWidth:10,boxHeight:10}}}, scales:{x:{ticks:dateTicks(isLong(DET.range))}}}});
  // RSI
  const r=[]; let ag=0, al=0;
  for(let i=0;i<full.length;i++){ if(i===0||full[i]==null||full[i-1]==null){ r.push(null); continue; } const d=full[i]-full[i-1], g=Math.max(d,0), l=Math.max(-d,0);
    ag = ag*(13/14)+g/14; al = al*(13/14)+l/14; r.push(i<28?null:+(100-100/(1+ag/(al||1e-9))).toFixed(1)); }
  const band = {id:'band', beforeDraw(c){ const {ctx,chartArea:a,scales:{y}}=c; ctx.save(); ctx.fillStyle='#ffffff0a'; ctx.fillRect(a.left,y.getPixelForValue(70),a.right-a.left,y.getPixelForValue(30)-y.getPixelForValue(70)); ctx.restore(); }};
  mk('drsi',{type:'line', data:{labels:L, datasets:[line('RSI',r,css('--series-3'))]}, plugins:[band],
    options:{interaction:{mode:'index',intersect:false}, scales:{y:{min:0,max:100,ticks:{stepSize:30, callback:v=>[30,70].includes(v)||v===0||v===100?v:''}}, x:{ticks:dateTicks(isLong(DET.range))}}}});
  const why = arr => (arr||[]).map(([s,t])=>`<li><span class="${s==='+'?'up':s==='-'?'down':'muted'}">${s==='+'?'▲':s==='-'?'▼':'•'}</span> ${esc(t)}</li>`).join('') || '<li class="muted">—</li>';
  $('#dwhyst').innerHTML = a.st!=null?why(a.why_st):'<li class="muted">ไม่ได้ให้คะแนน (ใช้เป็นมาตรวัดความกลัวของตลาด)</li>';
  $('#dwhylt').innerHTML = a.lt!=null?why(a.why_lt):'';
  $('#dst').innerHTML = a.st!=null?`<span class="pill ${lblcls(a.st_label)}">${a.st.toFixed(0)} · ${a.st_label}</span>`:'';
  $('#dlt').innerHTML = a.lt!=null?`<span class="pill ${lblcls(a.lt_label)}">${a.lt.toFixed(0)} · ${a.lt_label}</span>`:'';
  const rel = D.news.filter(n=>n.tickers.includes(a.sym)).slice(0,12);
  $('#dnews').innerHTML = rel.length ? rel.map(newsItem).join('') : '<p class="muted">ไม่พบข่าวที่เกี่ยวข้องโดยตรงในรอบนี้</p>';
}
