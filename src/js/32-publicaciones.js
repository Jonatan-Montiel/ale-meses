/* ====== Publicaciones del perfil ====== */
(function(){
  const changed=()=>window.dispatchEvent(new Event('publicaciones-cambio'));
  const maxPins=3;
  const pinOrder=(a,b)=>(b?.pin||0)-(a?.pin||0)||(a?.pin&&b?.pin?b.id.localeCompare(a.id):0);
  const pinned=items=>items.filter(record=>!record.x&&record.pin);
  function retain(items){
    // Si coinciden dos fijaciones desde distintos equipos, se conservan las tres más recientes.
    for(const record of pinned(items).sort(pinOrder).slice(maxPins)){
      record.pin=0;
      record.u=(+record.u||0)+1;
    }
    return items.sort((a,b)=>a.t-b.t);
  }
  const pendingPublications=new Map();
  const store=SHARED('publicaciones.bin','p','publicaciones-cache',10000,changed,{
    readOnly:PV_MODE,encryptedCache:true,retain,
    onSynced(records){
      for(const {id,u,x} of records){
        const pending=pendingPublications.get(id);
        if(!pending||x||u<pending.u)continue;
        pendingPublications.delete(id);
        pending.resolve();
      }
    }
  });
  const owns=post=>!post.record?.w||post.record.w===VIEWER();
  const postId=record=>record.id.startsWith('suelta:')?record.id.slice('suelta:'.length):record.id;
  const recordById=id=>store.all().find(record=>record.id===id&&!record.x);
  function recordsByMedia(){
    const byMedia=new Map();
    for(const record of store.all()){
      if(!Array.isArray(record.f))continue;
      for(const id of record.f){
        const previous=byMedia.get(id);
        if(!previous||record.t>previous.t||(record.t===previous.t&&record.id>previous.id))byMedia.set(id,record);
      }
    }
    return byMedia;
  }
  function publicaciones(view='fotos'){
    const byMedia=recordsByMedia(), seen=new Set(), result=[];
    const items=new Map(GAL.items.map(it=>[it.id,it]));
    for(const it of GAL.items){
      const record=byMedia.get(it.id);
      if(!record){if(view!=='archivo')result.push({id:it.id,media:[it]});continue}
      if(seen.has(record.id))continue;
      // Una publicación quitada vuelve a salir si sus fotos se restauraron después (desde el editor).
      const restored=record.x&&record.f.some(id=>items.has(id)&&(GAL.mediaU?.(id)||0)>(+record.u||0));
      if((record.x&&!restored)||(view!=='todas'&&Boolean(record.ar)!==(view==='archivo'))||
        (view==='archivo'&&!owns({record})))continue;
      const media=[...new Set(record.f)].filter(id=>byMedia.get(id)===record&&items.has(id)).map(id=>items.get(id));
      seen.add(record.id);
      result.push({id:postId(record),media,record:{...record}});
    }
    return view==='fotos'||view==='guardadas'?result.sort((a,b)=>pinOrder(a.record,b.record)):result;
  }
  const poster=it=>/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(it.portada||'')?it.portada:null;
  function cover(button,{media:[it,...rest],record}){
    const video=esVideoMomento(it), thumbnail=video?poster(it):null;
    if(video&&!thumbnail){
      const element=h('video',{preload:'metadata',playsinline:true,'aria-hidden':'true'});
      element.muted=true;
      button.append(element);
      alAcercarseFoto(button,async()=>{const src=await source(it);if(src&&element.isConnected)element.src=src});
    }else{
      // Mientras llega la foto se ve su miniatura borrosa.
      const previa=!thumbnail&&!it.src&&lowRes(record?.lq?.[it.id]);
      if(previa)button.style.background='center/cover '+cssUrl(previa);
      button.append(h('img',{src:thumbnail||it.src||null,alt:'',loading:'lazy',decoding:'async'}));
      if(!video&&repoPhotoStates.has(it.src))alAcercarseFoto(button,()=>loadRepoPhoto(it.src));
      else if(!video&&it.own&&!it.src)alAcercarseFoto(button,()=>GAL.loadPhoto?.(it.id));
    }
    if(rest.length||video)button.append(h('span',{class:'pub-portada-iconos','aria-hidden':'true',
      html:(rest.length?icoSVG('varias',20):'')+(video?icoSVG('video',20):'')}));
  }
  const mediaType=it=>esVideoMomento(it)?'Video':'Foto';
  const description=value=>value.trim().slice(0,2200);
  const writable=()=>!PV_MODE&&!cacheCerrada&&GG.on&&!document.body.classList.contains('locked');
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const frameRatio=ratio=>clamp(ratio,.75,1.91);
  const fixedRatio=r=>r==='c' ? 1 : r==='v' ? .75 : null;
  const defaultPosition=[50,30];
  function position(record,id){
    const xy=record?.e?.[id];
    return Array.isArray(xy)&&xy.length===2&&xy.every(n=>Number.isInteger(n)&&n>=0&&n<=100)?xy:defaultPosition;
  }
  const firstPhoto=entries=>entries.find(entry=>!entry.video);
  const firstDraftMedia=({entries})=>firstPhoto(entries)||entries[0];
  const mediaRatio=element=>element?.tagName==='VIDEO'?element.videoWidth/element.videoHeight:
    element?.naturalWidth/element?.naturalHeight;
  const objectPosition=([x,y])=>x+'% '+y+'%';
  const lowRes=value=>typeof value==='string'&&value.length<=2000&&
    /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(value)?value:null;
  async function tinyPhoto(file){
    try{
      const blob=await jpegFoto(file,24,.5);
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reader.onabort=reject;
        reader.readAsDataURL(blob);
      });
      return lowRes(data);
    }catch{return null}
  }
  async function restoreMedia(ids){
    if(!writable()||VIEWER()!=='yo')throw new Error('Abre la app como Jon con el guardado compartido activo.');
    const restored=new Set(ids);
    const includesRestored=post=>restored.has(postId(post))||
      (Array.isArray(post.f)&&post.f.some(id=>restored.has(id)));
    await GG.update('publicaciones.bin',remote=>{
      const records=remote?.p||[];
      let changed=false;
      for(const post of records){
        if(!post.x||!includesRestored(post))continue;
        post.x=0;post.u=Math.max(Date.now(),(+post.u||0)+1);
        changed=true;
      }
      if(changed)return {...remote,p:records};
    },(written,confirmed)=>GG.contains(written.p.filter(post=>includesRestored(post)&&!post.x),confirmed?.p,
      (_post,current)=>!current.x));
    await store.refresh(true);
  }
  function updatePost(post,fields){
    if(!writable()||!owns(post))return;
    const t=Date.now(), record=post.record&&recordById(post.record.id);
    if(post.record&&!record)return;
    if(record){
      Object.assign(record,fields,{u:Math.max(t,(+record.u||0)+1)});
      store.save();
    }else{
      const {id,media:[it]}=post;
      store.add({id:'suelta:'+id,f:[id],c:'',t:it.a||t,...fields,u:t});
    }
  }
  const composeSheet=h('dialog',{id:'pubRedactar',class:'pub-redactar','aria-labelledby':'pubRedactarTitulo'});
  const filePicker=document.getElementById('carFile'), filePickerHome=filePicker.parentElement;
  const composeTitle=h('h2',{id:'pubRedactarTitulo'});
  const closeCompose=h('button',{type:'button',class:'pub-nueva-icono','aria-label':'Cancelar',
    html:icoSVG('x'),onclick:()=>composeSheet.close()});
  const previous=h('button',{type:'button',class:'pub-nueva-icono','aria-label':'Volver al encuadre',
    html:icoSVG('atras'),onclick:()=>showComposeStep(false)});
  const next=h('button',{type:'button',class:'pub-nueva-siguiente',onclick:()=>showComposeStep(true)},'Siguiente');
  const composeHeader=h('header',{class:'pub-redactar-titulo'},closeCompose,previous,composeTitle,next);
  const mainPreview=h('div',{class:'pub-nueva-marco'});
  const toggleRatio=h('button',{type:'button',class:'pub-proporcion-alternar',html:icoSVG('expandir'),
    onclick:()=>setRatio(draft.r==='c'?'':'c')});
  const scene=h('div',{class:'pub-nueva-vista'},mainPreview,toggleRatio);
  const ratioButton=h('button',{type:'button',class:'pub-proporcion-abrir','aria-haspopup':'dialog',onclick:()=>{
    ratioOptions.elements.proporcion.value=draft.r||'o';
    ratioSheet.showModal();
    ratioOptions.querySelector('input:checked').focus();
  }},'Proporción');
  const addMedia=h('button',{type:'button',class:'pub-nueva-agregar','aria-label':'Agregar foto o video',
    html:icoSVG('plus',20),onclick:()=>filePicker.click()});
  const strip=h('div',{class:'pub-previas pub-nueva-tira',role:'group','aria-label':'Archivos seleccionados'});
  const mediaStep=h('div',{class:'pub-nueva-medios'},scene,h('div',{class:'pub-nueva-barra'},ratioButton),strip);
  const thumbs=h('div',{class:'pub-previas','aria-label':'Vista previa de los archivos'});
  const summary=h('div',{class:'pub-nueva-resumen'});
  const captionInput=h('textarea',{maxlength:2200,rows:4,placeholder:'Escribe una descripción…','aria-label':'Descripción'});
  const progress=h('div',{class:'pub-progreso',role:'status'});
  const cancel=h('button',{type:'button',class:'btn small alt',onclick:()=>composeSheet.close()},'Cancelar');
  const submit=h('button',{type:'submit',class:'btn small'});
  const detail=h('div',{class:'pub-redactar-detalle'},thumbs,
    h('div',{class:'pub-redactar-descripcion'},summary,captionInput),progress,
    h('div',{class:'pub-redactar-acciones'},cancel,submit));
  const form=h('form',null,composeHeader,mediaStep,detail);
  composeSheet.append(form);
  document.body.append(composeSheet);
  NAV_HISTORY.watchDialog(composeSheet);
  // Atrás en la descripción vuelve al encuadre sin perder el borrador, como la flecha del encabezado.
  NAV_HISTORY.overlay(composeSheet.id,()=>{},()=>{
    if(!composeSheet.open)return;
    if(draft&&!draft.postId&&!detail.hidden&&!submit.hidden){
      showComposeStep(false);
      queueMicrotask(()=>{if(composeSheet.open)NAV_HISTORY.open(composeSheet.id)});
    }else composeSheet.close();
  });
  let draft;
  function clearComposer(){
    const entries=draft?.entries||[];
    draft=null;
    if(filePicker.parentElement!==filePickerHome)filePickerHome.append(filePicker);
    mainPreview.replaceChildren();
    summary.replaceChildren();
    strip.replaceChildren();
    thumbs.replaceChildren();
    for(const {url} of entries)if(url)URL.revokeObjectURL(url);
  }
  composeSheet.addEventListener('close',()=>{if(!composeSheet.open)clearComposer()});
  composeSheet.addEventListener('cancel',e=>{if(cancel.disabled)e.preventDefault()});
  const ratioSheet=h('dialog',{id:'pubProporcion',class:'pub-redactar pub-proporcion','aria-labelledby':'pubProporcionTitulo'});
  const ratioOptions=h('form',{onsubmit:e=>{
    e.preventDefault();
    if(composeSheet.open&&draft&&!mediaStep.hidden)setRatio(ratioOptions.elements.proporcion.value.replace('o',''));
    ratioSheet.close();
  }},h('h2',{id:'pubProporcionTitulo'},'Proporción'),
  h('div',{class:'pub-proporcion-opciones',role:'radiogroup','aria-labelledby':'pubProporcionTitulo'},
    [['o','Original'],['v','Vertical'],['c','Cuadrado']].map(([value,label])=>h('label',null,
      h('input',{type:'radio',name:'proporcion',value}),
      h('span',{class:'pub-proporcion-opcion'},
        h('span',{class:'pub-proporcion-icono','aria-hidden':'true',html:value!=='o'?null:icoSVG('expandir',20)}),label)))),
  h('div',{class:'pub-redactar-acciones'},
    h('button',{type:'button',class:'btn small alt',onclick:()=>ratioSheet.close()},'Cancelar'),
    h('button',{type:'submit',class:'btn small'},'Listo')));
  ratioSheet.append(ratioOptions);
  document.body.append(ratioSheet);
  NAV_HISTORY.watchDialog(ratioSheet);
  const cropSheet=h('dialog',{id:'pubEncuadre',class:'pub-encuadre','aria-labelledby':'pubEncuadreTitulo'});
  const cropImage=h('img',{alt:'',draggable:'false'});
  const cropFrame=h('div',{class:'pub-encuadre-marco',role:'group',tabindex:0,'aria-label':'Encuadre de la foto',
    'aria-describedby':'pubEncuadreAyuda'},cropImage);
  const cropStatus=h('p',{role:'status',hidden:true});
  const cropDone=h('button',{type:'button',class:'btn small',onclick:()=>{
    if(crop&&writable()&&composeSheet.open&&draft===crop.draft)crop.entry.xy=crop.xy.map(Math.round);
    cropSheet.close();
  }},'Listo');
  cropSheet.append(h('h2',{id:'pubEncuadreTitulo'},'Ajustar encuadre'),
    h('p',{id:'pubEncuadreAyuda'},'Mueve la foto con el dedo o con las flechas del teclado.'),
    cropFrame,cropStatus,h('div',{class:'pub-redactar-acciones'},
      h('button',{type:'button',class:'btn small alt',onclick:()=>cropSheet.close()},'Cancelar'),cropDone));
  document.body.append(cropSheet);
  NAV_HISTORY.watchDialog(cropSheet);
  let crop;
  cropSheet.addEventListener('close',()=>{
    if(cropSheet.open)return;
    crop?.button.focus({preventScroll:true});
    cropImage.removeAttribute('src');
    crop=null;
  });
  async function openCrop(entry,button){
    if(!writable()||!composeSheet.open||cropSheet.open)return;
    const current=crop={draft,entry,button,xy:[...entry.xy]};
    cropDone.disabled=cropFrame.hidden=true;
    cropStatus.hidden=false;
    cropStatus.textContent='Cargando foto…';
    cropSheet.showModal();
    try{
      const ratio=fixedRatio(draft.r), first=firstPhoto(draft.entries);
      const photos=(ratio||first===entry)?[entry]:[first,entry];
      await Promise.all(photos.map(async photo=>{await photo.ready;await photo.preview.decode()}));
      if(!cropSheet.open||crop!==current)return;
      cropFrame.style.setProperty('--pub-proporcion',ratio||frameRatio(mediaRatio(first.preview)));
      cropImage.style.objectPosition=objectPosition(current.xy);
      cropImage.src=entry.preview.src;
      cropDone.disabled=cropFrame.hidden=false;
      cropStatus.hidden=true;
      cropFrame.focus();
    }catch{
      if(cropSheet.open&&crop===current)cropStatus.textContent='No se pudo cargar la foto.';
    }
  }
  function moveCrop(frame,image,target,dx,dy){
    const {width,height}=frame.getBoundingClientRect();
    const {naturalWidth,naturalHeight}=image;
    if(!naturalWidth||!naturalHeight||!width||!height)return;
    const scale=Math.max(width/naturalWidth,height/naturalHeight);
    const overflow=[naturalWidth*scale-width,naturalHeight*scale-height];
    if(!overflow.some(size=>size>.5))return;
    target.xy=target.xy.map((p,i)=>overflow[i]>.5?clamp(p-[dx,dy][i]*100/overflow[i],0,100):p);
    image.style.objectPosition=objectPosition(target.xy);
  }
  function cropControls(frame,getTarget){
    let drag;
    frame.addEventListener('pointerdown',e=>{
      const target=getTarget(), image=frame.firstElementChild;
      if(!target||drag||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,target,image};
      frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId||drag.target!==getTarget()||drag.image!==frame.firstElementChild)return;
      moveCrop(frame,drag.image,drag.target,e.clientX-drag.x,e.clientY-drag.y);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    frame.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null});
    frame.addEventListener('keydown',e=>{
      const target=getTarget(), move={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];
      if(!target||!move)return;
      e.preventDefault();
      moveCrop(frame,frame.firstElementChild,target,...move);
    });
  }
  cropControls(cropFrame,()=>cropDone.disabled?null:crop);
  cropControls(mainPreview,()=>draft?.selected?.video?null:draft?.selected);
  function previewMedia(video,src,thumbnail){
    if(!video||thumbnail)return h('img',{src:thumbnail||src,alt:'',decoding:'async',draggable:'false'});
    const preview=h('video',{src,preload:'metadata',playsinline:true,'aria-label':'Vista previa de video'});
    preview.muted=true;
    return preview;
  }
  function setRatio(r){
    draft.r=r;
    const first=firstDraftMedia(draft);
    form.style.setProperty('--pub-proporcion',fixedRatio(r)||frameRatio(mediaRatio(first?.preview)||.75));
    toggleRatio.setAttribute('aria-label',r==='c'?'Cambiar a proporción original':'Cambiar a proporción cuadrada');
  }
  function draftPreview(entry){
    const preview=previewMedia(entry.video,entry.url);
    preview.style.objectPosition=objectPosition(entry.xy);
    return preview;
  }
  function selectMedia(entry){
    draft.selected=entry;
    mainPreview.replaceChildren(...(entry?[draftPreview(entry)]:[]));
    const photo=!!entry&&!entry.video;
    mainPreview.classList.toggle('pub-nueva-arrastrar',photo);
    if(photo){
      mainPreview.tabIndex=0;
      mainPreview.setAttribute('role','group');
      mainPreview.setAttribute('aria-label','Encuadre de la foto. Muévela con el dedo o con las flechas del teclado.');
    }else{
      for(const attr of ['tabindex','role','aria-label'])mainPreview.removeAttribute(attr);
    }
    for(const [i,button] of [...strip.querySelectorAll('.pub-previa-elegir')].entries()){
      button.setAttribute('aria-pressed',String(draft.entries[i]===entry));
    }
  }
  function paintDraftMedia(){
    strip.replaceChildren(...draft.entries.map((entry,i)=>{
      const label=(entry.video?'video ':'foto ')+(i+1);
      const choose=h('button',{type:'button',class:'pub-previa-encuadre pub-previa-elegir',
        'aria-label':'Ver '+label,onclick:()=>selectMedia(entry)},entry.preview);
      const remove=h('button',{type:'button',class:'pub-previa-quitar','aria-label':'Quitar '+label,
        html:icoSVG('x',20),onclick:()=>{
          draft.entries.splice(i,1);
          if(draft.selected===entry)draft.selected=draft.entries[i]||draft.entries.at(-1);
          paintDraftMedia();
          URL.revokeObjectURL(entry.url);
          const removers=strip.querySelectorAll('.pub-previa-quitar');
          (removers[Math.min(i,removers.length-1)]||addMedia).focus();
        }});
      return h('div',null,choose,remove);
    }),addMedia);
    next.disabled=ratioButton.disabled=scene.hidden=!draft.entries.length;
    setRatio(draft.r);
    selectMedia(draft.selected);
  }
  function appendFiles(files){
    const current=draft;
    for(const file of files){
      const url=URL.createObjectURL(file), video=esVideoMomento({mt:file.type});
      const preview=previewMedia(video,url);
      const entry={file,url,video,preview,xy:defaultPosition};
      preview.addEventListener(video?'loadedmetadata':'load',()=>{
        if(draft===current&&entry===firstDraftMedia(current))setRatio(current.r);
      },{once:true});
      current.entries.push(entry);
    }
    current.selected??=current.entries[0];
    paintDraftMedia();
  }
  function showComposeStep(descriptionStep){
    if(descriptionStep&&!draft.entries.length)return;
    mediaStep.hidden=next.hidden=closeCompose.hidden=descriptionStep;
    detail.hidden=previous.hidden=!descriptionStep;
    summary.replaceChildren(...(descriptionStep?[draftPreview(firstDraftMedia(draft))]:[]));
    composeSheet.scrollTop=0;
    if(composeSheet.open)(descriptionStep?previous:next).focus({preventScroll:true});
  }
  function resetComposer(title,label,caption=''){
    clearComposer();
    composeTitle.textContent=title;
    submit.textContent=label;submit.hidden=false;submit.disabled=false;
    cancel.textContent='Cancelar';cancel.disabled=false;previous.disabled=false;
    captionInput.value=caption;captionInput.disabled=false;
    progress.replaceChildren();
  }
  function compose(files){
    if(!writable()||!files.length||document.getElementById('carAdd').disabled)return;
    if(composeSheet.open){
      if(!draft||mediaStep.hidden)return;
      appendFiles(files);
      addMedia.focus();
      return;
    }
    resetComposer('Nueva publicación','Compartir');
    composeSheet.classList.add('pub-nueva');
    draft={entries:[],r:''};
    thumbs.hidden=cancel.hidden=true;
    summary.hidden=false;
    showComposeStep(false);
    appendFiles(files);
    // El mismo selector debe quedar dentro del diálogo para que siga disponible mientras el resto de la página está inerte.
    form.append(filePicker);
    composeSheet.showModal();
  }
  function edit(post){
    if(!writable()||!owns(post)||composeSheet.open)return;
    const caption=post.record?.c||'';
    resetComposer('Editar publicación','Guardar',caption);
    composeSheet.classList.remove('pub-nueva');
    mediaStep.hidden=next.hidden=closeCompose.hidden=previous.hidden=summary.hidden=true;
    detail.hidden=thumbs.hidden=cancel.hidden=false;
    const entries=post.media.map((it,i)=>{
      const video=esVideoMomento(it), thumbnail=video?poster(it):null;
      const preview=previewMedia(video,post.elements[i].getAttribute('src'),thumbnail);
      const ready=!thumbnail&&!preview.hasAttribute('src')?loaders.get(post.slides[i])().then(src=>{
        if(src)preview.src=src;
      }):null;
      const xy=position(post.record,it.id);
      return {id:it.id,video,preview,ready,xy,original:xy};
    });
    draft={postId:post.id,entries,caption:description(caption),r:post.record?.r};
    thumbs.replaceChildren(...entries.map((entry,i)=>h('div',null,entry.video?entry.preview:
      h('button',{type:'button',class:'pub-previa-encuadre','aria-label':'Ajustar encuadre de foto '+(i+1),
        'aria-haspopup':'dialog',onclick:e=>void openCrop(entry,e.currentTarget)},entry.preview))));
    composeSheet.showModal();
    captionInput.focus();
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if(!draft||!writable()||detail.hidden||submit.disabled||submit.hidden)return;
    const c=description(captionInput.value), w=VIEWER();
    if(draft.postId){
      const post=posts.get(draft.postId);
      const fields={};
      if(c!==draft.caption)fields.c=c;
      const changed=draft.entries.filter(({video,xy,original})=>!video&&objectPosition(xy)!==objectPosition(original));
      if(changed.length){
        const record=post?.record&&recordById(post.record.id);
        fields.e={...record?.e,...Object.fromEntries(changed.map(({id,xy})=>[id,xy]))};
      }
      if(post&&Object.keys(fields).length)updatePost(post,fields);
      composeSheet.close();
      return;
    }
    const current=draft, files=current.entries.map(({file})=>file), ids=new Map(), miniatures=new Map();
    if(!files.length)return;
    const t=Date.now(), id=UID(), isOpen=()=>composeSheet.open&&draft===current;
    GAL.uploadPublication(files,{
      status:()=>isOpen()?progress:null,
      busy(value){
        if(!isOpen())return;
        cancel.hidden=false;cancel.disabled=value;cancel.textContent=value?'Cancelar':'Cerrar';
        previous.disabled=true;
        captionInput.disabled=true;submit.hidden=true;
      },
      uploaded(file,mediaId){
        ids.set(file,mediaId);
        if(!esVideoMomento({mt:file.type}))miniatures.set(file,tinyPhoto(file));
      },
      publish(){
        const f=files.filter(file=>ids.has(file)).map(file=>ids.get(file));
        if(!f.length)return;
        const thumbnails=files.filter(file=>miniatures.has(file));
        return Promise.all(thumbnails.map(file=>miniatures.get(file))).then(values=>{
          const record=store.all().find(it=>it.id===id);
          if(record?.x||record?.f.length===f.length)return;
          const e=Object.fromEntries(current.entries
            .filter(({file,video,xy})=>ids.has(file)&&!record?.f.includes(ids.get(file))&&!video&&xy!==defaultPosition)
            .map(({file,xy})=>[ids.get(file),xy.map(Math.round)]));
          const lq=Object.fromEntries(values.flatMap((value,i)=>value?[[ids.get(thumbnails[i]),value]]:[]));
          const fields={f,u:Math.max(Date.now(),(+record?.u||0)+1)};
          if(current.r)fields.r=current.r;
          if(Object.keys(e).length)fields.e={...record?.e,...e};
          if(Object.keys(lq).length)fields.lq={...lq,...record?.lq};
          const confirmed=new Promise(resolve=>pendingPublications.set(id,{u:fields.u,resolve}));
          if(record){Object.assign(record,fields);store.save()}
          else store.add({id,c,w,t,...fields});
          return confirmed;
        });
      },
      result:complete=>{if(complete&&isOpen())composeSheet.close()}
    });
  };
  window.PUBS={lista:publicaciones,recordsByMedia,recordById,cover,compose,mediaType,restoreMedia};

  const sheet=h('dialog',{id:'publicaciones',class:'pub','aria-labelledby':'pubTitulo'});
  const back=h('button',{type:'button',class:'pub-back','aria-label':'Volver al perfil',html:icoSVG('atras',20)});
  const list=h('div',{class:'pub-list'});
  const empty=h('p',{class:'perfil-vacio',role:'status',hidden:true});
  sheet.append(h('header',{class:'pub-head'},back,h('h2',{id:'pubTitulo'},'Publicaciones')),list,empty);
  document.body.append(sheet);
  NAV_HISTORY.watchDialog(sheet);
  back.onclick=()=>sheet.close();
  sheet.addEventListener('cancel',e=>{e.preventDefault();sheet.close()});
  new MutationObserver(()=>{
    if(!document.body.classList.contains('locked'))return;
    for(const dialog of [ratioSheet,cropSheet,composeSheet,sheet])if(dialog.open)dialog.close();
  })
    .observe(document.body,{attributes:true,attributeFilter:['class']});

  const posts=new Map();
  // Carga los medios al acercarse a la vista, también al deslizar dentro del carrusel.
  const loaders=new WeakMap();
  const near=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      near.unobserve(target);loaders.get(target)?.();
    }
  },{root:list,rootMargin:'600px 0px'});
  const visibleVideos=new Set(), videoSlides=new WeakMap();
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function playback(slide){
    const {post,element,index,paused}=videoSlides.get(slide);
    const visible=slide.isConnected&&sheet.open&&!document.hidden&&![coms,composeSheet,options,deletion,viewer].some(dialog=>dialog.open)&&
      visibleVideos.has(slide)&&post.active===index;
    if(visible&&!paused&&element.hasAttribute('src')){
      if(element.paused)element.play().catch(()=>{});
    }else element.pause();
  }
  const onScreen=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting,intersectionRatio} of entries){
      if(target.isConnected&&isIntersecting&&intersectionRatio>=.5)visibleVideos.add(target);
      else visibleVideos.delete(target);
      playback(target);
    }
  },{root:list,threshold:.5});
  function checkPlayback(){visibleVideos.forEach(playback)}
  document.addEventListener('visibilitychange',checkPlayback);
  const ago=t=>{
    const m=Math.max(0,Math.round((Date.now()-t)/6e4));
    if(m<1)return 'Ahora';
    if(m<60)return 'Hace '+m+' min';
    if(m<1440)return 'Hace '+Math.round(m/60)+' h';
    const d=Math.floor(m/1440);
    if(d<7)return d===1?'Hace 1 día':'Hace '+d+' días';
    return new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'long',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'});
  };
  async function source(it){
    if(esVideoMomento(it))return it.src||GG.media(it.id,it.mt);
    if(repoPhotoStates.has(it.src))return loadRepoPhoto(it.src);
    if(it.src)return it.src;
    return it.own?GAL.loadPhoto?.(it.id):'';
  }
  const SVG_HEART='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-8-4.9-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/></svg>';
  const SVG_HEART_ON='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M12 20.5s-8-4.9-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/></svg>';
  const SVG_TALK='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 1 1-3.1-6.6A8.4 8.4 0 0 1 20.5 12Z"/><path d="m20.5 20.5-2-4"/></svg>';
  const SVG_SEND='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 3 10.5l7.5 3L21 3Zm0 0-7.5 18-3-7.5"/></svg>';
  const SVG_SAVE='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h12v17l-6-4.6-6 4.6Z"/></svg>';
  const SVG_SAVE_ON='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M6 3.5h12v17l-6-4.6-6 4.6Z"/></svg>';

  const tapDelay=250;
  const point=e=>({x:e.clientX,y:e.clientY});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const doubleTap=(first,next)=>first&&next.t-first.t<=tapDelay&&distance(first,next)<=28;
  const photoReady=img=>img.complete&&img.naturalWidth>0;
  const myLike=(items,me)=>items.some(x=>x.k==='lk'&&x.on&&x.w===me);
  function likeFromMedia(post,slide){
    const F=window.FOTOCOM;
    if(!writable()||!F?.canWrite())return;
    if(!myLike(F.of(post.id),VIEWER()))F.like(post.id);
    const heart=slide.querySelector('.pub-corazon')||h('span',{class:'pub-corazon','aria-hidden':'true',html:SVG_HEART_ON});
    if(!heart.isConnected)slide.append(heart);
    heart.getAnimations().forEach(animation=>animation.cancel());
    heart.animate(reduceMotion.matches?[{opacity:1},{opacity:1}]:[
      {opacity:0,transform:'scale(.55)'},
      {opacity:1,transform:'scale(1.18)',offset:.24},
      {opacity:1,transform:'scale(1)',offset:.64},
      {opacity:0,transform:'scale(.95)'}
    ],{duration:700,easing:'ease-out'});
  }
  function feedGestures(post,track){
    let press, tap, timer;
    const clearTap=()=>{clearTimeout(timer);tap=null};
    track.addEventListener('pointerdown',e=>{
      const slide=e.target.closest('.pub-slide'), index=post.slides.indexOf(slide);
      if(!e.isPrimary||e.button!==0||e.target!==post.elements[index]){
        press=null;clearTap();return;
      }
      press={...point(e),id:e.pointerId,index,t:performance.now()};
    });
    track.addEventListener('pointermove',e=>{
      if(press?.id===e.pointerId&&distance(press,point(e))>10){press=null;clearTap()}
    });
    track.addEventListener('pointercancel',()=>{press=null;clearTap()});
    track.addEventListener('scroll',()=>{press=null;clearTap()},{passive:true});
    track.addEventListener('pointerup',e=>{
      if(press?.id!==e.pointerId)return;
      const start=press, next={...point(e),index:start.index,t:performance.now()};
      press=null;
      const {index}=next, element=post.elements[index];
      if(e.target!==element||next.t-start.t>350||distance(start,next)>10){clearTap();return}
      const isDouble=tap?.index===index&&doubleTap(tap,next);
      clearTap();
      if(isDouble){likeFromMedia(post,post.slides[index]);return}
      tap=next;
      timer=setTimeout(()=>{
        tap=null;
        if(element.tagName==='IMG')openViewer(post,index);
      },tapDelay);
    });
    track.addEventListener('click',e=>{
      // La activación por teclado o lector de pantalla no empieza con pointerdown.
      if(e.detail!==0||e.target.tagName!=='IMG'||e.target.getAttribute('role')!=='button')return;
      clearTap();
      openViewer(post,post.elements.indexOf(e.target));
    });
    track.addEventListener('keydown',e=>{
      if((e.key==='Enter'||e.key===' ')&&e.target.getAttribute('role')==='button'){
        e.preventDefault();e.target.click();
      }
    });
    return clearTap;
  }

  const viewer=h('dialog',{id:'pubVisor',class:'pub-visor',role:'dialog','aria-modal':'true','aria-label':'Visor de fotos'});
  const viewerImage=h('img',{draggable:'false',hidden:true});
  const viewerStage=h('div',{class:'pub-visor-escena'},viewerImage);
  const viewerStatus=h('p',{class:'pub-visor-estado',role:'status'});
  const viewerClose=h('button',{type:'button',class:'pub-visor-cerrar',autofocus:true,'aria-label':'Cerrar visor',
    html:icoSVG('x',24),onclick:closeViewer});
  const viewerPrev=h('button',{type:'button',class:'pub-visor-anterior','aria-label':'Foto anterior',
    html:icoSVG('atras',24),onclick:()=>stepViewer(-1)});
  const viewerNext=h('button',{type:'button',class:'pub-visor-siguiente','aria-label':'Siguiente foto',
    html:icoSVG('atras',24),onclick:()=>stepViewer(1)});
  viewer.append(viewerStage,viewerStatus,viewerClose,viewerPrev,viewerNext);
  document.body.append(viewer);
  NAV_HISTORY.watchDialog(viewer);
  NAV_HISTORY.overlay(viewer.id,()=>{},closeViewer);
  const viewerMovement=transicionVisor(viewer,viewerStage);
  let viewerExit;
  viewer.addEventListener('cancel',e=>{e.preventDefault();closeViewer()});
  let view, zoom=1, panX=0, panY=0, viewerPress, viewerTap;
  const pointers=new Map();
  function openViewer(post,index){
    const trigger=post.elements[index];
    if(!sheet.open||document.hidden||document.body.classList.contains('locked')||
      !trigger?.isConnected||post.active!==index||!photoReady(trigger)||
      [viewer,coms,composeSheet,options,deletion].some(dialog=>dialog.open))return;
    const photos=post.elements.flatMap((element,i)=>element.tagName==='IMG'?[i]:[]);
    const rect=puedeAnimar()?origenFoto(trigger):null;
    viewerMovement.limpiar();
    viewerExit=null;
    view={post,trigger,photos,index:photos.indexOf(index)};
    viewer.showModal();
    viewerClose.focus();
    void showViewerPhoto();
    viewerMovement.animar(viewerImage,rect);
  }
  function closeViewer(){
    if(!viewer.open)return;
    const index=view?.photos[view.index], origin=view?.post.elements[index];
    const rect=puedeAnimar()&&sheet.open&&view?.post.active===index&&
      origin?.src===viewerImage.src?origenFoto(origin):null;
    viewerExit=viewerMovement.animar(viewerImage,rect,true);
    viewer.close();
  }
  async function showViewerPhoto(){
    const current=view, {post,photos,index}=current, mediaIndex=photos[index];
    const origin=post.elements[mediaIndex];
    zoom=1;panX=panY=0;viewerTap=null;
    drawZoom();
    viewerImage.hidden=true;
    viewerImage.removeAttribute('src');
    viewerImage.alt='Foto '+(index+1)+' de '+photos.length;
    viewerStatus.textContent='Cargando foto…';
    viewerPrev.hidden=index===0;
    viewerNext.hidden=index===photos.length-1;
    const src=origin.getAttribute('src')||await loaders.get(post.slides[mediaIndex])();
    if(!viewer.open||view!==current||current.index!==index)return;
    viewerStatus.textContent=src?viewerImage.alt:'No se pudo cargar la foto.';
    if(src){viewerImage.src=src;viewerImage.hidden=false}
  }
  function stepViewer(step){
    if(!view)return; // el visor se está cerrando
    const focused=document.activeElement;
    const index=view.index+step;
    if(index<0||index>=view.photos.length)return;
    view.index=index;
    void showViewerPhoto();
    if((focused===viewerPrev&&viewerPrev.hidden)||(focused===viewerNext&&viewerNext.hidden))viewerClose.focus();
  }
  function drawZoom(){
    const {clientWidth:w,clientHeight:h}=viewerStage;
    const {naturalWidth, naturalHeight}=viewerImage;
    const scale=Math.min(w/naturalWidth,h/naturalHeight)||0;
    const limitX=naturalWidth?Math.max(0,(naturalWidth*scale*zoom-w)/2):0;
    const limitY=naturalHeight?Math.max(0,(naturalHeight*scale*zoom-h)/2):0;
    panX=clamp(panX,-limitX,limitX);panY=clamp(panY,-limitY,limitY);
    viewerImage.style.transform=`translate(${panX}px,${panY}px) scale(${zoom})`;
  }
  const middle=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  function zoomAt(next,from,to=from){
    const {left,top,width,height}=viewerStage.getBoundingClientRect();
    const x=left+width/2, y=top+height/2, ratio=next/zoom;
    panX=to.x-x-(from.x-x-panX)*ratio;
    panY=to.y-y-(from.y-y-panY)*ratio;
    zoom=next;
    drawZoom();
  }
  viewerStage.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    viewerStage.setPointerCapture(e.pointerId);
    const p=point(e);
    if(!pointers.size)viewerPress={...p,t:performance.now(),moved:false};
    else viewerPress=viewerTap=null;
    pointers.set(e.pointerId,p);
  });
  viewerStage.addEventListener('pointermove',e=>{
    const previous=pointers.get(e.pointerId);
    if(!previous)return;
    const p=point(e), before=[...pointers.values()];
    pointers.set(e.pointerId,p);
    if(pointers.size===2){
      const after=[...pointers.values()];
      const ratio=distance(...after)/Math.max(1,distance(...before));
      zoomAt(clamp(zoom*ratio,1,4),middle(before),middle(after));
    }else{
      if(viewerPress&&distance(viewerPress,p)>10)viewerPress.moved=true;
      if(zoom>1){panX+=p.x-previous.x;panY+=p.y-previous.y;drawZoom()}
    }
  });
  viewerStage.addEventListener('pointerup',e=>{
    if(!pointers.delete(e.pointerId)||!viewerPress)return;
    const start=viewerPress, next={...point(e),t:performance.now()};
    viewerPress=null;
    const dx=next.x-start.x, dy=next.y-start.y;
    if(zoom===1&&Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)){
      viewerTap=null;stepViewer(dx<0?1:-1);
    }else if(!start.moved&&distance(start,next)<=10&&next.t-start.t<=350){
      if(doubleTap(viewerTap,next)){zoomAt(zoom>1?1:2,next);viewerTap=null}
      else viewerTap=next;
    }else viewerTap=null;
  });
  viewerStage.addEventListener('lostpointercapture',e=>{
    if(pointers.delete(e.pointerId))viewerPress=viewerTap=null;
  });
  viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();stepViewer(e.key==='ArrowLeft'?-1:1);
    }else if(e.key==='+'||e.key==='-'||e.key==='0'){
      e.preventDefault();
      zoom=e.key==='+'?clamp(zoom*2,1,4):e.key==='-'?Math.max(1,zoom/2):1;
      drawZoom();
    }
  });
  viewerImage.addEventListener('load',drawZoom);
  viewerImage.addEventListener('error',()=>{viewerImage.hidden=true;viewerStatus.textContent='No se pudo cargar la foto.'});
  window.addEventListener('resize',()=>{if(viewer.open)drawZoom()});
  viewer.addEventListener('close',()=>{
    if(viewer.open)return;
    const trigger=view?.trigger;
    if(sheet.open)(trigger?.isConnected&&!trigger.closest('[inert]')?trigger:back).focus({preventScroll:true});
    view=viewerPress=viewerTap=null;
    pointers.clear();
    const limpiar=()=>{
      viewerMovement.limpiar();
      viewerImage.removeAttribute('src');
      viewerExit=null;
    };
    if(viewerExit&&viewerExit.playState!=='finished')viewerExit.onfinish=limpiar;else limpiar();
  });

  /* Guardadas: privadas de quien mira y solo en este celular, como «Guardado» en Instagram. */
  const savedKey=()=>'pub-guardadas:'+VIEWER();
  const savedIds=()=>{try{const v=JSON.parse(localStorage.getItem(savedKey())||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return []}};
  window.PUB_GUARDADAS={
    has:id=>savedIds().includes(id),
    toggle(id){
      if(PV_MODE)return;
      const ids=savedIds(), i=ids.indexOf(id);
      if(i>=0)ids.splice(i,1);else ids.unshift(id);
      try{localStorage.setItem(savedKey(),JSON.stringify(ids.slice(0,500)))}catch{}
      window.dispatchEvent(new Event('pub-guardadas'));
    }
  };
  // Comparte la foto tal como se ve (se dibuja en un lienzo para mandarla como JPEG).
  async function sharePhoto(img){
    if(!img.complete||!img.naturalWidth||!window.SHARE)return;
    const max=2048, k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const cv=document.createElement('canvas');cv.width=Math.round(img.naturalWidth*k);cv.height=Math.round(img.naturalHeight*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    const blob=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',.92));
    if(blob)SHARE.blob(blob,'');
  }
  function shareableVideo(it){
    const blob=GG.videoBlob(it.id);
    if(!blob)return;
    try{
      const file=new File([blob],'nuestro-lugar.'+(blob.type.split('/')[1]||'mp4'),{type:blob.type});
      if(navigator.canShare?.({files:[file]})===true)return file;
    }catch(e){}
  }
  async function sharePost(post){
    if(PV_MODE)return;
    const it=post.media[post.active];
    if(!esVideoMomento(it))return sharePhoto(post.elements[post.active]);
    const file=shareableVideo(it);
    if(file)try{await navigator.share({files:[file]})}catch(e){}
  }
  const options=h('dialog',{id:'pubOpciones',class:'pub-opciones','aria-label':'Opciones de la publicación'});
  const handle=h('div',{class:'pub-opciones-asa','aria-hidden':'true'},h('div',{class:'pub-coms-barra'}));
  const quick=h('div',{class:'pub-opciones-rapidas'});
  const ownerOptions=h('div',{class:'pub-opciones-lista'});
  const notice=h('p',{class:'pub-opciones-aviso',role:'status'});
  options.append(handle,quick,ownerOptions,notice);
  const deletion=h('dialog',{id:'pubEliminar',class:'confirm-action pub-eliminar','aria-labelledby':'pubEliminarTitulo',
    'aria-describedby':'pubEliminarDetalle'});
  const deletionDetail=h('p',{id:'pubEliminarDetalle',role:'status'});
  const deleteButton=h('button',{type:'button',class:'btn small'},'Eliminar');
  deletion.append(h('p',{id:'pubEliminarTitulo'},h('strong',null,'¿Eliminar esta publicación?')),deletionDetail,
    h('div',{class:'confirm-actions'},
      h('button',{type:'button',class:'btn small alt',autofocus:true,onclick:()=>deletion.close()},'Cancelar'),deleteButton));
  for(const dialog of [options,deletion]){
    document.body.append(dialog);
    NAV_HISTORY.watchDialog(dialog);
    dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close()});
  }
  options.addEventListener('click',e=>{
    if(e.target!==options)return;
    const {left,right,top,bottom}=options.getBoundingClientRect();
    if(e.clientX<left||e.clientX>=right||e.clientY<top||e.clientY>=bottom)options.close();
  });
  let pullStart;
  handle.addEventListener('pointerdown',e=>{
    pullStart=e.clientY;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointerup',e=>{
    if(e.clientY-pullStart>=40)options.close();
    pullStart=null;
  });
  handle.addEventListener('pointercancel',()=>{pullStart=null});
  let optionsId, optionShare;
  function openOptions(post){
    optionsId=post.id;
    const {id,record}=post, saved=PUB_GUARDADAS.has(id);
    const button=(label,icon,onclick,attrs)=>h('button',{type:'button',onclick,...attrs},
      h('span',{class:'pub-opcion-icono',html:icon}),h('span',null,label));
    optionShare=button('Compartir',SVG_SEND,()=>{
      options.close();
      void sharePost(post);
    },{disabled:PV_MODE,hidden:!canSharePost(post)});
    quick.replaceChildren(
      button(saved?'Quitar de guardados':'Guardar',saved?SVG_SAVE_ON:SVG_SAVE,()=>{
        options.close();
        PUB_GUARDADAS.toggle(id);
      },{disabled:PV_MODE}),
      optionShare);
    ownerOptions.replaceChildren();
    notice.textContent='';
    if(writable()&&owns(post)){
      const item=(label,icon,act,attrs)=>button(label,icoSVG(icon,24),()=>{
        const current=posts.get(id);
        if(!current||!writable()||!owns(current))return options.close();
        act(current);
      },attrs);
      const flag=(label,icon,key)=>item(label,icon,current=>{
        options.close();
        const enabled=Boolean(record?.[key]);
        if(Boolean(current.record?.[key])===enabled)updatePost(current,{[key]:enabled?0:1});
      });
      const nextDialog=show=>{
        options.close();
        // El editor o la confirmación toma el lugar del menú en el historial.
        NAV_HISTORY.close(options.id,true);
        show();
      };
      ownerOptions.append(
        flag(record?.ar?'Mostrar en el perfil':'Archivar',record?.ar?'cuadricula':'archivo','ar'),
        flag(record?.hl?'Mostrar recuento de Me gusta':'Ocultar recuento de Me gusta',record?.hl?'ojo':'ojoOff','hl'),
        flag(record?.nc?'Activar comentarios':'Desactivar comentarios',record?.nc?'burbuja':'burbujaOff','nc'),
        item('Editar','editar',current=>nextDialog(()=>edit(current))),
        item(record?.pin?'Dejar de fijar':'Fijar en la cuadrícula principal','chincheta',current=>{
          if(Boolean(current.record?.pin)!==Boolean(record?.pin))return options.close();
          const pins=pinned(store.all());
          if(!current.record?.pin&&pins.length>=maxPins){
            notice.textContent='Solo puedes fijar 3 publicaciones';
            return;
          }
          const pin=current.record?.pin?0:Math.max(Date.now(),...pins.map(it=>it.pin+1));
          options.close();
          updatePost(current,{pin});
        }),
        item('Eliminar','trash',current=>nextDialog(()=>confirmDeletion(current)),{class:'pub-peligro'}));
    }
    options.showModal();
  }
  function confirmDeletion(post){
    if(deleteButton.disabled)return;
    let ids=post.media.map(it=>it.id);
    deletionDetail.textContent='Se borrarán sus '+ids.length+' fotos y videos para los dos.';
    deleteButton.onclick=async()=>{
      const current=posts.get(post.id);
      if(!current||!writable()||!owns(current))return;
      if(current.media.length!==ids.length||!current.media.every((it,i)=>it.id===ids[i]))return;
      deleteButton.disabled=true;
      deletionDetail.textContent='Eliminando…';
      const results=await Promise.allSettled(ids.map(id=>GAL.remove(id)));
      deleteButton.disabled=false;
      const remaining=publicaciones('todas').find(it=>it.id===current.id);
      if(results.every(result=>result.status==='fulfilled'&&result.value)&&!remaining){
        updatePost(current,{x:1,lq:{}});
        if(deletion.open)deletion.close();
        return;
      }
      const error='No se pudo eliminar ahorita, intenta de nuevo';
      ids=remaining?.media.map(it=>it.id)||[];
      if(deletion.open)deletionDetail.textContent=error;
      else if(sheet.open)sheet.append(appToast(error));
      else appToast(error);
    };
    deletion.showModal();
  }
  const commentsOf=id=>(window.FOTOCOM?.of(id)||[]).filter(x=>x.k==='c').sort((a,b)=>a.a-b.a);

  /* Hoja de comentarios, como la de Instagram: sube desde abajo, sin comentarios muestra «Inicia la conversación». */
  const coms=h('dialog',{id:'pubComentarios',class:'pub-coms','aria-labelledby':'pubComTitulo'});
  const comList=h('div',{class:'pub-coms-list'});
  const comIn=h('input',{class:'pub-coms-in',maxlength:'140',placeholder:'Agrega un comentario…','aria-label':'Escribe un comentario',enterkeyhint:'send'});
  const comSend=h('button',{type:'submit',class:'pub-coms-send',hidden:true},'Publicar');
  const comMe=h('span',{class:'tab-avatar pub-coms-av','aria-hidden':'true'});
  const comForm=h('form',{class:'pub-coms-form',autocomplete:'off'},comMe,h('label',{class:'pub-coms-campo'},comIn,comSend));
  const emojis=h('div',{class:'pub-coms-emojis'},...['❤️','🙌','🔥','👏','😢','😍','😮','😂'].map(e=>
    h('button',{type:'button','aria-label':'Agregar '+e,onclick:()=>{
      const at=comIn.selectionStart??comIn.value.length, v=comIn.value;
      if((v+e).length>140)return;
      comIn.value=v.slice(0,at)+e+v.slice(at);comIn.focus();comIn.setSelectionRange(at+e.length,at+e.length);comIn.oninput();
    }},e)));
  const comFoot=h('div',{class:'pub-coms-pie'},emojis,comForm);
  coms.append(h('div',{class:'pub-coms-barra','aria-hidden':'true'}),h('h2',{id:'pubComTitulo'},'Comentarios'),comList,comFoot);
  document.body.append(coms);
  NAV_HISTORY.watchDialog(coms);
  const checkDialogs=new MutationObserver(checkPlayback);
  for(const dialog of [coms,composeSheet,options,deletion,viewer])checkDialogs.observe(dialog,{attributes:true,attributeFilter:['open']});
  coms.addEventListener('cancel',e=>{e.preventDefault();coms.close()});
  // Si la hoja se cierra (Atrás, candado), la confirmación de borrar un comentario se cancela con ella.
  coms.addEventListener('close',()=>document.querySelectorAll('dialog.confirm-action[open]').forEach(d=>d.close()));
  coms.addEventListener('click',e=>{if(e.target===coms)coms.close()});
  let comId=null;
  const commentsEnabled=id=>posts.has(id)&&!posts.get(id).record?.nc;
  comIn.oninput=()=>{comSend.hidden=!comIn.value.trim()};
  comForm.onsubmit=e=>{
    e.preventDefault();
    if(commentsEnabled(comId)&&window.FOTOCOM?.comment(comId,comIn.value.trim())){comIn.value='';comIn.oninput();paintComments(true)}
  };
  function paintComments(toEnd){
    const F=window.FOTOCOM, items=commentsOf(comId);
    if(!items.length)comList.replaceChildren(h('div',{class:'pub-coms-vacio'},h('strong',null,'Todavía no hay comentarios'),h('p',null,'Inicia la conversación.')));
    else comList.replaceChildren(...items.map(c=>{
      const pic=h('span',{class:'tab-avatar pub-coms-av','aria-hidden':'true'});
      window.PERFIL_AVATAR?.(pic,c.w);
      let quitar=null;
      if(F.canRemove(c)){
        quitar=h('button',{type:'button',class:'pub-coms-quitar'});
        buttonIcon(quitar,'trash','Eliminar comentario');
        quitar.onclick=()=>confirmAction(quitar,'Eliminar',()=>{if(window.FOTOCOM?.remove(c.id))paintComments()},
          c.w===VIEWER()?'¿Eliminar tu comentario? Se borra para los dos.':'¿Eliminar el comentario de '+F.name(c.w)+'? Se borra para los dos.');
      }
      return h('div',{class:'pub-coms-item'},pic,h('div',{class:'pub-coms-cuerpo'},
        h('p',{class:'pub-coms-quien'},h('b',null,F.name(c.w)),' ',h('span',null,ago(c.a))),
        h('p',{class:'pub-coms-texto'},c.t)),quitar);
    }));
    if(toEnd)comList.scrollTop=comList.scrollHeight;
  }
  function openComments(id){
    if(!commentsEnabled(id))return;
    comId=id;comIn.value='';comIn.oninput();
    comFoot.hidden=!window.FOTOCOM?.canWrite();
    window.PERFIL_AVATAR?.(comMe,VIEWER());
    paintComments(true);
    if(!coms.open)coms.showModal();
    window.FOTOCOM?.markSeen(id);
    if(!comFoot.hidden)setTimeout(()=>comIn.focus(),60);
  }

  function paintActions(post){
    const {id,actions,record}=post, F=window.FOTOCOM;
    if(!F){actions.replaceChildren();return}
    const items=F.of(id), me=VIEWER(), writable=F.canWrite();
    const likes=items.filter(x=>x.k==='lk'&&x.on), mine=myLike(likes,me);
    const comments=record?.nc?[]:commentsOf(id);
    const heart=h('button',{type:'button',class:'pub-lk'+(mine?' on':''),'aria-pressed':String(mine),
      'aria-label':mine?'Quitar corazón':'Dar corazón',disabled:!writable,
      html:mine?SVG_HEART_ON:SVG_HEART,onclick:()=>F.like(id)});
    const talk=record?.nc?null:h('button',{type:'button',class:'pub-talk','aria-label':'Ver comentarios',html:SVG_TALK,onclick:()=>openComments(id)});
    const send=post.share=h('button',{type:'button',class:'pub-share',html:SVG_SEND,
      disabled:PV_MODE,onclick:()=>void sharePost(post)});
    labelShare(post);
    const saved=PUB_GUARDADAS.has(id);
    const save=h('button',{type:'button',class:'pub-save'+(saved?' on':''),'aria-pressed':String(saved),
      'aria-label':saved?'Quitar de guardadas':'Guardar',disabled:PV_MODE,html:saved?SVG_SAVE_ON:SVG_SAVE,
      onclick:()=>PUB_GUARDADAS.toggle(id)});
    const row=h('div',{class:'pub-acciones'},heart,!record?.hl&&likes.length?h('span',{class:'pub-n'},String(likes.length)):null,
      talk,comments.length?h('span',{class:'pub-n'},String(comments.length)):null,send,save);
    const who=likes.map(x=>F.name(x.w));
    const parts=[row];
    if(!record?.hl&&who.length)parts.push(h('p',{class:'pub-gusta'},'Le gusta a ',h('b',null,who.join(' y '))));
    parts.push(post.caption);
    if(comments.length)parts.push(h('button',{type:'button',class:'pub-ver',onclick:()=>openComments(id)},
      comments.length===1?'Ver 1 comentario':'Ver los '+comments.length+' comentarios'));
    if(post.date)parts.push(h('p',{class:'pub-fecha'},ago(post.date)));
    actions.replaceChildren(...parts.filter(Boolean));
  }
  function canSharePost(post){
    const active=post.media[post.active];
    return !esVideoMomento(active)||Boolean(shareableVideo(active));
  }
  function labelShare(post){
    if(!post.share)return;
    const active=post.media[post.active];
    post.share.hidden=!canSharePost(post);
    if(options.open&&optionsId===post.id)optionShare.hidden=post.share.hidden;
    post.share.setAttribute('aria-label','Compartir '+mediaType(active).toLowerCase());
  }
  const authorName=w=>w==='yo'?C.yo:C.ella;
  function header(post){
    const w=post.record?.w||VIEWER();
    const pic=h('span',{class:'tab-avatar pub-av','aria-hidden':'true'});
    window.PERFIL_AVATAR?.(pic,w);
    const head=h('div',{class:'pub-autor'},pic,h('strong',null,authorName(w)));
    head.append(h('button',{type:'button',class:'pub-menu','aria-label':'Opciones de la publicación',
      'aria-haspopup':'dialog',html:icoSVG('mas',24),onclick:()=>openOptions(post)}));
    return head;
  }
  function paintCaption(post){
    const {record,caption}=post;
    const text=record?.c||'';
    if(post.captionText===text)return;
    post.captionText=text;
    caption.hidden=!record?.c;
    caption.replaceChildren();
    post.measureCaption=null;
    if(caption.hidden)return;
    const body=h('p',{class:'pub-caption-text'},record.w?h('b',null,authorName(record.w)+' '):null,record.c);
    const more=h('button',{type:'button',class:'pub-ver pub-mas',hidden:true,'aria-expanded':'false'},'más');
    more.onclick=()=>{
      body.classList.add('pub-caption-expanded');
      more.hidden=true;
      post.expanded=true;
      body.tabIndex=-1;body.focus({preventScroll:true});
    };
    if(post.expanded)body.classList.add('pub-caption-expanded');
    caption.append(body,more);
    post.measureCaption=()=>{more.hidden=post.expanded||body.scrollHeight<=body.clientHeight+1};
    requestAnimationFrame(post.measureCaption);
  }
  window.addEventListener('resize',()=>{if(sheet.open)posts.forEach(post=>post.measureCaption?.())});
  function videoControls(post,slide,element,index){
    const state={post,element,index,paused:reduceMotion.matches};
    videoSlides.set(slide,state);
    element.muted=true;
    const toggle=h('button',{type:'button',class:'pub-video-play',onclick:()=>{
      state.paused=!element.paused;
      playback(slide);
    }});
    const sound=h('button',{type:'button',class:'pub-video-sonido',onclick:()=>{
      element.muted=!element.muted;
    }});
    const label=()=>{
      toggle.innerHTML=icoSVG(element.paused?'play':'pause',20);
      toggle.setAttribute('aria-label',element.paused?'Reproducir video':'Pausar video');
      sound.innerHTML=icoSVG(element.muted?'silencio':'sonido',20);
      sound.setAttribute('aria-label',element.muted?'Activar sonido':'Silenciar video');
    };
    for(const event of ['play','pause','volumechange'])element.addEventListener(event,label);
    label();
    slide.append(toggle,sound);
    onScreen.observe(slide);
  }
  function paintFrame(post){
    const {frame}=post, ratio=fixedRatio(post.record?.r)||post.autoRatio;
    const value=ratio?ratio+' / 1':'';
    if(frame.style.aspectRatio===value)return;
    const before=frame.offsetHeight, above=frame.isConnected&&
      frame.getBoundingClientRect().bottom<=list.getBoundingClientRect().top+1;
    frame.style.aspectRatio=value;
    if(above)list.scrollTop+=frame.offsetHeight-before;
  }
  function paintMedia(post,index){
    if(index===0)paintFrame(post);
    const element=post.elements[index];
    if(element.tagName!=='IMG')return;
    const id=post.media[index].id, slide=post.slides[index];
    const xy=objectPosition(position(post.record,id)), src=lowRes(post.record?.lq?.[id]);
    element.style.objectPosition=xy;
    slide.classList.toggle('pub-con-miniatura',Boolean(src));
    let preview=slide.querySelector('.pub-miniatura');
    if(!src){preview?.remove();return}
    if(!preview){
      preview=h('span',{class:'pub-miniatura','aria-hidden':'true'},h('img',{alt:''}));
      slide.prepend(preview);
    }
    preview.firstChild.style.objectPosition=xy;
    if(preview.firstChild.getAttribute('src')!==src)preview.firstChild.src=src;
  }
  function build(data){
    const {id,media,record}=data, total=media.length;
    const track=h('div',{class:'pub-carrusel',tabindex:total>1?0:null,role:total>1?'group':null,
      'aria-label':total>1?'Carrusel de la publicación':null});
    const counter=total>1?h('span',{class:'pub-contador','aria-hidden':'true'}):null;
    const frame=h('div',{class:'pub-foto'},track,counter);
    const dots=total>1?h('div',{class:'pub-puntos','aria-hidden':'true'},media.map(()=>h('i'))):null;
    const actions=h('div',{class:'pub-info'});
    const caption=h('div',{class:'pub-caption'});
    const article=h('article',{class:'pub-post','data-id':id});
    const post={...data,article,actions,caption,frame,active:0,elements:[],slides:[],
      date:record?.t||(media[0].own?media[0].a:0)};
    const frameIndex=Math.max(0,media.findIndex(it=>!esVideoMomento(it)));
    article.append(header(post),frame);
    if(dots)article.append(dots);
    article.append(actions);
    media.forEach((it,index)=>{
      const video=esVideoMomento(it), label=mediaType(it)+' '+(index+1)+(total>1?' de '+total:'');
      const element=video?h('video',{preload:'metadata',playsinline:true,loop:true,poster:poster(it),'aria-label':label}):
        h('img',{alt:label,decoding:'async',draggable:'false'});
      const slide=h('div',{class:'pub-slide'},element);
      track.append(slide);
      post.elements.push(element);
      post.slides.push(slide);
      if(video)videoControls(post,slide,element,index);
      else element.addEventListener('load',()=>{
        slide.classList.add('pub-foto-cargada');
        element.tabIndex=0;
        element.setAttribute('role','button');
        element.setAttribute('aria-label','Abrir '+label.toLowerCase()+' en pantalla completa');
        element.setAttribute('aria-haspopup','dialog');
      });
      paintMedia(post,index);
      if(index===frameIndex)element.addEventListener(video?'loadedmetadata':'load',()=>{
        const r=mediaRatio(element);
        if(!r)return;
        post.autoRatio=frameRatio(r);
        paintFrame(post);
      });
      const showError=()=>slide.append(h('span',{class:'pub-media-error'},'No se pudo cargar '+(video?'el video':'la foto')));
      if(!video)element.addEventListener('error',showError,{once:true});
      let loading;
      const load=()=>loading??=(async()=>{
        // Con un video al inicio, prepara también la foto que define la forma del marco.
        if(index===0&&frameIndex!==0)void loaders.get(post.slides[frameIndex])();
        const src=await source(it).catch(()=>'');
        if(!slide.isConnected)return '';
        if(!src){showError();return ''}
        element.src=src;
        if(video){
          if(post.active===index)labelShare(post);
          playback(slide);
        }
        return src;
      })();
      loaders.set(slide,load);
      near.observe(slide);
    });
    post.clearTap=feedGestures(post,track);
    if(total>1){
      const update=()=>{
        counter.textContent=(post.active+1)+'/'+total;
        [...dots.children].forEach((dot,i)=>dot.classList.toggle('on',i===post.active));
        post.slides.forEach((slide,i)=>{slide.inert=i!==post.active});
        labelShare(post);
      };
      update();
      track.addEventListener('scroll',()=>{
        const i=Math.max(0,Math.min(total-1,Math.round(track.scrollLeft/track.clientWidth)));
        if(i===post.active||!Number.isFinite(i))return;
        const previous=post.slides[post.active];
        post.active=i;update();
        for(const slide of [previous,post.slides[i]])if(videoSlides.has(slide))playback(slide);
      },{passive:true});
      track.addEventListener('keydown',e=>{
        const direction={ArrowLeft:-1,ArrowRight:1}[e.key];
        if(!direction||e.target!==track)return;
        e.preventDefault();
        const next=Math.max(0,Math.min(total-1,post.active+direction));
        if(next===post.active)return;
        const previous=post.slides[post.active];
        post.active=next;update();
        for(const slide of [previous,post.slides[next]])if(videoSlides.has(slide))playback(slide);
        track.scrollTo({left:next*track.clientWidth,behavior:reduceMotion.matches?'auto':'smooth'});
      });
    }
    paintCaption(post);
    paintActions(post);
    return post;
  }
  function unobserve(post){
    post.clearTap();
    post.slides.forEach(slide=>{
      near.unobserve(slide);
      if(!videoSlides.has(slide))return;
      onScreen.unobserve(slide);
      visibleVideos.delete(slide);
      videoSlides.get(slide).element.pause();
    });
  }
  let feed='fotos';
  function render(){
    const all=publicaciones(feed).filter(it=>feed!=='guardadas'||PUB_GUARDADAS.has(it.id));
    const next=new Map();
    for(const data of all){
      const old=posts.get(data.id);
      const same=old&&old.record?.w===data.record?.w&&old.media.length===data.media.length&&
        old.media.every((it,i)=>it.id===data.media[i].id);
      const post=same?old:build(data);
      if(same){
        const actionsChanged=['hl','nc'].some(key=>Boolean(post.record?.[key])!==Boolean(data.record?.[key]));
        post.record=data.record;
        post.elements.forEach((_,index)=>paintMedia(post,index));
        paintCaption(post);
        if(actionsChanged)paintActions(post);
      }
      next.set(data.id,post);
    }
    for(const [id,post] of posts)if(next.get(id)!==post)unobserve(post);
    posts.clear();
    next.forEach((post,id)=>posts.set(id,post));
    const articles=[...posts.values()].map(post=>post.article);
    if(articles.length!==list.children.length||articles.some((article,i)=>list.children[i]!==article)){
      list.replaceChildren(...articles);
    }
    list.hidden=!articles.length;
    empty.hidden=!!articles.length;
    if(coms.open&&!commentsEnabled(comId))coms.close();
    if(options.open&&!posts.has(optionsId))options.close();
    if(viewer.open&&posts.get(view?.post.id)!==view?.post)closeViewer();
    return all;
  }
  function open(id,view='fotos'){
    feed=view;
    sheet.querySelector('#pubTitulo').textContent=({guardadas:'Guardado',archivo:'Archivo'})[feed]||'Publicaciones';
    back.setAttribute('aria-label',feed==='archivo'?'Volver al archivo':'Volver al perfil');
    empty.textContent=feed==='archivo'?'No hay publicaciones archivadas.':'No hay publicaciones para mostrar.';
    const all=render();
    if(!all.length)return;
    if(!sheet.open)sheet.showModal();
    requestAnimationFrame(()=>{
      const target=posts.get(id)?.article||posts.get(all.find(post=>post.media.some(it=>it.id===id))?.id)?.article;
      if(target)list.scrollTop+=target.getBoundingClientRect().top-list.getBoundingClientRect().top;
    });
  }
  // El aviso de cierre llega después; si ya se volvió a abrir no debe vaciar la lista nueva.
  sheet.addEventListener('close',()=>{
    if(sheet.open)return;
    for(const dialog of [viewer,coms,options,deletion])if(dialog.open)dialog.close();
    posts.forEach(unobserve);list.replaceChildren();posts.clear();
  });
  for(const event of ['publicaciones-cambio','indice-fotos','viewerchange'])window.addEventListener(event,()=>{if(sheet.open)render()});
  window.addEventListener('fotocom-cambio',()=>{if(sheet.open)posts.forEach(paintActions);if(coms.open)paintComments()});
  window.PUBLICACIONES_OPEN=open;
  window.addEventListener('pub-guardadas',()=>{if(sheet.open)posts.forEach(paintActions)});
})();
