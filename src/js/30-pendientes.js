/* ====== Lo nuevo del otro en la campana (para Ale y para Jon) ====== */
(function(){
  let show=()=>{};
  const S=window.ACT=SHARED('actividad.bin','e','actividad-cache',150,()=>show(),{preserve:x=>avisoRetirado(x.k,x.t)});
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
  const txt=x=>x.k==='entrada'?`👀 ${x.w==='ella'?C.ella:C.yo} entró a la app${x.n>1?' '+x.n+' veces hoy. La última fue':''} a las ${hora(x.a)}`:x.t;
  let shown=[], shownKey, expiry;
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

/* ====== Campana de pendientes ====== */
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
  const ps=document.createElement('div'); ps.className='pend-ov'; document.body.append(ps);
  let dis=new Set(); try{dis=new Set(JSON.parse(localStorage.getItem('pend-quitados')||'[]'))}catch(e){}
  const dk=v=>v.k+'|'+v.t, VIS=()=>PEND.all().filter(v=>{if(dis.has(dk(v)))return false;try{const id=window.SEC_OF&&SEC_OF(v),e=id&&document.getElementById(id);if(e&&((e.hidden&&id!=='misavisos')||e.classList.contains('oculta')||e.classList.contains('fuera')))return false}catch(x){}return true}); window.PEND_VIS=VIS;
  const quitar=v=>{if(v.del)v.del();else{dis.add(dk(v));if(!PV_MODE)try{localStorage.setItem('pend-quitados',JSON.stringify([...dis].slice(-200)))}catch(e){}}schedule();try{window.TABNAV&&TABNAV.refresh()}catch(e){}};
  function swipe(b,onOut){
    let x0=null,y0=0,dx=0,drag=false;
    b.addEventListener('pointerdown',e=>{x0=e.clientX;y0=e.clientY;dx=0;drag=false;b.style.transition='none'});
    b.addEventListener('pointermove',e=>{if(x0==null)return;const mx=e.clientX-x0,my=e.clientY-y0;
      if(!drag&&Math.abs(mx)>10&&Math.abs(mx)>Math.abs(my)){drag=true;try{b.setPointerCapture(e.pointerId)}catch(_){}}
      if(drag){dx=mx;b.style.transform=`translateX(${dx}px)`;b.style.opacity=String(Math.max(.2,1-Math.abs(dx)/260))}});
    const end=()=>{if(x0==null)return;x0=null;b.style.transition='transform .22s,opacity .22s,height .22s,margin .22s,padding .22s';
      if(drag&&Math.abs(dx)>90){b.style.transform=`translateX(${dx>0?420:-420}px)`;b.style.opacity='0';
        setTimeout(()=>{b.style.height=b.offsetHeight+'px';void b.offsetWidth;b.style.height='0';b.style.paddingTop=b.style.paddingBottom='0';b.style.marginTop='-10px';b.style.borderWidth='0'},200);
        setTimeout(()=>{onOut();b.remove();head()},430)}
      else{b.style.transform='';b.style.opacity=''}
      if(drag){b.dataset.drag='1';setTimeout(()=>delete b.dataset.drag,50)}};
    b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);
  }
  function head(){
    const L=VIS(), p=ps.querySelector('.pend-h p'), l=ps.querySelector('.pend-l'); if(!p||!l)return;
    p.textContent=L.length?(L.length===1?'tienes 1 cosa esperándote':'tienes '+L.length+' cosas esperándote'):'todo al día';
    if(!L.some(v=>v.act)){const a=l.querySelector('.pend-all');if(a)a.remove()}
    if(!L.length)l.innerHTML='<div class="pend-empty" style="animation:fadeIn .3s">Sin avisos nuevos</div>';
  }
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
  const hideList=()=>ps.classList.remove('open');
  const closeList=()=>{hideList();NAV_HISTORY.close('pendientes')};
  function openList(record=true){
    const L=VIS();
    ps.innerHTML=`<div class="pend-box" role="dialog" aria-label="Pendientes"><div class="pend-h"><div><h3>Pendientes</h3><p>${L.length?(L.length===1?'tienes 1 cosa esperándote':'tienes '+L.length+' cosas esperándote'):'todo al día'}</p></div><button class="pend-x" aria-label="Cerrar">×</button></div><div class="pend-l"></div></div>`;
    const l=ps.querySelector('.pend-l');
    if(!L.length)l.innerHTML='<div class="pend-empty">Sin avisos nuevos</div>';
    else{const tip=document.createElement('div');tip.className='pend-tip';tip.textContent='desliza a un lado para quitar ↔';l.append(tip)}
    /* los avisos iguales (mismo tipo y mismo texto) van juntos en un grupo que se abre para ver cada uno con su hora */
    const limpio=v=>String(v.t||'').replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u,'').trimStart();
    const cuando=a=>{if(!a)return '';const d=new Date(a),o={timeZone:'America/Mexico_City'},dia=x=>x.toLocaleDateString('es-MX',o),h=d.toLocaleTimeString('es-MX',Object.assign({hour:'numeric',minute:'2-digit'},o));
      const hoy=new Date(),ay=new Date(Date.now()-864e5);return dia(d)===dia(hoy)?'Hoy, '+h:dia(d)===dia(ay)?'Ayer, '+h:d.toLocaleDateString('es-MX',Object.assign({weekday:'long',day:'numeric',month:'short'},o))+', '+h};
    const abrir=v=>{hideList();NAV_HISTORY.close('pendientes',true);v.go?.()};
    const item=(v,txt,cls)=>{const b=document.createElement('button');b.className='pend-i'+(cls?' '+cls:'');
      b.innerHTML=`<span class="pend-t">${esc(txt)}</span><span class="pend-go">Ver →</span>`;
      if(v.act)b.dataset.act='1';
      b.onclick=()=>{if(b.dataset.drag)return;abrir(v)};swipe(b,()=>quitar(v));return b};
    const G=[],GM={};L.forEach(v=>{const g=v.k&&String(v.k).startsWith('act-')?'a|'+limpio(v):'u|'+v.k;if(!GM[g])G.push(GM[g]=[]);GM[g].push(v)});
    G.forEach(vs=>{
      if(vs.length===1){l.append(item(vs[0],limpio(vs[0])));return}
      vs.sort((a,b)=>(b.at||0)-(a.at||0));
      const wrap=document.createElement('div');wrap.className='pend-g';
      const b=document.createElement('button');b.className='pend-i pend-gh';b.setAttribute('aria-expanded','false');
      b.innerHTML=`<span class="pend-t">${esc(limpio(vs[0]))}</span><span class="pend-n">${vs.length}</span><span class="pend-go">Ver todos ▾</span>`;
      if(vs.every(v=>v.act))b.dataset.act='1';
      const sub=document.createElement('div');sub.className='pend-sub';sub.hidden=true;
      vs.forEach(v=>sub.append(item(v,cuando(v.at)||limpio(v),'pend-si')));
      b.onclick=()=>{if(b.dataset.drag)return;const o=sub.hidden;sub.hidden=!o;b.setAttribute('aria-expanded',String(o));b.querySelector('.pend-go').textContent=o?'Ocultar ▴':'Ver todos ▾'};
      swipe(b,()=>{vs.forEach(quitar);wrap.remove()});
      wrap.append(b,sub);l.append(wrap)});
    if(L.some(v=>v.act)&&window.ACT_SEEN_ALL){const a=document.createElement('button');a.className='pend-all';a.textContent='Marcar lo nuevo como visto';a.onclick=()=>{l.querySelectorAll('.pend-i').forEach(x=>{if(x.dataset.act){x.style.transition='opacity .2s';x.style.opacity='0';setTimeout(()=>x.remove(),200)}});setTimeout(()=>l.querySelectorAll('.pend-g').forEach(g=>{if(!g.querySelector('.pend-si'))g.remove()}),210);ACT_SEEN_ALL();setTimeout(head,220)};l.append(a)}
    ps.querySelector('.pend-x').onclick=closeList;
    ps.classList.add('open');
    if(record)NAV_HISTORY.open('pendientes');
  }
  ps.addEventListener('click',e=>{if(e.target===ps)closeList()});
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
  }
  function schedule(){
    if(queued||document.hidden)return;
    queued=true;
    queueMicrotask(()=>{queued=false;update()});
  }
  PEND.on(schedule);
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
  const cerrar=h('button',{type:'button',class:'btn small'},'Listo');
  const hoja=h('dialog',{id:'avisos-uno-por-uno',class:'th-box uxa',role:'dialog','aria-modal':'true','aria-labelledby':'uxa-t'},
    h('h3',{id:'uxa-t'},'Avisos de '+C.ella),silencio,nota,rapidos,historial,lista,cerrar);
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
  cerrar.onclick=quitar;
  hoja.addEventListener('cancel',e=>{e.preventDefault();quitar()});
  pintarHorario();pintar();document.body.append(hoja);
  NAV_HISTORY.watchDialog(hoja);
  hoja.addEventListener('close',()=>{if(hoja.isConnected)quitar()},{once:true});
  hoja.showModal();
}
