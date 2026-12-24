/* ====== Galería (carrusel) ====== */
const PHOTOS = (C.fotos||[]).map(photoURL);
const tilts = [-3,2,-1.5,3,-2,1,2.5,-2.5,1.5,-1,3,-3,2];
const GAL={items:PHOTOS.map((src,i)=>({src,own:false,id:'r:'+((C.fotoPaths||[])[i]||i)}))}; GAL.repo=GAL.items.slice();
const esVideoMomento=it=>typeof it.mt==='string'&&it.mt.startsWith('video/');
function diaFotoGaleria(photo){
  const date=photo.fecha||photo.d||photo.a;
  const day=Number.isFinite(date)&&date>0?DK(MXD(date)):date;
  return CAL.valid(day)?day:'';
}
function actualizarCacheGaleria(){
  const subidas=GAL.items.filter(it=>it.own&&!esVideoMomento(it)).sort((a,b)=>b.a-a.a);
  // El editor agrega las fotos del repo al final de C.fotos.
  const visibles=new Set(GAL.items.map(it=>it.id));
  const repo=(GAL.repo||[]).filter(it=>visibles.has(it.id)).reverse();
  fotosSinRed.conservar([...subidas,...repo].map(it=>it.id));
}
if(!PV_MODE){
  let enCurso=false, interrumpida=false, reiniciar=false, refrescando=null;
  const detenida=()=>interrumpida||navigator.onLine===false||cacheCerrada;
  let preparadas=false;
  const cargarFoto=foto=>foto.own?GAL.loadPhoto(foto.id,true):repoPhotoStates.has(foto.src)?loadRepoPhoto(foto.src):null;
  /* Las primeras de la cuadrícula que ya están en el celular se descifran desde que se abre la app, antes de verlas. */
  async function prepararPrimeras(){
    if(preparadas)return;
    preparadas=true;
    const cola=GAL.items.filter(it=>!esVideoMomento(it)).slice(0,30);
    const una=async()=>{for(let foto;foto=cola.shift();)if(await fotosSinRed.tiene(foto.id))await cargarFoto(foto)};
    await Promise.allSettled([una(),una(),una(),una()]);
  }
  window.addEventListener('indice-fotos',prepararPrimeras,{once:true});
  const descargar=async()=>{
    await GAL.ready;
    const fotos=new Map(GAL.items.map(it=>[it.id,it]));
    const cola=fotosSinRed.idsRecientes();
    async function descargarFaltantes(){
      while(cola.length&&!detenida()){
        const id=cola.shift(), foto=fotos.get(id);
        if(!foto||esVideoMomento(foto)||await fotosSinRed.tiene(id)||detenida())continue;
        await cargarFoto(foto);
      }
    }
    await Promise.allSettled([descargarFaltantes(),descargarFaltantes(),descargarFaltantes()]);
  };
  const iniciar=()=>{
    if(refrescando||navigator.onLine===false||cacheCerrada)return;
    if(enCurso){reiniciar=true;return}
    enCurso=true;
    interrumpida=false;
    descargar().catch(()=>{}).finally(()=>{
      enCurso=false;
      if(reiniciar){reiniciar=false;iniciar()}
    });
  };
  window.addEventListener('offline',()=>{interrumpida=true});
  window.addEventListener('online',async()=>{
    const pendiente=refrescando=Promise.resolve(GAL.refresh?.(true));
    await pendiente;
    if(refrescando!==pendiente)return;
    refrescando=null;
    iniciar();
  });
  setTimeout(()=>{
    if(window.requestIdleCallback)window.requestIdleCallback(iniciar,{timeout:2000});
    else iniciar();
    // Lo que llegue después se baja sin esperar a que se abra.
    window.addEventListener('indice-fotos',iniciar);
  },Math.max(0,2500-(performance.now()-ARRANQUE_INICIO)));
}
/* las fotos llegan después de abrir (se descifran en segundo plano): cambia el marcador por la foto real donde se use */
{let rz=null;window.__fotoSwap=(ph,u)=>{if(!u||u===ph)return;
  PHOTOS.forEach((x,k)=>{if(x===ph)PHOTOS[k]=u});(C.fotos||[]).forEach((x,k)=>{if(x===ph)C.fotos[k]=u});
  GAL.items.forEach(x=>{if(x.src===ph)x.src=u});(GAL.repo||[]).forEach(x=>{if(x.src===ph)x.src=u});
  document.querySelectorAll('img').forEach(im=>{if(im.getAttribute('src')===ph)im.src=u;if(im.dataset.s===ph)im.dataset.s=u});
  const tag=ph.slice(ph.indexOf('#'));document.querySelectorAll('[style*="'+tag+'"]').forEach(e=>{e.style.backgroundImage=e.style.backgroundImage.split(ph).join(u)});
  window.dispatchEvent(new CustomEvent('foto-lista',{detail:{ph,u}}));clearTimeout(rz);rz=setTimeout(()=>window.dispatchEvent(new Event('resize')),300)}}
const car=document.getElementById('car');
/* Visor / película */
const lb=document.createElement('div'); lb.className='lb'; lb.inert=true;
lb.innerHTML=`<button class="lb-close" aria-label="Cerrar">×</button><div class="lb-frame"></div>
<div class="dots"></div>
<div class="lb-bar"><button id="lbPrev" aria-label="Anterior">‹</button><div class="lb-count"></div><button id="lbNext" aria-label="Siguiente">›</button></div>`;
document.body.appendChild(lb);
const frame=lb.querySelector('.lb-frame'), dots=lb.querySelector('.dots');
const lbMovimiento=transicionVisor(lb,frame);
let lbOrigen;
let cur=0, timer=null, carIdx=0, galMounted=false;
function galRender(keep){
  if(!galMounted){
    if(lb.classList.contains('open'))renderViewer();
    return;
  }
  const sl=car.scrollLeft; car.innerHTML='';
  GAL.items.forEach((it,i)=>{
    const s=document.createElement('figure'); s.className='slide'+(i===carIdx?' on':''); s.style.setProperty('--r',tilts[i%tilts.length]+'deg'); if(it.id)s.dataset.id=it.id;
    const video=esVideoMomento(it), tipo=video?'video':'foto';
    s.innerHTML=`<div class="ph">${video?'<button type="button" class="gal-video-cover" aria-label="Ver video">▶</button>':it.src?`<img src="${esc(it.src)}" alt="Foto de un momento" loading="lazy" decoding="async">`:'<span class="photo-status">Cargando foto…</span>'}</div><figcaption>${it.own?(''+esc(fmtShort(it.a))):'&nbsp;'}</figcaption>`;
    const ph=s.querySelector('.ph');
    if(video&&/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(it.portada||'')){
      ph.firstElementChild.style.backgroundImage='url("'+it.portada+'")';
    }
    if(!video&&!it.src)GAL.retryPhoto?.(it.id,ph.querySelector('.photo-status'));
    if(repoPhotoStates.has(it.src)){
      ph.classList.add('photo-bg-status');ph.append(repoPhotoStatus(it.src));
    }
    if(GAL.canEdit){const d=document.createElement('button');d.className='del';buttonIcon(d,'trash','Borrar '+tipo);
      d.onclick=e=>{e.stopPropagation();confirmAction(d,'Quitar '+tipo,()=>{GAL.remove(it.id)})};s.append(d)}
    if(!video&&it.src)keyboardClick(ph.querySelector('img'),'Ampliar foto '+(i+1));
    s.addEventListener('click',()=>openLB(i,false,ph.querySelector('img')));
    if(!video&&it.own&&!it.src)alAcercarseFoto(s,()=>GAL.loadPhoto?.(it.id));
    car.appendChild(s);
  });
  carPad(); if(keep)car.scrollLeft=sl;
  renderViewer();
  carCount();
}
function renderViewer(){
  frame.querySelectorAll(':scope > img').forEach(im=>im.remove()); dots.innerHTML='';
  const sh=GAL.items;
  sh.forEach(it=>{const im=new Image();if(!esVideoMomento(it)&&it.src)im.dataset.s=it.src;im.alt='Foto de un momento';im.decoding='async';frame.appendChild(im)});
  if(sh.length<=20)sh.forEach(()=>dots.appendChild(document.createElement('i')));
  if(lb.classList.contains('open')&&sh.length){const k=lbOpenId!=null?sh.findIndex(x=>x.id===lbOpenId):-1;show(k>=0?k:Math.min(cur,sh.length-1))}
  if(lb.classList.contains('open')&&!sh.length)closeLB();
}
let lbOpenId=null;
addEventListener('scroll',()=>document.body.classList.toggle('scrolled',scrollY>40),{passive:true});
const fmtShort=t=>t?new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'short'}):'';
function carCount(){document.getElementById('carCount').textContent=GAL.items.length?`${carIdx+1} / ${GAL.items.length}`:'';try{window.dispatchEvent(new Event('carmove'))}catch(e){}}
const slideW=s=>parseFloat(getComputedStyle(s).width)||s.offsetWidth;
function carStep(){const s=car.children[0];return s?slideW(s)+14:300}
function carPad(){const s=car.children[0];if(!s)return;const p=Math.max(0,(car.clientWidth-slideW(s))/2);car.style.paddingLeft=car.style.paddingRight=p+'px'}
window.addEventListener('resize',carPad);
car.addEventListener('scroll',()=>{const k=Math.round(car.scrollLeft/carStep());if(k!==carIdx){carIdx=Math.max(0,Math.min(GAL.items.length-1,k));[...car.children].forEach((c,i)=>c.classList.toggle('on',i===carIdx));carCount()}},{passive:true});
const carGo=k=>{car.scrollTo({left:k*carStep(),behavior:'smooth'})};
document.getElementById('carPrev').onclick=()=>carGo(carIdx>0?carIdx-1:GAL.items.length-1);
document.getElementById('carNext').onclick=()=>carGo(carIdx<GAL.items.length-1?carIdx+1:0);
let lastTouch=0; ['pointerdown','touchstart','wheel'].forEach(ev=>car.addEventListener(ev,()=>lastTouch=Date.now(),{passive:true}));
let carVis=false; new IntersectionObserver(es=>es.forEach(e=>carVis=e.isIntersecting),{threshold:.4}).observe(car);
sectionInterval('momentos',()=>{if(carVis&&Date.now()-lastTouch>7000&&GAL.items.length>1&&!lb.classList.contains('open'))carGo(carIdx<GAL.items.length-1?carIdx+1:0)},4500);
let videoAbierto=null;
function cerrarVideoMomento(){
  videoAbierto?.querySelector('video')?.pause();
  videoAbierto?.remove();
  videoAbierto=null;
}
function mostrarVideoMomento(it){
  if(videoAbierto?.dataset.id===it.id)return;
  cerrarVideoMomento();
  const panel=document.createElement('div');
  panel.className='gal-video-player';
  panel.dataset.id=it.id;
  const video=document.createElement('video');
  video.controls=true;
  video.playsInline=true;
  video.preload='none';
  video.setAttribute('aria-label','Video de un momento');
  const status=document.createElement('span');
  status.setAttribute('role','status');
  panel.append(video,status);
  frame.append(panel);
  videoAbierto=panel;
  async function cargar(){
    status.textContent='Cargando video…';
    try{
      const src=await GG.media(it.id,it.mt);
      if(panel!==videoAbierto)return;
      video.src=src;
      status.textContent='';
    }catch(e){
      const retry=document.createElement('button');
      retry.type='button';
      retry.className='btn small';
      retry.textContent='No se pudo cargar · Reintentar';
      retry.onclick=cargar;
      status.replaceChildren(retry);
    }
  }
  video.onerror=()=>{status.textContent='No se pudo reproducir este video'};
  void cargar();
}
function show(i){
  const shown=GAL.items, n=shown.length; if(!n)return; cur=(i+n)%n;
  lbOpenId=shown[cur].id??null;
  const video=esVideoMomento(shown[cur]);
  if(video){clearInterval(timer);mostrarVideoMomento(shown[cur])}else cerrarVideoMomento();
  const ims=frame.querySelectorAll(':scope > img');
  /* solo se cargan la foto actual y sus vecinas */
  [cur,cur+1,cur-1].forEach(k=>{
    const i=(k+n)%n, im=ims[i], it=shown[i];
    if(esVideoMomento(it))return;
    if(im&&!im.getAttribute('src')&&im.dataset.s)im.src=im.dataset.s;
    if(it.own&&!it.src)GAL.loadPhoto?.(it.id);
    else if(repoPhotoStates.has(it.src))void loadRepoPhoto(it.src);
  });
  ims.forEach((im,k)=>{im.classList.remove('on');if(!video&&k===cur){void im.offsetWidth;im.classList.add('on')}});
  frame.querySelector('.photo-status')?.remove();
  if(repoPhotoStates.has(ims[cur]?.dataset.s))frame.append(repoPhotoStatus(ims[cur].dataset.s));
  else if(!video&&!shown[cur].src){
    const status=document.createElement('span');status.className='photo-status';
    GAL.retryPhoto?.(shown[cur].id,status);frame.append(status);
  }
  dots.querySelectorAll('i').forEach((d,k)=>d.classList.toggle('on',k===cur));
  lb.querySelector('.lb-count').textContent=`${cur+1} / ${n}`;
  window.dispatchEvent(new Event('visor-foto'));
}
function openLB(i,auto,origen){
  const inicial=!lb.classList.contains('open');
  if(inicial){
    if(!galMounted)renderViewer();
    lbMovimiento.limpiar();
    lbOrigen=origen?{img:origen,id:GAL.items[i]?.id}:null;
    lb.classList.toggle('pelicula',auto);
    lb.inert=false;
  }
  const rect=inicial&&puedeAnimar()?origenFoto(origen):null;
  lb.classList.add('open');show(i);clearInterval(timer);
  if(inicial&&!videoAbierto)lbMovimiento.animar(frame.querySelector('img.on'),rect);
  if(origen)lb.querySelector('.lb-close').focus({preventScroll:true});
  NAV_HISTORY.open('foto-perfil');
  if(auto&&!videoAbierto)timer=setInterval(()=>show(cur+1),4000);
}
function closeLB(){
  const img=frame.querySelector('img.on');
  const origen=lbOrigen?.id===lbOpenId?lbOrigen?.img:null;
  const rect=puedeAnimar()?origenFoto(origen):null;
  const animacion=lb.classList.contains('open')&&!videoAbierto?lbMovimiento.animar(img,rect,true):null;
  cerrarVideoMomento();
  lb.classList.remove('open');
  lb.inert=true;
  clearInterval(timer);
  if(origen?.isConnected&&origen.tabIndex>=0&&!document.body.classList.contains('locked'))origen.focus({preventScroll:true});
  const fin=()=>{
    lbMovimiento.limpiar();
    window.dispatchEvent(new Event('visor-foto'));
  };
  if(animacion)animacion.onfinish=fin;else fin();
  NAV_HISTORY.close('foto-perfil');
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&lb.classList.contains('open')){e.preventDefault();closeLB()}
});
lb.addEventListener('focusin',()=>clearInterval(timer));
lb.querySelector('.lb-close').onclick=closeLB;
NAV_HISTORY.overlay('foto-perfil',()=>{const i=GAL.items.findIndex(item=>item.id===lbOpenId);if(i>=0)openLB(i,false)},()=>{if(!lb.inert)closeLB()});
document.getElementById('lbPrev').onclick=()=>{clearInterval(timer);show(cur-1)};
document.getElementById('lbNext').onclick=()=>{clearInterval(timer);show(cur+1)};
document.getElementById('playShow').onclick=()=>{openLB(0,true);burst(25)};
let sx=null;
frame.addEventListener('touchstart',e=>{sx=e.target.closest('video')?null:e.touches[0].clientX},{passive:true});
frame.addEventListener('touchend',e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40){clearInterval(timer);show(cur+(dx<0?1:-1))}sx=null});
LAZY('momentos',()=>{galMounted=true;galRender()});

/* --- Fotos que sube Ale (cada foto en su propio gist privado y cifrado) --- */
(function(){
  const K=C.kanban||{}; if(!(K.gist&&K.token)){actualizarCacheGaleria();return}
  GAL.canEdit=!PV_MODE;
  const st=document.getElementById('carSt'), add=document.getElementById('carAdd'), file=document.getElementById('carFile');
  add.hidden=!GAL.canEdit;
  let idx=[], guardados=null;
  async function pullIdx(force){const o=await GG.pull('fotos.bin',force);return (o&&o.fotos)||[]}
  const merge=(a,b)=>{const m={};[...a,...b].forEach(x=>{if(x&&x.id&&(!m[x.id]||(x.u||0)>(m[x.id].u||0)))m[x.id]=x});return Object.values(m)};
  const pendingPrefix='fotos-pend:';
  let indexSync=Promise.resolve();
  const pendingReports=new Set();
  function serializeIndex(fn){
    const job=indexSync.then(fn);
    indexSync=job.catch(()=>{});
    return job;
  }
  async function savePending(item){
    const key=pendingPrefix+UID();
    const bytes=await encBuf(new TextEncoder().encode(JSON.stringify({gist:K.gist,item})));
    if(cacheCerrada)return false;
    localStorage.setItem(key,b64(bytes));
    return true;
  }
  function syncPending(){
    return serializeIndex(async()=>{
      if(PV_MODE||cacheCerrada)return false;
      const pending=[];
      for(const key of Object.keys(localStorage).filter(k=>k.startsWith(pendingPrefix))){
        try{
          const {gist,item}=await decodeContent(bytesCache(localStorage.getItem(key)));
          if(gist===K.gist&&item?.id)pending.push({key,item});
        }catch(e){}
      }
      if(!pending.length||cacheCerrada)return false;
      let remote;
      const written=await GG.update('fotos.bin',r=>{
        remote=r?.fotos||[];
        const ids=new Set(remote.map(x=>x.id));
        const additions=pending.filter(({item})=>!ids.has(item.id));
        if(!cacheCerrada&&additions.length)return {fotos:merge(remote,additions.map(({item})=>item))};
      });
      if(written&&!cacheCerrada)remote=await pullIdx(true);
      if(cacheCerrada)return false;
      const ids=new Set(remote.map(x=>x.id));
      for(const {key,item} of pending){
        if(!ids.has(item.id))continue;
        localStorage.removeItem(key);
      }
      idx=merge(idx,remote);
      GAL.ok=true;
      guardarIndice();apply();
      return pending.some(({item})=>!ids.has(item.id));
    });
  }
  const retryPending=()=>{
    if(PV_MODE||cacheCerrada||navigator.onLine===false)return;
    const retryKey='galeria:indice';
    return syncPending().then(remaining=>{
      if(!cacheCerrada&&!add.disabled)pendingReports.forEach(report=>report());
      if(!remaining)GG.ok(retryKey);
      else if(!cacheCerrada)GG.retry(retryKey,retryPending);
    }).catch(()=>{if(!cacheCerrada)GG.retry(retryKey,retryPending)});
  };
  const indexKey='fotos-ale-cache';
  let indexWrites=Promise.resolve();
  function guardarIndice(){
    if(PV_MODE||cacheCerrada)return;
    const snapshot=JSON.stringify({gist:K.gist,fotos:idx});
    indexWrites=indexWrites.then(async()=>{
      const encrypted=await encBuf(new TextEncoder().encode(snapshot));
      if(!cacheCerrada)LS.set(indexKey,b64(encrypted));
    }).catch(()=>{});
  }
  async function leerIndice(){
    try{
      const saved=LS.get(indexKey);
      if(!saved)return null;
      const data=JSON.parse(new TextDecoder().decode(await decBuf(Uint8Array.from(atob(saved.trim()),c=>c.charCodeAt(0)).buffer)));
      if(data.gist===K.gist&&Array.isArray(data.fotos))return data.fotos;
    }catch(e){}
    return null;
  }
  const photoLoads=new Map();
  /* Varias fotos que llegan juntas se pintan de una vez. */
  let llegadas=0, llegoAlguna=false;
  function pintarLlegadas(ok){
    llegoAlguna||=ok;
    llegadas||=setTimeout(()=>{
      const avisar=llegoAlguna;
      llegadas=0;llegoAlguna=false;
      galRender(true);
      if(avisar)window.dispatchEvent(new CustomEvent('foto-lista',{detail:{}}));
    },16);
  }
  // Última revisión de cada foto en el índice: «Mostrar de nuevo las fotos ocultas» la sube al restaurar.
  GAL.mediaU=id=>+(idx.find(x=>x.id===id)?.u)||0;
  function apply(){
    const own=idx.filter(x=>!x.x&&!String(x.id).startsWith('r:')).sort((a,b)=>b.a-a.a);
    const hid=new Set(idx.filter(x=>x.x&&String(x.id).startsWith('r:')).map(x=>x.id));
    const old={}; GAL.items.filter(x=>x.own).forEach(x=>old[x.id]=x.src);
    const base=[...own.map(x=>({...x,own:true,src:old[x.id]||''})),...GAL.repo.filter(x=>!hid.has(x.id))];
    // «Reordenar cuadrícula»: las fotos con orden elegido (o) van en ese orden; las nuevas, sin orden, quedan arriba.
    const ord=new Map(idx.filter(x=>!x.x&&Number.isFinite(x.o)).map(x=>[x.id,x.o]));
    GAL.items=ord.size?[...base.filter(x=>!ord.has(x.id)),...base.filter(x=>ord.has(x.id)).sort((a,b)=>ord.get(a.id)-ord.get(b.id))]:base;
    actualizarCacheGaleria();
    carIdx=Math.min(carIdx,Math.max(0,GAL.items.length-1));
    galRender(true);
    window.dispatchEvent(new Event('indice-fotos'));
  }
  function load(id,retry=false){
    const it=GAL.items.find(x=>x.id===id);
    if(!it||esVideoMomento(it))return Promise.resolve('');
    if(it.src)return Promise.resolve(it.src);
    const pending=photoLoads.get(id);
    if(pending&&pending!=='failed')return pending;
    if(pending==='failed'&&!retry)return Promise.resolve('');
    const job=(async()=>{
      const local=await fotosSinRed.get(id);
      if(local)try{return URL.createObjectURL(new Blob([await decBuf(local)],{type:'image/jpeg'}))}catch(e){}
      if(navigator.onLine===false)return '';
      return GG.photo(id,'image/jpeg',bytes=>fotosSinRed.save(id,bytes));
    })().catch(()=>'').then(src=>{
      if(src)photoLoads.delete(id);else photoLoads.set(id,'failed');
      const current=GAL.items.find(x=>x.id===id);
      if(current){
        current.src=src;
        pintarLlegadas(!!src);
      }
      return src;
    });
    photoLoads.set(id,job);
    return job;
  }
  GAL.loadPhoto=load;
  GAL.retryPhoto=(id,status)=>{
    paintPhotoStatus(status,photoLoads.get(id)==='failed'?()=>{
      paintPhotoStatus(status);load(id,true);
    }:null);
  };
  /* Guarda el orden de la cuadrícula para los dos (solo Jon). ids: todas las fotos y videos en el orden nuevo. */
  GAL.reorder=ids=>serializeIndex(async()=>{
    if(PV_MODE||VIEWER()!=='yo'||cacheCerrada)return false;
    const t=Date.now();
    // Solo se cambia «o» sobre lo que hay en GitHub: un borrado que llegó mientras se acomodaba sigue borrado.
    const written=await GG.update('fotos.bin',r=>{
      const fotos=(r?.fotos||[]).map(x=>({...x})), byId=new Map(fotos.map(x=>[x.id,x]));
      ids.forEach((id,i)=>{
        const x=byId.get(id);
        if(x){if(!x.x){x.o=i;x.u=Math.max(t,(+x.u||0)+1)}}
        else if(String(id).startsWith('r:'))fotos.push({id,a:t,o:i,u:t});
      });
      return {fotos};
    });
    if(cacheCerrada)return false;
    idx=merge(idx,written?.fotos||[]);
    guardarIndice();apply();
    return true;
  });
  const POR_BORRAR='fotos-por-borrar';
  async function limpiarAdjuntos(...nuevos){
    let ids=nuevos;
    try{ids=[...new Set([...JSON.parse(LS.get(POR_BORRAR)||'[]'),...nuevos])]}catch(e){}
    LS.set(POR_BORRAR,JSON.stringify(ids));
    for(const id of ids)try{
      const r=await GG.removePhoto(id);
      if(r.ok||r.status===404)ids=ids.filter(x=>x!==id);
    }catch(e){}
    LS.set(POR_BORRAR,JSON.stringify(ids));
  }
  if(GG.on&&!PV_MODE&&(LS.get(POR_BORRAR)||'[]')!=='[]')setTimeout(limpiarAdjuntos,5000);
  GAL.remove=id=>serializeIndex(async()=>{
    if(PV_MODE||cacheCerrada)return false;
    const isRepo=String(id).startsWith('r:');
    try{
      let tombstone;
      const written=await GG.update('fotos.bin',r=>{
        const fotos=merge(guardados?idx.filter(x=>x.id===id):idx,r?.fotos||[]), previous=fotos.find(item=>item.id===id), now=Date.now();
        tombstone={a:now,...previous,id,x:1,u:Math.max(now,(+previous?.u||0)+1)};
        return {fotos:merge(fotos,[tombstone])};
      },(_,confirmed)=>GG.contains([tombstone],confirmed?.fotos,(_,item)=>item.x===1));
      if(cacheCerrada)return false;
      idx=merge(idx,written.fotos);
      guardarIndice();apply();
      // El archivo se borra al final: si algo falla antes, la foto sigue completa.
      if(!isRepo)await limpiarAdjuntos(id);
      st.textContent=esVideoMomento(tombstone)?'Video quitado':'Foto quitada';
      return true;
    }catch(e){
      st.textContent='No se pudo quitar ahorita, intenta de nuevo';
      return false;
    }
  });
  add.onclick=()=>file.click();
  file.onchange=()=>{const fs=[...file.files]; file.value='';window.PUBS?.compose(fs)};
  GAL.uploadPublication=(files,options)=>upFiles(files,files.length,0,[],options);
  window.__sharePhotos=list=>{if(PV_MODE)return;const fs=(list||[]).map(d=>{const b=atob(String(d).split(',')[1]||'');const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type:'image/jpeg'})});if(!fs.length)return;GOTO('momentos');
    // otra app puede mandar fotos: se suben solo si tú confirmas
    const q=document.createElement('div');q.className='sh-ask';q.setAttribute('role','dialog');q.setAttribute('aria-label','Compartir fotos');const n=fs.length;
    q.innerHTML=`<b>¿Subir ${n} ${n===1?'foto compartida':'fotos compartidas'} a nuestras fotos?</b><div class="sh-th"></div><div class="sh-b"><button class="no">Cancelar</button><button class="si">Subir</button></div>`;
    const th=q.querySelector('.sh-th'),tu=[];fs.slice(0,6).forEach(f=>{const im=new Image(),u=URL.createObjectURL(f);tu.push(u);im.loading='lazy';im.decoding='async';im.src=u;im.alt='Vista previa de la foto compartida';th.append(im)});
    const rv=()=>tu.forEach(u=>{try{URL.revokeObjectURL(u)}catch(e){}});
    q.querySelector('.no').onclick=()=>{q.remove();rv()};q.querySelector('.si').onclick=()=>{q.remove();rv();upFiles(fs)};
    document.body.append(q)};
  const videoChunk=700*1024, videoMax=5*1024*1024;
  async function prepararVideo(file){
    if(file.size>videoMax)return {note:'El video es muy pesado; prueba uno más corto'};
    const video=document.createElement('video'), url=URL.createObjectURL(file);
    video.preload='auto';
    return new Promise(resolve=>{
      const formato='No pudimos abrir el video. Prueba con otro';
      let valido=false;
      const timer=setTimeout(()=>finish(valido?{}:{note:formato}),12000);
      function finish(result){
        clearTimeout(timer);
        video.onloadedmetadata=video.onloadeddata=video.onerror=null;
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
        resolve(result);
      }
      video.onerror=()=>finish({note:formato});
      video.onloadedmetadata=()=>{
        const {duration,videoWidth}=video;
        const note=!Number.isFinite(duration)||duration<=0||!videoWidth?formato:
          duration>15?'Elige un video de hasta 15 segundos':'';
        if(note)finish({note});
        else valido=true;
      };
      video.onloadeddata=()=>{
        const cover=document.createElement('canvas');
        const scale=160/Math.max(video.videoWidth,video.videoHeight);
        cover.width=Math.max(1,Math.round(video.videoWidth*scale));
        cover.height=Math.max(1,Math.round(video.videoHeight*scale));
        try{
          cover.getContext('2d').drawImage(video,0,0,cover.width,cover.height);
          finish({portada:cover.toDataURL('image/jpeg',.65)});
        }catch(e){finish({})}
      };
      video.src=url;
    });
  }
  async function upFiles(fs,total=fs.length,done=0,older=[],options={}){
    if(PV_MODE||cacheCerrada||add.disabled||!fs.length)return;
    add.disabled=true;
    options.busy?.(true);
    const showProgress=message=>{
      st.textContent=message;
      const status=options.status?.();
      if(status)status.textContent=message;
    };
    const failed=[], notes=new Set(), batch=[...older];
    try{
      await GAL.ready;
      for(const [i,file] of fs.entries()){
        if(cacheCerrada)return;
        const video=esVideoMomento({mt:file.type});
        showProgress(`Subiendo ${video?'video':'foto'} ${i+1} de ${fs.length}…`);
        let id;
        try{
          const {note,portada}=video?await prepararVideo(file):{};
          if(note){notes.add(note);continue}
          const blob=video?file:await GG.shrink(file);
          if(cacheCerrada)return;
          let cifrada;
          id=video?await GG.newPhoto(blob,videoChunk):
            await GG.newPhoto(blob,blob.size,bytes=>{cifrada=bytes});
          const now=Date.now(), item={id,a:now,u:now,mt:blob.type};
          if(portada)item.portada=portada;
          if(!await savePending(item))return;
          batch.push(item);
          options.uploaded?.(file,id);
          if(cifrada)void fotosSinRed.save(id,cifrada);
        }catch(e){
          if(id)notes.add('El archivo subió, pero no se pudo guardar su registro en este dispositivo.');
          else failed.push(file);
          if(e.message==='formato')notes.add('Si alguna foto tiene un formato incompatible, prueba con JPG.');
        }
      }
      const publication=options.publish?.();
      let publicationPending=Boolean(publication);
      if(batch.length){
        showProgress('Confirmando el registro de la subida…');
        await syncPending().catch(()=>{});
        if(cacheCerrada)return;
      }
      let pending=batch, notified=false;
      const report=()=>{
        const indexed=new Set(idx.filter(x=>!x.x).map(x=>x.id));
        const confirmed=pending.filter(item=>indexed.has(item.id));
        pending=pending.filter(item=>!indexed.has(item.id));
        done+=confirmed.length;
        const ready=!pending.length&&!publicationPending;
        const uploaded=options.publish?(ready&&!notified?batch:[]):confirmed;
        if(uploaded.length){
          notified=true;
          const okN=uploaded.length, huboVideo=uploaded.some(esVideoMomento);
          const autor=VIEWER()==='yo'?C.yo:C.ella;
          const medios=huboVideo?(okN===1?'un video':'nuevos momentos'):(okN===1?'una foto':okN+' fotos');
          avisar(`📷 ${autor} subió ${medios} al carrusel`,'foto');
          carIdx=0;galRender();car.scrollLeft=0;burst(25);
        }
        const messages=[...notes];
        if(pending.length)messages.push('Falta confirmar el registro de la subida.');
        if(publicationPending)messages.push('Falta confirmar la publicación. Se reintentará automáticamente.');
        if(!pending.length)pendingReports.delete(report);
        const retry=(files,total,done)=>{
          if(add.disabled)return;
          pendingReports.delete(report);
          return upFiles(files,total,done,pending,options);
        };
        const message=messages.join(' · '), status=options.status?.();
        const retryable=options.publish&&!ready?[]:failed;
        photoBatchResult(st,done,total,retryable,retry,message);
        if(status)photoBatchResult(status,done,total,retryable,retry,message);
        options.result?.(ready&&done===total);
      };
      pendingReports.add(report);
      report();
      publication?.then(()=>{publicationPending=false;if(!cacheCerrada)report()});
      if(pending.length)GG.retry('galeria:indice',retryPending);
    }finally{add.disabled=false;options.busy?.(false)}
  }
  async function refreshIdx(force){
    const remote=await pullIdx(force);
    const before=JSON.stringify(idx);
    if(guardados){
      // Lo que solo estaba en la copia del celular ya no existe.
      const vigentes=new Set(remote.map(x=>x.id));
      idx=idx.filter(x=>vigentes.has(x.id)||!guardados.has(x.id));
      guardados=null;
    }
    idx=merge(idx,remote);
    if(!GAL.ok||JSON.stringify(idx)!==before)apply();
    GAL.ok=true;
    guardarIndice();
  }
  GAL.ready=(async()=>{
    // Primero la lista guardada en el celular, para no esperar a GitHub; lo nuevo se suma al llegar.
    const saved=await leerIndice();
    GAL.ok=false;
    if(saved){
      guardados=new Set(saved.map(x=>x.id));
      idx=merge(idx,saved);apply();
      if(navigator.onLine!==false)void refreshIdx().catch(()=>{});
      return;
    }
    if(navigator.onLine!==false)try{await refreshIdx();return}catch(e){}
    actualizarCacheGaleria();
  })();
  if(!PV_MODE)GAL.ready.then(retryPending);
  const refresh=force=>GAL.ready.then(()=>{
    if(galMounted&&sectionActive(document.getElementById('momentos')))galRender(true);
    if(navigator.onLine!==false)return refreshIdx(force);
  }).catch(()=>{});
  GAL.refresh=refresh;
  window.addEventListener('online',()=>{
    photoLoads.forEach((state,id)=>{if(state==='failed')photoLoads.delete(id)});
    if(PV_MODE)refresh();
    else GAL.ready.then(retryPending);
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  // Solo el índice: apply() pinta si hubo cambios, sin mover lo que se está viendo.
  alLlegarDatos('fotos.bin',()=>GAL.ready.then(()=>refreshIdx()).catch(()=>false),()=>!document.querySelector('.lb.open'));
})();

