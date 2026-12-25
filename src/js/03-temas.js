// quién mira (la única regla): global para que la usen boot(), el arranque y el respaldo automático
const VIEWER=()=>{if(PV_MODE)return 'ella';if(EDIT)return 'yo';try{if(localStorage.getItem('yo-soy')==='yo'||localStorage.getItem('gh-token'))return 'yo'}catch(e){}return 'ella'};
// Cada quien tiene su color: Océano para Jon y Uva para Ale (el de siempre en :root).
if(VIEWER()==='yo')document.documentElement.dataset.tema='oceano';
const colorTema=n=>getComputedStyle(document.documentElement).getPropertyValue('--'+n).trim();
/* ====== Barra del sistema y tamaño de letra ====== */
if(!PV_MODE)try{
  const A=window.AndroidApp;
  if(A?.setEdge){
    A.setEdge(colorTema('fondo-pie'),false,false); // la barra de abajo sigue el final del degradado
    const i=+A.statusInset()||0;
    if(i>0)document.documentElement.style.setProperty('--sat',i+'px');
  }
}catch(e){}
function guardarTamanoLetra(tamano){
  if(PV_MODE||!Object.prototype.hasOwnProperty.call(tamanosLetra,tamano))return;
  tamanoLetra=tamano;
  aplicarTamanoLetra(tamano);
  try{localStorage.setItem('tamano-letra',tamano)}catch(e){}
  window.dispatchEvent(new Event('resize'));
}
// nombre visible de una versión de la app (1.0.0.N; las viejas como vNN). Global: lo usan la tarjeta de versiones y el editor
function VER_NAME(vc, vn){return vc==='old'?'muy vieja':vn||(vc==='web'?'navegador (sin app)':'v'+vc)}
