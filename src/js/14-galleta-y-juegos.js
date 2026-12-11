/* ====== Galleta de la fortuna ====== */
LAZY('galleta',()=>{
  const F=(C.fortunas.length?C.fortunas:['Te quiero']).map(FILL), c=document.getElementById('cookie'), f=document.getElementById('fortune');
  let deck=[];
  const later=sectionTimeout('galleta');
  c.addEventListener('click',()=>{
    if(c.classList.contains('open')){c.classList.remove('open');f.classList.remove('show');document.getElementById('cookieHint').textContent='toca la galleta';return}
    if(!deck.length)deck=F.map((_,i)=>i).sort(()=>Math.random()-.5);
    c.classList.remove('wobble'); void c.offsetWidth; c.classList.add('wobble');
    later(()=>{c.classList.add('open');f.textContent=F[deck.pop()];f.classList.add('show');burst(10);
      document.getElementById('cookieHint').textContent='tócala otra vez para otra galleta'},450);
  });
});

/* ====== Memorama ====== */
LAZY('memorama',()=>{
  const m=document.getElementById('memo'), info=document.getElementById('memoInfo');
  const pool=PHOTOS.map((_,i)=>i); const PAIRS=Math.min(6,pool.length);
  let first=null, lock=false, found=0, tries=0;
  const later=sectionTimeout('memorama');
  function deal(){
    m.innerHTML=''; first=null; lock=false; found=0; tries=0; info.textContent='Intentos: 0';
    const pick=pool.slice().sort(()=>Math.random()-.5).slice(0,PAIRS);
    const cards=[...pick,...pick].sort(()=>Math.random()-.5);
    cards.forEach(ph=>{
      const c=document.createElement('div'); c.className='mc'; c.dataset.ph=ph;
      c.innerHTML='<div class="bk">💗</div><div class="fr"></div>'; repoPhotoBg(c.querySelector('.fr'),PHOTOS[ph]);
      c.onclick=()=>flip(c); m.appendChild(c);
    });
  }
  function flip(c){
    if(lock||c===first||c.classList.contains('ok'))return;
    c.classList.add('f');
    if(!first){first=c;return}
    tries++; info.textContent='Intentos: '+tries;
    if(first.dataset.ph===c.dataset.ph){
      first.classList.add('ok');c.classList.add('ok');first=null;found++;burst(8);
      if(found===PAIRS){info.textContent=`¡Lo lograste en ${tries} intentos! Tienes la mejor memoria… y los mejores recuerdos conmigo`;burst(50)}
    }else{
      lock=true; const a=first; first=null;
      later(()=>{if(a.parentNode!==m)return;a.classList.remove('f');c.classList.remove('f');lock=false},900);
    }
  }
  document.getElementById('memoAgain').onclick=deal; deal();
});

/* ====== Rompecabezas ====== */
LAZY('rompecabezas',()=>{
  const z=document.getElementById('puzzle'), info=document.getElementById('pzInfo'), IMGI=Math.max(0,Math.min(PHOTOS.length-1,(C.fotoRompecabezas||1)-1));
  let order=[], sel=null, solved=false;
  function shuffle(){
    do{order=[...Array(9).keys()].sort(()=>Math.random()-.5)}while(order.every((v,i)=>v===i));
    solved=false; z.classList.remove('done'); info.textContent=''; render();
  }
  function render(){
    z.innerHTML='';
    order.forEach((p,i)=>{
      const d=document.createElement('div'); d.className='pz'+(sel===i?' sel':'');
      repoPhotoBg(d,PHOTOS[IMGI]);
      d.style.backgroundPosition=`${(p%3)*50}% ${Math.floor(p/3)*50}%`;
      d.onclick=()=>tap(i); z.appendChild(d);
    });
  }
  function tap(i){
    if(solved){shuffle();return}
    if(sel===null){sel=i;render();return}
    if(sel!==i){[order[sel],order[i]]=[order[i],order[sel]]}
    sel=null; render();
    if(order.every((v,k)=>v===k)){solved=true;z.classList.add('done');info.textContent='Así encajamos tú y yo';burst(50)}
  }
  shuffle();
});

/* ====== Celebración cada 12 ====== */
(function(){
  const mx=MXNOW, n=monthsAt(mx);
  window.addEventListener('hoyClosed',()=>{
    if(mx.getDate()!==SD||n<1)return;
    if(n>12&&n%12!==0)return;
    const big=n%12===0;
    document.getElementById('celN').textContent=big?n/12:n;
    document.getElementById('celT').textContent=big?(n===12?'año juntos, mi amor!':'años juntos, mi amor!'):'meses, mi amor!';
    setTimeout(()=>{document.getElementById('celebrate').classList.add('open');confetti(140);burst(60)},350);
  });
  document.getElementById('celBtn').onclick=()=>document.getElementById('celebrate').classList.remove('open');
  window.confetti=function(k){
    const cs=['#e85d84','#e9b872','#f7c6d3','#fff','#b3204f','#ffd9e3'];
    for(let i=0;i<k;i++){const c=document.createElement('i');c.className='confetti';
      c.style.left=Math.random()*100+'vw';c.style.background=cs[i%cs.length];c.style.animationDuration=(2.5+Math.random()*2.5)+'s';
      c.style.animationDelay=Math.random()*.8+'s';c.style.borderRadius=Math.random()>.5?'50%':'2px';
      document.body.appendChild(c);setTimeout(()=>c.remove(),6000)}
  };
})();

