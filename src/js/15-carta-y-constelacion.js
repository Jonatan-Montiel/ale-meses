/* ====== Carta que se escribe sola ====== */
LAZY('escribir',()=>{
  const T=FILL(C.cartaSola), el=document.getElementById('tw'), btn=document.getElementById('twBtn');
  let ac=null, busy=false;
  const later=sectionTimeout('escribir');
  function click(){
    try{ if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();
      const o=ac.createOscillator(), g=ac.createGain(); o.type='square'; o.frequency.value=900+Math.random()*500;
      g.gain.setValueAtTime(.04,ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.04);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime+.05);}catch(e){}
  }
  btn.onclick=()=>{
    if(busy)return; busy=true; btn.textContent='Escribiendo…'; el.textContent=''; let i=0;
    const cur=document.createElement('span'); cur.className='cur'; cur.innerHTML='&nbsp;';
    const txt=document.createTextNode(''); el.append(txt,cur);
    (function step(){
      if(i>=T.length){busy=false;btn.textContent='Escribir otra vez';burst(20);return}
      const ch=T[i++]; txt.data+=ch; if(ch.trim())click();
      later(step,ch==='\n'?380:(/[.,:]/.test(ch)?260:55+Math.random()*45));
    })();
  };
});

/* ====== Corazón presionado ====== */
LAZY('abrazo',()=>{
  const h=document.getElementById('hold'), fill=document.getElementById('holdFill'), pct=document.getElementById('holdPct'), msg=document.getElementById('holdMsg');
  const DUR=3500; let t0=null, raf=null, done=false;
  function set(p){fill.setAttribute('y',92-92*p);pct.textContent=Math.round(p*100)+'%'}
  function loop(ts){
    if(t0===null)t0=ts; const p=Math.min(1,(ts-t0)/DUR); set(p);
    if(p>=1){done=true;h.classList.remove('pressing');msg.textContent='¡Te mandé un abrazo gigante!';avisar(`🤗 ${C.ella} te mandó un abrazo gigante`,'abrazo');confetti(60);burst(50);return}
    raf=requestAnimationFrame(loop);
  }
  function start(e){e.preventDefault(); if(done){done=false;set(0);msg.textContent=''} h.classList.add('pressing');msg.textContent='sigue, sigue…';t0=null;raf=requestAnimationFrame(loop)}
  function stop(){ if(done)return; cancelAnimationFrame(raf);h.classList.remove('pressing');
    if(+pct.textContent.replace('%','')>0)msg.textContent='¡No lo sueltes! Inténtalo otra vez'; set(0)}
  h.addEventListener('pointerdown',start); h.addEventListener('pointerup',stop); h.addEventListener('pointerleave',stop); h.addEventListener('pointercancel',stop);
  h.addEventListener('contextmenu',e=>e.preventDefault());
});

/* ====== Constelación ====== */
LAZY('constelacion',()=>{
  const svg=document.getElementById('constSvg'), NS='http://www.w3.org/2000/svg';
  let n=Math.max(0,Math.min(12,monthsAt(MXNOW)));
  const pts=[]; for(let k=0;k<12;k++){const t=Math.PI*k/6; const x=16*Math.pow(Math.sin(t),3), y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t); pts.push([200+x*10.5,175-y*10.5])}
  let seed=8; const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<120;i++){const c=document.createElementNS(NS,'circle');c.setAttribute('cx',r()*400);c.setAttribute('cy',r()*380);c.setAttribute('r',r()*1.1+.2);c.setAttribute('fill',`rgba(255,255,255,${r()*.5+.1})`);svg.appendChild(c)}
  for(let k=1;k<n||(n===12&&k<=12);k++){const a=pts[k-1],b=pts[k%12];const l=document.createElementNS(NS,'line');
    l.setAttribute('x1',a[0]);l.setAttribute('y1',a[1]);l.setAttribute('x2',b[0]);l.setAttribute('y2',b[1]);l.setAttribute('class','cline');l.style.animationDelay=(k*.25)+'s';svg.appendChild(l)}
  pts.forEach(([x,y],k)=>{
    const on=k<n, c=document.createElementNS(NS,'circle'); c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',on?4.5:3);c.setAttribute('class',on?'star-on':'star-dim');
    if(on)c.style.animationDelay=(k*.3)+'s'; svg.appendChild(c);
    const t=document.createElementNS(NS,'text'); t.setAttribute('x',x);t.setAttribute('y',y+(y>200?20:-11));t.setAttribute('text-anchor','middle');
    t.setAttribute('font-size','10');t.setAttribute('font-family','Nunito, sans-serif');t.setAttribute('fill',on?'rgba(247,198,211,.9)':'rgba(255,255,255,.25)');t.textContent=(k+1);svg.appendChild(t);
  });
  const c=document.createElementNS(NS,'text'); c.setAttribute('x',200);c.setAttribute('y',185);c.setAttribute('text-anchor','middle');
  c.setAttribute('font-family','Nunito, sans-serif');c.setAttribute('font-size','40');c.setAttribute('fill','#e9b872');c.textContent=INI;svg.appendChild(c);
  document.getElementById('constTxt').textContent=n>=12?(MONTHS>12?`¡Corazón completo! Y seguimos sumando: ${MONTHS} meses de estrellas`:'¡Completamos el corazón! Un año de estrellas'):`${n} de 12 estrellas encendidas. La siguiente se enciende el próximo ${SD}`;
});

/* ====== Créditos ====== */
(function(){
  const CR=C.creditos.map(o=>[FILL(o.rol),FILL(o.quien)]);
  const roll=document.getElementById('crRoll'), bgs=document.getElementById('crBgs'), box=document.getElementById('credits');
  roll.innerHTML='<h3>'+MONTHS+' '+MESES+'</h3><div class="cr-sub">una historia de amor</div>'+CR.map(([k,v])=>`<div class="r"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join('')+'<div class="end">Continuará… ♥</div>';
  const ix=PHOTOS.map((_,i)=>i).slice(0,10);
  ix.forEach(i=>{const d=document.createElement('div');d.className='cr-bg';repoPhotoBg(d,PHOTOS[i]);bgs.appendChild(d)});
  let t=null, k=0;
  function close(){box.classList.remove('open');clearInterval(t)}
  document.getElementById('crBtn').onclick=()=>{
    roll.style.animation='none'; void roll.offsetWidth; roll.style.animation='';
    box.classList.add('open'); const ds=bgs.children; k=0; [...ds].forEach(d=>d.classList.remove('on')); if(ds[0])ds[0].classList.add('on');
    clearInterval(t); t=setInterval(()=>{if(!ds.length)return;ds[k%ds.length].classList.remove('on');k++;ds[k%ds.length].classList.add('on')},5500);
    roll.onanimationend=()=>setTimeout(close,1500);
  };
  document.getElementById('crX').onclick=close;
})();

