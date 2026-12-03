/* ---- Datos compartidos (gist privado y cifrado) ---- */
const GG=(()=>{
  const K=C.kanban||{}, on=!!(K.gist&&K.token); window.__planesTok=K.token||'';
  const H=()=>({Authorization:'Bearer '+K.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
  const unb64=t=>Uint8Array.from(atob(String(t).trim()),c=>c.charCodeAt(0));
  let gc=null, gp=null, ga=0;
  /* errores con status; solo 401 (y 403 cuyo mensaje indique credenciales malas) avisan (evento 'ggauth'); cualquier otro 403 (límite de uso, abuso) no */
  const rateLim=r=>{try{return r.headers.get('x-ratelimit-remaining')==='0'||!!r.headers.get('retry-after')}catch(e){return false}};
  const BADCRED=/bad credentials|requires authentication|must authenticate|token (is )?(invalid|expired|revoked)|invalid token|resource not accessible/i;
  const ERR=r=>{const e=new Error(r.status);e.status=r.status;e.auth=r.status===401;
    if(e.auth)window.dispatchEvent(new Event('ggauth'));
    else if(r.status===403&&!rateLim(r)){try{r.clone().text().then(t=>{if(BADCRED.test(t))window.dispatchEvent(new Event('ggauth'))}).catch(()=>{})}catch(_){}}
    return e};
  function doFetch(){
    return fetch(`https://api.github.com/gists/${K.gist}?t=${Date.now()}`,{headers:H(),cache:'no-store'}).then(r=>{if(!r.ok)throw ERR(r);return r.json()})
      .then(j=>{gc=j;ga=Date.now();return j});
  }
  /* force: si hay una petición en vuelo (puede traer datos viejos) se espera a que termine y se pide una nueva */
  function gist(force){
    if(!force&&gc&&Date.now()-ga<5000)return Promise.resolve(gc);
    if(gp&&!force)return gp;
    const prev=gp, me=(prev?prev.catch(()=>{}):Promise.resolve()).then(doFetch);
    gp=me; const clr=()=>{if(gp===me)gp=null}; me.then(clr,clr);
    return me;
  }
  async function text(f){if(!f)return null;if(f.truncated&&f.raw_url)return await (await fetch(f.raw_url)).text();return f.content}
  const dec=async t=>JSON.parse(new TextDecoder().decode(await decBuf(unb64(t).buffer)));
  async function pull(name,force){const g=await gist(force);const t=await text((g.files||{})[name]);if(!t)return null;return dec(t)}
  async function patch(name,obj){
    const enc=await encBuf(new TextEncoder().encode(JSON.stringify(obj)));
    const hd=Object.assign({'Content-Type':'application/json'},H());
    const r=await fetch(`https://api.github.com/gists/${K.gist}`,{method:'PATCH',headers:hd,body:JSON.stringify({files:{[name]:{content:b64(enc)}}})});
    gc=null; if(!r.ok)throw ERR(r); return r;
  }
  async function push(name,obj){ if(PV_MODE)return; await patch(name,obj) }
  /* leer-mezclar-escribir: GET fresco justo antes de escribir; fn(remoto|null) devuelve lo que se escribe. */
  async function update(name,fn){
    if(PV_MODE)return;
    const PK='gg-pend:'+name; try{localStorage.setItem(PK,'1')}catch(_){}
    const g=await gist(true);
    const t=await text((g.files||{})[name]);
    const obj=fn(t?await dec(t):null);
    await patch(name,obj);
    try{localStorage.removeItem(PK)}catch(_){}
    return obj;
  }
  /* ¿quedó un guardado sin confirmar de este archivo? si sí, se reintenta al abrir (ms de espera) */
  const pending=(name,fn,ms)=>{let p=false;try{p=localStorage.getItem('gg-pend:'+name)==='1'}catch(_){}if(p&&on&&!PV_MODE)setTimeout(fn,ms||1500)};
  /* reintentos con backoff exponencial (15s, 30s, 60s… máx 5 min); no con la página oculta ni con error de autenticación */
  let authDead=false; const RT={}, RN={}, RP={};
  window.addEventListener('ggauth',()=>{authDead=true}); window.addEventListener('ggtoken',()=>{authDead=false});
  function retry(key,fn){
    if(authDead||PV_MODE)return;
    const n=RN[key]=(RN[key]||0)+1; clearTimeout(RT[key]); delete RP[key];
    RT[key]=setTimeout(()=>{delete RT[key];if(authDead)return;if(document.hidden){RP[key]=fn;return}fn()},Math.min(300000,15000*Math.pow(2,n-1)));
  }
  const ok=key=>{RN[key]=0;clearTimeout(RT[key]);delete RT[key];delete RP[key]};
  window.addEventListener('online',()=>{Object.keys(RN).forEach(k=>RN[k]=0)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden||authDead)return;const p=Object.assign({},RP);Object.keys(p).forEach(k=>{delete RP[k];p[k]()})});
  const merge=(a,b)=>{const m={};[...(a||[]),...(b||[])].forEach(x=>{if(x&&x.id&&(!m[x.id]||(x.u||0)>(m[x.id].u||0)))m[x.id]=x});return Object.values(m)};
  async function shrink(f,max=1200){
    let bmp; try{bmp=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){
      bmp=await new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{ok(im);URL.revokeObjectURL(u)};im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('formato'))};im.src=u})}
    const sc=Math.min(1,max/Math.max(bmp.width,bmp.height)), cv=document.createElement('canvas');
    cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    return await new Promise(ok=>cv.toBlob(ok,'image/jpeg',.8));
  }
  const PC=lruBlobs(), attachmentTexts=new Map();
  function cachePhoto(id,blob){
    if(PC.has(id))return PC.get(id);
    const url=PC.set(id,URL.createObjectURL(blob));
    if(blob.type==='text/plain')attachmentTexts.set(url,blob);
    return url;
  }
  async function newPhoto(blob,chunkSize=blob.size||1){
    const files={};
    for(let offset=0,i=1;offset<blob.size||i===1;offset+=chunkSize,i++){
      const bytes=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
      const name=i===1?'f.bin':'f-'+i+'.bin';
      files[name]={content:b64(await encBuf(bytes))};
    }
    const r=await fetch('https://api.github.com/gists',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},H()),body:JSON.stringify({description:'♥',public:false,files})});
    if(!r.ok)throw new Error(r.status); const id=(await r.json()).id; cachePhoto(id,blob); return id;
  }
  async function photo(id,type){
    if(PC.has(id))return PC.get(id);
    const r=await fetch(`https://api.github.com/gists/${id}`,{headers:H(),cache:'no-store'}); if(!r.ok)throw new Error(r.status);
    const files=(await r.json()).files||{}, parts=[];
    for(const name of ['f.bin','f-2.bin']){
      if(name==='f-2.bin'&&!files[name])break;
      const t=await text(files[name]);if(!t)throw new Error('vacía');
      parts.push(await decBuf(unb64(t).buffer));
    }
    return cachePhoto(id,new Blob(parts,{type:type||'image/jpeg'}));
  }
  async function media(id,type){
    if(PC.has(id))return PC.get(id);
    const r=await fetch(`https://api.github.com/gists/${id}`,{headers:H(),cache:'no-store'});
    if(!r.ok)throw ERR(r);
    const files=(await r.json()).files||{}, parts=[];
    for(let i=1;;i++){
      const f=files[i===1?'f.bin':'f-'+i+'.bin'];
      if(i>1&&!f)break;
      const t=await text(f);
      if(!t)throw new Error('Falta una parte del audio');
      parts.push(await decBuf(unb64(t).buffer));
    }
    return cachePhoto(id,new Blob(parts,{type}));
  }
  const files=async()=>Object.keys((await gist()).files||{});
  return window.__GG={on,files,pull,push,update,pending,retry,ok,merge,shrink,newPhoto,photo,media,attachmentText:url=>attachmentTexts.get(url)};
})();
