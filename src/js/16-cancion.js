/* ====== Canción ====== */
document.getElementById('playSong').addEventListener('click',()=>{document.getElementById('vinyl').classList.add('playing');burst(12)});
function makeSongPlayer({box,lyrBox:lyr,title,sub,label,load,letra,shared=false}){
  const btn=box.querySelector('.sm-play'),bar=box.querySelector('.sm-bar'),fill=bar.firstElementChild;
  const tm=box.querySelector('.sm-time'),vin=box.querySelector('.vinyl');
  vin.querySelector('.label').textContent=label;
  box.querySelector('.song-title').textContent=title;
  box.querySelector('.song-artist').textContent=sub;
  box.hidden=false;
  const botones=h('div',{class:'sm-botones'});btn.replaceWith(botones);botones.append(btn);
  const IP='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg> Escuchar',IS='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="5.5" y="4.5" width="4.5" height="15" rx="1.2" fill="currentColor"/><rect x="14" y="4.5" width="4.5" height="15" rx="1.2" fill="currentColor"/></svg> Pausar';btn.innerHTML=IP;
  const au=new Audio(); au.preload='none'; let ready=false, first=true, pendingT=null, loading=false;
  /* los controles de la tarjeta y los de la ventana de la letra se pintan juntos */
  const btns=[btn],bars=[bar],fills=[fill],tms=[tm];
  function stop(){au.pause();pendingT=null}
  function play(){claimSongAudio(stop);return au.play()}
  au.addEventListener('playing',()=>{if(pendingT!=null){au.currentTime=pendingT;pendingT=null}});
  const mmss=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  const msg=t=>tms.forEach(x=>x.textContent=t);
  const paint=()=>{const d=au.duration||0,p=d?au.currentTime/d:0;fills.forEach(f=>f.style.transform='scaleX('+p+')');bars.forEach(b=>b.setAttribute('aria-valuenow',String(Math.round(p*100))));msg(d?mmss(au.currentTime)+' / '+mmss(d):'')};
  const state=()=>{const on=!au.paused;btns.forEach(b=>b.innerHTML=on?IS:IP);vin.classList.toggle('playing',on)};
  ['play','pause','ended'].forEach(e=>au.addEventListener(e,state));
  au.addEventListener('timeupdate',paint);au.addEventListener('loadedmetadata',paint);
  au.addEventListener('ended',()=>{au.currentTime=0;paint()});
  async function toggle(){
    if(loading)return;
    if(!au.paused){au.pause();return}
    claimSongAudio(stop);
    if(!ready){loading=true;btns.forEach(b=>{b.disabled=true;b.textContent='Cargando…'});msg('cargando la canción…');
      let u='';try{u=await load()}catch(e){}
      loading=false;btns.forEach(b=>{b.disabled=false;b.innerHTML=IP});
      if(!u){pendingT=null;msg('No se pudo cargar. Revisa tu internet e intenta otra vez.');return}
      au.src=u;ready=true}
    if(activeSongStop!==stop){paint();return}
    try{await play();if(first){first=false;try{burst(14)}catch(e){}}}
    catch(e){state();if(activeSongStop===stop)msg('No se pudo reproducir esta canción.')}
  }
  btn.addEventListener('click',toggle);
  const skip=d=>{if(!ready||!au.duration)return;au.currentTime=Math.min(au.duration,Math.max(0,au.currentTime+d));paint()};
  function bindBar(bar){
    const seek=x=>{if(!ready||!au.duration)return;const r=bar.getBoundingClientRect();au.currentTime=Math.min(1,Math.max(0,(x-r.left)/r.width))*au.duration;paint()};
    bar.addEventListener('pointerdown',e=>{seek(e.clientX);bar.setPointerCapture&&bar.setPointerCapture(e.pointerId)});
    bar.addEventListener('pointermove',e=>{if(e.buttons)seek(e.clientX)});
    bar.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){skip(5);e.preventDefault()}else if(e.key==='ArrowLeft'){skip(-5);e.preventDefault()}});
  }
  bindBar(bar);
  /* letra: si las líneas traen tiempo, se ilumina la que va sonando y la caja avanza sola; tocar una línea salta a ella */
  const L=parseLetra(letra); let dlg=null;
  if(L.some(x=>x.s)){
    /* ventana de la letra: arriba los controles (regresar, play/pausa, adelantar y la barra), abajo la letra que avanza sola */
    dlg=h('dialog',{class:'sm-dlg','aria-label':'Letra de '+title});
    const x=h('button',{class:'sm-x',type:'button','aria-label':'Cerrar la letra',html:icoSVG('x',20)});
    const dPlay=h('button',{class:'btn small sm-play',type:'button'});dPlay.innerHTML=IP;
    const back=h('button',{class:'btn small alt sm-skip',type:'button','aria-label':'Regresar 10 segundos'},'↺ 10');
    const fwd=h('button',{class:'btn small alt sm-skip',type:'button','aria-label':'Adelantar 10 segundos'},'10 ↻');
    const dFill=h('i'), dBar=h('div',{class:'sm-bar',role:'slider','aria-label':'Avance de la canción','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':'0',tabindex:'0'},dFill), dTm=h('span',{class:'sm-time'});
    dlg.append(h('div',{class:'sm-dhead'},
      h('div',{class:'sm-dtop'},h('div',{class:'sm-dtitle'},title),x),
      h('div',{class:'sm-dctl'},back,dPlay,fwd),dBar,dTm),lyr);
    document.body.append(dlg);
    btns.push(dPlay);bars.push(dBar);fills.push(dFill);tms.push(dTm);bindBar(dBar);
    dPlay.addEventListener('click',toggle);back.addEventListener('click',()=>skip(-10));fwd.addEventListener('click',()=>skip(10));
    const open=h('button',{class:'btn small alt sm-open',type:'button','aria-haspopup':'dialog'},'Ver letra');
    btn.after(open);
    open.addEventListener('click',()=>{lyr.hidden=false;paint();state();dlg.showModal();requestAnimationFrame(()=>follow(true))});
    x.addEventListener('click',()=>dlg.close());
    dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
    dlg.addEventListener('close',()=>open.focus());
    const timed=L.filter(x=>x.s&&x.t!=null), sync=shared?timed.length>0:timed.length>=Math.max(2,L.filter(x=>x.s).length*.6);
    lyr.classList.toggle('sync',sync);
    const rows=[];
    L.forEach(x=>{if(x.h){const h=document.createElement('h4');h.textContent=x.h.charAt(0)+x.h.slice(1).toLowerCase();lyr.append(h);return}
      const pp=document.createElement('p');pp.textContent=x.s;lyr.append(pp);if(sync&&x.t!=null){rows.push([x.t,pp]);
        pp.tabIndex=0;pp.setAttribute('role','button');
        const go=()=>{if(!ready){pendingT=x.t;toggle();return}au.currentTime=x.t;if(au.paused)play().catch(()=>{});paint();follow(true)};
        pp.addEventListener('click',go);pp.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})}});
    lyr.hidden=false;
    rows.sort((a,b)=>a[0]-b[0]);
    let cur=-1, userScroll=0;
    lyr.addEventListener('touchstart',()=>{userScroll=Date.now()},{passive:true});lyr.addEventListener('wheel',()=>{userScroll=Date.now()},{passive:true});
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function follow(force){
      if(!sync)return; const t=au.currentTime+.15; let i=-1;
      for(let k=0;k<rows.length;k++){if(rows[k][0]<=t)i=k;else break}
      if(i===cur&&!force)return;
      rows.forEach(([,el],k)=>{el.classList.toggle('on',k===i);el.classList.toggle('past',k<i)});cur=i;
      if(i>=0&&dlg.open&&(force||Date.now()-userScroll>4000)){const el=rows[i][1];lyr.scrollTo({top:el.offsetTop-lyr.clientHeight*.38,behavior:reduce?'auto':'smooth'})}
    }
    au.addEventListener('timeupdate',()=>follow(false));au.addEventListener('seeked',()=>follow(true));
    au.addEventListener('ended',()=>{cur=-1;rows.forEach(([,el])=>el.classList.remove('on','past'));lyr.scrollTo({top:0})});
  }
  return ()=>{stop();if(dlg){if(dlg.open)dlg.close();dlg.remove()}if(activeSongStop===stop)activeSongStop=null};
}
const songMia=document.getElementById('songMia');
const sharedSongCard=songMia.cloneNode(true);
sharedSongCard.removeAttribute('id');
sharedSongCard.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
(function(){
  const src=C.cancion&&C.cancion.mia;
  if(!src||!/^fotos\/[0-9a-f]+\.bin$/.test(src))return;
  if(!C.cancion.titulo)document.querySelector('#cancion .song').hidden=true;
  makeSongPlayer({box:songMia,lyrBox:document.getElementById('smLyr'),
    title:C.cancion.miaTitulo||'Para ti',
    sub:VIEWER()==='yo'?'la canción que le hiciste a '+C.ella:'una canción que te hice',
    label:document.getElementById('vinylLabel').textContent||'♥',
    load:()=>photoBlobURL(src,'audio/mpeg',60000),letra:C.cancion.letra});
})();
(function(){
  const list=document.getElementById('sharedSongList'), add=document.getElementById('sharedSongAdd');
  const empty=document.getElementById('sharedSongEmpty'), offline=document.getElementById('sharedSongOffline');
  const dialog=document.getElementById('songEditor'), form=document.getElementById('songForm');
  const {audio:file,title,artist,link,note,lyrics}=form.elements;
  const audioLabel=file.closest('label');
  const fields=form.querySelector('fieldset'), status=document.getElementById('songStatus');
  const cards=new Map(), limit=15*1024*1024, MAXN=60, canWrite=()=>!PV_MODE&&GG.on;
  let editId=null, localURL='', busy=false, opener=null;
  /* el audio de una canción quitada se queda en su gist: así una escritura vieja de otro celular nunca deja una canción sin audio */
  const S=SHARED('canciones.bin','s','canciones-cache',400,render,{readOnly:PV_MODE});
  const https=value=>{
    if(!/^https:\/\//i.test(value||''))return '';
    try{
      const url=new URL(value);
      return url.protocol==='https:'&&url.hostname&&!url.username&&!url.password?url.href:'';
    }catch(e){return ''}
  };
  // Las canciones son de los dos: cualquiera puede editarlas o quitarlas.
  const own=id=>S.all().find(it=>it.id===id&&!it.x);
  const sync=makeLetraSync(lyrics,()=>{
    if(editId){const it=own(editId);return it?.g?()=>GG.cancion(it.g,it.m):null}
    return localURL?()=>localURL:null;
  },()=>{}, {shared:true});
  document.getElementById('songSyncTools').append(...sync.elements);

  function render(){
    const items=S.all().filter(it=>!it.x).sort((a,b)=>b.a-a.a);
    const ids=new Set(items.map(it=>it.id));
    fotosSinRed.conservarCanciones([...items.map(it=>it.g),C.cancion?.mia].filter(Boolean).map(id=>'c:'+id));
    for(const [id,card] of cards){
      if(ids.has(id))continue;
      card.dispose();card.node.remove();cards.delete(id);
    }
    items.forEach((it,i)=>{
      const mine=true, editable=canWrite();
      let card=cards.get(it.id);
      if(!card||card.item.u!==it.u||card.mine!==mine||card.editable!==editable){
        const sub=it.ar||'';
        const box=it.g?sharedSongCard.cloneNode(true):h('div',{class:'song song-mia'},
          h('div',{class:'vinyl'},h('div',{class:'label'},document.getElementById('vinylLabel').textContent||'♥')),
          h('div',{class:'song-info'},h('div',{class:'song-title'},it.t),h('div',{class:'song-artist'},sub)));
        const node=h('div',null,box), info=box.querySelector('.song-info');
        const safeLink=https(it.url);
        if(it.n)info.append(h('p',{class:'song-note'},it.n));
        if(safeLink)info.append(h('a',{class:'btn small alt',href:safeLink,target:'_blank',rel:'noopener noreferrer',referrerpolicy:'no-referrer'},'Abrir enlace'));
        let dispose=()=>{};
        if(it.g){
          const lyr=h('div',{class:'sm-lyr',hidden:true,'aria-label':'Letra de '+it.t});
          node.append(lyr);
          dispose=makeSongPlayer({box,lyrBox:lyr,title:it.t,sub,
            label:document.getElementById('vinylLabel').textContent||'♥',
            load:()=>GG.cancion(it.g,it.m),letra:it.l,shared:true});
        }
        if(editable){
          const mas=h('button',{class:'song-mas',type:'button','aria-haspopup':'dialog',title:'Más opciones',
            onclick:()=>MENU_TARJETA(it.t,[['Editar',()=>open(it.id,mas),'editar'],['Quitar',()=>remove(it.id),'trash']])});
          buttonIcon(mas,'mas','Más opciones de '+it.t,24);
          box.append(mas);
        }
        if(card){card.dispose();card.node.replaceWith(node)}
        card={item:it,mine,editable,node,dispose};cards.set(it.id,card);
      }
      if(list.children[i]!==card.node)list.insertBefore(card.node,list.children[i]||null);
    });
    empty.hidden=items.length>0;
    offline.hidden=PV_MODE||GG.on;
    add.hidden=!canWrite();
  }

  /* Con wifi se bajan antes de tocarlas, de una en una. Con datos solo se guarda la que se escucha. */
  let bajando=false;
  async function adelantar(){
    if(bajando||PV_MODE||!GG.on||navigator.connection?.type!=='wifi'||navigator.connection.saveData)return;
    bajando=true;
    try{
      for(const {g} of S.all().filter(it=>!it.x&&it.g).sort((a,b)=>b.a-a.a)){
        if(document.hidden||document.body.classList.contains('locked')||navigator.connection.type!=='wifi')break;
        if(await fotosSinRed.tiene('c:'+g))continue;
        await fotosSinRed.save('c:'+g,await GG.bajarCancion(g));
        if(!await fotosSinRed.tiene('c:'+g))break; // sin espacio
      }
    }catch(e){}finally{bajando=false}
  }
  onSectionActive('cancion',activa=>{if(activa)void adelantar()});
  window.addEventListener('unlocked',()=>setTimeout(adelantar,8000));

  function open(id,button){
    if(!canWrite()||dialog.open)return;
    const it=id&&own(id);
    if(id&&!it)return;
    editId=id;opener=button;
    form.reset();
    audioLabel.hidden=!!it;
    artist.required=!it||!!it.ar;
    title.value=it?it.t:'';
    artist.value=it?.ar||'';
    link.value=it?.url||'';
    note.value=it?.n||'';
    lyrics.value=it?.l||'';
    status.textContent='';
    document.getElementById('songEditorTitle').textContent=it?'Editar canción':'Agregar canción';
    dialog.showModal();
    title.focus();
  }

  function remove(id){
    const it=canWrite()&&own(id);
    if(!it||!confirm('¿Quitar «'+it.t+'» de Nuestras canciones?'))return;
    S.all()[S.all().indexOf(it)]={...it,x:1,u:Math.max(Date.now(),it.u+1)};
    S.save();
    add.focus();
  }

  function clearAudio(){
    sync.reset();
    if(localURL){URL.revokeObjectURL(localURL);localURL=''}
  }

  add.onclick=e=>open(null,e.currentTarget);
  dialog.prepend(botonX(()=>dialog.close(),{id:'songCancel'}));
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('close',()=>{
    clearAudio();
    (opener&&opener.isConnected?opener:add).focus();
  });
  file.addEventListener('change',()=>{
    clearAudio();
    const blob=file.files[0];
    status.textContent='';
    if(!blob)return;
    if(!/^audio\//i.test(blob.type)||!blob.size||blob.size>limit){
      status.textContent='Elige un archivo de audio válido de máximo 15 MB.';
      file.value='';return;
    }
    localURL=URL.createObjectURL(blob);
    if(!title.value.trim())title.value=blob.name.replace(/\.[^.]+$/,'').slice(0,80);
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(busy||!canWrite())return;
    const t=title.value.trim(), l=lyrics.value, editing=!!editId, de=VIEWER();
    const ar=artist.value.trim(), rawLink=link.value.trim(), url=https(rawLink), n=note.value.trim();
    if(!t||t.length>80||(artist.required&&!ar)||ar.length>80||n.length>140||l.length>12000){
      status.textContent='Revisa el título, el artista y la nota.';return;
    }
    if(rawLink&&(!url||rawLink.length>2048)){status.textContent='Usa un enlace que empiece con https://.';return}
    const details={t,l,ar,url,n};
    if(editing){
      const it=own(editId);
      if(!it){status.textContent='Esta canción ya no está disponible para editar.';return}
      S.all()[S.all().indexOf(it)]={...it,...details,u:Math.max(Date.now(),it.u+1)};
      S.save();dialog.close();return;
    }
    const blob=file.files[0];
    if(blob&&!localURL){status.textContent='Elige un audio válido de máximo 15 MB.';return}
    if(S.all().filter(it=>!it.x).length>=MAXN){status.textContent='Ya tienen '+MAXN+' canciones. Quiten una para agregar otra.';return}
    let g;
    if(blob){
      busy=true;fields.disabled=true;sync.reset();status.textContent='Subiendo…';
      try{g=await GG.newPhoto(blob,700*1024)}
      catch(e){status.textContent='No se pudo subir el audio. Revisa tu conexión e intenta de nuevo.'}
      finally{busy=false;fields.disabled=false}
      if(!g)return;
    }
    const a=Date.now();
    S.add({id:'c'+UID(),...details,de,...(g?{g,m:blob.type}:{}),a,u:a});
    dialog.close();
    const other=de==='yo'?'ella':'yo';
    if(AV_VE('cancion',other))avisar('🎵 Agregó una canción','cancion');
    burst(14);
  });
  addEventListener('storage',e=>{if(e.key==='yo-soy'||e.key==='gh-token')render()});
  window.addEventListener('viewerchange',render);
  window.addEventListener('focus',render);
  render();
})();

