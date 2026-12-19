/* Inicio y ambiente según la hora de Ciudad de México. */
const tramoDelDia=m=>m<330?'noche':m<420?'amanecer':m<1020?'dia':m<1170?'atardecer':'noche';

{
  const fondo=h('div',{class:'fondo-hora','aria-hidden':'true'});
  document.body.prepend(fondo);
  let cambio;
  function pintarHora(){
    const hora=MXD(), tramo=tramoDelDia(hora.getHours()*60+hora.getMinutes());
    if(cambio?.tramo===tramo)return;
    cambio?.animacion.cancel();
    cambio=null;
    if(fondo.dataset.tramo===tramo)return;
    if(!fondo.dataset.tramo||!puedeAnimar()){
      fondo.dataset.tramo=tramo;
      return;
    }
    const animacion=fondo.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'});
    cambio={tramo,animacion};
    animacion.onfinish=()=>{
      fondo.dataset.tramo=tramo;
      animacion.cancel();
      cambio=null;
      if(puedeAnimar())fondo.animate([{opacity:0},{opacity:1}],{duration:220});
    };
  }
  pintarHora();
  pollVisible(pintarHora,5*60*1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pintarHora()});
}

LAZY('inicio',()=>{
  const hero=document.getElementById('inicio'), clave='portada-foto';
  const capa=h('div',{class:'portada-foto','aria-hidden':'true'});
  let preferencias={};
  try{preferencias=JSON.parse(LS.get(clave))||{}}catch(e){}
  let activo=false, indiceListo=!GAL.ready, solicitud, mostrada, foto;
  const disponibles=()=>GAL.items.filter(it=>it.id&&!esVideoMomento(it))
    .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  function delDia(lista){
    if(!lista.length)return;
    const dia=Date.parse(DK(MXD()))/86400000;
    let semilla=0;
    for(const {id} of lista)for(const c of id+'\0')semilla=(Math.imul(31,semilla)+c.codePointAt(0))>>>0;
    return lista[(dia+semilla)%lista.length];
  }
  function quitarFoto(){
    capa.replaceChildren();
    capa.classList.remove('lista');
    hero.classList.remove('con-foto');
    mostrada=null;
  }
  async function pintar(reintentar=false){
    if(!activo||!indiceListo)return;
    const lista=disponibles(), preferida=preferencias[VIEWER()];
    foto=preferida==='sin'?null:preferida&&preferida!=='dia'?lista.find(it=>it.id===preferida):delDia(lista);
    opciones.children[0].disabled=!lista.length||lista.length===1&&lista[0]===foto;
    opciones.children[1].disabled=!lista.length;
    cambiar.hidden=!lista.length;
    if(cambiar.hidden)cerrar();
    if(!foto){
      solicitud=null;
      quitarFoto();
      return;
    }
    if(mostrada&&!lista.some(it=>it.id===mostrada))quitarFoto();
    if(mostrada===foto.id&&capa.lastElementChild?.getAttribute('src')===foto.src)return;
    if(solicitud?.id===foto.id&&(solicitud.pendiente||solicitud.src===foto.src))return;
    const elegida=foto, actual={id:elegida.id,src:elegida.src,pendiente:true};
    solicitud=actual;
    const img=h('img',{alt:'',decoding:'async'});
    try{
      const src=await fuenteFotoGaleria(elegida,reintentar);
      if(!src||solicitud!==actual)throw new Error();
      img.src=src;
      await img.decode();
      if(solicitud!==actual)return;
      const anterior=capa.lastElementChild;
      if(anterior)capa.replaceChildren(anterior,img);else capa.append(img);
      mostrada=elegida.id;
      hero.classList.add('con-foto');
      capa.classList.add('lista');
      if(puedeAnimar()){
        const fundido=(anterior?img:capa).animate([{opacity:0},{opacity:1}],{duration:220});
        fundido.onfinish=()=>anterior?.remove();
      }else anterior?.remove();
    }catch(e){
      if(solicitud===actual)quitarFoto();
    }finally{
      actual.pendiente=false;
      actual.src=GAL.items.find(it=>it.id===actual.id)?.src;
    }
  }
  function cerrar(enfocar=false){
    if(opciones.hidden)return;
    opciones.hidden=true;
    cambiar.setAttribute('aria-expanded','false');
    if(enfocar)cambiar.focus({preventScroll:true});
  }
  function elegir(valor){
    preferencias={...preferencias,[VIEWER()]:valor};
    if(!PV_MODE)LS.set(clave,JSON.stringify(preferencias));
    cerrar(true);
    if(!mostrada&&solicitud&&!solicitud.pendiente)solicitud=null;
    pintar(true);
  }
  const cambiar=h('button',{type:'button',hidden:true,'aria-label':'Cambiar foto',
    'aria-controls':'portada-opciones','aria-expanded':'false',html:icoSVG('galeria',18),onclick:()=>{
      if(!opciones.hidden){cerrar();return}
      opciones.hidden=false;
      cambiar.setAttribute('aria-expanded','true');
      opciones.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    }});
  const opciones=h('div',{id:'portada-opciones',role:'group','aria-label':'Foto de portada',hidden:true},
    h('button',{type:'button',onclick:()=>{
      const lista=disponibles(), i=lista.findIndex(it=>it.id===foto?.id);
      if(lista.length)elegir(lista[(i+1)%lista.length].id);
    }},'Otra foto'),
    h('button',{type:'button',onclick:()=>elegir('dia')},'Foto del día'),
    h('button',{type:'button',onclick:()=>elegir('sin')},'Sin foto'));
  const control=h('div',{class:'portada-control',onkeydown:e=>{
    if(e.key==='Escape'&&!opciones.hidden){e.stopPropagation();cerrar(true)}
  }},cambiar,opciones);
  hero.append(capa,control);
  document.addEventListener('pointerdown',e=>{if(!control.contains(e.target))cerrar()});
  document.addEventListener('focusin',e=>{if(!control.contains(e.target))cerrar()});
  for(const evento of ['indice-fotos','foto-lista','viewerchange','online','offline']){
    window.addEventListener(evento,()=>{
      if(evento==='online'&&solicitud&&!mostrada)solicitud=null;
      pintar();
    });
  }
  onSectionActive('inicio',visible=>{
    activo=visible;
    if(visible)pintar();
    else{solicitud=null;cerrar()}
  });
  GAL.ready?.then(()=>{indiceListo=true;pintar()});
  pollVisible(pintar,5*60*1000);
});
