/* ====== Mi día ====== */
(function(){
  const tipos={
    pend:['mipend','pendiente'],hab:['mihab','hábito'],rec:['mirec','recordatorio'],
    venc:['mivenc','vencimiento'],gasto:['migastos','gasto'],nota:['minotas','nota']
  };
  // Lo que el asistente guarda en secciones de los dos: nombre, sección y etiqueta del texto.
  const compartidos={
    ev:['evento del calendario','calendario','Título'],lista:['nuestra lista','lista','Qué falta (uno por renglón)'],
    plan:['plan','planes','Plan'],peli:['peli o serie','pelis','Título'],apr:['algo por aprender','aprender','Qué queremos aprender']
  };
  const repeticionesEvento=[['','No'],['semana','Cada semana'],['mes','Cada mes'],['anio','Cada año']];
  const categorias=['Comida','Transporte','Casa','Salud','Gustos','Otro'];
  const repeticiones=[['','No se repite'],['dia','Cada día'],['semana','Cada semana'],['mes','Cada mes'],['anio','Cada año']];
  const avisosRec=[['','Solo a esa hora'],['10','También 10 minutos antes'],['60','También 1 hora antes'],['1440','También 1 día antes']];
  const avisosVenc=[['30','30, 7 y 1 día antes, y ese día'],['7','7 y 1 día antes, y ese día'],['1','1 día antes y ese día'],['0','Solo ese día']];
  const dias=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
  const iniciales=['L','M','X','J','V','S','D'];
  const diaMs=864e5;
  const fechaCorta=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',timeZone:'UTC'});
  const fechaCompleta=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const fechaMes=new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric',timeZone:'UTC'});
  const moneda=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'});
  const hoy=()=>DK(new Date());
  const diaSemana=f=>(CAL.date(f).getUTCDay()+6)%7;
  const nombreOtro=()=>VIEWER()==='yo'?C.ella:C.yo;
  const disponible=()=>!PV_MODE&&typeof PRIVADO!=='undefined'&&PRIVADO.disponible();
  const activo=()=>disponible()&&!document.body.classList.contains('locked');
  const paneles=new Map();
  let ayuda, dialogo, confirmacion, menu, mes, sesion, suscrito=false;

  const actual=(id,k)=>activo()?PRIVADO.all().find(x=>x.id===id&&x.k===k):null;
  const mayuscula=t=>t.charAt(0).toUpperCase()+t.slice(1);
  const suave=t=>h('p',{class:'mi-dia-suave'},t);
  const icono=(key,label,onclick,attrs)=>h('button',{
    type:'button',class:'mi-dia-icono','aria-label':label,onclick,html:icoSVG(key),...attrs
  });
  const lista=(filas,vacio)=>filas.length?h('ul',{class:'mi-dia-lista'},filas):vacio?suave(vacio):null;
  const datos=(titulo,detalle,clase)=>h('span',{class:clase},h('strong',null,titulo),detalle?h('small',null,detalle):null);

  function confirmar(boton,accion,fn,detalle){
    const identidad=VIEWER();
    const dlg=confirmAction(boton,accion,()=>{if(activo()&&VIEWER()===identidad)fn()},detalle);
    confirmacion=dlg;
    dlg.addEventListener('close',()=>{if(confirmacion===dlg)confirmacion=null});
  }

  function pedirAyuda(item,boton){
    if(!activo())return;
    if(!GG.on){appToast('No está configurado el envío de solicitudes de ayuda.');return}
    confirmar(boton,'Pedir ayuda',()=>{
      if(!actual(item.id,'pend'))return;
      const t=item.t, a=Date.now(), w=VIEWER();
      ayuda.add({id:UID(),w,t,ok:0,a,u:a},()=>{if(VIEWER()===w)avisar(`${C.ella} te pide ayuda: ${t}`,'ayuda')});
      appToast('Solicitud guardada.');
    },`${nombreOtro()} verá este texto: «${item.t}»`);
  }

  function borrar(item,boton){
    confirmar(boton,'Borrar',()=>{
      if(!actual(item.id,item.k))return;
      PRIVADO.del(item.id);
      if(item.k==='hab')for(const marca of PRIVADO.all().filter(x=>x.k==='marca'&&x.h===item.id))PRIVADO.del(marca.id);
    },`¿Quieres borrar «${item.t||tipos[item.k][1]}»?`);
  }

  function opciones(item,{pedir=false}={}){
    const boton=icono('mas','Opciones de '+(item.t||tipos[item.k][1]),()=>{
      if(!activo())return;
      const abrir=()=>{
        // El formulario ocupa el mismo lugar que el menú en el historial.
        NAV_HISTORY.close('menuTarjeta',true);
        editar(item.k,actual(item.id,item.k),item.id);
      };
      const acciones=[['Editar',abrir,'editar']];
      if(pedir)acciones.push(['Pedirle ayuda a '+nombreOtro(),()=>pedirAyuda(item,boton),'burbuja']);
      acciones.push(['Borrar',()=>borrar(item,boton),'trash']);
      MENU_TARJETA('Opciones',acciones);
      menu=document.getElementById('menuTarjeta');
      menu.addEventListener('close',()=>{menu=null},{once:true});
    },{'data-mi-foco':item.id+':opciones'});
    return boton;
  }

  function fila(item,detalle,titulo=item.t){
    return h('li',{class:'mi-dia-fila'},datos(titulo,detalle),opciones(item));
  }

  function casilla(item,detalle,cambiar){
    return h('label',{class:'mi-dia-casilla'},
      h('input',{type:'checkbox',checked:Boolean(item.ok),'data-mi-foco':item.id+':check',
        onchange:e=>cambiar(e.target.checked)}),
      datos(item.t,detalle,item.ok?'mi-dia-hecho':null));
  }

  function desde(item,fecha){
    const inicio=DK(new Date(item.a));
    if(inicio>=fecha)return '';
    return 'Desde el '+(inicio>=CAL.shift(fecha,-6)?dias[diaSemana(inicio)]:fechaCompleta.format(CAL.date(inicio)));
  }

  function avisoDe(item){
    const at=item.f&&!item.ok?PRIVADO.proximo(item):null;
    return at===null?'':'Aviso: '+cuando(item,at).toLowerCase();
  }

  function pendientes(items){
    const fecha=hoy(), me=VIEWER();
    const compartidos=ayuda.all().filter(x=>!x.x).sort((a,b)=>Number(Boolean(a.ok))-Number(Boolean(b.ok))||b.a-a.a);
    const recibidos=compartidos.filter(x=>x.w!==me&&(!x.ok||DK(new Date(x.ok))===fecha)).map(item=>
      h('li',{class:'mi-dia-fila'},casilla(item,'Te lo pidió '+nombreOtro(),marcar=>{
        if(!activo())return;
        const pedido=ayuda.all().find(x=>x.id===item.id&&!x.x&&x.w!==VIEWER());
        if(!pedido||Boolean(pedido.ok)===marcar)return;
        pedido.u=Math.max(Date.now(),pedido.u+1);
        pedido.ok=marcar?Date.now():0;
        ayuda.save();
        if(marcar)avisar(`Ya quedó: ${pedido.t}`,'ayuda',pedido.w);
      })));
    const enviados=compartidos.filter(x=>x.w===me&&(!x.ok||Date.now()-x.ok<2*diaMs)).map(item=>
      h('li',{class:'mi-dia-fila'},datos(item.t,item.ok?'Ya quedó, con ayuda de '+nombreOtro():'Le pediste ayuda a '+nombreOtro())));
    const propios=items.filter(x=>!x.ok||DK(new Date(x.ok))===fecha)
      .sort((a,b)=>Number(Boolean(a.ok))-Number(Boolean(b.ok))||a.a-b.a).map(item=>
        h('li',{class:'mi-dia-fila'},casilla(item,[desde(item,fecha),avisoDe(item)].filter(Boolean).join('. '),marcar=>{
          const vigente=actual(item.id,'pend');
          if(vigente)PRIVADO.put({...vigente,ok:marcar?Date.now():0});
        }),opciones(item,{pedir:true})));
    return [lista(recibidos),lista(propios,'No hay pendientes por aquí.'),lista(enviados)];
  }

  function habitos(items,registros){
    const fecha=hoy(), lunes=CAL.shift(fecha,-diaSemana(fecha));
    const marcas=new Set(registros.filter(x=>x.k==='marca'&&x.on).map(x=>x.id));
    return lista(items.map(item=>{
      let total=0;
      const botones=dias.map((dia,i)=>{
        const d=CAL.shift(lunes,i), id=item.id+':'+d, marcado=marcas.has(id)&&d<=fecha;
        if(marcado)total++;
        return h('button',{type:'button',disabled:d>fecha,'aria-pressed':String(marcado),
          'aria-label':dia+' '+fechaCorta.format(CAL.date(d))+', '+item.t,'data-mi-foco':id,
          onclick:()=>{if(actual(item.id,'hab')&&d<=hoy())PRIVADO.put({id,k:'marca',h:item.id,d,on:!marcado})}
        },iniciales[i]);
      });
      return h('li',{class:'mi-dia-bloque'},
        h('div',{class:'mi-dia-fila'},datos(item.t,total+' de 7 esta semana'+(item.h?'. Aviso a las '+item.h:'')),opciones(item)),
        h('div',{class:'mi-dia-semana',role:'group','aria-label':'De lunes a domingo'},botones));
    }),'Agrega un hábito para empezar.');
  }

  function cuando(item,at){
    const hora=Number(item.h.slice(0,2))+item.h.slice(2), aLas=' a las '+hora;
    if(at===null)return 'Pasó el '+fechaCompleta.format(CAL.date(item.f))+aLas;
    const fecha=DK(new Date(at)), dia=Number(item.f.slice(8));
    if(item.rep==='dia')return 'Todos los días'+aLas;
    if(item.rep==='semana')return 'Cada '+dias[diaSemana(fecha)]+aLas;
    if(item.rep==='mes')return 'El día '+dia+' de cada mes'+aLas;
    if(item.rep==='anio')return 'Cada '+fechaCorta.format(CAL.date(item.f))+aLas;
    if(fecha===hoy())return 'Hoy'+aLas;
    if(fecha===CAL.shift(hoy(),1))return 'Mañana'+aLas;
    return fechaCompleta.format(CAL.date(fecha))+aLas;
  }

  const avisoLocal=()=>PRIVADO.avisosListos()?null:suave('Este celular no puede programar avisos.');
  const ejemplo=()=>typeof window.AndroidApp?.ejemploRecordatorio==='function'?h('button',{type:'button',class:'btn alt',
    onclick:()=>{if(AndroidApp.ejemploRecordatorio()===true)appToast('Bloquea el celular: el aviso llega en 10 segundos.',6000)}},'Ver cómo llega un aviso'):null;
  function recordatorios(items){
    const orden=items.map(item=>[item,PRIVADO.proximo(item)])
      .sort(([,a],[,b])=>(a??Infinity)-(b??Infinity));
    return [avisoLocal(),ejemplo(),lista(orden.map(([item,at])=>fila(item,cuando(item,at))),'No hay recordatorios.')];
  }

  function vencimientos(items){
    const fecha=CAL.date(hoy());
    return [suave('En cada uno eliges desde cuándo y a qué hora te avisa.'),avisoLocal(),
      lista(items.sort((a,b)=>a.f.localeCompare(b.f)).map(item=>{
        const n=(CAL.date(item.f)-fecha)/diaMs;
        const estado=n===0?'Vence hoy':n===1?'Falta 1 día':n>1?`Faltan ${n} días`:n===-1?'Venció hace 1 día':`Venció hace ${-n} días`;
        return fila(item,estado+' ('+fechaCompleta.format(CAL.date(item.f))+')');
      }),'No hay vencimientos.')];
  }

  const pesos=n=>moneda.format(n/100);
  function gastos(items){
    const fechaMesActual=mes||hoy().slice(0,7)+'-01';
    const mover=n=>{mes=CAL.shiftMonth(fechaMesActual,n);pintar('gasto')};
    const delMes=items.filter(x=>x.f.slice(0,7)===fechaMesActual.slice(0,7)).sort((a,b)=>b.f.localeCompare(a.f)||b.a-a.a);
    const sumas=new Map(categorias.map(c=>[c,0]));
    const total=delMes.reduce((n,x)=>{
      const c=sumas.has(x.c)?x.c:'Otro';
      sumas.set(c,sumas.get(c)+x.n);
      return n+x.n;
    },0);
    const mesBarra=h('div',{class:'mi-dia-mes'},
      icono('atras','Mes anterior',()=>mover(-1),{'data-mi-foco':'mes-ant'}),
      h('span',null,fechaMes.format(CAL.date(fechaMesActual))),
      icono('atras','Mes siguiente',()=>mover(1),{'data-mi-foco':'mes-sig',class:'mi-dia-icono mi-dia-siguiente'}));
    const resumen=h('div',{class:'mi-dia-bloque'},
      h('div',{class:'mi-dia-total','aria-live':'polite'},suave('Total del mes'),h('strong',null,pesos(total))),
      h('ul',{class:'mi-dia-barras','aria-label':'Gastos por categoría'},categorias.map(c=>{
        const n=sumas.get(c);
        return h('li',null,h('span',null,c),h('span',null,pesos(n)),
          h('div',{class:'mi-dia-barra','aria-hidden':'true'},h('span',{style:'width:'+(total?100*n/total:0)+'%'})));
      })));
    return [mesBarra,resumen,lista(delMes.map(x=>fila(x,
      (x.t?x.c+' ('+fechaCorta.format(CAL.date(x.f))+')':fechaCorta.format(CAL.date(x.f))),
      (x.t||x.c)+': '+pesos(x.n))),'No hay gastos en este mes.')];
  }

  function notas(items){
    return lista(items.sort((a,b)=>b.u-a.u).map(item=>h('li',{class:'mi-dia-fila'},
      h('button',{type:'button',class:'mi-dia-nota','data-mi-foco':item.id+':nota',
        onclick:()=>editar('nota',actual(item.id,'nota'),item.id)},
      datos(item.t,item.b.slice(0,180)+(item.b.length>180?'…':''))),
      opciones(item))),'No hay notas.');
  }

  function campo(form,label,nombre,attrs={},opciones){
    const control=h(opciones?'select':attrs.rows?'textarea':'input',{name:nombre,required:true,...attrs});
    if(opciones)control.append(...opciones.map(([value,texto])=>h('option',{value},texto)));
    form.append(h('label',null,label,control));
    return control;
  }

  function centavos(txt){
    if(!/^(?:\d+|\d*[.,]\d{1,2})$/.test(txt))return 0;
    const [entero,decimales='']=txt.split(/[.,]/);
    const n=Number(entero+decimales.padEnd(2,'0'));
    return Number.isSafeInteger(n)?n:0;
  }

  function ventana(){
    if(!dialogo){
      dialogo=h('dialog',{id:'miDiaEditor',class:'carta-ventana mi-dia-editor','aria-labelledby':'miDiaEditorTitulo',
        onclick:e=>{if(e.target===dialogo)dialogo.close()},
        onclose:()=>{if(!dialogo.open)dialogo.replaceChildren()}});
      document.body.append(dialogo);
      NAV_HISTORY.watchDialog(dialogo);
    }
    return dialogo;
  }
  function mostrar(titulo,form,foco){
    dialogo.replaceChildren(h('div',{class:'carta-hoja carta-form'},h('h2',{id:'miDiaEditorTitulo'},titulo),form),
      icono('x','Cerrar',()=>dialogo.close(),{class:'carta-x'}));
    if(!dialogo.open)dialogo.showModal();
    foco.focus({preventScroll:true});
  }

  // Tipos que se pueden guardar ahora: lo privado pide sesión; lo compartido, que la sección esté visible.
  const desbloqueado=()=>!PV_MODE&&!document.body.classList.contains('locked');
  const visible=id=>{const s=document.getElementById(id);return !!s&&!s.hidden&&!s.matches('.oculta,.fuera')};
  const guardables=()=>[
    ...(disponible()?Object.entries(tipos).map(([k,[,nombre]])=>[k,nombre]):[]),
    ...Object.entries(compartidos).filter(([,[,id]])=>visible(id)).map(([k,[nombre]])=>[k,nombre])
  ];
  const puede=k=>desbloqueado()&&(k in compartidos?visible(compartidos[k][1]):disponible());

  // «dicho» trae lo que entendió el asistente: llena el formulario, y la persona revisa y guarda.
  function editar(k,item,id,dicho){
    if(!puede(k)||(id&&!item))return;
    const comun=compartidos[k];
    ventana();
    const form=h('form',{class:'mi-dia-form',autocomplete:'off'});
    const campos={};
    if(dicho){
      form.append(suave('Entendí esto de «'+dicho.texto+'». Revísalo antes de guardar.'));
      campo(form,'Guardar como','k',{onchange:e=>editar(e.target.value,null,null,
        {texto:dicho.texto,valores:ASISTENTE.interpretar(dicho.texto,new Date(),e.target.value)})},
        guardables().map(([key,nombre])=>[key,mayuscula(nombre)])).value=k;
      if(comun)form.append(h('p',{class:'mi-dia-aviso'},'Lo verán los dos.'));
      if(dicho.valores.aviso)form.append(h('p',{class:'mi-dia-aviso',role:'status'},dicho.valores.aviso));
    }
    const agregar=(label,nombre,attrs,opts)=>campos[nombre]=campo(form,label,nombre,attrs,opts);
    if(k==='gasto'){
      agregar('Cantidad en pesos','n',{inputmode:'decimal'});
      agregar('Categoría','c',{},categorias.map(c=>[c,c]));
      agregar('Nota (opcional)','t',{required:false});
    }else if(k==='lista'){
      agregar('Lista','c',{},LISTAS);
      agregar(comun[2],'t',{rows:4,maxlength:800});
    }else if(comun)agregar(comun[2],'t',{maxlength:k==='ev'?80:160});
    else agregar(k==='hab'?'Nombre':k==='pend'?'Pendiente':'Título','t');
    if(['rec','venc','gasto'].includes(k))agregar('Fecha','f',{type:'date'});
    if(k==='rec'){
      agregar('Hora','h',{type:'time'});
      agregar('Repetir','rep',{required:false},repeticiones);
      agregar('Avisarme','av',{required:false},avisosRec);
    }
    if(k==='venc'){
      agregar('Avisarme','av',{},avisosVenc);
      agregar('Hora del aviso','h',{type:'time'});
    }
    if(k==='pend'){
      agregar('Avisarme el día (opcional)','f',{type:'date',required:false});
      agregar('A la hora (opcional)','h',{type:'time',required:false});
    }
    if(k==='hab')agregar('Avisarme cada día a las (opcional)','h',{type:'time',required:false});
    if(k==='ev'){
      agregar('Fecha','f',{type:'date'});
      agregar('Hora (opcional)','h',{type:'time',required:false});
      agregar('Termina (opcional)','ff',{type:'date',required:false});
      agregar('Repetir','rep',{required:false},repeticionesEvento);
    }
    if(k==='nota'){
      agregar('Texto','b',{rows:6});
      form.append(suave('Para contraseñas usa mejor un gestor'));
    }
    const porDefecto={f:dicho||k==='pend'?'':hoy(),c:categorias[0],...(k==='venc'?{av:'30',h:'10:00'}:{})};
    for(const [nombre,control] of Object.entries(campos)){
      control.value=item?.[nombre]??dicho?.valores[nombre]??porDefecto[nombre]??'';
      if(nombre==='n'&&item){
        const n=String(item.n).padStart(3,'0');
        control.value=n.slice(0,-2)+'.'+n.slice(-2);
      }
    }
    // Un error puede depender de otro campo: al cambiar cualquiera se vuelve a revisar.
    form.addEventListener('input',()=>Object.values(campos).forEach(c=>c.setCustomValidity('')));
    form.append(h('button',{type:'submit',class:'btn'},'Guardar'));
    form.onsubmit=e=>{
      e.preventDefault();
      if(!puede(k))return;
      const vigente=item?actual(item.id,k):null;
      if(item&&!vigente){dialogo.close();appToast('El registro ya no está disponible.');return}
      const valores=Object.fromEntries(Object.entries(campos).map(([nombre,c])=>[nombre,c.value.trim()]));
      if(k==='gasto')valores.n=centavos(valores.n);
      if(k==='pend'&&valores.f&&!valores.h)valores.h='10:00';
      if(k==='pend'&&valores.h&&!valores.f){
        campos.f.setCustomValidity('Elige el día del aviso.');campos.f.reportValidity();return;
      }
      for(const [nombre,control] of Object.entries(campos)){
        const valor=valores[nombre];
        if((control.required&&!valor)||(nombre==='f'&&valor&&!CAL.valid(valor))){
          control.setCustomValidity(nombre==='n'?'Escribe una cantidad mayor a cero con hasta dos decimales.':'Completa este campo.');
          control.reportValidity();
          return;
        }
      }
      if(comun){
        const error=guardarComun(k,valores);
        if(error){campos.ff.setCustomValidity(error);campos.ff.reportValidity();return}
        dialogo.close();
        appToast('Guardado en «'+document.getElementById(comun[1]).querySelector('h2').textContent.trim()+'».');
        return;
      }
      if(k==='gasto')mes=valores.f.slice(0,7)+'-01';
      PRIVADO.put({...vigente,k,...(k==='pend'&&!vigente?{ok:0}:{}),...valores});
      dialogo.close();
      if(dicho)appToast('Guardado en «'+document.getElementById(tipos[k][0]+'Titulo').textContent+'».');
    };
    const falta=dicho&&(Object.values(campos).find(c=>c.required&&!c.value)||form.lastElementChild);
    mostrar(k==='lista'?'Agregar a nuestra lista':(item?'Editar ':'Agregar ')+(comun?comun[0]:tipos[k][1]),form,falta||Object.values(campos)[0]);
  }

  function guardarComun(k,v){
    if(k==='ev'){
      const r=v.rep==='anio'?'año':v.rep, error=CAL.error(v.f,v.ff,r);
      if(error)return error;
      EVS.save({t:v.t.slice(0,80),f:v.f,h:v.h,ff:v.ff,hf:'',n:'',r,c:'rosa'});
    }else if(k==='lista')AGREGAR.lista(v.t.split('\n').map(t=>t.trim().slice(0,80)).filter(Boolean),v.c);
    else AGREGAR[compartidos[k][1]](v.t);
  }

  /* ---- Asistente: escribir o decir algo y que se guarde donde va ---- */
  const conVoz=()=>typeof window.AndroidApp?.escuchar==='function';
  function asistente(texto='',mensaje=''){
    if(!desbloqueado())return;
    ventana();
    const form=h('form',{class:'mi-dia-form',autocomplete:'off'});
    const input=campo(form,'¿Qué quieres guardar?','frase',{rows:3,maxlength:300,placeholder:disponible()?'Recuérdame pagar la luz el viernes a las 5':'Cena con mis papás el sábado a las 8'});
    input.value=texto;
    input.addEventListener('input',()=>input.setCustomValidity(''));
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();form.requestSubmit()}});
    const estado=h('p',{class:'mi-dia-suave',role:'status'},mensaje||
      (disponible()?'También puedes decir «gasté 250 en el súper», «agrega leche a la lista» o «queremos ir a Tlaxcala».':
        'También puedes decir «agrega leche a la lista», «queremos ir a Tlaxcala» o «agrega la peli Interestelar».'));
    const botones=h('div',{class:'mi-dia-asistente'},h('button',{type:'submit',class:'btn'},'Continuar'));
    if(conVoz())botones.prepend(h('button',{type:'button',class:'btn alt',onclick:escuchar},
      h('span',{'aria-hidden':'true',html:icoSVG('mic',20)}),'Hablar'));
    form.append(estado,botones);
    form.onsubmit=e=>{
      e.preventDefault();
      if(!desbloqueado())return;
      if(!input.value.trim()){input.setCustomValidity('Escribe o di qué quieres guardar.');input.reportValidity();return}
      entender(input.value.trim());
    };
    mostrar('Agregar con tu voz o texto',form,input);
  }
  function entender(texto){
    const valores=ASISTENTE.interpretar(texto);
    if(!valores)asistente(texto,'Por ahora solo puedo agregar cosas nuevas. Dime qué quieres guardar.');
    else if(puede(valores.k))editar(valores.k,null,null,{texto,valores});
    else asistente(texto,valores.k in compartidos?'Esa sección no está visible ahora. Dilo de otra forma para guardarlo en otro lugar.':
      'Tus cosas personales se guardan desde la app con tu sesión. Aquí puedo agregar planes, eventos o cosas a la lista.');
  }
  /* Pantalla propia para hablar: Android manda el volumen y el texto mientras se habla. */
  const voz=(()=>{
    let d,texto,oido='',espera=0;
    const barras=[.35,.55,.8,1,.75,.95,.7,1,.8,.55,.35];
    const cerrar=()=>{oido='';if(d?.open)d.close()};
    // Al terminar se abre otra ventana enseguida: se quita del historial sin volver atrás, para no cerrar la nueva.
    const terminar=()=>{
      const t=oido;
      if(d?.open)NAV_HISTORY.close(d.id,true);
      cerrar();
      return t;
    };
    function crear(){
      texto=h('p',{class:'voz-texto','aria-live':'polite'});
      d=h('dialog',{id:'vozEscucha','aria-label':'Asistente de voz',onclose:()=>{
        clearTimeout(espera);
        try{AndroidApp.oirFin(false)}catch(e){}
      }},h('div',{class:'voz-orilla'}),h('div',{class:'voz-fondo'}),texto,
      h('div',{class:'voz-barra'},icono('x','Cancelar',cerrar,{class:'voz-boton'}),
        h('div',{class:'voz-onda','aria-hidden':'true'},barras.map(n=>h('i',{style:'--n:'+n}))),
        icono('mic','Listo',listo,{class:'voz-boton voz-listo'})));
      document.body.append(d);
      NAV_HISTORY.watchDialog(d);
    }
    // A veces Android no contesta al terminar: entonces se usa lo último que se alcanzó a oír.
    function listo(){
      try{AndroidApp.oirFin(true)}catch(e){}
      clearTimeout(espera);
      espera=setTimeout(()=>{if(d.open)window.__voz(oido)},2500);
    }
    window.__vozLista=()=>{if(d?.open&&!oido)texto.textContent='Te escucho…'};
    window.__vozParcial=t=>{if(d?.open){oido=String(t);texto.textContent=oido}};
    window.__vozNivel=n=>{if(d?.open)d.style.setProperty('--voz',n)};
    window.__vozCerrar=cerrar;
    return {terminar,abrir(){
      if(!d)crear();
      oido='';texto.textContent='Un momento…';d.style.setProperty('--voz',0);
      if(!d.open)d.showModal();
    }};
  })();
  function escuchar(){
    if(!desbloqueado())return;
    let abierto=false;
    try{
      if(typeof AndroidApp.oir==='function'){abierto=AndroidApp.oir();if(abierto)voz.abrir()}
      else abierto=AndroidApp.escuchar();
    }catch(e){}
    if(!abierto)asistente('','No se pudo abrir el micrófono. Escríbelo aquí.');
  }
  // Respuesta del micrófono de Android: el texto, vacío si no se dijo nada, o null si el celular no tiene servicio de voz.
  window.__voz=texto=>{
    const oido=voz.terminar();
    if(!desbloqueado())return;
    // Android a veces enseña la frase mientras se habla y al final contesta vacío: vale lo que se vio.
    const dicho=String(texto||oido).trim().slice(0,300);
    if(dicho)entender(dicho);
    else if(texto===null)asistente('','Este celular no tiene servicio de voz. Escríbelo o usa el micrófono del teclado.');
    else asistente('','No alcancé a oírte. Intenta otra vez o escríbelo.');
  };
  const botonAsistente=document.getElementById('navAsistente');
  botonAsistente.innerHTML=icoSVG('mic',24);
  // También lo abre el widget de Android, después del candado.
  window.ASISTENTE_ABRIR=()=>{if(guardables().length)conVoz()?escuchar():asistente()};
  botonAsistente.onclick=()=>ASISTENTE_ABRIR();
  const pintarBoton=()=>{botonAsistente.hidden=PV_MODE||!guardables().length};
  window.addEventListener('secciones-visibles',pintarBoton);
  pintarBoton();

  const vistas={pend:pendientes,hab:habitos,rec:recordatorios,venc:vencimientos,gasto:gastos,nota:notas};
  function pintar(k){
    const panel=paneles.get(k);
    if(!panel||!disponible()||!sectionActive(panel.closest('article')))return;
    const registros=PRIVADO.all();
    const foco=panel.contains(document.activeElement)?document.activeElement.dataset.miFoco:null;
    panel.replaceChildren(...[vistas[k](registros.filter(x=>x.k===k),registros)].flat().filter(Boolean));
    if(foco)panel.querySelector('[data-mi-foco="'+CSS.escape(foco)+'"]')?.focus({preventScroll:true});
  }
  function pintarTodo(){for(const k of paneles.keys())pintar(k)}

  for(const [k,[id]] of Object.entries(tipos)){
    const sec=document.getElementById(id);
    LAZY(id,()=>{
      paneles.set(k,sec.querySelector('.mi-dia-contenido'));
      if(k==='pend'){
        const form=sec.querySelector('form'), input=form.elements.t;
        input.addEventListener('input',()=>input.setCustomValidity(''));
        form.onsubmit=e=>{
          e.preventDefault();
          if(!activo())return;
          const t=input.value.trim();
          if(!t){input.setCustomValidity('Escribe un pendiente.');input.reportValidity();return}
          PRIVADO.put({k,t,ok:0});
          form.reset();
          input.focus({preventScroll:true});
        };
      }else sec.querySelector('.mi-dia-agregar').onclick=()=>editar(k);
      onSectionActive(id,visible=>{if(visible)pintar(k)});
      if(k!=='nota')sectionInterval(id,()=>pintar(k),60e3);
    });
  }

  function pintarSesion(){
    const identidad=disponible()?VIEWER():null;
    if(identidad!==sesion){
      formReset();
      sesion=identidad;
    }
    if(identidad&&!suscrito){
      ayuda=SHARED('ayuda.bin','a','ayuda-cache',200,()=>pintar('pend'));
      PRIVADO.on(pintarTodo);
      suscrito=true;
    }
    for(const [id] of Object.values(tipos))document.getElementById(id).classList.toggle('oculta',!identidad);
    TABNAV.rebuild();
    pintarTodo();
  }
  function formReset(){
    if(dialogo?.open)dialogo.close();
    if(confirmacion?.open)confirmacion.close();
    if(menu?.open)menu.close();
    for(const panel of paneles.values())panel.replaceChildren();
    document.querySelector('#mipend form').reset();
    document.getElementById('mipendNuevo').setCustomValidity('');
    mes=null;
  }
  window.addEventListener('sesion-cambio',pintarSesion);
  if(disponible())pintarSesion();
})();
