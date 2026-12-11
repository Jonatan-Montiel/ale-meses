/* ---- Juegos de una sola vez (rasca y gana, ruleta): se guardan y se sincronizan ---- */
const JUEGOS=(()=>{
  const LK='juegos-cache'; let st={}; try{st=JSON.parse(localStorage.getItem(LK)||'{}')||{}}catch(e){}
  const keyOf=n=>RK+'.'+String(n==='rasca'?(C.rr||0):(C.rq||0));
  const save=()=>{try{localStorage.setItem(LK,JSON.stringify(st))}catch(e){}};
  const get=n=>{const x=st[n];return x&&x.k===keyOf(n)?x:null};
  const subs=[];
  function mergeOne(n,a,b){
    if(!b)return a; if(!a)return b;
    if(n==='ruleta'&&a.k===b.k){const m={};[...(a.used||[]),...(b.used||[])].forEach(x=>{if(x&&x.opt&&(!m[x.opt]||x.at<m[x.opt].at))m[x.opt]=x});
      return Object.assign({},a,{u:Math.max(a.u||0,b.u||0),used:Object.values(m).sort((p,q)=>p.at-q.at)})}
    return (b.u||0)>(a.u||0)?b:a;
  }
  async function push(){ if(!GG.on)return; try{await GG.update('juegos.bin',r=>{r=r||{};['rasca','ruleta'].forEach(n=>{st[n]=mergeOne(n,st[n],r[n])});save();return st});GG.ok('juegos')}catch(e){GG.retry('juegos',push)} }
  async function refresh(){ if(!GG.on)return; try{const r=await GG.pull('juegos.bin')||{}; const before=JSON.stringify(st); ['rasca','ruleta'].forEach(n=>{st[n]=mergeOne(n,st[n],r[n])}); if(JSON.stringify(st)!==before){save();subs.forEach(f=>f())}}catch(e){} }
  function set(n,v){st[n]=Object.assign({k:keyOf(n),u:Date.now(),at:Date.now()},v);save();push()}
  setTimeout(refresh,300); document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  GG.pending('juegos.bin',push,1800);
  return {get,set,on:f=>subs.push(f)};
})();
/* ---- Avisos a Jon (notificación con ntfy) ---- */
const AV=C.avisos||{};
/* Tipo, etiqueta de Jon y secciones para envío. Las columnas opcionales conservan
   la etiqueta y las secciones de Ale cuando difieren.
   La última columna es el destino de la campana si difiere de la primera sección. */
const AV_CATALOGO=[
  ['cancion', 'Sube una canción', ['cancion']],
  ['chat', 'Te escribe en el chat', ['chat']],
  ['vale', 'Canjea un vale', ['vales']],
  ['nota', 'Te deja una notita en el buzón', ['buzon'], 'Te deja una notita'],
  ['ruleta', 'Gira la ruleta de citas', ['ruleta']],
  ['abrela', 'Abre una carta «Ábrela cuando…»', ['abrela']],
  ['abrazo', 'Te manda un abrazo (corazón presionado)', ['abrazo']],
  ['rasca', 'Raspa el rasca y gana', ['rasca']],
  ['plan', 'Agrega o cumple un plan', ['planes']],
  ['aprender', 'Agrega o aprende algo nuevo', ['aprender'], 'Cosas que aprender'],
  ['vernos', 'Pone la fecha para vernos', ['contador']],
  ['evento', 'Agrega algo a «Lo que viene»', ['viene']],
  ['foto', 'Sube fotos al carrusel', ['momentos', 'albumes', 'polaroid'], 'Sube fotos'],
  ['recuerdo', 'Guarda un recuerdo de algo que hicieron', ['momentos', 'albumes', 'diario', 'planes'], 'Guarda un recuerdo', ['momentos', 'albumes', 'diario'], 'planes'],
  ['sorpresa', 'Abre la sorpresa del mes', ['sorpresas']],
  ['capsula', 'Abre la cápsula del tiempo', ['capsula']],
  ['racha', 'Desbloquea un premio de su racha', ['racha']],
  ['insignia', 'Desbloquean una insignia', ['insignias']],
  ['probable', 'Vota en «¿Quién es más probable?»', ['probable']],
  ['botella', 'Encuentra tu mensaje en una botella', ['botella']],
  ['debo', 'Anota o paga algo en «Me debes…»', ['debo']],
  ['dibujo', 'Te manda un dibujito', ['pizarra']],
  ['fotoreto', 'Sube su foto del reto de la semana', ['fotoreto']],
  ['sello', 'Elige el sello de su día', ['sello']],
  ['fotocom', 'Comenta o le da like a una foto', ['momentos', 'albumes'], 'Comenta o le da a una foto'],
  ['detalle', 'Te deja un detalle (canción, reto, foto o antojo)', ['detalles']],
  ['termo', 'Te dice cuánto te extraña', ['termo']],
  ['animo', 'Dice cómo se siente', ['animo']],
  ['voz', 'Te manda un mensaje de voz', ['voz']],
  ['cartames', 'Abre la carta del mes', ['cartames']],
  ['comida', 'Gira la rueda de la comida', ['comida']],
  ['pregunta', 'Responde la pregunta del día', ['pregunta'], 'Contesta la pregunta del día'],
  ['deseo', 'Agrega algo a su lista de deseos', ['deseos'], 'Lista de deseos'],
  ['diario', 'Guarda un momento en el diario', ['diario']],
  ['reto', 'Cumplen el reto de la semana', ['reto'], 'Reto de la semana'],
  ['extrano', 'Te dice que te extraña', ['extrano']],
  ['receta', 'Agrega una receta', ['recetas']],
  ['adivina', 'Adivina una foto', ['adivina']],
  ['like', 'Le da like a tus notitas o audios', ['buzon', 'voz'], 'Le da like a lo tuyo', ['buzon'], 'voz'],
  ['cumple', 'Abre su carta de cumpleaños', null, null, null, 'cumple'],
  ['especial', 'Fechas especiales (San Valentín, aniversario)', ['sanvalentin', 'aniversario']],
  ['parajon', 'Te deja algo en «Para ti» (vales, cartas, rasca…)', ['vales', 'rasca', 'carta', 'cartames', 'abrela', 'razones', 'galleta', 'sorpresas', 'capsula'], 'Usa lo que le dejas en «Para ti»', null, 'parajon'],
  ['peli', 'Agrega, ve o califica una peli o serie', ['pelis'], 'Pelis y series'],
  ['secreto', 'Encuentra el mensaje secreto', null, null, null, 'final'],
  ['noches', 'Te da las buenas noches', ['noches'], 'Te manda las buenas noches'],
  ['tregua', 'Usa el botón de tregua', ['tregua']],
  ['lista', 'Agrega algo a la lista', ['lista'], 'Agrega algo a «Nuestra lista»'],
  ['bingo', 'Marca una cita del bingo', ['bingo'], 'Marca algo en el bingo de citas'],
  ['historia', 'Agrega un momento a nuestra historia', ['historia'], 'Agrega un momento a «Nuestra historia»'],
  ['entrada', 'Entra a la app (cada vez que entra)', null, 'Entra a la app', null, 'inicio'],
  ['juntos', 'Carta para abrir juntos', ['juntos']],
  ['promesa', 'Nuestras promesas', ['promesa']],
  ['pense', 'Pensé en ti hoy', ['pense']],
  ['profunda', 'Pregunta profunda de la semana', ['profunda']],
  ['cuentas', 'Nuestras cuentas', ['cuentas']],
  ['bebes', 'Nombres para bebé', ['bebes']],
  ['zumbido', null, ['buzon'], 'Te manda un zumbido']
];
const AV_ROMANTICOS=AV_CATALOGO.filter(([tipo])=>['juntos','promesa','pense','profunda','cuentas','bebes'].includes(tipo))
  .map(([tipo,etiqueta])=>[tipo,etiqueta]);
const AV_TITULOS_ROMANTICOS=Object.fromEntries(AV_ROMANTICOS);
const AV_TIPOS=window.AV_TIPOS=AV_CATALOGO.filter(([,etiqueta])=>etiqueta).map(([tipo,etiqueta])=>[tipo,etiqueta]);
/* El orden de Ale también se usa para los candados y los avisos recibidos. */
const AV_ORDEN_ELLA=[
  'entrada', 'cancion', 'chat', 'nota', 'voz', 'like', 'extrano', 'pregunta', 'animo',
  'diario', 'plan', 'aprender', 'peli', 'evento', 'deseo', 'receta', 'reto', 'insignia',
  'probable', 'botella', 'debo', 'dibujo', 'fotoreto', 'sello', 'fotocom', 'detalle', 'termo',
  'foto', 'recuerdo', 'parajon', 'zumbido', 'noches', 'tregua', 'lista', 'bingo', 'historia',
  ...AV_ROMANTICOS.map(([tipo])=>tipo)
];
const AV_POR_TIPO=new Map(AV_CATALOGO.map(fila=>[fila[0],fila]));
const TIPOS_AVISO=AV_ORDEN_ELLA.map(tipo=>{const [,jon,,ella]=AV_POR_TIPO.get(tipo);return [tipo,ella??jon]});
const AV_SEC=window.AV_SEC=Object.fromEntries(AV_CATALOGO.filter(([, ,secciones])=>secciones)
  .map(([tipo,,secciones])=>[tipo,secciones]));
const seccionesAvisosAle=tipo=>AV_POR_TIPO.get(tipo)?.[4]??AV_SEC[tipo];
const seccionAviso=tipo=>AV_POR_TIPO.get(tipo)?.[5]??AV_SEC[tipo]?.[0];
const AV_ETIQUETAS=new Map([...AV_TIPOS,...TIPOS_AVISO]);
const AV_OFF_DEF=window.AV_OFF_DEF={};
const avOn=t=>{const off=Object.assign({},AV_OFF_DEF,(AV.off||{}));if(t==='nota'&&AV.notas===false)return false;return !off[t]};
const AV_VE=window.AV_VE=(t,w)=>{const ids=AV_SEC[t];if(!ids)return true;const O=(C.ocultas&&typeof C.ocultas==='object')?C.ocultas:{};
  return ids.some(id=>O[id]!=='dos'&&(w!=='ella'||O[id]!=='ella'))};
const AV_LAST={};
const ACT_Q=window.ACT_Q=[];
function ACT_LOG(t,k,w){if(k==='secreto'&&w!=='ella')return;try{window.ACT_PUT?ACT_PUT(t,k,w):ACT_Q.push([t,k,w])}catch(e){}}
/* ntfy: si la app del que recibe ya sabe descifrar (v26+), el aviso viaja cifrado con la llave */
/* link para bajar la app: dentro de la app de Android tiene que ser de otro sitio (GitHub) para que se abra en el navegador y se descargue;
   un link de la misma página se quedaba cargando dentro de la app y no pasaba nada */
function APK_URL(w){const f=w==='yo'?'nuestro-lugar-jon.apk':'nuestro-lugar.apk';
  return window.AndroidApp?'https://github.com/Jonatan-Montiel/ale-meses/releases/download/apk/'+f:location.origin+location.pathname.replace(/[^/]*$/,'')+'dl/'+f}
function NTFY_ENC(w){try{const L=JSON.parse(localStorage.getItem('versiones-cache')||'[]');const x=L.find(y=>y.id===w&&!y.x);return !!x&&(+String(x.v).replace(/\D/g,'')||0)>=26}catch(e){return false}}
const NTFY_SERVER='https://ntfy.sh/';
function NTFY(o,{pruebaPropia=false,signal,programar}={}){if(PV_MODE)return Promise.resolve({ok:false});o=Object.assign({},o);o.topic=String(o.topic||'').trim();if(!o.topic)return Promise.resolve({ok:false});
  const go=b=>{
    if(programar){const delay=programar();if(delay)b.delay=delay}
    return fetch(NTFY_SERVER,{method:'POST',body:JSON.stringify(b),signal});
  };
  const gen=()=>{const g={topic:o.topic,title:'💗 Nuestro lugar',message:'Tienes algo nuevo en Nuestro lugar 💌',priority:o.priority||4};if(o.delay)g.delay=o.delay;try{g.click=location.origin+location.pathname}catch(e){}return go(g)};
  let av={};try{av=AV||{}}catch(e){}
  const who=o.topic===String(av.ntfy||'').trim()?'yo':o.topic===String(av.ntfyElla||'').trim()?'ella':null;
  /* si la app que recibe no sabe descifrar (< v26 o se desconoce) NO viaja el texto: solo un aviso genérico.
     o.claro=true es solo para avisos del sistema sin contenido personal (p. ej. «actualiza la app», pruebas del editor) */
  if(pruebaPropia&&(VIEWER()!=='yo'||who!=='yo'||o.topic===String(av.ntfyElla||'').trim()))return Promise.resolve({ok:false});
  if(!pruebaPropia&&(!who||!NTFY_ENC(who))){
    if(o.claro){delete o.claro;return go(o)}
    return gen()}
  let ir='';try{ir=new URL(o.click||'').searchParams.get('ir')||''}catch(e){}
  const contenido={t:o.title||'',m:o.message||'',ir};
  if(pruebaPropia)contenido.prueba=true;
  return encBuf(new TextEncoder().encode(JSON.stringify(contenido))).then(b=>{let x='';b.forEach(c=>x+=String.fromCharCode(c));
    const e={topic:o.topic,title:'Nuestro lugar',message:'nl1:'+btoa(x),priority:o.priority||4};if(o.delay)e.delay=o.delay;return go(e)},err=>{if(pruebaPropia)throw err;if(o.claro){delete o.claro;return go(o)}return gen()})}
window.NTFY=NTFY;
/* Jon puede pausar los avisos que le llegan a Ale (solo en su dispositivo) */
const MUTE_E={get(){
  let u=0;
  try{u=+localStorage.getItem('mute-ella')||0}catch(e){}
  if(u&&u<=Date.now()){
    if(!PV_MODE&&VIEWER()==='yo')try{
      localStorage.removeItem('mute-ella');
      queueMicrotask(()=>window.dispatchEvent(new Event('muteElla')));
    }catch(e){}
    u=0;
  }
  return u;
},
  on(){return !!this.get()},
  set(u){if(PV_MODE||VIEWER()!=='yo')return;try{u?localStorage.setItem('mute-ella',String(u)):localStorage.removeItem('mute-ella')}catch(e){}
    try{if(window.AndroidApp?.setOther&&!AndroidApp.setLocks)AndroidApp.setOther(u?'':(AV.ntfyElla||''),C.yo)}catch(e){}
    window.dispatchEvent(new Event('muteElla'))}};
/* «Te extraño» muchas veces seguidas: un solo aviso cada 2 minutos por destino; los demás toques
   igual se guardan y se cuentan en la app. (La app de Android además junta los que lleguen seguidos.)
   La espera se aparta al mandar y se libera si el aviso no salió (sin internet o error de ntfy). */
function extranoEnvio(dest,mandar){
  if(PV_MODE)return mandar();
  const k='ex-aviso-'+dest,now=Date.now();
  try{const l=+(localStorage.getItem(k)||0);if(l&&now-l>=0&&now-l<2*60*1000)return Promise.resolve();localStorage.setItem(k,String(now))}catch(e){}
  const libera=()=>{try{if(localStorage.getItem(k)===String(now))localStorage.removeItem(k)}catch(e){}};
  return Promise.resolve(mandar()).then(r=>{if(!r||!r.ok)libera()},libera);
}
const AVISOS_ELLA_LOG='avisos-ella-log';
function registraAvisoElla(tipo,r,t=Date.now(),e){
  if(PV_MODE||VIEWER()!=='yo')return;
  try{
    const L=datosLocales(AVISOS_ELLA_LOG);
    L.unshift(e?{t,tipo,r,e}:{t,tipo,r});
    L.sort((a,b)=>b.t-a.t);
    localStorage.setItem(AVISOS_ELLA_LOG,JSON.stringify(L.slice(0,200)));
    window.dispatchEvent(new Event('avisosEllaLog'));
  }catch(e){}
}
function finSilencioElla(quiet,at){
  if(!quiet||quiet.de===quiet.a||![quiet.de,quiet.a].every(x=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x)))return 0;
  const d=new Date(at);
  const hora=[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
  const cruza=quiet.de>quiet.a;
  const dentro=cruza?hora>=quiet.de||hora<quiet.a:hora>=quiet.de&&hora<quiet.a;
  if(!dentro)return 0;
  const [h,m]=quiet.a.split(':').map(Number);
  if(cruza&&hora>=quiet.de)d.setDate(d.getDate()+1);
  return d.setHours(h,m,0,0);
}
function enviarAvisoElla(tipo,o,{at=0,prefs=ELLA_PREF}={}){
  if(PV_MODE||VIEWER()!=='yo')return;
  const lock=prefs.lock()[tipo];
  const motivo=MUTE_E.on()?'pausa':lock==='off'||!AV_VE(tipo,'ella')?'candado':
    !prefs.ok(tipo)?'ella-lo-apago':!String(o.topic||'').trim()?'sin-topic':'';
  if(motivo){registraAvisoElla(tipo,motivo);return}
  const go=async()=>{
    const t=Date.now();
    let e=0;
    try{
      const r=await NTFY(o,{programar:()=>{
        const ahora=Date.now(), quiet=prefs.quiet();
        const cuando=Math.max(at>ahora?at:0,finSilencioElla(quiet,ahora));
        if(!cuando)return;
        const entrega=Math.max(cuando,finSilencioElla(quiet,cuando));
        const segundos=Math.ceil(Math.max(entrega,ahora+30000)/1000);
        e=segundos*1000;
        return String(segundos);
      }});
      if(r?.ok)registraAvisoElla(tipo,e?'diferido':'enviado',t,e);
      else registraAvisoElla(tipo,'fallo',t);
      return r;
    }catch(err){
      registraAvisoElla(tipo,'fallo',t);
      throw err;
    }
  };
  return tipo==='extrano'?extranoEnvio('ella',go):go();
}
function avisarElla(txt,tipo,directo=false,prefs=ELLA_PREF){
  if(PV_MODE||VIEWER()!=='yo'||tipo==='secreto')return;
  let m=directo?txt:txt.split(C.ella+' ').join(C.yo+' ');
  if(tipo==='pregunta')m='💭 '+C.yo+' ya contestó la pregunta del día. Contesta para ver su respuesta';
  if(tipo!=='entrada'||prefs.ok(tipo))ACT_LOG(m,tipo,'yo');
  const title=AV_TITULOS_ROMANTICOS[tipo]||({entrada:C.yo+' está en la app',vernos:'Para vernos',cancion:'Nuestras canciones',chat:'Nuestro chat',zumbido:'¡Zumbido!',noches:'Buenas noches',tregua:'Botón de tregua',lista:'Nuestra lista',bingo:'Bingo de citas',historia:'Nuestra historia',botella:'Mensaje en una botella',debo:'Me debes…',dibujo:'Un dibujito',insignia:'¡Nueva insignia!',fotoreto:'Reto de fotos',sello:'El sello del día',probable:'¿Quién es más probable?',fotocom:'Nuestras fotos',detalle:'Un detalle de '+C.yo,termo:'¿Cuánto te extraña '+C.yo+'?',nota:'Notita de '+C.yo,voz:'Mensaje de voz de '+C.yo,pregunta:'Pregunta del día',animo:'¿Cómo se siente '+C.yo+'?',cartames:'Carta del mes',plan:'Nuestros planes',aprender:'Cosas que aprender',peli:'Pelis y series',evento:'Lo que viene',foto:'Fotos nuevas',recuerdo:'Un recuerdo nuevo',abrazo:'Un abrazo de '+C.yo,deseo:'Lista de deseos',diario:'Nuestro diario',reto:'Reto de la semana',extrano:''+C.yo+' te extraña',receta:'Nuestro recetario',adivina:'Adivina la foto',like:'A '+C.yo+' le gustó',parajon:''+C.yo}[tipo])||''+C.yo;
  return enviarAvisoElla(tipo,{topic:AV.ntfyElla,title,message:m,tags:['love_letter'],priority:4,
    click:location.origin+location.pathname+'?ir='+encodeURIComponent(tipo||'')},{prefs})?.catch(()=>{});
}
function avisar(txt,tipo,destino){
  if(PV_MODE)return;
  const soyYo=VIEWER()==='yo';
  if(destino==='ella')return avisarElla(txt,tipo,true);
  if(!destino&&soyYo)avisarElla(txt,tipo); else ACT_LOG(txt,tipo,'ella');
  if(!AV.ntfy)return;
  if(soyYo&&AV.yo!==true)return;
  if(!avOn(tipo)||!AV_VE(tipo,'yo'))return;
  const gap=({abrazo:1,secreto:1}[tipo]?60*1000:0);
  try{const k='av-last-'+tipo,l=+(localStorage.getItem(k)||AV_LAST[tipo]||0);if(gap&&Date.now()-l<gap)return;AV_LAST[tipo]=Date.now();localStorage.setItem(k,String(Date.now()))}catch(e){}
  const quien=soyYo?C.yo:C.ella;
  if(soyYo){ txt=txt.split(C.ella+' ').join(C.yo+' ').replace(/ te (dejó|mandó)/,' le $1'); }
  const title=AV_TITULOS_ROMANTICOS[tipo]||({vernos:'Para vernos',cancion:'Nuestras canciones',chat:'Nuestro chat',zumbido:'¡Zumbido!',noches:'Buenas noches',tregua:'Botón de tregua',lista:'Nuestra lista',bingo:'Bingo de citas',historia:'Nuestra historia',botella:'Mensaje en una botella',debo:'Me debes…',dibujo:'Un dibujito',insignia:'¡Nueva insignia!',fotoreto:'Reto de fotos',sello:'El sello del día',probable:'¿Quién es más probable?',fotocom:'Nuestras fotos',detalle:'Un detalle para ti',termo:'¿Cuánto te extraña?',vale:'Vale canjeado',nota:'Notita de '+quien,ruleta:'Ruleta de citas',abrela:'Abrió una carta',abrazo:'Un abrazo',rasca:'Rasca y gana',plan:'Nuestros planes',aprender:'Cosas que aprender',evento:'Lo que viene',foto:'Fotos nuevas',recuerdo:'Un recuerdo nuevo',sorpresa:'Sorpresa del mes',capsula:'Cápsula del tiempo',secreto:'Mensaje secreto',racha:'Racha de visitas',animo:'¿Cómo se siente?',voz:'Mensaje de voz',cartames:'Carta del mes',comida:'¿Qué comemos?',especial:'Fecha especial',parajon:'Para '+C.yo,extrano:'Te extraña',receta:'Nuestro recetario',adivina:'Adivina la foto',like:'Le gustó',cumple:'Cumpleaños',pregunta:'Pregunta del día',deseo:'Lista de deseos',diario:'Nuestro diario',reto:'Reto de la semana',peli:'Pelis y series',entrada:''+quien+' está en la app'}[tipo]||''+quien); const title2=title.includes(quien)?title:title+' ('+quien+')';
  const go=()=>NTFY({topic:AV.ntfy.trim(),title:title2,message:txt,tags:['heart'],priority:4,click:location.origin+location.pathname+'?ir='+encodeURIComponent(tipo||'')});
  return (tipo==='extrano'?extranoEnvio('yo',go):go()).catch(()=>{});
}
function cartaLeida(seccion,id,primera,titulo,textoInicial,tipo='parajon'){
  if(PV_MODE)return;
  const lector=VIEWER(), destino=lector==='ella'?'yo':'ella';
  if(!AV_VE(seccion,lector)||!AV_VE(seccion,destino))return;
  const k='carta-aviso:'+JSON.stringify([lector,seccion,id]), now=Date.now();
  const marca=String(now)+':'+Math.random();
  try{
    const anterior=parseInt(localStorage.getItem(k),10);
    if(anterior&&now>=anterior&&now-anterior<10*60*1000)return;
    localStorage.setItem(k,marca);
  }catch(e){}
  const libera=()=>{try{if(localStorage.getItem(k)===marca)localStorage.removeItem(k)}catch(e){}};
  const nombre=lector==='ella'?C.ella:C.yo;
  const texto=primera?textoInicial(nombre):`📖 ${nombre} volvió a leer tu carta «${titulo}»`;
  Promise.resolve().then(()=>avisar(texto,tipo,destino)).then(r=>{if(!r?.ok)libera()},libera);
}
function cartaLeidaLocal(seccion,id,clave,titulo,textoInicial,tipo){
  if(PV_MODE||VIEWER()!=='ella')return;
  let primera=true;
  try{primera=localStorage.getItem(clave)!=='1';localStorage.setItem(clave,'1')}catch(e){}
  cartaLeida(seccion,id,primera,titulo,textoInicial,tipo);
}
/* Quién mira (una sola regla para toda la página): la vista previa siempre es Ale; Jon se reconoce por ?editar,
   por «Soy Jon» en el buzón (yo-soy) o por el token del editor (gh-token, que solo existe en sus dispositivos). */
/* ---- Aviso a Jon cuando un token de GitHub está por vencer (≤30, ≤7, ≤1 días o vencido); un aviso por umbral ---- */
(function(){
  if(PV_MODE)return;
  const TH=[30,7,1,0];
  async function claim(key){ /* para «Planes Ale» (lo abren Ale y Jon): campo compartido en el gist para no avisar dos veces */
    if(!GG.on)return true; let first=true;
    try{await GG.update('tokaviso.bin',r=>{r=(r&&typeof r==='object')?r:{};if(r[key]){first=false;return r}r[key]=Date.now();return r})}catch(e){return true}
    return first;
  }
  async function chk(k){
    let e;try{e=TOK.info(k,C)}catch(x){return} if(!e||e.days>30)return;
    const crossed=TH.filter(t=>e.days<=t), tgt=crossed[crossed.length-1], lk=t=>'tok-aviso-'+k+'-'+t;
    let seen='';try{seen=localStorage.getItem(lk(tgt))||''}catch(x){}
    if(seen===e.ymd)return;
    const mark=()=>{try{crossed.forEach(t=>localStorage.setItem(lk(t),e.ymd))}catch(x){}};
    mark();
    if(!AV.ntfy)return;
    if(k==='planes'&&!(await claim('planes-'+e.ymd+'-'+tgt)))return;
    /* directo a ntfy (no con avisar(): desde el celular de Jon avisar() también le llegaría a Ale) */
    NTFY({topic:AV.ntfy.trim(),title:'Token por vencer',message:TOK.text(e),tags:['key'],priority:4,claro:true,click:location.origin+location.pathname}).catch(()=>{});
  }
  setTimeout(()=>{chk('planes');chk('editor')},6000);
})();
/* textos en masculino cuando es Jon */
const MASC=(()=>{const W={divertida:'divertido',pensativa:'pensativo',enamorada:'enamorado',cansada:'cansado',estresada:'estresado',enojada:'enojado',querida:'querido',contenta:'contento',emocionada:'emocionado',nerviosa:'nervioso',preocupada:'preocupado',aburrida:'aburrido',agradecida:'agradecido',tranquila:'tranquilo',sola:'solo',lista:'listo',consentida:'consentido',ilusionada:'ilusionado',orgullosa:'orgulloso',enferma:'enfermo',relajada:'relajado',motivada:'motivado',celosa:'celoso',apapachada:'apapachado',amada:'amado',bonita:'guapo',hermosa:'guapo'};
  const re=new RegExp('\\b('+Object.keys(W).join('|')+')\\b','gi');
  return t=>String(t||'').replace(re,m=>{const r=W[m.toLowerCase()];return m[0]===m[0].toUpperCase()?r[0].toUpperCase()+r.slice(1):r})})();
const GEN=(t,w)=>(w||VIEWER())==='yo'?MASC(t):String(t||'');
/* texto de cuenta regresiva de cumpleaños según los días que falten */
function diasParaCumple(now,mm,dd){
  const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  let next=new Date(now.getFullYear(),mm-1,dd);
  if(next<today)next=new Date(now.getFullYear()+1,mm-1,dd);
  return Math.round((next-today)/864e5);
}
const CUMPLE_TXT=(days,propio,heart)=>propio
  ?(days===1?'¡Mañana es tu gran día!':days<=7?'¡Ya casi! esta semana es tu cumpleaños':days<=31?'falta menos de un mes para celebrarte':days<=90?'faltan unos meses, pero ya se siente cerca':'todavía falta, pero ya cuento los días '+heart)
  :(days===1?'¡Mañana es su cumpleaños! ten todo listo':days<=7?'¡Ya casi! prepárale algo bonito':days<=31?'falta menos de un mes, ve pensando en su regalo':days<=90?'faltan unos meses, hay tiempo de planear algo especial':'todavía falta mucho, pero que no se te olvide');
const MXD=(()=>{let F=null;try{F=new Intl.DateTimeFormat('en-US',{timeZone:'America/Mexico_City',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'})}catch(e){}
  return t=>{const d=new Date(t==null?Date.now():t);if(!F)return new Date(d.toLocaleString('en-US',{timeZone:'America/Mexico_City'}));
    const o={};F.formatToParts(d).forEach(p=>{o[p.type]=p.value});return new Date(+o.year,+o.month-1,+o.day,(+o.hour)%24,+o.minute,+o.second)}})();
const DK=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const UID=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
/* lista compartida y cifrada en el gist (se combina por id) */
function SHARED(file,field,LK,max,onChange,{readOnly=false,retain=null,encryptedCache=false,merge=GG.merge,verify=GG.contains,onSynced}={}){
  readOnly=readOnly||PV_MODE;
  let L=datosLocales(LK);
  let lastCached=encryptedCache?JSON.stringify(L):null;
  const CUT=(()=>{try{return +((C.resets||{})[file])||0}catch(e){return 0}})();
  const prune=()=>{
    if(CUT)L=L.filter(x=>(x.a||x.u||0)>CUT);
    if(retain)L=retain(L);
  };
  const recuerdo=['diario-cache','sellos-cache','fotoreto-cache'].includes(LK);
  function keep(){
    prune();L=L.sort((a,b)=>(a.a||0)-(b.a||0)).slice(-max);
    if(readOnly)return;
    try{
      const value=JSON.stringify(L);
      if(encryptedCache){
        if(lastCached!==value){
          lastCached=value;
          guardarCacheCifrada(LK,L);
        }
        return;
      }
      if(recuerdo&&localStorage.getItem(LK)===value)return;
      localStorage.setItem(LK,value);
      if(recuerdo)window.dispatchEvent(new Event('cache-recuerdos'));
    }catch(e){}
  }
  prune();
  let busy=false,again=false;
  /* added/seen sobreviven entre intentos: si el PATCH se aceptó pero falló la verificación, el aviso no se pierde */
  const afterAdd=new Map(), added=new Set(), seen=new Set();
  let sync=async function(){ if(!GG.on)return; if(busy){again=true;return} busy=true;
    try{
      let remote=[], submitted=[], verified;
      await GG.update(file,r=>{
        remote=(r||{})[field]||[];
        L=merge(L,remote);keep();
        if(afterAdd.size){
          const localIds=new Set(L.map(x=>x.id)), remoteIds=new Set(remote.map(x=>x.id));
          submitted=[...afterAdd.keys()];
          for(const id of submitted){
            if(!localIds.has(id))added.delete(id);
            else if(!seen.has(id)&&!remoteIds.has(id))added.add(id);
            seen.add(id);
          }
        }
        return {[field]:L};
      },(written,confirmed)=>{
        if(verify(written[field],confirmed?.[field])){
          verified=confirmed?.[field];
          return true;
        }
        L=merge(L,confirmed?.[field]);keep();
        return false;
      });
      GG.ok('sh:'+file); if(!again)try{localStorage.removeItem(LK+'-pend')}catch(_){}
      onSynced?.(verified||[]);
      for(const id of submitted){
        const fn=afterAdd.get(id);
        afterAdd.delete(id);seen.delete(id);
        if(!fn||!added.delete(id))continue;
        try{fn(remote.filter(x=>x.id!==id))}catch(e){}
      }
      onChange();
    }catch(e){GG.retry('sh:'+file,()=>sync())}
    busy=false; if(again){again=false;sync()} };
  async function refresh(force=false){ if(!GG.on)return; try{const r=await GG.pull(file,force)||{}; const b=JSON.stringify(L); L=merge(L,r[field]); keep(); if(JSON.stringify(L)!==b)onChange()}catch(e){} }
  setTimeout(refresh,400); document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  const DK2=LK+'-pend', mark=v=>{try{v?localStorage.setItem(DK2,'1'):localStorage.removeItem(DK2)}catch(e){}};
  const sync0=sync; sync=async function(){if(readOnly)return;mark(1);await sync0();};
  { let p=false; try{p=localStorage.getItem(DK2)==='1'}catch(e){} if(p&&!readOnly)setTimeout(sync,900); }
  window.addEventListener('online',()=>{let p=false;try{p=localStorage.getItem(DK2)==='1'}catch(e){}if(p)sync()});
  return {all:()=>L,refresh,add(x,committed){
    if(readOnly)return;
    if(committed)afterAdd.set(x.id,committed);
    L.push(x);keep();onChange();sync();
  },save(){if(readOnly)return;keep();onChange();sync()},_ok:()=>mark(0)};
}
const PEND=window.PEND=(()=>{
  const m={}, subs=[], fields=['n','t','at','act','sid'];
  return {
    set(k,v){
      const previous=m[k], next=v?.n?{...v,k}:null;
      if(next)m[k]=next;else delete m[k];
      if((next&&previous&&fields.every(field=>next[field]===previous[field]))||(!next&&!previous))return;
      subs.forEach(f=>{try{f()}catch(e){}});
    },
    all:()=>Object.values(m),on:f=>subs.push(f)
  };
})();
/* Jon entra a la app: confirma la preferencia de Ale en el gist antes de avisarle (si no se puede leer, no se avisa) */
async function avisarEntradaJon(){
  if(PV_MODE||VIEWER()!=='yo')return;
  let prefs=ELLA_PREF;
  if(GG.on){
    try{prefs=ELLA_PREF.conRemoto((await GG.pull('prefs.bin',true))?.p)}
    catch(e){return}
  }
  avisarElla(`👀 ${C.yo} entró a nuestra app`,'entrada',true,prefs);
}
/* Cada registro de preferencias tiene su propia revisión. */
function preferenciasElla(L){
  const x=L.find(y=>y?.id==='ella'&&!y.x), c=L.find(y=>y?.id==='jon-control'&&!y.x);
  const q=L.find(y=>y?.id==='jon-quiet'&&!y.x);
  const off=x?.off||{}, lock=c?.lock||{}, quiet=q?q.quiet:c?.quiet;
  return {off:()=>off,lock:()=>lock,quiet:()=>quiet,
    ok:t=>lock[t]==='off'?false:lock[t]==='on'?true:!off[t]};
}
const ELLA_PREF=(()=>{
  const subs=[];
  const S=SHARED('prefs.bin','p','prefs-cache',20,()=>subs.forEach(f=>{try{f()}catch(e){}}));
  function guardar(id,campos){
    const u=Date.now(), x=S.all().find(y=>y.id===id);
    if(x){Object.assign(x,campos,{x:0,u});S.save()}
    else S.add({id,a:u,u,...campos});
  }
  function control(id,campos){
    if(PV_MODE||VIEWER()!=='yo')return;
    guardar(id,campos);
  }
  return {off:()=>preferenciasElla(S.all()).off(),lock:()=>preferenciasElla(S.all()).lock(),
    quiet:()=>preferenciasElla(S.all()).quiet(),ok:t=>preferenciasElla(S.all()).ok(t),
    conRemoto:p=>preferenciasElla(GG.merge(S.all(),p)),
    on(f){subs.push(f);return ()=>{const i=subs.indexOf(f);if(i>=0)subs.splice(i,1)}},
    setLock:lock=>control('jon-control',{lock}),setQuiet:quiet=>control('jon-quiet',{quiet}),
    set(off){if(!PV_MODE&&VIEWER()==='ella')guardar('ella',{off})}};
})();
function deleteSharedItem(store,id){
  const current=store.all().find(x=>x.id===id&&!x.x);
  if(!current)return;
  current.x=1;current.u=Date.now();store.save();
}
const unopened='<small class="gift-unopened">Sin abrir</small>', unused='<small class="gift-unopened">Sin canjear</small>';
const fmtDia=t=>new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'short'});
const fmtHora=t=>new Date(t).toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'});

