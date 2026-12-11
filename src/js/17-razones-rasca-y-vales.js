/* ====== Frasco de razones ====== */
function llenarPapeles(papers){
  if(papers.childElementCount)return;
  const pc=['#ffd1dc','#fff3c4','#d6f0ff','#e8dcff','#ffe0c7'];
  for(let i=0;i<22;i++){
    const r=document.createElementNS('http://www.w3.org/2000/svg','rect');
    const px=52+Math.random()*74, py=122+Math.random()*90;
    r.setAttribute('x',px);r.setAttribute('y',py);
    r.setAttribute('width',22);r.setAttribute('height',12);r.setAttribute('rx',2);
    r.setAttribute('fill',pc[i%pc.length]);
    r.setAttribute('transform',`rotate(${Math.random()*80-40} ${px+11} ${py+6})`);
    papers.appendChild(r);
  }
}
LAZY('razones',()=>{
  llenarPapeles(document.getElementById('jarPapers'));
  const REASONS = (C.razones.length?C.razones:['Porque sí']).map(FILL);
  let deck=[], seen=0;
  const later=sectionTimeout('razones');
  document.getElementById('jar').addEventListener('click',()=>{
    if(!deck.length){deck=REASONS.map((_,i)=>i).sort(()=>Math.random()-.5)}
    const jar=document.getElementById('jar'); jar.classList.remove('shake'); void jar.offsetWidth; jar.classList.add('shake');
    const note=document.getElementById('note');
    later(()=>{
      document.getElementById('noteText').textContent=REASONS[deck.pop()];
      note.classList.remove('pop'); void note.offsetWidth; note.classList.add('pop');
      seen=Math.min(seen+1,REASONS.length);
      document.getElementById('noteCount').textContent=`${seen} de ${REASONS.length} razones (y contando)`;
    },350);
  });
});

/* el mismo frasco, para los papelitos que Ale le deja a Jon */
let JAR_N=0;
function JARBOX(items){
  llenarPapeles(document.getElementById('jarPapers'));
  const w=document.createElement('div'), b=document.getElementById('jar').cloneNode(true), gid='glassJ'+(++JAR_N);
  b.removeAttribute('id'); b.classList.remove('shake');
  b.querySelectorAll('[id]').forEach(e=>{if(e.id==='glass')e.id=gid;else e.removeAttribute('id')});
  b.querySelectorAll('[fill="url(#glass)"]').forEach(e=>e.setAttribute('fill','url(#'+gid+')'));
  const note=document.createElement('div'), sp=document.createElement('span'), cnt=document.createElement('div');
  note.className='note'; sp.textContent='Aquí aparecerá tu razón'; note.append(sp); cnt.className='tap';
  let deck=[], seen=0;
  const upd=()=>{cnt.textContent=seen?`${seen} de ${items.length} razones (y contando)`:`${items.length} ${items.length===1?'razón':'razones'} en el frasco. Tócalo`};
  b.onclick=()=>{if(!items.length)return;if(!deck.length)deck=items.map((_,i)=>i).sort(()=>Math.random()-.5);
    b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');
    setTimeout(()=>{sp.textContent=items[deck.pop()];note.classList.remove('pop');void note.offsetWidth;note.classList.add('pop');seen=Math.min(seen+1,items.length);upd()},350)};
  upd(); w.append(b,note,cnt); return w;
}

/* ====== Rasca y gana ====== */
LAZY('rasca',()=>{
  const cv=document.getElementById('scratchCv'), ctx=cv.getContext('2d');
  let done=false, moves=0;
  function setup(){
    const r=cv.getBoundingClientRect(), d=window.devicePixelRatio||1;
    cv.width=r.width*d; cv.height=r.height*d; ctx.scale(d,d);
    const g=ctx.createLinearGradient(0,0,r.width,r.height);
    g.addColorStop(0,'#e9b872');g.addColorStop(.5,'#f7dca6');g.addColorStop(1,'#c99550');
    ctx.fillStyle=g;ctx.fillRect(0,0,r.width,r.height);
    ctx.fillStyle='rgba(120,70,20,.15)';
    for(let i=0;i<14;i++){ctx.font='22px serif';ctx.fillText('♥',Math.random()*r.width,Math.random()*r.height)}
    ctx.fillStyle='#7a4a12';ctx.font='700 20px Nunito, sans-serif';ctx.textAlign='center';
    ctx.fillText('Raspa aquí',r.width/2,r.height/2+7);
    ctx.globalCompositeOperation='destination-out';
  }
  function scratch(e){
    if(done)return;
    const r=cv.getBoundingClientRect();
    ctx.beginPath();ctx.arc(e.clientX-r.left,e.clientY-r.top,22,0,Math.PI*2);ctx.fill();
    if(++moves%12===0)check();
  }
  const R0=C.rasca||{};
  const PREM=(Array.isArray(C.rascaPremios)&&C.rascaPremios.length?C.rascaPremios:[
    {emoji:R0.emoji||'🌠✨',titulo:R0.titulo||'¡Ganaste un deseo!',texto:R0.texto||'Pide lo que quieras y yo te lo cumplo, mi amor.'},
    {emoji:'🍕',titulo:'¡Ganaste una cena!',texto:'Tú eliges el lugar y yo invito.'},
    {emoji:'💆‍♀️',titulo:'¡Ganaste un masaje!',texto:'20 minutos de puro consentirte.'},
    {emoji:'🎬',titulo:'¡Ganaste noche de películas!',texto:'Con palomitas, cobijita y tú eliges todas.'},
    {emoji:'🍦',titulo:'¡Ganaste un antojo!',texto:'El que quieras, a la hora que quieras.'},
    {emoji:'💐',titulo:'¡Ganaste flores!',texto:'Un ramito sorpresa solo para ti.'}]).filter(p=>p&&(p.titulo||p.texto));
  const sub=document.getElementById('rascaSub');
  function showPrize(p){document.getElementById('prizeE').textContent=p.emoji||'🎁';document.getElementById('prizeT').textContent=FILL(p.titulo);document.getElementById('prizeX').textContent=FILL(p.texto)}
  let pick=PREM[Math.floor(Math.random()*PREM.length)]||{emoji:'💗',titulo:'¡Ganaste!',texto:'Un abrazo gigante'};
  function applyClaimed(){const g=JUEGOS.get('rasca'); if(!g)return false; done=true; showPrize(g.p); cv.style.display='none';
    sub.textContent='ya raspaste tu premio el '+fmtDia(g.at)+''; return true}
  if(!applyClaimed()) showPrize(pick);
  JUEGOS.on(()=>{if(!done)applyClaimed()});
  function check(){
    const d=ctx.getImageData(0,0,cv.width,cv.height).data;let clear=0;
    for(let i=3;i<d.length;i+=64)if(d[i]===0)clear++;
    if(clear/(d.length/64)>.5){done=true;JUEGOS.set('rasca',{p:{emoji:pick.emoji,titulo:FILL(pick.titulo),texto:FILL(pick.texto)}});
      avisar(`🌠 ${C.ella} raspó el rasca y gana: ${pick.emoji||''} ${FILL(pick.titulo)} — ${FILL(pick.texto)}`,'rasca');
      cv.style.opacity=0;setTimeout(()=>cv.style.display='none',800);burst(30);sub.textContent='¡ganaste! este premio es tuyo'}
  }
  let down=false;
  cv.addEventListener('pointerdown',e=>{down=true;scratch(e)});
  cv.addEventListener('pointermove',e=>{if(down)scratch(e)});
  window.addEventListener('pointerup',()=>down=false);
  function paint(){ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';setup()}
  const repaint=()=>{if(!done&&moves===0&&!down&&cv.getBoundingClientRect().width>=2)paint()};
  onSectionActive('rasca',active=>{if(active)repaint()});
  document.fonts?.ready.then(repaint);
});

/* ====== Vales (sincronizados y con aviso) ====== */
const COUPONS=C.vales.map(o=>[o.emoji,FILL(o.titulo),FILL(o.detalle)]);
(function(){
  const VK=RK+'.'+(C.reinicioVales||0), LK='vales-ale-'+VK, key=c=>c[0]+'|'+c[1];
  let st={}; try{st=JSON.parse(localStorage.getItem(LK)||'{}')||{}}catch(e){}
  if(Object.keys(st).some(k=>/^\d+$/.test(k))){const n={};Object.keys(st).forEach(k=>{if(/^\d+$/.test(k)&&st[k]&&COUPONS[k])n[key(COUPONS[k])]={on:1,t:Date.now(),u:Date.now()}});st=n}
  const save=()=>{try{localStorage.setItem(LK,JSON.stringify(st))}catch(e){}};
  const cwrap=document.getElementById('coupons'), els={};
  let mounted=false;
  function paint(){if(!mounted)return;COUPONS.forEach(c=>{const k=key(c),el=els[k],x=st[k],on=!!(x&&x.on);
    el.classList.toggle('used',on); el.querySelector('.c-btn').textContent=on?'Usado':'Canjear';
    el.querySelector('.c-when').textContent=on&&x.t?('Canjeado el '+fmtDia(x.t)):''})}
  const mergeSt=(a,b)=>{const m=Object.assign({},a);Object.keys(b||{}).forEach(k=>{if(!m[k]||(b[k].u||0)>(m[k].u||0))m[k]=b[k]});return m};
  async function sync(){ if(!GG.on)return; try{await GG.update('vales.bin',r=>{st=mergeSt(st,(r&&r.rk===VK)?r.v:{});save();return {rk:VK,v:st}}); paint(); GG.ok('vales')}catch(e){GG.retry('vales',sync)} }
  GG.pending('vales.bin',sync,1800);
  async function refresh(){ if(!GG.on)return; try{const r=await GG.pull('vales.bin'); if(r&&r.rk===VK){st=mergeSt(st,r.v);save();paint()}}catch(e){} }
  LAZY('vales',()=>{
    COUPONS.forEach(c=>{
      const k=key(c), el=document.createElement('div'); el.className='coupon'; els[k]=el;
      el.innerHTML=`<div class="c-emoji">${esc(c[0])}</div><div class="c-body"><div class="c-title">Vale por: ${esc(c[1])}</div><div class="c-sub">${esc(c[2])}</div><div class="c-when"></div></div><button class="c-btn">Canjear</button><div class="stamp">CANJEADO ♥</div>`;
      el.querySelector('.c-btn').addEventListener('click',()=>{
        const on=!(st[k]&&st[k].on); st[k]={on:on?1:0,t:on?Date.now():0,u:Date.now()}; save(); paint();
        if(on){burst(15); avisar(`🎟️ ${C.ella} canjeó un vale: ${c[1]} ${c[0]}`,'vale')}
        sync();
      });
      cwrap.appendChild(el);
    });
    mounted=true;paint();
  });
  refresh(); document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();

