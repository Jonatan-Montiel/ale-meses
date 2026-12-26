/* ====== Recuerdos (fotos + nota) para lo que ya hicimos ====== */
const memoOwners=[['ella','ph',C.ella],['yo','phy',C.yo]];
const MEMO=(()=>{
  const $=id=>document.getElementById(id);
  const m=$('memoM'), read=$('memoRead'), photos=$('memoPhotos'), slots=$('memoSlots'),
    N=$('memoN'), ed=$('memoEdit'), txt=$('memoTxt'), st=$('memoSt'), save=$('memoSave'), eb=$('memoEditBtn');
  const close=()=>m.classList.remove('open');
  $('memoX').innerHTML=icoSVG('x',20); $('memoX').onclick=close; m.addEventListener('click',e=>{if(e.target===m)close()});
  function photo(id,label){
    const img=h('div',{class:'memo-img',role:'group','aria-label':label,hidden:!id});
    if(id)loadPhotoInto(img,()=>GG.photoMemo(id));
    return img;
  }
  function open(x,update,editNow,twoPhotos){
    const owners=twoPhotos?memoOwners:memoOwners.slice(0,1);
    const field=twoPhotos?owners.find(([viewer])=>viewer===VIEWER())[1]:'ph';
    const shown=owners.filter(([,key])=>x[key]);
    const label=name=>twoPhotos?'Foto de '+name:'Foto del recuerdo';
    photos.classList.toggle('memo-grid',shown.length===2);
    photos.replaceChildren(...shown.map(([,key,name])=>h('div',null,photo(x[key],label(name)),
      shown.length===2?h('small',{class:'memo-name'},name):null)));
    slots.querySelectorAll('.memo-img').forEach(img=>{if(img._bu)URL.revokeObjectURL(img._bu)});
    slots.replaceChildren(); slots.classList.toggle('memo-grid',twoPhotos);
    st.textContent=''; save.disabled=PV_MODE;
    $('memoT').replaceChildren(x.t,x.d?h('small',null,fmtDia(x.d)):'');
    txt.value=x.n||''; N.textContent=x.n?'“'+x.n+'”':'';
    read.hidden=false; ed.hidden=true; eb.hidden=PV_MODE;
    eb.onclick=()=>{
      if(PV_MODE)return;
      let blob=null, pick;
      slots.replaceChildren(...owners.map(([,key,name])=>{
        const title=label(name), own=key===field;
        const img=photo(x[key],title);
        const slot=h('div',{class:'memo-slot',role:'group','aria-label':title},
          twoPhotos?h('div',{class:'memo-name'},title):null,img);
        if(!own){
          if(!x[key])slot.append(h('div',{class:'memo-empty'},'Todavía no sube su foto'));
          return slot;
        }
        const file=h('input',{type:'file',accept:'image/*',hidden:true,'aria-label':title});
        pick=h('button',{type:'button',class:'memo-pick',onclick:()=>file.click()},x[key]?'Cambiar tu foto':'Elegir tu foto');
        file.onchange=async()=>{
          const f=file.files[0]; file.value=''; if(!f)return;
          save.disabled=pick.disabled=true; st.textContent='Preparando foto…';
          try{
            const next=await GG.shrink(f); if(!slot.isConnected)return;
            blob=next; img._photoStatus?.remove(); img._photoStatus=null; img.hidden=false; blobBg(img,blob);
            pick.textContent='Cambiar tu foto'; st.textContent='';
          }catch(e){if(slot.isConnected)st.textContent='No pude leer esa foto, prueba con otra'}
          finally{if(slot.isConnected)save.disabled=pick.disabled=false}
        };
        slot.append(file,pick); return slot;
      }));
      save.onclick=async()=>{
        if(PV_MODE||save.disabled)return;
        const note=txt.value.trim().slice(0,300), editing=save.onclick;
        save.disabled=pick.disabled=true; st.textContent='Guardando…';
        try{
          avisar(`📷 ${C.ella} guardó un recuerdo de: ${x.t}`,'recuerdo');
          const id=blob?await GG.newPhoto(blob):null;
          update(field,id,note);
          if(save.onclick===editing)close();
          burst(25);
        }catch(e){if(save.onclick===editing)st.textContent='No se pudo guardar, intenta de nuevo'}
        finally{if(save.onclick===editing)save.disabled=pick.disabled=false}
      };
      read.hidden=true; ed.hidden=false; pick.focus();
    };
    save.onclick=null;
    m.classList.add('open');
    if(editNow&&!PV_MODE)eb.onclick();
  }
  return {open};
})();

function abrirBoletoPeli(pendientes,anterior,recordar){
  const reducir=matchMedia('(prefers-reduced-motion: reduce)');
  const paso=h('span',{class:'boleto-paso','aria-hidden':'true',hidden:true});
  const resultado=h('p',{class:'boleto-resultado',role:'status'});
  const boleto=h('div',{class:'boleto-peli'},h('p',{class:'boleto-etiqueta'},
    h('span',{html:icoSVG('peli',20)}),'Función para dos'),paso,resultado);
  const otra=h('button',{type:'button',class:'btn small',onclick:()=>{
    if(otra.getAttribute('aria-disabled')!=='true')elegir();
  }},'Otra');
  hojaLocal('boleto-peli','¿Qué vemos hoy?',boleto,otra);
  const hoja=boleto.closest('dialog');
  let timer;
  hoja.addEventListener('close',()=>clearTimeout(timer),{once:true});
  function alAzar(items){
    const dado=new Uint32Array(1), limite=2**32-2**32%items.length;
    do{crypto.getRandomValues(dado)}while(dado[0]>=limite);
    return items[dado[0]%items.length];
  }
  function elegir(){
    const titulos=pendientes().map(x=>x.t);
    const opciones=titulos.filter(t=>t!==anterior);
    if(titulos.length<2||!hoja.open||document.body.classList.contains('locked')){
      otra.disabled=true;
      return;
    }
    const elegido=alAzar(opciones.length?opciones:titulos);
    anterior=elegido;recordar(elegido);
    otra.setAttribute('aria-disabled','true');
    resultado.textContent='';
    function terminar(){
      if(!hoja.open||document.body.classList.contains('locked'))return;
      paso.hidden=true;
      resultado.textContent=elegido;
      const actuales=pendientes();
      otra.setAttribute('aria-disabled',String(actuales.length<2||!actuales.some(x=>x.t!==elegido)));
    }
    if(reducir.matches){timer=setTimeout(terminar,0);return}
    const previas=titulos.filter(t=>t!==elegido);
    if(!previas.length){terminar();return}
    paso.hidden=false;
    let faltan=6, visible;
    function pasar(){
      if(!hoja.open||document.body.classList.contains('locked'))return;
      if(!faltan--||reducir.matches){terminar();return}
      const opciones=faltan===0?previas:titulos.filter(t=>t!==visible);
      visible=alAzar(opciones);
      paso.replaceChildren(h('span',null,visible));
      timer=setTimeout(pasar,150);
    }
    pasar();
  }
  elegir();
}

/* ====== Tableros tipo kanban (planes y aprender) ====== */
const AGREGAR={}; // Cómo agrega cada sección compartida; lo usa el asistente.
function makeBoard(B){
  const CFG=C.kanban||{}, CACHE=B.cache, FILE=B.file, $=id=>document.getElementById(B.p+id);
  const nowT=()=>Date.now(), uid=()=>nowT().toString(36)+Math.random().toString(36).slice(2,7);
  // Una copia dañada en el celular no debe impedir que abra la app: lo sano se queda y lo demás vuelve al sincronizar.
  let cards=[]; try{const c=JSON.parse(localStorage.getItem(CACHE));if(Array.isArray(c))cards=c.filter(x=>x?.id&&x.c)}catch(e){}
  if(!cards.length&&!CFG.gist){cards=(B.seed||[]).map(t=>({id:uid(),t:FILL(t),c:'p',a:nowT(),u:0}))}
  const P=$('P'), Dn=$('D'), st=$('St'), sec=document.getElementById(B.sec), vistas=[...sec.querySelectorAll('.kb-ver button')];
  const pendientes=()=>cards.filter(x=>!x.x&&NEWER(x,B.cut)&&x.c==='p');
  let ultimaPeli;
  const elegirPeli=B.rate?h('button',{class:'btn small alt peli-al-azar',type:'button','aria-haspopup':'dialog',onclick:()=>{
    if(pendientes().length<2||document.body.classList.contains('locked')||document.getElementById('boleto-peli'))return;
    abrirBoletoPeli(pendientes,ultimaPeli,t=>{ultimaPeli=t});
  }},'¿Qué vemos hoy?'):null;
  if(elegirPeli)P.before(elegirPeli);
  let porPintar=false;
  let vista=null; // Se ve una lista a la vez; mientras no elijan, la que tenga algo.
  const fmtD=t=>{const d=new Date(t);return d.toLocaleDateString('es-MX',d.getFullYear()===new Date().getFullYear()?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'2-digit'})};
  const remote=!!(CFG.gist&&CFG.token);
  const say=t=>st.textContent=t;
  const keep=()=>{if(PV_MODE)return true;try{localStorage.setItem(CACHE,JSON.stringify(cards));if(CACHE==='planes-cache')window.dispatchEvent(new Event('cache-recuerdos'));return true}catch(e){return false}};
  const pendingMemos=new Map();
  function merge(a,b){
    const byId=new Map(a.map(x=>[x.id,x]));
    for(const remote of b){
      const local=byId.get(remote.id);
      const latest=!local||(remote.u||0)>(local.u||0)?remote:local;
      if(!B.twoPhotos||!local||latest.x){byId.set(remote.id,latest);continue}
      const card={...latest};
      const pending=pendingMemos.get(remote.id);
      // Un guardado de recuerdo conserva las fotos que ya están en el gist y aplica solo la foto elegida.
      for(const [,field] of memoOwners){
        const edited=pending?.field===field?pending.id:null;
        const stored=pending?remote[field]:card[field];
        const id=edited||stored||card[field]||local[field]||remote[field];
        if(id)card[field]=id;
      }
      byId.set(remote.id,card);
    }
    return [...byId.values()];
  }
  function render(){
    porPintar=false;
    const live=cards.filter(x=>!x.x&&NEWER(x,B.cut));
    const pend=live.filter(x=>x.c==='p').sort((a,b)=>a.a-b.a), done=live.filter(x=>x.c==='d').sort((a,b)=>(b.d||0)-(a.d||0));
    $('Np').textContent=pend.length; $('Nd').textContent=done.length;
    const actual=vista||(pend.length||!done.length?'p':'d');
    P.hidden=actual!=='p'; Dn.hidden=actual!=='d';
    vistas.forEach(b=>{const on=b.dataset.c===actual;b.classList.toggle('cur',on);b.setAttribute('aria-pressed',String(on))});
    P.innerHTML=''; Dn.innerHTML='';
    if(elegirPeli)elegirPeli.hidden=actual!=='p'||pend.length<2;
    if(!pend.length)P.append(contentEmpty(B.emptyP,{icon:B.icon}));
    if(!done.length)Dn.append(contentEmpty(B.emptyD,{icon:B.iconD}));
    sec.querySelector('.kb-ver').hidden=!live.length;
    pend.forEach(x=>P.append(card(x))); done.forEach(x=>Dn.append(card(x)));
  }
  // Con el menú abierto, la sincronización pudo volver a pintar la tarjeta o moverla de lista.
  function editar(id){
    const buscar=()=>[...sec.querySelectorAll('.kb-card')].find(c=>c.dataset.id===id);
    if(buscar()?.closest('.kb-list').hidden){vista=cards.find(c=>c.id===id).c;render()}
    buscar()?.editar();
  }
  function card(x){
    const el=document.createElement('div'); el.className='kb-card'; el.draggable=true; el.dataset.id=x.id;
    const t=document.createElement('div'); t.className='kb-t'; t.textContent=x.t;
    const f=document.createElement('div'); f.className='kb-f';
    const d=document.createElement('span'); d.className='kb-d'; d.textContent=x.c==='d'?('✓ '+fmtD(x.d||x.u)):fmtD(x.a);
    const b=document.createElement('div'); b.className='kb-b';
    const mv=document.createElement('button'); mv.className=x.c==='p'?'go':''; mv.title=x.c==='p'?B.doneTitle:'Regresar a pendientes'; buttonIcon(mv,x.c==='p'?'check':'undo',mv.title);
    mv.onclick=()=>move(x.id,x.c==='p'?'d':'p');
    el.editar=()=>{t.contentEditable='true';t.focus();const r=document.createRange();r.selectNodeContents(t);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)};
    t.addEventListener('blur',()=>{if(t.contentEditable!=='true')return;t.contentEditable='false';const v=t.textContent.trim().slice(0,160);
      const cur=cards.find(y=>y.id===x.id)||x; // un guardado pudo cambiar el objeto mientras se editaba
      if(v&&v!==cur.t&&v!==x.t){cur.t=v;cur.u=nowT();changed()}else{t.textContent=cur.t;
        // Después del clic que cerró la edición, para no quitarle su botón.
        if(porPintar)setTimeout(()=>{if(porPintar&&!editando())render()},300)}});
    t.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();t.blur()}});
    const borrar=btn=>confirmAction(btn,remote?'Borrar para los dos':'Borrar de este celular',()=>{
      const cur=cards.find(y=>y.id===x.id);if(!cur||cur.x)return;cur.x=1;cur.u=nowT();changed();if(B.detalle)NOTAS.borrarPlan(x.id)});
    const mas=document.createElement('button'); buttonIcon(mas,'mas','Más opciones de '+x.t,24); mas.title='Más opciones'; mas.setAttribute('aria-haspopup','dialog'); mas.disabled=PV_MODE;
    mas.onclick=()=>MENU_TARJETA(x.t,[['Editar',()=>editar(x.id),'editar'],['Borrar',()=>borrar(mas),'trash']]);
    b.append(mv,mas); f.append(t,d); el.append(f,b);
    if(B.detalle){const r=NOTAS.resumen(x.id);
      if(r||x.c==='p'){const ab=h('button',{type:'button',class:'kb-abrir','aria-label':(r||'Pendientes y notas')+': abrir '+x.t,onclick:()=>NOTAS.abrir(x)},r||'Pendientes y notas');el.append(ab);
        f.onclick=()=>{if(t.contentEditable!=='true')NOTAS.abrir(x)}}}
    if(B.rate&&x.c==='d'){const r=x.r||{}, vw=VIEWER(), box=document.createElement('div'); box.className='kb-rate';
      [['ella',C.ella],['yo',C.yo]].forEach(([w,nm])=>{const row=document.createElement('div');row.className='kb-rr';const l=document.createElement('span');l.textContent=nm;row.append(l);
        for(let i=1;i<=5;i++){const sb=document.createElement('button');sb.type='button';sb.className='kb-star'+(i<=(r[w]||0)?' on':'');sb.textContent='★';sb.setAttribute('aria-label',w===vw?'Calificar con '+i+' de 5 estrellas':'Calificación de '+nm+': '+(r[w]||0)+' de 5 estrellas');
          if(w===vw)sb.onclick=()=>{x.r=Object.assign({},x.r,{[w]:i});x.u=nowT();avisar(`⭐ ${C.ella} calificó «${x.t}» con ${i} de 5 estrellas`,B.avTipo);changed()};else sb.disabled=true;row.append(sb)}
        box.append(row)}); el.append(box)}
    if(x.c==='d'&&GG.on&&!B.noMemo){
      const openMemo=editNow=>MEMO.open(x,(field,id,note)=>{
        const cur=cards.find(y=>y.id===x.id);
        if(!cur||cur.x)return;
        if(id)cur[field]=id;
        if(B.twoPhotos)pendingMemos.set(cur.id,id?{field,id}:{...pendingMemos.get(cur.id)});
        cur.n=note; cur.u=Date.now(); changed();
      },editNow,B.twoPhotos);
      const photos=(B.twoPhotos?memoOwners:memoOwners.slice(0,1)).filter(([,field])=>x[field]);
      if(photos.length||x.n){
        if(photos.length){
          const pair=photos.length===2;
          const mem=h('div',{class:'kb-mem'+(pair?' kb-mem-pair':'')});
          photos.forEach(([,field,name])=>{
            const im=pair?h('div',{class:'kb-mem-photo'}):mem;
            if(pair)mem.append(im);
            loadPhotoInto(im,async()=>{
              const url=await GG.photoMemo(x[field]);
              if(url)keyboardClick(im,pair?'Ver foto de '+name+' en el recuerdo':'Ver foto del recuerdo');
              return url;
            });
            im.onclick=()=>openMemo(false);
          });
          el.append(mem);
        }
        if(x.n){const n=document.createElement('div');n.className='kb-memn';n.textContent='“'+x.n+'”';keyboardClick(n,'Ver recuerdo: '+x.n);n.onclick=()=>openMemo(false);el.append(n)}
      }else if(!PV_MODE){const r=document.createElement('button');buttonIcon(r,'camera','Agregar recuerdo');r.title='Agregar recuerdo';r.onclick=()=>openMemo(true);b.prepend(r)}
    }
    el.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',x.id);e.dataTransfer.effectAllowed='move'});
    return filaDeslizable(el,x.t,borrar);
  }
  function move(id,c){const x=cards.find(y=>y.id===id);if(!x||x.c===c)return;x.c=c;x.u=nowT();if(c==='d'){avisar(`${B.avDone} ${x.t}`,B.avTipo);x.d=nowT();burst(30);if(window.confetti)confetti(70);appToast('Pasó a «'+vistas[1].firstChild.textContent.trim()+'»')}changed()}
  vistas.forEach(col=>{
    col.addEventListener('click',()=>{vista=col.dataset.c;render()});
    col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('over')});
    col.addEventListener('dragleave',()=>col.classList.remove('over'));
    col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('over');move(e.dataTransfer.getData('text/plain'),col.dataset.c)});
  });
  $('Form').addEventListener('submit',e=>{
    e.preventDefault(); const i=$('In'), v=i.value.trim(); if(!v)return;
    i.value=''; agregar(v);
  });
  function agregar(t){
    const v=t.slice(0,160);
    cards.push({id:uid(),t:v,c:'p',a:nowT(),u:nowT()}); avisar(`${B.avNew} ${v}`,B.avTipo); vista='p'; burst(10); changed();
  }
  AGREGAR[B.sec]=agregar;
  /* --- sincronización cifrada (gist privado) --- */
  /* misma ruta que el resto (GG): GET fresco + mezcla justo antes de escribir; formato {cards} intacto */
  const pull=async()=>{const r=await GG.pull(FILE);return (r&&r.cards)||[]};
  let timer=null, busy=false, again=false;
  const faltaEnviar=r=>!GG.contains(cards.filter(x=>x.u&&NEWER(x,B.cut)&&(!x.x||r.some(y=>y.id===x.id))),r);
  // rescate: solo escribe si la lectura fresca confirma que falta algo.
  async function sync(rescate){
    if(PV_MODE||!remote)return; if(busy){again=true;return} busy=true; say(navigator.onLine===false?PENDIENTE_SIN_RED:'Guardando…');
    let memos;
    try{
      await GG.update(FILE,r=>{memos=new Map(pendingMemos);if(rescate===true&&!memos.size&&!faltaEnviar(r?.cards||[]))return;cards=merge(cards,r?.cards||[]);return {cards}},
        (written,remote)=>GG.contains(written.cards,remote?.cards,(x,y)=>{
          const pending=memos.get(x.id);
          return !pending?.id||y.x||x[pending.field]===y[pending.field];
        }));
      for(const [id,pending] of memos)if(pendingMemos.get(id)===pending)pendingMemos.delete(id);
      GG.ok('kb:'+FILE);keep();
      if(editando())porPintar=true;else render();
      // Lo que cambió durante este guardado sigue pendiente, aunque el anterior ya se confirmó.
      if(timer||again)marcar();
      say('Guardado. '+(VIEWER()==='yo'?C.ella:C.yo)+' también lo ve');
    }
    catch(e){say(navigator.onLine===false?PENDIENTE_SIN_RED:'No se pudo guardar ahorita, lo intento de nuevo en un momento');GG.retry('kb:'+FILE,sync)}
    busy=false; if(again){again=false;sync()}
  }
  const marcar=()=>{if(!PV_MODE)try{localStorage.setItem('gg-pend:'+FILE,'1')}catch(e){}};
  const editando=()=>!!sec.querySelector('.kb-t[contenteditable="true"]');
  if(B.detalle)NOTAS.alCambiar(()=>{if(editando())porPintar=true;else render()});
  if(remote)GG.pending(FILE,sync,1800);
  function changed(){const guardado=keep();render(); if(remote){
    // Se marca desde ya: si cierran la app antes de enviarlo, se manda al volver a abrirla.
    marcar();
    if(navigator.onLine===false)say(guardado?PENDIENTE_SIN_RED:SIN_ESPACIO);clearTimeout(timer);timer=setTimeout(()=>{timer=null;sync()},700)} else say(guardado?'Guardado en este celular':'No hay espacio en este celular para guardarlo')}
  // Mientras falte guardar algo, el estado que importa es ese.
  const porGuardar=()=>{try{return busy||localStorage.getItem('gg-pend:'+FILE)==='1'}catch(e){return busy}};
  window.addEventListener('storage',e=>{if(e.key===CACHE&&e.newValue){cards=merge(cards,datosLocales(CACHE).filter(x=>x.id&&x.c));if(editando())porPintar=true;else render()}});
  async function refresh(){
    if(!remote||editando())return;
    try{
      const r=await pull();
      // Volver a pintar a media edición borraría lo que se está escribiendo.
      if(editando())return;
      const next=merge(cards,r);
      // Sin cambios se conservan los mismos objetos: las tarjetas pintadas los usan al editar.
      if(JSON.stringify(next)!==JSON.stringify(cards)){cards=next;render()}
      keep();
      if(porGuardar())return;
      say('');
      // Rescata lo que se quedó solo en este celular sin marca de pendiente.
      if(faltaEnviar(r))sync(true);
    }catch(e){if(!porGuardar())say(navigator.onLine===false?'Sin internet: puede faltar lo más reciente':'No se pudo actualizar, lo intento de nuevo en un momento')}
  }
  render(); say(!remote?'Guardado en este celular':cards.length?'':'Cargando…');
  if(remote){refresh().then(()=>{ if(cards.some(x=>(x.u||0)===0)){cards.forEach(x=>x.u=x.u||nowT());sync()} });
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)refresh();
      else if(timer){clearTimeout(timer);timer=null;sync()} // al salir no espera: lo envía de inmediato
    });
    // Lo que agrega el otro llega con la lista abierta, sin salir y volver a entrar.
    sectionInterval(B.sec,refresh,20e3,{immediate:true});
    window.addEventListener('online',sync);}
}
makeBoard({avTipo:'plan',avNew:'📝 '+C.ella+' agregó un plan:',avDone:'🎉 ¡Lo logramos! '+C.ella+' marcó como hecho:',sec:'planes',p:'kb',cut:'rpl',file:'planes.bin',cache:'planes-cache',seed:C.lista,emptyP:'¿qué hacemos? escríbelo arriba',emptyD:'aquí irán nuestros recuerdos',icon:'planes',iconD:'recuerdos',doneTitle:'¡Lo hicimos!',twoPhotos:true,detalle:true});
makeBoard({avTipo:'peli',avNew:'🍿 '+C.ella+' quiere que veamos:',avDone:'✅ Ya la vimos: '+C.ella+' marcó',sec:'pelis',p:'pl',cut:'rpe',file:'pelis.bin',cache:'pelis-cache',seed:[],emptyP:'¿qué vemos? escríbelo arriba',emptyD:'aquí irá todo lo que ya vimos juntos',icon:'peli',iconD:'peli',doneTitle:'¡Ya la vimos!',rate:true,noMemo:true});
makeBoard({avTipo:'aprender',avNew:'📚 '+C.ella+' quiere que aprendamos:',avDone:'🎓 ¡Ya lo aprendimos! '+C.ella+' marcó:',sec:'aprender',p:'ap',cut:'rap',file:'aprender.bin',cache:'aprender-cache',seed:[],emptyP:'¿qué aprendemos? escríbelo arriba',emptyD:'aquí irá todo lo que ya aprendimos juntos',icon:'aprender',iconD:'aprender',doneTitle:'¡Ya lo aprendimos!'});

