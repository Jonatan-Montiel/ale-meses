/* ====== Lista de deseos ====== */
(function(){
  const $=id=>document.getElementById(id), box=$('dsList'), form=$('dsForm'), st=$('dsSt');
  const S=SHARED('deseos.bin','d','deseos-cache',200,render);
  const me=()=>VIEWER(), nm=w=>w==='yo'?C.yo:C.ella;
  const okURL=u=>/^https?:\/\/[^\s"<>]+$/i.test(u||'');
  function card(x){
    const own=x.w===me(), el=document.createElement('div'); el.className='ds-i'+(!own&&x.b?' got':'');
    el.innerHTML=`<div class="ds-t">${esc(x.t)}</div><div class="ds-f"><span>${fmtDia(x.a)}${okURL(x.l)?`. <a href="${esc(x.l)}" target="_blank" rel="noopener noreferrer">ver</a>`:''}</span></div>`;
    const f=el.querySelector('.ds-f');
    if(own){const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');
      d.onclick=()=>{confirmAction(d,'Borrar para los dos',()=>deleteSharedItem(S,x.id))};f.append(d)}
    else{const g=document.createElement('button');g.className='ds-b buy';g.textContent=x.b?'Ya lo tienes (solo tú lo ves)':'Ya lo compré';
      g.onclick=()=>{x.b=x.b?0:1;x.u=Date.now();S.save();if(x.b)burst(10)};f.append(g)}
    return el;
  }
  function render(){
    const live=S.all().filter(x=>!x.x&&NEWER(x,'rds')).sort((a,b)=>b.a-a.a);
    box.innerHTML='';
    [me(),me()==='yo'?'ella':'yo'].forEach(w=>{
      const L=live.filter(x=>x.w===w), col=document.createElement('div');col.className='ds-col';
      col.innerHTML=`<div class="kb-h"><span>${w===me()?'Mis deseos':'Lo que quiere '+esc(nm(w))}</span><b>${L.length}</b></div>`;
      if(!L.length)col.append(contentEmpty(w===me()?'escribe arriba algo que te guste':'todavía no anota nada',{
        icon:'nosotros',label:'Agregar deseo',onAdd:w===me()?()=>$('dsIn').focus():null
      }));
      L.forEach(x=>col.append(card(x))); box.append(col);
    });
  }
  form.addEventListener('submit',e=>{e.preventDefault();const t=$('dsIn').value.trim().slice(0,160), l=$('dsLink').value.trim().slice(0,400); if(!t)return;
    S.add({id:UID(),w:me(),t,l:okURL(l)?l:'',a:Date.now(),u:Date.now()}); $('dsIn').value='';$('dsLink').value=''; burst(8);
    avisar(`🎁 ${C.ella} agregó a su lista de deseos: ${t}`,'deseo'); st.textContent=GG.on?(navigator.onLine===false?PENDIENTE_SIN_RED:'Guardado'):'Guardado en este celular'});
  render();
})();

/* ====== Nuestro diario ====== */
let entradasDiario=()=>[];
(function(){
  const $=id=>document.getElementById(id), list=$('diList'), st=$('diSt'), file=$('diFile'), pick=$('diPick'), prev=$('diPrev');
  const sec=$('diario');
  const S=SHARED('diario.bin','e','diario-cache',400,render);
  entradasDiario=()=>S.all().filter(x=>!x.x&&NEWER(x,'rdi'));
  const me=()=>VIEWER(), nm=w=>w==='yo'?C.yo:C.ella;
  let blob=null, showAll=false;
  $('diF').value=DK(MXD()); $('diF').max=DK(MXD());
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;st.textContent='Preparando foto…';
    try{blob=await GG.shrink(f);blobBg(prev,blob);prev.hidden=false;pick.textContent='Cambiar foto';st.textContent=''}catch(e){st.textContent='No pude leer esa foto, prueba con otra'}};
  pick.onclick=()=>file.click();
  function render(){
    if(!sectionActive(sec)){LAZY('diario',render);return}
    const live=entradasDiario().sort((a,b)=>(b.d||'').localeCompare(a.d||'')||b.a-a.a);
    list.innerHTML=live.length?'':'<div class="nb-empty">aquí irá nuestra historia… guarda el primer momento</div>';
    let mon='';
    (showAll?live:live.slice(0,8)).forEach(x=>{
      const [y,m,d]=(x.d||DK(MXD(x.a))).split('-').map(Number), key=y+'-'+m;
      if(key!==mon){mon=key;const hd=document.createElement('div');hd.className='di-m';hd.textContent=MESN[m-1].charAt(0).toUpperCase()+MESN[m-1].slice(1)+' '+y;list.append(hd)}
      const el=document.createElement('div');el.className='di-e';
      el.innerHTML=`<div class="di-d"><b>${d}</b><span>${MESN[m-1].slice(0,3)}</span></div><div class="di-c">${x.ph?'<div class="di-ph">💗</div>':''}<div class="di-t">${esc(x.t).replace(/\n/g,'<br>')}</div><div class="di-w">${esc(nm(x.w))}</div></div>`;
      if(x.ph){const ph=el.querySelector('.di-ph');ph.textContent='';loadPhotoInto(ph,()=>GG.photo(x.ph))}
      if(x.w===me()){const del=document.createElement('button');del.className='ds-b di-x';buttonIcon(del,'trash','Borrar');
        del.onclick=()=>{confirmAction(del,'Borrar para los dos',()=>deleteSharedItem(S,x.id))};el.querySelector('.di-c').append(del)}
      list.append(el);
    });
    if(live.length>8){const b=document.createElement('button');b.className='pq-ed';b.textContent=showAll?'Ver menos':`Ver todo (${live.length})`;b.onclick=()=>{showAll=!showAll;render()};list.append(b)}
  }
  $('diForm').addEventListener('submit',async e=>{
    e.preventDefault(); const t=$('diIn').value.trim().slice(0,600), d=$('diF').value||DK(MXD()); if(!t&&!blob){$('diIn').focus();return}
    const btn=$('diSave'); btn.disabled=true; st.textContent='Guardando…';
    try{let ph='';if(blob&&GG.on)ph=await GG.newPhoto(blob);
      S.add({id:UID(),w:me(),t,d,ph,a:Date.now(),u:Date.now()});
      avisar(`📔 ${C.ella} guardó un momento en nuestro diario${t?': '+t.slice(0,90):''}`,'diario');
      $('diIn').value='';blob=null;prev.hidden=true;pick.textContent='Agregar foto';$('diF').value=DK(MXD());st.textContent=GG.on&&navigator.onLine===false?PENDIENTE_SIN_RED:'Guardado';burst(14)}
    catch(err){st.textContent='No se pudo guardar, intenta de nuevo'}
    btn.disabled=false;
  });
  if(!GG.on)pick.hidden=true;
  render();
})();

/* ====== Reto de la semana ====== */
(function(){
  const R=(C.retos||[]).map(FILL).filter(x=>x.trim()); if(!R.length)return;
  const $=id=>document.getElementById(id), box=$('rtBox'), hist=$('rtHist');
  const S=SHARED('retos.bin','r','retos-cache',200,render);
  const mon=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
  const w0=mon(new Date(SY,SM-1,SD));
  const idx=k=>{const [y,m,d]=k.split('-').map(Number);return ((Math.round((new Date(y,m-1,d)-w0)/(7*864e5))%R.length)+R.length)%R.length};
  let blob=null;
  function render(){
    const now=MXD(), wk=DK(mon(now)), r=R[idx(wk)], done=S.all().find(x=>!x.x&&NEWER(x,'rre')&&x.id===wk);
    const left=7-((now.getDay()+6)%7);
    PEND.set('reto',{n:done?0:1,t:'🎯 Reto de la semana: '+r,go:()=>GOTO('reto')});
    let h=`<div class="card rt"><div class="daily-l">Reto de esta semana</div><div class="daily">${esc(r)}</div>`;
    if(done){h+=`<div class="rt-ok">¡Lo cumplimos el ${fmtDia(done.a)}!</div>${done.ph?'<div class="di-ph rt-ph">💗</div>':''}${done.n?`<div class="rt-n">“${esc(done.n)}”</div>`:''}<button class="pq-ed" id="rtUndo">↩ Deshacer</button>`}
    else h+=`<div class="rt-left">${left===1?'Hoy es el último día':'Quedan '+left+' días'} para cumplirlo</div>
      <input id="rtNote" class="pq-in" maxlength="200" placeholder="¿Cómo nos fue? (opcional)">
      <div class="rt-acts">${GG.on?'<button class="btn small alt" id="rtPick" type="button">Foto (opcional)</button>':''}<button class="btn small" id="rtDone">¡Lo cumplimos!</button></div>
      <div class="di-ph rt-ph" id="rtPrev" ${blob?'':'hidden'}></div><div class="kb-st" id="rtSt"></div>`;
    const keepN=$('rtNote')?$('rtNote').value:null;
    box.innerHTML=h+'</div>';
    if(keepN&&$('rtNote'))$('rtNote').value=keepN;
    if(done&&done.ph){const ph=box.querySelector('.rt-ph');ph.textContent='';loadPhotoInto(ph,()=>GG.photo(done.ph))}
    if(!done&&blob)blobBg($('rtPrev'),blob);
    const pk=$('rtPick'); if(pk)pk.onclick=()=>$('rtFile').click();
    const dn=$('rtDone'); if(dn)dn.onclick=async()=>{dn.disabled=true;$('rtSt').textContent='Guardando…';
      const n=$('rtNote').value.trim().slice(0,200);
      try{let ph='';if(blob)ph=await GG.newPhoto(blob);
        const ex=S.all().find(x=>x.id===wk); if(ex){Object.assign(ex,{x:0,ph,n,r,a:Date.now(),u:Date.now()});S.save()}else S.add({id:wk,r,ph,n,a:Date.now(),u:Date.now()});
        blob=null;burst(30);if(window.confetti)confetti(70);avisar(`🎯 ¡Reto cumplido! ${r}`,'reto')}
      catch(e){$('rtSt').textContent='No se pudo guardar, intenta de nuevo';dn.disabled=false}};
    const un=$('rtUndo'); if(un)un.onclick=()=>{done.x=1;done.u=Date.now();S.save()};
    const past=S.all().filter(x=>!x.x&&NEWER(x,'rre')&&x.id!==wk).sort((a,b)=>b.id.localeCompare(a.id));
    hist.innerHTML=past.length?`<div class="rt-h">Retos cumplidos: ${past.length+(done?1:0)}</div>`+past.slice(0,12).map(x=>`<span class="wu" style="text-decoration:none">${esc(x.r||'')}</span>`).join(''):'';
  }
  $('rtFile').onchange=async()=>{const f=$('rtFile').files[0];$('rtFile').value='';if(!f)return;try{blob=await GG.shrink(f);render()}catch(e){}};
  render();
  let last=DK(MXD()); pollVisible(()=>{const k=DK(MXD());if(k!==last){last=k;render()}},60000);
})();

