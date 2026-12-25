/* ====== Mi día ====== */
(function(){
  const tipos={
    pend:['mipend','pendiente'],hab:['mihab','hábito'],rec:['mirec','recordatorio'],
    venc:['mivenc','vencimiento'],gasto:['migastos','gasto'],nota:['minotas','nota']
  };
  // Lo que el asistente guarda en secciones de los dos: nombre, sección y etiqueta del texto.
  const compartidos={
    ev:['evento del calendario','calendario','Título'],lista:['nuestra lista','lista','Qué falta (uno por renglón)'],
    plan:['plan','planes','Plan'],peli:['peli o serie','pelis','Título'],apr:['algo por aprender','aprender','Qué queremos aprender'],
    bebe:['nombre para bebé','bebes','Nombre']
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
      ADJUNTOS.borrar(actual(item.id,item.k).ad);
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
  const ejemplo=()=>typeof window.AndroidApp?.ejemploRecordatorio==='function'?h('button',{type:'button',class:'btn small alt mi-dia-ejemplo',
    onclick:()=>{if(AndroidApp.ejemploRecordatorio()===true)appToast('Bloquea el celular: el aviso llega en 10 segundos.',6000)}},'Ver cómo llega un aviso'):null;
  function recordatorios(items){
    const orden=items.map(item=>[item,PRIVADO.proximo(item)])
      .sort(([,a],[,b])=>(a??Infinity)-(b??Infinity));
    return [avisoLocal(),lista(orden.map(([item,at])=>fila(item,cuando(item,at))),'No hay recordatorios.'),ejemplo()];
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
      total?h('ul',{class:'mi-dia-barras','aria-label':'Gastos por categoría'},categorias.filter(c=>sumas.get(c)).map(c=>{
        const n=sumas.get(c);
        return h('li',null,h('span',null,c),h('span',null,pesos(n)),
          h('div',{class:'mi-dia-barra','aria-hidden':'true'},h('span',{style:'width:'+(total?100*n/total:0)+'%'})));
      })):null);
    return [mesBarra,resumen,lista(delMes.map(x=>fila(x,
      (x.t?x.c+' ('+fechaCorta.format(CAL.date(x.f))+')':fechaCorta.format(CAL.date(x.f))),
      (x.t||x.c)+': '+pesos(x.n))),'No hay gastos en este mes.')];
  }

  const claseAdjunto=m=>/^image\//.test(m)?'imagen':/^audio\//.test(m)?'audio':'archivo';
  function resumenAdjuntos(ad=[]){
    return [['imagen','imágenes'],['audio','audios'],['archivo','archivos']].map(([uno,varios])=>{
      const n=ad.filter(a=>claseAdjunto(a.m)===uno).length;
      return n&&n+' '+(n===1?uno:varios);
    }).filter(Boolean).join(', ');
  }
  async function abrirAdjunto(blob,nombre){
    if(typeof window.AndroidApp?.abrirArchivo!=='function'){appToast('Actualiza la app para abrir archivos.');return}
    if(AndroidApp.abrirArchivo(b64(new Uint8Array(await blob.arrayBuffer())),nombre,blob.type)!==true)
      appToast('Este celular no tiene una app para abrir este archivo.');
  }

  /* Lo que lleva una nota además del texto. Lo nuevo se guarda junto con ella; antes solo está en la ventana. */
  function editorAdjuntos(form,item,alCambiar){
    let lista=(item?.ad||[]).map(ad=>({ad,n:ad.n,m:ad.m})), rec=null, urls=[], ocupado=0;
    const filas=h('ul',{class:'mi-dia-adjuntos'}), estado=h('p',{class:'mi-dia-suave',role:'status'});
    const elegir=(accept,multiple=true)=>h('input',{type:'file',accept,multiple,hidden:true,onchange:e=>{
      const files=[...e.target.files];e.target.value='';void agregar(files);
    }});
    const imagen=elegir('image/*'), archivo=elegir('');
    const cambio=()=>alCambiar({hay:lista.length>0,ocupado:Boolean(rec||ocupado)});
    async function agregar(files){
      ocupado++;estado.textContent='Preparando…';cambio();
      const errores=[];
      for(const f of files)try{
        const {blob,n}=await ADJUNTOS.preparar(f);
        if(form.isConnected)poner({blob,n,m:blob.type});
      }catch(e){errores.push(e.message)}
      ocupado--;estado.textContent=errores.join(' ');cambio();
    }
    function poner(x){lista.push(x);filas.append(filaAdjunto(x));cambio()}
    function filaAdjunto(x){
      const clase=claseAdjunto(x.m), cuerpo=h('div',{class:'mi-dia-adjunto'},suave('Cargando…'));
      const li=h('li',null,cuerpo,icono('trash','Quitar '+x.n,()=>{lista=lista.filter(y=>y!==x);li.remove();cambio()}));
      (async()=>{
        try{
          const blob=x.blob||await ADJUNTOS.leer(x.ad);
          if(!form.isConnected)return;
          const url=()=>{const u=URL.createObjectURL(blob);urls.push(u);return u};
          const abrir=()=>void abrirAdjunto(blob,x.n);
          cuerpo.replaceChildren(clase==='imagen'?h('button',{type:'button',class:'mi-dia-adjunto-img','aria-label':'Abrir '+x.n,onclick:abrir},h('img',{src:url(),alt:x.n})):
            clase==='audio'?h('audio',{controls:true,preload:'metadata',src:url(),'aria-label':x.n}):
            h('button',{type:'button',class:'mi-dia-adjunto-doc',onclick:abrir},h('span',{'aria-hidden':'true',html:icoSVG('clip',20)}),h('span',null,x.n)));
        }catch(e){
          cuerpo.replaceChildren(suave(x.n+': '+(/^Todavía/.test(e.message)?e.message:'no se pudo cargar. Revisa tu internet y vuelve a abrir la nota.')));
        }
      })();
      return li;
    }
    const grabarBoton=h('button',{type:'button',class:'btn alt',onclick:grabar},'Grabar audio');
    async function grabar(){
      if(rec){rec.stop?.();return}
      if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){estado.textContent='Este celular no deja grabar audio desde aquí.';return}
      rec={};estado.textContent='';cambio();
      let stream;
      try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
      catch(e){rec=null;estado.textContent='Necesito permiso para usar el micrófono.';cambio();return}
      const soltar=()=>stream.getTracks().forEach(t=>t.stop());
      if(!form.isConnected){soltar();return}
      const partes=[], tipo=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))||'', inicio=Date.now();
      const r=new MediaRecorder(stream,{...(tipo?{mimeType:tipo}:{}),audioBitsPerSecond:48000});
      const reloj=setInterval(pintarTiempo,250);
      function pintarTiempo(){
        const s=Math.floor((Date.now()-inicio)/1000);
        grabarBoton.textContent='Detener ('+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+')';
        // Mientras se graba nadie toca la pantalla: que no cuente como app sin usar.
        window.dispatchEvent(new Event('scroll'));
        if(s>=300||!form.isConnected)rec?.stop?.();
      }
      r.ondataavailable=e=>{if(e.data?.size)partes.push(e.data)};
      r.onstop=()=>{
        clearInterval(reloj);soltar();rec=null;
        grabarBoton.textContent='Grabar audio';
        const m=(r.mimeType||tipo||'audio/webm').split(';')[0];
        if(form.isConnected&&partes.length)poner({blob:new Blob(partes,{type:m}),n:'Audio.'+(m==='audio/mp4'?'m4a':m.slice(6)),m});
        else{if(form.isConnected)estado.textContent='No se grabó nada. Intenta otra vez.';cambio()}
      };
      rec={stop:()=>{if(r.state!=='inactive')r.stop()}};
      r.start();pintarTiempo();
    }
    form.append(h('div',{class:'mi-dia-adjuntar',role:'group','aria-label':'Agregar a la nota'},
      h('button',{type:'button',class:'btn alt',onclick:()=>imagen.click()},'Imagen'),grabarBoton,
      h('button',{type:'button',class:'btn alt',onclick:()=>archivo.click()},'Archivo'),imagen,archivo),estado,filas);
    return {
      // Las filas se llenan cuando la ventana ya está a la vista.
      pintar(){filas.replaceChildren(...lista.map(filaAdjunto));cambio()},
      detener(){rec?.stop?.()},
      cerrar(){rec?.stop?.();urls.forEach(u=>URL.revokeObjectURL(u));urls=[]},
      async guardar(){
        const nuevos=[];
        try{for(const x of lista)if(!x.ad)nuevos.push([x,await ADJUNTOS.guardar(x)])}
        catch(e){ADJUNTOS.borrar(nuevos.map(([,ad])=>ad));estado.textContent=e.message;throw e}
        for(const [x,ad] of nuevos)x.ad=ad;
        return lista.map(x=>x.ad);
      }
    };
  }

  function notas(items){
    return lista(items.sort((a,b)=>b.u-a.u).map(item=>h('li',{class:'mi-dia-fila'},
      h('button',{type:'button',class:'mi-dia-nota','data-mi-foco':item.id+':nota',
        onclick:()=>editar('nota',actual(item.id,'nota'),item.id)},
      datos(item.t,[resumenAdjuntos(item.ad),item.b.slice(0,180)+(item.b.length>180?'…':'')].filter(Boolean).join('\n'))),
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

  // En la ventana del widget el mensaje lo muestra Android, porque la página ya se cerró.
  let guardado='', adjuntos=null, sucio=false;
  const avisarGuardado=t=>{if(FLOTA)guardado=t;else appToast(t)};
  const cerrar=()=>{sucio=false;dialogo.close()};
  // Solo pregunta si ya se escribió o se adjuntó algo.
  function salir(){
    if(!sucio||FLOTA){cerrar();return}
    if(confirmacion?.open)return;
    confirmacion=confirmAction(dialogo.querySelector('.carta-x'),'Descartar',cerrar,'¿Quieres descartar lo que escribiste?');
  }
  function vaciar(){sucio=false;adjuntos?.cerrar();adjuntos=null;dialogo.replaceChildren()}
  window.addEventListener('sesion-cerrada',()=>{if(dialogo&&!dialogo.open)vaciar()});
  // Al volver a entrar sigue lo que se estaba escribiendo; si la app se cerró, solo queda el texto.
  window.addEventListener('unlocked',async()=>{
    if(dialogo?.firstChild){if(!dialogo.open)dialogo.showModal();return}
    if(!disponible())return;
    const b=await PRIVADO.leerBorrador();
    if(!b||dialogo?.open||!tipos[b.k]||!puede(b.k))return;
    const item=b.id?actual(b.id,b.k):null;
    editar(b.k,item,item?.id,null,b.v);
    appToast('Aquí está lo que estabas escribiendo.');
  });
  function ventana(){
    if(!dialogo){
      dialogo=h('dialog',{id:'miDiaEditor',class:'carta-ventana mi-dia-editor','aria-labelledby':'miDiaEditorTitulo',
        onclick:e=>{if(e.target===dialogo)salir()},
        oncancel:e=>{if(sucio&&!FLOTA){e.preventDefault();salir()}},
        onclose:()=>{
          if(dialogo.open)return;
          const bloqueo=document.body.classList.contains('locked');
          // Si la cerró el candado, lo escrito y lo adjunto esperan a que vuelva a entrar.
          if(bloqueo&&disponible()&&!FLOTA){adjuntos?.detener();return}
          // El botón de atrás de Android ya la cerró: se vuelve a abrir para preguntar.
          if(sucio&&!bloqueo&&!FLOTA){
            dialogo.showModal();
            if(confirmacion?.open)confirmacion.close();else salir();
            return;
          }
          if(!bloqueo&&!FLOTA)PRIVADO.borrador(null);
          vaciar();
          if(FLOTA)AndroidApp.flotaFin(guardado);
        }});
      document.body.append(dialogo);
      NAV_HISTORY.watchDialog(dialogo);
    }
    return dialogo;
  }
  function mostrar(titulo,form,foco,suyos=null){
    adjuntos?.cerrar();adjuntos=suyos;
    dialogo.replaceChildren(h('div',{class:'carta-hoja carta-form'},h('h2',{id:'miDiaEditorTitulo'},titulo),form),
      icono('x','Cerrar',salir,{class:'carta-x'}));
    sucio=false;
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
  function editar(k,item,id,dicho,borrador){
    if(!puede(k)||(id&&!item))return;
    const comun=compartidos[k];
    ventana();
    const form=h('form',{class:'mi-dia-form',autocomplete:'off'});
    const campos={}, enviar=h('button',{type:'submit',class:'btn'},'Guardar');
    let adj=null;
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
    }else if(comun)agregar(comun[2],'t',{maxlength:k==='bebe'?40:k==='ev'?80:160});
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
    if(k==='bebe')agregar('Para','g',{},[['ambos','Cualquiera'],['nina','Niña'],['nino','Niño']]);
    if(k==='nota'){
      agregar('Texto','b',{rows:6});
      adj=editorAdjuntos(form,item,({hay,ocupado})=>{
        sucio=true;
        // Con algo adjunto, el texto puede quedar vacío.
        campos.b.required=!hay;campos.b.setCustomValidity('');enviar.disabled=ocupado;
      });
      form.append(suave('Para contraseñas usa mejor un gestor'));
    }
    const porDefecto={f:dicho||k==='pend'?'':hoy(),c:categorias[0],...(k==='venc'?{av:'30',h:'10:00'}:{})};
    for(const [nombre,control] of Object.entries(campos)){
      control.value=borrador?.[nombre]??item?.[nombre]??dicho?.valores[nombre]??porDefecto[nombre]??'';
      if(nombre==='n'&&item&&!borrador){
        const n=String(item.n).padStart(3,'0');
        control.value=n.slice(0,-2)+'.'+n.slice(-2);
      }
    }
    // Un error puede depender de otro campo: al cambiar cualquiera se vuelve a revisar.
    form.addEventListener('input',()=>{
      Object.values(campos).forEach(c=>c.setCustomValidity(''));
      sucio=true;
      if(!comun&&!FLOTA)PRIVADO.borrador({k,id:item?.id,v:Object.fromEntries(Object.entries(campos).map(([nombre,c])=>[nombre,c.value]))});
    });
    form.append(h('div',{class:'ventana-pie'},enviar));
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!puede(k)||enviar.disabled)return;
      let vigente=item?actual(item.id,k):null;
      if(item&&!vigente){cerrar();appToast('El registro ya no está disponible.');return}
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
        if(error){const c=campos.ff||campos.t;c.setCustomValidity(error);c.reportValidity();return}
        cerrar();
        avisarGuardado('Guardado en «'+document.getElementById(comun[1]).querySelector('h2').textContent.trim()+'».');
        return;
      }
      if(k==='gasto')mes=valores.f.slice(0,7)+'-01';
      if(adj){
        enviar.disabled=true;
        let ad;
        try{ad=await adj.guardar()}catch(e){enviar.disabled=false;return}
        // Mientras se guardaba pudo llegar un cambio, cerrarse la sesión o la ventana.
        vigente=item?actual(item.id,k):null;
        if(!form.isConnected||!puede(k)||(item&&!vigente)){
          const antes=new Set((item?.ad||[]).map(a=>a.id));
          ADJUNTOS.borrar(ad.filter(a=>!antes.has(a.id)));
          return;
        }
        const quedan=new Set(ad.map(a=>a.id));
        ADJUNTOS.borrar(vigente?.ad?.filter(a=>!quedan.has(a.id)));
        // El envío pudo terminar con la ventana abierta: se conserva dónde quedó cada uno.
        valores.ad=ad.map(a=>vigente?.ad?.find(b=>b.id===a.id)||a);
      }
      PRIVADO.put({...vigente,k,...(k==='pend'&&!vigente?{ok:0}:{}),...valores});
      cerrar();
      if(dicho)avisarGuardado('Guardado en «'+document.getElementById(tipos[k][0]+'Titulo').textContent+'».');
    };
    const falta=dicho&&(Object.values(campos).find(c=>c.required&&!c.value)||form.lastElementChild);
    mostrar(k==='lista'?'Agregar a nuestra lista':(item?'Editar ':'Agregar ')+(comun?comun[0]:tipos[k][1]),form,falta||Object.values(campos)[0],adj);
    adj?.pintar();
    sucio=Boolean(borrador);
  }

  /* ---- Buscar en lo propio: se queda en el celular y no se guarda lo que se busca ---- */
  const plano=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function buscar(){
    if(!activo())return;
    ventana();
    const form=h('form',{class:'mi-dia-form',autocomplete:'off',onsubmit:e=>e.preventDefault()});
    const input=h('input',{type:'search',placeholder:'Una nota, un gasto, un pendiente…','aria-label':'Buscar en Mi día'});
    const estado=h('p',{class:'mi-dia-suave',role:'status'}), filas=h('ul',{class:'mi-dia-lista'});
    form.append(input,estado,filas);
    input.oninput=()=>{
      const palabras=plano(input.value).split(/\s+/).filter(Boolean);
      const hallados=!palabras.length?[]:PRIVADO.all().filter(x=>{
        if(!tipos[x.k])return false;
        const texto=plano([x.t,x.b,x.c,x.k==='gasto'?(x.n/100).toFixed(2):'',tipos[x.k][1],...(x.ad||[]).map(a=>a.n)].join(' '));
        return palabras.every(p=>texto.includes(p));
      }).sort((a,b)=>b.u-a.u);
      estado.textContent=!palabras.length?'':!hallados.length?'No encontré nada con eso.':hallados.length>40?'Hay más de 40. Escribe algo más para acercarte.':'';
      filas.replaceChildren(...hallados.slice(0,40).map(x=>h('li',{class:'mi-dia-fila'},
        h('button',{type:'button',class:'mi-dia-nota',onclick:()=>editar(x.k,actual(x.id,x.k),x.id)},
          datos(x.k==='gasto'?(x.t||x.c)+': '+pesos(x.n):x.t,
            [mayuscula(tipos[x.k][1]),x.f&&fechaCorta.format(CAL.date(x.f)),x.k==='pend'&&x.ok&&'Hecho'].filter(Boolean).join(', ')+(x.b?'\n'+x.b.slice(0,120):''))))));
    };
    mostrar('Buscar en Mi día',form,input);
  }

  function guardarComun(k,v){
    if(k==='ev'){
      const r=v.rep==='anio'?'año':v.rep, error=CAL.error(v.f,v.ff,r);
      if(error)return error;
      EVS.save({t:v.t.slice(0,80),f:v.f,h:v.h,ff:v.ff,hf:'',n:'',r,c:'rosa'});
    }else if(k==='lista')AGREGAR.lista(v.t.split('\n').map(t=>t.trim().slice(0,80)).filter(Boolean),v.c);
    else if(k==='bebe')return AGREGAR.bebes(v.t,v.g);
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
  function escuchar(){
    if(!desbloqueado())return;
    let abierto=false;
    try{abierto=typeof AndroidApp.oir==='function'?VOZ.escuchar():AndroidApp.escuchar()}catch(e){}
    if(!abierto)asistente('','No se pudo abrir el micrófono. Escríbelo aquí.');
  }
  function oir(dicho,sinServicio){
    if(!desbloqueado())return;
    if(dicho)entender(dicho);
    else if(sinServicio)asistente('','Este celular no tiene servicio de voz. Escríbelo o usa el micrófono del teclado.');
    else asistente('','No alcancé a oírte. Intenta otra vez o escríbelo.');
  }
  // Desde el widget se oye antes de entrar: la frase espera al candado.
  VOZ.alOir(FLOTA?(...r)=>VOZ.entrar(()=>oir(...r)):oir);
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
      // Una lupa por pestaña: va en su primera sección.
      if(!['hab','venc'].includes(k))sec.append(icono('buscar','Buscar en Mi día',buscar,{class:'mi-dia-icono mi-dia-buscar'}));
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
    if(dialogo?.open)cerrar();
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
