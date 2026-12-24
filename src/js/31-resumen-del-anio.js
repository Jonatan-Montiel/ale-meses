/* ====== Resumen del año ====== */
function temporadaResumen(fecha,viewer){
  const mes=fecha.getMonth(), dia=fecha.getDate(), anio=fecha.getFullYear();
  if(mes===0&&dia<=6)return {anio:anio-1,anticipado:false};
  if(mes===11&&(dia>=26||viewer==='yo'))return {anio,anticipado:dia<26};
  return null;
}

function diaResumen(fecha){
  if(typeof fecha==='string')return CAL.valid(fecha)?fecha:'';
  return Number.isFinite(fecha)&&fecha>0&&fecha<=8.64e15?DK(MXD(fecha)):'';
}

function registrosResumen(items,anio,{fecha=x=>x.a,corte,reinicio=0,incluir=()=>true}={}){
  return items.filter(x=>x&&!x.x&&(!corte||NEWER(x,corte))&&
    (!reinicio||(x.a||x.u||0)>reinicio)&&incluir(x)&&diaResumen(fecha(x)).slice(0,4)===String(anio));
}

function diasResumen(anio,inicio,hoy){
  const desde=[inicio,anio+'-01-01'].sort().at(-1), hasta=[hoy,anio+'-12-31'].sort()[0];
  const dias=CAL.valid(inicio)&&hasta>=desde?(Date.parse(hasta)-Date.parse(desde))/864e5+1:0;
  return {dias,desde,hasta};
}

function preguntasResumen(respuestas){
  const porDia=new Map();
  for(const x of respuestas){
    if(!CAL.valid(x.d)||!['ella','yo'].includes(x.w)||!x.t?.trim?.())continue;
    if(!porDia.has(x.d))porDia.set(x.d,new Set());
    porDia.get(x.d).add(x.w);
  }
  return [...porDia.values()].filter(personas=>personas.size===2).length;
}

(function(){
  const id='resumen-del-anio', accesos=document.getElementById('accesos');
  const formato=new Intl.NumberFormat('es-MX');
  const n=valor=>formato.format(valor);
  const temporada=()=>temporadaResumen(MXD(),VIEWER());
  const locked=()=>document.body.classList.contains('locked');
  const reinicio=file=>+C.resets?.[file]||0;
  let entrada, nota, fotoEntrada, anioEntrada, origen, historia, vigilarCandado;

  function fotosDelAnio(anio){
    if(!romance.visible('momentos'))return [];
    const fotos=registrosResumen(GAL.items,anio,{
      fecha:diaFotoGaleria,reinicio:reinicio('fotos.bin'),
      incluir:x=>!esVideoMomento(x)&&(x.own||x.src)&&publicadoHoy(x,DK(MXD()))
    });
    return fotos.sort((a,b)=>diaFotoGaleria(b).localeCompare(diaFotoGaleria(a))||(b.a||0)-(a.a||0));
  }
  function portada(fotos){
    const elegida=GAL.repo[Number(C.fotoPolaroid)-1]?.id;
    return fotos.find(x=>x.id===elegida)||fotos[0];
  }
  function datos(anio,fotos){
    // Lo que está oculto en la app tampoco sale en el resumen.
    const leer=(sec,cache,file,opciones)=>!romance.visible(sec)?[]:registrosResumen(datosLocales(cache+'-cache'),anio,
      {reinicio:reinicio(file+'.bin'),...opciones});
    const tablero=(tipo,corte)=>leer(tipo,tipo,tipo,{
      corte,fecha:x=>x.d||x.u,incluir:x=>x.c==='d'
    }).sort((a,b)=>diaResumen(b.d||b.u).localeCompare(diaResumen(a.d||a.u))||(b.u||0)-(a.u||0));
    const planes=tablero('planes','rpl'), pelis=tablero('pelis','rpe');
    const calificadas=pelis.filter(x=>[x.r?.ella,x.r?.yo].every(v=>Number.isInteger(v)&&v>=1&&v<=5))
      .map(x=>({titulo:x.t,estrellas:(x.r.ella+x.r.yo)/2})).sort((a,b)=>b.estrellas-a.estrellas).slice(0,3);
    const canciones=leer('cancion','canciones','canciones').sort((a,b)=>b.a-a.a);
    const preguntas=preguntasResumen(leer('pregunta','preguntas','preguntas',{corte:'rpr'}));
    const extrano=leer('extrano','extrano','extrano',{corte:'rex',incluir:x=>['ella','yo'].includes(x.w)});
    return {fotos,planes,pelis,calificadas,canciones,preguntas,extrano,
      tiempo:diasResumen(anio,romance.visible('contador')?C.inicio:'',DK(MXD())),
      // Esas listas guardan como máximo 400 registros: si ya están llenas, pudo haber más en el año.
      mas:['preguntas','extrano'].filter(x=>datosLocales(x+'-cache').length>=400)};
  }

  function foto(cargar){
    const marco=h('div',{class:'resumen-foto'});
    const img=h('img',{alt:'',decoding:'async',onload:()=>marco.classList.add('lista'),
      onerror:()=>{marco.hidden=true}});
    marco.append(img);
    loadPhotoInto(img,async()=>{
      try{
        const url=await cargar();
        if(url)return url;
      }catch(e){}
      marco.hidden=true;
      return '';
    },marco);
    return marco;
  }
  const deGaleria=x=>foto(()=>fuenteFotoGaleria(x,true));
  function portadaCancion(x){
    const src=x.portada;
    if(typeof src!=='string'||!src)return null;
    if(/^[a-f0-9]{32}$/i.test(src))return foto(()=>GG.photoMemo(src));
    try{
      const url=new URL(src,location.href);
      if(/^data:image\//i.test(src)||url.protocol==='blob:'||url.origin===location.origin)
        return foto(()=>url.href);
    }catch(e){}
    return null;
  }

  function laminas(anio,fotos){
    const d=datos(anio,fotos), mejor=portada(fotos), filas=[];
    const cifra=(valor,uno,varios,mas)=>h('p',{class:'resumen-cifra'},mas?'Más de ':null,h('strong',null,n(valor)),' '+(valor===1?uno:varios));
    const agregar=(tipo,titulo,pintar)=>filas.push({tipo,titulo,pintar});
    const totales=[];
    const icono=(key,size)=>h('span',{class:'resumen-icono',html:icoSVG(key,size)});
    agregar('portada','Nuestro '+anio,()=>[
      h('div',{class:'resumen-portada-texto'},h('h2',null,'Nuestro ',h('span',null,String(anio))),h('p',null,C.ella+' y '+C.yo))
    ]);
    if(d.tiempo.dias){
      const {dias,desde,hasta}=d.tiempo, titulo='Nuestro tiempo juntos';
      totales.push([dias,dias===1?'día juntos':'días juntos']);
      agregar('tiempo',titulo,()=>[h('h2',null,titulo),
        h('div',{class:'resumen-dias'},h('strong',null,n(dias)),h('p',null,dias===1?'Día juntos':'Días juntos')),
        h('p',{class:'resumen-fechas'},fdate(desde)+(desde===hasta?'':' al '+fdate(hasta)))]);
    }
    if(fotos.length){
      const titulo='Momentos en fotos';
      totales.push([fotos.length,fotos.length===1?'foto':'fotos']);
      agregar('fotos',titulo,()=>[
        h('h2',null,titulo),cifra(fotos.length,'foto','fotos'),
        h('div',{class:'resumen-collage'},fotos.slice(0,6).map(deGaleria))
      ]);
    }
    if(d.planes.length){
      const titulo='Planes cumplidos';
      totales.push([d.planes.length,d.planes.length===1?'plan cumplido':'planes cumplidos']);
      agregar('planes',titulo,()=>[h('h2',null,titulo),cifra(d.planes.length,'plan cumplido','planes cumplidos'),
        h('ul',{class:'resumen-lista'},d.planes.slice(0,4).map(x=>h('li',null,
          h('span',null,x.t),...['ph','phy'].filter(k=>x[k]).map(k=>foto(()=>GG.photoMemo(x[k]))))))
      ]);
    }
    if(d.pelis.length){
      const titulo='Pelis y series que vimos';
      totales.push([d.pelis.length,d.pelis.length===1?'peli o serie':'pelis y series']);
      agregar('pelis',titulo,()=>[h('h2',null,titulo),
        cifra(d.pelis.length,'peli o serie','pelis y series'),
        d.calificadas.length?h('ol',{class:'resumen-pelis'},d.calificadas.map(x=>h('li',null,
          h('span',null,x.titulo),
          h('span',{class:'resumen-estrellas','aria-label':n(x.estrellas)+' de 5 estrellas en promedio'},
            h('span',{class:'resumen-astros','aria-hidden':'true',style:'--nota:'+x.estrellas/5},'★★★★★'))))):null
      ]);
    }
    if(d.canciones.length){
      const titulo='Nuestra música';
      totales.push([d.canciones.length,d.canciones.length===1?'canción':'canciones']);
      agregar('musica',titulo,()=>[h('h2',null,titulo),cifra(d.canciones.length,'canción agregada','canciones agregadas'),
        h('ul',{class:'resumen-lista'},d.canciones.slice(0,3).map(x=>h('li',null,
          portadaCancion(x)||icono('musica',24),h('div',null,h('span',null,x.t),x.ar?h('small',null,x.ar):null))))
      ]);
    }
    if(d.preguntas){
      const titulo='Nos conocimos más';
      totales.push([d.preguntas,d.preguntas===1?'pregunta de los dos':'preguntas de los dos']);
      agregar('preguntas',titulo,()=>[h('h2',null,titulo),cifra(d.preguntas,'pregunta que contestamos los dos','preguntas que contestamos los dos',d.mas.includes('preguntas'))]);
    }
    if(d.extrano.length){
      const titulo='También nos extrañamos';
      totales.push([d.extrano.length,d.extrano.length===1?'vez que nos extrañamos':'veces que nos extrañamos']);
      const personas=[['ella',C.ella],['yo',C.yo]].map(([w,nombre])=>[nombre,d.extrano.filter(x=>x.w===w).length]);
      agregar('extrano',titulo,()=>[h('h2',null,titulo),cifra(d.extrano.length,'vez','veces',d.mas.includes('extrano')),
        h('dl',{class:'resumen-reparto'},personas.filter(([,valor])=>valor).map(([nombre,valor])=>
          h('div',null,h('dt',null,nombre),h('dd',null,n(valor)),
            h('span',{style:'--parte:'+valor/d.extrano.length,'aria-hidden':'true'}))))
      ]);
    }
    const cierre='Gracias por otro año juntos';
    agregar('cierre',cierre,()=>[h('h2',null,cierre),h('p',null,'Qué bonito compartir la vida contigo.'),
      totales.length?h('dl',{class:'resumen-totales'},totales.map(([valor,label])=>
        h('div',null,h('dt',null,label),h('dd',null,n(valor))))):null]);
    return filas;
  }

  function ocultar(){
    if(!historia)return;
    vigilarCandado.disconnect();
    historia.close();historia.remove();historia=null;
    if(!locked()&&origen?.isConnected)origen.focus({preventScroll:true});
  }
  function cerrar(){
    ocultar();
    NAV_HISTORY.close(id,locked());
  }
  function abrir(recordar=true){
    const actual=temporada();
    if(!actual||locked()||historia||!entrada?.isConnected||entrada.matches('.tab-off'))return;
    const {anio}=actual, fotos=fotosDelAnio(anio), slides=laminas(anio,fotos), vistas=new Map(), mejor=portada(fotos);
    const fondo=h('div',{class:'resumen-fondo','aria-hidden':'true'},mejor?[deGaleria(mejor),deGaleria(mejor)]:null);
    const progreso=h('div',{class:'resumen-progreso','aria-hidden':'true'},slides.map(()=>h('span')));
    const escenario=h('div',{class:'resumen-escenario',role:'region'});
    const posicion=h('p',{class:'resumen-posicion',role:'status'});
    const anterior=h('button',{type:'button',class:'resumen-control',onclick:()=>mover(-1)});
    const siguiente=h('button',{type:'button',class:'resumen-control resumen-siguiente',onclick:()=>mover(1)});
    const fin=h('button',{type:'button',class:'resumen-control',autofocus:true,onclick:cerrar});
    buttonIcon(anterior,'atras','Anterior');
    buttonIcon(siguiente,'atras','Siguiente');
    buttonIcon(fin,'x','Cerrar');
    let indice=0, dedo;
    function preparar(i){
      if(!slides[i]||vistas.has(i))return;
      const slide=slides[i];
      vistas.set(i,h('article',{class:'resumen-lamina resumen-'+slide.tipo},slide.pintar()));
    }
    function mostrar(){
      preparar(indice);
      escenario.replaceChildren(vistas.get(indice));
      escenario.setAttribute('aria-label',slides[indice].titulo);
      escenario.scrollTop=0;
      historia.classList.toggle('en-portada',indice===0);
      preparar(indice+1);
      [...progreso.children].forEach((barra,i)=>{
        barra.classList.toggle('paso',i<indice);
        barra.classList.toggle('actual',i===indice);
      });
      posicion.textContent=(indice+1)+' de '+slides.length;
      anterior.setAttribute('aria-disabled',String(indice===0));
      siguiente.setAttribute('aria-disabled',String(indice===slides.length-1));
    }
    function mover(paso){
      const i=indice+paso;
      if(i<0||i>=slides.length||locked())return;
      indice=i;mostrar();
    }
    escenario.addEventListener('click',e=>{
      const rect=escenario.getBoundingClientRect();
      mover(e.clientX<rect.left+rect.width/2?-1:1);
    });
    escenario.addEventListener('touchstart',e=>{
      dedo=e.touches.length===1?e.touches[0]:null;
    },{passive:true});
    escenario.addEventListener('touchcancel',()=>{dedo=null},{passive:true});
    escenario.addEventListener('touchend',e=>{
      const inicio=dedo;dedo=null;
      if(!inicio||e.touches.length)return;
      const fin=[...e.changedTouches].find(t=>t.identifier===inicio.identifier);
      if(!fin)return;
      const x=fin.clientX-inicio.clientX, y=fin.clientY-inicio.clientY;
      if(Math.abs(x)<40||Math.abs(x)<=Math.abs(y)*1.4)return;
      if(e.cancelable)e.preventDefault();
      mover(x<0?1:-1);
    },{passive:false});
    historia=h('dialog',{id,class:'resumen-historia','aria-label':'Nuestro '+anio,
      oncancel:e=>{e.preventDefault();cerrar()},
      onkeydown:e=>{
        if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
        e.preventDefault();mover(e.key==='ArrowLeft'?-1:1);
      }},
      fondo,h('header',null,progreso,fin),escenario,
      h('footer',null,anterior,posicion,siguiente));
    origen=entrada.querySelector('button');
    document.body.append(historia);
    vigilarCandado=new MutationObserver(()=>{if(locked())cerrar()});
    vigilarCandado.observe(document.body,{attributes:true,attributeFilter:['class']});
    historia.showModal();
    if(recordar)NAV_HISTORY.open(id);
    mostrar();
  }
  NAV_HISTORY.overlay(id,()=>abrir(false),ocultar);

  function actualizar(){
    const actual=temporada();
    if(!actual){
      if(historia)cerrar();
      entrada?.remove();entrada=nota=fotoEntrada=anioEntrada=null;
      return;
    }
    if(anioEntrada!==actual.anio){
      if(historia)cerrar();
      entrada?.remove();
      nota=h('p',null,C.ella+' la verá desde el 26 de diciembre');
      const titular=h('div',{class:'resumen-entrada-texto'},h('h2',null,'Nuestro '+actual.anio),
        nota,
        h('button',{type:'button',class:'resumen-ver','aria-haspopup':'dialog',onclick:()=>abrir()},'Ver nuestro año'));
      entrada=h('section',{class:'resumen-entrada','data-tab':'inicio'},titular);
      entrada.classList.toggle('tab-off',accesos.classList.contains('tab-off'));
      accesos.after(entrada);
      anioEntrada=actual.anio;fotoEntrada=null;
    }
    nota.hidden=!actual.anticipado;
    if(locked())return;
    const mejor=portada(fotosDelAnio(actual.anio)), nueva=mejor?.id;
    if(fotoEntrada===nueva)return;
    entrada.querySelector('.resumen-foto')?.remove();
    if(mejor)entrada.prepend(deGaleria(mejor));
    fotoEntrada=nueva;
  }
  actualizar();
  everyVis(actualizar,30e3);
  ['viewerchange','indice-fotos','unlocked'].forEach(evento=>window.addEventListener(evento,actualizar));
})();
