/* Avisos de las listas de Planes, con una pausa por tipo y remitente. */
function avisoPlanCompartido(tipo,me,texto,pausa){
  const destino=me==='yo'?'ella':'yo';
  if(PV_MODE||VIEWER()!==me||!AV_VE(tipo,destino))return;
  const key='av-plan:'+tipo+':'+me, now=Date.now();
  if(now-Number(LS.get(key)||0)<pausa)return;
  if(LS.set(key,String(now)))avisar(texto,tipo,destino);
}

function campoPlan(id,label,max,type='text'){
  const input=h('input',{id,type,class:'pq-in',maxlength:max,autocomplete:'off',spellcheck:'false',required:true});
  return {input,label:h('label',{for:id},label)};
}

(function(){
  const sec=document.getElementById('cuentas'), box=document.getElementById('cuentasBox');
  /* un borrado siempre gana: una edición atrasada no puede revivir una contraseña borrada */
  const borradoGana=(local,remote=[])=>{
    const borrados=new Set([...local,...(remote||[])].filter(x=>x?.x).map(x=>x.id));
    return GG.merge(local,remote).map(x=>borrados.has(x.id)&&!x.x?{...x,x:1,s:'',us:'',pw:'',n:''}:x);
  };
  const S=SHARED('cuentas.bin','c','cuentas-cache',1000,render,{readOnly:PV_MODE,encryptedCache:true,merge:borradoGana});
  const list=h('div',{class:'romance-list'});
  const service=campoPlan('cuenta-servicio','Servicio',60);
  const user=campoPlan('cuenta-usuario','Usuario o correo',120);
  const password=campoPlan('cuenta-clave','Contraseña',200,'password');
  const note=h('textarea',{id:'cuenta-nota',class:'pq-in',rows:2,maxlength:300,autocomplete:'off',spellcheck:'false'});
  const submit=h('button',{type:'submit',class:'btn small'},'Agregar cuenta');
  const cancel=romance.boton('Cancelar',stopEdit,true);
  const nuevaCuenta=romance.boton('＋ Agregar cuenta',()=>{abrirForm(true);service.input.focus()});
  function abrirForm(si){form.hidden=!si;nuevaCuenta.hidden=si}
  const mask='••••••';
  let editing='', hideCard=null, cardTimer=0, formTimer=0;
  const eye=romance.boton('',()=>showInput(password.input.type==='password'),true);
  /* contraseña al azar con crypto (sin letras que se confunden: l, I, O, 0) */
  function generarClave(n=16){
    const grupos=['abcdefghijkmnopqrstuvwxyz','ABCDEFGHJKLMNPQRSTUVWXYZ','23456789','!@#$%&*-_+=?'];
    const todo=grupos.join(''), azar=max=>{const lim=Math.floor(2**32/max)*max,u=new Uint32Array(1);do crypto.getRandomValues(u);while(u[0]>=lim);return u[0]%max};
    const out=grupos.map(g=>g[azar(g.length)]);
    while(out.length<n)out.push(todo[azar(todo.length)]);
    for(let i=out.length-1;i>0;i--){const j=azar(i+1);[out[i],out[j]]=[out[j],out[i]]}
    return out.join('');
  }
  const gen=romance.boton('Generar',()=>{password.input.value=generarClave();showInput(true);password.input.focus()},true);
  gen.setAttribute('aria-label','Generar una contraseña segura');
  const form=h('form',{class:'card romance-form planes-form',autocomplete:'off',onsubmit:save},
    h('div',null,service.label,service.input),
    h('div',null,user.label,user.input),
    h('div',null,password.label,h('div',{class:'cuenta-clave'},password.input,eye,gen)),
    h('div',null,h('label',{for:'cuenta-nota'},'Nota (opcional)'),note),
    h('div',{class:'romance-actions'},submit,cancel));
  const find=id=>S.all().find(x=>x.id===id&&!x.x);
  const editable=()=>romance.editable('cuentas')&&sectionActive(sec);
  const visible=()=>sectionActive(sec)&&!document.hidden&&!document.body.classList.contains('locked');

  function showInput(show){
    clearTimeout(formTimer);
    password.input.type=show?'text':'password';
    buttonIcon(eye,show?'ojoOff':'ojo',show?'Ocultar contraseña':'Mostrar contraseña');
    eye.setAttribute('aria-pressed',String(show));
    if(show)formTimer=setTimeout(()=>showInput(false),30e3);
  }

  function conceal(){
    clearTimeout(cardTimer);
    hideCard?.();
    hideCard=null;
    showInput(false);
  }

  function stopEdit(){
    editing='';
    form.reset();
    showInput(false);
    submit.textContent='Agregar cuenta';
    cancel.hidden=false;
    abrirForm(false);
    password.input.required=true;password.input.placeholder='';
  }

  function notice(me){
    avisoPlanCompartido('cuentas',me,'🔑 '+romance.nombre(me)+' actualizó «Nuestras cuentas»',10*60e3);
  }

  function save(e){
    e.preventDefault();
    if(!editable())return;
    const s=service.input.value.trim(), us=user.input.value.trim(), n=note.value.trim();
    const pw=password.input.value||(editing?find(editing)?.pw:'')||'';
    if(!s||!us||!pw)return;
    const de=VIEWER(), record={de,s,us,pw,n}, id=editing;
    stopEdit();
    if(id){
      const item=find(id);
      if(!item)return;
      Object.assign(item,record,{u:Math.max(Date.now(),item.u+1)});
      S.save();
    }else S.add(romance.registro(record));
    notice(de);
  }

  async function copy(text,element,reveal=()=>{}){
    if(PV_MODE||!visible())return;
    try{
      await navigator.clipboard.writeText(text);
      appToast('Copiado');
    }catch(e){
      if(!element.isConnected||!visible())return;
      reveal();
      const range=document.createRange(), selection=window.getSelection();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
      appToast('Texto seleccionado. Puedes copiarlo.');
    }
  }

  function card(x){
    const username=h('span',null,x.us), secret=h('span',null,mask);
    const toggle=romance.boton('Mostrar',()=>{
      if(toggle.getAttribute('aria-pressed')==='true'){conceal();return}
      reveal();
    },true);
    toggle.setAttribute('aria-pressed','false');
    toggle.setAttribute('aria-label','Mostrar contraseña');
    function reveal(){
      if(!visible())return;
      conceal();
      secret.textContent=x.pw;
      toggle.textContent='Ocultar';
      toggle.setAttribute('aria-pressed','true');
      toggle.setAttribute('aria-label','Ocultar contraseña');
      hideCard=()=>{
        const selection=window.getSelection();
        if(selection?.containsNode(secret,true))selection.removeAllRanges();
        secret.textContent=mask;
        toggle.textContent='Mostrar';
        toggle.setAttribute('aria-pressed','false');
        toggle.setAttribute('aria-label','Mostrar contraseña');
      };
      cardTimer=setTimeout(conceal,30e3);
    }
    const body=h('div',{class:'cuenta-cuerpo'},
      h('small',null,'Usuario o correo'),
      h('div',{class:'romance-actions cuenta-dato'},username,
        PV_MODE?null:romance.boton('Copiar',()=>copy(x.us,username),true)),
      h('small',null,'Contraseña'),
      h('div',{class:'romance-actions cuenta-dato'},secret,toggle,
        PV_MODE?null:romance.boton('Copiar',()=>copy(x.pw,secret,reveal),true)),
      x.n&&h('p',{class:'romance-text'},x.n),
      h('small',null,(x.u>x.a?'Editó ':'Agregó ')+romance.nombre(x.de)));
    const row=h('details',{class:'cuenta-fila'},
      h('summary',null,h('span',{class:'cuenta-s'},x.s),h('small',{class:'cuenta-us'},x.us)),body);
    row.addEventListener('toggle',()=>{
      if(!row.open){conceal();return}
      list.querySelectorAll('details.cuenta-fila[open]').forEach(d=>{if(d!==row)d.open=false});
    });
    if(!PV_MODE&&GG.on){
      const edit=romance.boton('Editar',()=>{
        if(!editable())return;
        conceal();
        editing=x.id;
        service.input.value=x.s;user.input.value=x.us;password.input.value='';note.value=x.n||'';
        password.input.required=false;password.input.placeholder='Déjala vacía para no cambiarla';
        submit.textContent='Guardar cambios';cancel.hidden=false;
        abrirForm(true);
        service.input.focus();
      },true);
      const del=romance.boton('Borrar',()=>confirmAction(del,'Borrar para los dos',()=>{
        if(!editable())return;
        const item=find(x.id);
        if(!item)return;
        const me=VIEWER();
        Object.assign(item,{x:1,u:Math.max(Date.now(),item.u+1),pw:'',us:'',s:'',n:''});
        S.save();
        notice(me);
      }),true);
      body.append(h('div',{class:'romance-actions'},edit,del));
    }
    return row;
  }

  function render(){
    clearTimeout(cardTimer);
    hideCard?.();
    hideCard=null;
    if(editing&&!find(editing))stopEdit();
    const rows=S.all().filter(x=>!x.x).sort((a,b)=>a.s.localeCompare(b.s,'es-MX',{sensitivity:'base'}));
    list.replaceChildren(...(rows.length?[h('div',{class:'card cuenta-lista'},rows.map(card))]:[romance.vacio('Aquí quedarán sus cuentas compartidas.')]));
  }

  if(!PV_MODE){
    submit.disabled=!GG.on;
    abrirForm(false);
    box.append(h('div',{class:'romance-actions planes-centro'},nuevaCuenta),form);
    if(!GG.on)box.append(romance.vacio('Activa el guardado compartido para agregar cuentas.'));
  }
  /* solo Jon puede exportar: un archivo en claro para guardar en su gestor de contraseñas */
  /* «Soy Jon» del buzón no basta: hace falta la app de Jon (?editar) o su token del editor */
  const soyAdmin=()=>!PV_MODE&&VIEWER()==='yo'&&(EDIT||!!LS.get('gh-token'));
  const exportar=romance.boton('Exportar contraseñas',()=>confirmAction(exportar,'Exportar',()=>{
    if(!soyAdmin()||!visible())return;
    const rows=S.all().filter(x=>!x.x).sort((a,b)=>a.s.localeCompare(b.s,'es-MX',{sensitivity:'base'}));
    if(!rows.length)return appToast('Todavía no hay cuentas para exportar.');
    const dia=DK(new Date()), app=window.AndroidApp;
    try{
      if(typeof app?.saveFile==='function'){
        const datos=JSON.stringify(rows.map(x=>({servicio:x.s,usuario:x.us,contrasena:x.pw,nota:x.n||''})),null,2);
        const donde=app.saveFile('cuentas-'+dia+'.json',datos);
        appToast(donde?'Listo: se guardó en '+donde:'No se pudo guardar el archivo.');
        return;
      }
      const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
      const csv='name,url,username,password,note\r\n'+rows.map(x=>[x.s,'',x.us,x.pw,x.n||''].map(q).join(',')).join('\r\n')+'\r\n';
      const a=h('a',{href:URL.createObjectURL(new Blob([csv],{type:'text/csv'})),download:'cuentas-'+dia+'.csv'});
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch(e){appToast('No se pudo exportar.')}
  },['El archivo tendrá todas las contraseñas sin cifrar.','Guárdalo en tu gestor de contraseñas y bórralo después.']),true);
  const exportBox=h('div',{class:'romance-actions'},exportar);
  const verExport=()=>{exportBox.hidden=!soyAdmin()};
  verExport();
  box.append(exportBox,list);
  showInput(false);
  romanceOnEntry(sec,S);
  /* al salir no queda ninguna contraseña escrita en el formulario */
  const limpiar=()=>{conceal();password.input.value=''};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)limpiar()});
  window.addEventListener('pagehide',limpiar);
  new MutationObserver(()=>{
    if(!visible())conceal();
    if(document.body.classList.contains('locked')){stopEdit();password.input.value=''}
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(()=>{if(!sectionActive(sec))limpiar()})
    .observe(sec,{attributes:true,attributeFilter:['class','hidden']});
  window.addEventListener('viewerchange',()=>{
    sec.classList.toggle('oculta',!romance.visible(sec.id));
    verExport();
    stopEdit();
    render();
  });
  render();
})();

(function(){
  const sec=document.getElementById('bebes'), box=document.getElementById('bebesBox');
  const people=['yo','ella'];
  const genders={nina:'Niña',nino:'Niño',ambos:'Cualquiera'};
  const normalize=name=>name.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es-MX').trim().replace(/\s+/g,' ');
  const likedBy=(item,person)=>item.l?.[person]===1;
  // Las dos personas pueden marcar el mismo nombre antes de recibir el voto de la otra.
  function merge(local,remote=[]){
    const previous=new Map(local.map(x=>[x.id,x]));
    const incoming=new Map((remote||[]).map(x=>[x.id,x]));
    return GG.merge(local,remote).map(item=>{
      const a=previous.get(item.id), b=incoming.get(item.id);
      if(!a||!b||a===b)return item;
      const l={};
      for(const person of people)if(likedBy(a,person)||likedBy(b,person))l[person]=1;
      const merged={...item,l};
      if(a.x||b.x)merged.x=1;
      return merged;
    });
  }
  const verify=(written,remote)=>GG.contains(written,remote,(item,found)=>
    (!item.x||found.x)&&(found.x||people.every(person=>!likedBy(item,person)||likedBy(found,person))));
  const S=SHARED('bebes.bin','b','bebes-cache',2000,render,{readOnly:PV_MODE,merge,verify});
  const list=h('div',{class:'romance-list'}), status=h('small',{role:'status'}), count=h('small',{class:'planes-cuenta'});
  const name=campoPlan('bebe-nombre','Nombre',40);
  const select=(id,opts)=>h('select',{id,class:'pq-in',autocomplete:'off',spellcheck:'false'},
    opts.map(([value,label])=>h('option',{value},label)));
  const gender=select('bebe-genero',['ambos','nina','nino'].map(value=>[value,genders[value]]));
  const ownerFilter=select('bebe-propuestas',[['','Todos'],...people.map(w=>[w,'Los de '+romance.nombre(w)])]);
  const genderFilter=select('bebe-filtro',[['','Todos'],...Object.entries(genders)]);
  const controls=h('div',{class:'card planes-filtros'},
    h('div',null,h('label',{for:ownerFilter.id},'Propuestas'),ownerFilter),
    h('div',null,h('label',{for:genderFilter.id},'Filtrar por'),genderFilter));
  const rows=()=>S.all().filter(x=>!x.x);
  const find=id=>rows().find(x=>x.id===id);
  const editable=()=>romance.editable('bebes')&&sectionActive(sec);
  const hasName=(items,nm)=>items.some(x=>!x.x&&normalize(x.nm)===normalize(nm));
  const form=h('form',{class:'card romance-form planes-form',autocomplete:'off',onsubmit:e=>{
    e.preventDefault();
    if(!editable())return;
    const nm=name.input.value.trim(), g=gender.value, de=VIEWER();
    if(!normalize(nm))return;
    if(hasName(rows(),nm)){
      status.textContent='Ese nombre ya está en la lista.';
      return;
    }
    status.textContent='';
    S.add(romance.registro({de,nm,g,l:{}}),remote=>{
      if(!hasName(remote,nm))avisoPlanCompartido('bebes',de,'👶 '+romance.nombre(de)+' propuso un nombre: '+nm,2*60e3);
    });
    e.currentTarget.reset();
  }},h('div',null,name.label,name.input),
  h('div',null,h('label',{for:gender.id},'Para'),gender),
  h('div',{class:'romance-actions'},h('button',{type:'submit',class:'btn small',disabled:!GG.on},'Agregar'),romance.boton('Cerrar',()=>abrirBebe(false),true)),status);
  const nuevoBebe=romance.boton('＋ Proponer nombre',()=>{abrirBebe(true);name.input.focus()});
  function abrirBebe(si){form.hidden=!si;nuevoBebe.hidden=si}

  function update(id,change){
    if(!editable())return;
    const item=find(id);
    if(!item||!change(item))return;
    item.u=Math.max(Date.now(),item.u+1);
    S.save();
  }

  const GICO={nina:'👧',nino:'👦',ambos:'✨'};
  function card(x){
    const me=VIEWER(), liked=likedBy(x,me), both=people.every(person=>likedBy(x,person));
    const vote=h('button',{type:'button',class:'btn small alt bebe-ico',onclick:()=>update(x.id,item=>{
      if(likedBy(item,VIEWER()))return false;
      item.l={...item.l,[VIEWER()]:1};
      return true;
    })},liked?'♥':'♡');
    vote.disabled=PV_MODE||liked||!GG.on;
    vote.setAttribute('aria-pressed',String(liked));
    vote.setAttribute('aria-label',(liked?'Ya te gusta ':'Me gusta ')+x.nm);
    const likes=people.filter(person=>likedBy(x,person)).map(romance.nombre);
    const row=h('div',{class:'bebe-fila'},
      h('span',{class:'bebe-g',title:genders[x.g],'aria-label':genders[x.g]},GICO[x.g]||'✨'),
      h('span',{class:'bebe-nm'},x.nm,both?h('small',null,' 💞 A los dos'):likes.length?h('small',null,' ♥ '+likes[0]):null),
      h('small',{class:'bebe-propuso','data-de':x.de},romance.nombre(x.de)),
      vote);
    if(!PV_MODE&&GG.on&&x.de===me){
      const del=h('button',{type:'button',class:'btn small alt bebe-ico','aria-label':'Borrar '+x.nm,onclick:()=>confirmAction(del,'Borrar para los dos',()=>update(x.id,item=>{
        if(item.de!==VIEWER())return false;
        item.x=1;
        return true;
      }))},'✕');
      row.append(del);
    }else row.append(h('span',{class:'bebe-ico-vacio'}));
    return row;
  }

  function render(){
    const owner=ownerFilter.value, filter=genderFilter.value;
    const items=rows();
    const shown=items.filter(x=>(!owner||x.de===owner)&&(!filter||x.g===filter||(filter!=='ambos'&&x.g==='ambos')))
      .sort((a,b)=>a.nm.localeCompare(b.nm,'es-MX',{sensitivity:'base'}));
    controls.hidden=!items.length;
    list.replaceChildren(...(shown.length?[h('div',{class:'card bebe-lista'},shown.map(card))]:[romance.vacio(items.length?'No hay nombres con estos filtros.':'Aquí quedarán los nombres que propongan.')]));
    count.textContent=items.length?`${shown.length} de ${items.length} nombres`:'';
  }

  name.input.addEventListener('input',()=>{status.textContent=''});
  ownerFilter.addEventListener('change',render);
  genderFilter.addEventListener('change',render);
  if(!PV_MODE){
    abrirBebe(false);
    box.append(h('div',{class:'romance-actions planes-centro'},nuevoBebe),form);
    if(!GG.on)box.append(romance.vacio('Activa el guardado compartido para proponer nombres.'));
  }
  box.append(controls,count,list);
  romanceOnEntry(sec,S);
  window.addEventListener('viewerchange',()=>{
    sec.classList.toggle('oculta',!romance.visible(sec.id));
    form.reset();
    status.textContent='';
    render();
  });
  render();
})();
