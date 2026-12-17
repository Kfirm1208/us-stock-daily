// ---------- summary
function md(t){ // markdown แบบง่าย: ## หัวข้อ, - รายการ
  let h='', inList=false;
  t.split('\n').forEach(line=>{ const l=line.trim(); if(!l){ if(inList){h+='</ul>';inList=false;} return; }
    if(l.startsWith('#')){ if(inList){h+='</ul>';inList=false;} h+=`<h3>${esc(l.replace(/^#+\s*/,''))}</h3>`; }
    else if(/^[-*•]\s/.test(l)){ if(!inList){h+='<ul>';inList=true;} h+=`<li>${esc(l.replace(/^[-*•]\s/,'')).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')}</li>`; }
    else { if(inList){h+='</ul>';inList=false;} h+=`<p>${esc(l).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')}</p>`; } });
  return h+(inList?'</ul>':''); }
function renderSummary(){
  let h = `<h2>สรุปข่าวและตลาดประจำวันที่ ${D.date}</h2>`;
  if(D.summary_ai){ h += `<p class="sub">เรียบเรียงโดย Claude จากข้อมูลราคาและพาดหัวข่าวของวันนี้</p>` + md(D.summary_ai); }
  else {
    h += `<p class="sub">สรุปอัตโนมัติจากข้อมูล${D.ai_note?` (ยังไม่ได้ใช้ AI สรุป: ${esc(D.ai_note)})`:''}</p><h3>ภาพรวม</h3><ul>${D.summary_rule.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>`;
    const cats = Object.keys(D.cats);
    cats.forEach(c=>{ const L=D.news.filter(n=>n.cats[0]===c).slice(0,3); if(!L.length) return;
      h += `<h3>${D.cats[c]}</h3><ul>${L.map(n=>`<li>${sentTag(n.sent)} <a href="${esc(n.link)}" target="_blank" rel="noopener" style="color:inherit">${esc(n.title)}</a> <span class="muted">(${esc(n.source)})</span></li>`).join('')}</ul>`; });
  }
  $('#sumbox').innerHTML = h;
  $('#topnews').innerHTML = D.news.slice(0,10).map(newsItem).join('') || '<p class="muted">ไม่มีข่าว</p>';
}
