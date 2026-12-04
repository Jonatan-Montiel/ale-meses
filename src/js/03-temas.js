/* ====== Temas ====== */
const TEMAS=[
  ['auto','Automático'],['propio','Tu color'],
  ['vino','Vino'],['noche','Noche estrellada'],['atardecer','Atardecer'],
  ['oceano','Océano'],['bosque','Bosque'],['galaxia','Galaxia'],
  ['pastel','Rosa pastel'],['minimal','Minimalista'],['lavanda','Lavanda'],
  ['durazno','Durazno'],['oceano-claro','Océano claro'],['bosque-claro','Bosque claro']
];
const BAR={
  vino:['#5a1430','#1e0610',false], noche:['#141a3a','#070a1c',false],
  atardecer:['#a8475f','#2b0f33',false], pastel:['#fde3ea','#f8d3df',true],
  minimal:['#faf8f7','#faf8f7',true], oceano:['#0e3349','#04141f',false],
  bosque:['#173323','#08140d',false], galaxia:['#24123f','#0b0516',false],
  lavanda:['#e6dcff','#dccffb',true], durazno:['#ffe3cc','#ffc9a8',true],
  'oceano-claro':['#deedf0','#deedf0',true], 'bosque-claro':['#e0eddf','#e0eddf',true]
};
let temaGuardado=temaMotor.leer(), temaBorrador=null, temaNoche=false;
let temaActivo, temaPintado, temaCambioTimer;
const temaSinMovimiento=matchMedia('(prefers-reduced-motion: reduce)');
function applyTema(animar=true,soloCambio=false){
  const estado=temaBorrador||temaGuardado;
  temaActivo=estado.t;
  const t=temaNoche&&!temaBorrador&&!estado.par&&!estado.hora&&temaActivo!=='auto'&&temaActivo!=='propio'
    ?'noche':temaMotor.resolver(estado);
  const vinoNoche=t==='vino'&&temaActivo!=='auto'&&!estado.hora&&document.body.classList.contains('night');
  const firma=t==='propio'?t+estado.c+temaMotor.esClaro(t,estado):t+vinoNoche;
  if(soloCambio&&firma===temaPintado)return;
  const html=document.documentElement;
  if(animar&&firma!==temaPintado&&!html.classList.contains('lite')&&!temaSinMovimiento.matches){
    html.classList.add('tema-cambio');
    clearTimeout(temaCambioTimer);
    temaCambioTimer=setTimeout(()=>html.classList.remove('tema-cambio'),400);
  }
  temaPintado=firma;
  const propio=temaMotor.aplicar(document.body,estado,t);
  const [meta,barra,claro]=propio?[propio.barra,propio.barra,temaMotor.esClaro(t,estado)]
    :vinoNoche?['#3a1f5c','#0c0514',false]:BAR[t];
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=meta;
  try{
    const A=window.AndroidApp;
    if(A?.setEdge){
      A.setEdge(barra,claro,claro);
      const i=+A.statusInset()||0;
      if(i>0)html.style.setProperty('--sat',i+'px');
    }
  }catch(e){}
}
function guardarTamanoLetra(tamano){
  if(PV_MODE||!Object.prototype.hasOwnProperty.call(tamanosLetra,tamano))return;
  tamanoLetra=tamano;
  aplicarTamanoLetra(tamano);
  try{localStorage.setItem('tamano-letra',tamano)}catch(e){}
  window.dispatchEvent(new Event('resize'));
}
function guardarTema(estado){
  temaGuardado=estado;
  temaNoche=false;
  if(!PV_MODE)try{
    localStorage.setItem('tema',estado.t);
    localStorage.setItem('tema-hora',estado.hora?'1':'0');
    localStorage.setItem('tema-par',estado.par?'1':'0');
    localStorage.setItem('tema-color',estado.c);
  }catch(e){}
  applyTema();
}
temaMotor.sistema.addEventListener('change',()=>applyTema());
applyTema(false);
const revisarTemaHora=()=>{
  if((temaBorrador||temaGuardado).hora)applyTema(false,true);
};
setInterval(revisarTemaHora,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisarTemaHora()});
// nombre visible de una versión de la app (1.0.0.N; las viejas como vNN). Global: lo usan la tarjeta de versiones y el editor
function VER_NAME(vc, vn){return vc==='old'?'muy vieja':vn||(vc==='web'?'navegador (sin app)':'v'+vc)}
// quién mira (la única regla): global para que la usen boot(), el arranque y el respaldo automático
const VIEWER=()=>{if(PV_MODE)return 'ella';if(EDIT)return 'yo';try{if(localStorage.getItem('yo-soy')==='yo'||localStorage.getItem('gh-token'))return 'yo'}catch(e){}return 'ella'};
