const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}}};
function ghRepo(){
  try{const o=JSON.parse(LS.get('gh-repo')||'null'); if(o&&o.owner&&o.repo){if(o.repo==='ale-meses')o.repo='nuestro-lugar';return o}}catch(e){}
  const h=location.hostname;
  if(h.endsWith('.github.io')){
    const owner=h.split('.')[0], seg=location.pathname.split('/').filter(Boolean)[0];
    return {owner, repo:(seg&&!/\.html?$/.test(seg))?seg:h, branch:'main'};
  }
  // copia en Vercel (por si la compañía de celular no llega a GitHub): el repositorio es el mismo
  if(/(^|\.)vercel\.app$/.test(h))return {owner:'Jonatan-Montiel',repo:'nuestro-lugar',branch:'main'};
  return null;
}
const ghToken=()=>LS.get('gh-token')||'';
/* ---- Vencimiento de los dos tokens de GitHub (Planes Ale / Editor app Ale) ---- */
const TOK=(()=>{
  const DEF={planes:'2027-11-20',editor:'2027-11-22'}, NAME={planes:'Planes Ale',editor:'Editor app Ale'};
  const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const hash=t=>{let x=5381;t=String(t);for(let i=0;i<t.length;i++)x=((x<<5)+x+t.charCodeAt(i))|0;return String(x>>>0)}; /* huella corta: el token no se guarda */
  const okD=v=>/^\d{4}-\d\d-\d\d$/.test(v||'');
  const tokOf=(k,C)=>k==='editor'?ghToken():((C&&C.kanban&&C.kanban.token)||'');
  /* fecha que GitHub informó para ESTE token (cabecera github-authentication-token-expiration), si se pudo leer */
  function hdr(k,tok){try{if(!tok)return '';const o=JSON.parse(LS.get('tok-exp-'+k)||'null');return o&&o.f===hash(tok)&&okD(o.v)?o.v:''}catch(e){return ''}}
  function ymd(k,C){const tok=tokOf(k,C);if(!tok)return '';const h=hdr(k,tok);if(h)return h;
    const sv=k==='editor'?LS.get('gh-token-vence'):(C&&C.kanban&&C.kanban.vence);return okD(sv)?sv:DEF[k]}
  const days=y=>Math.ceil((Date.parse(y+'T00:00:00-06:00')-Date.now())/864e5);
  function info(k,C){const y=ymd(k,C);return y?{k,ymd:y,days:days(y),name:NAME[k]}:null}
  const pretty=y=>{const a=y.split('-').map(Number);return a[2]+' '+MES[a[1]-1]+' '+a[0]};
  const text=e=>e.days>0?`🔑 Tu token «${e.name}» vence en ${e.days} ${e.days===1?'día':'días'} (${pretty(e.ymd)}). Renuévalo en GitHub y pégalo en ✏️ Editar.`
    :`🔑 Tu token «${e.name}» ya venció (${pretty(e.ymd)}). Renuévalo en GitHub y pégalo en ✏️ Editar.`;
  function note(tok,v){const m=/^(\d{4}-\d\d-\d\d)/.exec(String(v||''));if(!m||!tok)return;
    const k=tok===ghToken()?'editor':(window.__planesTok&&tok===window.__planesTok)?'planes':null;if(!k)return;
    if(hdr(k,tok)===m[1])return;
    LS.set('tok-exp-'+k,JSON.stringify({f:hash(tok),v:m[1]}));if(k==='editor')LS.set('gh-token-vence',m[1]);
    try{window.dispatchEvent(new CustomEvent('tokexp',{detail:{k,v:m[1]}}))}catch(e){}}
  return {DEF,NAME,info,text,pretty,note,hdr,ymd,okD};
})();
/* Las consultas del respaldo automático y del historial omiten el registro de vencimiento para dejar intacto el borrador. */
const fetchGitHubRead=window.fetch.bind(window);
/* lee la cabecera de vencimiento de las demás peticiones a api.github.com (si CORS la deja leer) */
if(!PV_MODE){window.fetch=function(u,o){const p=fetchGitHubRead(u,o);
  try{const url=String((u&&u.url)||u||'');if(url.startsWith('https://api.github.com/')){const hd=(o&&o.headers)||(u&&u.headers)||{};
    const a=String((hd.get?hd.get('Authorization'):hd.Authorization)||''),tok=a.replace(/^Bearer\s+/i,'');
    if(tok)p.then(r=>{try{const v=r.headers.get('github-authentication-token-expiration');if(v)TOK.note(tok,v)}catch(e){}},()=>{})}}catch(e){}
  return p}}
/* ---- Llave secreta: viaja en el link (#k=…), nunca en el repositorio ---- */
const nuevaLlave=location.hash.match(/k=([A-Za-z0-9_-]{40,})/)?.[1];
const llaveGuardada=LS.get('app-key');
const KEY_B64=nuevaLlave||llaveGuardada;
const cambioLlave=!!nuevaLlave&&nuevaLlave!==llaveGuardada;
const b64uDec=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
let KEYP=null;
const getKey=()=>KEYP||(KEYP=crypto.subtle.importKey('raw',b64uDec(KEY_B64),{name:'AES-GCM'},false,['encrypt','decrypt']));
// Canal de ntfy donde cada quien dice que está en línea.
const canalPresencia=async w=>{const d=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('nl-pr:'+KEY_B64+':'+w)));return 'nlpr'+[...d.slice(0,12)].map(b=>b.toString(16).padStart(2,'0')).join('')};
async function decBuf(buf){const u=new Uint8Array(buf);return crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},await getKey(),u.slice(12))}
async function encBuf(bytes){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await getKey(),bytes));const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return o}
const contenidoCache='nl-contenido-cifrado-v1', contenidoPath='data.bin';
const cacheChatRetirado=k=>/^chat-cache-\d{4}-\d{2}$/.test(k);
const cachePrivada=k=>['parajon-cache','notas-cache','voz-cache','juntos-cache','promesas-cache','pense-cache','profunda-cache','cuentas-cache','apuntes-cache','publicaciones-cache','ale-aperturas','ale-arranque-ms','perfil-foto-pend','perfil-foto-cache'].includes(k)||cacheChatRetirado(k);
const cachesMigradas=new Map();
let cacheCerrada=false, escrituraContenido;
const cacheVigente=()=>!PV_MODE&&!cacheCerrada&&LS.get('app-key')===KEY_B64;
const bytesCache=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
async function borrarContenidoLocal(){
  if(PV_MODE)return;
  try{
    // Se conservan las copias cifradas de la función retirada aunque cambie la llave.
    Object.keys(localStorage).filter(k=>k==='data-cache'||k==='data-cache-t'||(cachePrivada(k)&&!cacheChatRetirado(k)))
      .forEach(k=>localStorage.removeItem(k));
  }catch(e){}
  await Promise.allSettled([escrituraContenido]);
  try{await window.caches?.delete(contenidoCache)}catch(e){}
}
function leerCacheLocal(k){
  const raw=LS.get(k);
  if(raw?.startsWith('nl1:'))return cachesMigradas.get(k);
  try{return JSON.parse(raw||'null')}catch(e){}
}
function guardarCacheCifrada(k,datos){
  if(!cacheVigente())return;
  cachesMigradas.set(k,datos);
  return encBuf(new TextEncoder().encode(JSON.stringify(datos))).then(bytes=>{
    if(cacheVigente()&&cachesMigradas.get(k)===datos)LS.set(k,'nl1:'+b64(bytes));
  }).catch(()=>{});
}
function guardarMetricaAle(k,datos){
  if(PV_MODE||VIEWER()!=='ella'||!cacheVigente())return;
  guardarCacheCifrada(k,datos);
  window.dispatchEvent(new Event('metricas-ale'));
}
async function leerCachesMigradas(){
  let keys=[];
  try{keys=Object.keys(localStorage).filter(cachePrivada)}catch(e){}
  await Promise.all(keys.map(async k=>{
    const raw=LS.get(k);
    if(!raw?.startsWith('nl1:'))return;
    try{cachesMigradas.set(k,await decodeContent(bytesCache(raw.slice(4))))}catch(e){}
  }));
}
const rawURL=(R,p)=>`https://raw.githubusercontent.com/${R.owner}/${R.repo}/${R.branch||'main'}/${p}`;
/* letra de la canción: «[mm:ss.cc] línea» (con tiempo), «[CORO]» (encabezado) o línea sola */
function parseLetra(txt){const out=[];String(txt||'').split(/\r?\n/).forEach(l=>{l=l.trim();if(!l)return;
  let m=l.match(/^\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\]\s*(.*)$/);if(m){if(m[3])out.push({t:(+m[1])*60+(+m[2]),s:m[3]});return}
  m=l.match(/^\[([^\]]{1,30})\]$/);if(m){out.push({h:m[1]});return}
  out.push({t:null,s:l})});return out}
const PHOTO_CACHE=lruBlobs();
const fotosSinRed=(()=>{
  const nombre='nl-fotos-cifradas-v2', limite=navigator.connection?.saveData?30:600, maxBytes=3*1024*1024, maxNota=6*1024*1024, maxCancion=16*1024*1024;
  let opening, cerrada=false, recientes, indiceListo;
  let perfiles=new Set(), canciones;
  // «m:» son fotos de recuerdos de los tableros: no están en el índice de la galería y se conservan aparte.
  // «n:» son los adjuntos de las notas: pueden estar esperando internet y nunca se recortan.
  // «c:» son las canciones: se conservan mientras sigan en la lista.
  const conservarId=id=>/^[mn]:/.test(id)||(id.startsWith('c:')&&(!canciones||canciones.has(id)))||recientes?.has(id)||perfiles.has(id);
  const primerIndice=new Promise(resolve=>{indiceListo=resolve});
  function borrarBase(id){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.deleteDatabase(id);
      request.onsuccess=resolve;
      request.onerror=()=>reject(request.error);
    });
  }
  const cacheAnterior='fotos-v1';
  const rotar=()=>Promise.allSettled([borrarBase(nombre),borrarBase('nl-fotos-v1'),window.caches?.delete(cacheAnterior)]);
  const namespace=window.crypto?.subtle?.digest('SHA-256',new TextEncoder().encode(nombre+':'+KEY_B64))
    ?.then(hash=>b64(new Uint8Array(hash)));
  async function open(){
    if(cerrada)return;
    if(!opening)opening=(async()=>{
      if(PV_MODE&&(!indexedDB.databases||!(await indexedDB.databases()).some(db=>db.name===nombre)))return;
      if(cerrada)return;
      return new Promise((resolve,reject)=>{
        const request=indexedDB.open(nombre,1);
        request.onupgradeneeded=()=>{
          if(PV_MODE){request.transaction.abort();return}
          request.result.createObjectStore('fotos',{keyPath:'id'});
        };
        request.onsuccess=()=>{
          const db=request.result;
          db.onversionchange=()=>{cerrada=true;db.close()};
          resolve(db);
        };
        request.onerror=()=>reject(request.error);
      });
    })();
    return opening;
  }
  async function recortarCacheAnterior(){
    try{
      if(cerrada||!await window.caches?.has(cacheAnterior))return;
      const cache=await window.caches.open(cacheAnterior), requests=await cache.keys();
      const urls=new Set([...recientes].filter(id=>id.startsWith('r:'))
        .map(id=>new URL(id.slice(2),document.baseURI).href));
      await Promise.all(requests.filter(req=>!urls.has(req.url)).map(req=>cache.delete(req)));
    }catch(e){}
  }
  async function operar(modo,operacion){
    try{
      if(!namespace)return;
      const prefijo=(await namespace)+':', db=await open();
      if(!db||cerrada)return;
      const tx=db.transaction('fotos',modo);
      return await new Promise((resolve,reject)=>{
        const request=operacion(tx.objectStore('fotos'),prefijo);
        tx.oncomplete=()=>resolve(request?.result);
        tx.onabort=()=>reject(tx.error);
      });
    }catch(e){}
  }
  function recortarFotos(){
    void operar('readwrite',(store,prefijo)=>{
      const request=store.openKeyCursor();
      request.onsuccess=()=>{
        const cursor=request.result;
        if(!cursor)return;
        const key=cursor.primaryKey;
        if(key.startsWith(prefijo)&&!conservarId(key.slice(prefijo.length)))store.delete(key);
        cursor.continue();
      };
    });
  }
  return {
    rotar,
    limpiarAnterior(){void borrarBase('nl-fotos-v1').catch(()=>{})},
    idsRecientes(){return [...(recientes||[])]},
    async get(id){
      return (await operar('readonly',(store,prefijo)=>store.get(prefijo+id)))?.bytes;
    },
    async tiene(id){return await operar('readonly',(store,prefijo)=>store.getKey(prefijo+id))!==undefined},
    conservar(ids){
      if(PV_MODE)return;
      recientes=new Set([...new Set(ids)].slice(0,limite));
      indiceListo();
      void recortarCacheAnterior();
      recortarFotos();
    },
    conservarPerfil(ids){
      if(PV_MODE)return;
      if(ids.length===perfiles.size&&ids.every(id=>perfiles.has(id)))return;
      perfiles=new Set(ids);
      if(recientes)recortarFotos();
    },
    conservarCanciones(ids){
      if(PV_MODE||(canciones&&ids.length===canciones.size&&ids.every(id=>canciones.has(id))))return;
      canciones=new Set(ids);
      if(recientes)recortarFotos();
    },
    async leerAnterior(path){
      if(cerrada||(!PV_MODE&&(cambioLlave||(recientes&&!recientes.has('r:'+path)))))return;
      try{return await (await window.caches?.match(path,{cacheName:cacheAnterior}))?.arrayBuffer()}catch(e){}
    },
    async save(id,bytes){
      const nota=id.startsWith('n:'), cancion=id.startsWith('c:');
      // Las canciones largas vienen en partes.
      const total=[bytes].flat().reduce((n,parte)=>n+parte.byteLength,0);
      if(PV_MODE||total>(nota?maxNota:cancion?maxCancion:maxBytes))return;
      if(!nota&&!cancion)await primerIndice;
      if(!conservarId(id))return;
      return operar('readwrite',(store,prefijo)=>{
        if(conservarId(id))return store.put({id:prefijo+id,bytes});
      });
    },
    quitar:id=>operar('readwrite',(store,prefijo)=>store.delete(prefijo+id)),
    async borrar(){
      if(PV_MODE)return;
      cerrada=true;
      try{(await opening)?.close()}catch(e){}
      await rotar();
    }
  };
})();
const repoPhotoStates=new Map();
const fotosCerca=new WeakMap();
function alAcercarseFoto(el,load){
  fotosCerca.set(el,load);
  el.dataset.fotoCerca='';
}
function observarFotosCerca(){
  const selector='[data-foto-cerca]', near=new Set();
  let running=0;
  function cargar(){
    if(document.hidden)return;
    for(const el of near){
      if(running>=6)break;
      near.delete(el);
      const load=fotosCerca.get(el);
      if(!el.isConnected||!load)continue;
      observer.unobserve(el);
      running++;
      Promise.resolve().then(load).finally(()=>{running--;cargar()}).catch(()=>{});
    }
  }
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(e=>{if(e.isIntersecting)near.add(e.target);else near.delete(e.target)});
    cargar();
  },{rootMargin:'800px'});
  function update(node){
    if(node.nodeType!==1)return;
    const targets=node.querySelectorAll(selector);
    function track(el){
      if(el.isConnected)observer.observe(el);
      else{observer.unobserve(el);near.delete(el)}
    }
    if(node.matches(selector))track(node);
    targets.forEach(track);
  }
  new MutationObserver(records=>records.forEach(record=>{
    record.removedNodes.forEach(update);record.addedNodes.forEach(update);
  })).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',cargar);
  window.addEventListener('online',()=>{
    document.querySelectorAll('[data-repo-photo]').forEach(el=>{
      const state=repoPhotoStates.get(el.dataset.repoPhoto);
      if(state&&!state.url){state.failed=false;observer.observe(el)}
    });
  });
}
function repoPhotoBg(el,src){
  el.style.backgroundImage=cssUrl(src);
  if(repoPhotoStates.has(src))el.append(repoPhotoStatus(src));
}
function repoPhotoStatus(ph){
  const status=document.createElement('span');status.className='photo-status';
  status.dataset.repoPhoto=ph;
  const state=repoPhotoStates.get(ph);
  paintPhotoStatus(status,state?.failed?()=>loadRepoPhoto(ph):null);
  alAcercarseFoto(status,()=>{if(!state?.failed)return loadRepoPhoto(ph)});
  return status;
}
function loadRepoPhoto(ph){
  const state=repoPhotoStates.get(ph);
  if(!state||state.url)return Promise.resolve(state?.url);
  if(state.loading)return state.loading;
  const labels=()=>[...document.querySelectorAll('[data-repo-photo]')].filter(el=>el.dataset.repoPhoto===ph);
  state.failed=false;
  labels().forEach(el=>paintPhotoStatus(el));
  state.loading=photoBlobURL(state.path).catch(()=>'').then(url=>{
    state.loading=null;state.failed=!url;
    if(url){
      state.url=url;labels().forEach(el=>el.remove());window.__fotoSwap?.(ph,url);
    }else labels().forEach(el=>paintPhotoStatus(el,()=>loadRepoPhoto(ph)));
    return url;
  });
  return state.loading;
}
async function photoBlobURL(p,type,ms){
  if(PHOTO_CACHE.has(p))return PHOTO_CACHE.get(p);
  if(!/\.bin$/.test(p))return p; // fotos antiguas sin cifrar
  const mostrar=plain=>PHOTO_CACHE.get(p)||PHOTO_CACHE.set(p,URL.createObjectURL(
    new Blob([plain],{type:type||'image/jpeg'})));
  const clave=(type?'c:':'r:')+p, guardada=await fotosSinRed.get(clave);
  if(guardada)try{return mostrar(await decBuf(guardada))}catch(e){}
  if(!type){
    const anterior=await fotosSinRed.leerAnterior(p);
    if(anterior)try{
      const plain=await decBuf(anterior);
      void fotosSinRed.save('r:'+p,anterior);
      return mostrar(plain);
    }catch(e){}
    if(navigator.onLine===false)return '';
  }
  try{
    const R=ghRepo(); let r=await fetchT(p,{cache:type&&!PV_MODE?'force-cache':'no-store'},ms||10000).catch(()=>null);
    if((!r||!r.ok)&&R)r=await fetchT(rawURL(R,p),{cache:type&&!PV_MODE?'default':'no-store'},ms||8000).catch(()=>null);
    if(!r||!r.ok)return '';
    const bytes=await r.arrayBuffer(), plain=await decBuf(bytes);
    void fotosSinRed.save(clave,bytes);
    return mostrar(plain);
  }catch(e){if(type)throw e;return ''}
}
const marcaCandado=()=>document.querySelector('#lock .lock-marca')?.outerHTML||'';
/* La marca sube desde donde estaba al cargar y aparece el teclado o la huella. */
function mostrarCandado(){
  const l=document.getElementById('lock'), marca=l.querySelector('.lock-marca'), antes=marca.getBoundingClientRect().top;
  document.getElementById('slowMsg')?.remove();
  l.classList.remove('booting');
  if(l.classList.contains('ses')||window.LITE||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  marca.animate([{transform:`translateY(${antes-marca.getBoundingClientRect().top}px)`},{transform:'none'}],{duration:450,easing:'cubic-bezier(.2,.8,.2,1)'});
}
function noKeyScreen(msg){
  try{if(window.AndroidApp&&!KEY_B64){window.AndroidApp.relink();return}}catch(e){}
  const l=document.getElementById('lock'); if(!l)return;
  l.classList.remove('booting');
  l.innerHTML=marcaCandado()+'<div class="lock-q">Esta app es privada</div><div class="lock-h" style="max-width:300px;margin:10px auto 0">'+msg+'</div>';
}
function inactiveScreen(c){
  const l=document.getElementById('lock'); if(!l)return;
  const e=t=>esc(t||'').replace(/\{ella\}/g,c.ella).replace(/\{yo\}/g,c.yo).replace(/\n/g,'<br>');
  l.classList.remove('booting');
  l.innerHTML=marcaCandado()+'<div class="lock-q">'+e(c.inactivaTitulo||'Página inactiva')+'</div><div class="lock-h" style="max-width:310px;margin:12px auto 0;line-height:1.3">'+e(c.inactivaTexto||'Esta página se desactivó por no entrar a verla.')+'</div>';
  const A=c.avisos||{};
  if(A.ntfy){const yo=VIEWER()==='yo';
    /* boot() no corre con la página inactiva, así que NTFY no existe aquí: envío mínimo local (una vez por día, nunca en vista previa) */
    let hoy='',ya=false;try{hoy=new Date().toISOString().slice(0,10);ya=localStorage.getItem('inactiva-avisado')===hoy}catch(_){}
    if(!yo&&!PV_MODE&&!ya){try{localStorage.setItem('inactiva-avisado',hoy)}catch(_){}
      const t=A.ntfy.trim(),title='Página inactiva para '+c.ella,message=c.ella+' intentó entrar, pero la página está inactiva';
      const go=b=>fetch(AVISO_ENVIO,{method:'POST',body:JSON.stringify(b)});
      const claro=()=>go({topic:t,title,message,tags:['zzz'],priority:4});
      let enc=false;try{const L=JSON.parse(localStorage.getItem('versiones-cache')||'[]');const x=L.find(y=>y.id==='yo'&&!y.x);enc=!!x&&(+String(x.v).replace(/\D/g,'')||0)>=26}catch(_){}
      (enc?encBuf(new TextEncoder().encode(JSON.stringify({t:title,m:message,ir:''}))).then(b=>{let x='';b.forEach(k=>x+=String.fromCharCode(k));return go({topic:t,title:'Nuestro lugar',message:'nl1:'+btoa(x),priority:4})}).catch(claro):claro()).catch(()=>{})}}
}
const ghH=tok=>Object.assign({Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},tok?{Authorization:'Bearer '+tok}:{});
// Estos objetos se publican con la misma forma que tenían en el archivo anterior.
const objetosHistoricos=new Set(['rasca','capsula','whatsapp']);
function mergeC(a,b){
  const o=JSON.parse(JSON.stringify(a));
  for(const k in (b||{})){
    const v=b[k];
    if(!objetosHistoricos.has(k)&&v&&typeof v==='object'&&!Array.isArray(v)&&o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])) o[k]=Object.assign({},o[k],v);
    else o[k]=v;
  }
  return o;
}
function fetchT(u,o,ms,request=fetch){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||10000);return request(u,Object.assign({},o||{},{signal:c.signal})).finally(()=>clearTimeout(t))}
function slowScreen(msg){
  const l=document.getElementById('lock'), pad=document.getElementById('pad'); if(!l||!pad||pad.children.length)return;
  let m=document.getElementById('slowMsg'); if(!m){m=document.createElement('div');m.id='slowMsg';m.style.cssText='margin-top:18px;max-width:300px;font-size:14px;opacity:.85;text-align:center';l.append(m)}
  m.innerHTML=msg+'<div><button class="btn small">Reintentar</button></div>';m.querySelector('button').onclick=()=>location.reload();
}
const openingTimer=setTimeout(()=>slowScreen('Está tardando más de lo normal en cargar…'),20000);
const DG=m=>{try{window.AndroidApp&&AndroidApp.diag&&AndroidApp.diag(m)}catch(e){}};
async function confirmarLlave(){
  if(PV_MODE)return;
  if(cambioLlave){
    try{localStorage.removeItem('fotos-ale-cache')}catch(e){}
    await Promise.all([borrarContenidoLocal(),fotosSinRed.rotar()]);
  }else fotosSinRed.limpiarAnterior();
  if(nuevaLlave){
    LS.set('app-key',KEY_B64);
    try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  }
  try{window.AndroidApp?.saveKey?.(KEY_B64)}catch(e){}
}
async function loadContent(){
  DG('arrancó el código');
  const leerCopia=async()=>{
    if(cambioLlave)return null;
    const local=LS.get('data-cache'), localAt=+LS.get('data-cache-t')||0;
    let extra;
    try{
      extra=await buscarEnCache?.(contenidoPath,{cacheName:contenidoCache});
    }catch(e){}
    const leerLocal=async()=>{
      try{if(local)return await decodeContent(bytesCache(local))}catch(e){}
      return null;
    };
    const extraPrimero=extra&&(+extra.headers.get('x-nl-guardado')||0)>localAt;
    if(!extraPrimero){
      const contenido=await leerLocal();
      if(contenido)return contenido;
    }
    try{
      if(extra)return await decodeContent(await extra.arrayBuffer());
    }catch(e){}
    return extraPrimero?leerLocal():null;
  };
  const copia=leerCopia();
  if(navigator.onLine===false){
    const guardado=await copia;
    if(guardado){window.__offline=1;return guardado}
  }
  // se piden las dos fuentes a la vez y gana la primera; si el internet está lento y ya hay una copia guardada, se abre con ella
  const R=ghRepo();
  const api=R?fetchT(`https://api.github.com/repos/${R.owner}/${R.repo}/contents/data.bin?ref=${encodeURIComponent(R.branch||'main')}&t=${Date.now()}`,
      {headers:Object.assign(ghH(EDIT?ghToken():''),{Accept:'application/vnd.github.raw+json'}),cache:'no-store'},12000).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)):Promise.reject('sin repo');
  const t0=Date.now(); api.then(()=>DG('contenido por API en '+(Date.now()-t0)+' ms'),e=>DG('API falló: '+e));
  const pages=fetchT('data.bin?t='+Date.now(),{cache:'no-store'},20000).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status));
  pages.then(()=>DG('contenido por Pages en '+(Date.now()-t0)+' ms'),e=>DG('Pages falló: '+e));
  // la API trae lo recién guardado; Pages/Vercel tardan un poco en actualizarse, así que solo se usan si la API no responde
  const apiFirst=new Promise((ok,ko)=>{let done=false;api.then(b=>{done=true;ok(b)},()=>{if(!done){done=true;pages.then(ok,ko)}});setTimeout(()=>{if(!done)pages.then(b=>{if(!done){done=true;ok(b)}},()=>{})},EDIT?6000:3500)});
  const net=apiFirst.then(async buf=>{
    const contenido=await decodeContent(buf);
    if(cambioLlave)await confirmarLlave();
    if(cacheVigente()){
      if(LS.set('data-cache',b64buf(buf)))LS.set('data-cache-t',String(Date.now()));
      escrituraContenido=(async()=>{
        try{
          const cache=await window.caches.open(contenidoCache);
          if(cacheVigente())await cache.put(contenidoPath,new Response(buf,{
            headers:{'x-nl-guardado':String(Date.now())}
          }));
        }catch(e){}
      })();
    }
    return contenido;
  });
  const guardado=await copia;
  try{
    if(!guardado||EDIT)return await net;
    // Con una copia guardada no se espera a un internet lento; lo nuevo queda guardado para la próxima vez.
    const contenido=await Promise.race([net,new Promise(ok=>setTimeout(()=>ok(null),900))]);
    if(contenido)return contenido;
    // Lo único que no puede esperar es que la página se haya puesto inactiva (o activa otra vez).
    net.then(async nuevo=>{
      if(!!nuevo.inactiva===!!guardado.inactiva||!cacheVigente())return;
      await escrituraContenido;
      // Una sola vez por sesión: si no se pudo guardar la copia, no debe recargar sin fin.
      try{if(sessionStorage.getItem('recarga-inactiva'))return;sessionStorage.setItem('recarga-inactiva','1')}catch(e){return}
      location.reload();
    }).catch(()=>{});
    return guardado;
  }catch(e){
    if(guardado){window.__offline=1;return guardado}
    if(e instanceof DOMException&&e.name==='OperationError')throw e;
    throw new Error('nodata');
  }
}
async function decodeContent(buf){
  return JSON.parse(new TextDecoder().decode(await decBuf(buf)));
}

let manualBackupAt=+LS.get('respaldo-manual-t')||0, backupBusy=false;
const lastBackup=(draft,{manual=false}={})=>Math.max(+draft?.ultimoRespaldo||0,+CUR?.ultimoRespaldo||0,
  manualBackupAt,manual?0:+LS.get('respaldo-auto-t')||0);
function rememberManualBackup(draft){
  draft.ultimoRespaldo=manualBackupAt=Date.now();
  LS.set('respaldo-manual-t',String(manualBackupAt));
}
function showMaintenanceReminders(){
  if(PV_MODE||EDIT||VIEWER()!=='yo')return;
  const now=Date.now(), day=864e5;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(now);
  const tokens=['planes','editor'].map(k=>TOK.info(k,CUR)).filter(e=>e&&e.days<=15);
  const backup=lastBackup(null,{manual:true});
  const reminders=[];
  if(tokens.length&&LS.get('av-last-token-local')!==today){
    reminders.push(['av-last-token-local',today,tokens.map(e=>e.days<=0
      ?'Ya venció el token de '+e.name
      :'El token de '+e.name+' vence en '+e.days+(e.days===1?' día':' días')).join('. ')+'.']);
  }
  if(backup&&now-backup>30*day&&now-(+LS.get('av-last-respaldo-local')||0)>=7*day){
    reminders.push(['av-last-respaldo-local',String(now),'Hace un mes que no descargas un respaldo']);
  }
  if(!reminders.length)return;
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('editar','');
  url.searchParams.set('panel','respaldo');
  const notice=h('div',{class:'auth-warn maintenance-warn'},
    h('div',{role:'status'},reminders.map(([, ,message])=>h('div',null,message))),
    h('a',{href:url.href,class:'btn small'},'Respaldo y tokens'),
    h('button',{type:'button','aria-label':'Cerrar',onclick:()=>notice.remove()},'×'));
  document.getElementById('avisosPagina').append(notice);
  reminders.forEach(([key,value])=>LS.set(key,value));
}
function backupAttachments(name,data,ids){
  const add=id=>{if(typeof id==='string'&&/^[0-9a-f]{20,}$/i.test(id))ids.add(id)};
  if(name==='data.bin'){
    for(const item of Array.isArray(data?.programados)?data.programados:[])add(item?.voz?.g);
    return;
  }
  if(name==='perfil.bin'||name==='perfil-yo.bin')add(data?.yo?.f);
  if(name==='perfil.bin'||name==='perfil-ella.bin')add(data?.ella?.f);
  JSON.stringify(data,(k,v)=>{if(k==='ph'||k==='phy'||k==='g')add(v);return v});
  if(name==='fotos.bin'&&Array.isArray(data?.fotos))
    for(const foto of data.fotos)if(foto&&!foto.x)add(foto.id);
}
async function makeBackup(K,onProgress,canContinue){
  const strict=!!canContinue;
  if(!K?.gist||!K.token)throw new Error('Primero activa el guardado compartido (sección «Planes, fotos…»).');
  async function read(url,options){
    if(strict&&!canContinue())throw new Error('Se interrumpió la conexión del respaldo.');
    const r=await (strict?fetchT(url,options,20000,fetchGitHubRead):fetch(url,options));
    if(!r.ok)throw new Error('GitHub respondió '+r.status);
    return r;
  }
  const H={Authorization:'Bearer '+K.token,Accept:'application/vnd.github+json'};
  const g=await (await read('https://api.github.com/gists/'+K.gist+'?t='+Date.now(),{headers:H,cache:'no-store'})).json();
  if(strict&&!g.files)throw new Error('No se encontraron los archivos compartidos.');
  const files={}, ids=new Set();
  for(const [n,f] of Object.entries(g.files||{})){
    const t=f.truncated&&f.raw_url?await (await read(f.raw_url)).text():f.content;
    files[n]=t;
    try{
      const o=await decodeContent(Uint8Array.from(atob(String(t).trim()),c=>c.charCodeAt(0)).buffer);
      backupAttachments(n,o,ids);
    }catch(e){}
  }
  let dataBin='';
  try{
    const R=ghRepo();
    if(!R)throw new Error('Conecta el repositorio de GitHub.');
    const r=await read(`https://api.github.com/repos/${R.owner}/${R.repo}/contents/data.bin?ref=${encodeURIComponent(R.branch||'main')}&t=${Date.now()}`,
      {headers:Object.assign(ghH(ghToken()),{Accept:'application/vnd.github.raw+json'}),cache:'no-store'});
    if(r.ok){
      const buf=await r.arrayBuffer();
      dataBin=b64buf(buf);
      const data=await decodeContent(buf);
      backupAttachments('data.bin',data,ids);
    }
  }catch(e){if(strict)throw e}
  const media={};let i=0;
  for(const id of ids){
    onProgress?.(`Descargando fotos y audios… ${++i}/${ids.size}`);
    try{
      const r=await (await read('https://api.github.com/gists/'+id,{headers:H,cache:'no-store'})).json();
      if(!r.files?.['f.bin'])throw new Error('Falta una foto o un audio en el respaldo.');
      const parts=Object.create(null);
      for(const [name,f] of Object.entries(r.files)){
        const content=f.truncated&&f.raw_url?await (await read(f.raw_url)).text():f.content;
        if(typeof content!=='string'||!content.trim()||(f.truncated&&!f.raw_url)){
          throw new Error('Falta un archivo del adjunto en el respaldo.');
        }
        parts[name]=content;
      }
      media[id]=parts;
    }catch(e){if(strict)throw e}
  }
  const fecha=new Date().toISOString();
  const out=JSON.stringify({tipo:'respaldo-nuestro-lugar',v:2,fecha,nota:'Todo va cifrado: sin el link especial no se puede leer.',dataBin,gist:files,media});
  return {sinContenido:!dataBin,name:'respaldo-nuestro-lugar-'+fecha.slice(0,10)+'.json',out,files,media,missing:ids.size-Object.keys(media).length};
}

function scheduleAutoBackup(){
  if(PV_MODE||VIEWER()!=='yo'||typeof window.AndroidApp?.saveFile!=='function')return;
  const day=864e5;
  let readyAt=Infinity,timer,attemptAt=0;
  const eligible=()=>VIEWER()==='yo'&&!document.hidden&&!document.body.classList.contains('locked')&&
    navigator.onLine!==false&&navigator.connection?.type!=='cellular';
  const dueAt=()=>Math.max(readyAt,lastBackup()+7*day,Math.max(attemptAt,+LS.get('respaldo-auto-intento')||0)+day);
  const schedule=()=>{
    clearTimeout(timer);
    if(!eligible()||backupBusy||!Number.isFinite(readyAt))return;
    timer=setTimeout(run,Math.min(2147483647,Math.max(0,dueAt()-Date.now())));
  };
  async function run(){
    if(!eligible()||backupBusy)return;
    if(Date.now()<dueAt()){schedule();return}
    backupBusy=true;
    attemptAt=Date.now();
    LS.set('respaldo-auto-intento',String(attemptAt));
    try{
      const {name,out}=await makeBackup(CUR.kanban,null,eligible);
      if(!eligible())return;
      if(!AndroidApp.saveFile(name,out))throw new Error('No se pudo guardar el archivo.');
      LS.set('respaldo-auto-t',String(Date.now()));
      appToast('Respaldo semanal guardado en tu celular');
    }catch(e){
      if(EDIT&&eligible())appToast('No se pudo guardar el respaldo semanal. Volveremos a intentarlo mañana.');
    }finally{
      backupBusy=false;
      window.dispatchEvent(new Event('backupchange'));
    }
  }
  window.addEventListener('unlocked',()=>{readyAt=Date.now()+20000;schedule()});
  window.addEventListener('online',schedule);
  window.addEventListener('backupchange',schedule);
  document.addEventListener('visibilitychange',schedule);
  navigator.connection?.addEventListener?.('change',schedule);
}
function leerTiemposAle(datos){
  if(datos===undefined){
    datos=cachesMigradas.get('ale-arranque-ms')??leerCacheLocal('ale-arranque-ms');
  }
  return Array.isArray(datos)?datos.filter(ms=>Number.isFinite(ms)&&ms>0).slice(-20):[];
}
function leerArranques(){
  try{
    const datos=JSON.parse(localStorage.getItem('arranque-ms')||'[]');
    if(Array.isArray(datos))return datos.filter(x=>Number.isFinite(x?.boot)&&Number.isFinite(x?.listo)).slice(-10);
  }catch(e){}
  return [];
}
const duracionArranque=x=>x.boot+x.listo;
let terminarArranque;
const arranqueListo=new Promise(resolve=>{terminarArranque=resolve});
// Revisar antes de que la carga inicial cree su propio caché.
const estadoNovedades=(()=>{
  if(PV_MODE||EDIT)return 'omitir';
  try{
    const visto=localStorage.getItem('novedades-v');
    const usoPrevio=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))
      .some(k=>k==='tema'||k==='hoy-visto'||k==='arranque-ms'||k?.endsWith('-cache'));
    return visto===null&&!usoPrevio?'primera':'mostrar';
  }catch(e){return 'omitir'}
})();
let CUR=null;
(async()=>{
  if(!KEY_B64||!window.crypto||!crypto.subtle){clearTimeout(openingTimer);noKeyScreen('Ábrela desde el link especial que te mandaron');return}
  let remote;
  try{remote=await loadContent()}catch(e){clearTimeout(openingTimer);noKeyScreen(e.message==='nodata'?'No pude cargar el contenido. Revisa tu conexión e intenta de nuevo.':'El link no es correcto. Ábrela desde el link especial que te mandaron');return}
  if(!cambioLlave)await confirmarLlave();
  await leerCachesMigradas();
  clearTimeout(openingTimer);
  CUR=mergeC(DEFAULTS,remote); DG('contenido listo, cargando fotos');
  const carga=performance.now()-ARRANQUE_INICIO;
  // no esperamos las fotos: se abre con un marcador y cada foto se pone en cuanto se descifra
  const PH=i=>'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#nlf-'+i+'-';
  const paths=(CUR.fotos||[]).slice();
  const VIEW=Object.assign({},CUR,{fotos:paths.map((p,i)=>/\.bin$/.test(p)?(PHOTO_CACHE.get(p)||PH(i)):p),fotoPaths:paths});
  paths.forEach((path,i)=>{
    if(/\.bin$/.test(path)&&!PHOTO_CACHE.has(path))repoPhotoStates.set(PH(i),{path});
  });
  if(CUR.inactiva&&!EDIT){
    inactiveScreen(CUR);
    /* «pedirle que desinstale»: solo abre la ventana de Android (ella decide); no borra nada. Nunca para Jon ni en vista previa. */
    if(CUR.inactivaDesinstalar&&!PV_MODE&&VIEWER()!=='yo')
      setTimeout(()=>{try{if(window.AndroidApp&&typeof AndroidApp.pedirDesinstalar==='function')AndroidApp.pedirDesinstalar()}catch(_){}},2500);
    return;
  }
  scheduleAutoBackup();
  if(!PV_MODE&&!EDIT&&VIEWER()==='yo')window.addEventListener('hoyClosed',showMaintenanceReminders,{once:true});
  let bootMs;
  if(!PV_MODE)window.addEventListener('unlocked',()=>{
    const desbloqueo=performance.now();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const muestra={t:Date.now(),carga,boot:bootMs,listo:performance.now()-desbloqueo,lite:!!window.LITE};
      try{localStorage.setItem('arranque-ms',JSON.stringify([...leerArranques(),muestra].slice(-10)))}catch(e){}
      terminarArranque(muestra);
    }));
  },{once:true});
  observarFotosCerca();
  try{boot(VIEW);bootMs=performance.now()-ARRANQUE_INICIO;mostrarCandado()}catch(e){console.error(e);slowScreen('Algo falló al abrir la página ('+String(e&&e.message||e).slice(0,80)+').');throw e}
  if(!PV_MODE&&VIEWER()==='ella'){
    // performance.now() parte de navigationStart. Si el candado no puede pintar,
    // se usa el instante en que quedó listo, sin esperar al usuario.
    const listo=performance.now();
    let medido=false;
    const medir=ms=>{
      if(medido)return;
      medido=true;
      document.removeEventListener('visibilitychange',oculto);
      guardarMetricaAle('ale-arranque-ms',[...leerTiemposAle(),Math.round(ms)].slice(-20));
    };
    const oculto=()=>{if(document.hidden)medir(listo)};
    if(document.hidden)medir(listo);
    else{
      document.addEventListener('visibilitychange',oculto);
      requestAnimationFrame(()=>requestAnimationFrame(()=>medir(performance.now())));
    }
  }
  /* abrir sin internet: service worker solo de la cáscara (no dentro de la app Android, ni en vista previa ni al editar) */
  try{if('serviceWorker' in navigator&&!window.AndroidApp&&!PV_MODE&&!EDIT&&/^https?:$/.test(location.protocol))
    navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{})}catch(e){}
  if(EDIT){
    initEditor();
  }
  if(PV_MODE){
    document.body.append(h('div',{class:'pv-pill'},'Vista previa. Así lo ve '+(CUR.ella||'Ale')));
    const ir=(new URLSearchParams(location.search).get('ir')||'').trim(), ps=(new URLSearchParams(location.search).get('pvshow')||'').trim();
    if(ps){const el=document.getElementById(ps);if(el){const fix=()=>{if(el.hidden||el.classList.contains('oculta')){el.hidden=false;el.classList.remove('oculta');try{window.TABNAV&&TABNAV.rebuild&&TABNAV.rebuild()}catch(e){}}};fix();try{new MutationObserver(fix).observe(el,{attributes:true,attributeFilter:['hidden','class']})}catch(e){}}}
    if(ir)window.addEventListener('unlocked',()=>setTimeout(()=>window.GO_ANY?.(ir),800),{once:true});
  }
})();

