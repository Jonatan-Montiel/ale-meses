/* ====== Publicaciones del perfil ====== */
(function(){
  const changed=()=>window.dispatchEvent(new Event('publicaciones-cambio'));
  const store=SHARED('publicaciones.bin','p','publicaciones-cache',500,changed,{
    readOnly:PV_MODE,encryptedCache:true,retain:items=>items.sort((a,b)=>a.t-b.t)
  });
  function publicaciones(){
    const byMedia=new Map(), seen=new Set(), result=[];
    for(const record of store.all()){
      if(record.x||!Array.isArray(record.f))continue;
      for(const id of record.f){
        const previous=byMedia.get(id);
        if(!previous||record.t>previous.t||(record.t===previous.t&&record.id>previous.id))byMedia.set(id,record);
      }
    }
    const items=new Map(GAL.items.map(it=>[it.id,it]));
    for(const it of GAL.items){
      const record=byMedia.get(it.id);
      if(!record){result.push({id:it.id,media:[it]});continue}
      if(seen.has(record.id))continue;
      const media=[...new Set(record.f)].filter(id=>byMedia.get(id)===record&&items.has(id)).map(id=>items.get(id));
      seen.add(record.id);
      result.push({id:media[0].id,media,record});
    }
    return result;
  }
  const poster=it=>/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(it.portada||'')?it.portada:null;
  function cover(button,{media:[it,...rest]}){
    const video=esVideoMomento(it), thumbnail=video?poster(it):null;
    if(video&&!thumbnail){
      const element=h('video',{preload:'metadata',playsinline:true,'aria-hidden':'true'});
      element.muted=true;
      button.append(element);
      alAcercarseFoto(button,async()=>{const src=await source(it);if(src&&element.isConnected)element.src=src});
    }else{
      button.append(h('img',{src:thumbnail||it.src||null,alt:'',loading:'lazy',decoding:'async'}));
      if(!video&&repoPhotoStates.has(it.src))alAcercarseFoto(button,()=>loadRepoPhoto(it.src));
      else if(!video&&it.own&&!it.src)alAcercarseFoto(button,()=>GAL.loadPhoto?.(it.id));
    }
    if(rest.length||video)button.append(h('span',{class:'pub-portada-iconos','aria-hidden':'true',
      html:(rest.length?icoSVG('varias',20):'')+(video?icoSVG('video',20):'')}));
  }
  const mediaType=it=>esVideoMomento(it)?'Video':'Foto';
  const description=value=>value.trim().slice(0,2200);
  const writable=()=>!PV_MODE&&!cacheCerrada&&GG.on;
  const composeSheet=h('dialog',{id:'pubRedactar',class:'pub-redactar','aria-labelledby':'pubRedactarTitulo'});
  const composeTitle=h('h2',{id:'pubRedactarTitulo'});
  const thumbs=h('div',{class:'pub-previas','aria-label':'Vista previa de los archivos'});
  const captionInput=h('textarea',{maxlength:2200,rows:4,placeholder:'Escribe una descripción…','aria-label':'Descripción'});
  const progress=h('div',{class:'pub-progreso',role:'status'});
  const cancel=h('button',{type:'button',class:'btn small alt',onclick:()=>composeSheet.close()},'Cancelar');
  const submit=h('button',{type:'submit',class:'btn small'});
  const form=h('form',null,composeTitle,thumbs,captionInput,progress,h('div',{class:'pub-redactar-acciones'},cancel,submit));
  composeSheet.append(form);
  document.body.append(composeSheet);
  NAV_HISTORY.watchDialog(composeSheet);
  let draft;
  composeSheet.addEventListener('close',()=>{
    if(composeSheet.open)return;
    draft?.files?.forEach(({url})=>URL.revokeObjectURL(url));
    thumbs.replaceChildren();
    draft=null;
  });
  composeSheet.addEventListener('cancel',e=>{if(cancel.disabled)e.preventDefault()});
  function previewFiles(){
    submit.disabled=!draft.files.length;
    thumbs.replaceChildren(...draft.files.map((entry,i)=>{
      const {file,url}=entry, video=esVideoMomento({mt:file.type}), label=(video?'video ':'foto ')+(i+1);
      const preview=video?h('video',{src:url,preload:'metadata',playsinline:true,'aria-hidden':'true'}):
        h('img',{src:url,alt:'Vista previa de '+label});
      if(video)preview.muted=true;
      const remove=h('button',{type:'button','aria-label':'Quitar '+label,html:icoSVG('x',18),onclick:()=>{
        draft.files.splice(i,1);
        URL.revokeObjectURL(url);
        previewFiles();
        const buttons=thumbs.querySelectorAll('button');
        (buttons[i]||buttons[buttons.length-1]||captionInput).focus();
      }});
      return h('div',null,preview,remove);
    }));
  }
  function resetComposer(title,label,caption=''){
    composeTitle.textContent=title;
    submit.textContent=label;submit.hidden=false;submit.disabled=false;
    cancel.textContent='Cancelar';cancel.disabled=false;
    captionInput.value=caption;captionInput.disabled=false;
    progress.replaceChildren();
  }
  function compose(files){
    if(!writable()||!files.length||composeSheet.open||document.getElementById('carAdd').disabled)return;
    resetComposer('Nueva publicación','Compartir');
    draft={files:files.map(file=>({file,url:URL.createObjectURL(file)}))};
    thumbs.hidden=false;
    previewFiles();
    composeSheet.showModal();
  }
  function edit(record){
    if(!writable()||VIEWER()!==record.w||composeSheet.open)return;
    resetComposer('Editar descripción','Guardar',record.c);
    thumbs.hidden=true;
    draft={record};
    composeSheet.showModal();
    captionInput.focus();
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if(!draft||!writable()||submit.disabled||submit.hidden)return;
    const c=description(captionInput.value), w=VIEWER();
    if(draft.record){
      const record=store.all().find(it=>it.id===draft.record.id&&!it.x&&it.w===w);
      if(record&&record.c!==c){
        Object.assign(record,{c,u:Math.max(Date.now(),record.u+1)});
        store.save();
      }
      composeSheet.close();
      return;
    }
    const current=draft, files=current.files.map(({file})=>file), ids=new Map();
    if(!files.length)return;
    const t=Date.now(), id=UID(), isOpen=()=>composeSheet.open&&draft===current;
    GAL.uploadPublication(files,{
      status:()=>isOpen()?progress:null,
      busy(value){
        if(!isOpen())return;
        cancel.disabled=value;cancel.textContent=value?'Cancelar':'Cerrar';
        captionInput.disabled=true;submit.hidden=true;
        thumbs.querySelectorAll('button').forEach(button=>{button.disabled=true});
      },
      uploaded:(file,mediaId)=>ids.set(file,mediaId),
      publish(){
        const f=files.filter(file=>ids.has(file)).map(file=>ids.get(file));
        if(!writable()||!f.length||(!c&&f.length===1))return;
        const record=store.all().find(it=>it.id===id);
        if(!record)store.add({id,f,c,w,t,u:Date.now()});
        else if(!record.x&&record.f.length!==f.length){
          Object.assign(record,{f,u:Math.max(Date.now(),record.u+1)});
          store.save();
        }
      },
      result:complete=>{if(complete&&isOpen())composeSheet.close()}
    });
  };
  window.PUBS={lista:publicaciones,cover,compose,mediaType};

  const sheet=h('dialog',{id:'publicaciones',class:'pub','aria-labelledby':'pubTitulo'});
  const back=h('button',{type:'button',class:'pub-back','aria-label':'Volver al perfil',html:icoSVG('atras',26)});
  const list=h('div',{class:'pub-list'});
  sheet.append(h('header',{class:'pub-head'},back,h('h2',{id:'pubTitulo'},'Publicaciones')),list);
  document.body.append(sheet);
  NAV_HISTORY.watchDialog(sheet);
  back.onclick=()=>sheet.close();
  sheet.addEventListener('cancel',e=>{e.preventDefault();sheet.close()});
  new MutationObserver(()=>{if(document.body.classList.contains('locked')&&sheet.open)sheet.close()})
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
    const visible=slide.isConnected&&sheet.open&&!document.hidden&&!coms.open&&!composeSheet.open&&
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
  const SVG_HEART='<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-8-4.9-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/></svg>';
  const SVG_HEART_ON='<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24"><path fill="currentColor" d="M12 20.5s-8-4.9-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/></svg>';
  const SVG_TALK='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 1 1-3.1-6.6A8.4 8.4 0 0 1 20.5 12Z"/><path d="m20.5 20.5-2-4"/></svg>';
  const SVG_SEND='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 3 3 10.5l7.5 3L21 3Zm0 0-7.5 18-3-7.5"/></svg>';
  const SVG_SAVE='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3.5h12v17l-6-4.6-6 4.6Z"/></svg>';
  const SVG_SAVE_ON='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6 3.5h12v17l-6-4.6-6 4.6Z"/></svg>';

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
  async function shareMedia(element,it){
    if(element.tagName==='IMG')return sharePhoto(element);
    if(!element.src)return;
    const blob=GG.videoBlob(it.id);
    try{
      if(blob){
        const file=new File([blob],'nuestro-lugar.'+(blob.type.split('/')[1]||'mp4'),{type:blob.type});
        if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}
      }
    }catch(e){if(e.name==='AbortError')return}
    h('a',{href:element.src,download:'nuestro-lugar'}).click();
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
  for(const dialog of [coms,composeSheet])checkDialogs.observe(dialog,{attributes:true,attributeFilter:['open']});
  coms.addEventListener('cancel',e=>{e.preventDefault();coms.close()});
  coms.addEventListener('click',e=>{if(e.target===coms)coms.close()});
  let comId=null;
  comIn.oninput=()=>{comSend.hidden=!comIn.value.trim()};
  comForm.onsubmit=e=>{
    e.preventDefault();
    if(comId&&window.FOTOCOM?.comment(comId,comIn.value.trim())){comIn.value='';comIn.oninput();paintComments(true)}
  };
  function paintComments(toEnd){
    const F=window.FOTOCOM, items=commentsOf(comId);
    if(!items.length)comList.replaceChildren(h('div',{class:'pub-coms-vacio'},h('strong',null,'Todavía no hay comentarios'),h('p',null,'Inicia la conversación.')));
    else comList.replaceChildren(...items.map(c=>{
      const pic=h('span',{class:'tab-avatar pub-coms-av','aria-hidden':'true'});
      window.PERFIL_AVATAR?.(pic,c.w);
      return h('div',{class:'pub-coms-item'},pic,h('div',null,
        h('p',{class:'pub-coms-quien'},h('b',null,F.name(c.w)),' ',h('span',null,ago(c.a))),
        h('p',{class:'pub-coms-texto'},c.t)));
    }));
    if(toEnd)comList.scrollTop=comList.scrollHeight;
  }
  function openComments(id){
    comId=id;comIn.value='';comIn.oninput();
    comFoot.hidden=!window.FOTOCOM?.canWrite();
    window.PERFIL_AVATAR?.(comMe,VIEWER());
    paintComments(true);
    if(!coms.open)coms.showModal();
    if(!comFoot.hidden)setTimeout(()=>comIn.focus(),60);
  }

  function paintActions(post){
    const {id,actions}=post, F=window.FOTOCOM;
    if(!F){actions.replaceChildren();return}
    const items=F.of(id), me=VIEWER(), writable=F.canWrite();
    const likes=items.filter(x=>x.k==='lk'&&x.on), mine=likes.some(x=>x.w===me);
    const comments=commentsOf(id);
    const heart=h('button',{type:'button',class:'pub-lk'+(mine?' on':''),'aria-pressed':String(mine),
      'aria-label':mine?'Quitar corazón':'Dar corazón',disabled:!writable,
      html:mine?SVG_HEART_ON:SVG_HEART,onclick:()=>F.like(id)});
    const talk=h('button',{type:'button',class:'pub-talk','aria-label':'Ver comentarios',html:SVG_TALK,onclick:()=>openComments(id)});
    const send=post.share=h('button',{type:'button',class:'pub-share',html:SVG_SEND,
      onclick:()=>shareMedia(post.elements[post.active],post.media[post.active])});
    labelShare(post);
    const saved=PUB_GUARDADAS.has(id);
    const save=h('button',{type:'button',class:'pub-save'+(saved?' on':''),'aria-pressed':String(saved),
      'aria-label':saved?'Quitar de guardadas':'Guardar',disabled:PV_MODE,html:saved?SVG_SAVE_ON:SVG_SAVE,
      onclick:()=>PUB_GUARDADAS.toggle(id)});
    const row=h('div',{class:'pub-acciones'},heart,likes.length?h('span',{class:'pub-n'},String(likes.length)):null,
      talk,comments.length?h('span',{class:'pub-n'},String(comments.length)):null,send,save);
    const who=likes.map(x=>F.name(x.w));
    const parts=[row];
    if(who.length)parts.push(h('p',{class:'pub-gusta'},'Le gusta a ',h('b',null,who.join(' y '))));
    parts.push(post.caption);
    if(comments.length)parts.push(h('button',{type:'button',class:'pub-ver',onclick:()=>openComments(id)},
      comments.length===1?'Ver 1 comentario':'Ver los '+comments.length+' comentarios'));
    if(post.date)parts.push(h('p',{class:'pub-fecha'},ago(post.date)));
    actions.replaceChildren(...parts.filter(Boolean));
  }
  function labelShare(post){
    post.share?.setAttribute('aria-label','Compartir '+mediaType(post.media[post.active]).toLowerCase());
  }
  const authorName=w=>w==='yo'?C.yo:C.ella;
  function header(post){
    const w=post.record?.w||VIEWER();
    const pic=h('span',{class:'tab-avatar pub-av','aria-hidden':'true'});
    window.PERFIL_AVATAR?.(pic,w);
    const head=h('div',{class:'pub-autor'},pic,h('strong',null,authorName(w)));
    if(post.record&&writable()&&VIEWER()===w){
      const menu=h('details',{class:'pub-menu'},
        h('summary',{'aria-label':'Opciones de la publicación',html:icoSVG('mas',24)}),
        h('button',{type:'button',onclick:()=>{menu.open=false;edit(post.record)}},'Editar descripción'));
      head.append(menu);
    }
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
    const body=h('p',{class:'pub-caption-text'},h('b',null,authorName(record.w)),' ',record.c);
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
      toggle.innerHTML=icoSVG(element.paused?'play':'pause',18);
      toggle.setAttribute('aria-label',element.paused?'Reproducir video':'Pausar video');
      sound.innerHTML=icoSVG(element.muted?'silencio':'sonido',18);
      sound.setAttribute('aria-label',element.muted?'Activar sonido':'Silenciar video');
    };
    for(const event of ['play','pause','volumechange'])element.addEventListener(event,label);
    label();
    slide.append(toggle,sound);
    onScreen.observe(slide);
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
    const post={...data,article,actions,caption,active:0,elements:[],slides:[],
      date:record?.t||(media[0].own?media[0].a:0)};
    article.append(header(post),frame);
    if(dots)article.append(dots);
    article.append(actions);
    media.forEach((it,index)=>{
      const video=esVideoMomento(it), label=mediaType(it)+' '+(index+1)+(total>1?' de '+total:'');
      const element=video?h('video',{preload:'metadata',playsinline:true,loop:true,poster:poster(it),'aria-label':label}):
        h('img',{alt:label,decoding:'async'});
      const slide=h('div',{class:'pub-slide'},element);
      track.append(slide);
      post.elements.push(element);
      post.slides.push(slide);
      if(video)videoControls(post,slide,element,index);
      if(index===0)element.addEventListener(video?'loadedmetadata':'load',()=>{
        const r=video?element.videoWidth/element.videoHeight:element.naturalWidth/element.naturalHeight;
        if(!r)return;
        const before=frame.offsetHeight, above=frame.getBoundingClientRect().bottom<=list.getBoundingClientRect().top+1;
        frame.style.aspectRatio=String(Math.min(1.91,Math.max(.8,r)));
        if(above)list.scrollTop+=frame.offsetHeight-before;
      });
      const load=async()=>{
        const src=await source(it).catch(()=>'');
        if(!slide.isConnected)return;
        if(!src){slide.append(h('span',{class:'pub-media-error'},'No se pudo cargar '+(video?'el video':'la foto')));return}
        element.src=src;
        if(video)playback(slide);
      };
      loaders.set(slide,load);
      near.observe(slide);
    });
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
    post.slides.forEach(slide=>{
      near.unobserve(slide);
      if(!videoSlides.has(slide))return;
      onScreen.unobserve(slide);
      visibleVideos.delete(slide);
      videoSlides.get(slide).element.pause();
    });
  }
  let savedFeed=false;
  function render(){
    const all=publicaciones().filter(it=>!savedFeed||PUB_GUARDADAS.has(it.id));
    const next=new Map();
    for(const data of all){
      const old=posts.get(data.id);
      const same=old&&old.record?.id===data.record?.id&&old.media.length===data.media.length&&
        old.media.every((it,i)=>it.id===data.media[i].id);
      const post=same?old:build(data);
      if(same){
        post.record=data.record;
        paintCaption(post);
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
    return all;
  }
  function open(id,onlySaved){
    savedFeed=onlySaved;
    sheet.querySelector('#pubTitulo').textContent=savedFeed?'Guardado':'Publicaciones';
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
    if(coms.open)coms.close();
    posts.forEach(unobserve);list.replaceChildren();posts.clear();
  });
  for(const event of ['publicaciones-cambio','indice-fotos'])window.addEventListener(event,()=>{if(sheet.open)render()});
  window.addEventListener('fotocom-cambio',()=>{if(sheet.open)posts.forEach(paintActions);if(coms.open)paintComments()});
  window.PUBLICACIONES_OPEN=open;
  window.addEventListener('pub-guardadas',()=>{if(sheet.open)posts.forEach(paintActions)});
})();
