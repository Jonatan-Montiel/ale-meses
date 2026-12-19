/* ====== Eventos compartidos ====== */
const EVS=window.EVS=(()=>{
  const file='eventos.bin', cache='eventos-cache', listeners=new Set(), status=document.getElementById('evSt');
  const visitId='proxima-visita', visitNotice=cache+'-vernos';
  const visitRevision=e=>e&&!e.x?JSON.stringify([e.f,e.u]):null;
  let events=[], timer, saving=false, dirty=false;
  try{const saved=JSON.parse(localStorage.getItem(cache));if(Array.isArray(saved))events=saved}catch(e){}
  function publish(){
    if(!PV_MODE)try{localStorage.setItem(cache,JSON.stringify(events))}catch(e){}
    listeners.forEach(fn=>fn());
  }
  async function sync(){
    if(!GG.on||PV_MODE||saving)return;
    saving=true;dirty=false;status.textContent=navigator.onLine===false?PENDIENTE_SIN_RED:'Guardando…';
    let notice, confirmed;
    try{
      confirmed=await GG.update(file,remote=>{
        notice=LS.get(visitNotice);
        events=GG.merge(events,remote&&remote.e);
        publish();
        return {e:events};
      },(written,remote)=>GG.contains(written.e,remote?.e));
      GG.ok('eventos');
      status.textContent='Guardado para los dos';
    }catch(e){
      status.textContent=navigator.onLine===false?PENDIENTE_SIN_RED:'No se pudo guardar ahorita, lo intento de nuevo en un momento';
      GG.retry('eventos',sync);
    }finally{
      saving=false;
      if(dirty){
        try{localStorage.setItem('gg-pend:'+file,'1')}catch(e){}
        schedule();
      }
    }
    if(confirmed&&notice&&LS.get(visitNotice)===notice){
      try{localStorage.removeItem(visitNotice)}catch(e){}
      const saved=confirmed.e.find(e=>e.id===visitId);
      const current=events.find(e=>e.id===visitId);
      if(visitRevision(saved)===notice&&visitRevision(current)===notice){
        const w=VIEWER(), other=w==='yo'?'ella':'yo';
        if(AV_VE('vernos',w)&&AV_VE('vernos',other))avisar('📅 Puso la fecha para vernos','vernos');
      }
    }
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(sync,600)}
  function change(){
    if(GG.on){
      dirty=true;
      if(navigator.onLine===false)status.textContent=PENDIENTE_SIN_RED;
      try{localStorage.setItem('gg-pend:'+file,'1')}catch(e){}
      schedule();
    }else status.textContent='Guardado en este celular';
    publish();
  }
  async function refresh(){
    if(!GG.on)return;
    try{
      const remote=await GG.pull(file), next=GG.merge(events,remote&&remote.e);
      if(JSON.stringify(next)!==JSON.stringify(events)){events=next;publish()}
    }catch(e){}
  }
  const preview='En la vista previa no se guarda nada';
  const stamp=old=>Math.max(Date.now(),(+old?.u||0)+1);
  function save(fields,schedulingVisit=false){
    if(PV_MODE)return false;
    const old=events.find(e=>e.id===fields.id);
    if(fields.id&&!schedulingVisit&&(!old||old.x||!NEWER(old,'rev')))return false;
    if(schedulingVisit&&old&&!old.x&&NEWER(old,'rev')&&old.f===fields.f&&!old.r&&!old.h&&!old.ff&&!old.hf)return false;
    const w=VIEWER(), u=stamp(old);
    const event={...old,...fields,id:fields.id||u.toString(36)+Math.random().toString(36).slice(2,8),u,a:old&&!schedulingVisit?(old.a||old.u||u):u,w:old?old.w:w};
    events=events.filter(e=>e.id!==event.id).concat(event);
    if(event.id===visitId&&GG.on)LS.set(visitNotice,visitRevision(event));
    change();
    if(event.id===visitId)return true;
    const notify=w==='ella'?avisar:avisarElla, name=w==='ella'?C.ella:C.yo;
    let fd=event.f;try{fd=new Date(event.f+'T12:00:00-06:00').toLocaleDateString('es-MX',{weekday:'short',day:'numeric',month:'short'})}catch(e){}
    notify(old?'✏️ '+name+' cambió «'+event.t+'»':'🗓️ '+name+' agregó «'+event.t+'» para el '+fd+(event.h?' a las '+event.h:''),'evento');
    return true;
  }
  function remove(id){
    if(PV_MODE)return false;
    const old=events.find(e=>e.id===id);
    if(!old||old.x)return false;
    events=events.map(e=>e.id===id?{...e,x:1,u:stamp(e)}:e);
    change();return true;
  }
  GG.pending(file,sync,1800);
  refresh();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  return {all:()=>events.filter(e=>!e.x&&NEWER(e,'rev')),save,remove,
    visit:()=>events.find(e=>e.id===visitId&&!e.x&&NEWER(e,'rev')),
    scheduleVisit:f=>save({id:visitId,t:'Vernos',f,h:'',ff:'',hf:'',r:'',n:'',x:0},true),
    on:fn=>listeners.add(fn),preview};
})();

const CAL=(()=>{
  const colors={rosa:'Rosa',vino:'Vino',dorado:'Dorado',azul:'Azul',verde:'Verde',lila:'Lila'};
  const color=c=>Object.prototype.hasOwnProperty.call(colors,c)?c:'rosa';
  const day=86400000, date=f=>new Date(f+'T00:00:00Z'), key=d=>d.toISOString().slice(0,10);
  const valid=f=>/^\d{4}-\d\d-\d\d$/.test(f)&&!isNaN(date(f))&&key(date(f))===f;
  const shift=(f,n)=>key(new Date(+date(f)+n*day)), today=()=>DK(MXD());
  function shiftMonth(f,n){
    const d=date(f), target=new Date(+d), anchor=d.getUTCDate();
    target.setUTCDate(1);
    target.setUTCMonth(target.getUTCMonth()+n+1,0);
    target.setUTCDate(Math.min(anchor,target.getUTCDate()));
    return key(target);
  }
  const MAXSPAN={semana:6,mes:27,'año':364};
  const span=e=>valid(e.ff)&&e.ff>=e.f?Math.min((date(e.ff)-date(e.f))/day,MAXSPAN[e.r]??366):0;
  function* starts(e,from,to){
    if(!valid(e.f)||e.f>to)return;
    const base=date(e.f), y=base.getUTCFullYear(), m=base.getUTCMonth(), d=base.getUTCDate();
    const first=date(from), months=(first.getUTCFullYear()-y)*12+first.getUTCMonth()-m;
    if(e.r==='semana'){
      let f=shift(e.f,7*Math.max(0,Math.ceil((first-base)/(7*day))));
      for(;f<=to;f=shift(f,7))yield f;
    }else if(e.r==='mes'||e.r==='año'){
      const step=e.r==='mes'?1:12, anchor=new Date(base);
      for(let k=Math.max(0,Math.floor(months/step));;k++){
        anchor.setUTCDate(1);
        anchor.setUTCFullYear(y,m+k*step);
        if(key(anchor)>to)break;
        anchor.setUTCDate(d);
        if(anchor.getUTCDate()===d&&key(anchor)>=from&&key(anchor)<=to)yield key(anchor);
      }
    }else if(e.f>=from)yield e.f;
  }
  function fixed(){
    return [
      {f:C.cumple,t:'Cumpleaños de '+C.ella,r:'año',c:'dorado'},
      {f:C.cumpleYo,t:'Cumpleaños de '+C.yo,r:'año',c:'dorado'},
      {f:C.inicio,t:'Nuestro aniversario',r:'año',c:'vino'},
      {f:C.inicio,t:'Nuestro mesario',r:'mes',c:'lila'}
    ].filter(e=>valid(e.f)).map(e=>({...e,h:'',fixed:true}));
  }
  const order=(a,b)=>a.f.localeCompare(b.f)||(a.h||'').localeCompare(b.h||'')||a.t.localeCompare(b.t,'es-MX');
  function occurrences(from,to){
    const out=[];
    for(const e of [...EVS.all(),...fixed()]){
      const duration=span(e);
      for(const start of starts(e,shift(from,-duration),to)){
        const end=shift(start,duration);
        for(let f=start<from?from:start;f<=end&&f<=to;f=shift(f,1)){
          out.push({...e,f,h:f===start?e.h||'':'',c:color(e.c),start,end,startHour:e.h||''});
          if(out.length>=3000)return out.sort(order);
        }
      }
    }
    return out.sort(order);
  }
  function next(e,from){
    return starts(e,from,shift(from,366*8)).next().value;
  }
  const format=(f,options)=>date(f).toLocaleDateString('es-MX',{...options,timeZone:'UTC'});
  return {colors,color,date,valid,shift,shiftMonth,today,occurrences,next,format,order,span};
})();

/* ====== Recordatorios de fechas para Jon ====== */
(function(){
  if(PV_MODE)return;
  const clave='fechas-recordadas', pendientes=new Set();
  const cumple=CAL.valid(C.cumple)?(C.cumple.endsWith('-02-29')?'2000':'1900')+C.cumple.slice(4):'';
  const lista=grupo=>Array.isArray(grupo)?grupo:Array.isArray(grupo?.e)?grupo.e:[];
  let aviso;
  async function mostrar(){
    if(VIEWER()!=='yo'||document.hidden||document.body.classList.contains('locked'))return;
    const hoy=CAL.today();
    const fechas=[
      {id:'cumple',f:cumple,r:'año',nombre:'el cumpleaños de '+C.ella},
      {id:'aniversario',f:C.inicio,r:'año',nombre:'nuestro aniversario'},
      {id:'sanvalentin',f:'2000-02-14',r:'año',nombre:'San Valentín'},
      {id:'nochebuena',f:'2000-12-24',r:'año',nombre:'Nochebuena'},
      {id:'navidad',f:'2000-12-25',r:'año',nombre:'Navidad'},
      {id:'fin-de-ano',f:'2000-12-31',r:'año',nombre:'fin de año'},
      {id:'ano-nuevo',f:'2000-01-01',r:'año',nombre:'Año Nuevo'}
    ];
    const eventos=[...lista(C.especiales),...[...lista(C.eventos),...EVS.all()].filter(e=>e?.importante||e?.especial)];
    for(const evento of eventos){
      if(!evento||evento.x)continue;
      if(typeof evento==='string'){fechas.push({f:evento,nombre:'una fecha especial'});continue}
      fechas.push({id:evento.id,f:evento.f||evento.fecha||evento.d,r:evento.r,
        nombre:String(evento.t||evento.titulo||evento.nombre||'una fecha especial')});
    }
    const avisos=[];
    for(const evento of fechas){
      const fecha=CAL.next(evento,CAL.shift(hoy,1));
      if(!fecha)continue;
      const dias=fecha===CAL.shift(hoy,1)?1:fecha===CAL.shift(hoy,7)?7:0;
      if(!dias)continue;
      const datos=JSON.stringify([evento.id||evento.nombre,fecha,dias]);
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(datos));
      const id='fecha-'+b64(new Uint8Array(hash));
      const texto=dias===1?'Mañana es '+evento.nombre:'Faltan 7 días para '+evento.nombre;
      avisos.push({id,texto,destino:['cumple','aniversario','sanvalentin'].includes(evento.id)?evento.id:'calendario'});
    }
    if(VIEWER()!=='yo'||document.hidden||document.body.classList.contains('locked'))return;
    const vistos=new Set(datosLocales(clave)), nuevos=[];
    for(const {id,texto,destino} of avisos){
      if(vistos.has(id)||pendientes.has(id))continue;
      vistos.add(id);pendientes.add(id);nuevos.push(texto);
      const quitar=()=>{pendientes.delete(id);PEND.set(id,null)};
      PEND.set(id,{n:1,t:texto,del:quitar,go:()=>{
        quitar();
        const s=document.getElementById(destino);
        GOTO(s&&!s.hidden&&!s.matches('.oculta,.fuera')?destino:'calendario');
      }});
    }
    if(!nuevos.length)return;
    LS.set(clave,JSON.stringify([...vistos].slice(-200)));
    if(!aviso?.isConnected){
      aviso=h('div',{class:'auth-warn maintenance-warn fechas-warn'},
        h('div',{role:'status'}),
        h('button',{type:'button','aria-label':'Cerrar',onclick:()=>aviso.remove()},'×'));
      document.getElementById('avisosPagina').append(aviso);
    }
    aviso.firstElementChild.append(...nuevos.map(texto=>h('div',null,texto)));
  }
  const revisar=()=>mostrar().catch(()=>{});
  bienvenidaLista.then(()=>{
    revisar();
    EVS.on(revisar);
    window.addEventListener('unlocked',revisar);
    document.addEventListener('visibilitychange',revisar);
    window.addEventListener('viewerchange',()=>{
      if(VIEWER()==='yo'){revisar();return}
      aviso?.remove();
      for(const id of pendientes)PEND.set(id,null);
      pendientes.clear();
    });
  });
})();

/* ====== La próxima vez que nos vemos ====== */
(function(){
  const box=document.getElementById('vernos'), title=document.getElementById('vernosTitle');
  const open=document.getElementById('vernosOpen'), form=document.getElementById('vernosForm');
  const input=form.elements.fecha;
  function render(){
    const today=CAL.today(), f=EVS.visit()?.f;
    const next=CAL.valid(f)&&f>=today;
    const days=next?(CAL.date(f)-CAL.date(today))/86400000:0;
    box.hidden=PV_MODE&&!next;
    open.hidden=PV_MODE||!form.hidden;
    input.min=today;
    title.textContent=next?(days===0?'¡Hoy nos vemos!':days===1?'Falta 1 día para vernos':'Faltan '+days+' días para vernos'):'Ganas de vernos 💛';
    open.textContent=next?'Cambiar fecha':'Poner fecha';
  }
  function toggle(edit){
    form.hidden=!edit;
    open.hidden=edit||PV_MODE;
    open.setAttribute('aria-expanded',String(edit));
    (edit?input:open).focus();
  }
  open.onclick=()=>{
    if(PV_MODE)return;
    const f=EVS.visit()?.f;
    input.value=CAL.valid(f)&&f>=CAL.today()?f:'';
    toggle(true);
  };
  document.getElementById('vernosCancel').onclick=()=>toggle(false);
  form.onsubmit=e=>{
    e.preventDefault();
    if(PV_MODE)return;
    input.min=CAL.today();
    if(!CAL.valid(input.value)||!input.reportValidity())return;
    EVS.scheduleVisit(input.value);
    toggle(false);
  };
  EVS.on(render);
  window.addEventListener('viewerchange',render);
  window.addEventListener('unlocked',render);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
  render();
  pollVisible(render,30000);
})();

/* ====== Lo que viene ====== */
(function(){
  const list=document.getElementById('evList'), st=document.getElementById('evSt');
  const at=(date,time)=>new Date(date+'T'+time+':00-06:00');
  const when=x=>at(x.f,x.h||'23:59');
  const hour=x=>when(x).toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit',timeZone:'America/Mexico_City'});
  const dateParam=d=>d.replaceAll('-','');
  const timeParam=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
  const isFuture=(x,now,today)=>!x.enCurso&&(x.f>today||(x.f===today&&(!x.h||when(x)>now)));
  function openCalendar(x){
    if(PV_MODE||!isFuture(x,new Date(),CAL.today()))return;
    let dates;
    const start=x.h?when(x):null;
    if(start&&Number.isFinite(+start)){
      const end=x.hf?at(x.end,x.hf):null;
      const impliedEnd=x.end===x.f?new Date(+start+3600000):at(CAL.shift(x.end,1),'00:00');
      dates=timeParam(start)+'/'+timeParam(end>start?end:impliedEnd);
    }else{
      dates=dateParam(x.f)+'/'+dateParam(CAL.shift(x.end,1));
    }
    const params=new URLSearchParams({action:'TEMPLATE',text:x.t,dates,details:'Desde Nuestro lugar'});
    const link=document.createElement('a');
    link.href='https://calendar.google.com/calendar/render?'+params;
    // La navegación en la misma WebView pasa por shouldOverrideUrlLoading.
    link.target=window.AndroidApp?'_self':'_blank';
    link.rel='noopener';
    document.body.append(link);link.click();link.remove();
  }
  function render(){
    const now=new Date(), today=CAL.today(), live=EVS.all().filter(x=>CAL.valid(x.f));
    const hoyOc=CAL.occurrences(today,today);
    const up=live.map(x=>{
      const ongoing=hoyOc.find(o=>o.id===x.id);
      const f=ongoing?.start??(x.r?CAL.next(x,today):x.f);
      if(!f)return null;
      const enCurso=!!ongoing&&f<today;
      return {...x,f,h:enCurso?'':x.h,enCurso,end:CAL.shift(f,CAL.span(x))};
    }).filter(x=>x&&(x.enCurso||x.f>=today)).sort(CAL.order);
    const past=live.length-up.length;
    list.innerHTML=up.length?'':'<div class="nb-empty">agrega la próxima cita, un viaje o un cumpleaños</div>';
    up.forEach(x=>{
      const days=(CAL.date(x.f)-CAL.date(today))/86400000;
      let n,u; if(x.enCurso){n='En curso';u=''} else if(days===0){n='¡Hoy!';u=x.h?('a las '+hour(x)):'es hoy'} else if(days===1){n='1';u='día'} else {n=String(days);u='días'}
      if(days===0&&x.h&&!x.enCurso){const ms=when(x)-now; if(ms>0){const hh=Math.floor(ms/3600000),mm=Math.floor(ms%3600000/60000);n=hh?hh+'h':mm+'m';u=hh?('y '+mm+' min'):'min'}else{n='Ahora';u=''}}
      const d=document.createElement('div'); d.className='ev'+(days===0?' today':'');
      d.innerHTML=`<div class="ev-n"><b>${esc(n)}</b>${u?`<span>${esc(u)}</span>`:''}</div><div class="ev-b"><div class="ev-t"></div><div class="ev-d"></div></div>`;
      d.querySelector('.ev-t').textContent=x.t;
      d.querySelector('.ev-d').textContent=CAL.format(x.f,{weekday:'long',day:'numeric',month:'long'})+(x.h?' a las '+hour(x):'');
      if(!PV_MODE&&isFuture(x,now,today)){
        const calendar=document.createElement('button');
        calendar.type='button';
        calendar.className='ev-cal';
        calendar.append(...iconText('planes','Al calendario'));
        calendar.onclick=()=>openCalendar(x);
        d.querySelector('.ev-b').append(calendar);
      }
      const b=document.createElement('button'); b.className='ev-x'; buttonIcon(b,'x','Quitar evento'); b.title='Quitar';
      b.onclick=()=>{confirmAction(b,'Eliminar evento para los dos',()=>{EVS.remove(x.id)})};
      d.append(b); list.append(d);
    });
    if(past){const p=document.createElement('div');p.className='ev-past';p.textContent=past===1?'1 evento ya pasó':past+' eventos ya pasaron';list.append(p)}
  }
  const form=document.getElementById('evForm'), fIn=document.getElementById('evF');
  fIn.min=CAL.today();
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(PV_MODE){st.textContent=EVS.preview;return}
    const t=document.getElementById('evT').value.trim(), f=fIn.value, h=document.getElementById('evH').value;
    if(!t||!CAL.valid(f)){st.textContent=!t?'Escribe qué es':'Elige la fecha';return}
    if(EVS.save({t,f,h})){form.reset();burst(12)}
  });
  EVS.on(render);render();pollVisible(render,30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){fIn.min=CAL.today();render()}});
})();

/* ====== Nuestro calendario ====== */
(function(){
  const $=id=>document.getElementById(id), {today,shift,date,format,occurrences}=CAL;
  const days=$('calDays'), entries=$('calEntries'), dlg=$('calEditor'), form=$('calForm');
  const field=k=>form.elements.namedItem(k);
  const full=f=>format(f,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  let selected=today(), month=selected.slice(0,7)+'-01', agenda=false, editing=null, chosen;
  function button(text,fn,cls){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.className=cls;b.onclick=fn;return b;
  }
  function report(text){
    $('calStatus').textContent=text;
    $('calStatus').hidden=!text;
  }
  function paintColors(){
    $('calColors').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.color===chosen));
  }
  for(const [c,label] of Object.entries(CAL.colors)){
    const b=button(label,()=>{chosen=c;paintColors()},'cal-'+c);
    b.dataset.color=c;$('calColors').append(b);
  }
  function hours(){
    const all=field('allDay').checked;
    field('h').disabled=field('hf').disabled=all;
    field('h').required=!all;
  }
  function open(f,e){
    editing=e||null;form.reset();report('');
    $('calEditorTitle').textContent=e?'Editar evento':'Nuevo evento';
    $('calDelete').hidden=!e;
    for(const k of ['t','f','h','ff','hf','r','n'])field(k).value=e?.[k]||(k==='f'?f:'');
    field('allDay').checked=!field('h').value;hours();
    chosen=CAL.color(e?.c);paintColors();dlg.showModal();
  }
  field('allDay').onchange=hours;
  $('calCancel').onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{if(e.target===dlg){
    const r=dlg.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
  }});
  form.onsubmit=e=>{
    e.preventDefault();
    if(PV_MODE){report(EVS.preview);return}
    const {t,f,h,ff,hf,r,n}=Object.fromEntries(new FormData(form));
    const title=t.trim(), end=ff||f;
    if(!title){report('Escribe el título');field('t').focus();return}
    if(!CAL.valid(f)||(ff&&!CAL.valid(ff))||end<f||(h&&hf&&end===f&&hf<h)){
      report('El fin debe ser igual o posterior al inicio');return;
    }
    const days=(CAL.date(end)-CAL.date(f))/86400000, lim={semana:6,mes:27,'año':364}[r]??366;
    if(days>lim){report(r?'Si se repite, no puede durar más que el tiempo entre repeticiones':'Un evento puede durar hasta un año');return}
    const fields={t:title.slice(0,80),f,h:h||'',ff,hf:hf||'',n:n.trim().slice(0,500),r,c:chosen};
    if(editing){fields.id=editing.id;
      const cur=EVS.all().find(x=>x.id===editing.id);
      if(cur&&(cur.u||0)!==(editing.u||0)){editing=cur;report('Esto cambió mientras lo editabas. Revisa y vuelve a guardar.');for(const k of ['t','f','h','ff','hf','r','n'])field(k).value=cur[k]||'';field('allDay').checked=!field('h').value;hours();chosen=CAL.color(cur.c);paintColors();return}}
    if(EVS.save(fields))dlg.close();
    else report('Este evento ya no está disponible');
  };
  $('calDelete').onclick=()=>{
    if(PV_MODE){report(EVS.preview);return}
    const id=editing.id;
    confirmAction($('calDelete'),'Eliminar evento para los dos',()=>{EVS.remove(id);dlg.close()});
  };
  function nextMonth(n){
    const d=date(month);d.setUTCMonth(d.getUTCMonth()+n);
    return d.toISOString().slice(0,10);
  }
  function move(n){month=nextMonth(n);selected=month;render()}
  function listDay(f,events,noAdd){
    const header=document.createElement('div'), title=document.createElement('h3');
    header.className='cal-date';title.textContent=format(f,{weekday:'long',day:'numeric',month:'long'});
    header.append(title);if(!noAdd)header.append(button('＋ Agregar',()=>open(f),'btn small alt'));entries.append(header);
    if(!events.length){
      const empty=document.createElement('div');empty.className='nb-empty';empty.textContent='Sin eventos';entries.append(empty);
    }
    for(const e of events){
      const row=e.fixed?document.createElement('div'):button('',()=>{
        const original=EVS.all().find(x=>x.id===e.id);
        if(original)open(f,original);
      },'');
      row.className='cal-entry cal-'+e.c;
      const time=document.createElement('time'), info=document.createElement('span'), name=document.createElement('strong');
      time.textContent=e.h?(e.start===e.end&&e.hf?e.h+'–'+e.hf:e.h):
        e.start!==f&&e.startHour?(f===e.end&&e.hf?'Hasta '+e.hf:'Continúa'):'Todo el día';
      name.textContent=e.t;info.append(name);
      if(e.n){const note=document.createElement('small');note.textContent=e.n.length>100?e.n.slice(0,100)+'…':e.n;info.append(note)}
      row.append(time,info);entries.append(row);
    }
  }
  function render(){
    const now=today(), from=agenda?now:month, to=agenda?shift(now,59):shift(nextMonth(1),-1);
    const grouped=new Map();
    for(const e of occurrences(from,to)){
      if(!grouped.has(e.f))grouped.set(e.f,[]);
      grouped.get(e.f).push(e);
    }
    $('calMonth').setAttribute('aria-pressed',!agenda);
    $('calAgenda').setAttribute('aria-pressed',agenda);
    $('calMonthView').hidden=agenda;entries.replaceChildren();
    if(agenda){
      entries.append(button('＋ Agregar',()=>open(now),'btn small alt cal-agenda-add'));
      if(!grouped.size){const empty=document.createElement('div');empty.className='nb-empty';empty.textContent='No hay nada en los próximos 60 días';entries.append(empty)}
      for(const [f,events] of grouped)listDay(f,events,true);
      return;
    }
    {const mn=format(month,{month:'long',year:'numeric'});$('calMonthName').textContent=mn.charAt(0).toUpperCase()+mn.slice(1)}
    days.replaceChildren();
    const offset=(date(month).getUTCDay()+6)%7;
    for(let i=0;i<offset;i++)days.append(document.createElement('span'));
    for(let f=month;f<=to;f=shift(f,1)){
      const count=grouped.get(f)||[];
      const b=button(String(date(f).getUTCDate()),()=>{
        selected=f;render();days.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      },'cal-day');
      b.setAttribute('aria-label',full(f)+(count.length?', '+count.length+(count.length===1?' evento':' eventos'):''));
      b.setAttribute('aria-pressed',f===selected);
      if(f===now)b.setAttribute('aria-current','date');
      const marks=document.createElement('span');marks.className='cal-marks';marks.setAttribute('aria-hidden','true');
      for(const e of count.slice(0,3)){
        const dot=document.createElement('i');dot.className='cal-dot cal-'+e.c;marks.append(dot);
      }
      b.append(marks);
      if(count.length>3){const more=document.createElement('small');more.textContent='+'+(count.length-3);b.append(more)}
      days.append(b);
    }
    listDay(selected,grouped.get(selected)||[]);
  }
  $('calPrev').onclick=()=>move(-1);$('calNext').onclick=()=>move(1);
  $('calToday').onclick=()=>{selected=today();month=selected.slice(0,7)+'-01';render()};
  $('calMonth').onclick=()=>{agenda=false;render()};
  $('calAgenda').onclick=()=>{agenda=true;render()};
  let touch, swipeAt=0;
  days.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
  days.addEventListener('touchcancel',()=>{touch=null},{passive:true});
  days.addEventListener('touchend',e=>{
    if(!touch)return;
    const end=e.changedTouches[0], dx=end.clientX-touch.clientX, dy=end.clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4){swipeAt=Date.now();move(dx<0?1:-1)}
  },{passive:true});
  days.addEventListener('click',e=>{if(Date.now()-swipeAt<350){e.preventDefault();e.stopPropagation()}},true);
  let lastDay=today();
  pollVisible(()=>{const now=today();if(now!==lastDay){lastDay=now;render()}},60000);
  EVS.on(render);render();
})();

