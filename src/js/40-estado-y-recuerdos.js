/* ====== Hojas de Estado y Recuerdos ====== */
function hojaLocal(id,title,content,action){
  const done=h('button',{type:'button',class:'btn small',autofocus:true},'Cerrar');
  const buttons=h('div',{class:'hoja-local-botones'},done);
  if(action)buttons.append(action);
  const sheet=h('dialog',{id,class:'th-box hoja-local','aria-labelledby':id+'-titulo'},
    h('h3',{id:id+'-titulo'},title),content,buttons);
  const lock=new MutationObserver(()=>{if(document.body.classList.contains('locked'))close()});
  const back=()=>{if(history.state?.hojaLocal!==id)sheet.close()};
  function close(after){
    sheet.close();
    if(history.state?.hojaLocal===id){
      if(after)window.addEventListener('popstate',after,{once:true});
      history.back();
    }else if(after)after();
  }
  done.onclick=()=>close();
  sheet.addEventListener('cancel',e=>{e.preventDefault();close()});
  sheet.addEventListener('close',()=>{
    lock.disconnect();
    window.removeEventListener('popstate',back);
    sheet.remove();
  },{once:true});
  document.body.append(sheet);
  sheet.showModal();
  history.pushState({...history.state,hojaLocal:id},'');
  window.addEventListener('popstate',back);
  lock.observe(document.body,{attributes:true,attributeFilter:['class']});
  return close;
}

let pruebaAvisosEnCurso=false;
async function probarAvisosPropios(topicEditado){
  if(PV_MODE||VIEWER()!=='yo'||document.body.classList.contains('locked'))return '';
  if(pruebaAvisosEnCurso)return 'Ya hay una prueba en curso.';
  if(topicEditado!==undefined&&topicEditado!==String(AV.ntfy||'').trim())return 'Publica los cambios antes de probar.';
  const topic=String(AV.ntfy||'').trim();
  if(!/^[a-zA-Z0-9_-]+$/.test(topic)||topic===String(AV.ntfyElla||'').trim()){
    return 'No se publicó; revisa el topic de tus avisos.';
  }
  const texto='🔔 Prueba de avisos', inicio=performance.now(), desde=Math.floor(Date.now()/1000);
  const abortar=new AbortController(), {signal}=abortar;
  const limite=setTimeout(()=>abortar.abort(),12000);
  pruebaAvisosEnCurso=true;
  try{
    const post=await NTFY({topic,message:texto},{pruebaPropia:true,signal});
    if(!post.ok)throw new Error();
    const enviado=await post.json().catch(()=>null);
    const url=new URL(encodeURIComponent(topic)+'/json',NTFY_SERVER);
    url.searchParams.set('poll','1');
    // El cursor por ID empieza después de ese aviso; la ventana corta sí lo incluye.
    url.searchParams.set('since','30s');
    if(enviado?.id)url.searchParams.set('id',enviado.id);
    const consulta=await fetch(url,{signal,cache:'no-store'});
    if(!consulta.ok)throw new Error();
    let confirmado=false;
    for(const linea of (await consulta.text()).split('\n')){
      let aviso;
      try{aviso=JSON.parse(linea)}catch(e){continue}
      if(aviso?.event!=='message'||aviso.topic!==topic||!aviso.message?.startsWith('nl1:'))continue;
      if(enviado?.id){if(aviso.id===enviado.id){confirmado=true;break}continue}
      if(!Number.isFinite(aviso.time)||aviso.time<desde||aviso.time>Math.floor(Date.now()/1000))continue;
      if(enviado?.message&&aviso.message!==enviado.message)continue;
      try{
        const bytes=Uint8Array.from(atob(aviso.message.slice(4)),c=>c.charCodeAt(0));
        const contenido=JSON.parse(new TextDecoder().decode(await decBuf(bytes)));
        if(contenido.prueba===true&&contenido.m===texto){confirmado=true;break}
      }catch(e){}
    }
    if(!confirmado)throw new Error();
    const segundos=((performance.now()-inicio)/1000).toLocaleString('es-MX',{maximumFractionDigits:1});
    return 'Publicado en ntfy en '+segundos+' s. Si te llegó la notificación, todo funciona.';
  }catch(e){return 'No se publicó; revisa la conexión y tus avisos.'}
  finally{
    clearTimeout(limite);
    pruebaAvisosEnCurso=false;
  }
}
window.probarAvisosPropios=probarAvisosPropios;

function controlPruebaAvisos(){
  const boton=h('button',{type:'button',class:'btn small'},'Probar avisos');
  const estado=h('p',{role:'status'});
  boton.onclick=async()=>{
    boton.disabled=true;
    estado.textContent='Probando tus avisos…';
    try{estado.textContent=await probarAvisosPropios()}
    finally{boton.disabled=false}
  };
  return h('div',{class:'estado-avisos'},boton,estado);
}

function controlRevisionSincronizacion(){
  const boton=h('button',{type:'button',class:'btn small'},'Revisar sincronización');
  const estado=h('p',{role:'status'});
  boton.onclick=async()=>{
    if(PV_MODE||VIEWER()!=='yo')return;
    if(!GG.on){estado.textContent='Falta configurar el guardado compartido.';return}
    if(navigator.onLine===false){estado.textContent='Sin internet. Revisa tu conexión.';return}
    boton.disabled=true;
    estado.textContent='Escribiendo y leyendo la prueba…';
    const inicio=performance.now(), u=Date.now();
    try{
      await GG.update('diag.bin',()=>({u}));
      const r=await GG.pull('diag.bin',true);
      estado.textContent=r?.u===u
        ?'Funciona: escribió y leyó en '+((performance.now()-inicio)/1000).toLocaleString('es-MX',{maximumFractionDigits:2})+' s'
        :'Se escribió la prueba, pero la lectura no la confirmó.';
    }catch(e){
      estado.textContent=e.status===401||e.status===403?'GitHub rechazó el acceso. Revisa el token y sus permisos.':
        e.status===404?'No se encontró el gist compartido.':
        e.status?'GitHub respondió con un error ('+e.status+').':
        e instanceof TypeError?'No se pudo conectar con GitHub. Revisa tu conexión.':
        'No se pudo leer o descifrar la prueba.';
    }finally{boton.disabled=false}
  };
  return h('div',{class:'estado-avisos'},boton,estado);
}

function abrirEstado(versionAle,{ask,askTick}){
  if(PV_MODE||VIEWER()!=='yo'||document.body.classList.contains('locked')||document.getElementById('estado-app'))return;
  const rows=h('dl',{class:'estado-filas','aria-live':'polite'});
  const fecha=t=>new Date(t).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'});
  function render(){
    const row=(label,value,bad=false)=>h('div',null,h('dt',null,label),h('dd',bad?{class:'estado-problema'}:null,value));
    const now=Date.now(), ok=+LS.get('respaldo-auto-t'), attempt=+LS.get('respaldo-auto-intento');
    const pending=[];
    try{
      for(const key of Object.keys(localStorage)){
        if(key.startsWith('gg-pend:'))pending.push(key);
      }
    }catch(e){}
    const {v,actual,reciente,pendiente:actualizar}=versionAle(), last=Math.max(+v?.u||0,ultimaPresenciaAle());
    const configured=!!String(AV.ntfyElla||'').trim(), offline=navigator.onLine===false;
    const version=h('div',null,actual,reciente?h('small',null,'Más reciente: '+reciente):null,
      actualizar?h('button',{type:'button',class:'btn small ver-ask',onclick:ask},'Pedirle que actualice'):null,
      h('small',{class:'ver-ask-msg',role:'status'}));
    const compatible=NTFY_ENC('ella');
    const status=ok?fecha(ok)+' · guardado correctamente':'Sin respaldo semanal guardado';
    rows.replaceChildren(
      row('Último respaldo semanal',status,!ok||now-ok>9*864e5),
      ...(attempt>ok?[row('Último intento',fecha(attempt)+' · sin éxito confirmado',true)]:[]),
      row('Pendientes de GitHub',pending.length?pending.sort().map(k=>k.slice(8)).join(', '):'Nada pendiente',
        pending.some(k=>pendingSince.has(k)&&now-pendingSince.get(k)>3600e3)),
      row('Última vez que abrió '+C.ella,last?fecha(last):'Sin registro'),
      row('App de Ale',version),
      row('Avisos a '+C.ella,configured?'Configurado':'Sin configurar',!configured),
      row('Cifrado de avisos (v26 o posterior)',compatible?'Compatible':v?'Actualización necesaria':'Versión sin confirmar',!!v&&!compatible),
      row('Conexión',offline?'Sin internet':'En línea',offline)
    );
    askTick();
  }
  hojaLocal('estado-app','Estado',h('div',null,rows,controlPruebaAvisos(),controlRevisionSincronizacion(),historialAvisos()));
  render();
  const events=['online','offline','backupchange','uso','storage'];
  for(const event of events)window.addEventListener(event,render);
  const tick=setInterval(render,10000);
  rows.closest('dialog').addEventListener('close',()=>{
    clearInterval(tick);
    for(const event of events)window.removeEventListener(event,render);
  },{once:true});
}

(function(){
  if(PV_MODE)return;
  const pref='recuerdo-activo:'+VIEWER();
  const check=h('input',{type:'checkbox',role:'switch'});
  const enabled=()=>LS.get(pref)!=='0';
  check.checked=enabled();
  check.onchange=()=>LS.set(pref,check.checked?'1':'0');
  document.getElementById('configRecuerdos')?.append(
    h('label',{class:'th-lite'},h('b',null,'Recuerdos de hace un año'),check)
  );

  if(EDIT)return;
  const abiertos=overlaysCandado+', dialog[open], [role="dialog"].open, #hoyOv.open, .pr-sheet.open, .pend-ov.open, .idx-ov, .an-ov, .al-ov, .al-big, .celebrate.open, .sh-ask';
  const locked=()=>document.body.classList.contains('locked');
  const visible=id=>{
    const sec=document.getElementById(id), flag=C.ocultas?.[id];
    return sec&&!sec.hidden&&!sec.matches('.oculta,.fuera')&&flag!=='dos'&&(flag!=='ella'||VIEWER()!=='ella');
  };
  function recuerdos(today){
    const matches=[], fallback=new Map([6,1].map(n=>[CAL.shiftMonth(today,-n),n]));
    function add(id,item,date,body,photo){
      if(!item||item.x||!publicadoHoy(item,today)||!visible(id)||(!body&&!photo))return;
      const day=typeof date==='string'?date:Number.isFinite(date)&&date>0?DK(MXD(date)):'';
      if(!CAL.valid(day)||day>=today)return;
      const months=day.slice(5)===today.slice(5)
        ?12*(Number(today.slice(0,4))-Number(day.slice(0,4)))
        :fallback.get(day);
      if(months)matches.push({id,day,body,photo,months});
    }
    for(const photo of GAL.items){
      if(esVideoMomento(photo))continue;
      add('momentos',photo,diaFotoGaleria(photo),photo.titulo||photo.pie||photo.t||'Una foto de nuestra galería',
        photo.src||photo.own?()=>fuenteFotoGaleria(photo):null);
    }
    for(const item of datosLocales('diario-cache')){
      if(item&&NEWER(item,'rdi'))add('diario',item,item.d||item.a,item.t,item.ph?()=>GG.photo(item.ph):null);
    }
    for(const cache of ['planes-cache','fotoreto-cache','bingo-cache']){
      for(const item of datosLocales(cache)){
        const photo=cache==='planes-cache'?(item?.ph||item?.phy):item?.g;
        if(photo)add('albumes',item,item.d||item.a,item.n||item.t||'Una foto de nuestros álbumes',()=>GG.photo(photo));
      }
    }
    for(const item of indexChat())add('chat',item,item.a,item.t);
    for(const item of indexNotes())add('buzon',item,item.a,item.t);
    for(const item of indexDuoLetters())add(item.id,item,item.fecha||item.a,item.t);
    for(const item of datosLocales('parajon-cache')){
      if(item?.k==='msg'&&(item.para||'yo')===VIEWER()&&NEWER(item,'rpj'))
        add('hoy',item,item.a,FILL(item.t));
    }
    if(VIEWER()==='ella'){
      for(const item of C.programados){
        if(item.campo==='mensajesDia')add('hoy',item,item.desde,FILL(pubTexto(item)));
      }
    }else{
      for(const item of datosLocales('especiales-cache')){
        const year=/^sv-ella-(\d{4})$/.exec(item?.id)?.[1];
        if(year)add('sanvalentin',item,year+'-02-14',item.t);
      }
    }
    for(const item of EVS.all())add('viene',item,item.f,item.t);
    for(const item of datosLocales('historia-cache'))
      add('historia',item,item.d,item.t,item.g?()=>GG.photo(item.g):null);
    add('aniversario',{},C.inicio,'El día que empezó todo');
    add('cumple',{},C.cumple,'Cumpleaños de '+C.ella);
    add('cumpleyo',{},C.cumpleYo,'Cumpleaños de '+C.yo);
    const priority=m=>m===6?1:m===1?2:0;
    return matches.sort((a,b)=>priority(a.months)-priority(b.months)||b.day.localeCompare(a.day)||Number(!!b.photo)-Number(!!a.photo));
  }

  let shown='', timer;
  function show(attempt=0){
    clearTimeout(timer);
    const today=DK(MXD());
    if(!enabled()||shown===today||LS.get('recuerdo-dia')===today)return;
    if(document.hidden||locked())return;
    if(document.querySelector(abiertos)){
      timer=setTimeout(show,3000);
      return;
    }
    const item=recuerdos(today)[0];
    if(!item){
      if(attempt<3)timer=setTimeout(()=>show(attempt+1),3000);
      return;
    }
    const n=item.months, years=n/12;
    const title='Hace '+(n===1?'1 mes':n===6?'6 meses':years+(years===1?' año':' años'));
    const content=h('div',{class:'recuerdo-contenido'});
    const caption=String(item.body||'').replace(/\s+/g,' ').trim();
    content.append(h('p',null,caption.length>160?caption.slice(0,157)+'…':caption||'Una foto de nuestro diario'));
    const go=h('button',{type:'button',class:'btn small'},'Ir a la sección');
    const close=hojaLocal('recuerdo-hoja',title,content,go);
    go.onclick=()=>close(()=>{
      if(locked())return;
      if(typeof GOTO==='function')GOTO(item.id);
      else document.getElementById(item.id)?.scrollIntoView({behavior:'smooth'});
    });
    if(item.photo){
      const img=h('img',{alt:'Foto del recuerdo',decoding:'async',hidden:true});
      img.onload=()=>{img.hidden=false};
      img.onerror=()=>img.remove();
      content.prepend(img);
      item.photo().then(src=>{if(src&&img.isConnected)img.src=src}).catch(()=>img.remove());
    }
    shown=today;
    LS.set('recuerdo-dia',today);
  }

  Promise.all([arranqueListo,bienvenidaLista]).then(()=>{
    const wait=()=>{clearTimeout(timer);timer=setTimeout(show,2000)};
    if(!locked())wait();
    window.addEventListener('unlocked',wait);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!locked())wait()});
  });
})();
