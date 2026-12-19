/* ====== Historial de avisos recibidos en el celular de Ale ====== */
const ARCHIVO_AVISOS='avisos.bin';
function diasDeAvisos(datos,today,dias=14,retirado=()=>false){
  const desde=CAL.shift(today,1-dias);
  return Object.fromEntries(Object.entries(datos||{}).filter(([fecha,tipos])=>
    CAL.valid(fecha)&&fecha>=desde&&fecha<=today&&tipos&&typeof tipos==='object'&&!Array.isArray(tipos)
  ).map(([fecha,tipos])=>[fecha,Object.fromEntries(Object.entries(tipos).filter(([tipo,n])=>
    !retirado(tipo)&&Number.isSafeInteger(n)&&n>0
  ))]));
}

function leerAperturasAle(today){
  const datos=cachesMigradas.get('ale-aperturas')??leerCacheLocal('ale-aperturas');
  return diasDeAvisos(datos,today,30);
}

function registrarAperturasAle(...ids){
  if(PV_MODE||VIEWER()!=='ella'||document.hidden||document.body.classList.contains('locked'))return;
  const today=CAL.today(), dias=leerAperturasAle(today), aperturas=dias[today]||={};
  for(const id of ids)if(id)aperturas[id]=(aperturas[id]||0)+1;
  guardarMetricaAle('ale-aperturas',dias);
}

function seccionesDeUso(){
  return [...document.querySelectorAll('main section[id]:not(#sorteos)')].filter(s=>
    !s.hidden&&!s.matches('.oculta,.fuera')&&!['ella','dos'].includes(C.ocultas?.[s.id])
  ).map(s=>s.id);
}

function aperturaRetirada(id){
  const [tipo,tab,grupo]=id.split(':');
  if(tipo==='sec')return seccionesRetiradas.has(tab);
  if(['chat','mensajes','logros'].includes(tab))return true;
  // Reunía Vales, Bebé y Cuentas: no se sabe cuál se abrió.
  if(tipo==='grupo'&&grupo==='compartido')return true;
  return tipo==='grupo'&&(['inicio','nosotros','cartas'].includes(tab)||
    tab==='recuerdos'&&!TABNAV.GRP.recuerdos.some(([clave])=>clave===grupo))||
    tipo==='tab'&&tab!=='juntos'&&seccionesRetiradas.has(tab);
}

function unirConteos(remoto,local,today,dias,retirado){
  const merged=diasDeAvisos(remoto,today,dias);
  for(const [fecha,tipos] of Object.entries(remoto||{})){
    if(Object.hasOwn(merged,fecha)||!tipos||typeof tipos!=='object')continue;
    const historicos=Object.entries(tipos).filter(([tipo])=>retirado(tipo));
    if(historicos.length)merged[fecha]=Object.fromEntries(historicos);
  }
  for(const [fecha,tipos] of Object.entries(diasDeAvisos(local,today,dias,retirado))){
    const anteriores=new Map(Object.entries(merged[fecha]||{}));
    for(const [tipo,n] of Object.entries(tipos))anteriores.set(tipo,Math.max(n,anteriores.get(tipo)||0));
    merged[fecha]=Object.fromEntries(anteriores);
  }
  return merged;
}

(function(){
  const A=window.AndroidApp, clave='avisos-log-pub';
  if(PV_MODE||!GG.on)return;
  if(VIEWER()==='ella')try{localStorage.removeItem('avisos-log-d')}catch(e){}
  let enCurso=false, cambios=false, timer, enviado=LS.get(clave);
  async function sincronizar(){
    if(VIEWER()!=='ella'||document.hidden||document.body.classList.contains('locked')||enCurso)return;
    enCurso=true;cambios=false;
    try{
      let log;
      try{if(typeof A?.avisosLog==='function')log=JSON.parse(A.avisosLog())}catch(e){}
      const today=CAL.today(), d=diasDeAvisos(log,today,14,tipoAvisoRetirado), u=Date.now();
      const tiempos=leerTiemposAle(), aperturas=diasDeAvisos(leerAperturasAle(today),today,30,aperturaRetirada), visibles=seccionesDeUso();
      const firma=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({d,tiempos,aperturas,visibles})));
      const publicado=b64(new Uint8Array(firma));
      if(VIEWER()!=='ella'||!cacheVigente())return;
      if(publicado===(LS.get(clave)??enviado)&&LS.get('gg-pend:'+ARCHIVO_AVISOS)!=='1'){
        GG.ok(ARCHIVO_AVISOS);return;
      }
      await GG.update(ARCHIVO_AVISOS,remoto=>{
        const hoy=CAL.today();
        return {...remoto,d:unirConteos(remoto?.d,d,hoy,14,tipoAvisoRetirado),u:Math.max(u,+remoto?.u||0),
          ...(tiempos.length?{tiempos}:{}),
          aperturas:unirConteos(remoto?.aperturas,aperturas,hoy,30,aperturaRetirada),visibles};
      });
      enviado=publicado;
      LS.set(clave,publicado);
      GG.ok(ARCHIVO_AVISOS);
    }catch(e){GG.retry(ARCHIVO_AVISOS,sincronizar)}
    finally{enCurso=false;if(cambios)programar()}
  }
  function programar(){
    cambios=true;
    if(enCurso)return;
    clearTimeout(timer);
    timer=setTimeout(sincronizar,3500);
  }
  window.addEventListener('unlocked',programar);
  window.addEventListener('viewerchange',programar);
  window.addEventListener('metricas-ale',programar);
  window.addEventListener('secciones-visibles',programar);
  setInterval(sincronizar,30*60e3);
  window.addEventListener('online',sincronizar);
  document.addEventListener('visibilitychange',sincronizar);
})();

function resumenUsoAle(remoto){
  const tiempos=leerTiemposAle(remoto?.tiempos??[]).sort((a,b)=>a-b), n=tiempos.length;
  const formato=new Intl.NumberFormat('es-MX',{maximumFractionDigits:1});
  const mediana=n?(tiempos[Math.floor((n-1)/2)]+tiempos[Math.floor(n/2)])/2000:0;
  const nombres=new Map();
  for(const [id,,nombre] of TABNAV.TABS){
    nombres.set('tab:'+id,nombre);
    for(const [grupo,titulo] of TABNAV.GRP[id]||[])nombres.set('grupo:'+id+':'+grupo,nombre+' › '+titulo);
  }
  for(const s of document.querySelectorAll('main section[id]')){
    const titulo=s.querySelector(':scope>h2')?.textContent.trim();
    if(titulo)nombres.set('sec:'+s.id,titulo);
  }
  const totales=new Map();
  for(const dia of Object.values(diasDeAvisos(remoto?.aperturas,CAL.today(),30))){
    for(const [id,n] of Object.entries(dia)){
      const [tipo,tab,grupo]=id.split(':');
      const canon=TABNAV.tabCanon(tab,grupo);
      if(aperturaRetirada(id))continue;
      const grupoCanon=TABNAV.grupoCanon(grupo);
      const clave=tipo==='tab'?'tab:'+canon:tipo==='grupo'?'grupo:'+canon+':'+grupoCanon:id;
      if(nombres.has(clave))totales.set(clave,(totales.get(clave)||0)+n);
    }
  }
  const top=[...totales].sort((a,b)=>b[1]-a[1]).slice(0,5);
  const sinUso=(Array.isArray(remoto?.visibles)?remoto.visibles:[])
    .filter(id=>!['ella','dos'].includes(C.ocultas?.[id])&&nombres.has('sec:'+id)&&!totales.has('sec:'+id))
    .slice(0,8).map(id=>nombres.get('sec:'+id));
  return h('div',{class:'estado-avisos'},
    n?h('p',null,'La app de Ale abre en ~'+formato.format(mediana)+' s (mediana de los últimos '+n+')'):null,
    h('h4',null,'Lo que más usa Ale'),
    h('p',null,top.length?top.map(([id,n])=>nombres.get(id)+' ('+n+')').join(' · '):'Sin aperturas registradas todavía.'),
    h('h4',null,'Lo que casi no abre'),
    h('p',null,sinUso.length?sinUso.join(' · '):remoto?.aperturas?'Ninguna sección visible con 0 aperturas.':'Sin datos todavía.'),
    remoto?.aperturas?h('small',null,'Aperturas registradas en los últimos 30 días.'):null);
}

function historialAvisos(){
  const sinDatos='Sin datos todavía. Aparecen cuando Ale tenga la app más nueva.';
  const resumen=h('div',{role:'status'},GG.on?'Cargando…':sinDatos);
  const seccion=h('div',{class:'estado-avisos',role:'group','aria-labelledby':'estado-avisos-titulo'},
    h('h4',{id:'estado-avisos-titulo'},'Avisos que le llegaron a Ale'),resumen);
  if(GG.on)GG.pull(ARCHIVO_AVISOS).then(remoto=>{
    if(remoto?.tiempos||remoto?.aperturas)seccion.after(resumenUsoAle(remoto));
    const today=CAL.today(), datos=diasDeAvisos(remoto?.d,today,14,tipoAvisoRetirado);
    const fechas=Array.from({length:7},(_,i)=>CAL.shift(today,-i));
    if(!fechas.some(fecha=>Object.keys(datos[fecha]||{}).length)){resumen.textContent=sinDatos;return}
    const nombres=new Map(TIPOS_AVISO);
    const formato=new Intl.DateTimeFormat('es-MX',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
    resumen.replaceChildren(h('dl',{class:'estado-filas'},fechas.map(fecha=>{
      const tipos=Object.entries(datos[fecha]||{}).sort((a,b)=>b[1]-a[1]);
      const total=tipos.reduce((s,[,n])=>s+n,0);
      const frecuentes=tipos.slice(0,3).map(([tipo,n])=>(nombres.get(tipo)||(tipo==='actualizar'?'Actualización':'Otros avisos'))+' ('+n+')');
      return h('div',total>30?{class:'estado-avisos-alto'}:null,
        h('dt',null,formato.format(CAL.date(fecha))),
        h('dd',null,h('b',null,total===1?'1 aviso':total+' avisos'),
          frecuentes.length?h('small',null,frecuentes.join(' · ')):null));
    })));
  }).catch(()=>{resumen.textContent='No se pudo cargar el historial de avisos.'});
  return seccion;
}
