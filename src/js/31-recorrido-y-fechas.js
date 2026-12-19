/* ====== Mini recorrido para Ale (una vez por sección) ====== */
(function(){
  if(VIEWER()!=='ella')return;
  const T={cumpleyo:'Escríbele su carta de cumpleaños cuando quieras: queda sellada y '+C.yo+' solo la puede leer ese día',
    diario:'Guarden juntos los momentos que no quieren olvidar, con foto y fecha',
    voz:'Toca «Grabar mensaje», escúchalo y envíalo. Le llega a '+C.yo+' al instante',
    pregunta:'Cada día hay una pregunta nueva. Contesta para ver lo que respondió '+C.yo+'',
    animo:'Toca la carita de cómo te sientes y '+C.yo+' te responde',
    extrano:'Tócalo cuando lo extrañes y le llega un aviso',
    recetas:'Guarden lo que cocinan juntos y quién lo hizo mejor',
    deseos:'Anota lo que te gusta; '+C.yo+' lo ve (y puede apartarlo sin que te enteres)',
    reto:'Cada lunes hay un reto nuevo para los dos. Al cumplirlo, toca «¡Lo cumplimos!»',
    adivina:'Aclara la foto poco a poco y adivina dónde o cuándo fue',
    pelis:'Lo que quieren ver juntos; al terminar cada quien pone sus estrellas',
    racha:'Entra todos los días para subir tu racha y desbloquear premios',
    misavisos:'Aquí eliges de qué cosas te llegan avisos al celular'};
  Object.entries(T).forEach(([id,t])=>{
    const s=document.getElementById(id); let seen=false; try{seen=localStorage.getItem('tip-'+id)==='1'}catch(e){}
    if(!s||seen)return; const sub=s.querySelector('.sub')||s.querySelector('h2'); if(!sub)return;
    const d=document.createElement('div');d.className='tip';d.innerHTML=`<span class="tip-n">Nuevo</span>${esc(t)}<button aria-label="Entendido">Entendido</button>`;
    d.querySelector('button').onclick=()=>{try{localStorage.setItem('tip-'+id,'1')}catch(e){}d.remove()};
    sub.after(d);
  });
})();

/* ====== Aviso si el guardado compartido dejó de funcionar (solo Jon) ====== */
(function(){
  if(VIEWER()!=='yo')return;
  window.addEventListener('ggauth',()=>{if(document.getElementById('authWarn'))return;const d=document.createElement('div');d.id='authWarn';d.className='auth-warn';
    d.innerHTML='El token del guardado compartido (Gists) venció o ya no funciona. Renuévalo en el editor → «Planes, fotos, vales…».<button aria-label="Cerrar">×</button>';d.querySelector('button').onclick=()=>d.remove();document.getElementById('avisosPagina').append(d)});
})();

/* ====== Fechas especiales: Navidad, San Valentín y aniversario ====== */
(function(){
  const now=MXD(), Y=now.getFullYear(), M=now.getMonth()+1, Dd=now.getDate(), J=VIEWER()==='yo';
  const hero=document.getElementById('inicio');
  const banner=(t)=>{const b=document.createElement('div');b.className='cu-banner esp-b';b.textContent=sinEmoji(t);hero.prepend(b)};
  /* --- Navidad (1 dic – 6 ene) --- */
  const xmas=(M===12)||(M===1&&Dd<=6);
  if(xmas){
    document.body.classList.add('xmas');
    const t=M===12&&Dd===24?'🎄 ¡Feliz Nochebuena, mi amor! ✨':M===12&&Dd===25?'🎄 ¡Feliz Navidad, mi amor! 🎁':M===12&&Dd===31?'🎆 ¡Feliz fin de año! Gracias por este año juntos 💗':M===1&&Dd===1?'🎆 ¡Feliz Año Nuevo, mi amor! 🥂':'';
    // Los días sin fecha especial ya no llevan «Felices fiestas»: solo Nochebuena, Navidad, fin de año y Año Nuevo.
    if(t)banner(J?t.replace('mi amor',C.yo).replace('juntos 💗','juntos 💙'):t);
    /* sin nieve: fondo tranquilo */
    if((M===12&&(Dd===24||Dd===25))||(M===1&&Dd===1))window.addEventListener('hoyClosed',()=>setTimeout(()=>{if(window.confetti)confetti(110);burst(30)},300));
  }
  /* --- San Valentín (cuenta regresiva desde el 1 de febrero, carta el 14) --- */
  const sv=document.getElementById('sanvalentin'), svb=document.getElementById('svBox');
  const S=SHARED('especiales.bin','e','especiales-cache',20,()=>renderSV());
  function renderSV(){
    const siempre=!!(C.fechasVer&&C.fechasVer.sanvalentin==='siempre');
    if(!(M===2&&Dd<=14)&&!siempre){sv.hidden=true;return}
    sv.hidden=false;
    const td0=new Date(Y,M-1,Dd); let tgt=new Date(Y,1,14); if(tgt<td0)tgt=new Date(Y+1,1,14);
    const TY=tgt.getFullYear(), left=Math.round((tgt-td0)/864e5), day=left===0, enFeb=M===2&&Dd<=14;
    const mine=S.all().find(x=>x.id==='sv-ella-'+TY&&!x.x);
    let h='';
    if(!day)h=`<div class="card cu"><div class="daily-l">San Valentín, el 14 de febrero</div><div class="cu-n"><b>${left}</b><span>${left===1?'día':'días'}</span></div><div class="cu-t">${left===1?'¡mañana es nuestro día!':enFeb?'ya casi es nuestro día':'faltan '+left+' días para San Valentín'}</div></div>`;
    else h=`<div class="card cu today"><h3 class="cu-h">¡Feliz San Valentín, ${esc(J?C.yo:C.ella)}!</h3><div class="cu-t">hoy y siempre, tú</div>
      ${(!J&&C.cartaSanValentin)?'<button class="btn small" id="svOpen">Abrir mi carta de San Valentín</button>':''}${(J&&mine)?'<button class="btn small" id="svOpen">Abrir la carta de '+esc(C.ella)+'</button>':''}${(J?mine:C.cartaSanValentin)&&LS.get('sv-av-'+Y)!=='1'?unopened:''}</div>`;
    svb.innerHTML=h;
    const op=document.getElementById('svOpen');
    if(op)op.onclick=()=>{const txt=J?mine.t:FILL(C.cartaSanValentin);const p=document.createElement('div');p.className='paper';p.innerHTML=String(txt).split(/\n\s*\n/).map(x=>'<p>'+esc(x).replace(/\n/g,'<br>')+'</p>').join('')+`<p class="sign">${J?'— '+esc(C.ella)+' 💙':esc(SIGN)}</p>`;
      svb.querySelector('.gift-unopened')?.remove();op.replaceWith(p);if(window.confetti)confetti(90);burst(30);
      let d=false;try{const k='sv-av-'+Y;d=localStorage.getItem(k)==='1';localStorage.setItem(k,'1')}catch(e){}
      if(!d)avisar(J?`💝 ${C.ella} abrió la carta de San Valentín que le escribiste`:`💝 ${C.ella} abrió su carta de San Valentín`,'especial')};
    if(!J){ // Ale le puede escribir una carta a Jon para ese día
      const f=document.createElement('div');f.className='di-add card pj-f';
      f.innerHTML=`<div class="daily-l">Tu carta de San Valentín para ${esc(C.yo)}</div><textarea class="pq-in" rows="4" maxlength="3000" placeholder="${esc(C.yo)} la podrá abrir el 14 de febrero">${mine?esc(mine.t):''}</textarea><button class="btn small">Guardar</button><div class="kb-st"></div>`;
      f.querySelector('button').onclick=()=>{const t=f.querySelector('textarea').value.trim();if(!t)return;
        if(mine){mine.t=t;mine.u=Date.now();S.save()}else{S.add({id:'sv-ella-'+TY,t,a:Date.now(),u:Date.now()});avisar(`🤫 ${C.ella} te escribió algo para San Valentín`,'especial')}
        f.querySelector('.kb-st').textContent='Guardada';burst(10)};
      svb.append(f);
    }
    if(day&&!renderSV.done){renderSV.done=1;banner(J?'💝 ¡Feliz San Valentín, '+C.yo+'!':'💝 ¡Feliz San Valentín, mi amor!');window.addEventListener('hoyClosed',()=>setTimeout(()=>{if(window.confetti)confetti(110);burst(40)},300))}
  }
  renderSV();
  /* --- Aniversario: «Nuestro año en números» --- */
  const an=document.getElementById('aniversario'), anb=document.getElementById('anBox');
  const yrs=Math.floor(MONTHS/12), nextA=new Date(SY+yrs+1,SM-1,SD), today=new Date(Y,M-1,Dd);
  const isAnniv=MONTHS>=12&&M===SM&&Dd===SD;
  const n1=yrs>=1?yrs:1, from=new Date(SY+(yrs>=1?yrs-1:0),SM-1,SD).getTime(), to=yrs>=1?new Date(SY+yrs,SM-1,SD+1).getTime():Date.now();
  function stats(){
    const L=datosLocales, inR=x=>{const t=x.a||x.u||0;return t>=from&&t<to&&!x.x};
    const notas=L('notas-cache').filter(inR), voz=L('voz-cache').filter(inR), diario=L('diario-cache').filter(inR), retos=L('retos-cache').filter(inR),
      pelis=L('pelis-cache').filter(x=>!x.x&&x.c==='d'), planes=L('planes-cache').filter(x=>!x.x&&x.c==='d'), recetas=L('recetas-cache').filter(inR),
      ex=L('extrano-cache').filter(inR), preg=L('preguntas-cache').filter(inR), fotosAle=L('fotos-ale-cache');
    const days=Math.round(((yrs>=1?Math.min(Date.now(),to):Date.now())-START)/864e5);
    const pq=new Set(); const by={}; preg.forEach(x=>{by[x.d]=(by[x.d]||0)+1}); Object.entries(by).forEach(([d,c])=>{if(c>=2)pq.add(d)});
    const likes=notas.filter(x=>x.lk&&(x.lk.yo||x.lk.ella)).length;
    return [['💞',days,'días juntos','y cada uno valió la pena'],['💌',notas.length,'notitas en el buzón',likes?`y ${likes} con like`:''],['🎙️',voz.length,'mensajes de voz',''],
      ['📸',(C.fotos||[]).length+(Array.isArray(fotosAle)?fotosAle.length:0),'fotos juntos',''],['📔',diario.length,'momentos en el diario',''],['💭',pq.size,'preguntas que contestamos los dos',''],
      ['🎯',retos.length,'retos cumplidos',''],['🍿',pelis.length,'pelis y series que vimos',''],['🎉',planes.length,'planes que logramos',''],['🍳',recetas.length,'recetas que cocinamos',''],
      ['🥺',ex.length,'veces que nos extrañamos',`${C.ella}: ${ex.filter(x=>x.w==='ella').length} y ${C.yo}: ${ex.filter(x=>x.w==='yo').length}`]].filter(s=>s[1]>0);
  }
  function show(){
    const st=stats(), di=(()=>{try{return JSON.parse(localStorage.getItem('diario-cache')||'[]').filter(x=>!x.x&&(x.a||0)>=from&&(x.a||0)<to)}catch(e){return []}})();
    const fav=di.sort(()=>Math.random()-.5).slice(0,3);
    const slides=[`<h2>${n1===1?'Nuestro primer año':'Nuestro año '+n1}</h2><p>${esc(C.ella)} & ${esc(C.yo)} en números</p>`]
      .concat(st.map(([,n,l,x])=>`<div class="an-n">${n.toLocaleString('es-MX')}</div><p>${esc(l)}</p>${x?`<small>${esc(x)}</small>`:''}`));
    if(C.cancion&&C.cancion.titulo)slides.push(`<p>La canción de nuestro año</p><div class="an-n" style="font-size:30px">${esc(C.cancion.titulo)}</div><small>${esc(C.cancion.artista||'')}</small>`);
    fav.forEach(x=>slides.push(`<p>Un momento que guardamos</p><div class="an-q">“${esc(x.t||'')}”</div><small>${esc(x.d||'')}</small>`));
    slides.push(`<h2>Por muchos años más</h2><p>${J?'te amo, '+esc(C.ella):'te amo, mi amor'}</p>`);
    const ov=document.createElement('div');ov.className='an-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Nuestro aniversario');let i=0;
    const paint=()=>{ov.innerHTML=`<div class="an-bar">${slides.map((_,k)=>`<i class="${k<=i?'on':''}"></i>`).join('')}</div><button class="an-x" aria-label="Cerrar">×</button><div class="an-s">${slides[i]}</div><div class="an-h">${i<slides.length-1?'toca para seguir →':'toca para cerrar'}</div>`;
      keyboardClick(ov.querySelector('.an-h'),i<slides.length-1?'Ver siguiente diapositiva':'Cerrar resumen');
      ov.querySelector('.an-x').onclick=e=>{e.stopPropagation();ov.remove()}};
    ov.onclick=()=>{if(i<slides.length-1){const focused=document.activeElement===ov.querySelector('.an-h');i++;paint();
      if(focused)ov.querySelector('.an-h').focus();burst(6)}else ov.remove()};
    paint();document.body.append(ov);if(window.confetti)confetti(80);
  }
  function renderA(){
    const prev=EDIT&&MONTHS<12;
    if(MONTHS>=12){
      anb.innerHTML=`<div class="card cu${isAnniv?' today':''}">${isAnniv?`<h3 class="cu-h">¡Feliz ${n1===1?'primer':''} aniversario!</h3><div class="cu-t">${n1} ${n1===1?'año':'años'} de nosotros</div>`:`<div class="daily-l">${n1===1?'Nuestro primer año':'Nuestro año '+n1}</div>`}<button class="btn small" id="anBtn">Ver nuestro año en números</button></div>`;
    } else {
      const d=Math.round((nextA-today)/864e5);
      anb.innerHTML=`<div class="card cu"><div class="daily-l">Nuestro primer aniversario, el ${SD} de ${MESN[SM-1]}</div><div class="cu-n"><b>${d}</b><span>${d===1?'día':'días'}</span></div><div class="cu-t">${d<=7?'¡ya casi es nuestro primer año!':d<=31?'falta menos de un mes para nuestro primer año':'contando los días para nuestro primer año'}</div>${prev?'<button class="btn small alt" id="anBtn">Vista previa (solo tú)</button>':''}</div>`;
    }
    const b=document.getElementById('anBtn'); if(b)b.onclick=show;
  }
  renderA();
  if(isAnniv){banner('🥂 ¡Feliz aniversario, mi amor! 💗');window.addEventListener('hoyClosed',()=>setTimeout(()=>{show();let d=false;try{const k='an-av-'+Y;d=localStorage.getItem(k)==='1';localStorage.setItem(k,'1')}catch(e){}if(!d&&!J)avisar(`🥂 ${C.ella} vio «Nuestro año en números»`,'especial')},600),{once:true})}
})();

