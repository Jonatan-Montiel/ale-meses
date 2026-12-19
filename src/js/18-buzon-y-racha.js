/* ====== Buzón de notitas ====== */
let indexNotes=()=>[];
(function(){
  const list=document.getElementById('nbList'), who=document.getElementById('nbWho'), st=document.getElementById('nbSt'), CK='notas-cache';
  let notes=datosLocales(CK);
  const me=()=>{if(VIEWER()==='yo')return 'yo';try{return localStorage.getItem('yo-soy')||''}catch(e){return ''}};
  const keep=()=>{if(PV_MODE)return;try{localStorage.setItem(CK,JSON.stringify(notes));window.dispatchEvent(new Event('cache-recuerdos'))}catch(e){}};
  const name=w=>w==='yo'?C.yo:C.ella;
  window.addEventListener('uso',()=>{try{render()}catch(e){}});
  indexNotes=()=>notes.filter(x=>x&&!x.x&&NEWER(x,'rnb')).sort((a,b)=>a.a-b.a).slice(-60);
  let render=function(){
    const live=indexNotes(), m=me();
    list.innerHTML=live.length?'':'<div class="nb-empty">aún no hay notitas… ¡escribe la primera!</div>';
    live.forEach(x=>{
      const d=document.createElement('div'); d.className='nb-m '+(x.w===m?'me':'them');
      const t=document.createElement('div'); t.textContent=x.t; d.append(t);
      const meta=document.createElement('div'); meta.className='nb-meta';
      const l=document.createElement('span'); l.textContent=name(x.w)+' el '+fmtDia(x.a)+' a las '+fmtHora(x.a); meta.append(l);
      const vw=m||VIEWER(), lk=x.lk||{}, oth=x.w==='yo'?'ella':'yo';
      if(x.w!==vw){const h=document.createElement('button');h.className='lk';h.textContent=lk[vw]?'❤️':'🤍';h.setAttribute('aria-label','Me gusta');
        h.onclick=()=>{const on=!(x.lk||{})[vw];x.lk=Object.assign({},x.lk,{[vw]:on?Date.now():0});x.u=Date.now();changed();if(on){burst(6);avisar(`❤️ ${C.ella} le dio like a tu notita: “${x.t.slice(0,80)}”`,'like')}};
        meta.append(h)}
      if(x.w===vw&&window.USO_VISTO){const v=USO_VISTO('buzon',x.a);if(v!==null){const g=document.createElement('span');g.className='nb-vis'+(v?' ok':'');g.textContent=v?'✓✓ '+fmtHora(v):'✓';g.title=v?'Lo vio':'Enviado';meta.append(g)}}
      if(x.w===vw&&lk[oth]){const g=document.createElement('span');g.className='lk-got';g.textContent='❤️';g.title='A '+name(oth)+' le gustó';meta.append(g)}
      if(x.w!==vw){const rb=document.createElement('button');rb.className='lk re';rb.textContent=(x.re&&x.re[vw])||'😊';rb.setAttribute('aria-label','Reaccionar');rb.onclick=()=>REACT(rb,x,vw,changed,'notita: “'+String(x.t).slice(0,60)+'”');meta.append(rb)}
      else if(x.re&&x.re[oth]){const g=document.createElement('span');g.className='lk-got';g.textContent=x.re[oth];g.title=name(oth)+' reaccionó';meta.append(g)}
      if(x.w===m){const b=document.createElement('button');buttonIcon(b,'trash','Borrar');
        b.onclick=()=>{confirmAction(b,'Borrar para los dos',()=>{const current=notes.find(y=>y.id===x.id&&!y.x);if(!current)return;current.x=1;current.u=Date.now();changed()})};meta.append(b)}
      d.ondblclick=()=>{const h=d.querySelector('.lk');if(h&&h.textContent==='🤍')h.click()};
      d.append(meta); list.append(d);
    });
    list.scrollTop=list.scrollHeight;
  };
  function askWho(cb){
    who.hidden=false; who.innerHTML='';
    const q=document.createElement('div'); q.textContent='¿Quién escribe desde este celular?'; who.append(q);
    [['ella',C.ella],['yo',C.yo]].forEach(([w,n])=>{const b=document.createElement('button');b.textContent='Soy '+n;b.onclick=()=>{try{localStorage.setItem('yo-soy',w)}catch(e){}window.dispatchEvent(new Event('viewerchange'));who.hidden=true;render();cb&&cb()};who.append(b)});
  }
  let timer=null, busy=false, again=false;
  async function sync(){
    if(!GG.on||PV_MODE)return;
    if(busy){again=true;return}
    busy=true;st.textContent='Enviando…';
    try{
      await GG.update('notas.bin',r=>{notes=GG.merge(notes,r?.n);return {n:notes}},
        (written,remote)=>GG.contains(written.n,remote?.n));
      GG.ok('notas');keep();render();st.textContent='Enviada';
    }catch(e){st.textContent='No se pudo enviar ahorita, lo intento de nuevo en un momento';GG.retry('notas',sync)}
    finally{busy=false;if(again){again=false;sync()}}
  }
  GG.pending('notas.bin',sync,1800);
  function changed(){keep();render();clearTimeout(timer);timer=setTimeout(sync,500)}
  async function refresh(){ if(!GG.on)return; try{const r=await GG.pull('notas.bin');const b=JSON.stringify(notes);notes=GG.merge(notes,r&&r.n);if(JSON.stringify(notes)!==b){keep();render()}}catch(e){} }
  document.getElementById('nbForm').addEventListener('submit',e=>{
    e.preventDefault(); const i=document.getElementById('nbIn'), v=i.value.trim().slice(0,300); if(!v)return;
    const go=()=>{const w=me(); notes.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:v,w,a:Date.now(),u:Date.now()}); i.value=''; burst(8); changed();
      avisar(`💌 ${C.ella} te dejó una notita: "${v}"`,'nota')};
    if(!me())askWho(go); else go();
  });
  if(!GG.on)st.textContent='Las notitas se guardan en este celular';
  /* --- notitas nuevas para quien no las escribió --- */
  const pill=document.getElementById('nbPill'), hoyNew=document.getElementById('hoyNew');
  const SK='notas-visto'; let seen=+(localStorage.getItem(SK)||0)||0;
  const mine=()=>me()||(EDIT?'yo':'ella');
  const unread=()=>notes.filter(x=>!x.x&&NEWER(x,'rnb')&&x.w!==mine()&&x.a>seen);
  const markSeen=()=>{try{localStorage.setItem('like-visto',String(Date.now()))}catch(_){}PEND.set('likes',null);if(!unread().length)return;seen=Date.now();try{localStorage.setItem(SK,String(seen))}catch(_){}badge()};
  const goBuzon=()=>{document.getElementById('buzon').scrollIntoView({behavior:'smooth'});pill.hidden=true;setTimeout(markSeen,1800)};
  pill.onclick=goBuzon;
  function badge(){
    {let ls=0;try{ls=+(localStorage.getItem('like-visto')||0)}catch(e){}const mw=mine(), ow=mw==='yo'?'ella':'yo';
      const nl=notes.filter(x=>!x.x&&x.w===mw&&x.lk&&(+x.lk[ow]||0)>ls).length;
      PEND.set('likes',{n:nl,t:'❤️ A '+(ow==='yo'?C.yo:C.ella)+(nl===1?' le gustó tu notita':' le gustaron '+nl+' notitas'),go:()=>GOTO('buzon')})}
    const u=unread(), n=u.length, from=n?(u[0].w==='yo'?C.yo:C.ella):'';
    const texto=n?`${n===1?'Tienes 1 notita nueva':'Tienes '+n+' notitas nuevas'} de ${from}`:'';
    const txt=texto?'💌 '+texto:'';
    const locked=document.body.classList.contains('locked')||document.getElementById('hoyOv').classList.contains('open');
    pill.replaceChildren(...(n?iconText('cartas',texto):[])); pill.hidden=!n||locked||buzonVis;
    hoyNew.textContent=txt?txt+' → leer':''; hoyNew.hidden=!n;
    PEND.set('notas',{n,t:txt,go:goBuzon});
    list.querySelectorAll('.nb-m.them').forEach(e=>e.classList.remove('new'));
  }
  hoyNew.onclick=()=>{document.getElementById('hoyBtn').click();setTimeout(goBuzon,520)};
  let buzonVis=false;
  new IntersectionObserver(es=>es.forEach(e=>{buzonVis=e.isIntersecting;if(buzonVis&&unread().length){setTimeout(()=>{if(buzonVis)markSeen()},1500)}badge()}),{threshold:.35}).observe(list);
  const _render=render; render=function(){_render();badge()};
  window.addEventListener('hoyClosed',badge); window.addEventListener('unlocked',()=>setTimeout(badge,700));
  setInterval(()=>{if(!document.hidden)refresh()},60000);
  render(); refresh(); document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();

/* ====== Racha de visitas ======
   Compartida en racha.bin (gist cifrado, se mezcla por id con GG.update): un registro por persona y por día de Ciudad de México.
   id 'AAAA-MM-DD' = Ale (igual que antes), 'yo:AAAA-MM-DD' = Jon; campos nuevos y aditivos: w (ella|yo), n (veces que abrió), ls (última vez).
   Causa del problema anterior: la persona se deducía solo con localStorage 'yo-soy', que únicamente se guarda al contestar «¿Quién escribe?»
   en las notitas y se borra al cerrar sesión; cualquier celular/navegador de Jon sin esa marca (o con la sesión cerrada) contaba como visita de Ale.
   Ahora Jon se reconoce también por el token del editor (gh-token, solo existe en sus dispositivos), por ?editar y la vista previa nunca cuenta.
   Además solo cuenta cuando de verdad se abrió la app (PIN/huella), y vuelve a comprobarse cada minuto (si la deja abierta pasando la medianoche). */
(function(){
  const PR=(C.racha||[]).map(o=>({d:parseInt(o.dias)||0,e:o.emoji||'🎁',t:FILL(o.titulo),x:FILL(o.texto)})).filter(o=>o.d>0).sort((a,b)=>a.d-b.d);
  const ME=VIEWER();
  const soyElla=ME==='ella';
  const S=SHARED('racha.bin','d','racha-cache',400,()=>{render();try{window.dispatchEvent(new Event('racha'))}catch(e){}});
  const W=['D','L','M','M','J','V','S'];
  const $=id=>document.getElementById(id);
  const nm=w=>w==='yo'?C.yo:C.ella;
  let open=null;
  const dOf=x=>String(x.id).replace(/^yo:/,''), wOf=x=>String(x.id).startsWith('yo:')?'yo':'ella';
  function stats(w){
    w=w==='yo'?'yo':'ella';
    const set=new Set(S.all().filter(x=>!x.x&&NEWER(x,'rrc')&&wOf(x)===w&&/^\d{4}-\d\d-\d\d$/.test(dOf(x))).map(dOf)), d=MXD(); if(!set.has(DK(d)))d.setDate(d.getDate()-1);
    let cur=0; while(set.has(DK(d))){cur++;d.setDate(d.getDate()-1)}
    let best=0,run=0,prev=null; [...set].sort().forEach(k=>{const t=new Date(k+'T12:00:00');run=prev&&(t-prev)/864e5<1.5?run+1:1;best=Math.max(best,run);prev=t});
    return {cur,best:Math.max(best,cur),set};
  }
  window.RACHA={cur:w=>stats(w).cur,best:w=>stats(w).best};
  function week(el,set){
    el.innerHTML=''; const d=MXD(); d.setDate(d.getDate()-6);
    for(let i=0;i<7;i++){const k=DK(d),on=set.has(k),c=document.createElement('div');c.className=(on?'on ':'')+(i===6?'today':'');
      c.innerHTML=`<i>${on?'🔥':''}</i>${W[d.getDay()]}`;el.append(c);d.setDate(d.getDate()+1)}
  }
  const dias=n=>`${n===1?'día seguido':'días seguidos'}`;
  function render(){
    const A=stats('ella'), J=stats('yo'), {cur,best}=A;
    $('rchNmA').textContent=nm('ella'); $('rchNmJ').textContent=nm('yo'); $('rchWnA').textContent=nm('ella'); $('rchWnJ').textContent=nm('yo');
    $('rchN').textContent=cur; $('rchL').textContent=dias(cur); $('rchFire').classList.toggle('off',!cur);
    $('rchNJ').textContent=J.cur; $('rchLJ').textContent=dias(J.cur); $('rchFireJ').classList.toggle('off',!J.cur);
    $('rchSub').textContent=soyElla?'entra todos los días y desbloquea premios':`así van ${C.ella} y tú entrando a nuestro lugar`;
    week($('rchWeek'),A.set); week($('rchWeekJ'),J.set);
    const next=PR.find(p=>best<p.d);
    if(next){
      $('rchBar').style.width=Math.min(100,Math.round(cur/next.d*100))+'%';
      $('rchNext').textContent=cur?`Faltan ${next.d-cur} ${next.d-cur===1?'día':'días'} para desbloquear: ${next.e} ${next.t}`:(soyElla?'Entra mañana otra vez y empieza tu racha':`${C.ella} todavía no empieza una racha nueva`);}
    else{$('rchBar').style.width='100%';$('rchNext').textContent=PR.length?'¡Desbloqueaste todos los premios!':''}
    /* -1 = la racha no se ve para quien usa esta app: el recordatorio de las 9 pm (Reminder.java) ya no sale */
    try{if(window.AndroidApp&&AndroidApp.setRacha)AndroidApp.setRacha(AV_VE('racha',ME)?(soyElla?cur:J.cur):-1)}catch(e){}
    $('rchOther').textContent=`Mejor racha de ${nm('ella')}: ${A.best} y de ${nm('yo')}: ${J.best}`;
    const box=$('rchPrizes'); box.innerHTML='';
    PR.forEach(p=>{const ok=best>=p.d,b=document.createElement('button');b.className='rch-p '+(ok?'ok':'lock');
      b.innerHTML=`${ok?`<span class="e">${esc(p.e)}</span>`:''}<span><b>${ok?esc(p.t):'Premio sorpresa'}</b><small>${p.d} días seguidos${ok?'. ¡Desbloqueado!':''}</small>${ok&&open===p.d?'<p>'+esc(p.x)+'</p>':''}</span>`;
      if(ok)b.onclick=()=>{open=open===p.d?null:p.d;render()}; box.append(b)});
  }
  /* solo cuenta si de verdad se abrió la app (no con la vista previa ni con la app bloqueada) */
  function visit(){
    if(PV_MODE||document.body.classList.contains('locked'))return;
    const now=Date.now(), id=(ME==='yo'?'yo:':'')+DK(MXD()), before=stats('ella').best;
    const ex=S.all().find(x=>x.id===id);
    if(!ex){S.add({id,w:ME,n:1,a:now,u:now,ls:now})}
    else if(!NEWER(ex,'rrc')||ex.x){ex.a=ex.u=ex.ls=now;ex.n=1;delete ex.x;S.save()}
    if(!soyElla)return;
    const after=stats('ella').best;
    PR.filter(p=>before<p.d&&after>=p.d).forEach(p=>{let done=false;try{done=localStorage.getItem('racha-av-'+p.d)===RK+'.'+CUTOF('rrc');localStorage.setItem('racha-av-'+p.d,RK+'.'+CUTOF('rrc'))}catch(e){}
      if(!done){avisar(`🔥 ${C.ella} lleva ${p.d} días seguidos entrando y desbloqueó: ${p.e} ${p.t}`,'racha');setTimeout(()=>burst(30),600)}});
  }
  render(); window.addEventListener('unlocked',visit); if(EDIT)setTimeout(visit,1500); document.addEventListener('visibilitychange',()=>{if(!document.hidden)visit()});
  setInterval(()=>{if(!document.hidden)visit()},60e3);
})();

