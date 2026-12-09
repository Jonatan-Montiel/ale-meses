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
    const momentos=document.getElementById('momentos');
    const off=!momentos||momentos.hidden||momentos.classList.contains('oculta')||momentos.classList.contains('fuera');
    return off?[]:GAL.items.filter(it=>!esVideoMomento(it));
  };
  async function source(it){
    if(repoPhotoStates.has(it.src))return loadRepoPhoto(it.src);
    if(it.src)return it.src;
    return it.own?GAL.loadPhoto?.(it.id):'';
  }
  function paintActions(post){
    const {id,actions}=post, F=window.FOTOCOM;
    if(!F||!F.visible(VIEWER())){actions.replaceChildren();return}
    const items=F.of(id), me=VIEWER(), writable=F.canWrite();
    const likes=items.filter(x=>x.k==='lk'&&x.on), mine=likes.some(x=>x.w===me);
    const comments=items.filter(x=>x.k==='c').sort((a,b)=>a.a-b.a);
    const heart=h('button',{type:'button',class:'pub-lk'+(mine?' on':''),'aria-pressed':String(mine),
      'aria-label':mine?'Quitar corazón':'Dar corazón',disabled:!writable,
      html:mine?'<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24"><path fill="currentColor" d="M12 20.5s-8-4.9-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/></svg>':
        '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-8-4.9-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/></svg>',
      onclick:()=>F.like(id)});
    const input=h('input',{class:'pub-in',maxlength:'140',placeholder:'Agrega un comentario…','aria-label':'Comentario de la foto'});
    const talk=h('button',{type:'button','aria-label':'Comentar',disabled:!writable,
      html:'<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 1 1-3.1-6.6A8.4 8.4 0 0 1 20.5 12Z"/><path d="m20.5 20.5-2-4"/></svg>',
      onclick:()=>input.focus()});
    const row=h('div',{class:'pub-acciones'},heart,likes.length?h('span',{class:'pub-n'},String(likes.length)):null,talk);
    const who=likes.map(x=>F.name(x.w));
    const parts=[row];
    if(who.length)parts.push(h('p',{class:'pub-gusta'},'Le gusta a ',h('b',null,who.join(' y '))));
    for(const c of comments)parts.push(h('p',{class:'pub-com'},h('b',null,F.name(c.w)+' '),c.t));
    if(post.date)parts.push(h('p',{class:'pub-fecha'},ago(post.date)));
    if(writable){
      const form=h('form',{class:'pub-form',autocomplete:'off'},input,h('button',{type:'submit'},'Publicar'));
      form.onsubmit=e=>{e.preventDefault();if(F.comment(id,input.value))input.value=''};
      parts.push(form);
    }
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
    const post={id:it.id,date:it.own?it.a:0,actions,article};
    loaders.set(frame,async()=>{
      const src=await source(it).catch(()=>'');
      if(!src||!img.isConnected){frame.classList.add('pub-error');return}
      // Si la foto está arriba de lo que se ve, al crecer no debe mover la publicación que estás viendo.
      const before=frame.offsetHeight;
      img.onload=()=>{
        if(frame.getBoundingClientRect().bottom<=list.getBoundingClientRect().top+1)list.scrollTop+=frame.offsetHeight-before;
      };
      img.src=src;
    });
    near.observe(frame);
    paintActions(post);
    return post;
  }
  function open(id){
    const all=photos();
    if(!all.length)return;
    posts.clear();
    list.replaceChildren(...all.map((it,i)=>{const p=build(it,i);posts.set(it.id,p);return p.article}));
    if(!sheet.open)sheet.showModal();
    requestAnimationFrame(()=>{
      const target=posts.get(id)?.article;
      if(target)list.scrollTop=target.offsetTop-list.offsetTop;
    });
  }
  sheet.addEventListener('close',()=>{near.disconnect();list.replaceChildren();posts.clear()});
  window.addEventListener('fotocom-cambio',()=>{if(sheet.open)posts.forEach(paintActions)});
  window.PUBLICACIONES_OPEN=open;
})();
