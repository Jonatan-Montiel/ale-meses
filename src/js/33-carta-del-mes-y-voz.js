/* ====== Carta del mes ====== */
(function(){
  const L=(C.cartasMes||[]).map(o=>({m:parseInt(o.mes)||0,t:FILL(o.titulo),x:o.texto||''})).filter(o=>o.m>0&&o.x.trim()).sort((a,b)=>a.m-b.m);
  const box=document.getElementById('cmBox');
  const dateOf=m=>{const d=new Date(SY,SM-1+m,SD);return `${d.getDate()} de ${MESN[d.getMonth()]} de ${d.getFullYear()}`};
  const opened=L.filter(o=>o.m<=MONTHS), next=L.find(o=>o.m>MONTHS);
  let cur=opened.length?opened[opened.length-1]:null, isOpen=false;
  const body=t=>FILL(t).split(/\n\s*\n/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('');
  const avisarLectura=o=>cartaLeidaLocal('cartames','data:'+o.m,'cm-av-'+o.m,
    `de los ${o.m} meses`,nombre=>`✉️ ${nombre} abrió la carta de los ${o.m} meses`,'cartames');
  function render(){
    box.innerHTML='';
    PEND.set('cartames',null); // ahora lo avisa «Para ti» (pj-mes)
    if(!cur){box.innerHTML=`<div class="card cm-env"><h3>${next?'Muy pronto':'Pronto habrá una carta aquí'}</h3><div class="t">${next?'la primera se abre el '+dateOf(next.m):'💌'}</div></div>`;return}
    const c=document.createElement('div');c.className='card cm-env';
    c.innerHTML=`<h3>Carta de los ${cur.m} meses</h3><div class="t">${esc(cur.t)}</div>`;
    const b=document.createElement('button');b.className='btn small';b.textContent=isOpen?'Guardar carta':'Abrir carta';
    b.onclick=()=>{isOpen=!isOpen;render();if(isOpen){burst(16);avisarLectura(cur);
      setTimeout(()=>box.querySelector('.paper')?.scrollIntoView({behavior:'smooth',block:'start'}),80)}};
    c.append(b); box.append(c);
    if(isOpen){const p=document.createElement('div');p.className='paper';p.innerHTML=body(cur.x)+`<p class="sign">${esc(SIGN)}</p>`;box.append(p)}
    if(opened.length>1){const ch=document.createElement('div');ch.className='cm-chips';
      opened.slice().reverse().forEach(o=>{const x=document.createElement('button');x.className=o===cur?'cur':'';x.textContent=o.m+' meses';x.onclick=()=>{if(cur===o&&isOpen)return;cur=o;isOpen=true;render();avisarLectura(o)};ch.append(x)});box.append(ch)}
    if(next){const n=document.createElement('div');n.className='cm-next';n.textContent='La siguiente carta se abre el '+dateOf(next.m);box.append(n)}
  }
  render();
})();

/* ====== Mensajes de voz ====== */
(function(){
  const $=id=>document.getElementById(id), list=$('vzList'), btn=$('vzBtn'), prev=$('vzPrev'), aud=$('vzAud'), st=$('vzSt');
  const voiceIcon=(b,on=false)=>buttonIcon(b,on?'pause':'play',on?'Pausar mensaje de voz':'Escuchar mensaje de voz',20);
  const S=SHARED('voz.bin','v','voz-cache',40,render,{readOnly:PV_MODE});
  const fmtT=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  const player=new Audio(); let playing=null;
  player.addEventListener('timeupdate',()=>{if(!playing)return;const bar=list.querySelector(`[data-id="${playing}"] .vz-bar i`);if(bar&&player.duration&&isFinite(player.duration))bar.style.width=(player.currentTime/player.duration*100)+'%'});
  player.addEventListener('ended',()=>{const el=list.querySelector(`[data-id="${playing}"]`);if(el){voiceIcon(el.querySelector('.vz-play'));el.querySelector('.vz-bar i').style.width='0'}playing=null});
  function render(){
    const live=S.all().filter(x=>!x.x&&NEWER(x,'rvz')).sort((a,b)=>a.a-b.a), me=VIEWER();
    {let seen=0;try{seen=+(localStorage.getItem('voz-visto')||0)}catch(e){}const now=Date.now(),n=live.filter(x=>x.w!==me&&(x.at||x.a)>seen&&!(x.at>now)).length;
      PEND.set('voz',{n,t:n===1?'🎙️ 1 mensaje de voz nuevo':'🎙️ '+n+' mensajes de voz nuevos',go:()=>GOTO('voz')})}
    list.innerHTML=live.length?'':'<div class="nb-empty">aún no hay mensajes de voz… ¡graba el primero!</div>';
    live.forEach(x=>{
      const locked=x.at&&x.at>Date.now()&&x.w!==me;
      const d=document.createElement('div');d.className='vz-m '+(x.w===me?'me':'them')+(locked?' lock':'');d.dataset.id=x.id;
      const pl=document.createElement('button');pl.className='vz-play';voiceIcon(pl,playing===x.id);
      const bd=document.createElement('div');bd.className='vz-body';
      bd.innerHTML=`<div class="vz-bar"><i></i></div><div class="vz-meta"><span>${esc(x.w==='yo'?C.yo:C.ella)} el ${fmtDia(x.a)} a las ${fmtHora(x.a)}${x.at&&x.at>Date.now()?`. Se abre el ${fmtDia(x.at)} a las ${fmtHora(x.at)}`:''}</span><span>${fmtT(x.d)}</span></div>`;
      if(locked){buttonIcon(pl,'lock','Ver cuándo se abre el mensaje',20);pl.onclick=()=>{st.textContent=`Este mensaje se abre el ${fmtDia(x.at)} a las ${fmtHora(x.at)}`};d.append(pl,bd);list.append(d);return}
      pl.onclick=async()=>{
        if(playing===x.id){player.pause();playing=null;voiceIcon(pl);return}
        list.querySelectorAll('.vz-m:not(.lock) .vz-play').forEach(b=>voiceIcon(b)); pl.textContent='…';
        try{const u=await GG.photo(x.g,x.mt||'audio/webm');player.src=u;playing=x.id;await player.play();voiceIcon(pl,true)}catch(e){voiceIcon(pl);st.textContent='No se pudo reproducir, intenta de nuevo'}
      };
      d.append(pl,bd);
      if(PV_MODE){list.append(d);return}
      const lk=x.lk||{}, oth=x.w==='yo'?'ella':'yo';
      if(x.w!==me){const h=document.createElement('button');h.className='lk';h.textContent=lk[me]?'❤️':'🤍';h.setAttribute('aria-label','Me gusta');
        h.onclick=()=>{const on=!(x.lk||{})[me];x.lk=Object.assign({},x.lk,{[me]:on?Date.now():0});x.u=Date.now();S.save();if(on){burst(6);avisar(`❤️ ${C.ella} le dio like a tu mensaje de voz`,'like')}};d.append(h)}
      else if(lk[oth]){const g=document.createElement('span');g.className='lk-got';g.textContent='❤️';d.append(g)}
      if(x.w!==me){const rb=document.createElement('button');rb.className='lk re';rb.textContent=(x.re&&x.re[me])||'😊';rb.setAttribute('aria-label','Reaccionar');rb.onclick=()=>REACT(rb,x,me,()=>S.save(),'mensaje de voz');d.append(rb)}
      else if(x.re&&x.re[oth]){const g=document.createElement('span');g.className='lk-got';g.textContent=x.re[oth];d.append(g)}
      if(x.w===me){const del=document.createElement('button');del.className='vz-x';buttonIcon(del,'trash','Borrar');
        del.onclick=()=>{confirmAction(del,'Borrar para los dos',()=>deleteSharedItem(S,x.id))};d.append(del)}
      list.append(d);
    });
    list.scrollTop=list.scrollHeight;
  }
  render(); pollVisible(()=>{if(S.all().some(x=>x.at&&x.at>Date.now()-70000&&x.at<=Date.now()))render()},60000);
  new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&!document.body.classList.contains('locked'))setTimeout(()=>{try{localStorage.setItem('voz-visto',String(Date.now()))}catch(_){}PEND.set('voz',null)},1500)}),{threshold:.3}).observe(list);
  {const w=$('vzWhen'),at=$('vzAt');w.onchange=()=>{at.hidden=w.value!=='f';if(w.value==='f'){const d=new Date(Date.now()+864e5);d.setMinutes(0);at.value=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)}}}
  function whenTs(){const v=$('vzWhen').value,d=new Date();
    if(v==='m8'){d.setDate(d.getDate()+1);d.setHours(8,0,0,0);return +d}
    if(v==='n'){d.setHours(22,0,0,0);return +d>Date.now()?+d:0}
    if(v==='f'){const t=new Date($('vzAt').value).getTime();return t>Date.now()?t:0}
    return 0}
  if(PV_MODE){btn.hidden=true;return}
  const notice=voiceRecordNotice();
  if(notice){btn.hidden=true;st.textContent=notice;return}
  let rec=null, chunks=[], t0=0, tick=null, blob=null, secs=0, stream=null;
  const MT=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>{try{return MediaRecorder.isTypeSupported(t)}catch(e){return false}})||'';
  function stop(){if(rec&&rec.state!=='inactive')rec.stop()}
  btn.onclick=async()=>{
    if(rec&&rec.state==='recording'){stop();return}
    st.textContent='';
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){st.textContent='Necesito permiso para usar el micrófono';return}
    chunks=[]; rec=new MediaRecorder(stream,MT?{mimeType:MT}:undefined);
    rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    rec.onstop=()=>{clearInterval(tick);stream.getTracks().forEach(t=>t.stop());secs=(Date.now()-t0)/1000;
      blob=new Blob(chunks,{type:(rec.mimeType||MT||'audio/webm').split(';')[0]});
      btn.classList.remove('rec');btn.textContent='Grabar otro';if(aud._bu){try{URL.revokeObjectURL(aud._bu)}catch(e){}}aud.src=aud._bu=URL.createObjectURL(blob);prev.hidden=false};
    rec.start(); t0=Date.now(); btn.classList.add('rec'); prev.hidden=true;
    const up=()=>{const s=(Date.now()-t0)/1000;btn.textContent='Detener ('+fmtT(s)+')';if(s>=60)stop()};up();tick=setInterval(up,250);
  };
  $('vzDel').onclick=()=>{blob=null;prev.hidden=true;aud.removeAttribute('src');btn.textContent='Grabar mensaje'};
  $('vzSend').onclick=async()=>{
    if(!blob)return; const sb=$('vzSend'); sb.disabled=true; st.textContent='Enviando…';
    try{const g=await GG.newPhoto(blob), at=whenTs();
      S.add(Object.assign({id:UID(),w:VIEWER(),g,mt:blob.type,d:Math.round(secs),a:Date.now(),u:Date.now()},at?{at}:{}));
      if(at)avisar(`🎙️ ${C.ella} te dejó un mensaje de voz que se abre el ${fmtDia(at)} a las ${fmtHora(at)} ⏰`,'voz');else avisar(`🎙️ ${C.ella} te mandó un mensaje de voz`,'voz');
      $('vzWhen').value='';$('vzAt').hidden=true;
      blob=null;prev.hidden=true;btn.textContent='Grabar mensaje';st.textContent='Enviado';burst(14)}
    catch(e){st.textContent='No se pudo enviar, intenta de nuevo'}
    sb.disabled=false;
  };
})();


function voiceRecordNotice(){
  if(!GG.on)return 'Los mensajes de voz necesitan el guardado compartido activado';
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return 'Este celular no deja grabar audio desde aquí';
  return '';
}

function voiceNotePlayer(note,localURL){
  const wrap=document.createElement('div');
  if(!note?.g&&!localURL)return wrap;
  const button=document.createElement('button'), status=document.createElement('span'), audio=new Audio();
  wrap.className='voice-note';wrap.pauseVoiceNote=()=>audio.pause();button.type='button';button.className='vz-play';
  status.setAttribute('role','status');
  const icon=()=>buttonIcon(button,audio.paused?'play':'pause',audio.paused?'Escuchar nota de voz':'Pausar nota de voz',20);
  icon();audio.onpause=audio.onended=icon;
  button.onclick=async()=>{
    if(!audio.paused){audio.pause();return}
    button.disabled=true;status.textContent='';
    try{
      if(!audio.src)audio.src=localURL||await GG.photo(note.g,note.mt||'audio/webm');
      if(wrap.isConnected)await audio.play();
    }catch(e){status.textContent='No se pudo reproducir, intenta de nuevo'}
    finally{button.disabled=false;icon()}
  };
  audio.onplay=()=>{
    icon();
    const observer=new MutationObserver(()=>{
      if(!wrap.isConnected)audio.pause();
    });
    observer.observe(document.body,{childList:true,subtree:true});
    const stop=()=>observer.disconnect();
    audio.addEventListener('pause',stop,{once:true});
  };
  wrap.append(button,status);
  return wrap;
}

function renderVoiceNote(anchor,note){
  const current=anchor.nextElementSibling;
  if(current?.classList.contains('voice-note')&&current.voiceRef===note)return;
  if(current?.classList.contains('voice-note'))current.remove();
  if(note?.g){
    const player=voiceNotePlayer(note);player.voiceRef=note;anchor.after(player);
  }
}

window.voiceNoteEditor=voiceNoteEditor;
voiceNoteEditor.hasPending=()=>!!voiceNoteEditor.pending?.size;
function voiceNoteEditor(note,change){
  const wrap=document.createElement('div');
  const allowed=()=>!PV_MODE&&VIEWER()==='yo';
  if(!allowed())return wrap;
  wrap.className='voice-note-editor';
  const pendingVoiceNotes=voiceNoteEditor.pending??=new Set();
  const button=(label)=>{
    const b=document.createElement('button');b.type='button';b.className='btn small alt';b.textContent=label;return b;
  };
  const record=button('Grabar nota de voz'), attach=button('Adjuntar nota'), remove=button('Borrar nota');
  const recordFace=()=>record.replaceChildren(...iconText('mic','Grabar nota de voz'));
  recordFace();
  const status=document.createElement('span'), playback=document.createElement('div');
  status.setAttribute('role','status');
  const notice=voiceRecordNotice();
  let current=note, blob, url, duration, recorder, busy=false, disposed=false, edited=false;
  wrap.voiceValue=previous=>edited?current:previous;
  wrap.voicePending=()=>busy||!!blob;
  wrap.refreshVoice=value=>{
    if(edited||current===value)return;
    current=value;
    remove.hidden=!blob&&!current?.g;
    playback.replaceChildren(voiceNotePlayer(current,url));
  };
  wrap.discardVoice=()=>{
    disposed=true;
    if(recorder?.state==='recording')recorder.stop();
    clearDraft();sync();
  };
  const guardedForms=new WeakSet();
  wrap.guardVoiceSubmit=form=>{
    if(guardedForms.has(form))return;
    guardedForms.add(form);
    form.addEventListener('submit',e=>{
      if(!form.contains(wrap)||!wrap.voicePending())return;
      e.preventDefault();e.stopImmediatePropagation();
      status.textContent=busy?'Espera a que termine de subir la nota de voz':'Adjunta o borra la grabación antes de guardar';
    },true);
  };
  function setNote(value){
    current=value;edited=true;change?.(value);
  }
  function sync(){
    const pendingBefore=!!pendingVoiceNotes.size;
    if(!disposed&&wrap.voicePending())pendingVoiceNotes.add(wrap);
    else pendingVoiceNotes.delete(wrap);
    if(pendingBefore!==!!pendingVoiceNotes.size)window.dispatchEvent(new Event('voice-note-pending'));
    if(disposed)return;
    record.hidden=!!notice;record.disabled=busy||!!blob;
    attach.hidden=!blob;attach.disabled=remove.disabled=busy;
    remove.hidden=!blob&&!current?.g;
    playback.replaceChildren(voiceNotePlayer(current,url));
  }
  function clearDraft(){
    if(url)URL.revokeObjectURL(url);
    blob=url=null;
  }
  remove.onclick=()=>{
    if(!allowed()||busy)return;
    if(blob)clearDraft();
    else setNote(null);
    status.textContent=notice;sync();
  };
  record.onclick=async()=>{
    if(!allowed()||!GG.on||disposed||voiceNoteEditor.publishing)return;
    if(recorder?.state==='recording'){recorder.stop();record.disabled=true;return}
    let stream, timer;
    const cleanup=()=>{
      clearTimeout(timer);
      stream?.getTracks().forEach(track=>track.stop());
      recorder=null;busy=false;recordFace();
    };
    busy=true;sync();status.textContent='';
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
    catch(e){
      cleanup();sync();
      status.textContent=e.name==='NotFoundError'?'Este celular no deja grabar audio desde aquí':'Necesito permiso para usar el micrófono';
      if(e.name==='NotFoundError')record.hidden=true;
      return;
    }
    if(!allowed()||disposed){cleanup();sync();return}
    try{
      const mt=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus']
        .find(type=>MediaRecorder.isTypeSupported(type));
      const rec=recorder=new MediaRecorder(stream,mt?{mimeType:mt}:undefined);
      const chunks=[], start=performance.now();
      let failed=false;
      rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
      rec.onerror=()=>{failed=true;cleanup();sync();status.textContent='No se pudo grabar la nota'};
      rec.onstop=()=>{
        cleanup();
        if(failed||!allowed()||disposed){sync();return}
        if(chunks.length){
          blob=new Blob(chunks,{type:(rec.mimeType||mt||'audio/webm').split(';')[0]});
          url=URL.createObjectURL(blob);
          duration=Math.min(120,Math.round((performance.now()-start)/1000));
          status.textContent='Escúchala antes de adjuntarla';
        }else status.textContent='No se pudo grabar la nota';
        sync();
      };
      rec.start();
      const stop=()=>{if(rec.state!=='inactive')rec.stop()};
      timer=setTimeout(stop,120000);
      record.textContent='Detener grabación';record.disabled=false;
    }catch(e){cleanup();sync();status.textContent='No se pudo grabar la nota'}
  };
  attach.onclick=async()=>{
    if(!allowed()||!GG.on||disposed||busy||!blob)return;
    busy=true;sync();status.textContent='Adjuntando nota…';
    try{
      const g=await GG.newPhoto(blob);
      if(!allowed()||disposed)return;
      const value={g,mt:blob.type,d:duration};clearDraft();setNote(value);
      status.textContent='Nota adjunta';
    }catch(e){status.textContent='No se pudo adjuntar, intenta de nuevo'}
    finally{busy=false;sync()}
  };
  status.textContent=notice;sync();
  wrap.append(record,playback,attach,remove,status);
  return wrap;
}
