/* Uso local de las secciones, separado por persona. */
const registrarAcceso=(()=>{
  const clave='accesos-uso', pausa=30*60*1000, vidaMedia=14*86400000;
  const base=['momentos','chat','planes','cancion','calendario','pelis'];
  const iconos={momentos:'galeria',chat:'mensajes',planes:'planes',cancion:'musica'};
  const destino=document.getElementById('accesos'), lista=destino.querySelector('.accesos-lista');
  const secciones=new Map([...document.querySelectorAll('main > section[id]')]
    .filter(s=>!['inicio','perfil'].includes(s.dataset.tab)&&s.querySelector(':scope > h2')).map(s=>[s.id,s]));
  const titulo=s=>s.querySelector(':scope > h2').textContent.trim();
  function visible(s){
    if(!s||s.matches('[hidden],.fuera,.oculta'))return false;
    const oculta=C.ocultas?.[s.id];
    return oculta!=='dos'&&(oculta!=='ella'||VIEWER()!=='ella');
  }
  function leer(){
    try{
      const datos=JSON.parse(LS.get(clave));
      if(datos&&typeof datos==='object'&&!Array.isArray(datos))return datos;
    }catch(e){}
    return {};
  }
  const valido=d=>d&&Number.isFinite(d.p)&&d.p>0&&Number.isFinite(d.t);
  const puntaje=(d,ahora)=>d.p*2**(-Math.max(0,ahora-d.t)/vidaMedia);
  function registrar(e,id){
    if(PV_MODE||!e.isTrusted||document.body.classList.contains('locked')||!visible(secciones.get(id)))return;
    const persona=VIEWER(), datos=leer(), uso=datos[persona]||{}, anterior=uso[id], ahora=Date.now();
    if(valido(anterior)&&ahora-anterior.t<pausa&&ahora>=anterior.t)return;
    datos[persona]={...uso,[id]:{p:1+(valido(anterior)?puntaje(anterior,ahora):0),t:ahora}};
    LS.set(clave,JSON.stringify(datos));
  }
  function interaccion(e){
    const s=e.target.closest?.('main > section[id]');
    if(s&&sectionActive(s)&&!e.target.closest('[hidden],.oculta,.fuera'))registrar(e,s.id);
  }
  if(!PV_MODE)for(const evento of ['click','submit','change'])document.querySelector('main').addEventListener(evento,interaccion,true);

  let orden=[], firma;
  function pintar(){
    if(!sectionActive(destino))return;
    const usadas=orden.filter(id=>visible(secciones.get(id))&&titulo(secciones.get(id)));
    const rapido=usadas.length<2;
    const ids=[...new Set(rapido?[...usadas,...base]:usadas)]
      .filter(id=>visible(secciones.get(id))&&titulo(secciones.get(id))).slice(0,4);
    const botones=ids.map(id=>[id,titulo(secciones.get(id))]);
    const siguiente=JSON.stringify([rapido,botones]);
    if(firma===siguiente)return;
    firma=siguiente;
    destino.querySelector('h2').textContent=rapido?'Accesos rápidos':'Lo que más usas';
    lista.replaceChildren(...botones.map(([id,nombre])=>{
      const s=secciones.get(id), icono=iconos[id]||(Object.hasOwn(ICO,id)?id:s.dataset.grp==='juego'?'juegos':s.dataset.tab);
      return h('button',{type:'button','data-acceso':id,onclick:e=>{
        if(!visible(s))return;
        registrar(e,id);
        GOTO(id);
      }},h('span',{html:icoSVG(icono,18)}),h('span',null,nombre));
    }));
  }
  function ordenar(){
    const ahora=Date.now(), uso=leer()[VIEWER()]||{};
    orden=Object.entries(uso).filter(([id,d])=>secciones.has(id)&&valido(d))
      .map(([id,d])=>[id,puntaje(d,ahora)]).sort(([a,p],[b,q])=>q-p||a.localeCompare(b)).map(([id])=>id);
    pintar();
  }
  onSectionActive('accesos',activo=>{if(activo)ordenar()});
  window.addEventListener('viewerchange',ordenar);
  window.addEventListener('secciones-visibles',pintar);
  return registrar;
})();
