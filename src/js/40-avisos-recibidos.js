/* ====== Historial de avisos recibidos en el celular de Ale ====== */
const ARCHIVO_AVISOS='avisos.bin';
function diasDeAvisos(datos,today){
  const desde=CAL.shift(today,-13);
  return Object.fromEntries(Object.entries(datos||{}).filter(([fecha,tipos])=>
    CAL.valid(fecha)&&fecha>=desde&&fecha<=today&&tipos&&typeof tipos==='object'&&!Array.isArray(tipos)
  ).map(([fecha,tipos])=>[fecha,Object.fromEntries(Object.entries(tipos).filter(([,n])=>
    Number.isSafeInteger(n)&&n>0
  ))]));
}

(function(){
  const A=window.AndroidApp, clave='avisos-log-pub';
  if(PV_MODE||VIEWER()!=='ella'||!GG.on||typeof A?.avisosLog!=='function')return;
  try{localStorage.removeItem('avisos-log-d')}catch(e){}
  let enCurso=false, enviado=LS.get(clave);
  async function sincronizar(){
    const today=DK(new Date());
    if(document.hidden||enCurso)return;
    enCurso=true;
    try{
      const log=JSON.parse(A.avisosLog());
      if(!log||typeof log!=='object'||Array.isArray(log))return;
      const d=diasDeAvisos(log,today), publicado=JSON.stringify(d), u=Date.now();
      if(publicado===(LS.get(clave)??enviado)){GG.ok(ARCHIVO_AVISOS);return}
      await GG.update(ARCHIVO_AVISOS,remoto=>{
        const hoy=DK(new Date()), merged=diasDeAvisos(remoto?.d,hoy);
        for(const [fecha,tipos] of Object.entries(diasDeAvisos(d,hoy))){
          const anteriores=new Map(Object.entries(merged[fecha]||{}));
          for(const [tipo,n] of Object.entries(tipos))anteriores.set(tipo,Math.max(n,anteriores.get(tipo)||0));
          merged[fecha]=Object.fromEntries(anteriores);
        }
        return {d:merged,u:Math.max(u,+remoto?.u||0)};
      });
      enviado=publicado;
      LS.set(clave,publicado);
      GG.ok(ARCHIVO_AVISOS);
    }catch(e){GG.retry(ARCHIVO_AVISOS,sincronizar)}
    finally{enCurso=false}
  }
  setTimeout(sincronizar,3500);
  setInterval(sincronizar,30*60e3);
  window.addEventListener('online',sincronizar);
  document.addEventListener('visibilitychange',sincronizar);
})();

function historialAvisos(){
  const sinDatos='Sin datos todavía. Aparecen cuando Ale tenga la app más nueva.';
  const resumen=h('div',{role:'status'},GG.on?'Cargando…':sinDatos);
  const seccion=h('section',{class:'estado-avisos','aria-labelledby':'estado-avisos-titulo'},
    h('h4',{id:'estado-avisos-titulo'},'Avisos que le llegaron a Ale'),resumen);
  if(GG.on)GG.pull(ARCHIVO_AVISOS).then(remoto=>{
    const today=DK(new Date()), datos=diasDeAvisos(remoto?.d,today);
    const fechas=Array.from({length:7},(_,i)=>CAL.shift(today,-i));
    if(!fechas.some(fecha=>Object.prototype.hasOwnProperty.call(datos,fecha))){resumen.textContent=sinDatos;return}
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
