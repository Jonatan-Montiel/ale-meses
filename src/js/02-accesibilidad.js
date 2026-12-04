/* ---- Accesibilidad sin cambiar el aspecto: nombres para campos/botones de solo ícono, diálogos y avisos de estado ---- */
(function(){
  const ICON={'📳':'Mandar un zumbido','👀':'Cómo vamos','🎨':'Cambiar tema','✏️':'Editar','✕':'Cerrar','×':'Cerrar','‹':'Anterior','›':'Siguiente','＋':'Agregar','+':'Agregar','✓':'Listo','↩':'Regresar','🔔':'Pendientes'};
  const DEFT={date:'Fecha',time:'Hora','datetime-local':'Fecha y hora',file:'Elegir archivo',range:'Valor',number:'Cantidad',search:'Buscar',checkbox:'Opción'};
  const LIVE='.kb-st,.memo-st,.tm-st,.sl-st,.ed-status';
  function lab(el){
    if(el.hasAttribute('aria-label')||el.hasAttribute('aria-labelledby')||el.type==='hidden')return;
    if(el.labels&&el.labels.length&&[...el.labels].some(l=>(l.textContent||'').trim()))return;
    let t=el.getAttribute('placeholder')||el.getAttribute('title')||'';
    if(!t){const p=el.previousElementSibling;if(p&&!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(p.tagName)){const x=(p.textContent||'').trim();if(x&&x.length<80)t=x}}
    if(!t){const q=el.closest('.card,.paper,form,section');const d=q&&q.querySelector('.daily-l,h2,h3');if(d&&el.tagName==='TEXTAREA')t=(d.textContent||'').trim().slice(0,80)}
    if(!t)t=DEFT[el.type]||(el.tagName==='SELECT'?'Elegir':'Escribir aquí');
    el.setAttribute('aria-label',t.replace(/\s+/g,' ').trim());
  }
  function btn(b){
    if(b.hasAttribute('aria-label')||b.hasAttribute('aria-labelledby'))return;
    const x=(b.textContent||'').trim();if(/[\p{L}\p{N}]/u.test(x))return;
    const t=b.getAttribute('title')||ICON[x]||ICON[x.replace(/\uFE0F/g,'')];if(t)b.setAttribute('aria-label',t);
  }
  function pass(root){
    if(!root||root.nodeType!==1)return;
    const all=(sel)=>{const r=[...root.querySelectorAll(sel)];if(root.matches&&root.matches(sel))r.unshift(root);return r};
    all('input,textarea,select').forEach(lab);
    all('button,a[href],[role=button]').forEach(btn);
    all('dialog,.modal,.lb,.secret').forEach(d=>{
      if(!d.hasAttribute('role'))d.setAttribute('role','dialog');
      if(!d.hasAttribute('aria-modal'))d.setAttribute('aria-modal','true');
      if(!d.hasAttribute('aria-label')&&!d.hasAttribute('aria-labelledby')&&!d.matches('dialog')){
        const nombres={secret:'Mensaje secreto',memoM:'Recuerdo'};
        d.setAttribute('aria-label',nombres[d.id]||(d.matches('.lb')?'Fotos':'Carta'));
      }
    });
    all(LIVE).forEach(e=>{if(!e.hasAttribute('aria-live'))e.setAttribute('aria-live','polite')});
  }
  let q=new Set(),raf=0;
  const flush=()=>{raf=0;const L=[...q];q=new Set();L.forEach(n=>{try{pass(n)}catch(e){}})};
  try{new MutationObserver(ms=>{ms.forEach(m=>{m.addedNodes.forEach(n=>{if(n.nodeType===1)q.add(n)});const control=m.target.closest?.('button,a[href],[role=button]');if(control)btn(control)});if(!raf)raf=requestAnimationFrame(flush)}).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}
  pass(document.body||document.documentElement);
  window.__a11y=pass;
})();
/* caché de blob: URLs (clave -> URL), SIN expulsión: una URL puesta en un <img>/background no se revoca nunca mientras la página vive
   (un tope LRU dejaba en blanco las fotos más nuevas del diario al haber >60). set() con una clave ya existente conserva la URL
   que ya puede estar en pantalla y libera la nueva (carreras de dos descargas de la misma foto). */
function lruBlobs(){const m=new Map();return {get:k=>m.get(k),has:k=>m.has(k),
  set(k,v){if(m.has(k)){const old=m.get(k);if(old!==v){try{URL.revokeObjectURL(v)}catch(e){}}return old}m.set(k,v);return v},
  drop(k){if(m.has(k)){try{URL.revokeObjectURL(m.get(k))}catch(e){}m.delete(k)}}}}
/* vista previa de una foto elegida: libera la URL de la anterior */
const blobBg=(el,blob)=>{if(el._bu){try{URL.revokeObjectURL(el._bu)}catch(e){}}el._bu=URL.createObjectURL(blob);el.style.backgroundImage=cssUrl(el._bu)};
function paintPhotoStatus(status,retry){
  status.replaceChildren();
  status.setAttribute('role','status');
  if(!retry){status.textContent='Cargando foto…';return}
  const b=document.createElement('button');b.type='button';
  b.textContent='No se pudo cargar · Reintentar';
  b.onclick=e=>{e.stopPropagation();retry()};
  status.append(b);
}
function loadPhotoInto(el,load,host){
  const bg=el.tagName!=='IMG';
  const status=document.createElement('span');status.className='photo-status';
  if(host)host.append(status);
  if(bg){
    el.classList.add('photo-bg-status');el._photoStatus?.remove();el._photoStatus=status;if(!host)el.append(status);
  }else{
    el.classList.add('photo-wait');
    if(!host)queueMicrotask(()=>el.after(status));
  }
  async function run(){
    paintPhotoStatus(status);
    try{
      const url=await load();if(!url)throw new Error('foto vacía');
      if(bg&&el._photoStatus!==status)return;
      if(bg)el.style.backgroundImage=cssUrl(url);else el.src=url;
      status.hidden=true;status.remove();
    }catch(e){paintPhotoStatus(status,run)}
  }
  run();
}
function photoBatchResult(status,done,total,failed,retry,note=''){
  status.textContent=`Subieron ${done} de ${total}`+(note?' · '+note:'');
  if(!failed.length)return;
  const b=document.createElement('button');b.type='button';b.className='photo-batch-retry';
  b.textContent='Reintentar las que faltan';b.onclick=()=>retry(failed,total,done);
  status.append(' ',b);
}
