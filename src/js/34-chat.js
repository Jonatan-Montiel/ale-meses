/* ====== Nuestro chat ====== */
let indexChat=()=>[];
(function(){
  const sec=document.getElementById('chat'), conversation=document.getElementById('chatConversacion'), $=s=>conversation.querySelector(s);
  const shell=$('.ch-shell'), scroll=$('.ch-scroll'), list=$('.ch-messages'), status=$('.ch-status');
  const history=$('.ch-history button'), compose=$('.ch-compose'), input=$('textarea');
  const attach=$('.ch-plus'), send=$('.ch-send'), mic=$('.ch-mic'), camera=$('.ch-cam'), gallery=$('.ch-gal');
  const photoInput=$('.ch-photo-in'), fileInput=$('.ch-file-in');
  attach.innerHTML=icoSVG('masCirculo',24);mic.innerHTML=icoSVG('mic',24);
  camera.innerHTML=icoSVG('camara',20);gallery.innerHTML=icoSVG('galeria',24);
  const picker=$('.ch-attach'), replyBox=$('.ch-reply'), viewer=$('dialog'), photoView=$('dialog img');
  $('.ch-unavailable').hidden=GG.on;
  if(!GG.on)return;
  shell.hidden=false;
  const editable=!PV_MODE, name=w=>w==='yo'?C.yo:C.ella;
  const file=m=>'chat-'+m+'.bin', cache=m=>'chat-cache-'+m, pattern=/^\d{4}-(0[1-9]|1[0-2])$/;
  const month=t=>DK(MXD(t)).slice(0,7), months=new Map(), shown=new Set(), available=new Set();
  const uploads=new Map(), visibleUnread=new Map(), dirtyMonths=new Set(), reactionNames={'😂':'Risa','❤️':'Me encanta','😮':'Sorpresa','😢':'Tristeza','🙏':'Gracias','👍':'Me gusta'};
  const reactions=Object.keys(reactionNames);
  const limit=8*1024*1024, pendingKey=m=>'chat:'+file(m);
  const timeFormat=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const dayFormat=new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long'});
  const duration=value=>{
    const seconds=Math.max(0,Math.min(60,Math.round(Number(value)||0)));
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  };
  let reply=null, active=false, loading=true, fetching=false, paging=false, pullError=false, info='';
  let lastView='', lastBadge='', lastSeenWrite=-Infinity, seenTimer=null, syncTimer=null, writing=false;
  let recording=null, requestingMic=false, poll=null, refreshed=false;
  const audio=new Audio(), photoLoads=new WeakMap();
  const photos=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!active)continue;
      photos.unobserve(target);photoLoads.get(target)?.();
    }
  },{root:scroll,rootMargin:'120px'});
  let audioId=null, audioRequest=0, rows=new Map(), messages=new Map();
  attach.disabled=input.disabled=send.disabled=mic.disabled=camera.disabled=gallery.disabled=!editable;
  viewer.querySelector('button').onclick=()=>viewer.close();
  viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
  viewer.onclose=()=>photoView.removeAttribute('src');

  function element(tag,cls,value){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(value!=null)el.textContent=value;
    return el;
  }
  function button(value,label,action,cls){
    const el=element('button',cls,value); el.type='button'; el.onclick=action;
    if(value==='✕'||value==='▶')buttonIcon(el,value==='✕'?'x':'play',label);
    else if(label)el.setAttribute('aria-label',label);
    return el;
  }
  function mime(v){
    const t=String(v||'').split(';')[0].trim().toLowerCase();
    return /^(?:(?:image|audio)\/[a-z0-9.+-]{1,64}|video\/(?:mp4|webm|quicktime|3gpp)|application\/pdf|text\/plain)$/.test(t)?t:'application/octet-stream';
  }
  // Los videos viajan como archivo (k:'file') para que las versiones anteriores los sigan mostrando.
  function isVideo(x){
    return x?.k==='file'&&/^video\//.test(mime(x.mt));
  }
  function filename(v){
    return String(v||'').replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'_')
      .trim().replace(/^[. ]+|[. ]+$/g,'').slice(0,150)||'archivo';
  }
  function normalize(items){
    return (Array.isArray(items)?items:[]).filter(x=>x&&typeof x.id==='string'&&
      /^[a-z0-9:-]{1,80}$/i.test(x.id)&&['ella','yo'].includes(x.w)&&
      Number.isFinite(x.a)&&x.a>0&&x.a<8.64e15&&Number.isFinite(x.u)&&['t','img','voz','file'].includes(x.k));
  }
  function merge(local,remote){
    const receipts=new Map();
    for(const x of [...local,...remote]){
      if(!x.vi)continue;
      const v=receipts.get(x.id)||{};
      for(const w of ['yo','ella'])if(Number.isFinite(x.vi[w])&&x.vi[w]>=(v[w]||x.a))v[w]=x.vi[w];
      receipts.set(x.id,v);
    }
    return GG.merge(local,remote).map(x=>receipts.has(x.id)?{...x,vi:receipts.get(x.id)}:x);
  }
  function state(m){
    if(!months.has(m)){
      const saved=leerCacheLocal(cache(m))||{};
      const items=normalize(saved.m);
      const ids=new Set(items.map(x=>x.id));
      const pending=new Map((!editable||!Array.isArray(saved.pending)?[]:saved.pending)
        .filter(p=>p&&ids.has(p.id)).map(p=>[p.id,p]));
      months.set(m,{items,pending,failed:pending.size>0,pulled:false});
    }
    return months.get(m);
  }
  indexChat=()=>{
    const cached=new Set(months.keys());
    try{
      for(const key of Object.keys(localStorage)){
        if(key.startsWith('chat-cache-')&&pattern.test(key.slice(11)))cached.add(key.slice(11));
      }
    }catch(e){}
    return [...cached].flatMap(m=>{
      const {items}=state(m);
      return items.filter(x=>!x.x&&x.k==='t'&&typeof x.t==='string');
    });
  };
  function keep(m){
    if(!editable)return;
    const s=state(m);
    guardarCacheCifrada(cache(m),{m:s.items,pending:[...s.pending.values()]});
  }
  function showRecent(){
    const d=MXD(), recent=[DK(d).slice(0,7),DK(new Date(d.getFullYear(),d.getMonth()-1,1)).slice(0,7)];
    recent.forEach(m=>shown.add(m));
    return recent;
  }
  function earlier(){
    const first=[...shown].sort()[0];
    return [...available].filter(m=>m<first).sort().pop();
  }
  function badge(){
    const me=VIEWER();
    const n=[...shown].reduce((sum,m)=>sum+state(m).items.filter(x=>!x.x&&x.w!==me&&!(x.vi?.[me]>=x.a)).length,0);
    const key=me+':'+n;
    if(key===lastBadge)return;
    lastBadge=key;
    PEND.set('chat',{n,t:n===1?'💬 1 mensaje nuevo de '+name(me==='yo'?'ella':'yo'):'💬 '+n+' mensajes nuevos',go:()=>GOTO('chat')});
  }
  function statusLine(){
    const failed=[...months.values()].some(s=>s.failed&&s.pending.size)||[...uploads.values()].some(x=>x.failed);
    const sending=writing||[...months.values()].some(s=>s.pending.size)||uploads.size;
    const text=PV_MODE?'Vista previa: no se envía nada':navigator.onLine===false?
      (sending||failed?PENDIENTE_SIN_RED:''):
      failed?'No se pudo enviar ahorita, lo intento de nuevo en un momento':
      info||(loading?'Cargando mensajes…':pullError?'No se pudieron cargar los mensajes':sending?'Enviando…':'');
    status.hidden=!text;
    if(status.dataset.text===text&&status.dataset.retry===String(!!failed))return;
    status.dataset.text=text; status.dataset.retry=String(!!failed);
    status.textContent=text;
    if(failed)status.append(' ',button('Reintentar',null,()=>{
      for(const task of uploads.values())if(task.failed)upload(task);
      for(const [m,s] of months)if(s.failed&&s.pending.size)queue(m);
    }));
  }
  const summary=x=>x.x?'Mensaje borrado':x.k==='img'?'Foto':x.k==='voz'?'Nota de voz':
    isVideo(x)?'Video':x.k==='file'?''+filename(x.n):String(x.t||'');
  function attachmentUrl(x){
    if(!/^[a-f\d]{5,64}$/i.test(x.g||''))return Promise.reject(new Error('Adjunto inválido'));
    return GG.photo(x.g,x.k==='img'?'image/jpeg':mime(x.mt));
  }
  async function jump(id){
    while(!rows.has(id)&&earlier()){
      if(!await older())break;
    }
    const el=rows.get(id)?.firstElementChild;
    if(el){el.scrollIntoView({block:'nearest'});el.focus({preventScroll:true})}
    else{info='El mensaje citado no está disponible';statusLine()}
  }
  function quote(id){
    const original=messages.get(id);
    return button(original?name(original.w)+': '+summary(original):'Mensaje citado',null,()=>jump(id),'ch-quote');
  }
  function renderReply(){
    replyBox.hidden=!reply;
    if(reply)replyBox.replaceChildren(quote(reply),button('✕','Cancelar respuesta',()=>{reply=null;renderReply();input.focus()}));
    else replyBox.replaceChildren();
  }
  function chooseReply(x){reply=x.id;renderReply();input.focus()}
  async function play(x){
    const request=++audioRequest;
    if(audioId===x.id&&audio.src){
      try{if(audio.paused)await audio.play();else audio.pause()}catch(e){info='No se pudo reproducir, intenta de nuevo';statusLine()}
      paintAudio();return;
    }
    audio.pause();
    try{
      const url=await attachmentUrl(x);
      if(request!==audioRequest||!active)return;
      audioId=x.id; audio.src=url; await audio.play();
    }catch(e){info='No se pudo reproducir, intenta de nuevo';statusLine()}
    paintAudio();
  }
  function paintAudio(){
    for(const el of list.querySelectorAll('.ch-voice')){
      const selected=el.closest('.ch-row').dataset.id===audioId;
      const playing=selected&&!audio.paused&&!audio.ended, btn=el.querySelector('button');
      buttonIcon(btn,playing?'pause':'play',playing?'Pausar nota de voz':'Reproducir nota de voz');
      el.querySelector('progress').value=selected&&Number.isFinite(audio.duration)?audio.currentTime/audio.duration:0;
    }
  }
  ['timeupdate','play','pause','ended'].forEach(e=>audio.addEventListener(e,paintAudio));

  const actions=element('dialog','ch-actions');
  actions.setAttribute('aria-label','Opciones del mensaje');
  sec.append(actions);
  function edit(x,fields){
    if(!editable)return;
    const m=month(x.a), s=state(m), current=s.items.find(y=>y.id===x.id);
    if(!current||current.x)return;
    change(m,{...current,...fields,u:Math.max(Date.now(),current.u+1)});
  }
  function menu(x){
    if(!editable||x.x||uploads.has(x.id))return;
    const line=element('div','ch-menu'), close=()=>actions.close();
    line.append(button('Responder',null,()=>{close();chooseReply(x)}),
      button('Reaccionar',null,()=>{
        line.replaceChildren(...reactions.map(r=>button(r,'Reaccionar: '+reactionNames[r],()=>{
          const current=messages.get(x.id);
          close();
          if(current)edit(current,{re:{...current.re,[VIEWER()]:current.re?.[VIEWER()]===r?'':r}});
        })),button('Cancelar',null,close));
        line.firstElementChild.focus();
      }));
    if(x.k==='t')line.append(button('Copiar',null,async()=>{
      try{await navigator.clipboard.writeText(x.t);close()}catch(e){close();info='No se pudo copiar el mensaje';statusLine()}
    }));
    if(x.w===VIEWER())line.append(button('Borrar',null,()=>{
      line.replaceChildren(button('Borrar mensaje',null,()=>{close();edit(x,{x:1,t:'',re:{}})}),button('Cancelar',null,close));
      line.lastElementChild.focus();
    }));
    line.append(button('✕','Cerrar opciones',close));
    actions.replaceChildren(line);
    if(!actions.open)actions.showModal();
  }
  function gestures(bubble,x){
    if(!editable||x.x||uploads.has(x.id))return;
    let start=null, hold=null, suppress=false;
    const clear=()=>{clearTimeout(hold);hold=null;start=null};
    bubble.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      suppress=false;
      start={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};
      hold=setTimeout(()=>{clear();suppress=true;menu(x)},500);
    };
    bubble.onpointermove=e=>{
      if(!start)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.abs(dx)>10||Math.abs(dy)>10)clearTimeout(hold);
      if(start.touch&&dx>55&&Math.abs(dy)<36){clear();suppress=true;chooseReply(x)}
      else if(Math.abs(dy)>36||dx< -40)clear();
    };
    bubble.onpointerup=bubble.onpointercancel=bubble.onpointerleave=clear;
    bubble.addEventListener('click',e=>{if(suppress){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true);
    bubble.oncontextmenu=e=>{e.preventDefault();clear();menu(x)};
    bubble.onkeydown=e=>{
      if(e.target===bubble&&(e.key==='Enter'||e.key===' '||e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){e.preventDefault();menu(x)}
    };
  }
  function renderRow(x,joined,tail){
    const me=VIEWER(), mine=x.w===me, waiting=uploads.has(x.id)||state(month(x.a)).pending.has(x.id);
    const row=element('div','ch-row'+(mine?' mine':' theirs')+(joined?' join':'')+(tail?' tail':''));
    if(!mine&&tail){
      // Como Instagram: la foto chiquita va junto al último mensaje de cada grupo.
      const av=element('span','chat-avatar ch-av');av.setAttribute('aria-hidden','true');
      window.PERFIL_AVATAR?.(av,x.w);row.append(av);
    }
    row.dataset.id=x.id;
    const b=element('div','ch-bubble');
    b.tabIndex=0;
    if(editable&&!x.x&&!uploads.has(x.id)){b.setAttribute('aria-keyshortcuts','Enter Space Shift+F10');b.setAttribute('aria-label','Mensaje de '+name(x.w)+'. Presiona Enter para ver las opciones')}
    if(x.rp&&!x.x)b.append(quote(x.rp));
    if(x.x||x.k==='t'||!x.g){
      const body=element('div','ch-text');
      body.innerHTML=esc(summary(x));
      b.append(body);
    }else if(x.k==='img'){
      const img=element('img');img.alt='Foto de '+name(x.w);img.loading='lazy';
      const open=button('', 'Ampliar foto',async()=>{
        try{photoView.src=await attachmentUrl(x);if(active&&!viewer.open)viewer.showModal()}catch(e){info='No se pudo cargar la foto';statusLine()}
      },'ch-media');
      open.append(img);b.append(open);
      const placeholder=element('span','photo-status');
      paintPhotoStatus(placeholder);open.after(placeholder);open.hidden=true;
      photoLoads.set(placeholder,()=>{
        placeholder.remove();open.hidden=false;
        loadPhotoInto(img,()=>attachmentUrl(x),b);
      });
      photos.observe(placeholder);
    }else if(x.k==='voz'){
      const voice=element('div','ch-voice'), bar=element('progress');
      bar.max=1;bar.value=0;bar.setAttribute('aria-label','Progreso de reproducción');
      voice.append(button('▶','Reproducir nota de voz',()=>play(x)),bar,element('span',null,duration(x.dur)));
      b.append(voice);
    }else if(isVideo(x)){
      const kb=Math.round((+x.s||0)/1024), size=kb>1023?(kb/1024).toFixed(1)+' MB':kb+' KB';
      const play=button('', 'Reproducir video de '+name(x.w),async()=>{
        play.disabled=true;play.querySelector('small').textContent='Cargando…';
        try{
          const video=element('video');
          video.controls=true;video.playsInline=true;video.setAttribute('aria-label','Video de '+name(x.w));
          video.src=await attachmentUrl(x);
          play.replaceWith(video);video.play().catch(()=>{});
        }catch(e){play.disabled=false;play.querySelector('small').textContent='No se pudo cargar · toca para reintentar'}
      },'ch-video');
      play.innerHTML='<span aria-hidden="true">▶</span><small></small>';
      play.querySelector('small').textContent='Video · '+size;
      b.append(play);
    }else{
      const card=element('div','ch-file'), kb=Math.round((+x.s||0)/1024);
      card.append(element('span',null,summary(x)),element('small',null,kb>1023?(kb/1024).toFixed(1)+' MB':kb+' KB'),
        button('Descargar','Descargar '+filename(x.n),()=>download(x)));
      b.append(card);
    }
    const meta=element('div','ch-meta');meta.append(element('span','ch-tm',timeFormat.format(x.a)));
    if(mine){
      const seen=!waiting&&x.vi?.[me==='yo'?'ella':'yo']>=x.a;
      const check=element('span','ch-check'+(waiting?' sending':seen?' seen':''),seen?'✓✓':'✓');
      check.title=waiting?'Enviando':seen?'Visto':'Guardado'; check.setAttribute('aria-label',check.title);
      meta.append(check);
    }
    b.append(meta);
    const re=['ella','yo'].filter(w=>reactions.includes(x.re?.[w]));
    if(re.length&&!x.x){
      const label=re.map(w=>name(w)+': '+x.re[w]).join(', ');
      const el=editable?button(re.map(w=>x.re[w]).join(' '),label,()=>menu(x),'ch-re'):element('span','ch-re',label);
      b.append(el);
    }
    gestures(b,x);row.append(b);
    b.addEventListener('click',e=>{if(!e.target.closest('button,a,input,progress'))row.classList.toggle('show-t')});
    if(editable&&!x.x&&!uploads.has(x.id)){
      const more=button('','Más opciones',()=>menu(x),'ch-more');
      more.innerHTML=icoSVG('mas',17);row.append(more);
    }
    return row;
  }
  async function download(x){
    try{
      const n=filename(x.n), url=await attachmentUrl(x);
      const bridge=window.AndroidApp;
      if(bridge?.saveFile&&mime(x.mt)==='text/plain'){
        const blob=GG.attachmentText(url);
        if(blob){
          let value;
          try{value=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await blob.arrayBuffer())}catch(e){}
          if(value!==undefined&&bridge.saveFile(n,value)){info='Listo: se guardó en Descargas';statusLine();return}
        }
      }
      const a=element('a');a.href=url;a.download=n;sec.append(a);a.click();a.remove();
    }catch(e){info='No se pudo descargar el archivo';statusLine()}
  }
  let lastPreview=null;
  window.CHAT_PREVIEW=()=>lastPreview;
  function lastMessage(){
    let last=null;
    for(const {items} of months.values())for(const x of items){
      if(!x.x&&(!last||x.a>=last.a))last=x;
    }
    return last;
  }
  function updatePreview(){
    const last=lastMessage();
    const next=last?{a:last.a,w:last.w,text:summary(last)}:null;
    if(JSON.stringify(next)===JSON.stringify(lastPreview))return;
    lastPreview=next;
    window.dispatchEvent(new Event('chat-preview'));
  }
  function seenAgo(t){
    const m=Math.max(0,Math.round((Date.now()-t)/6e4));
    return m<1?'ahora':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':
      Math.floor(m/1440)===1?'ayer':'hace '+Math.floor(m/1440)+' días';
  }
  window.CHAT_PAINT_ROWS=()=>{lastView='';for(const row of rows.values())row._chatSignature='';paint()};
  function dayLabel(day){
    const today=MXD(), prev=new Date(today);prev.setDate(prev.getDate()-1);
    if(day===DK(today))return 'HOY';
    if(day===DK(prev))return 'AYER';
    const [y,m,d]=day.split('-').map(Number);
    return dayFormat.format(new Date(y,m-1,d));
  }
  function paint(mode){
    history.hidden=!earlier();history.disabled=paging;
    const all=[...shown].flatMap(m=>state(m).items);
    for(const {message} of uploads.values())if(!all.some(x=>x.id===message.id))all.push(message);
    all.sort((a,b)=>a.a-b.a||a.id.localeCompare(b.id));
    messages=new Map(all.map(x=>[x.id,x]));
    const sig=JSON.stringify([all,VIEWER(),DK(MXD()),loading,pullError,all.map(x=>uploads.has(x.id)||state(month(x.a)).pending.has(x.id))]);
    if(sig!==lastView||mode==='bottom'){
      const bottom=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<65;
      const focused=document.activeElement?.closest('.ch-row');
      const oldTop=scroll.scrollTop, oldHeight=scroll.scrollHeight, oldRows=rows;
      lastView=sig;rows=new Map();const nodes=[];
      let day='', previous=null;
      const groupEnd=(x,after)=>!after||after.w!==x.w||after.a-x.a>5*60e3||DK(MXD(after.a))!==DK(MXD(x.a));
      const me=VIEWER(), other=me==='yo'?'ella':'yo';
      let lastMine=null;
      for(const x of all)if(x.w===me&&!x.x)lastMine=x;
      const seenAt=lastMine&&!uploads.has(lastMine.id)&&lastMine.vi?.[other]>=lastMine.a?lastMine.vi[other]:0;
      for(const [i,x] of all.entries()){
        const tail=groupEnd(x,all[i+1]);
        const next=DK(MXD(x.a));
        if(next!==day||(previous&&x.a-previous.a>=60*60e3)){day=next;previous=null;nodes.push(element('div','ch-day',dayLabel(day)+' '+timeFormat.format(x.a)))}
        const joined=!!previous&&previous.w===x.w&&x.a-previous.a<=5*60e3;
        const signature=JSON.stringify([x,joined,tail,VIEWER(),uploads.has(x.id),state(month(x.a)).pending.has(x.id),x.rp?messages.get(x.rp):null]);
        const old=oldRows.get(x.id), row=old?._chatSignature===signature?old:renderRow(x,joined,tail);
        row._chatSignature=signature;
        rows.set(x.id,row);nodes.push(row);previous=x;
        if(x===lastMine&&seenAt)nodes.push(element('div','ch-visto','Visto '+seenAgo(seenAt)));
      }
      if(!nodes.length&&!loading&&!pullError)nodes.push(element('div','ch-empty','Escríbele algo bonito'));
      // Reutiliza burbujas intactas para conservar foco, imágenes y controles.
      let cursor=list.firstChild;
      for(const node of nodes){
        if(cursor===node)cursor=cursor.nextSibling;
        else list.insertBefore(node,cursor);
      }
      while(cursor){
        const next=cursor.nextSibling, thumbnail=cursor.querySelector('.ch-media + .photo-status');
        if(thumbnail)photos.unobserve(thumbnail);
        cursor.remove();cursor=next;
      }
      if(focused&&!focused.isConnected)rows.get(focused.dataset.id)?.firstElementChild.focus({preventScroll:true});
      if(mode==='older')scroll.scrollTop=oldTop+scroll.scrollHeight-oldHeight;
      else if(mode==='bottom'||(active&&bottom))scroll.scrollTop=scroll.scrollHeight;
      paintAudio();
      if(reply)renderReply();
    }
    updatePreview();badge();statusLine();look();
  }

  function change(m,x,notice){
    const s=state(m), old=s.pending.get(x.id);
    s.items=merge([x],s.items);
    s.pending.set(x.id,{id:x.id,notice:notice||old?.notice,seen:old?.seen||false});
    keep(m);queue(m);
  }
  function queue(m){
    if(!editable)return;
    dirtyMonths.add(m);
    clearTimeout(syncTimer);syncTimer=setTimeout(sync,0);
    statusLine();
  }
  async function sync(){
    if(writing||!editable)return;
    const now=Date.now();
    let delay=Infinity, selected=null;
    for(const m of dirtyMonths){
      const s=state(m);
      if(!s.pending.size){dirtyMonths.delete(m);continue}
      const wait=[...s.pending.values()].some(p=>p.seen)?lastSeenWrite+10000-now:0;
      if(wait<=0){selected=m;break}
      delay=Math.min(wait,delay);
    }
    if(!selected){if(Number.isFinite(delay))syncTimer=setTimeout(sync,delay);return}
    const m=selected,s=state(m);
    dirtyMonths.delete(m);writing=true;s.failed=false;statusLine();
    let sent;
    try{
      let checkedAndroid=[];
      const result=await GG.update(file(m),remote=>{
        const messages=normalize(remote?.m), replies=messages.filter(x=>x.id.startsWith('android:'));
        checkedAndroid=replies.filter(x=>{
          const pending=s.pending.get(x.id), local=s.items.find(item=>item.id===x.id);
          return pending&&sent?.get(x.id)!==pending&&!pending.seen&&local&&local.u===local.a&&local.u<=x.u;
        }).map(x=>[x.id,s.pending.get(x.id)]);
        sent=new Map(s.pending);
        for(const [id] of checkedAndroid)sent.delete(id);
        if(!sent.size){s.items=merge(s.items,replies);return;}
        if([...sent.values()].some(p=>p.seen))lastSeenWrite=Date.now();
        // Conserva lo leído si otra escritura lo desplaza antes del siguiente intento.
        s.items=merge(s.items,messages);
        return {m:s.items};
      },(written,remote)=>{
        const messages=normalize(remote?.m);
        if(GG.contains(written.m,messages,(x,y)=>['yo','ella'].every(w=>(y.vi?.[w]||0)>=(x.vi?.[w]||0))))return true;
        s.items=merge(s.items,messages);
        return false;
      });
      s.items=merge(normalize(result?.m),s.items);
      for(const [id,p] of checkedAndroid)if(s.pending.get(id)===p)s.pending.delete(id);
      const notices=[];
      for(const [id,p] of sent){
        const current=s.pending.get(id);
        if(current===p)s.pending.delete(id);
        else if(current&&p.notice)current.notice=undefined;
        if(p.notice&&s.items.find(x=>x.id===id&&!x.x))notices.push(p.notice);
      }
      available.add(m);GG.ok(pendingKey(m));keep(m);
      if(checkedAndroid.length||[...sent.keys()].some(id=>id.startsWith('android:')))importAndroidChatReplies(m);
      if(notices.length)try{avisar(`💬 ${VIEWER()==='yo'?C.yo:C.ella} te escribió en el chat`,'chat')}catch(e){}
      if(s.pending.size)queue(m);
    }catch(e){
      s.failed=true;
      GG.retry(pendingKey(m),()=>queue(m));
    }finally{writing=false;paint();clearTimeout(syncTimer);syncTimer=setTimeout(sync,0)}
  }
  function look(){
    if(!editable||!active||!isActive())return;
    const rect=scroll.getBoundingClientRect(), top=Math.max(rect.top,0), bottom=Math.min(rect.bottom,innerHeight);
    if(bottom<=top)return;
    const me=VIEWER();
    for(const [id,row] of rows){
      const x=messages.get(id);
      if(x.w===me||x.x||x.vi?.[me]>=x.a)continue;
      const bounds=row.getBoundingClientRect();
      if(Math.min(bottom,bounds.bottom)-Math.max(top,bounds.top)>=Math.min(bounds.height*.5,32)){
        visibleUnread.set(id,{m:month(x.a),me,at:Math.max(Date.now(),x.a)});
      }
    }
    if(visibleUnread.size&&!seenTimer)seenTimer=setTimeout(flushSeen,Math.max(250,lastSeenWrite+10000-Date.now()));
  }
  function flushSeen(){
    seenTimer=null;
    if(!active||!isActive()||!visibleUnread.size)return;
    if(writing){seenTimer=setTimeout(flushSeen,250);return}
    // Solo un archivo por tanda, incluso si la ventana muestra dos meses.
    const m=visibleUnread.values().next().value.m, s=state(m);
    let changed=false;
    for(const [id,seen] of visibleUnread){
      if(seen.m!==m)continue;
      visibleUnread.delete(id);
      const i=s.items.findIndex(x=>x.id===id), x=s.items[i];
      if(!x||x.x||x.w===seen.me||x.vi?.[seen.me]>=x.a)continue;
      // El visto se combina por persona y conserva la versión del contenido.
      s.items[i]={...x,vi:{...x.vi,[seen.me]:seen.at}};
      const pending=s.pending.get(id);
      s.pending.set(id,{...pending,id,seen:true});
      changed=true;
    }
    if(changed){keep(m);queue(m);paint()}
    if(visibleUnread.size&&!seenTimer)seenTimer=setTimeout(flushSeen,10000);
  }

  async function fetchMonth(m){
    const data=await GG.pull(file(m));
    const s=state(m), remote=normalize(data?.m);
    // Si otro teléfono escribió al mismo tiempo y su PATCH pisó el nuestro, lo que
    // falte (o esté más nuevo aquí) se vuelve a subir. El merge por id+u es idempotente.
    if(editable&&s.items.length){
      const rm=new Map(remote.map(x=>[x.id,x]));
      let lost=false;
      for(const x of s.items){const r=rm.get(x.id);if((!r||(x.u||0)>(r.u||0))&&!s.pending.has(x.id)){s.pending.set(x.id,{id:x.id,seen:false});lost=true}}
      if(lost)setTimeout(()=>queue(m),0);
    }
    s.items=merge(s.items,remote);s.pulled=true;
    if(data)available.add(m);
    keep(m);
  }
  async function refresh(includePrevious=false){
    if(fetching)return;
    const [current,previous]=showRecent();
    const wanted=includePrevious||!state(previous).pulled?[current,previous]:[current];
    fetching=true;refreshed=true;
    try{
      const results=await Promise.allSettled([
        GG.files().then(names=>{for(const n of names){
          const m=n.slice(5,-4);
          if(pattern.test(m)&&n===file(m))available.add(m);
        }}),
        ...wanted.map(fetchMonth)
      ]);
      pullError=results.some(r=>r.status==='rejected');
      // Una conversación inactiva puede tener su último mensaje fuera de los meses visibles.
      for(const m of [...available].sort().reverse()){
        const last=lastMessage();
        if(last&&m<=month(last.a))break;
        if(!state(m).pulled)try{await fetchMonth(m)}catch(e){break}
      }
    }finally{fetching=false;loading=false;paint()}
  }
  async function older(){
    const m=earlier();if(!m||paging)return false;
    paging=true;info='Cargando mensajes anteriores…';paint();
    try{
      try{await fetchMonth(m)}catch(e){if(!state(m).items.length)throw e}
      shown.add(m);info='';paint('older');return true;
    }catch(e){info='No se pudieron cargar los mensajes anteriores';return false}
    finally{paging=false;paint()}
  }
  history.onclick=older;

  function add(k,t,blob,extra={},noNotice=false){
    if(!editable||!GG.on)return;
    const a=extra.a??Date.now(), m=month(a), message={id:m+':'+UID(),w:VIEWER(),a,u:a,k,t,...extra};
    const rp='rp' in extra?extra.rp:reply;delete message.rp;if(rp)message.rp=rp;
    if(!('rp' in extra)){reply=null;renderReply()}shown.add(m);info='';
    if(blob){
      const task={message,blob,failed:false,busy:false};uploads.set(message.id,task);upload(task);
    }else change(m,message,noNotice?undefined:summary(message));
    paint('bottom');
  }
  const androidRetry='chat:android-replies';
  let androidImport=Promise.resolve();
  function canImportAndroid(){
    return editable&&!cacheCerrada&&!document.body.classList.contains('locked')&&AV_VE('chat',VIEWER());
  }
  function importAndroidChatReplies(writtenMonth){
    if(!canImportAndroid()||typeof window.AndroidApp?.chatReplies!=='function')return;
    androidImport=androidImport.then(()=>readAndroidChatReplies(writtenMonth)).catch(()=>{
      if(!cacheCerrada)GG.retry(androidRetry,importAndroidChatReplies);
    });
  }
  async function readAndroidChatReplies(writtenMonth){
    if(!canImportAndroid())return;
    const entries=Object.entries(JSON.parse(window.AndroidApp.chatReplies())), byMonth=new Map();
    for(const [id,encrypted] of entries){
      if(!/^android:[0-9a-f-]{36}$/.test(id)||typeof encrypted!=='string')continue;
      try{
        const {a,t,noNotice}=await decodeContent(bytesCache(encrypted));
        if(!Number.isFinite(a)||a<=0||a>=8.64e15||typeof t!=='string'||!t.trim()||t.length>1000)continue;
        const m=month(a);
        if(!byMonth.has(m))byMonth.set(m,[]);
        byMonth.get(m).push({id,a,t,noNotice});
      }catch(e){}
    }
    let unconfirmed=false;
    for(const [m,replies] of byMonth){
      const remote=normalize((await GG.pull(file(m),true))?.m);
      if(!canImportAndroid())return;
      const s=state(m), remoteIds=new Set(remote.map(x=>x.id));
      s.items=merge(s.items,remote);
      for(const x of replies.sort((a,b)=>a.a-b.a)){
        if(remoteIds.has(x.id)){
          window.AndroidApp.ackChatReply(x.id);
        }else if(m===writtenMonth){
          unconfirmed=true;
        }else if(s.pending.has(x.id)){
          queue(m);
        }else{
          const local=s.items.find(item=>item.id===x.id);
          if(local)change(m,local);
          else add('t',x.t,null,{id:x.id,a:x.a,rp:null},VIEWER()==='yo'&&x.noNotice===true);
        }
      }
      if(remote.length)available.add(m);
      keep(m);paint();
    }
    if(unconfirmed)GG.retry(androidRetry,importAndroidChatReplies);
    else GG.ok(androidRetry);
  }
  if(editable&&typeof window.AndroidApp?.chatReplies==='function'){
    window.importAndroidChatReplies=importAndroidChatReplies;
    window.addEventListener('unlocked',importAndroidChatReplies);
    setTimeout(importAndroidChatReplies,0);
  }
  async function upload(task){
    if(!editable||task.busy)return;
    task.busy=true;task.failed=false;statusLine();
    const x=task.message;
    try{
      if(x.k==='img'&&x.mt!=='image/jpeg'){
        const jpeg=await GG.shrink(task.blob,1600);
        if(!jpeg)throw new Error('Foto inválida');
        task.blob=jpeg;x.mt='image/jpeg';x.s=jpeg.size;
      }
      // El binario cifrado crece al convertirlo a base64. Cada parte queda debajo
      // del límite de lectura de raw_url, dentro del mismo gist del adjunto.
      x.g=await GG.newPhoto(task.blob,6*1024*1024);
      GG.ok('chat-upload:'+x.id);uploads.delete(x.id);
      change(month(x.a),x,summary(x));
    }catch(e){task.failed=true;if(!/^(401|403|404|413|422)$/.test(String(e&&e.message)))GG.retry('chat-upload:'+x.id,()=>upload(task));else{info='No se pudo subir el adjunto';statusLine()}}
    finally{task.busy=false;paint()}
  }
  function inputState(){
    input.style.height='auto';input.style.height=input.scrollHeight+2+'px';
    send.hidden=!input.value.trim()||!!recording;
    // Como Instagram: al escribir, los íconos de la derecha dejan lugar a «Enviar».
    mic.hidden=gallery.hidden=attach.hidden=!send.hidden;
  }
  input.oninput=inputState;
  compose.onsubmit=e=>{
    e.preventDefault();
    const t=input.value.trim();
    if(!t||!editable||recording)return;
    input.value='';inputState();add('t',t);
  };
  function togglePicker(open){
    picker.hidden=!open;
    attach.setAttribute('aria-expanded',String(open));
  }
  attach.onclick=()=>{if(editable)togglePicker(picker.hidden)};
  camera.onclick=gallery.onclick=()=>{if(editable){togglePicker(false);photoInput.click()}};
  picker.append(button('Foto o video',null,()=>{togglePicker(false);photoInput.click()}),
    button('Archivo',null,()=>{togglePicker(false);fileInput.click()}));
  for(const [picked,pickerInput] of [['img',photoInput],['file',fileInput]]){
    pickerInput.onchange=()=>{
      const f=pickerInput.files[0];pickerInput.value='';
      if(!editable||!f)return;
      // La cámara y la galería aceptan fotos y videos; el video se manda como archivo.
      const kind=picked==='img'&&/^video\//.test(f.type)?'file':picked;
      if(kind==='file'&&f.size>limit){
        info=/^video\//.test(f.type)?'El video supera 8 MB. Prueba uno más corto':'El archivo supera el límite de 8 MB';
        statusLine();return}
      const mt=kind==='img'?'':mime(f.type);
      const blob=kind==='img'?f:f.slice(0,f.size,mt);
      add(kind,'',blob,{mt,n:filename(f.name),s:f.size});
    };
  }

  const voicePreview=$('.ch-voice-preview'), [listenVoice,discardVoice,sendVoice]=voicePreview.querySelectorAll('button');
  const voiceAudio=new Audio();
  let voiceDraft=null;
  function clearVoiceDraft(){
    if(!voiceDraft)return;
    voiceAudio.pause();voiceAudio.removeAttribute('src');voiceAudio.load();
    URL.revokeObjectURL(voiceDraft.url);voiceDraft=null;voicePreview.hidden=true;
    listenVoice.textContent='Escuchar';mic.disabled=!editable;
  }
  voiceAudio.onended=()=>{listenVoice.textContent='Escuchar'};
  listenVoice.onclick=()=>{
    if(!voiceDraft)return;
    if(!voiceAudio.paused){voiceAudio.pause();listenVoice.textContent='Escuchar';return}
    const draft=voiceDraft;
    voiceAudio.play().then(()=>{if(voiceDraft===draft&&!voiceAudio.paused)listenVoice.textContent='Pausar'})
      .catch(()=>{if(voiceDraft===draft){info='No se pudo reproducir la nota';statusLine()}});
  };
  discardVoice.onclick=()=>{clearVoiceDraft();mic.focus()};
  sendVoice.onclick=()=>{
    if(!voiceDraft||!editable||!isActive())return;
    const {blob,dur,rp}=voiceDraft;clearVoiceDraft();
    add('voz','',blob,{mt:blob.type,s:blob.size,dur,rp:rp||null});
    if(reply&&reply===rp){reply=null;renderReply()}
  };
  let micGesture=null;
  function finishRecording(){
    if(recording?.rec.state==='recording')recording.rec.stop();
  }
  async function startRecording(gesture){
    if(!editable||requestingMic||recording||voiceDraft)return;
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
      info='Este celular no deja grabar audio desde aquí';statusLine();return;
    }
    requestingMic=true;let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!isActive()||gesture?.cancelled){stream.getTracks().forEach(track=>track.stop());return}
      const mt=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));
      const rec=new MediaRecorder(stream,mt?{mimeType:mt}:undefined), chunks=[], start=Date.now();
      const cleanup=()=>{
        clearTimeout(recording?.limit);stream.getTracks().forEach(track=>track.stop());
        recording=null;mic.innerHTML=icoSVG('mic',24);mic.setAttribute('aria-label','Grabar nota de voz');inputState();
      };
      let failed=false;
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      rec.onerror=()=>{failed=true;cleanup();info='No se pudo grabar la nota de voz';statusLine()};
      rec.onstop=()=>{
        if(failed)return;
        const type=mime(rec.mimeType||mt||'audio/webm'), blob=new Blob(chunks,{type});
        cleanup();
        if(blob.size>limit){info='La nota de voz supera el límite de 8 MB';statusLine();return}
        const elapsed=Date.now()-start;
        if(isActive()&&blob.size&&elapsed>=300){
          voiceDraft={blob,dur:Math.round(elapsed/1000),url:URL.createObjectURL(blob),rp:reply};
          voiceAudio.src=voiceDraft.url;voicePreview.hidden=false;
          listenVoice.focus({preventScroll:true});mic.disabled=true;
        }
      };
      rec.start();
      recording={rec,limit:setTimeout(finishRecording,60000)};
      mic.innerHTML=icoSVG('stop',20);mic.setAttribute('aria-label','Detener grabación');inputState();
      if(gesture?.released)finishRecording();
    }catch(e){
      stream?.getTracks().forEach(track=>track.stop());
      info='Necesito permiso para usar el micrófono';statusLine();
    }finally{requestingMic=false}
  }
  mic.onclick=()=>{
    if(micGesture?.held){micGesture=null;return}
    if(recording)finishRecording();else startRecording();
  };
  mic.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||recording||!editable)return;
    const gesture={held:false,released:false,cancelled:false};
    micGesture=gesture;mic.setPointerCapture(e.pointerId);
    gesture.timer=setTimeout(()=>{gesture.held=true;startRecording(gesture)},300);
  };
  mic.onpointerup=mic.onpointercancel=e=>{
    if(!micGesture)return;
    clearTimeout(micGesture.timer);micGesture.released=true;
    micGesture.cancelled=e.type==='pointercancel';
    if(micGesture.held)finishRecording();
  };
  mic.oncontextmenu=e=>e.preventDefault();

  function isActive(){
    return sec.dataset.chatView==='propio'&&!document.hidden&&!document.body.classList.contains('locked')&&
      !['tab-off','oculta','fuera'].some(k=>sec.classList.contains(k))&&
      !document.getElementById('hoyOv')?.classList.contains('open')&&conversation.getClientRects().length>0;
  }
  function checkActive(){
    const next=isActive();
    if(next===active)return;
    active=next;
    document.body.classList.toggle('chat-on',next);
    if(next){
      showRecent();
      paint('bottom');refresh(true);
      setTimeout(()=>{if(active)try{window.scrollTo({top:0,behavior:'instant'})}catch(e){}},350);
      poll=setInterval(()=>{
        if(!isActive())return;
        const rect=conversation.getBoundingClientRect();
        if(rect.bottom>0&&rect.top<innerHeight)refresh();
      },8000);
    }else{
      clearInterval(poll);clearTimeout(seenTimer);seenTimer=null;
      audioRequest++;audio.pause();voiceAudio.pause();listenVoice.textContent='Escuchar';finishRecording();
      if(viewer.open)viewer.close();
      if(actions.open)actions.close();
    }
  }
  showRecent();
  try{
    for(const k of Object.keys(localStorage)){
      if(!k.startsWith('chat-cache-'))continue;
      const m=k.slice(11);
      if(!pattern.test(m))continue;
      const s=state(m);if(s.items.length)available.add(m);
      if(editable&&s.pending.size){
        GG.pending(file(m),()=>queue(m),1800);
        if(localStorage.getItem('gg-pend:'+file(m))!=='1')setTimeout(()=>queue(m),1800);
      }
    }
  }catch(e){}
  paint();checkActive();
  const visibility=new MutationObserver(checkActive);
  for(const el of [sec,document.body,document.getElementById('hoyOv')])if(el)visibility.observe(el,{attributes:true,attributeFilter:['class','hidden','style','data-chat-view']});
  document.addEventListener('visibilitychange',checkActive);
  // Una lectura inicial alimenta la campana aunque el chat siga cerrado.
  if(editable)window.addEventListener('unlocked',()=>{if(!refreshed&&!document.hidden)refresh(true)},{once:true});
  window.addEventListener('online',()=>{
    importAndroidChatReplies();
    for(const [m,s] of months)if(s.pending.size)queue(m);
    for(const task of uploads.values())if(task.failed)upload(task);
    if(active)refresh(true);statusLine();
  });
  if(PV_MODE)window.addEventListener('unlocked',()=>refresh(true),{once:true});
  window.addEventListener('offline',statusLine);
  window.addEventListener('resize',()=>{checkActive();look()});
  window.addEventListener('scroll',look,{passive:true});
  scroll.addEventListener('scroll',look,{passive:true});
  list.addEventListener('load',()=>{if(active&&scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<260)scroll.scrollTop=scroll.scrollHeight;look()},true);
})();

