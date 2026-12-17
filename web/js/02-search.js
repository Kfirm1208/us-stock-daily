// ---------- search (หุ้น S&P 500, ETF, ดัชนีโลก, ทอง/น้ำมัน/คริปโต)
const U = (D.universe && D.universe.length ? D.universe.map(r=>({sym:r[0],name:r[1],type:r[2],price:r[3],chg1d:r[4],st:r[5],lt:r[6],file:r[7],watch:r[8]}))
          : D.assets.map(a=>({sym:a.sym,name:a.name,type:a.type,price:a.m.price,chg1d:a.m.chg1d,st:a.st,lt:a.lt,watch:1})));
const EXTRA = [];                       // ตัวที่โหลดเพิ่มจากการค้นหา
async function loadSym(sym){
  if(by[sym]) return by[sym];
  const u = U.find(x=>x.sym===sym);
  if(!u || !u.file) throw new Error('ไม่พบสัญลักษณ์นี้');
  const r = await fetch('s/'+u.file);
  if(!r.ok) throw new Error('HTTP '+r.status);
  const a = await r.json(); by[sym]=a; EXTRA.unshift(a); return a;
}
const norm = s => s.toLowerCase().replace(/[\^=.\-\s]/g,'');
function searchU(q){
  const ql=q.trim().toLowerCase(), qn=norm(q); if(!ql) return [];
  const out=[];
  for(const u of U){ const s=u.sym.toLowerCase(), sn=norm(u.sym), n=u.name.toLowerCase();
    const r = s===ql||sn===qn ? 0 : sn.startsWith(qn)&&qn ? 1 : n.startsWith(ql) ? 2 : n.includes(' '+ql) ? 3 : n.includes(ql) ? 4 : qn&&sn.includes(qn) ? 5 : -1;
    if(r>=0) out.push([r - (u.watch?.5:0), u]); }
  return out.sort((a,b)=>a[0]-b[0]||a[1].sym.length-b[1].sym.length||a[1].sym.localeCompare(b[1].sym)).slice(0,10).map(x=>x[1]);
}
const Q = {items:[], act:-1};
function drawResults(){
  const box=$('#qres'), q=$('#q').value.trim();
  if(!q){ box.hidden=true; $('#q').setAttribute('aria-expanded','false'); return; }
  Q.items = searchU(q); box.hidden=false; $('#q').setAttribute('aria-expanded','true');
  box.innerHTML = Q.items.length ? `<div class="qhint">ค้นหาได้ ${U.length.toLocaleString()} ตัว · ↑↓ เลือก · Enter เปิด</div>` + Q.items.map((u,i)=>
    `<div class="qitem ${i===Q.act?'act':''}" role="option" data-i="${i}" aria-selected="${i===Q.act}">
      <div class="s"><span class="dot" style="background:${(TYPE[u.type]||TYPE.other).c}"></span>${esc(u.sym)}</div>
      <div class="n"><div>${esc(u.name)}</div><small>${(TYPE[u.type]||TYPE.other).n}${u.st!=null?` · คะแนน สั้น ${u.st.toFixed(0)} / ยาว ${u.lt.toFixed(0)}`:''}</small></div>
      <div class="r">${num(u.price)}<small>${chg(u.chg1d)}</small></div></div>`).join('')
    : `<div class="qempty">ไม่พบ “${esc(q)}” — ลองพิมพ์สัญลักษณ์ เช่น MSFT, SPY, ^N225 หรือชื่อบริษัท</div>`;
}
function pick(i){ const u=Q.items[i]; if(!u) return; $('#q').value=''; $('#qres').hidden=true; $('#q').blur(); openDetail(u.sym); }
$('#q').addEventListener('input', ()=>{ Q.act=0; drawResults(); });
$('#q').addEventListener('focus', drawResults);
$('#q').addEventListener('keydown', e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); const n=Q.items.length; if(!n) return;
    Q.act=(Q.act+(e.key==='ArrowDown'?1:-1)+n)%n; drawResults(); $('#qres .qitem.act')?.scrollIntoView({block:'nearest'}); }
  else if(e.key==='Enter'){ e.preventDefault(); pick(Math.max(0,Q.act)); }
  else if(e.key==='Escape'){ $('#q').value=''; drawResults(); $('#q').blur(); }
});
$('#qres').addEventListener('mousedown', e=>{ const it=e.target.closest('.qitem'); if(it){ e.preventDefault(); pick(+it.dataset.i); } });
document.addEventListener('click', e=>{ if(!e.target.closest('.search')) $('#qres').hidden=true; });
document.addEventListener('keydown', e=>{ if(e.key==='/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){ e.preventDefault(); $('#q').focus(); } });
function addToCompare(sym){
  if(!CMP.sel.includes(sym)){ if(CMP.sel.length>=8) CMP.sel.shift(); CMP.sel.push(sym); }
  Object.keys(CMP.colors).forEach(s=>{ if(!CMP.sel.includes(s)) delete CMP.colors[s]; }); assignColor(sym);
  show('compare'); drawChips(); drawCmp(); document.getElementById('cmp').scrollIntoView({block:'center'});
}
