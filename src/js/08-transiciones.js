/* Las animaciones son visuales. El estado y la navegación se actualizan en el acto. */
const menosMovimiento=matchMedia('(prefers-reduced-motion: reduce)');
const puedeAnimar=()=>!menosMovimiento.matches&&!document.hidden&&
  !document.documentElement.classList.contains('lite')&&!document.body.classList.contains('locked');

function origenFoto(img){
  if(!img?.isConnected||!img.naturalWidth||getComputedStyle(img).visibility!=='visible')return;
  const r=img.getBoundingClientRect();
  const visible=(inicio,fin,min,max)=>Math.min(fin,max)-Math.max(inicio,min)>=(fin-inicio)*.65;
  if(!r.width||!r.height||!visible(r.left,r.right,0,innerWidth)||!visible(r.top,r.bottom,0,innerHeight))return;
  for(let el=img.parentElement;el&&el!==document.body;el=el.parentElement){
    const css=getComputedStyle(el);
    if(css.overflowX==='visible'&&css.overflowY==='visible')continue;
    const borde=el.getBoundingClientRect();
    if(css.overflowX!=='visible'&&!visible(r.left,r.right,borde.left,borde.right)||
       css.overflowY!=='visible'&&!visible(r.top,r.bottom,borde.top,borde.bottom))return;
  }
  return {left:r.left,top:r.top,width:r.width,height:r.height,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight};
}

function transicionVisor(visor,escena){
  let fundido, vuelo;
  function limpiar(){
    fundido?.cancel();
    vuelo?.cancel();
    visor.classList.remove('saliendo');
  }
  function animar(img,origen,salida=false){
    limpiar();
    if(!puedeAnimar())return;
    const duracion=salida?180:220;
    const opciones={duration:duracion,easing:'ease-out',fill:salida?'forwards':'none'};
    if(origen&&img){
      const {naturalWidth,naturalHeight}=img.naturalWidth?img:origen;
      const r=img.getBoundingClientRect(), marco=escena.getBoundingClientRect();
      // object-fit: contain deja márgenes. La escala se mide sobre la foto pintada.
      const k=Math.min(r.width/naturalWidth,r.height/naturalHeight);
      if(k&&marco.width&&marco.height){
        const sx=origen.width/(naturalWidth*k), sy=origen.height/(naturalHeight*k);
        const zoom=escena.currentCSSZoom||parseFloat(getComputedStyle(visor).zoom)||1;
        const centroX=marco.left+marco.width/2, centroY=marco.top+marco.height/2;
        const fotoX=r.left+r.width/2-centroX, fotoY=r.top+r.height/2-centroY;
        const dx=(origen.left+origen.width/2-centroX-fotoX*sx)/zoom;
        const dy=(origen.top+origen.height/2-centroY-fotoY*sy)/zoom;
        const invertido={transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`};
        const normal={transform:'none'};
        vuelo=escena.animate(salida?[normal,invertido]:[invertido,normal],opciones);
      }
    }
    if(salida)visor.classList.add('saliendo');
    const opacidad=vuelo?.playState==='running' ? .35 : 0;
    fundido=visor.animate(salida?[{opacity:1},{opacity:0}]:[{opacity:opacidad},{opacity:1}],opciones);
    return fundido;
  }
  return {animar,limpiar};
}
