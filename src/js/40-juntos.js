/* Cartas para abrir juntos, promesas, corazones y pregunta semanal. */
const romance={
  nombre:w=>w==='yo'?C.yo:C.ella,
  otro:()=>VIEWER()==='yo'?'ella':'yo',
  visible:(id,w=VIEWER())=>C.ocultas?.[id]!=='dos'&&(w!=='ella'||C.ocultas?.[id]!=='ella'),
  fecha:a=>DK(MXD(a)),
  registro:(o,a=Date.now())=>({id:UID(),a,u:a,...o}),
  boton:(txt,onclick,alt=false)=>h('button',{type:'button',class:'btn small'+(alt?' alt':''),onclick},txt),
  vacio:contentEmpty,
  aviso(tipo,txt,sender=VIEWER()){
    if(PV_MODE||VIEWER()!==sender||!romance.visible(tipo,romance.otro()))return;
    if(sender==='yo')avisarElla(txt,tipo,true);
    else avisar(txt,tipo,'yo');
  },
  store:(file,field,max,onChange,retain)=>SHARED(file+'.bin',field,file+'-cache',max,onChange,
    {readOnly:PV_MODE,encryptedCache:true,retain}),
  editable:id=>!PV_MODE&&GG.on&&romance.visible(id)&&!document.body.classList.contains('locked')
};

window.addEventListener('viewerchange',()=>{
  for(const id of ['juntos','luna','promesa','pense','libro','profunda'])
    document.getElementById(id).classList.toggle('oculta',!romance.visible(id));
});

function romanceForm(label,submit,max,onSave,onCancel){
  const input=h('textarea',{class:'pq-in',rows:3,maxlength:max,'aria-label':label,placeholder:label,required:true});
  const save=h('button',{class:'btn small',type:'submit'},submit);
  const actions=h('div',{class:'romance-actions'},save,onCancel&&romance.boton('Cancelar',onCancel,true));
  const form=h('form',{class:'card romance-form',onsubmit:e=>{
    e.preventDefault();
    const text=input.value.trim();
    if(text&&onSave(text)!==false)form.reset();
  }},input,actions);
  return {form,input};
}

function romanceOnEntry(sec,store,onEntry=()=>{},poll=false){
  let active=sectionActive(sec);
  const observer=new MutationObserver(()=>{
    const next=sectionActive(sec);
    if(next&&!active){store.refresh();onEntry()}
    active=next;
  });
  observer.observe(sec,{attributes:true,attributeFilter:['hidden','class']});
  if(poll&&!PV_MODE&&GG.on){
    let inView=false;
    new IntersectionObserver(([entry])=>{inView=entry.isIntersecting}).observe(sec);
    pollVisible(()=>{if(inView&&active&&!document.body.classList.contains('locked'))store.refresh()},30e3);
  }
}

const cartasJuntos=(()=>{
  const sec=document.getElementById('juntos'), box=document.getElementById('juntosBox');
  const ventana=120e3;
  const S=romance.store('juntos','c',Infinity,render);
  const list=h('div',{class:'romance-list'}), editor=h('div',null);
  let editando='', timer=0, expiry=0, inView=false;
  const {form,input}=romanceForm('Escribe una carta para '+romance.nombre(romance.otro()),'Guardar carta',4000,text=>{
    if(!romance.editable('juntos'))return false;
    if(editando){
      const card=state().find(x=>x.id===editando);
      if(!card||card.open||card.de!==VIEWER())return false;
      const record=S.all().find(x=>x.id===card.id);
      record.t=text;record.rev=UID();record.u=Math.max(Date.now(),record.u+1);
      editando='';editor.replaceChildren();S.save();
    }else{
      S.add(romance.registro({de:VIEWER(),para:romance.otro(),t:text,rev:UID()}));
    }
  });
  const write=romance.boton('Escribir una carta',()=>{
    editando='';form.reset();editor.replaceChildren(form);input.focus();
  });
  box.append(!PV_MODE&&GG.on?write:romance.vacio(PV_MODE?'Vista previa de las cartas.':'Activa el guardado compartido para escribirse cartas.'),editor,list);
  form.querySelector('.romance-actions').append(romance.boton('Cancelar',()=>{editando='';editor.replaceChildren();write.focus()},true));

  function state(){
    const taps=new Map(), openings=new Map();
    for(const x of S.all()){
      if(x.k==='abierta')openings.set(x.card,x);
      if(x.k!=='toque')continue;
      const byRevision=taps.get(x.rev)||[];
      byRevision.push(x);taps.set(x.rev,byRevision);
    }
    return S.all().filter(x=>!x.k&&!x.x).map(x=>{
      const presses=taps.get(x.rev)||[];
      const latest={};
      let opened=0;
      // La lista llega ordenada por fecha desde SHARED.
      for(const tap of presses){
        const other=latest[tap.w==='yo'?'ella':'yo'];
        if(!opened&&other&&tap.a-other.a<ventana)opened=tap.a;
        latest[tap.w]=tap;
      }
      const saved=openings.get(x.id);
      return {...x,latest,saved,open:saved?.a||opened,text:saved?.t??x.t};
    }).reverse();
  }

  function tocar(id){
    if(!romance.editable('juntos'))return;
    const card=state().find(x=>x.id===id), me=VIEWER(), other=romance.otro(), now=Date.now();
    if(!card||card.open||now-(card.latest[me]?.a||0)<ventana)return;
    const first=now-(card.latest[other]?.a||0)>=ventana;
    S.add(romance.registro({k:'toque',card:id,rev:card.rev,w:me},now),first?remote=>{
      if(Date.now()-now>=ventana||remote.some(x=>x.k==='toque'&&x.rev===card.rev&&x.w!==me&&Math.abs(now-x.a)<ventana))return;
      romance.aviso('juntos',romance.nombre(me)+' quiere abrir una carta contigo, entra ya',me);
    }:null);
  }

  function waitTimers(cards){
    clearInterval(timer);clearTimeout(expiry);
    if(PV_MODE||!GG.on)return;
    const now=Date.now();
    const deadlines=cards.filter(x=>!x.open&&x.latest[VIEWER()])
      .map(x=>x.latest[VIEWER()].a+ventana).filter(end=>end>now);
    if(!deadlines.length)return;
    expiry=setTimeout(render,Math.min(...deadlines)-now);
    if(!inView||!sectionActive(sec)||document.hidden||document.body.classList.contains('locked'))return;
    timer=setInterval(()=>{
      if(inView&&sectionActive(sec)&&!document.hidden&&!document.body.classList.contains('locked')&&deadlines.some(end=>end>Date.now()))S.refresh();
    },5000);
  }

  function render(){
    const cards=state(), me=VIEWER(), now=Date.now();
    const expanded=new Map([...list.querySelectorAll('details[data-carta]')].map(x=>[x.dataset.carta,x.open]));
    if(!PV_MODE&&GG.on){
      // Persiste el momento aunque los dos toques se hayan combinado primero en este dispositivo.
      for(const card of cards.filter(x=>x.open&&!x.saved)){
        queueMicrotask(()=>{
          const id='abierta:'+card.id;
          if(!S.all().some(x=>x.id===id))S.add(romance.registro({id,k:'abierta',card:card.id,t:card.t},card.open));
        });
      }
    }
    if(editando&&!cards.some(x=>x.id===editando&&!x.open)){
      editando='';editor.replaceChildren();
    }
    if(!cards.length)list.replaceChildren(romance.vacio('Aquí quedarán las cartas que se escriban.',{
      label:'Escribir una carta',onAdd:romance.editable('juntos')?()=>write.click():null
    }));
    else list.replaceChildren(...cards.map(card=>{
      const mine=card.de===me, last=card.latest[me]?.a||0, waiting=last&&now-last<ventana;
      const heading=h('b',null,mine?'Tu carta para '+romance.nombre(card.para):'Una carta de '+romance.nombre(card.de)+' para ti');
      const row=h('article',{class:'card romance-entry'},heading);
      if(card.open){
        row.append(h('details',{'data-carta':card.id,open:expanded.get(card.id)??now-card.open<ventana},h('summary',null,'Leer carta'),
          h('p',{class:'romance-text'},FILL(card.text)),h('small',null,'Abierta el '+fdate(romance.fecha(card.open)))));
      }else{
        if(mine)row.append(h('p',{class:'romance-text'},FILL(card.t)));
        if(waiting)row.append(h('small',{role:'status'},'Esperando a '+romance.nombre(romance.otro())+'…'));
        if(!PV_MODE&&GG.on){
          const controls=h('div',{class:'romance-actions'});
          if(!waiting)controls.append(romance.boton(last?'Volver a intentar':'Abrir juntos',()=>tocar(card.id)));
          if(mine)controls.append(romance.boton('Editar',()=>{
            editando=card.id;input.value=card.t;editor.replaceChildren(form);input.focus();
            input.scrollIntoView({block:'nearest'});
          },true));
          row.append(controls);
        }
      }
      return row;
    }));
    waitTimers(cards);
    window.dispatchEvent(new Event('cartas-abiertas'));
  }

  if(!PV_MODE&&GG.on){
    const observer=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;waitTimers(state())});
    observer.observe(sec);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();else waitTimers([])});
    window.addEventListener('unlocked',()=>waitTimers(state()));
    new MutationObserver(()=>waitTimers(state())).observe(document.body,{attributes:true,attributeFilter:['class']});
  }
  romanceOnEntry(sec,S,render);
  window.addEventListener('viewerchange',()=>{
    editando='';form.reset();editor.replaceChildren();
    const label='Escribe una carta para '+romance.nombre(romance.otro());
    input.placeholder=label;input.setAttribute('aria-label',label);render();
  });
  render();
  return {abiertas:()=>state().filter(x=>x.open).map(x=>({id:'juntos',t:FILL(x.text),a:x.open,de:x.de}))};
})();

const promesas=(()=>{
  const sec=document.getElementById('promesa'), box=document.getElementById('promesaBox');
  const S=romance.store('promesas','p',Infinity,render);
  const list=h('div',{class:'romance-list'}), editing=h('div',null);
  let editingId='';
  const {form,input}=romanceForm('Una promesa para '+romance.nombre(romance.otro()),'Agregar promesa',600,text=>{
    if(!romance.editable('promesa'))return false;
    const me=VIEWER();
    if(editingId){
      const item=own(editingId);
      if(!item)return false;
      item.t=text;item.u=Math.max(Date.now(),item.u+1);
      stopEdit();S.save();
    }else{
      S.add(romance.registro({de:me,t:text}));
      romance.aviso('promesa',romance.nombre(me)+' te hizo una promesa');
    }
  });
  const submit=form.querySelector('[type="submit"]'), actions=submit.parentNode;
  const cancel=romance.boton('Cancelar',()=>{stopEdit();input.focus()},true);
  function stopEdit(){
    editingId='';input.value='';submit.textContent='Agregar promesa';cancel.remove();
  }
  const own=id=>S.all().find(x=>x.id===id&&!x.x&&!x.ref&&x.de===VIEWER());
  function entries(){
    const done=new Map();
    for(const x of S.all())if(x.ref&&x.hecha)done.set(x.ref,x.fh);
    return S.all().filter(x=>!x.x&&!x.ref).map(x=>({...x,hecha:done.has(x.id),fh:done.get(x.id)}));
  }

  function complete(id){
    if(!romance.editable('promesa')||!entries().some(x=>x.id===id&&!x.hecha))return;
    const me=VIEWER(), now=Date.now();
    S.add(romance.registro({id:'cumplida:'+id,ref:id,hecha:true,fh:now},now),
      ()=>romance.aviso('promesa',romance.nombre(me)+' marcó una promesa como cumplida',me));
  }

  function render(){
    const entriesNow=entries();
    if(editingId&&!own(editingId))stopEdit();
    const row=x=>{
      const mine=x.de===VIEWER();
      const item=h('article',{class:'card romance-entry'},
        h('small',null,mine?'Tu promesa para '+romance.nombre(romance.otro()):'De '+romance.nombre(x.de)+' para ti'),
        h('p',{class:'romance-text'},FILL(x.t)),
        x.hecha?h('small',null,'Cumplida el '+fdate(romance.fecha(x.fh))):null);
      if(!PV_MODE&&GG.on){
        const buttons=h('div',{class:'romance-actions'});
        if(!x.hecha)buttons.append(romance.boton('Cumplida',()=>complete(x.id)));
        if(mine){
          buttons.append(romance.boton('Editar',()=>{
            editingId=x.id;input.value=x.t;submit.textContent='Guardar cambios';actions.append(cancel);
            input.focus();input.scrollIntoView({block:'nearest'});
          },true));
          const del=romance.boton('Borrar',()=>confirmAction(del,'Borrar para los dos',()=>{
            const item=own(x.id);
            if(!romance.editable('promesa')||!item)return;
            item.x=1;item.u=Math.max(Date.now(),item.u+1);S.save();
          }),true);
          buttons.append(del);
        }
        item.append(buttons);
      }
      return item;
    };
    const pendientes=entriesNow.filter(x=>!x.hecha).reverse(), cumplidas=entriesNow.filter(x=>x.hecha).sort((a,b)=>b.fh-a.fh);
    list.replaceChildren(h('h3',null,'Por cumplir'),
      ...(pendientes.length?pendientes.map(row):[romance.vacio('Todavía no hay promesas por cumplir.',{
        icon:'nosotros',label:'Agregar promesa',onAdd:romance.editable('promesa')&&!editingId?()=>input.focus():null
      })]),
      h('h3',null,'Cumplidas'),
      ...(cumplidas.length?cumplidas.map(row):[romance.vacio('Aquí aparecerán las promesas cumplidas.')]));
  }
  if(!PV_MODE&&GG.on)editing.append(form);
  box.append(editing,list);
  romanceOnEntry(sec,S,undefined,true);
  window.addEventListener('viewerchange',()=>{
    stopEdit();
    const label='Una promesa para '+romance.nombre(romance.otro());
    input.placeholder=label;input.setAttribute('aria-label',label);render();
  });
  render();
  return {cumplidas:()=>entries().filter(x=>x.hecha)};
})();

(function(){
  const sec=document.getElementById('pense'), button=sec.querySelector('button');
  const status=document.getElementById('penseEstado'), info=document.getElementById('penseHoy');
  const limite=200, retencion=60*864e5;
  const dia=x=>x.d||romance.fecha(x.a);
  function retain(taps){
    const desde=Date.now()-retencion, counts=new Map();
    return taps.filter(x=>x.a>=desde).sort((a,b)=>a.a-b.a||a.id.localeCompare(b.id)).filter(x=>{
      const key=x.w+':'+dia(x), count=counts.get(key)||0;
      counts.set(key,count+1);
      return count<limite;
    });
  }
  const S=romance.store('pense','p',Infinity,render,retain);
  const count=(w,d)=>S.all().filter(x=>x.w===w&&dia(x)===d).length;
  function render(){
    const d=romance.fecha(), other=romance.otro(), n=count(other,d), own=count(VIEWER(),d);
    const received=n?'Hoy '+romance.nombre(other)+' pensó en ti '+n+(n===1?' vez':' veces'):'Cada corazón dice «hoy pensé en ti».';
    if(info.textContent!==received)info.textContent=received;
    button.disabled=PV_MODE||!GG.on||own>=limite;
    button.firstElementChild.textContent=own?'♥':'♡';
    const sent=own>=limite?'Llegaste al límite de hoy.':own?'Tus corazones de hoy: '+own:!GG.on&&!PV_MODE?'Activa el guardado compartido para enviar corazones.':'';
    if(status.textContent!==sent)status.textContent=sent;
  }
  button.onclick=()=>{
    if(!romance.editable('pense'))return;
    const w=VIEWER(), a=Date.now(), d=romance.fecha(a), n=count(w,d);
    if(n>=limite)return;
    S.add(romance.registro({w,d},a),n===0?remote=>{
      if(romance.fecha()===d&&!remote.some(x=>x.w===w&&dia(x)===d))
        romance.aviso('pense',romance.nombre(w)+' está pensando en ti 💭',w);
    }:null);
    button.classList.remove('latido');void button.offsetWidth;button.classList.add('latido');
  };
  const bridge=window.AndroidApp, retryKey='pense:android-replies';
  let importing=false;
  async function importAndroidPenseReplies(){
    if(importing||!romance.editable('pense'))return;
    importing=true;
    const w=VIEWER(), available=()=>romance.editable('pense')&&VIEWER()===w;
    try{
      const queued=Object.entries(JSON.parse(bridge.penseReplies()));
      if(!queued.length){GG.ok(retryKey);return}
      const taps=[];
      for(const [id,encrypted] of queued){
        if(!/^android:[0-9a-f-]{36}$/.test(id)||typeof encrypted!=='string')continue;
        try{
          const {a}=await decodeContent(bytesCache(encrypted));
          if(Number.isSafeInteger(a)&&a>0&&a<=Date.now())
            taps.push({id,a,u:a,w,d:romance.fecha(a)});
        }catch(e){}
      }
      if(!taps.length||!available())return;
      const remote=(await GG.pull('pense.bin',true))?.p||[];
      if(!available())return;
      let unconfirmed=false, save=false;
      const merged=GG.merge(remote,S.all());
      const confirmed=new Set(remote.map(x=>x.id));
      for(const tap of taps.sort((a,b)=>a.a-b.a)){
        if(confirmed.has(tap.id)){
          if(!bridge.ackPenseReply(tap.id))unconfirmed=true;
          continue;
        }
        if(tap.a<Date.now()-retencion){bridge.ackPenseReply(tap.id);continue}
        const local=S.all().find(x=>x.id===tap.id);
        if(local){save=true;unconfirmed=true;continue}
        if(merged.filter(x=>x.w===w&&dia(x)===tap.d).length>=limite){bridge.ackPenseReply(tap.id);continue}
        merged.push(tap);
        unconfirmed=true;
        S.add(tap,()=>{if(available())bridge.ackPenseReply(tap.id)});
      }
      if(save)S.save();
      if(unconfirmed)GG.retry(retryKey,importAndroidPenseReplies);
      else GG.ok(retryKey);
    }catch(e){GG.retry(retryKey,importAndroidPenseReplies)}
    finally{importing=false}
  }
  if(!PV_MODE&&typeof bridge?.penseReplies==='function'&&typeof bridge.ackPenseReply==='function'){
    window.importAndroidPenseReplies=importAndroidPenseReplies;
    window.addEventListener('unlocked',importAndroidPenseReplies);
    window.addEventListener('online',importAndroidPenseReplies);
    setTimeout(importAndroidPenseReplies,0);
  }
  romanceOnEntry(sec,S,render,true);
  window.addEventListener('viewerchange',render);
  pollVisible(render,30e3);
  render();
})();

/* Semana ISO calculada a partir de la fecha civil de México. La 53 vuelve a la pregunta 1. */
function semanaProfunda(now=MXD()){
  const d=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));
  d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));
  const year=d.getUTCFullYear();
  const week=Math.ceil(((d-Date.UTC(year,0,1))/864e5+1)/7);
  return year+'-W'+String(week).padStart(2,'0');
}

(function(){
  const sec=document.getElementById('profunda'), box=document.getElementById('profundaBox');
  const title=h('h3',null), current=h('div',{class:'card romance-entry'},title), replies=h('div',{class:'romance-list'});
  const history=h('div',{class:'romance-list'});
  const S=romance.store('profunda','r',Infinity,render);
  let shownWeek='';
  const draft=romanceForm('Escribe tu respuesta','Responder',2000,t=>{
    if(!romance.editable('profunda'))return false;
    const w=VIEWER(), sem=semanaProfunda();
    if(sem!==shownWeek||S.all().some(x=>x.sem===sem&&x.w===w)){render();return false}
    const id=sem+':'+w;
    S.add(romance.registro({id,w,sem,t}),()=>romance.aviso('profunda',romance.nombre(w)+' ya respondió la pregunta de la semana',w));
  });
  const question=sem=>GEN(FILL(PREGUNTAS_PROFUNDAS[(Number(sem.slice(-2))-1)%PREGUNTAS_PROFUNDAS.length]));
  const answers=pair=>['yo','ella'].filter(w=>pair[w]).map(w=>h('div',{class:'romance-answer'},
    h('b',null,romance.nombre(w)),h('p',{class:'romance-text'},FILL(pair[w].t))));
  function render(){
    const sem=semanaProfunda(), groups=new Map();
    for(const x of S.all()){
      if(!/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(x.sem)||!['yo','ella'].includes(x.w))continue;
      const pair=groups.get(x.sem)||{};
      pair[x.w]=x;groups.set(x.sem,pair);
    }
    if(shownWeek&&shownWeek!==sem)draft.form.reset();
    shownWeek=sem;
    title.textContent=question(sem);
    const pair=groups.get(sem)||{};
    const mine=pair[VIEWER()];
    if(mine){
      draft.form.remove();
      replies.replaceChildren(...answers(pair));
      if(!pair[romance.otro()])replies.append(h('small',{role:'status'},'Esperando la respuesta de '+romance.nombre(romance.otro())+'…'));
    }else{
      replies.replaceChildren(romance.vacio(PV_MODE?'Vista previa de la pregunta.':GG.on?'Responde para ver lo que escribió '+romance.nombre(romance.otro())+'.':'Activa el guardado compartido para responder.'));
      if(!PV_MODE&&GG.on&&!draft.form.parentNode)current.append(draft.form);
    }
    const past=[...groups].filter(([week,pair])=>week<sem&&pair.yo&&pair.ella).sort(([a],[b])=>b.localeCompare(a));
    history.replaceChildren(...(past.length?[h('h3',null,'Semanas anteriores'),...past.map(([week,pair])=>
      h('details',{class:'card romance-entry'},h('summary',null,'Semana '+Number(week.slice(-2))+' de '+week.slice(0,4)),
        h('h4',null,question(week)),...answers(pair)))]:[]));
  }
  current.append(replies);
  box.append(current,history);
  romanceOnEntry(sec,S,render,true);
  window.addEventListener('viewerchange',()=>{draft.form.reset();render()});
  pollVisible(()=>{if(shownWeek!==semanaProfunda())render()},30e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&shownWeek!==semanaProfunda())render()});
  render();
})();

/* Fase sinódica media desde la luna nueva del 6 de enero de 2000 a las 18:14 UTC. */
function faseLunar(now=Date.now()){
  const cycles=(now-Date.UTC(2000,0,6,18,14))/(29.530588853*864e5);
  const phase=cycles-Math.floor(cycles), cosine=Math.cos(2*Math.PI*phase);
  const names=['Luna nueva','Luna creciente','Cuarto creciente','Gibosa creciente',
    'Luna llena','Gibosa menguante','Cuarto menguante','Luna menguante'];
  return {name:names[Math.round(phase*8)%8],light:Math.round(50*(1-cosine)),phase,cosine};
}

(function(){
  const sec=document.getElementById('luna'), box=document.getElementById('lunaBox');
  const labels=h('div',null), art=h('div',{class:'luna-disco','aria-hidden':'true'});
  box.append(h('div',{class:'card luna-card'},art,labels));
  function render(){
    const now=Date.now(), hour=MXD(now).getHours(), night=hour>=18||hour<6;
    sec.classList.toggle('fuera',!night&&C.fechasVer?.luna!=='siempre');
    if(sec.classList.contains('fuera'))return;
    const {name,light,phase,cosine}=faseLunar(now), rising=phase<.5;
    const side=rising?1:0, sweep=rising!==(cosine>0)?1:0;
    const radius=Math.max(.01,40*Math.abs(cosine));
    art.innerHTML='<svg viewBox="0 0 84 84" focusable="false"><circle cx="42" cy="42" r="40"></circle>'+
      '<path d="M42 2 A40 40 0 0 '+side+' 42 82 A'+radius+' 40 0 0 '+sweep+' 42 2Z"></path></svg>';
    labels.replaceChildren(h('h3',null,name),h('p',null,light+' % iluminada'),
      h('p',null,night?'Ahora mismo los dos podemos verla':'Volvemos a mirar el cielo a las 6 de la tarde.'),
      ...(night&&presenciaEnLinea()?[h('small',null,romance.nombre(romance.otro())+' también está aquí ahorita')]:[]));
  }
  render();
  pollVisible(render,30e3);
  window.addEventListener('presencia-en-linea',render);
  window.addEventListener('viewerchange',render);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
})();
