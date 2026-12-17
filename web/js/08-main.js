// ---------- เริ่มต้น: เปิดแท็บตาม URL (#overview, #s=AAPL ...)
if(location.hash.startsWith('#s=')) openDetail(decodeURIComponent(location.hash.slice(3)));
else show((location.hash||'#overview').slice(1) in {overview:1,compare:1,detail:1,news:1,summary:1} ? location.hash.slice(1)||'overview' : 'overview');
