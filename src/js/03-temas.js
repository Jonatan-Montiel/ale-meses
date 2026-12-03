/* ====== Temas ====== */
const sistemaOscuro=matchMedia('(prefers-color-scheme: dark)');
let temaActivo;
const TEMAS=[['auto','Automático',null,'linear-gradient(90deg,var(--superficie) 50%,var(--acento-fondo) 50%)','var(--borde)'],['vino','Vino','#5a1430','radial-gradient(circle at 50% 0,#7a1d40,#2a0a18)','rgba(255,255,255,.18)'],
  ['noche','Noche estrellada','#141a3a','radial-gradient(circle at 50% 0,#2b2f6b,#070a1c)','rgba(207,200,255,.3)'],
  ['atardecer','Atardecer','#a8475f','linear-gradient(180deg,#a8475f,#8a3560,#5a2358)','rgba(255,255,255,.35)'],
  ['pastel','Rosa pastel','#fde3ea','linear-gradient(180deg,#fff6f0,#f8d3df)','#fff'],
  ['minimal','Minimalista','#faf8f7','#faf8f7','#fff'],
  ['oceano','Océano','#0e3349','radial-gradient(circle at 50% 0,#1d5f7a,#04141f)','rgba(191,233,255,.3)'],
  ['bosque','Bosque','#173323','radial-gradient(circle at 50% 0,#2f5a3f,#08140d)','rgba(205,232,200,.3)'],
  ['galaxia','Galaxia','#24123f','radial-gradient(circle at 50% 0,#4b2a7a,#0b0516)','rgba(226,200,255,.3)'],
  ['lavanda','Lavanda','#e6dcff','linear-gradient(180deg,#f7f2ff,#dccffb)','#fff'],
  ['durazno','Durazno','#ffe3cc','linear-gradient(180deg,#fff6ee,#ffc9a8)','#fff']];
function applyTema(t){
  temaActivo=t;
  document.body.toggleAttribute('data-tema-auto',t==='auto');
  if(t==='auto')t=sistemaOscuro.matches?'vino':'minimal';
  if(!TEMAS.some(x=>x[0]===t))t='vino';
  if(t==='vino')delete document.body.dataset.t; else document.body.dataset.t=t;
  document.body.classList.toggle('light',['pastel','minimal','lavanda','durazno'].includes(t));
  const m=document.querySelector('meta[name=theme-color]'); if(m)m.content=TEMAS.find(x=>x[0]===t)[2];
  // en la app: barra de arriba y de abajo del mismo color que el tema
  const BAR={vino:['#5e1532','#1e0610',0,0],noche:['#232860','#070a1c',0,0],atardecer:['#a8475f','#2b0f33',0,0],pastel:['#fff6f0','#f8d3df',1,1],minimal:['#faf8f7','#faf8f7',1,1],oceano:['#174e66','#04141f',0,0],bosque:['#274c35','#08140d',0,0],galaxia:['#3e2266','#0b0516',0,0],lavanda:['#f7f2ff','#dccffb',1,1],durazno:['#fff6ee','#ffc9a8',1,1]}[t];
  if(t==='vino'&&temaActivo!=='auto'&&document.body.classList.contains('night')){BAR[0]='#3a1f5c';BAR[1]='#0c0514';if(m)m.content='#3a1f5c'}
  try{const A=window.AndroidApp;if(BAR&&A&&A.setEdge){
    A.setEdge(BAR[1],!!BAR[2],!!BAR[3]);const i=+A.statusInset()||0;if(i>0)document.documentElement.style.setProperty('--sat',i+'px')
  }}catch(e){}
}
sistemaOscuro.addEventListener('change',()=>{if(temaActivo==='auto')applyTema('auto')});
try{applyTema(localStorage.getItem('tema')||'vino')}catch(e){}
// nombre visible de una versión de la app (1.0.0.N; las viejas como vNN). Global: lo usan la tarjeta de versiones y el editor
function VER_NAME(vc, vn){return vc==='old'?'muy vieja':vn||(vc==='web'?'navegador (sin app)':'v'+vc)}
// quién mira (la única regla): global para que la usen boot(), el arranque y el respaldo automático
const VIEWER=()=>{if(PV_MODE)return 'ella';if(EDIT)return 'yo';try{if(localStorage.getItem('yo-soy')==='yo'||localStorage.getItem('gh-token'))return 'yo'}catch(e){}return 'ella'};
