/* ====== Publicaciones: las fotos del perfil en lista, como Instagram ====== */
(function(){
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
  // Carga cada foto al acercarse dentro de la lista (la lista es la que se desplaza).
  const loaders=new WeakMap();
  const near=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      near.unobserve(target);loaders.get(target)?.();
    }
  },{root:list,rootMargin:'600px 0px'});
  const ago=t=>{
    const m=Math.max(0,Math.round((Date.now()-t)/6e4));
    if(m<1)return 'Ahora';
    if(m<60)return 'Hace '+m+' min';
    if(m<1440)return 'Hace '+Math.round(m/60)+' h';
    const d=Math.floor(m/1440);
    if(d<7)return d===1?'Hace 1 día':'Hace '+d+' días';
    return new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'long',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'});
  };
  const photos=()=>{
    return GAL.items.filter(it=>!esVideoMomento(it));
  };
  async function source(it){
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
    const send=h('button',{type:'button',class:'pub-share','aria-label':'Compartir foto',html:SVG_SEND,
      onclick:()=>sharePhoto(post.img)});
    const saved=PUB_GUARDADAS.has(id);
    const save=h('button',{type:'button',class:'pub-save'+(saved?' on':''),'aria-pressed':String(saved),
      'aria-label':saved?'Quitar de guardadas':'Guardar',disabled:PV_MODE,html:saved?SVG_SAVE_ON:SVG_SAVE,
      onclick:()=>PUB_GUARDADAS.toggle(id)});
    const row=h('div',{class:'pub-acciones'},heart,likes.length?h('span',{class:'pub-n'},String(likes.length)):null,
      talk,comments.length?h('span',{class:'pub-n'},String(comments.length)):null,send,save);
    const who=likes.map(x=>F.name(x.w));
    const parts=[row];
    if(who.length)parts.push(h('p',{class:'pub-gusta'},'Le gusta a ',h('b',null,who.join(' y '))));
    if(comments.length)parts.push(h('button',{type:'button',class:'pub-ver',onclick:()=>openComments(id)},
      comments.length===1?'Ver 1 comentario':'Ver los '+comments.length+' comentarios'));
    if(post.date)parts.push(h('p',{class:'pub-fecha'},ago(post.date)));
    actions.replaceChildren(...parts.filter(Boolean));
  }
  function header(){
    const pic=h('span',{class:'tab-avatar pub-av','aria-hidden':'true'});
    window.PERFIL_AVATAR?.(pic,VIEWER());
    return h('div',{class:'pub-autor'},pic,h('strong',null,VIEWER()==='yo'?C.yo:C.ella));
  }
  function build(it,i){
    const img=h('img',{alt:'Foto '+(i+1),decoding:'async'});
    const frame=h('div',{class:'pub-foto'},img);
    const actions=h('div',{class:'pub-info'});
    const article=h('article',{class:'pub-post','data-id':it.id},header(),frame,actions);
    const post={id:it.id,date:it.own?it.a:0,actions,article,img};
    loaders.set(frame,async()=>{
      const src=await source(it).catch(()=>'');
      if(!src||!img.isConnected){frame.classList.add('pub-error');return}
      // Si la foto está arriba de lo que se ve, al crecer no debe mover la publicación que estás viendo.
      const before=frame.offsetHeight;
      img.onload=()=>{
        // Como Instagram: vertical se recorta a 4:5 y horizontal llega hasta 1.91:1; en el perfil se ven completas.
        const r=img.naturalWidth/img.naturalHeight;
        if(r>0)frame.style.aspectRatio=String(Math.min(1.91,Math.max(.8,r)));
        if(frame.getBoundingClientRect().bottom<=list.getBoundingClientRect().top+1)list.scrollTop+=frame.offsetHeight-before;
      };
      img.src=src;
    });
    near.observe(frame);
    paintActions(post);
    return post;
  }
  function open(id,onlySaved){
    const all=onlySaved?photos().filter(it=>PUB_GUARDADAS.has(it.id)):photos();
    sheet.querySelector('#pubTitulo').textContent=onlySaved?'Guardado':'Publicaciones';
    if(!all.length)return;
    posts.clear();
    list.replaceChildren(...all.map((it,i)=>{const p=build(it,i);posts.set(it.id,p);return p.article}));
    if(!sheet.open)sheet.showModal();
    requestAnimationFrame(()=>{
      const target=posts.get(id)?.article;
      if(target)list.scrollTop=target.offsetTop-list.offsetTop;
    });
  }
  // El aviso de cierre llega después; si ya se volvió a abrir no debe vaciar la lista nueva.
  sheet.addEventListener('close',()=>{if(sheet.open)return;if(coms.open)coms.close();near.disconnect();list.replaceChildren();posts.clear()});
  window.addEventListener('fotocom-cambio',()=>{if(sheet.open)posts.forEach(paintActions);if(coms.open)paintComments()});
  window.PUBLICACIONES_OPEN=open;
  window.addEventListener('pub-guardadas',()=>{if(sheet.open)posts.forEach(paintActions)});
})();
