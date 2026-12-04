/* ====== Sorpresa de cada mes ====== */
(function(){
  const S=C.sorpresas.map(o=>[o.emoji,FILL(o.nombre),o.fecha,FILL(o.titulo),FILL(o.texto)]), dec=t=>t;
  const w=document.getElementById('months'); document.getElementById('surSub').textContent=`cada día ${SD} se abre una nueva`;
  const m=document.createElement('div'); m.className='modal';m.setAttribute('aria-label','Sorpresa');
  m.innerHTML='<div class="paper"><button class="x" aria-label="Cerrar">×</button><div class="when-t"></div><p class="stxt"></p><p class="sign"></p></div>';
  document.body.appendChild(m); m.querySelector('.x').onclick=()=>m.classList.remove('open');
  const enc=x=>x;
  const EXTRA=(C.sorpresasExtra.length?C.sorpresasExtra:[{emoji:'💗',texto:'Te quiero.'}]).map(o=>[o.emoji,FILL(o.texto)]);
  const last=S.length?Math.max(...S.map(x=>monthsAt(new Date(x[2]+'T12:00:00'))))+1:13;
  for(let k=Math.max(last,1);k<=Math.min(12,MONTHS+1);k++){
    const t0=(SM-1)+k, y=SY+Math.floor(t0/12), mo=t0%12+1, d=`${y}-${String(mo).padStart(2,'0')}-${String(SD).padStart(2,'0')}`, x=EXTRA[(k-last)%EXTRA.length];
    if(k>MONTHS+1)break;
    S.push([x[0],k+' meses',d,enc(`Sorpresa de ${k} meses`),enc(x[1]+` ¡Feliz ${k} meses, mi amor!`)]);
  }
  S.forEach(([e,l,d,t,msg])=>{
    const open=new Date(d+'T00:00:00-06:00')<=new Date();
    const b=document.createElement('button'); b.className='month'+(open?'':' locked');
    const days=Math.ceil((new Date(d+'T00:00:00-06:00')-new Date())/86400000);
    b.innerHTML=`${open?`<span class="mi">${esc(e)}</span>`:''}${esc(l)}<small>${open?'¡Ábrela!':'faltan '+days+' días'}</small>`;
    b.onclick=()=>{
      if(!open){b.animate([{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'translateX(0)'}],{duration:300});return}
      m.querySelector('.when-t').textContent=dec(t)+' '+e; avisar(`🎁 ${C.ella} abrió la sorpresa de ${l}`,'sorpresa'); m.querySelector('.stxt').textContent=dec(msg); m.classList.add('open'); burst(25);
    };
    w.appendChild(b);
  });
})();

/* ====== WhatsApp ====== */
(function(){
  const W=C.whatsapp||{}, w=document.getElementById('wa');
  const link=(n,t)=>`https://wa.me/${n}?text=${encodeURIComponent(t)}`;
  if(VIEWER()==='yo'){
    /* para Jon: mandarle mensajes a Ale */
    const DEF=[['💭','Pensando en ti','Estoy pensando en ti, mi amor 💭'],['🥺','Te extraño','Te extraño mucho, {ella} 🥺💗'],['😘','Un beso','Te mando un besote 😘'],['🤗','Un abrazo','Ya quiero abrazarte 🤗'],
      ['☀️','Buenos días','Buenos días, preciosa ☀️ que tengas un día bonito'],['🌙','Buenas noches','Buenas noches, mi amor. Que descanses 🌙'],['💌','Revisa la app','Te dejé algo en nuestro lugar 💌 ábrelo cuando puedas']];
    // los mismos mensajes que Ale le puede mandar a Jon, al revés (nombres y palabras en masculino)
    const swap=t=>{const A=C.ella,J=C.yo;if(!A||!J)return t;return t.split(A).map(p=>p.split(J).join('\u0001')).join(J).split('\u0001').join(A)};
    const M=((W.mensajes||[]).filter(o=>o&&o.mensaje).map(o=>[o.emoji||'💗',swap(MASC(FILL(o.boton||''))),swap(MASC(FILL(o.mensaje)))])); const L=M.length?M:DEF.map(([e,b,m])=>[e,b,FILL(m)]);
    document.getElementById('waT').textContent='Mándale algo a '+C.ella;
    let num=String(W.numeroElla||'').replace(/\D/g,''); try{if(!num)num=localStorage.getItem('wa-ella')||''}catch(e){}
    const fix=n=>{n=String(n).replace(/\D/g,'');if(n.length===10)n='52'+n;if(/^521\d{10}$/.test(n))n='52'+n.slice(3);return n};
    function draw(){
      w.innerHTML=''; num=fix(num);
      if(!num){document.getElementById('waS').textContent='Escribe una vez el número de '+C.ella+'. Se guarda solo en tu celular y no se sube a ningún lado';
        const f=document.createElement('form');f.className='wa-set';f.innerHTML='<input class="pq-in" inputmode="tel" placeholder="Ej. 55 1234 5678" maxlength="20"><button class="btn small">Guardar</button>';
        f.onsubmit=e=>{e.preventDefault();const v=fix(f.querySelector('input').value);if(v.length<12)return f.querySelector('input').focus();num=v;try{localStorage.setItem('wa-ella',v)}catch(_){}draw()};w.append(f);return}
      document.getElementById('waS').textContent='Toca uno y se abre WhatsApp con el mensaje listo para '+C.ella;
      L.forEach(([,l,t])=>{const a=document.createElement('a');a.href=link(num,t);a.target='_blank';a.rel='noopener';a.textContent=l;w.append(a)});
      const f=document.createElement('form');f.className='wa-free';f.innerHTML=`<input class="pq-in" maxlength="500" placeholder="O escribe tu propio mensaje…"><button aria-label="Enviar">${icoSVG('send',16)}</button>`;
      f.onsubmit=e=>{e.preventDefault();const t=f.querySelector('input').value.trim();if(!t)return;const a=document.createElement('a');a.href=link(num,t);a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();f.reset()};w.append(f);
      if(!W.numeroElla){const c=document.createElement('button');c.className='wa-chg';c.textContent='cambiar número';c.onclick=()=>{try{localStorage.removeItem('wa-ella')}catch(_){}num='';draw()};w.append(c)}
    }
    draw(); return;
  }
  const N=String(W.numero||'').replace(/\D/g,''), M=(W.mensajes||[]).map(o=>[o.emoji,FILL(o.boton),FILL(o.mensaje)]);
  M.forEach(([e,l,t])=>{const a=document.createElement('a');a.href=`https://wa.me/${N}?text=${encodeURIComponent(t)}`;a.target='_blank';a.rel='noopener';a.textContent=`${e} ${l}`;w.appendChild(a)});
  if(N){const f=document.createElement('form');f.className='wa-free';f.innerHTML=`<input class="pq-in" maxlength="500" placeholder="O escribe tu propio mensaje…"><button aria-label="Enviar">${icoSVG('send',16)}</button>`;
    f.onsubmit=e=>{e.preventDefault();const t=f.querySelector('input').value.trim();if(!t)return;const a=document.createElement('a');a.href=link(N,t);a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();f.reset()};w.append(f)}
})();

/* ====== Tema según la hora ====== */
(function(){
  const h=new Date().getHours(); let cls;
  if(h>=5&&h<12)cls='morning';
  else if(h>=12&&h<19)cls='';
  else cls='night';
  if(cls)document.body.classList.add(cls);
  if(cls==='night'&&!document.body.dataset.t&&temaActivo!=='auto')try{applyTema()}catch(e){}
})();

/* ====== Polaroid que se revela (foto al azar de la galería) ====== */
(function(){
  const p=document.getElementById('pola'), img=document.getElementById('polaImg'), cap=document.getElementById('polaCap'), sub=document.getElementById('polaSub');
  let last=-1, busy=false;
  const pool=()=>{const g=(typeof galShown==='function')?galShown().map(x=>x.src):[];return g.length?g:PHOTOS};
  function pick(){const L=pool();if(!L.length)return;let k;do{k=Math.floor(Math.random()*L.length)}while(L.length>1&&k===last);last=k;const src=L[k];img.style.backgroundImage=cssUrl(src);
    p.querySelector('.photo-status')?.remove();
    if(repoPhotoStates.has(src))p.append(repoPhotoStatus(src))
  }
  pick();
  keyboardClick(cap,'Revelar foto');
  p.addEventListener('click',()=>{
    if(busy)return;
    if(p.classList.contains('dev')){
      img.style.transition='none'; p.classList.remove('dev'); pick(); void img.offsetWidth; img.style.transition='';
      cap.textContent='toca para revelar'; sub.textContent='tócala y espera un poquito…'; return;
    }
    busy=true; p.classList.add('dev'); cap.textContent='revelando…';
    setTimeout(()=>{cap.textContent=FILL(C.polaroidTexto);sub.textContent='tócala otra vez para revelar otra foto';burst(20);busy=false},6500);
  });
})();

