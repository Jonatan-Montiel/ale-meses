/* Promesas y pregunta semanal. */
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
  for(const id of ['promesa','profunda'])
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

// Lo abierto sigue abierto cuando la lista se vuelve a dibujar.
const romanceAbiertos=new Set();
function romancePlegable(clave,titulo,...contenido){
  return h('details',{class:'romance-plegable',open:romanceAbiertos.has(clave),
    ontoggle:e=>romanceAbiertos[e.target.open?'add':'delete'](clave)},h('summary',null,...[titulo].flat()),...contenido);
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
      nueva.open=false;
      romance.aviso('promesa',romance.nombre(me)+' te hizo una promesa');
    }
  });
  const submit=form.querySelector('[type="submit"]'), actions=submit.parentNode;
  const cancel=romance.boton('Cancelar',()=>stopEdit(),true);
  function stopEdit(){
    editingId='';input.value='';submit.textContent='Agregar promesa';cancel.remove();nueva.open=false;
  }
  const nueva=romancePlegable('promesa-nueva','Agregar promesa',form);
  nueva.classList.add('promesa-nueva');
  const escribir=()=>{nueva.open=true;input.focus()};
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
      const texto=h('span',{class:'romance-text'},FILL(x.t),
        x.hecha?h('small',null,(mine?'Tu promesa':'De '+romance.nombre(x.de))+'. Cumplida el '+fdate(romance.fecha(x.fh))):null);
      // Las acciones salen al tocar la promesa; sin acciones, es solo el texto.
      const item=!PV_MODE&&GG.on&&(mine||!x.hecha)?romancePlegable('promesa:'+x.id,texto):h('div',{class:'romance-fila'},texto);
      if(item.matches('details')){
        const buttons=h('div',{class:'romance-actions'});
        if(!x.hecha)buttons.append(romance.boton('Cumplida',()=>complete(x.id)));
        if(mine){
          buttons.append(romance.boton('Editar',()=>{
            editingId=x.id;input.value=x.t;submit.textContent='Guardar cambios';actions.append(cancel);
            escribir();input.scrollIntoView({block:'nearest'});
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
    const grupo=(titulo,L)=>L.length?[h('h3',null,titulo+' ('+L.length+')'),h('div',{class:'card romance-filas'},L.map(row))]:[];
    list.replaceChildren(
      ...(pendientes.length?[
        ...grupo('Tus promesas para '+romance.nombre(romance.otro()),pendientes.filter(x=>x.de===VIEWER())),
        ...grupo('Promesas de '+romance.nombre(romance.otro())+' para ti',pendientes.filter(x=>x.de!==VIEWER()))
      ]:[romance.vacio('Todavía no hay promesas por cumplir.',{
        icon:'nosotros',label:'Agregar promesa',onAdd:romance.editable('promesa')&&!editingId?escribir:null
      })]),
      cumplidas.length?h('div',{class:'card romance-filas'},
        romancePlegable('promesas-cumplidas','Cumplidas ('+cumplidas.length+')',cumplidas.map(row))):'');
  }
  if(!PV_MODE&&GG.on)editing.append(nueva);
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
  const answers=(sem,pair)=>['yo','ella'].filter(w=>pair[w]).map(w=>romancePlegable('respuesta:'+sem+':'+w,
    [h('b',null,romance.nombre(w)),h('span',{class:'romance-previa'},FILL(pair[w].t))],
    h('p',{class:'romance-text'},FILL(pair[w].t))));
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
      replies.replaceChildren(h('div',{class:'romance-filas'},answers(sem,pair)));
      if(!pair[romance.otro()])replies.append(h('small',{role:'status'},'Esperando la respuesta de '+romance.nombre(romance.otro())+'…'));
    }else{
      replies.replaceChildren(romance.vacio(PV_MODE?'Vista previa de la pregunta.':GG.on?'Responde para ver lo que escribió '+romance.nombre(romance.otro())+'.':'Activa el guardado compartido para responder.'));
      if(!PV_MODE&&GG.on&&!draft.form.parentNode)current.append(draft.form);
    }
    const past=[...groups].filter(([week,pair])=>week<sem&&pair.yo&&pair.ella).sort(([a],[b])=>b.localeCompare(a));
    history.replaceChildren(...(past.length?[h('div',{class:'card romance-filas'},romancePlegable('semanas-anteriores','Semanas anteriores ('+past.length+')',
      past.map(([week,pair])=>romancePlegable('semana:'+week,'Semana '+Number(week.slice(-2))+' de '+week.slice(0,4),
        h('h4',null,question(week)),answers(week,pair)))))]:[]));
  }
  current.append(replies);
  box.append(current,history);
  romanceOnEntry(sec,S,render,true);
  window.addEventListener('viewerchange',()=>{draft.form.reset();render()});
  pollVisible(()=>{if(shownWeek!==semanaProfunda())render()},30e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&shownWeek!==semanaProfunda())render()});
  render();
})();
