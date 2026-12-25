/* Perfil y configuración */
(function(){
  const $=id=>document.getElementById(id);
  const people=['yo','ella'], fileFor=w=>'perfil-'+w+'.bin';
  const CACHE='perfil-foto-cache', PENDING='perfil-foto-pend';
  const name=w=>w==='yo'?C.yo:C.ella;
  const changed=()=>window.dispatchEvent(new Event('foto-perfil'));
  const input=$('perfilArchivo'), status=$('perfilEstado'), retry=$('perfilReintentar');
  const buttons=[$('perfilCambiarFoto'),$('configCambiarFoto')];
  const cachedIndex=PV_MODE?null:leerCacheLocal(CACHE);
  const refs={...cachedIndex?.refs}, separate=new Set(cachedIndex?.separate), photoLoads=new Map();
  let busy=false;
  const record=x=>typeof x?.f==='string'&&/^[a-f0-9]{20,64}$/i.test(x.f)&&Number.isFinite(x.u)&&x.u>0;
  function keepPhotos(){
    if(PV_MODE)return;
    const pending=leerCacheLocal(PENDING);
    fotosSinRed.conservarPerfil([...new Set(people.flatMap(w=>[refs[w],pending?.[w]])
      .filter(record).map(ref=>ref.f))]);
  }
  async function saveIndex(){
    keepPhotos();
    await guardarCacheCifrada(CACHE,{refs:{...refs},separate:[...separate]});
  }
  function mergeRef(w,ref,ownFile){
    if(!record(ref)||(!ownFile&&separate.has(w)))return false;
    const previous=refs[w], firstOwnFile=ownFile&&!separate.has(w);
    if(ownFile)separate.add(w);
    if(!firstOwnFile&&record(previous)&&(previous.u>ref.u||(previous.u===ref.u&&previous.f===ref.f)))return false;
    refs[w]=ref;
    return true;
  }
  async function pull(){
    if(PV_MODE||!GG.on)return;
    const results=await Promise.allSettled(people.map(w=>GG.pull(fileFor(w))));
    let updated=false;
    people.forEach((w,i)=>{if(mergeRef(w,results[i].value?.[w],true))updated=true});
    if(people.some(w=>!separate.has(w))){
      const legacy=await GG.pull('perfil.bin').catch(()=>null);
      for(const w of people)if(mergeRef(w,legacy?.[w],false))updated=true;
    }
    if(updated)await saveIndex();
    changed();
  }
  keepPhotos();
  function avatar(el,w){
    const initial=Array.from(String(name(w)||'').trim())[0]?.toLocaleUpperCase('es-MX')||'';
    const ref=PV_MODE?null:refs[w];
    if(ref&&el.dataset.fotoAvatar===ref.f)return;
    el.dataset.fotoAvatar=ref?.f||'';
    el.textContent=initial;
    if(!ref)return;
    const show=src=>{if(src&&el.dataset.fotoAvatar===ref.f)el.replaceChildren(h('img',{src,alt:'',decoding:'async'}))};
    const cached=GG.cachedPhoto(ref.f);
    if(cached){show(cached);return}
    if(!photoLoads.has(ref.f)){
      photoLoads.set(ref.f,GG.photoLocal(ref.f).then(local=>local||(navigator.onLine===false?null:
        GG.photo(ref.f,'image/jpeg',bytes=>fotosSinRed.save(ref.f,bytes))))
        .catch(()=>null).finally(()=>photoLoads.delete(ref.f)));
    }
    photoLoads.get(ref.f).then(src=>{
      if(src)show(src);
      else if(el.dataset.fotoAvatar===ref.f)delete el.dataset.fotoAvatar;
    });
  }
  window.PERFIL_AVATAR=avatar;
  function paintUpload(){
    for(const button of buttons){button.hidden=PV_MODE||!GG.on;button.disabled=busy}
    retry.hidden=PV_MODE||busy||!record(leerCacheLocal(PENDING)?.[VIEWER()]);
  }
  async function publish(w,entry){
    if(PV_MODE||w!==VIEWER()||!cacheVigente()||document.body.classList.contains('locked'))return;
    let remote;
    await GG.update(fileFor(w),data=>{
      remote=data;
      if(w!==VIEWER()||!cacheVigente()||document.body.classList.contains('locked'))throw new Error('perfil interrumpido');
      if(record(data?.[w])&&data[w].u>entry.u)return;
      return {[w]:entry};
    },(written,data)=>{
      remote=data;
      const saved=data?.[w], expected=written[w];
      return record(saved)&&(saved.u>expected.u||saved.u===expected.u&&saved.f===expected.f);
    });
    if(mergeRef(w,remote?.[w],true))await saveIndex();
    const pending={...leerCacheLocal(PENDING)};
    if(pending[w]?.f===entry.f){
      delete pending[w];
      await guardarCacheCifrada(PENDING,pending);
      keepPhotos();
      if(!Object.keys(pending).length)try{localStorage.removeItem('gg-pend:perfil.bin')}catch(e){}
    }
    changed();
  }
  async function upload(file){
    const w=VIEWER();
    if(PV_MODE||!GG.on||!cacheVigente()||busy||document.body.classList.contains('locked'))return;
    busy=true;paintUpload();
    status.textContent=file?'Guardando foto…':'Confirmando foto…';
    try{
      let entry=leerCacheLocal(PENDING)?.[w];
      if(file){
        const image=await GG.shrink(file);
        if(w!==VIEWER()||!cacheVigente()||document.body.classList.contains('locked'))return;
        let encrypted;
        const f=await GG.newPhoto(image,image.size,bytes=>{encrypted=bytes});
        if(!cacheVigente())return;
        entry={f,u:Math.max(Date.now(),(refs[w]?.u||0)+1,(entry?.u||0)+1)};
        await guardarCacheCifrada(PENDING,{...leerCacheLocal(PENDING),[w]:entry});
        keepPhotos();
        if(encrypted)void fotosSinRed.save(f,encrypted);
      }
      if(record(entry))await publish(w,entry);
      status.textContent=record(leerCacheLocal(PENDING)?.[w])?'Falta confirmar la foto de perfil.':'Foto de perfil guardada.';
    }catch(e){status.textContent=record(leerCacheLocal(PENDING)?.[w])?'Falta confirmar la foto de perfil. Reintenta cuando tengas conexión.':'No se pudo subir la foto. Elige una imagen y vuelve a intentar.'}
    finally{busy=false;paintUpload()}
  }
  input.onchange=()=>{const file=input.files[0];input.value='';if(file)void upload(file)};
  retry.onclick=()=>void upload();
  $('perfilCambiarFoto').onclick=()=>{CONFIG_GO('foto');$('configCambiarFoto').click()};
  $('configCambiarFoto').onclick=()=>{if(!PV_MODE&&!busy&&GG.on)input.click()};
  if(!PV_MODE&&GG.on){
    const sync=()=>{if(!document.hidden){void pull();if(record(leerCacheLocal(PENDING)?.[VIEWER()]))void upload()}};
    window.addEventListener('unlocked',sync);
    window.addEventListener('online',sync);
    window.addEventListener('viewerchange',sync);
    document.addEventListener('visibilitychange',sync);
    pollVisible(pull,60000);
  }

  function editor(title){
    if(PV_MODE||VIEWER()!=='yo')return;
    if(window.EDITOR_OPEN)return window.EDITOR_OPEN(title);
    const url=new URL(location.href);
    url.searchParams.set('editar','');
    url.searchParams.set('panel','configuracion');
    if(title)url.searchParams.set('entrada',title);
    url.searchParams.delete('ir');
    location.assign(url.href);
  }
  const duoTitle=(id)=>{
    const sec=$(id);
    return (sec?.querySelector(':scope>h2')||sec?.querySelector('h2,.daily-l'))?.textContent.trim()||id;
  };
  // Solo secciones que los dos ven: «ella» la esconde a Ale (no la vería quien la recibe o escribe) y «dos» a ambos.
  const duoVisible=id=>!['ella','dos'].includes(C.ocultas?.[id]);
  const duoRows=()=>DUO.filter(([id])=>$(id)&&duoVisible(id)).map(([id])=>[duoTitle(id),()=>CONFIG_GO('duo:'+id),id==='vales'?'vales':'cartas']);
  const configTitles={config:'Configuración y actividad',foto:'Editar perfil',notificaciones:'Notificaciones',acerca:'Acerca de',
    orden:'Reordenar cuadrícula',archivo:'Archivo',candado:'Candado y huella',apariencia:'Tamaño de letra y modo ligero',
    comovamos:'Cómo vamos',buscarsecciones:'Buscar secciones',novedades:'Novedades',recuerdos:'Recuerdos de hace un año'};
  const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es-MX');
  function row(label,action,icon){
    return h('button',{type:'button',onclick:action},h('span',{class:'config-icon',html:icoSVG(icon,20)}),h('span',null,label),h('span',{class:'config-chevron','aria-hidden':'true'},'›'));
  }
  const ICONO_SECCION={cumple:'pastel',cumpleyo:'pastel',sanvalentin:'corazon',pregunta:'pregunta',cancion:'musica',momentos:'galeria',
    probable:'juntos',ruleta:'dado',comida:'comida',bebes:'bebes',kanban:'planes',importarListas:'listas',actividad:'vamos',reset:'undo'};
  function groups(){
    const jon=!PV_MODE&&VIEWER()==='yo';
    const special=new Map([
      ['Página inactiva','cuenta'],['Nombres, fecha y candado','cuenta'],
      ['Avisos a tu celular','avisos'],['Respaldo y tokens','actividad'],
    ]);
    const pairs=[
      ['Tu cuenta',[
        ['Foto y nombre',()=>CONFIG_GO('foto'),'persona'],
        ['Candado y huella',()=>CONFIG_GO('candado'),'candado'],
        ...(jon?[['Página inactiva',()=>editor('Página inactiva'),'pause']]:[])
      ]],
      ['Para '+name(VIEWER()==='yo'?'ella':'yo'),duoRows()],
    ];
    if(jon){
      const titles=new Map(TABNAV.TABS.map(([k,,label])=>[k,label]));
      const byTab=new Map();
      const other=[];
      let fallback='inicio';
      for(const sec of SCHEMA){
        if(sec.g){
          fallback=({Inicio:'inicio',Recuerdos:'recuerdos',Decidir:'juntos',Planes:'juntos'})[sec.g];
          continue;
        }
        if(special.has(sec.t)||sec.special==='ocultas')continue;
        // Las secciones ocultas (para Ale o para los dos) no salen aquí: se vuelven a mostrar en «Ocultar secciones».
        const secId=sec.sec||(sec.special==='kanban'?'planes':null);
        if(secId&&!duoVisible(secId))continue;
        const tab=$(sec.sec)?.dataset.tab||fallback;
        const entry=[sec.label||sec.t,()=>editor(sec.t),ICONO_SECCION[sec.sec||sec.special]||'editar'];
        if(!titles.has(tab)){other.push(entry);continue}
        if(!byTab.has(tab))byTab.set(tab,[]);
        byTab.get(tab).push(entry);
      }
      for(const [tab,label] of titles)if(byTab.has(tab))pairs.push(['Secciones · '+label,byTab.get(tab)]);
      pairs.push(['Administrar secciones',[
        ['Secciones vacías',()=>editor('vacias'),'recuerdos'],
        ['Fechas de las secciones',()=>editor('Fechas de las secciones'),'planes'],
        ['Ocultar secciones',()=>editor('Ocultar secciones'),'ojoOff'],
        ['Fecha de inicio y código',()=>editor('Fecha de inicio y código'),'cuentas'],
        ...other,['Publicar cambios',()=>editor(),'send']
      ]]);
    }
    if(SESION.activa())pairs.push(['Privacidad',[['Sesión y PIN',()=>SESION.abrirAjustes(),'candado']]]);
    pairs.push(
      ['Notificaciones',[
        ['Preferencias de avisos',()=>CONFIG_GO('notificaciones'),'avisos'],
        ...(jon?[['Avisos a tu celular',()=>editor('Avisos a tu celular'),'sonido']]:[])
      ]],
      ['Apariencia y accesibilidad', [['Tamaño de letra y modo ligero',()=>CONFIG_GO('apariencia'),'letra']]],
      ['Actividad',[
        ['Archivo',()=>CONFIG_GO('archivo'),'archivo'],
        ['Cómo vamos',()=>CONFIG_GO('comovamos'),'vamos'],['Buscar secciones',()=>CONFIG_GO('buscarsecciones'),'buscar'],
        ...(jon?[['Respaldo y tokens',()=>editor('Respaldo y tokens'),'nube']]:[]),
        ...(!PV_MODE?[['Recuerdos de hace un año',()=>CONFIG_GO('recuerdos'),'recuerdos']]:[]),
        ['Novedades',()=>CONFIG_GO('novedades'),'burbuja']
      ]],
      ...(!$('verBox').classList.contains('oculta')?[['Acerca de',[['Versión de la app',()=>CONFIG_GO('acerca'),'ajustes']]]]:[])
    );
    return pairs;
  }
  const search=$('configBuscar'), groupList=$('configGrupos');
  function drawGroups(){
    const query=norm(search.value.trim());
    const nodes=groups().flatMap(([title,entries])=>{
      const matches=entries.filter(([label])=>norm(title+' '+label).includes(query));
      return matches.length?[h('div',{class:'config-grupo'},h('h3',null,title),matches.map(([label,action,icon])=>row(label,action,icon)))]:[];
    });
    groupList.replaceChildren(...(nodes.length?nodes:[h('p',{class:'nb-empty',role:'status'},'No hay opciones que coincidan.')]));
  }
  search.oninput=drawGroups;
  let renderedView;
  window.PERFIL_PAINT=view=>{
    const edit=view.startsWith('duo:')?view.slice(4):null;
    $('configTitulo').textContent=edit?duoTitle(edit):(configTitles[view]||configTitles.config);
    $('configIndice').hidden=view!=='config';
    $('configFoto').hidden=view!=='foto';
    $('configDuo').hidden=!edit;
    $('misavisos').hidden=view!=='notificaciones';
    $('configAcerca').hidden=view!=='acerca';
    $('configOrden').hidden=view!=='orden';
    $('configArchivo').hidden=view!=='archivo';
    $('configCandado').hidden=view!=='candado';
    $('configApariencia').hidden=view!=='apariencia';
    $('configComoVamos').hidden=view!=='comovamos';
    $('configBuscarSecciones').hidden=view!=='buscarsecciones';
    $('configNovedades').hidden=view!=='novedades';
    $('configRecuerdos').hidden=view!=='recuerdos';
    if(view!==renderedView){
      if(view==='comovamos')window.PR_CONFIG?.();
      if(view==='buscarsecciones')window.IDX_CONFIG?.();
      if(view==='novedades')window.NOVEDADES_CONFIG?.();
    }
    if(view==='orden'&&view!==renderedView)window.ORDEN_ABRIR?.();
    if(view==='acerca')$('configAcercaWeb').hidden=!!$('verBox')?.innerHTML.trim();
    $('perfilRecibidos').hidden=view!=='recibidos';
    $('perfilVerRecibidos').setAttribute('aria-pressed',String(view==='recibidos'));
    $('perfilVerFotos').setAttribute('aria-pressed',String(view==='fotos'));
    $('perfilVerGuardadas').setAttribute('aria-pressed',String(view==='guardadas'));
    document.querySelectorAll('#configDuo [data-duo-editor]').forEach(panel=>{panel.hidden=panel.dataset.duoEditor!==edit});
    if(view==='config'&&view!==renderedView)drawGroups();
    if(edit&&view!==renderedView){
      requestAnimationFrame(()=>document.querySelectorAll('#configDuo [data-duo-editor]:not([hidden]) textarea').forEach(autosize));
    }
    if(view==='recibidos'&&view!==renderedView){
      const entries=DUO.filter(([id])=>{
        const sec=$(id);return sec&&!sec.hidden&&!sec.matches('.oculta,.fuera');
      });
      const other=VIEWER()==='yo'?'ella':'yo';
      $('perfilRecibidos').replaceChildren(h('div',{class:'perfil-otro'},
        h('span',{class:'tab-avatar','data-perfil-otro':'','aria-hidden':'true'}),h('h3',null,'De '+name(other))),
        ...entries.map(([id])=>row(duoTitle(id),()=>DUO_GO(id,'a'),id==='vales'?'vales':'cartas')));
    }
    const otherAvatar=$('perfilRecibidos').querySelector('[data-perfil-otro]');
    if(otherAvatar&&view==='recibidos')avatar(otherAvatar,VIEWER()==='yo'?'ella':'yo');
    if(view==='foto'){
      avatar($('configAvatar'),VIEWER());$('configNombre').textContent=name(VIEWER());
      // Como Instagram: los datos van en recuadros; solo Jon (fuera de la vista previa) los puede tocar para editarlos.
      const jon=!PV_MODE&&VIEWER()==='yo';
      $('configJuntos').textContent=CAL.valid(C.inicio)?fdate(C.inicio):'—';
      for(const [id,title] of [['configCampoNombre','Nombre visible'],['configCampoJuntos','Juntos desde']]){
        $(id).disabled=!jon;$(id).onclick=jon?()=>editor(title):null;
      }
      $('configReordenar').hidden=!(jon&&GAL.reorder);
      $('configReordenar').onclick=()=>CONFIG_GO('orden');
    }
    paintUpload();
    renderedView=view;
  };
  for(const [id,icon,action] of [
    ['perfilConfig','menu',()=>{search.value='';CONFIG_GO()}],['perfilCambiarFoto','agregar',null],
    ['perfilVerFotos','cuadricula',()=>PERFIL_GO('fotos')],['perfilVerRecibidos','cartas',()=>PERFIL_GO('recibidos')],
    ['perfilVerGuardadas','guardar',()=>PERFIL_GO('guardadas')],
    ['configAtras','atras',()=>{if(!NAV_HISTORY.back())PERFIL_GO('fotos')}]
  ]){
    $(id).innerHTML=icoSVG(icon,24);
    if(action)$(id).onclick=action;
  }
  $('perfilEditar').onclick=()=>CONFIG_GO('foto');
  window.addEventListener('viewerchange',()=>{if(PERFIL_VIEW()==='config')drawGroups()});
  if(!PV_MODE&&!GG.on)status.textContent='Activa el guardado compartido para cambiar tu foto.';
  paintUpload();
})();
/* Reordenar cuadrícula (solo Jon): arrastrar una publicación o tocar su nuevo lugar. */
{
  const grid=document.getElementById('ordenFotos'), save=document.getElementById('ordenGuardar'), status=document.getElementById('ordenEstado');
  let orden=[], inicial='', sel=null, cells=new Map(), sesion=0, guardando=false;
  const salir=()=>{sesion++;if(!NAV_HISTORY.back())CONFIG_GO('foto')};
  function celda(post){
    const [it]=post.media, count=post.media.length;
    let c=cells.get(post.id);
    if(!c){
      const num=h('b'), button=h('button',{type:'button','data-orden':post.id});
      c={button,num};cells.set(post.id,c);
    }
    if(c.coverId!==it.id||c.src!==it.src||c.count!==count||c.poster!==it.portada){
      c.button.replaceChildren();
      PUBS.cover(c.button,post);
      c.button.append(c.num);
      Object.assign(c,{coverId:it.id,src:it.src,count,poster:it.portada});
    }
    return c;
  }
  function pintar(){
    const byId=new Map(PUBS.lista('orden').map(post=>[post.id,post]));
    const nodes=orden.map((id,i)=>{const c=celda(byId.get(id));
      c.num.textContent=String(i+1);
      c.button.setAttribute('aria-label','Publicación '+(i+1)+' de '+orden.length+(sel===id?', elegida, toca otra para ponerla en su lugar':''));
      c.button.setAttribute('aria-pressed',String(sel===id));
      c.button.classList.toggle('orden-sel',sel===id);
      return c.button});
    if(nodes.some((n,i)=>grid.children[i]!==n)||grid.children.length!==nodes.length)grid.replaceChildren(...nodes);
    save.disabled=guardando||orden.join()===inicial;
    grid.setAttribute('aria-busy',String(guardando));
  }
  function mover(id,to){
    const from=orden.indexOf(id);
    if(from<0||to<0||to>=orden.length||from===to)return;
    orden.splice(from,1);orden.splice(to,0,id);pintar();
  }
  window.ORDEN_ABRIR=()=>{
    sesion++;status.textContent='';sel=null;cells=new Map();
    orden=PUBS.lista('orden').map(post=>post.id);inicial=orden.join();
    if(PV_MODE||VIEWER()!=='yo'||!GAL.reorder){orden=[];status.textContent='Solo Jon puede cambiar el orden.'}
    pintar();
  };
  // Conserva los movimientos locales si llegan cambios a la cuadrícula mientras se edita.
  for(const ev of ['indice-fotos','foto-lista','publicaciones-cambio'])window.addEventListener(ev,()=>{
    if(PERFIL_VIEW()!=='orden'||PV_MODE||VIEWER()!=='yo'||!GAL.reorder)return;
    const vivas=PUBS.lista('orden').map(post=>post.id), set=new Set(vivas);
    orden=orden.join()===inicial?vivas:[...vivas.filter(id=>!orden.includes(id)),...orden.filter(id=>set.has(id))];
    if(!set.has(sel))sel=null;
    inicial=vivas.join();pintar();
  });
  // Tocar: elegir y luego tocar el lugar nuevo. Flechas del teclado: mover la elegida.
  let sinClic=false;
  grid.addEventListener('click',e=>{
    const b=e.target.closest('[data-orden]');if(!b||guardando)return;
    if(sinClic){sinClic=false;return}
    const id=b.dataset.orden;
    if(sel===null||sel===id){sel=sel===id?null:id;pintar();return}
    mover(sel,orden.indexOf(id));sel=null;pintar();
  });
  grid.addEventListener('keydown',e=>{
    if(sel===null||guardando)return;
    const d={ArrowLeft:-1,ArrowUp:-3,ArrowRight:1,ArrowDown:3}[e.key];if(!d)return;
    e.preventDefault();mover(sel,Math.max(0,Math.min(orden.length-1,orden.indexOf(sel)+d)));
    cells.get(sel)?.button.focus();
  });
  // Mantener presionada y arrastrar (como Instagram). Si el dedo se mueve antes, es scroll normal.
  let drag=null, timer=null, start=null, last=null, raf=0;
  const fin=()=>{clearTimeout(timer);timer=null;cancelAnimationFrame(raf);
    if(drag){cells.get(drag)?.button.classList.remove('orden-arrastre');sinClic=true;setTimeout(()=>{sinClic=false},400)}
    drag=null;start=null};
  grid.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-orden]');if(!b||e.button>0||guardando)return;
    start={x:e.clientX,y:e.clientY,id:b.dataset.orden,pid:e.pointerId};last={x:e.clientX,y:e.clientY};
    clearTimeout(timer);
    timer=setTimeout(()=>{
      drag=start.id;sel=null;pintar();
      const btn=cells.get(drag)?.button;btn?.classList.add('orden-arrastre');
      try{grid.setPointerCapture(start.pid)}catch(err){}
      try{navigator.vibrate?.(15)}catch(err){}
      const paso=()=>{if(!drag)return;
        const y=last.y, m=90;
        if(y<m)window.scrollBy(0,-12);else if(y>innerHeight-m)window.scrollBy(0,12);
        raf=requestAnimationFrame(paso)};
      raf=requestAnimationFrame(paso);
    },320);
  });
  grid.addEventListener('pointermove',e=>{
    if(!start)return;last={x:e.clientX,y:e.clientY};
    if(!drag){if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>8){clearTimeout(timer);timer=null;start=null}return}
    const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('#ordenFotos [data-orden]');
    if(over&&over.dataset.orden!==drag)mover(drag,orden.indexOf(over.dataset.orden));
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])grid.addEventListener(ev,fin);
  document.addEventListener('touchmove',e=>{if(drag)e.preventDefault()},{passive:false});
  grid.addEventListener('contextmenu',e=>{if(start||drag)e.preventDefault()});
  document.getElementById('ordenCancelar').onclick=salir;
  save.onclick=async()=>{
    if(save.disabled)return;
    const posts=PUBS.lista('todas'), byId=new Map(posts.map(post=>[post.id,post.media]));
    const visible=orden.values();
    const ids=posts.flatMap(post=>(post.record?.ar?post.media:byId.get(visible.next().value)).map(it=>it.id));
    const mia=sesion, sigue=()=>mia===sesion&&PERFIL_VIEW()==='orden';
    guardando=true;pintar();status.textContent='Guardando…';
    try{
      if(!await GAL.reorder(ids))throw new Error('sin guardar');
      if(!sigue()){guardando=false;return}
      inicial=orden.join();status.textContent='Orden guardado';
      // Sigue bloqueada hasta cerrar: nada se mueve después de anunciar «Orden guardado».
      setTimeout(()=>{guardando=false;if(sigue())salir()},500);
      return;
    }catch(e){if(sigue())status.textContent='No se pudo guardar ahorita. Revisa tu internet e intenta de nuevo.'}
    guardando=false;if(mia===sesion)pintar();
  };
}
/* Como Instagram: al bajar en el perfil se esconden la barra de arriba y las pestañas; al subir un poco vuelven. */
{
  const body=document.body, bar=document.querySelector('#perfil .perfil-barra'), before=document.querySelector('#perfil .perfil-acciones');
  let lastY=window.scrollY, queued=false;
  const set=on=>{if(body.classList.contains('perfil-barra-fuera')!==on)body.classList.toggle('perfil-barra-fuera',on)};
  function check(){
    queued=false;
    const y=window.scrollY, dy=y-lastY;
    if(!body.classList.contains('perfil-on')||!bar||!before){set(false);lastY=y;return}
    // Solo cuando las pestañas ya quedaron pegadas arriba; antes, el perfil se ve completo.
    const stuck=before.getBoundingClientRect().bottom<=parseFloat(getComputedStyle(bar).top)+bar.offsetHeight+1;
    if(!stuck||y<=0)set(false);
    else if(dy>6)set(true);
    else if(dy<-6)set(false);
    if(Math.abs(dy)>6||!stuck)lastY=y;
  }
  window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(check)}},{passive:true});
  new MutationObserver(()=>{if(!body.classList.contains('perfil-on'))set(false)}).observe(body,{attributes:true,attributeFilter:['class']});
}
