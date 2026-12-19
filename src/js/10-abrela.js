/* ====== Ábrela cuando ====== */
const WHENS=C.abrela.map(o=>[o.emoji,FILL(o.cuando),FILL(o.texto)]);
LAZY('abrela',()=>{
  const wrap=document.getElementById('whens');
  const m=document.createElement('div'); m.className='modal';m.setAttribute('aria-label','Ábrela cuando…');
  m.innerHTML='<div class="ventana"><button type="button" class="x" aria-label="Cerrar">'+icoSVG('x',20)+'</button><div class="when-t"></div><p class="wtxt"></p></div>';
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
