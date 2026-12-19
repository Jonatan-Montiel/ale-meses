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
  try{
    const guardadas=JSON.parse(LS.get(clave));
    if(guardadas&&typeof guardadas==='object'&&!Array.isArray(guardadas))preferencias=guardadas;
  }catch(e){}
  // Encuadres guardados antes de quitar ese ajuste: se siguen respetando.
  const marco=Array.isArray(preferencias.encuadres)?preferencias.encuadres.filter(m=>m&&
    ['yo','ella'].includes(m.persona)&&typeof m.id==='string'&&
    [m.x,m.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100)).slice(0,60):[];
  let activo=false, indiceListo=!GAL.ready, solicitud, mostrada, cuadro=0;
  const textos=[...hero.querySelectorAll(':scope > :is(.couple,.together,.since)')];
  const lienzo=h('canvas',{width:24,height:32});
  const limitar=(v,max)=>Math.max(0,Math.min(max,v));
  const guardar=()=>{if(!PV_MODE&&!document.body.classList.contains('locked'))LS.set(clave,JSON.stringify(preferencias))};
  const encuadre=id=>marco.find(m=>m.id===id&&m.persona===VIEWER())||{x:50,y:35};
  const posicion=(img,{x,y})=>{img.style.objectPosition=x+'% '+y+'%'};
  function recorte(img){
    const caja=capa.getBoundingClientRect(), {width,height}=caja;
    const escala=Math.max(width/img.naturalWidth,height/img.naturalHeight);
    return {caja,escala,dx:Math.max(0,img.naturalWidth*escala-width),dy:Math.max(0,img.naturalHeight*escala-height)};
  }
  const lineal=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  function posicionar(img,pos){
    posicion(img,pos);
    const {caja,escala,dx,dy}=recorte(img);
    if(!caja.width||!caja.height)return;
    const {width:w,height:a}=lienzo;
    const zonas=textos.map(el=>{
      const r=el.getBoundingClientRect();
      return [limitar((r.left-caja.left)/caja.width*w,w),limitar((r.top-caja.top)/caja.height*a,a),
        limitar((r.right-caja.left)/caja.width*w,w),limitar((r.bottom-caja.top)/caja.height*a,a)];
    }).filter(([x,y,d,b])=>d>x&&b>y);
    if(!zonas.length)return;
    capa.style.setProperty('--portada-inicio-texto',Math.min(...zonas.map(z=>z[1]))/a*100+'%');
    capa.style.setProperty('--portada-fin-texto',Math.max(...zonas.map(z=>z[3]))/a*100+'%');
    capa.style.removeProperty('--portada-opacidad');
    try{
      const ctx=lienzo.getContext('2d',{willReadFrequently:true});
      ctx.clearRect(0,0,w,a);
      ctx.drawImage(img,dx*pos.x/100/escala,dy*pos.y/100/escala,caja.width/escala,caja.height/escala,0,0,w,a);
      const {data}=ctx.getImageData(0,0,w,a);
      const muestras=zonas.map(([x,y,d,b])=>{
        const pixeles=[];
        for(let j=Math.floor(y);j<Math.ceil(b);j++)for(let i=Math.floor(x);i<Math.ceil(d);i++){
          const k=4*(j*w+i);
          // Una foto transparente puede dejar ver un fondo claro.
          const alfa=data[k+3]/255;
          pixeles.push([0,1,2].map(c=>1-alfa+alfa*data[k+c]/255));
        }
        return pixeles;
      });
      let min=25,max=62;
      // Busca el velo mínimo para 4.5:1 con blanco, en el percentil 98 de cada texto.
      while(min<max){
        const medio=Math.floor((min+max)/2), luz=1-medio/100;
        const legible=muestras.every(pixeles=>pixeles.filter(([r,g,b])=>
          .2126*lineal(r*luz)+.7152*lineal(g*luz)+.0722*lineal(b*luz)>1.05/4.5-.05
        ).length<=Math.floor(pixeles.length*.02));
        if(legible)max=medio;else min=medio+1;
      }
      capa.style.setProperty('--portada-opacidad',min+'%');
    }catch(e){lienzo.width=w}
  }
  function actualizarEncuadre(){
    const img=capa.lastElementChild;
    if(activo&&img&&mostrada)posicionar(img,encuadre(mostrada.id));
  }
  function programarEncuadre(){
    if(!cuadro)cuadro=requestAnimationFrame(()=>{cuadro=0;actualizarEncuadre()});
  }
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
    const foto=preferida==='sin'?null:preferida&&preferida!=='dia'?lista.find(it=>it.id===preferida)||delDia(lista):delDia(lista);
    cambiar.hidden=!lista.length;
    if(!foto){
      solicitud=null;
      quitarFoto();
      return;
    }
    if(mostrada&&!lista.some(it=>it.id===mostrada.id))quitarFoto();
    if(mostrada?.id===foto.id&&mostrada.src===foto.src){solicitud=null;actualizarEncuadre();return}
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
      posicionar(img,encuadre(elegida.id));
      capa.replaceChildren(img);
      mostrada={id:elegida.id,src:GAL.items.find(it=>it.id===elegida.id)?.src};
      hero.classList.add('con-foto');
      capa.classList.add('lista');
    }catch(e){
      if(solicitud===actual)quitarFoto();
    }finally{
      actual.pendiente=false;
      actual.src=GAL.items.find(it=>it.id===actual.id)?.src;
    }
  }
  function elegir(valor){
    preferencias={...preferencias,[VIEWER()]:valor};
    guardar();
    if(!mostrada&&solicitud&&!solicitud.pendiente)solicitud=null;
    pintar(true);
  }
  function abrirFotos(){
    const actual=mostrada?.id, rejilla=h('div',{class:'portada-fotos'});
    const cerrar=hojaLocal('portadaFotos','Elige la foto de portada',rejilla);
    const lista=GAL.items.filter(it=>it.id&&!esVideoMomento(it));
    lista.forEach((it,i)=>{
      const img=h('img',{alt:'',decoding:'async'});
      const estado=h('span',{role:'status'});
      let cargando=false, cargada=false;
      const cargar=async reintentar=>{
        if(cargando||cargada)return;
        cargando=true;
        estado.textContent='Cargando…';
        try{
          const src=await fuenteFotoGaleria(it,reintentar);
          if(!src)throw new Error();
          img.src=src;
          await img.decode();
          cargada=true;
          estado.remove();
        }catch(e){
          img.removeAttribute('src');
          estado.textContent='No cargó. Toca para reintentar';
        }finally{cargando=false}
      };
      const boton=h('button',{type:'button','aria-label':'Elegir foto '+(i+1),'aria-pressed':String(it.id===actual),
        onclick:()=>{if(!cargada){cargar(true);return}elegir(it.id);cerrar()}},img,estado);
      rejilla.append(boton);
      alAcercarseFoto(boton,()=>cargar());
    });
  }
  const cambiar=h('button',{type:'button',hidden:true,'aria-label':'Elegir foto de portada',
    'aria-haspopup':'dialog',html:icoSVG('galeria',18),onclick:abrirFotos});
  const control=h('div',{class:'portada-control'},cambiar);
  hero.append(capa,control);
  const medidas=new ResizeObserver(actualizarEncuadre);
  [capa,...textos].forEach(el=>medidas.observe(el));
  window.addEventListener('resize',programarEncuadre);
  for(const evento of ['indice-fotos','foto-lista','viewerchange','online','offline']){
    window.addEventListener(evento,()=>{
      if(evento==='online'&&solicitud&&!mostrada)solicitud=null;
      pintar();
    });
  }
  onSectionActive('inicio',visible=>{
    activo=visible;
    if(visible)pintar();
    else solicitud=null;
  });
  GAL.ready?.then(()=>{indiceListo=true;pintar()});
  pollVisible(pintar,5*60*1000);
});
