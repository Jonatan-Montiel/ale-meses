/* ====== Galería (carrusel) ====== */
const PHOTOS = (C.fotos||[]).map(photoURL);
const tilts = [-3,2,-1.5,3,-2,1,2.5,-2.5,1.5,-1,3,-3,2];
const GAL={items:PHOTOS.map((src,i)=>({src,own:false,id:'r:'+((C.fotoPaths||[])[i]||i)}))}; GAL.repo=GAL.items.slice();
/* las fotos llegan después de abrir (se descifran en segundo plano): cambia el marcador por la foto real donde se use */
{let rz=null;window.__fotoSwap=(ph,u)=>{if(!u||u===ph)return;
  PHOTOS.forEach((x,k)=>{if(x===ph)PHOTOS[k]=u});(C.fotos||[]).forEach((x,k)=>{if(x===ph)C.fotos[k]=u});
  GAL.items.forEach(x=>{if(x.src===ph)x.src=u});(GAL.repo||[]).forEach(x=>{if(x.src===ph)x.src=u});
  document.querySelectorAll('img').forEach(im=>{if(im.getAttribute('src')===ph)im.src=u;if(im.dataset.s===ph)im.dataset.s=u});
  const tag=ph.slice(ph.indexOf('#'));document.querySelectorAll('[style*="'+tag+'"]').forEach(e=>{e.style.backgroundImage=e.style.backgroundImage.split(ph).join(u)});
  window.dispatchEvent(new CustomEvent('foto-lista',{detail:{ph,u}}));clearTimeout(rz);rz=setTimeout(()=>window.dispatchEvent(new Event('resize')),300)}}
const car=document.getElementById('car');
/* Visor / película */
const lb=document.createElement('div'); lb.className='lb';
lb.innerHTML=`<button class="lb-close" aria-label="Cerrar">×</button><div class="lb-frame"></div>
<div class="dots"></div>
<div class="lb-bar"><button id="lbPrev" aria-label="Anterior">‹</button><div class="lb-count"></div><button id="lbNext" aria-label="Siguiente">›</button></div>`;
document.body.appendChild(lb);
const frame=lb.querySelector('.lb-frame'), dots=lb.querySelector('.dots');
let cur=0, timer=null, carIdx=0;
function galShown(){return GAL.items.filter(x=>x.src)}
function galRender(keep){
  const sl=car.scrollLeft; car.innerHTML='';
  GAL.items.forEach((it,i)=>{
    const s=document.createElement('figure'); s.className='slide'+(i===carIdx?' on':''); s.style.setProperty('--r',tilts[i%tilts.length]+'deg'); if(it.id)s.dataset.id=it.id;
    s.innerHTML=`<div class="ph">${it.src?`<img src="${esc(it.src)}" alt="" loading="lazy" decoding="async">`:'<span class="photo-status">Cargando foto…</span>'}</div><figcaption>${it.own?(''+esc(fmtShort(it.a))):'&nbsp;'}</figcaption>`;
    const ph=s.querySelector('.ph');
    if(!it.src)GAL.retryPhoto?.(it.id,ph.querySelector('.photo-status'));
    if(repoPhotoStates.has(it.src)){
      ph.classList.add('photo-bg-status');ph.append(repoPhotoStatus(it.src));
    }
    if(GAL.canEdit){const d=document.createElement('button');d.className='del';buttonIcon(d,'trash','Borrar foto');
      d.onclick=e=>{e.stopPropagation();confirmAction(d,'Quitar foto',()=>{GAL.remove(it.id)})};s.append(d)}
    if(it.src)keyboardClick(ph.querySelector('img'),'Ampliar foto '+(i+1));
    s.addEventListener('click',()=>{const k=galShown().indexOf(it);if(k>=0)openLB(k,false)});
    car.appendChild(s);
  });
  carPad(); if(keep)car.scrollLeft=sl;
  frame.innerHTML=''; dots.innerHTML='';
  const sh=galShown();
  sh.forEach(it=>{const im=new Image();im.dataset.s=it.src;im.alt='';im.decoding='async';frame.appendChild(im)});
  if(sh.length<=20)sh.forEach(()=>dots.appendChild(document.createElement('i')));
  if(lb.classList.contains('open')&&sh.length){const k=lbOpenId!=null?sh.findIndex(x=>x.id===lbOpenId):-1;show(k>=0?k:Math.min(cur,sh.length-1))}
  carCount();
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
setInterval(()=>{if(carVis&&!document.hidden&&Date.now()-lastTouch>7000&&GAL.items.length>1&&!lb.classList.contains('open'))carGo(carIdx<GAL.items.length-1?carIdx+1:0)},4500);
function show(i){
  const n=galShown().length; if(!n)return; cur=(i+n)%n; {const it=galShown()[cur];lbOpenId=it&&it.id!=null?it.id:null}
  const ims=frame.querySelectorAll('img');
  /* solo se cargan la foto actual y sus vecinas */
  [cur,cur+1,cur-1].forEach(k=>{const im=ims[(k+n)%n];if(im&&!im.getAttribute('src')&&im.dataset.s)im.src=im.dataset.s});
  ims.forEach((im,k)=>{im.classList.remove('on');if(k===cur){void im.offsetWidth;im.classList.add('on')}});
  frame.querySelector('.photo-status')?.remove();
  if(repoPhotoStates.has(ims[cur]?.dataset.s))frame.append(repoPhotoStatus(ims[cur].dataset.s));
  dots.querySelectorAll('i').forEach((d,k)=>d.classList.toggle('on',k===cur));
  lb.querySelector('.lb-count').textContent=`${cur+1} / ${n}`;
}
function openLB(i,auto){lb.classList.add('open');show(i);clearInterval(timer);if(auto){timer=setInterval(()=>show(cur+1),4000)}}
function closeLB(){lb.classList.remove('open');clearInterval(timer)}
lb.querySelector('.lb-close').onclick=closeLB;
document.getElementById('lbPrev').onclick=()=>{clearInterval(timer);show(cur-1)};
document.getElementById('lbNext').onclick=()=>{clearInterval(timer);show(cur+1)};
document.getElementById('playShow').onclick=()=>{openLB(0,true);burst(25)};
let sx=null;
frame.addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});
frame.addEventListener('touchend',e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40){clearInterval(timer);show(cur+(dx<0?1:-1))}sx=null});
galRender();

/* --- Fotos que sube Ale (cada foto en su propio gist privado y cifrado) --- */
(function(){
  const K=C.kanban||{}; if(!(K.gist&&K.token))return;
  GAL.canEdit=true;
  const H=()=>({Authorization:'Bearer '+K.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
  const st=document.getElementById('carSt'), add=document.getElementById('carAdd'), file=document.getElementById('carFile');
  add.hidden=false;
  let idx=[];
  const unb64=t=>Uint8Array.from(atob(t.trim()),c=>c.charCodeAt(0));
  async function gistFile(id,name){
    const r=await fetch(`https://api.github.com/gists/${id}?t=${Date.now()}`,{headers:H(),cache:'no-store'}); if(!r.ok)throw new Error(r.status);
    const f=((await r.json()).files||{})[name]; if(!f)return null;
    if(f.truncated&&f.raw_url)return await (await fetch(f.raw_url)).text();
    return f.content;
  }
  async function pullIdx(force){const o=await GG.pull('fotos.bin',force);return (o&&o.fotos)||[]}
  const merge=(a,b)=>{const m={};[...a,...b].forEach(x=>{if(x&&x.id&&(!m[x.id]||(x.u||0)>(m[x.id].u||0)))m[x.id]=x});return Object.values(m)};
  /* GET fresco + mezcla por id justo antes de escribir (así subidas simultáneas no pierden entradas) */
  async function pushIdx(){ await GG.update('fotos.bin',r=>{idx=merge(idx,(r&&r.fotos)||[]);return {fotos:idx}}) }
  const blobUrl=u=>typeof u==='string'&&u.startsWith('blob:');
  const dropUrl=u=>{if(blobUrl(u)){try{URL.revokeObjectURL(u)}catch(e){}}};
  const photoLoads=new Map();
  function apply(){
    const own=idx.filter(x=>!x.x&&!String(x.id).startsWith('r:')).sort((a,b)=>b.a-a.a);
    const hid=new Set(idx.filter(x=>x.x&&String(x.id).startsWith('r:')).map(x=>x.id));
    const old={}; GAL.items.filter(x=>x.own).forEach(x=>old[x.id]=x.src);
    const keepIds=new Set(own.map(x=>x.id)); Object.keys(old).forEach(k=>{if(!keepIds.has(k))dropUrl(old[k])});
    GAL.items=[...own.map(x=>({own:true,id:x.id,a:x.a,src:old[x.id]||''})),...GAL.repo.filter(x=>!hid.has(x.id))];
    carIdx=Math.min(carIdx,Math.max(0,GAL.items.length-1));
    galRender(true); own.forEach(x=>{if(!old[x.id])load(x.id)});
  }
  let q=Promise.resolve();
  function load(id){
    if(photoLoads.get(id)==='loading')return;
    photoLoads.set(id,'loading');
    const status=[...car.children].find(el=>el.dataset.id===id)?.querySelector('.photo-status');
    if(status)paintPhotoStatus(status);
    q=q.then(async()=>{try{
      const t=await gistFile(id,'f.bin'); if(!t)throw new Error('foto vacía');
      const url=URL.createObjectURL(new Blob([await decBuf(unb64(t).buffer)],{type:'image/jpeg'}));
      photoLoads.delete(id);
      const it=GAL.items.find(x=>x.id===id); if(it){it.src=url;galRender(true)}else dropUrl(url)
    }catch(e){photoLoads.set(id,'failed');galRender(true)}});
  }
  GAL.retryPhoto=(id,status)=>{
    paintPhotoStatus(status,photoLoads.get(id)==='failed'?()=>load(id):null);
  };
  GAL.remove=async id=>{
    const isRepo=String(id).startsWith('r:');
    let x=idx.find(y=>y.id===id); if(!x){if(!isRepo)return; x={id,a:Date.now()}; idx.push(x)}
    x.x=1;x.u=Date.now(); apply();
    try{await pushIdx();st.textContent='Foto quitada';if(!isRepo)fetch(`https://api.github.com/gists/${id}`,{method:'DELETE',headers:H()}).catch(()=>{})}catch(e){st.textContent='No se pudo quitar ahorita, intenta de nuevo'}
  };
  async function shrinkImg(f){
    let bmp; try{bmp=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){
      bmp=await new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{ok(im);URL.revokeObjectURL(u)};im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('formato'))};im.src=u})}
    const sc=Math.min(1,1200/Math.max(bmp.width,bmp.height)), cv=document.createElement('canvas');
    cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    return await new Promise(ok=>cv.toBlob(ok,'image/jpeg',.8));
  }
  add.onclick=()=>file.click();
  file.onchange=()=>{const fs=[...file.files]; file.value=''; upFiles(fs)};
  window.__sharePhotos=list=>{const fs=(list||[]).map(d=>{const b=atob(String(d).split(',')[1]||'');const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type:'image/jpeg'})});if(!fs.length)return;GOTO('momentos');
    // otra app puede mandar fotos: se suben solo si tú confirmas
    const q=document.createElement('div');q.className='sh-ask';const n=fs.length;
    q.innerHTML=`<b>¿Subir ${n} ${n===1?'foto compartida':'fotos compartidas'} a nuestras fotos?</b><div class="sh-th"></div><div class="sh-b"><button class="no">Cancelar</button><button class="si">Subir</button></div>`;
    const th=q.querySelector('.sh-th'),tu=[];fs.slice(0,6).forEach(f=>{const im=new Image(),u=URL.createObjectURL(f);tu.push(u);im.src=u;im.alt='Vista previa de la foto compartida';th.append(im)});
    const rv=()=>tu.forEach(u=>{try{URL.revokeObjectURL(u)}catch(e){}});
    q.querySelector('.no').onclick=()=>{q.remove();rv()};q.querySelector('.si').onclick=()=>{q.remove();rv();upFiles(fs)};
    document.body.append(q)};
  async function upFiles(fs,total=fs.length,done=0){
    if(PV_MODE||add.disabled||!fs.length)return; add.disabled=true;
    const failed=[];
    let okN=0, note='';
    for(let i=0;i<fs.length;i++){
      st.textContent=`Subiendo foto ${i+1} de ${fs.length}…`;
      try{
        const blob=await shrinkImg(fs[i]);
        const enc=await encBuf(new Uint8Array(await blob.arrayBuffer()));
        const r=await fetch('https://api.github.com/gists',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},H()),body:JSON.stringify({description:'♥',public:false,files:{'f.bin':{content:b64(enc)}}})});
        if(!r.ok)throw new Error(r.status);
        const id=(await r.json()).id, now=Date.now();
        idx.push({id,a:now,u:now}); okN++;
        GAL.items.unshift({own:true,id,a:now,src:URL.createObjectURL(blob)});
      }catch(e){failed.push(fs[i]);if(e.message==='formato')note='Si alguna foto tiene un formato incompatible, prueba con JPG.';continue}
      carIdx=0; galRender(); car.scrollLeft=0;
    }
    if(okN){avisar(`📷 ${C.ella} subió ${okN===1?'una foto':okN+' fotos'} al carrusel`,'foto');try{await pushIdx();burst(25)}catch(e){note='Falta confirmar el registro de las fotos subidas.'}}
    photoBatchResult(st,done+okN,total,failed,upFiles,note);
    add.disabled=false;
  }
  pullIdx().then(r=>{idx=merge(idx,r);apply()}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pullIdx().then(r=>{const b=JSON.stringify(idx);idx=merge(idx,r);if(JSON.stringify(idx)!==b)apply()}).catch(()=>{})});
})();

