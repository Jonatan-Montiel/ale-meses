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

const normalizarPlan=texto=>texto.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es-MX').trim().replace(/\s+/g,' ');
const compararPlan=(a,b)=>a.localeCompare(b,'es-MX',{sensitivity:'base'});

function chipsPlan(id,label,opciones,elegir){
  const box=h('div',{id,class:'dp-chips',role:'group','aria-label':label});
  const buttons=opciones.map(([value,text])=>h('button',{type:'button','data-v':value,onclick:()=>elegir(value)},text));
  box.append(...buttons);
  return {box,buttons,pintar(value){
    buttons.forEach(b=>{
      const on=b.dataset.v===value;
      b.classList.toggle('cur',on);
      b.setAttribute('aria-pressed',String(on));
    });
  }};
}

// Lo mismo que chipsPlan, pero en un menú: para lo que no cabe en una fila.
function menuPlan(id,label,opciones,elegir){
  const box=h('select',{id,class:'menu-plan','aria-label':label,onchange:()=>elegir(box.value)});
  const buttons=opciones.map(([value,text])=>h('option',{value,'data-v':value},text));
  box.append(...buttons);
  return {box,buttons,pintar(value){box.value=value}};
}

function ventanaPlan(id,titulo,limpiar){
  const title=h('h3',{id:id+'-titulo'},titulo);
  const dlg=h('dialog',{id,class:'confirm-action planes-dialogo','aria-labelledby':title.id},title);
  const cerrar=()=>{
    limpiar();
    if(dlg.open)dlg.close();
  };
  dlg.onclose=()=>{if(!dlg.open)limpiar()};
  dlg.oncancel=e=>{e.preventDefault();cerrar()};
  const fuera=e=>{
    if(e.target!==dlg)return false;
    const {left,right,top,bottom}=dlg.getBoundingClientRect();
    return e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom;
  };
  let desdeFuera=false;
  dlg.onpointerdown=e=>{desdeFuera=fuera(e)};
  dlg.onclick=e=>{if(desdeFuera&&fuera(e))cerrar()};
  return {dlg,title,cerrar};
}

function cerrarPlanesAlSalir(sec,cerrar){
  new MutationObserver(()=>{
    if(document.body.classList.contains('locked'))cerrar();
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(()=>{if(!sectionActive(sec))cerrar()})
    .observe(sec,{attributes:true,attributeFilter:['class','hidden']});
}

function generarClave(grupos,longitud){
  const buffer=new Uint32Array(1);
  const azar=max=>{
    const limite=Math.floor(2**32/max)*max;
    do crypto.getRandomValues(buffer);while(buffer[0]>=limite);
    return buffer[0]%max;
  };
  const todo=grupos.map(g=>g.caracteres).join(''), clave=[];
  if(!todo||grupos.some(g=>g.minimo&&!g.caracteres))return '';
  for(const {caracteres,minimo} of grupos){
    for(let i=0;i<minimo;i++)clave.push(caracteres[azar(caracteres.length)]);
  }
  while(clave.length<longitud)clave.push(todo[azar(todo.length)]);
  for(let i=clave.length-1;i>0;i--){
    const j=azar(i+1);
    [clave[i],clave[j]]=[clave[j],clave[i]];
  }
  return clave.join('');
}

function ventanaGenerador(disponible,usar,copiar){
  const clave=h('div',{class:'gen-clave',id:'gen-clave',dir:'ltr'});
  const {dlg,cerrar}=ventanaPlan('generador-clave','Generador',()=>{
    const selection=window.getSelection();
    if(selection?.containsNode(clave,true))selection.removeAllRanges();
    clave.textContent='';
  });
  const longitud=h('input',{id:'gen-longitud',type:'range',min:8,max:64,autofocus:'',oninput:cambiar});
  const medida=h('output',{for:longitud.id});
  const fuerza=h('small',{class:'gen-fuerza',role:'status'});
  const interruptor=(id,label,change)=>{
    const control=h('input',{id,type:'checkbox',role:'switch',onchange:change});
    return {control,campo:h('label',null,control,label)};
  };
  const grupos=['ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz','0123456789','!@#$%^&*-_+=?']
    .map((caracteres,i)=>({
      caracteres,
      ...interruptor('gen-grupo-'+i,['A-Z','a-z','0-9',caracteres][i],e=>{
        if(!grupos.some(g=>g.control.checked))e.target.checked=true;
        cambiar();
      })
    }));
  const ambiguos=interruptor('gen-ambiguos','Evitar caracteres ambiguos',cambiar);
  const minimo=(idx,label)=>{
    const valor=h('output');
    const menos=romance.boton('−',()=>ajustar(-1),true), mas=romance.boton('+',()=>ajustar(1),true);
    menos.setAttribute('aria-label','Reducir '+label.toLowerCase());
    mas.setAttribute('aria-label','Aumentar '+label.toLowerCase());
    const campo=h('div',{class:'gen-minimo'},h('span',null,label),h('div',{class:'romance-actions'},menos,valor,mas));
    const control={idx,valor,menos,mas,campo,min:1};
    function ajustar(delta){
      if((delta<0?menos:mas).disabled)return;
      control.min+=delta;
      cambiar();
    }
    return control;
  };
  const minimos=[minimo(2,'Mínimo de números'),minimo(3,'Mínimo de símbolos')];
  const activo=m=>grupos[m.idx].control.checked;
  const requeridos=()=>grupos.filter(g=>g.control.checked).length+
    minimos.reduce((total,m)=>total+(activo(m)?Math.max(0,m.min-1):0),0);
  const opciones='gen-clave-opc';
  function regenerar(){
    const activos=grupos.flatMap((g,i)=>g.control.checked?[{
      caracteres:ambiguos.control.checked?g.caracteres.replace(/[lI1O0]/g,''):g.caracteres,
      minimo:Math.max(1,minimos.find(m=>m.idx===i)?.min||0)
    }]:[]);
    const n=Number(longitud.value), total=activos.reduce((t,g)=>t+g.caracteres.length,0);
    clave.textContent=generarClave(activos,n);
    const bits=Math.round(n*Math.log2(total||1));
    fuerza.textContent=bits<60?'⚠️ Débil: súbele la longitud o activa más tipos':bits<90?'Fuerza: buena':'Fuerza: excelente';
    fuerza.dataset.debil=bits<60?'1':'';
  }
  function actualizar(){
    const n=Number(longitud.value);
    let exceso=requeridos()-n;
    // Al acortar, reduce primero los símbolos y reserva un lugar para cada grupo activo.
    for(const m of minimos.slice().reverse()){
      if(!activo(m)||exceso<=0)continue;
      const reducir=Math.min(exceso,Math.max(0,m.min-1));
      m.min-=reducir;
      exceso-=reducir;
    }
    const lleno=requeridos()>=n;
    for(const m of minimos){
      const enabled=activo(m);
      m.valor.textContent=enabled?m.min:0;
      m.menos.disabled=!enabled||m.min===0;
      m.mas.disabled=!enabled||m.min===10||(m.min>=1&&lleno);
    }
    medida.textContent=n;
    regenerar();
  }
  function cambiar(){
    if(!dlg.open||!disponible())return;
    actualizar();
    LS.set(opciones,JSON.stringify({
      longitud:Number(longitud.value),grupos:grupos.map(g=>g.control.checked),
      ambiguos:ambiguos.control.checked,minimos:minimos.map(m=>m.min)
    }));
  }
  function abrir(){
    if(dlg.open||!disponible())return;
    let guardado;
    try{guardado=JSON.parse(LS.get(opciones))}catch(e){}
    const entero=(v,min,max,base)=>Number.isInteger(v)?Math.min(max,Math.max(min,v)):base;
    longitud.value=entero(guardado?.longitud,8,64,16);
    const flags=Array.isArray(guardado?.grupos)?guardado.grupos.slice(0,grupos.length):[];
    const algun=flags.some(f=>f===true);
    grupos.forEach((g,i)=>{g.control.checked=!algun||flags[i]===true});
    ambiguos.control.checked=guardado?.ambiguos!==false;
    minimos.forEach((m,i)=>{m.min=entero(guardado?.minimos?.[i],0,10,1)});
    actualizar();
    dlg.showModal();
    longitud.focus();
  }
  dlg.append(h('div',{class:'romance-form'},
    clave,fuerza,
    h('div',{class:'romance-actions planes-centro'},
      romance.boton('Copiar',()=>{
        const texto=clave.textContent;
        copiar(texto,clave,null,()=>dlg.open&&disponible()&&clave.textContent===texto);
      },true),
      romance.boton('↻ Otra',()=>{if(dlg.open&&disponible())regenerar()},true)),
    h('div',{class:'gen-longitud'},h('label',{for:longitud.id},'Longitud'),medida,longitud),
    h('div',{class:'gen-grupos'},grupos.map(g=>g.campo),ambiguos.campo),
    minimos.map(m=>m.campo),
    h('div',{class:'romance-actions planes-centro'},
      romance.boton('Usar esta contraseña',()=>{
        if(!dlg.open||!disponible())return;
        usar(clave.textContent);
        cerrar();
      }),romance.boton('Cancelar',cerrar,true))));
  return {dlg,abrir,cerrar};
}

(function(){
  const sec=document.getElementById('cuentas'), box=document.getElementById('cuentasBox');
  const camposSub=['k','c','p','dc','mc','pg','pt','pf0','gratis'];
  function limpiarSuscripcion(x){
    for(const campo of camposSub)delete x[campo];
    return x;
  }
  /* un borrado siempre gana: una edición atrasada no puede revivir una contraseña borrada */
  const borradoGana=(local,remote=[])=>{
    const todos=[...local,...(remote||[])];
    const borrados=new Set(todos.filter(x=>x?.x).map(x=>x.id));
    // La contraseña más reciente gana aunque el otro celular haya editado después otro dato sin haberla recibido.
    const claves={};for(const y of todos)if(y?.pu>(claves[y.id]?.pu||0))claves[y.id]=y;
    return GG.merge(local,remote).map(x=>{
      const clave=claves[x?.id];
      if(clave&&!borrados.has(x.id)&&clave.pu>(x.pu||0))x={...x,pw:clave.pw,pu:clave.pu};
      if(borrados.has(x.id))return limpiarSuscripcion({...x,x:1,s:'',us:'',pw:'',n:''});
      if(x.k==='cta'&&!sinCamposSub(x))return {...limpiarSuscripcion({...x}),k:'cta'};
      // una versión anterior de la página no conoce «k»: si la gana, conserva la suscripción de la otra copia.
      // Las versiones nuevas siempre escriben k ('sub' o 'cta'), así que convertir a compartida sí se respeta.
      if(x.k===undefined){
        const sub=todos.find(y=>y&&y!==x&&y.id===x.id&&y.k==='sub');
        if(sub){const y={...x};for(const k of camposSub)if(sub[k]!==undefined)y[k]=sub[k];return y}
      }
      return x;
    });
  };
  // Verifica que una cuenta compartida o borrada no conserve datos de suscripción.
  const sinCamposSub=y=>camposSub.every(k=>k==='k'||y[k]===undefined);
  const limpio=y=>y.x&&!y.s&&!y.us&&!y.pw&&!y.n&&y.k===undefined&&sinCamposSub(y);
  const verify=(written,remote)=>GG.contains(written,remote,(item,found)=>{
    if(item.x||found.x)return limpio(found);
    if(item.k==='cta'&&found.u===item.u&&found.k!=='cta')return false;
    return found.k!=='cta'||sinCamposSub(found);
  });
  const S=SHARED('cuentas.bin','c','cuentas-cache',1000,render,{readOnly:PV_MODE,encryptedCache:true,merge:borradoGana,verify});
  const esSub=x=>x.k==='sub';
  const registros=()=>S.all().filter(x=>!x.x).sort((a,b)=>compararPlan(a.s,b.s));
  const dinero=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'});
  const fechaCorta=new Intl.DateTimeFormat('es-MX',{timeZone:'UTC',day:'numeric',month:'short'});
  const cuando=d=>d===0?'hoy':d===1?'mañana':`en ${d} días`;
  const costo=x=>dinero.format(x.c)+(x.p==='a'?'/año':'/mes');
  const persona=v=>v==='yo'||v==='ella';
  const fechaISO=t=>new Date(t).toISOString().slice(0,10);
  function leerFecha(v){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return NaN;
    const t=Date.parse(v);
    return Number.isFinite(t)&&fechaISO(t)===v?t:NaN;
  }
  // UTC representa días del calendario de México, sin depender del huso horario del dispositivo.
  const fechaMx=new Intl.DateTimeFormat('en-US',{timeZone:'America/Mexico_City',year:'numeric',month:'numeric',day:'numeric'});
  function hoyMx(){
    const o={};
    try{fechaMx.formatToParts(new Date()).forEach(q=>{o[q.type]=q.value})}catch(e){}
    const mx=o.year?null:MXD(), anio=mx?mx.getFullYear():+o.year, mes=mx?mx.getMonth():+o.month-1;
    return Date.UTC(anio,mes,mx?mx.getDate():+o.day);
  }
  function fechaRegular(x,desde){
    const d=new Date(desde), anio=d.getUTCFullYear(), anual=x.p==='a', mes=anual?x.mc-1:d.getUTCMonth();
    const fecha=(y,m)=>Date.UTC(y,m,Math.min(x.dc,new Date(Date.UTC(y,m+1,0)).getUTCDate()));
    const actual=fecha(anio,mes);
    return actual>=desde?actual:fecha(anio+(anual?1:0),mes+(anual?0:1));
  }
  function proximoCobro(x,hoy=hoyMx()){
    const fin=leerFecha(x.gratis), prueba=fin>=hoy;
    const fecha=prueba?fin:fechaRegular(x,hoy);
    return {x,fecha,prueba,dias:(fecha-hoy)/864e5};
  }
  function cobros(rows){
    const hoy=hoyMx();
    return rows.filter(x=>esSub(x)&&Number.isFinite(x.c)&&Number.isInteger(x.dc)&&x.dc>=1&&x.dc<=31&&
      (x.p!=='a'||(Number.isInteger(x.mc)&&x.mc>=1&&x.mc<=12))).map(x=>proximoCobro(x,hoy))
      .sort((a,b)=>a.fecha-b.fecha);
  }
  function leToca(x,cobro){
    if(persona(x.pg))return x.pg;
    if(x.pg!=='turno'||!cobro||!persona(x.pt))return '';
    const base=leerFecha(x.pf0);
    if(!Number.isFinite(base))return '';
    if(cobro.fecha<=base)return x.pt;
    // Cuenta los cobros regulares posteriores al ancla, que también puede ser el fin de una prueba.
    const primero=new Date(fechaRegular(x,base+864e5)), siguiente=new Date(cobro.fecha);
    const anios=siguiente.getUTCFullYear()-primero.getUTCFullYear();
    const ciclos=1+(x.p==='a'?anios:12*anios+siguiente.getUTCMonth()-primero.getUTCMonth());
    return ciclos%2===0?x.pt:x.pt==='yo'?'ella':'yo';
  }
  function textoPago(x,cobro){
    if(x.pg==='mitad')return 'A medias';
    const quien=leToca(x,cobro);
    if(!quien)return '';
    if(x.pg!=='turno')return 'Paga '+romance.nombre(quien);
    const hoy=cobro.fecha-cobro.dias*864e5;
    const esteMes=fechaISO(cobro.fecha).slice(0,7)===fechaISO(hoy).slice(0,7);
    const cuandoPaga=x.p==='a'||!esteMes?'En el próximo cobro paga':'Este mes paga';
    return `${cuandoPaga} ${romance.nombre(quien)} (se turnan)`;
  }
  const textoPrueba=fecha=>'Prueba gratis hasta '+fechaCorta.format(fecha);
  const list=h('div',{class:'romance-list'});
  let grupo='', tipo='';
  const grupos=chipsPlan('cuenta-grupos','Tipo de cuenta',[['sub','Suscripciones'],['','Cuentas compartidas']],value=>{
    grupo=value;
    renderLista();
  });
  const buscar=h('input',{id:'cuenta-buscar',type:'search',class:'pq-in',placeholder:'Buscar cuenta',
    'aria-label':'Buscar cuenta',autocomplete:'off',spellcheck:'false',oninput:renderLista});
  const service=campoPlan('cuenta-servicio','Servicio',60);
  const user=campoPlan('cuenta-usuario','Usuario o correo',120);
  const password=campoPlan('cuenta-clave','Contraseña',200,'password');
  service.input.autofocus=true;
  const note=h('textarea',{id:'cuenta-nota',class:'pq-in',rows:2,maxlength:300,autocomplete:'off',spellcheck:'false'});
  const numero=(id,label,attrs)=>{
    const input=h('input',{id,class:'pq-in',type:'number',required:true,...attrs});
    return {input,campo:h('div',null,h('label',{for:id},label),input)};
  };
  const importe=numero('cuenta-costo','Costo (MXN)',{min:0,step:'0.01',inputmode:'decimal'});
  const dia=numero('cuenta-dia','Día de cobro',{min:1,max:31});
  const mes=numero('cuenta-mes','Mes de cobro',{min:1,max:12});
  const periodo=h('select',{id:'cuenta-periodo',class:'pq-in',onchange:actualizarTipo},
    h('option',{value:'m'},'Mes'),h('option',{value:'a'},'Año'));
  const elegirPago=(id,opciones,attrs)=>h('select',{id,class:'pq-in',...attrs},
    h('option',{value:''},attrs.required?'Elige quién paga':'Sin asignar'),
    opciones.map(([value,label])=>h('option',{value},label)));
  const personas=['yo','ella'].map(v=>[v,romance.nombre(v)]);
  const paga=elegirPago('cuenta-paga',[...personas,['mitad','A medias'],['turno','Se turnan']],{onchange:actualizarTipo});
  const turno=elegirPago('cuenta-turno',personas,{required:true});
  const campoTurno=h('div',{class:'cuenta-campo-ancho'},h('label',{for:turno.id},'¿Quién paga el próximo cobro?'),turno);
  const prueba=h('input',{id:'cuenta-prueba',type:'checkbox',onchange:actualizarTipo});
  const finPrueba=h('input',{id:'cuenta-fin-prueba',class:'pq-in',type:'date',required:true});
  const campoFin=h('div',null,h('label',{for:finPrueba.id},'Termina el'),finPrueba);
  const suscripcion=h('fieldset',{class:'cuenta-suscripcion'},
    importe.campo,h('div',null,h('label',{for:periodo.id},'Cada'),periodo),dia.campo,mes.campo,
    h('div',{class:'cuenta-campo-ancho'},h('label',{for:paga.id},'Paga'),paga),campoTurno,
    h('label',{class:'cuenta-casilla',for:prueba.id},prueba,'Es prueba gratis'),campoFin);
  const tipos=chipsPlan('cuenta-tipos','Tipo de cuenta',[['sub','Suscripción'],['','Cuenta compartida']],value=>{
    tipo=value;
    actualizarTipo();
  });
  const submit=h('button',{type:'submit',class:'btn small'},'Guardar');
  const cuenta=ventanaPlan('cuenta-dialogo','Nueva cuenta',reiniciarForm);
  const cancel=romance.boton('Cancelar',cuenta.cerrar,true);
  const nuevaCuenta=romance.boton('＋ Agregar cuenta',()=>abrirCuenta());
  nuevaCuenta.id='cuentaAgregar';
  nuevaCuenta.disabled=!GG.on;
  const mask='••••••';
  let editing='', turnoInicial='', hideCard=null, cardTimer=0, formTimer=0;
  const eye=romance.boton('',()=>showInput(password.input.type==='password'),true);
  const generador=ventanaGenerador(()=>cuenta.dlg.open&&editable()&&visible(),
    clave=>{password.input.value=clave;showInput(false)},copy);
  const gen=romance.boton('Generar',generador.abrir,true);
  gen.setAttribute('aria-label','Generar una contraseña segura');
  const form=h('form',{class:'romance-form planes-form',autocomplete:'off',onsubmit:save},
    tipos.box,
    h('div',null,service.label,service.input),
    h('div',null,user.label,user.input),
    h('div',null,password.label,h('div',{class:'cuenta-clave'},password.input,eye,gen)),
    h('div',null,h('label',{for:'cuenta-nota'},'Nota (opcional)'),note),
    suscripcion,
    h('div',{class:'romance-actions planes-centro'},submit,cancel));
  cuenta.dlg.append(form);
  const find=id=>S.all().find(x=>x.id===id&&!x.x);
  const editable=()=>romance.editable('cuentas')&&sectionActive(sec);
  const visible=()=>sectionActive(sec)&&!document.hidden&&!document.body.classList.contains('locked');

  function actualizarTipo(){
    tipos.pintar(tipo);
    suscripcion.hidden=suscripcion.disabled=tipo!=='sub';
    mes.campo.hidden=mes.input.disabled=periodo.value!=='a';
    campoTurno.hidden=turno.disabled=paga.value!=='turno';
    campoFin.hidden=finPrueba.disabled=!prueba.checked;
  }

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

  function reiniciarForm(){
    generador.cerrar();
    editing='';
    turnoInicial='';
    form.reset();
    tipo='';
    actualizarTipo();
    password.input.value='';
    showInput(false);
    password.input.required=true;password.input.placeholder='';
  }

  function abrirCuenta(id=''){
    if(!editable()||!visible()||cuenta.dlg.open)return;
    const item=id?find(id):null;
    if(id&&!item)return;
    conceal();
    reiniciarForm();
    cuenta.title.textContent=item?'Editar cuenta':'Nueva cuenta';
    tipo=item?(esSub(item)?'sub':''):grupo;
    if(item){
      editing=id;
      service.input.value=item.s;user.input.value=item.us;note.value=item.n||'';
      password.input.required=false;password.input.placeholder='Déjala vacía para no cambiarla';
      if(esSub(item)){
        importe.input.value=item.c??'';
        periodo.value=item.p==='a'?'a':'m';
        dia.input.value=item.dc??'';
        mes.input.value=item.mc??'';
        paga.value=item.pg||'';
        if(!paga.value)paga.selectedIndex=0;
        turnoInicial=item.pg==='turno'?leToca(item,cobros([item])[0]):'';
        turno.value=turnoInicial;
        finPrueba.value=item.gratis||'';
        prueba.checked=!!finPrueba.value;
      }
    }
    actualizarTipo();
    base=item?leerForm():null; // cómo estaba al abrir, para guardar solo lo que se cambie
    cuenta.dlg.showModal();
    service.input.focus();
  }

  function notice(me){
    avisoPlanCompartido('cuentas',me,'🔑 '+romance.nombre(me)+' actualizó «Nuestras cuentas»',10*60e3);
  }

  function save(e){
    e.preventDefault();
    if(!cuenta.dlg.open||!editable()||!visible())return;
    const s=service.input.value.trim(), us=user.input.value.trim(), n=note.value.trim();
    const pw=password.input.value||(editing?find(editing)?.pw:'')||'';
    if(!s||!us||!pw||!form.reportValidity())return;
    const de=VIEWER(), id=editing, record=leerForm();
    if(!record)return;
    record.de=de;record.pw=pw;
    grupo=tipo;
    buscar.value='';
    cuenta.cerrar();
    if(id){
      const item=find(id);
      if(!item)return;
      // Solo se aplica lo que se cambió en la ventana: lo que llegó del otro celular mientras estaba abierta se respeta.
      const final={...record};
      for(const k of new Set([...Object.keys(record),...Object.keys(base||{})])){
        if(k==='de'||k==='pw'||!base||!mismo(record[k],base[k]))continue;
        if(item[k]===undefined)delete final[k];else final[k]=item[k];
      }
      if(final.k!=='sub')for(const k of camposSub)if(k!=='k')delete final[k];
      const u=Math.max(Date.now(),item.u+1);
      if(pw!==item.pw)final.pu=u;
      Object.assign(limpiarSuscripcion(item),final,{u});
      S.save();
    }else S.add(romance.registro(record));
    notice(de);
  }

  let base=null;
  const mismo=(a,b)=>a===b||(Number.isNaN(a)&&Number.isNaN(b));
  function leerForm(){
    const id=editing, record={s:service.input.value.trim(),us:user.input.value.trim(),n:note.value.trim()};
    if(tipo!=='sub')record.k='cta';
    else{
      Object.assign(record,{k:tipo,c:importe.input.valueAsNumber,p:periodo.value,dc:dia.input.valueAsNumber});
      if(record.p==='a')record.mc=mes.input.valueAsNumber;
      if(prueba.checked){
        if(!Number.isFinite(leerFecha(finPrueba.value)))return null;
        record.gratis=finPrueba.value;
      }
      if(paga.value)record.pg=paga.value;
      if(record.pg==='turno'){
        const previo=find(id);
        const conservar=previo?.pg==='turno'&&persona(previo.pt)&&Number.isFinite(leerFecha(previo.pf0))&&
          turno.value===turnoInicial&&['p','dc','mc','gratis'].every(k=>previo[k]===record[k]);
        record.pt=conservar?previo.pt:turno.value;
        record.pf0=conservar?previo.pf0:fechaISO(proximoCobro(record).fecha);
      }
    }
    return record;
  }

  async function copy(text,element,reveal,disponible=visible){
    if(PV_MODE||!disponible())return;
    try{
      await navigator.clipboard.writeText(text);
      if(disponible())appToast('Copiado');
    }catch(e){
      if(!element.isConnected||!disponible())return;
      reveal?.();
      const range=document.createRange(), selection=window.getSelection();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
      appToast('Texto seleccionado. Puedes copiarlo.');
    }
  }

  /* ventana con los datos de una cuenta: copiar, mostrar, editar y borrar */
  const verCuenta=ventanaPlan('cuenta-ver','',()=>{
    const id=viendo;
    conceal();verBody.replaceChildren();viendo='';verU=0;
    // regresa el foco a su fila, salvo que se haya abierto «Editar»
    setTimeout(()=>{if(!cuenta.dlg.open&&!verCuenta.dlg.open)list.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus()},0);
  });
  const verBody=h('div',{class:'cuenta-cuerpo'});
  verCuenta.dlg.append(verBody);
  let viendo='', verU=0, verDia=0;

  function abrirVer(id){
    const x=find(id);
    if(!x||!visible()||verCuenta.dlg.open||cuenta.dlg.open)return;
    llenarVer(x);
    verCuenta.dlg.showModal();
    verBody.querySelector('button')?.focus();
  }

  function llenarVer(x){
    conceal();
    viendo=x.id;verU=x.u;verDia=hoyMx();
    verCuenta.title.textContent=x.s;
    const username=h('span',null,x.us), secret=h('span',null,mask);
    const toggle=romance.boton('Mostrar',()=>{
      if(toggle.getAttribute('aria-pressed')==='true'){conceal();return}
      reveal();
    },true);
    toggle.setAttribute('aria-pressed','false');
    toggle.setAttribute('aria-label','Mostrar contraseña');
    function reveal(){
      if(!visible()||!verCuenta.dlg.open)return;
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
    const abierta=()=>visible()&&verCuenta.dlg.open&&viendo===x.id;
    const acciones=h('div',{class:'romance-actions planes-centro'});
    if(!PV_MODE&&GG.on){
      const edit=romance.boton('Editar',()=>{
        if(!abierta())return;
        verCuenta.cerrar();
        abrirCuenta(x.id);
      },true);
      // la confirmación vive dentro de la ventana: si se cierra, desaparece con ella
      const del=romance.boton('Borrar',()=>{
        if(!abierta())return;
        const pregunta=h('div',{class:'romance-actions planes-centro cuenta-borrar'},
          h('small',null,'¿Borrar «'+x.s+'» para los dos?'),
          romance.boton('Sí, borrar',()=>{
            if(!abierta()||!editable())return;
            const item=find(x.id);
            if(!item)return;
            const me=VIEWER();
            verCuenta.cerrar();
            Object.assign(item,{x:1,u:Math.max(Date.now(),item.u+1),pw:'',us:'',s:'',n:''});
            limpiarSuscripcion(item);
            S.save();
            notice(me);
          }),
          romance.boton('No',()=>{pregunta.replaceWith(acciones);del.focus()},true));
        acciones.replaceWith(pregunta);
        pregunta.querySelector('button')?.focus();
      },true);
      del.classList.add('peligro');
      acciones.append(edit,del);
    }
    acciones.append(romance.boton('Cerrar',verCuenta.cerrar));
    username.className=secret.className='cuenta-valor';
    const proximo=cobros([x])[0];
    const pago=esSub(x)?textoPago(x,proximo):'';
    verBody.replaceChildren(
      ...(proximo?[h('div',{class:'cuenta-resumen'},h('strong',null,costo(x)),
        proximo.prueba?h('small',{class:'cuenta-pronto'},textoPrueba(proximo.fecha)):null,
        pago?h('small',null,pago):null,
        h('small',null,`Próximo cobro: ${fechaCorta.format(proximo.fecha)} (${cuando(proximo.dias)})`))]:[]),
      ...(!proximo&&pago?[h('small',null,pago)]:[]),
      h('small',null,'Usuario o correo'),username,
      ...(PV_MODE?[]:[h('div',{class:'romance-actions planes-centro cuenta-dato'},romance.boton('Copiar',()=>copy(x.us,username,null,abierta),true))]),
      h('small',null,'Contraseña'),secret,
      h('div',{class:'romance-actions planes-centro cuenta-dato'},toggle,
        PV_MODE?null:romance.boton('Copiar',()=>copy(x.pw,secret,reveal,abierta),true)),
      ...(x.n?[h('p',{class:'romance-text'},x.n)]:[]),
      h('small',null,(x.u>x.a?'Editó ':'Agregó ')+romance.nombre(x.de)),
      acciones);
  }

  function card(x,proximo){
    const diaCobro=proximo?.prueba?textoPrueba(proximo.fecha):'cobra el '+x.dc;
    const pronto=proximo?.dias<=3?cuando(proximo.dias):'';
    const pago=esSub(x)?textoPago(x,proximo):'';
    const detalles=proximo?h('span',{class:'cuenta-sub'},
      h('span',null,costo(x)),h('small',{class:proximo.prueba?'cuenta-pronto':''},diaCobro),
      pronto&&!proximo.prueba?h('small',{class:'cuenta-pronto'},pronto):null,
      pago?h('small',{class:'cuenta-pago'},pago):null)
      :h('small',{class:'cuenta-us'},x.us);
    return h('button',{type:'button',class:'cuenta-fila','data-id':x.id,'aria-label':'Ver '+x.s,
      'aria-description':proximo?[costo(x),diaCobro,pronto,pago].filter(Boolean).join(', '):pago||null,onclick:()=>abrirVer(x.id)},
      h('span',{class:'cuenta-s'},x.s),detalles,!proximo&&pago?h('small',null,pago):null);
  }

  function renderLista(){
    const rows=registros(), subs=rows.filter(esSub), fechas=cobros(subs);
    grupos.pintar(grupo);
    grupos.buttons[0].textContent=`Suscripciones (${subs.length})`;
    grupos.buttons[1].textContent=`Cuentas compartidas (${rows.length-subs.length})`;
    const texto=normalizarPlan(buscar.value);
    const mostradas=rows.filter(x=>esSub(x)===(grupo==='sub')&&
      [x.s,x.us,x.n].some(v=>normalizarPlan(v||'').includes(texto)));
    const mensual={total:0,yo:0,ella:0,sin:0}, proximo=fechas[0];
    let pruebas=0,sinAsignar=false;
    for(const {x,prueba} of fechas){
      if(prueba){pruebas++;continue}
      const importe=x.c/(x.p==='a'?12:1);
      mensual.total+=importe;
      if(persona(x.pg))mensual[x.pg]+=importe;
      else if(x.pg==='mitad'||x.pg==='turno'){
        mensual.yo+=importe/2;
        mensual.ella+=importe/2;
      }else{
        mensual.sin+=importe;
        sinAsignar=true;
      }
    }
    const reparto=['yo','ella'].map(w=>`${romance.nombre(w)} paga ${dinero.format(mensual[w])}`).join(' · ')+
      ' al mes'+(sinAsignar?` · ${dinero.format(mensual.sin)} sin asignar`:'');
    const porId=new Map(fechas.map(cobro=>[cobro.x.id,cobro]));
    list.replaceChildren(
      grupo==='sub'?h('div',{class:'card cuenta-resumen'},h('strong',null,`Pagan ${dinero.format(mensual.total)} al mes`),
        h('small',null,reparto),pruebas?h('small',null,`+ ${pruebas} ${pruebas===1?'prueba gratis':'pruebas gratis'}`):null,
        proximo?h('small',null,`Próximo cobro: ${proximo.x.s} ${cuando(proximo.dias)} (${fechaCorta.format(proximo.fecha)})`):null):'',
      mostradas.length?h('div',{class:'card cuenta-lista'},mostradas.map(x=>card(x,porId.get(x.id)))):
        romance.vacio(texto?'No encontramos cuentas con esa búsqueda.':grupo==='sub'?
          'Aquí quedarán sus suscripciones.':'Aquí quedarán sus cuentas compartidas.',{
            icon:'cuentas'
          }));
  }

  let arranqueTerminado=false, pausaAviso=0;
  function podarMarcas(){
    if(PV_MODE)return;
    const borradas=new Set(S.all().filter(x=>x.x||!esSub(x)).map(x=>x.id)), limite=Date.now()-7*864e5;
    try{
      for(let i=localStorage.length-1;i>=0;i--){
        const k=localStorage.key(i), m=k?.match(/^cuenta-(?:cobro|prueba-antes|prueba-hoy):(.+):(\d{4}-\d{2}-\d{2})$/);
        if(m&&(borradas.has(m[1])||Date.parse(m[2])<limite))localStorage.removeItem(k);
      }
    }catch(e){}
  }
  function avisosCobro(){
    podarMarcas();
    if(PV_MODE||!arranqueTerminado||pausaAviso||document.hidden||document.body.classList.contains('locked')||
      !romance.visible('cuentas')||document.querySelector('dialog[open]'))return;
    for(const cobro of cobros(S.all().filter(x=>!x.x))){
      const {x,fecha,dias,prueba}=cobro;
      if(dias>3)break;
      const tipo=prueba?(dias===0?'prueba-hoy':'prueba-antes'):'cobro';
      const marca='cuenta-'+tipo+':'+x.id+':'+fechaISO(fecha);
      if(LS.get(marca)||!LS.set(marca,'1'))continue;
      const quien=leToca(x,cobro), pago=quien?' · le toca a '+romance.nombre(quien):x.pg==='mitad'?' · a medias':'';
      const monto=dinero.format(x.c);
      const mensaje=prueba?`⏰ La prueba de ${x.s} termina ${cuando(dias)}: cancélala o se cobra ${monto}`
        :`💳 ${x.s} se cobra ${cuando(dias)}: ${monto}${pago}`;
      appToast(mensaje).classList.add('cuenta-aviso');
      pausaAviso=setTimeout(()=>{pausaAviso=0;avisosCobro()},2700);
      break;
    }
  }

  function render(){
    clearTimeout(cardTimer);
    hideCard?.();
    hideCard=null;
    if(editing&&!find(editing))cuenta.cerrar();
    if(viendo){
      const x=find(viendo);
      if(!x)verCuenta.cerrar();
      else if(x.u!==verU||verDia!==hoyMx())llenarVer(x);
    }
    renderLista();
    avisosCobro();
  }

  document.body.append(verCuenta.dlg);
  if(!PV_MODE){
    box.append(h('div',{class:'romance-actions planes-centro'},nuevaCuenta));
    document.body.append(cuenta.dlg,generador.dlg);
    if(!GG.on)box.append(romance.vacio('Activa el guardado compartido para agregar cuentas.'));
  }
  /* solo Jon puede exportar: un archivo en claro para guardar en su gestor de contraseñas */
  /* Identificarse como Jon no basta: hace falta la app de Jon (?editar) o su token del editor */
  const soyAdmin=()=>!PV_MODE&&VIEWER()==='yo'&&(EDIT||!!LS.get('gh-token'));
  const exportar=romance.boton('Exportar contraseñas',()=>confirmAction(exportar,'Exportar',()=>{
    if(!soyAdmin()||!visible())return;
    const rows=registros();
    if(!rows.length)return appToast('Todavía no hay cuentas para exportar.');
    const dia=DK(new Date()), app=window.AndroidApp;
    try{
      if(typeof app?.saveFile==='function'){
        const datos=JSON.stringify(rows.map(x=>({
          servicio:x.s,usuario:x.us,contrasena:x.pw,nota:x.n||'',
          ...(esSub(x)?{tipo:x.k,costo:x.c}:{}),
          ...(esSub(x)&&(x.p!=null||x.dc!=null||x.mc!=null)?{cobro:{cada:x.p,dia:x.dc,mes:x.mc}}:{})
        })),null,2);
        const donde=app.saveFile('cuentas-'+dia+'.json',datos);
        appToast(donde?'Listo: se guardó en '+donde:'No se pudo guardar el archivo.');
        return;
      }
      // sin fórmulas en hojas de cálculo; la contraseña va tal cual para que el gestor la importe igual
      const q=(v,literal)=>'"'+(literal?String(v??''):String(v??'').replace(/^[=+\-@\t\r]/,"'$&")).replace(/"/g,'""')+'"';
      const csv='name,url,username,password,note\r\n'+rows.map(x=>[x.s,'',x.us,x.pw,x.n||''].map((v,i)=>q(v,i===3)).join(',')).join('\r\n')+'\r\n';
      const a=h('a',{href:URL.createObjectURL(new Blob([csv],{type:'text/csv'})),download:'cuentas-'+dia+'.csv'});
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch(e){appToast('No se pudo exportar.')}
  },['El archivo tendrá todas las contraseñas sin cifrar.','Guárdalo en tu gestor de contraseñas y bórralo después.']),true);
  const exportBox=h('div',{class:'romance-actions'},exportar);
  const verExport=()=>{exportBox.hidden=!soyAdmin()};
  verExport();
  if(!PV_MODE)box.append(exportBox);
  box.append(h('div',{class:'cuenta-filtros'},grupos.box,buscar),list);
  showInput(false);
  romanceOnEntry(sec,S,renderLista);
  /* al salir no queda ninguna contraseña escrita en el formulario */
  const limpiar=()=>{
    conceal();verCuenta.cerrar();cuenta.cerrar();
    if(buscar.value){buscar.value='';renderLista()}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)limpiar();else render()});
  window.addEventListener('pagehide',limpiar);
  cerrarPlanesAlSalir(sec,limpiar);
  window.addEventListener('viewerchange',()=>{
    sec.classList.toggle('oculta',!romance.visible(sec.id));
    verExport();
    limpiar();
    render();
  });
  if(!PV_MODE){
    desbloqueoListo.then(()=>{arranqueTerminado=true;avisosCobro()});
    window.addEventListener('unlocked',render);
    document.addEventListener('close',avisosCobro,true);
    let ultimoDia=hoyMx();
    pollVisible(()=>{
      const hoy=hoyMx();
      if(hoy===ultimoDia)return;
      ultimoDia=hoy;
      render();
    },60e3);
  }
  render();
})();

(function(){
  const sec=document.getElementById('bebes'), box=document.getElementById('bebesBox');
  const people=['yo','ella'];
  const genders={nina:'Niña',nino:'Niño',ambos:'Cualquiera'};
  const likedBy=(item,person)=>item.l?.[person]===1;
  const likesCount=item=>people.filter(person=>likedBy(item,person)).length;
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
      // nombre y género los decide la edición más reciente (e), no el último voto
      const ed=(b.e||0)>(a.e||0)?b:(a.e||0)>(b.e||0)?a:item;
      Object.assign(merged,{nm:ed.nm,g:ed.g});
      if(ed.e)merged.e=ed.e;
      if(a.x||b.x)merged.x=1;
      return merged;
    });
  }
  const verify=(written,remote)=>GG.contains(written,remote,(item,found)=>
    (!item.x||found.x)&&(found.x||(found.e||0)>=(item.e||0))&&(found.x||people.every(person=>!likedBy(item,person)||likedBy(found,person))));
  const S=SHARED('bebes.bin','b','bebes-cache',2000,render,{readOnly:PV_MODE,merge,verify});
  const list=h('div',{class:'romance-list'}), status=h('small',{role:'status'}), count=h('small',{class:'planes-cuenta'});
  const name=campoPlan('bebe-nombre','Nombre',40);
  name.input.autofocus=true;
  const select=(id,opts)=>h('select',{id,class:'pq-in',autocomplete:'off',spellcheck:'false'},
    opts.map(([value,label])=>h('option',{value},label)));
  const gender=select('bebe-genero',['ambos','nina','nino'].map(value=>[value,genders[value]]));
  // Los nombres de «Cualquiera» salen en ambos géneros.
  const vista={g:'nina',de:''};
  const genderChips=chipsPlan('bebe-filtro','Niña o niño',[['nina','Niña'],['nino','Niño']],
    value=>{vista.g=value;render()});
  const ownerChips=menuPlan('bebe-propuestas','Filtrar nombres',[
    ['','Todos'],...people.map(w=>[w,'']),['dos','Les gusta a los dos']
  ],value=>{vista.de=value;render()});
  const preferencia='bebe-orden-apellidos';
  const apellidos={yo:'',ella:''};
  function apellido(w){
    const valor=C.apellidos?.[w];
    return typeof valor==='string'?valor.trim():'';
  }
  function apellidosEnOrden(orden){
    if(!people.includes(orden))return '';
    const otro=orden==='yo'?'ella':'yo';
    return [apellidos[orden],apellidos[otro]].filter(Boolean).join(' ');
  }
  const nombreCompleto=(nombre,orden)=>[nombre,apellidosEnOrden(orden)].filter(Boolean).join(' ');
  let orden=LS.get(preferencia)||'';
  if(!people.includes(orden))orden='';
  const apellidoChips=menuPlan('bebe-apellidos','Orden de los apellidos',[
    ['','Solo nombre'],...people.map(w=>[w,''])
  ],value=>{
    orden=value;
    if(!PV_MODE)LS.set(preferencia,orden);
    render();
  });
  const controls=h('div',{class:'bebe-filtros'},genderChips.box,ownerChips.box);
  const rows=()=>S.all().filter(x=>!x.x);
  const find=id=>rows().find(x=>x.id===id);
  const editable=()=>romance.editable('bebes')&&sectionActive(sec);
  const hasName=(items,nm,id)=>items.some(x=>!x.x&&x.id!==id&&normalizarPlan(x.nm)===normalizarPlan(nm));
  let editing='';
  function proponer(nm,g){
    const de=VIEWER();
    S.add(romance.registro({de,nm,g,l:{}}),remote=>{
      if(!hasName(remote,nm))avisoPlanCompartido('bebes',de,'👶 '+romance.nombre(de)+' propuso un nombre: '+nm,2*60e3);
    });
  }
  // Lo usa el asistente; devuelve el motivo si no se pudo guardar.
  AGREGAR.bebes=(nm,g)=>{
    if(!romance.editable('bebes'))return 'Activa el guardado compartido para proponer nombres.';
    if(hasName(rows(),nm))return 'Ese nombre ya está en la lista.';
    proponer(nm,g);
  };
  const bebe=ventanaPlan('bebe-dialogo','Proponer nombre',reiniciarForm);
  const previa=h('div',{class:'bebe-previa','aria-live':'polite',hidden:true});
  function actualizarPrevia(){
    const nm=name.input.value.trim();
    previa.hidden=!nm||apellidoChips.box.hidden;
    previa.replaceChildren(...(previa.hidden?[]:people.map(w=>h('small',null,nombreCompleto(nm,w)))));
  }
  const form=h('form',{class:'romance-form planes-form',autocomplete:'off',onsubmit:e=>{
    e.preventDefault();
    if(!bebe.dlg.open||!editable())return;
    const nm=name.input.value.trim(), g=gender.value, de=VIEWER(), id=editing;
    const item=id?find(id):null;
    if(id&&item?.de!==de)return;
    if(!normalizarPlan(nm))return;
    if(hasName(rows(),nm,id)){
      status.textContent='Ese nombre ya está en la lista.';
      return;
    }
    bebe.cerrar();
    // que se vea lo que acaba de guardar
    if(g!=='ambos')vista.g=g;
    if(vista.de&&vista.de!==de)vista.de='';
    if(item){
      const t=Math.max(Date.now(),item.u+1);
      Object.assign(item,{nm,g,u:t,e:t});
      S.save();
    }else proponer(nm,g);
  }},h('div',null,name.label,name.input,previa),
  h('div',null,h('label',{for:gender.id},'Para'),gender),
  status,h('div',{class:'romance-actions planes-centro'},h('button',{type:'submit',class:'btn small'},'Guardar'),romance.boton('Cancelar',bebe.cerrar,true)));
  bebe.dlg.append(form);
  const nuevoBebe=romance.boton('＋ Proponer nombre',()=>abrirBebe());
  nuevoBebe.id='bebeAgregar';
  nuevoBebe.disabled=!GG.on;

  function reiniciarForm(){
    editing='';
    form.reset();
    status.textContent='';
    actualizarPrevia();
  }

  function abrirBebe(id=''){
    if(!editable()||bebe.dlg.open)return;
    const item=id?find(id):null;
    if(id&&item?.de!==VIEWER())return;
    reiniciarForm();
    bebe.title.textContent=item?'Editar nombre':'Proponer nombre';
    if(item){
      editing=id;
      name.input.value=item.nm;
      gender.value=item.g;
    }else gender.value=vista.g;
    actualizarPrevia();
    bebe.dlg.showModal();
    name.input.focus();
  }

  function update(id,change){
    if(!editable())return;
    const item=find(id);
    if(!item||!change(item))return;
    item.u=Math.max(Date.now(),item.u+1);
    S.save();
  }

  function card(x){
    const me=VIEWER(), liked=likedBy(x,me), both=people.every(person=>likedBy(x,person));
    const vote=h('button',{type:'button',class:'btn small alt bebe-ico',onclick:()=>update(x.id,item=>{
      if(likedBy(item,VIEWER()))return false;
      item.l={...item.l,[VIEWER()]:1};
      return true;
    })});
    vote.innerHTML=icoSVG('corazon',20);
    vote.disabled=PV_MODE||liked||!GG.on;
    vote.setAttribute('aria-pressed',String(liked));
    vote.setAttribute('aria-label',(liked?'Ya te gusta ':'Me gusta ')+x.nm);
    const likes=people.filter(person=>likedBy(x,person)).map(romance.nombre);
    const mio=!PV_MODE&&GG.on&&x.de===me;
    // quien lo propuso lo edita tocando el nombre
    const completo=nombreCompleto(x.nm,orden);
    const nm=mio?h('button',{type:'button',class:'bebe-nm bebe-nm-btn','aria-label':'Editar '+completo,title:'Toca para editar',onclick:()=>abrirBebe(x.id)}):h('span',{class:'bebe-nm'});
    const row=h('div',{class:'bebe-fila'},
      h('span',{class:'bebe-g',title:genders[x.g],role:'img','aria-label':genders[x.g],html:icoSVG(genders[x.g]&&x.g!=='ambos'?x.g:'bebes',22)}),
      nm,
      h('small',{class:'bebe-propuso','data-de':x.de},romance.nombre(x.de)));
    nm.append(completo);
    if(both||likes.length)nm.append(h('small',null,both?' ♥ A los dos':' ♥ '+likes[0]));
    const actions=h('div',{class:'romance-actions bebe-acciones'},vote);
    if(mio){
      const del=h('button',{type:'button',class:'btn small alt bebe-ico','aria-label':'Borrar '+x.nm,onclick:()=>confirmAction(del,'Borrar para los dos',()=>update(x.id,item=>{
        if(item.de!==VIEWER())return false;
        item.x=1;
        return true;
      }))});
      del.innerHTML=icoSVG('trash',20);
      actions.append(del);
    }
    row.append(actions);
    return row;
  }

  function render(){
    const owner=vista.de, filter=vista.g;
    const items=rows();
    if(editing&&find(editing)?.de!==VIEWER())bebe.cerrar();
    genderChips.pintar(filter);
    ownerChips.pintar(owner);
    ownerChips.buttons.forEach(b=>{if(people.includes(b.dataset.v))b.textContent='De '+romance.nombre(b.dataset.v)});
    for(const w of people)apellidos[w]=apellido(w);
    apellidoChips.box.hidden=!apellidos.yo&&!apellidos.ella;
    apellidoChips.pintar(orden);
    apellidoChips.buttons.slice(1).forEach(b=>{
      b.textContent=apellidosEnOrden(b.dataset.v);
    });
    if(bebe.dlg.open)actualizarPrevia();
    const deGenero=items.filter(x=>x.g===filter||x.g==='ambos');
    const mostrados=deGenero.filter(x=>owner==='dos'?likesCount(x)===2:!owner||x.de===owner)
      .sort((a,b)=>likesCount(b)-likesCount(a)||compararPlan(a.nm,b.nm));
    const genero=filter==='nina'?'niña':'niño';
    genderChips.box.hidden=ownerChips.box.hidden=!items.length;
    const vacio=!items.length?'Aquí quedarán los nombres que propongan.'
      :owner==='dos'?`Todavía no hay nombres de ${genero} que les gusten a los dos.`
      :owner?`${romance.nombre(owner)} todavía no propone nombres de ${genero}.`
      :`Todavía no hay nombres de ${genero}.`;
    list.replaceChildren(...(mostrados.length?[h('div',{class:'card bebe-lista'},mostrados.map(card))]:[romance.vacio(vacio,{
      icon:'bebes',label:'Proponer nombre',
      onAdd:romance.editable('bebes')&&(!owner||owner===VIEWER())?()=>nuevoBebe.click():null
    })]));
    count.textContent=items.length?`${mostrados.length} de ${deGenero.length} nombres de ${genero}`:'';
  }

  name.input.addEventListener('input',()=>{status.textContent='';actualizarPrevia()});
  if(!PV_MODE){
    box.append(h('div',{class:'romance-actions planes-centro'},nuevoBebe));
    document.body.append(bebe.dlg);
    cerrarPlanesAlSalir(sec,bebe.cerrar);
    if(!GG.on)box.append(romance.vacio('Activa el guardado compartido para proponer nombres.'));
  }
  box.append(controls,h('div',{class:'bebe-orden'},count,apellidoChips.box),list);
  romanceOnEntry(sec,S);
  window.addEventListener('viewerchange',()=>{
    sec.classList.toggle('oculta',!romance.visible(sec.id));
    bebe.cerrar();
    render();
  });
  render();
})();
