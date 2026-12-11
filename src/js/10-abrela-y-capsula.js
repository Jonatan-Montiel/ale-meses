/* ====== Ábrela cuando ====== */
const WHENS=C.abrela.map(o=>[o.emoji,FILL(o.cuando),FILL(o.texto)]);
LAZY('abrela',()=>{
  const wrap=document.getElementById('whens');
  const m=document.createElement('div'); m.className='modal';m.setAttribute('aria-label','Ábrela cuando…');
  m.innerHTML='<div class="paper"><button class="x" aria-label="Cerrar">×</button><div class="when-t"></div><p class="wtxt"></p><p class="sign"></p></div>';
  document.body.appendChild(m);
  const close=()=>m.classList.remove('open');
  m.querySelector('.x').onclick=close; m.addEventListener('click',e=>{if(e.target===m)close()});
  const readKey='abrela-ale-'+RK+(C.rab?'.'+C.rab:'');
  const giros=new Map();
  let read={}; try{read=JSON.parse(localStorage.getItem(readKey)||'{}')||{}}catch(e){}
  WHENS.forEach((w,i)=>{
    const b=document.createElement('button'); b.className='when'+(read[i]?' read':'');
    b.innerHTML=`<span class="we">${esc(w[0])}</span><small>Ábrela cuando…</small>${esc(w[1])}`;
    b.onclick=()=>{
      if(m.classList.contains('open'))return;
      m.querySelector('.when-t').textContent=`Ábrela cuando ${w[1]} ${w[0]}`;
      const id=JSON.stringify(['data',RK,C.rab||0,i]), lector=VIEWER();
      const versiones=[...new Set([w[2],...(cartaBiblioteca(w[1])?.textos||[]).map(FILL)])];
      m.querySelector('.wtxt').textContent=girarCarta(id,lector,versiones,giros,
        {pv:PV_MODE||EDIT||lector!=='ella',primera:!read[i]});
      m.classList.add('open'); b.classList.add('read'); burst(10);
      if(PV_MODE||EDIT||VIEWER()!=='ella')return;
      const primera=!read[i], titulo=`Ábrela cuando ${w[1]}`;
      read[i]=1;
      try{localStorage.setItem(readKey,JSON.stringify(read))}catch(e){}
      cartaLeida('abrela',id,primera,titulo,
        nombre=>`💌 ${nombre} abrió la carta «${titulo}» ${w[0]}`,'abrela');
    };
    wrap.appendChild(b);
  });
});

/* ====== Cápsula del tiempo ====== */
LAZY('capsula',()=>{
  const OPEN=new Date(C.capsula.fecha+'T00:00:00-06:00');
  const btn=document.getElementById('capBtn');
  const dec=()=>FILL(C.capsula.texto);
  let ready=false;
  function tick(){
    const ms=OPEN-new Date();
    if(ms<=0){
      if(!ready){ready=true;btn.disabled=false;
        document.getElementById('capTxt').textContent='¡Ya llegó el día! Ábrela, mi amor';}
      ['kD','kH','kM','kS'].forEach(id=>document.getElementById(id).textContent='0');return;
    }
    const s=Math.floor(ms/1000);
    document.getElementById('kD').textContent=Math.floor(s/86400);
    document.getElementById('kH').textContent=Math.floor(s%86400/3600);
    document.getElementById('kM').textContent=Math.floor(s%3600/60);
    document.getElementById('kS').textContent=s%60;
  }
  sectionInterval('capsula',tick,1000,{immediate:true});
  const m=document.createElement('div'); m.className='modal';m.setAttribute('aria-label','Cápsula del tiempo');
  m.innerHTML='<div class="paper"><button class="x" aria-label="Cerrar">×</button><div class="when-t">Para mi amor del futuro</div><p class="ctxt"></p><p class="sign"></p></div>';
  document.body.appendChild(m);
  m.querySelector('.x').onclick=()=>m.classList.remove('open');
  btn.onclick=()=>{if(!ready)return;avisar(`⏳ ${C.ella} abrió la cápsula del tiempo`,'capsula');m.querySelector('.ctxt').textContent=dec();m.classList.add('open');burst(50)};
});

