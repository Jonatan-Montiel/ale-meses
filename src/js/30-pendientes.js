/* ====== Lo nuevo del otro en la campana (para Ale y para Jon) ====== */
(function(){
  let show=()=>{};
  const S=window.ACT=SHARED('actividad.bin','e','actividad-cache',400,()=>{show();window.dispatchEvent(new Event('actividad'))},{preserve:x=>avisoRetirado(x.k,x.t)});
  window.ACT_PUT=(t,k,w)=>{if(avisoRetirado(k,t))return;const now=Date.now();
    if(k==='entrada'){const id=(w==='ella'?'in:':'in:yo:')+DK(MXD()),ex=S.all().find(x=>x.id===id);if(ex){ex.n=(ex.n||1)+1;ex.a=ex.u=now;S.save()}else S.add({id,k,w,n:1,t,a:now,u:now});return}
    S.add({id:UID(),t,k,w,a:now,u:now})};
  ACT_Q.splice(0).forEach(x=>ACT_PUT(...x));
  const ELLA=VIEWER()==='ella', fromOther=x=>VIEWER()==='ella'?x.w!=='ella':x.w==='ella';
  window.addEventListener('viewerchange',()=>show());
  // lo que ya tiene su propio pendiente en la campana no se repite
  const DUP=x=>['probable','pregunta'].includes(x.k)||
    x.k==='fotocom'&&/comentó/.test(x.t||'')||
    x.k==='parajon'&&/te dejó una carta: «Ábrela|te regaló un vale/.test(x.t||'');
  const seccion=x=>{
    if(x.k==='cumple'&&ELLA)return 'cumpleyo';
    return seccionAviso(x.k);
  };
  let seen=new Set(); try{seen=new Set(JSON.parse(localStorage.getItem('act-visto')||'[]'))}catch(e){}
  let since=+(localStorage.getItem('act-desde')||0); if(!since){since=PV_MODE?0:Date.now();if(!PV_MODE)try{localStorage.setItem('act-desde',String(since))}catch(e){}}
  const save=()=>{if(PV_MODE)return;try{localStorage.setItem('act-visto',JSON.stringify([...seen].slice(-300)))}catch(e){}};
  const sk=x=>x.id+'@'+(x.u||0);
  let borradas=new Set(); try{borradas=new Set(JSON.parse(localStorage.getItem('act-borrados')||'[]'))}catch(e){}
  const borrar=x=>{
    borradas.add(sk(x));seen.add(sk(x));save();
    if(!PV_MODE)try{const vivas=new Set(S.all().map(sk));localStorage.setItem('act-borrados',JSON.stringify([...borradas].filter(k=>vivas.has(k))))}catch(e){}
    show();
  };
  // Android manda «n:tipo\nmensaje».
  window.GO_ANY=g=>{
    g=String(g||'');
    if(/^(n:)?actualizar(\n|$)/.test(g)&&window.VER_GO)return window.VER_GO();
    if(g==='asistente')return window.ASISTENTE_ABRIR?.();
    // La notificación que junta varias abre la campana, donde está cada una.
    if(g==='pendientes')return document.getElementById('navAvisos').click();
    if(!g.startsWith('n:'))return GOTO(seccion({k:g})||g);
    const i=g.indexOf('\n'), k=g.slice(2,i<0?undefined:i);
    return ir({k,t:i<0?'':g.slice(i+1)});
  };
  const sidA=x=>{
    if(x.k==='entrada')return null;
    if(x.k==='parajon')return duoDestinoAviso(x.t||'');
    if(x.k==='especial')return /año en números/.test(x.t||'')?'aniversario':'sanvalentin';
    return seccion(x)||null;
  };
  function ir(x){
    if(x.k==='parajon'&&!x.t)return GOTO('parajon');
    if(avisoRetirado(x.k,x.t))return GOTO('inicio');
    const id=sidA(x)||x.k, sec=document.getElementById(id);
    if(!ELLA&&sec?.classList.contains('oculta'))appToast('«'+(sec.querySelector('h2')?.textContent||'Esa sección')+'» está oculta. Puedes volver a mostrarla en Editar.',6000);
    return GOTO(id);
  }
  const hora=t=>new Date(t).toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit',timeZone:'America/Mexico_City'});
  const txt=x=>x.k==='entrada'?`👀 ${x.w==='ella'?C.ella:C.yo} entró a la app${x.n>1?' '+x.n+' veces'+(DK(MXD(x.a))===DK(MXD())?' hoy':'')+'. La última fue':''} a las ${hora(x.a)}`:x.t;
  let shown=[], shownKey, expiry;
  /* Página de Notificaciones: todo lo guardado del otro, menos lo que se eliminó en este celular. */
  window.ACT_HIST=()=>{
    const wk=Date.now()-7*864e5;
    return S.all().filter(x=>!x.x&&x.a&&fromOther(x)&&!avisoRetirado(x.k,x.t)&&!borradas.has(sk(x)))
      .map(x=>({k:'act-'+x.id,n:1,t:txt(x),at:x.a,sid:sidA(x),nueva:!DUP(x)&&x.a>since&&x.a>wk&&!seen.has(sk(x)),go:()=>ir(x),del:()=>borrar(x)}));
  };
  window.ACT_SEEN_ALL=()=>{S.all().filter(x=>!avisoRetirado(x.k,x.t)).forEach(x=>seen.add(sk(x)));save();show()};
  show=function(){
    clearTimeout(expiry);
    if(document.hidden)return;
    const now=Date.now(), local=MXD(now), wk=now-7*864e5, today=DK(local);
    const live=S.all().filter(x=>!x.x&&fromOther(x)&&!avisoRetirado(x.k,x.t)&&!DUP(x)&&(x.k!=='entrada'||x.id===(x.w==='ella'?'in:':'in:yo:')+today)&&(x.a||0)>since&&(x.a||0)>wk&&!seen.has(sk(x))).sort((a,b)=>b.a-a.a).slice(0,20);
    let next=Infinity;
    for(const x of live){
      const until=x.a-wk;
      next=Math.min(next,until);
      if(x.k==='entrada')next=Math.min(next,(86400-local.getHours()*3600-local.getMinutes()*60-local.getSeconds())*1000);
    }
    if(Number.isFinite(next))expiry=setTimeout(show,Math.min(next,2147483647));
    const key=JSON.stringify(live);
    if(key===shownKey)return;
    shownKey=key;
    shown.forEach(k=>PEND.set(k,null)); shown=[];
    live.forEach(x=>{
      const k='act-'+x.id; shown.push(k);
      PEND.set(k,{n:1,t:txt(x),act:1,at:x.a,sid:sidA(x),del:()=>{seen.add(sk(x));save();show()},go:()=>{seen.add(sk(x));save();show();ir(x)}})});
  };
  show(); document.addEventListener('visibilitychange',()=>show());
})();

/* ====== Campana y página de Notificaciones ====== */
(function(){
  const bell=document.getElementById('navAvisos');
  bell.insertAdjacentHTML('afterbegin',icoSVG('avisos',24));
  const globe=bell.querySelector('b');
  function paintBellLabel(){
    const n=Number(globe.textContent);
    const count=n?', '+n+(n===1?' pendiente':' pendientes'):'';
    iconLabel(bell,'Avisos'+count+(bell.classList.contains('muted')?'. Avisos en pausa':''));
  }
  {
    let expiry, previous;
    function paintMute(){
      clearTimeout(expiry);
      if(document.hidden)return;
      const left=VIEWER()==='yo'?MUTE_E.get()-Date.now():0, muted=left>0;
      if(muted!==previous){
        previous=muted;bell.classList.toggle('muted',muted);paintBellLabel();
      }
      if(muted&&left<=2147483647)expiry=setTimeout(paintMute,left);
    }
    paintMute();
    window.addEventListener('muteElla',paintMute);
    window.addEventListener('viewerchange',paintMute);
    window.addEventListener('storage',e=>{if(!e.key||e.key==='mute-ella')paintMute()});
    document.addEventListener('visibilitychange',paintMute);
  }
  const ps=document.createElement('div'); ps.className='pend-ov';ps.setAttribute('role','dialog');ps.setAttribute('aria-modal','true');ps.setAttribute('aria-labelledby','notifTitulo');document.body.append(ps);
  let dis=new Set(); try{dis=new Set(JSON.parse(localStorage.getItem('pend-quitados')||'[]'))}catch(e){}
  const dk=v=>v.k+'|'+v.t;
  const seccionVisible=v=>{try{const id=window.SEC_OF&&SEC_OF(v),e=id&&document.getElementById(id);if(e&&((e.hidden&&id!=='misavisos')||e.classList.contains('oculta')||e.classList.contains('fuera')))return false}catch(x){}return true};
  const VIS=()=>PEND.all().filter(v=>!dis.has(dk(v))&&seccionVisible(v)); window.PEND_VIS=VIS;
  const quitar=v=>{if(v.del)v.del();else{dis.add(dk(v));if(!PV_MODE)try{localStorage.setItem('pend-quitados',JSON.stringify([...dis].slice(-200)))}catch(e){}}schedule();try{window.TABNAV&&TABNAV.refresh()}catch(e){}};
  function drawPause(){
    const host=document.getElementById('configPausa');
    host.replaceChildren();
    if(PV_MODE||VIEWER()!=='yo')return;
    const until=MUTE_E.get();
    const title=h('div',{class:'mute-t'},'Avisos a '+C.ella);
    const block=h('div',{class:'mute-e'},title);
    if(until){
      const date=new Date(until), today=new Date();
      title.textContent+=' en pausa'+(until>Date.now()+3e10?' hasta que los actives':
        (date.toDateString()===today.toDateString()?' a las ':' mañana a las ')+
        date.toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'}));
      block.append(h('button',{type:'button',class:'on',onclick:()=>MUTE_E.set(0)},'Volver a activar'));
    }else{
      title.textContent+=' activos. Pausar…';
      const tomorrow=()=>{const date=new Date();date.setHours(8,0,0,0);date.setDate(date.getDate()+1);return +date};
      for(const [label,value] of [['1 hora',()=>Date.now()+36e5],['3 horas',()=>Date.now()+108e5],
        ['Hasta mañana',tomorrow],['Hasta que los active',()=>9e15]]){
        block.append(h('button',{type:'button',onclick:()=>MUTE_E.set(value())},label));
      }
    }
    block.append(h('button',{type:'button',class:'on',onclick:avisosUnoPorUno},'Avisos de '+C.ella+' uno por uno'));
    host.append(block);
  }
  drawPause();
  window.addEventListener('viewerchange',drawPause);
  window.addEventListener('muteElla',drawPause);
  /* Los recordatorios de fechas solo viven en este celular; aquí queda su historial. */
  const FECHAS='avisos-historial';
  let fechas=datosLocales(FECHAS);
  const guardarFechas=()=>{fechas=fechas.slice(-200);if(!PV_MODE)LS.set(FECHAS,JSON.stringify(fechas))};
  PEND.on(()=>{
    const nuevas=PEND.all().filter(v=>v.fecha&&!fechas.some(x=>x.id===v.k));
    if(!nuevas.length)return;
    fechas.push(...nuevas.map(v=>({id:v.k,t:v.t,a:Date.now(),d:v.fecha})));guardarFechas();
  });
  const limpio=v=>String(v.t||'').replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u,'').trimStart();
  const recientes=new Set();
  let firma;
  function historial(){
    return [...(window.ACT_HIST?.()||[]),...(VIEWER()==='yo'?fechas:[]).map(x=>({k:x.id,t:x.t,at:x.a,fecha:x.d,
      nueva:PEND.all().some(v=>v.k===x.id),go:()=>FECHA_GO(x.d),del:()=>{
        fechas=fechas.filter(y=>y.id!==x.id);guardarFechas();
        // Sin esto, el recordatorio que sigue en la campana volvería a guardarse.
        PEND.set(x.id,null);
      }}))].filter(seccionVisible).sort((a,b)=>b.at-a.at);
  }
  const diaDe=at=>DK(MXD(at));
  const GRUPOS=[['Hoy',0],['Ayer',1],['Últimos 7 días',7],['Últimos 30 días',30],['Anteriores',Infinity]];
  function cuando(vs,dias){
    if(!vs[0].at)return '';
    const o={timeZone:'America/Mexico_City'}, d=new Date(vs[0].at), hora=d.toLocaleTimeString('es-MX',{...o,hour:'numeric',minute:'2-digit'});
    const fecha=dias<2?hora:d.toLocaleDateString('es-MX',{...o,weekday:'short',day:'numeric',month:'short',...(dias>300?{year:'numeric'}:{})})+', '+hora;
    return vs.length>1?vs.length+' veces, la última: '+fecha:fecha;
  }
  /* La fila se desliza con el desplazamiento del navegador: a la derecha queda el botón de eliminar. */
  function fila(vs,dias){
    const v=vs[0], foto=h('span',{class:'tab-avatar notif-foto','aria-hidden':'true'});
    if(v.fecha)foto.innerHTML=icoSVG('planes',22);
    else window.PERFIL_AVATAR?.(foto,VIEWER()==='yo'?'ella':'yo');
    const detalle=cuando(vs,dias), nueva=vs.some(x=>recientes.has(x.k));
    const li=h('li',{class:'notif-fila'},
      h('button',{type:'button',class:'notif-abrir',onclick:()=>{
        if(li.scrollLeft>8){li.scrollTo({left:0,behavior:'smooth'});return}
        abrir(v);
      }},foto,h('span',{class:'notif-t'},limpio(v),detalle?h('small',null,detalle):null),
        nueva?h('span',{class:'notif-punto',role:'img','aria-label':'Nueva'}):null),
      h('button',{type:'button',class:'notif-borrar','aria-label':'Eliminar: '+limpio(v),html:icoSVG('trash',24),onclick:()=>{
        const i=[...ps.querySelectorAll('.notif-fila')].indexOf(li);
        vs.forEach(x=>x.at?x.del():quitar(x));
        paint();
        (ps.querySelectorAll('.notif-abrir')[i]||ps.querySelector('.pend-x')).focus({preventScroll:true});
      }}));
    return li;
  }
  function verNuevas(){
    const nuevas=historial().filter(v=>v.nueva);
    if(!nuevas.length)return;
    nuevas.forEach(v=>recientes.add(v.k));
    window.ACT_SEEN_ALL?.();
    nuevas.forEach(v=>{if(v.fecha)PEND.set(v.k,null)});
  }
  function paint(){
    verNuevas();
    const pendientes=VIS().filter(v=>!v.act&&!v.fecha), todo=historial(), hoy=CAL.date(CAL.today());
    const nueva=JSON.stringify([CAL.today(),pendientes.map(dk),todo.map(v=>[v.k,v.t,v.at])]);
    if(nueva===firma)return;
    firma=nueva;
    const grupos=GRUPOS.map(([titulo])=>({titulo,filas:new Map()}));
    for(const v of todo){
      const dia=diaDe(v.at), dias=Math.max(0,Math.round((hoy-CAL.date(dia))/864e5));
      const filas=grupos[GRUPOS.findIndex(([,hasta])=>dias<=hasta)].filas, clave=dia+'|'+limpio(v);
      if(filas.has(clave))filas.get(clave).vs.push(v);else filas.set(clave,{vs:[v],dias});
    }
    const seccion=(titulo,filas)=>filas.length?h('section',null,h('h3',null,titulo),h('ul',null,filas)):null;
    ps.querySelector('.notif-lista').replaceChildren(...[
      seccion('Pendientes',pendientes.map(v=>fila([v],0))),
      ...grupos.map(g=>seccion(g.titulo,[...g.filas.values()].map(x=>fila(x.vs,x.dias)))),
      pendientes.length||todo.length?h('p',{class:'notif-pie'},'Desliza a la izquierda para eliminar')
        :h('p',{class:'notif-vacio'},'Todavía no hay notificaciones. Aquí se guardará lo que te llegue.')
    ].filter(Boolean));
  }
  const hideList=()=>ps.classList.remove('open');
  const closeList=()=>{hideList();NAV_HISTORY.close('pendientes')};
  // Al volver atrás desde lo que se abrió, regresa a esta página.
  const abrir=v=>{hideList();v.go?.();NAV_HISTORY.close('pendientes',true)};
  function openList(record=true){
    if(record)recientes.clear();
    firma='';
    ps.replaceChildren(
      h('div',{class:'notif-barra'},h('button',{type:'button',class:'pend-x','aria-label':'Atrás',html:icoSVG('atras',24),onclick:closeList}),
        h('h2',{id:'notifTitulo'},'Notificaciones')),
      h('div',{class:'notif-lista'}));
    paint();
    ps.scrollTop=0;
    ps.classList.add('open');
    if(record)NAV_HISTORY.open('pendientes');
  }
  NAV_HISTORY.overlay('pendientes',()=>openList(false),hideList);
  bell.onclick=()=>openList();
  new MutationObserver(()=>{if(document.body.classList.contains('locked')&&ps.classList.contains('open')){
    hideList();NAV_HISTORY.close('pendientes',true);
  }}).observe(document.body,{attributes:true,attributeFilter:['class']});
  let queued=false, badgeCount;
  function update(){
    if(document.hidden)return;
    const visible=VIS(), n=visible.length;
    if(n!==badgeCount){
      badgeCount=n;globe.textContent=n||'';bell.classList.toggle('has',n>0);
      paintBellLabel();
    }
    if(ps.classList.contains('open'))paint();
  }
  function schedule(){
    if(queued||document.hidden)return;
    queued=true;
    queueMicrotask(()=>{queued=false;update()});
  }
  PEND.on(schedule);
  window.addEventListener('actividad',schedule);
  window.addEventListener('secciones-visibles',schedule);
  window.addEventListener('hoyClosed',schedule);
  window.addEventListener('unlocked',schedule);
  document.addEventListener('visibilitychange',schedule);
  schedule();
})();

/* ====== Jon: avisos de Ale uno por uno (apagado fijo / ella decide / encendido fijo) ====== */
function avisosUnoPorUno(){
  if(PV_MODE||VIEWER()!=='yo')return;
  const previo=document.activeElement;
  const lista=h('div',{class:'ma uxa-l'});
  const nota=h('p',{class:'uxa-n'},'«'+C.ella+' decide» deja que ella lo prenda o lo apague. «Siempre» y «Nunca» los fijas tú y ella no los puede cambiar.');
  const activo=h('input',{type:'checkbox',role:'switch'});
  const de=h('input',{type:'time',class:'uxa-s'}), a=h('input',{type:'time',class:'uxa-s'});
  const horas=h('div',{class:'uxa-opciones'},h('label',null,'De ',de),h('label',null,'A ',a));
  const error=h('small',{role:'status'});
  function guardarHorario(){
    horas.hidden=!activo.checked;
    if(activo.checked&&(!de.value||!a.value||de.value===a.value)){
      error.textContent='Elige dos horas distintas.';
      return;
    }
    error.textContent='';
    ELLA_PREF.setQuiet(activo.checked?{de:de.value,a:a.value}:null);
  }
  activo.onchange=de.onchange=a.onchange=guardarHorario;
  const silencio=h('div',{class:'uxa-grupo'},
    h('label',null,activo,' Horario de silencio'),horas,error,
    h('p',{class:'uxa-n'},'Al terminar el horario se mandan juntos los avisos pendientes, incluso los de «Siempre». Se usa la hora de este aparato.'));
  const importantes=new Set(['nota','extrano','termo','parajon']);
  const acciones=[
    ['Decide '+C.ella+' en todo',()=>({})],
    ['Todo siempre',()=>Object.fromEntries(TIPOS_AVISO.map(([k])=>[k,'on']))],
    ['Solo lo importante',()=>Object.fromEntries(TIPOS_AVISO.map(([k])=>[k,importantes.has(k)?'on':'off']))]
  ];
  const rapidos=h('div',{class:'uxa-opciones'},acciones.map(([nombre,candados])=>
    h('button',{type:'button',class:'btn small',onclick:()=>{
      if(confirm('¿Aplicar «'+nombre+'» a todos los avisos?'))ELLA_PREF.setLock(candados());
    }},nombre)));
  const registro=h('div',{class:'uxa-registro'});
  const historial=h('details',{class:'uxa-grupo'},h('summary',null,'Lo que se le mandó'),registro);
  const resultados={enviado:'Enviado',diferido:'Programado',candado:'Bloqueado',pausa:'Avisos en pausa',fallo:'No se pudo mandar',
    'ella-lo-apago':C.ella+' lo apagó','sin-topic':'Canal de avisos sin configurar'};
  function pintarHistorial(){
    if(!historial.open)return;
    const visto=comparteVistoAle()?ultimaPresenciaAle():0;
    const filas=datosLocales(AVISOS_ELLA_LOG).filter(({tipo})=>!tipoAvisoRetirado(tipo)).map(({t,tipo,r,e})=>h('div',{class:'uxa-r'},
      h('div',null,h('b',null,AV_ETIQUETAS.get(tipo)||tipo),h('small',null,fmtDia(t)+' · '+fmtHora(t))),
      h('div',null,resultados[r],(r==='enviado'||(r==='diferido'&&e))&&visto>Math.max(t,e||0)?h('small',null,'Entró después'):null)));
    registro.replaceChildren(...(filas.length?filas:[h('p',{class:'uxa-n'},'Todavía no hay avisos registrados.')]));
  }
  historial.addEventListener('toggle',pintarHistorial);
  const hoja=h('dialog',{id:'avisos-uno-por-uno',class:'th-box uxa',role:'dialog','aria-modal':'true','aria-labelledby':'uxa-t'},
    botonX(()=>quitar()),h('h3',{id:'uxa-t'},'Avisos de '+C.ella),silencio,nota,rapidos,historial,lista);
  function pintarHorario(){
    const quiet=ELLA_PREF.quiet();
    activo.checked=!!quiet;
    horas.hidden=!activo.checked;
    de.value=quiet?.de||'22:00';
    a.value=quiet?.a||'08:00';
    error.textContent='';
  }
  function pintar(){
    const off=ELLA_PREF.off(), lock=ELLA_PREF.lock();
    lista.replaceChildren(...TIPOS_AVISO.map(([k,l])=>{
      const sel=h('select',{class:'uxa-s','aria-label':l});
      [['','Decide '+C.ella],['on','Siempre'],['off','Nunca']].forEach(([v,t])=>{const o=h('option',{value:v},t);if((lock[k]||'')===v)o.selected=true;sel.append(o)});
      sel.onchange=()=>{const o=Object.assign({},ELLA_PREF.lock());if(sel.value)o[k]=sel.value;else delete o[k];ELLA_PREF.setLock(o)};
      const suyo=off[k]?'Ella lo tiene apagado':'Ella lo tiene prendido';
      const efecto=ELLA_PREF.ok(k)?'Le llega':'No le llega';
      return h('div',{class:'uxa-r'},h('div',null,h('b',null,l),h('small',null,efecto+(lock[k]?'':' · '+suyo))),sel);
    }));
  }
  const dejarDeEscuchar=ELLA_PREF.on(()=>{
    pintar();
    const quiet=ELLA_PREF.quiet();
    if(quiet!==horario){horario=quiet;pintarHorario()}
  });
  let horario=ELLA_PREF.quiet();
  const eventos=['avisosEllaLog','uso'];
  eventos.forEach(e=>window.addEventListener(e,pintarHistorial));
  const quitar=()=>{
    dejarDeEscuchar();
    eventos.forEach(e=>window.removeEventListener(e,pintarHistorial));
    hoja.close();hoja.remove();if(previo?.getClientRects().length)previo.focus({preventScroll:true});
  };
  hoja.addEventListener('cancel',e=>{e.preventDefault();quitar()});
  pintarHorario();pintar();document.body.append(hoja);
  NAV_HISTORY.watchDialog(hoja);
  hoja.addEventListener('close',()=>{if(hoja.isConnected)quitar()},{once:true});
  hoja.showModal();
}
