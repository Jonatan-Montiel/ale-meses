/* Libro del año: usa los datos y las imágenes que ya están disponibles en la página. */
(function(){
  const box=document.getElementById('libroBox');
  const select=h('select',{class:'pq-in','aria-label':'Año del libro'});
  const launch=romance.boton('Crear nuestro libro del año',openBook);
  const kinds=['Cartas abiertas','Entradas del diario','Fotos favoritas','Momentos e hitos','Promesas cumplidas'];
  let preview=null, scroll=0;
  box.append(h('div',{class:'card romance-actions'},h('label',null,'Año ',select),launch));

  function records(){
    const out=[];
    const add=(kind,d,t,by,src,alt)=>{
      if(CAL.valid(d)&&(t||src))out.push({kind,d,t:FILL(t),by,src,alt});
    };
    for(const x of [...cartasJuntos.abiertas(),...openedDuoLetters()]){
      if(romance.visible(x.id))add(kinds[0],romance.fecha(x.a),x.t,romance.nombre(x.de));
    }
    if(romance.visible('diario'))for(const x of entradasDiario()){
      add(kinds[1],x.d||romance.fecha(x.a),x.t,romance.nombre(x.w),GG.cachedPhoto(x.ph),'Foto del diario');
    }
    if(romance.visible('detalles'))for(const x of window.DET.all()){
      if(!x.x&&x.k==='foto'&&x.g&&x.a){
        const url=GG.cachedPhoto(x.g);
        if(url)add(kinds[2],romance.fecha(x.a),x.c,romance.nombre(x.w),url,'Foto favorita');
      }
    }
    if(romance.visible('momentos')){
      const likes=new Map();
      const covers=new Map(window.PUBS?.lista('todas').map(post=>[post.id,post.media[0].id]));
      for(const x of corazonesGaleria()){
        const id=covers.get(x.f)||x.f;
        if(x.a&&!likes.has(id))likes.set(id,x.a);
      }
      const loaded=new Set([...document.images].filter(img=>img.complete&&img.naturalWidth).map(img=>img.getAttribute('src')));
      for(const x of GAL.items){
        if(!likes.has(x.id)||esVideoMomento(x))continue;
        const src=x.src||GG.cachedPhoto(x.id);
        const url=src&&(src.startsWith('blob:')||(loaded.has(src)&&!repoPhotoStates.has(src)))?src:'';
        if(url)add(kinds[2],diaFotoGaleria(x)||romance.fecha(likes.get(x.id)),'',null,url,'Foto favorita de Momentos');
      }
    }
    if(romance.visible('historia'))for(const x of eventosHistoria()){
      if(!x.section||romance.visible(x.section))add(kinds[3],x.d,x.t,null,GG.cachedPhoto(x.g),'Foto de un momento');
    }
    if(romance.visible('promesa'))for(const x of promesas.cumplidas()){
      add(kinds[4],romance.fecha(x.fh),x.t,romance.nombre(x.de));
    }
    return out.sort((a,b)=>a.d.localeCompare(b.d));
  }

  function updateYears(items=records()){
    const current=MXD().getFullYear(), selected=select.value;
    const years=[...new Set([current,...items.map(x=>Number(x.d.slice(0,4))).filter(y=>y<current)])].sort((a,b)=>b-a);
    if(years.join(',')===[...select.options].map(o=>o.value).join(','))return;
    select.replaceChildren(...years.map(y=>h('option',{value:y},String(y))));
    if(years.includes(Number(selected)))select.value=selected;
  }

  function closeBook(){
    if(!preview)return;
    preview.remove();preview=null;
    document.body.classList.remove('libro-abierto');
    window.scrollTo(0,scroll);
    if(!document.body.classList.contains('locked'))launch.focus({preventScroll:true});
  }

  function openBook(){
    if(preview||document.body.classList.contains('locked'))return;
    const items=records();updateYears(items);
    const year=select.value, title=h('h2',{tabindex:-1,id:'libro-titulo'},'Nuestro libro del año');
    const pages=h('article',{class:'libro-paginas'},
      h('header',{class:'libro-portada'},h('div',{'aria-hidden':'true'},'♥'),title,
        h('p',null,FILL('{yo} y {ella}')),h('p',{class:'libro-ano'},year)));
    for(let i=0;i<MESN.length;i++){
      const key=year+'-'+String(i+1).padStart(2,'0');
      const month=items.filter(x=>x.d.startsWith(key));
      if(!month.length)continue;
      const chapter=h('div',{class:'libro-mes'},h('h3',null,MESN[i]));
      for(const kind of kinds){
        const entries=month.filter(x=>x.kind===kind);
        if(!entries.length)continue;
        chapter.append(h('h4',null,kind),...entries.map(x=>{
          const image=x.src?h('img',{src:x.src,alt:x.alt}):null;
          const entry=h('div',{class:'libro-entrada'},h('small',null,fdate(x.d)+(x.by?' · '+x.by:'')),
            x.t?h('p',{class:'romance-text'},x.t):null,image);
          if(image){
            image.addEventListener('error',()=>x.t?image.remove():entry.remove(),{once:true});
          }
          return entry;
        }));
      }
      pages.append(chapter);
    }
    if(pages.children.length===1)pages.append(h('p',{class:'libro-mes'},'Todavía no hay recuerdos con fecha en este año.'));
    const message=h('p',{role:'status',class:'libro-estado'});
    const print=romance.boton('Imprimir o guardar en PDF',async()=>{
      print.disabled=true;
      await Promise.allSettled([...pages.querySelectorAll('img')].map(img=>img.decode?.()));
      if(!preview||!pages.isConnected||document.body.classList.contains('locked'))return;
      print.disabled=false;
      if(window.AndroidApp){
        try{if(typeof AndroidApp.imprimir==='function'&&AndroidApp.imprimir())return}catch(e){}
        message.textContent='Ábrelo desde el navegador para guardarlo en PDF';
      }else window.print();
    });
    preview=h('div',{class:'libro-vista',role:'region','aria-labelledby':title.id},
      h('div',{class:'libro-controles'},romance.boton('Cerrar libro',closeBook,true),PV_MODE?null:print,message),pages);
    scroll=window.scrollY;
    document.body.append(preview);
    document.body.classList.add('libro-abierto');
    window.scrollTo(0,0);title.focus({preventScroll:true});
  }

  select.addEventListener('focus',()=>updateYears());
  launch.addEventListener('focus',()=>updateYears());
  window.addEventListener('viewerchange',()=>{closeBook();updateYears()});
  document.addEventListener('keydown',e=>{if(preview&&e.key==='Escape'){e.preventDefault();closeBook()}});
  new MutationObserver(()=>{if(document.body.classList.contains('locked'))closeBook()})
    .observe(document.body,{attributes:true,attributeFilter:['class']});
  updateYears();
})();
