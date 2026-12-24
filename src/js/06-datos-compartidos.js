/* ---- Datos compartidos (gist privado y cifrado) ---- */
const GG=(()=>{
  const K=C.kanban||{}, on=!!(K.gist&&K.token); window.__planesTok=K.token||'';
  const H=()=>({Authorization:'Bearer '+K.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
  const unb64=t=>Uint8Array.from(atob(String(t).trim()),c=>c.charCodeAt(0));
  let gc=null, gp=null, ga=0;
  /* si el reloj del celular se atrasó, lo leído cuenta como viejo */
  const edad=()=>{const ms=Date.now()-ga;return ms<0?Infinity:ms};
  /* Una petición colgada no debe detener a las siguientes. Es amplio a propósito: con internet lento sí alcanza a terminar. Los adjuntos no lo llevan, porque pueden tardar más. */
  const limite=ms=>AbortSignal.timeout?.(ms), LEER=60000, ESCRIBIR=90000;
  /* errores con status; solo 401 (y 403 cuyo mensaje indique credenciales malas) avisan (evento 'ggauth'); cualquier otro 403 (límite de uso, abuso) no */
  const rateLim=r=>{try{return r.headers.get('x-ratelimit-remaining')==='0'||!!r.headers.get('retry-after')}catch(e){return false}};
  const BADCRED=/bad credentials|requires authentication|must authenticate|token (is )?(invalid|expired|revoked)|invalid token|resource not accessible/i;
  const ERR=async r=>{const e=new Error(r.status);e.status=r.status;e.auth=r.status===401;
    if(r.status===403&&!rateLim(r))try{e.auth=BADCRED.test(await r.clone().text())}catch(_){}
    if(e.auth)window.dispatchEvent(new Event('ggauth'));
    return e};
  function doFetch(){
    return fetch(`https://api.github.com/gists/${K.gist}?t=${Date.now()}`,{headers:H(),cache:'no-store',signal:limite(LEER)}).then(async r=>{if(!r.ok)throw await ERR(r);return r.json()})
      .then(j=>{gc=j;ga=Date.now();window.dispatchEvent(new Event('gg-datos'));return j});
  }
  /* force: si hay una petición en vuelo (puede traer datos viejos) se espera a que termine y se pide una nueva */
  function gist(force){
    if(!force&&gc&&edad()<5000)return Promise.resolve(gc);
    if(gp&&!force)return gp;
    const prev=gp, me=(prev?prev.catch(()=>{}):Promise.resolve()).then(doFetch);
    gp=me; const clr=()=>{if(gp===me)gp=null}; me.then(clr,clr);
    return me;
  }
  async function text(f,signal){if(!f)return null;if(f.truncated&&f.raw_url)return await (await fetch(f.raw_url,{signal})).text();return f.content}
  const dec=async t=>JSON.parse(new TextDecoder().decode(await decBuf(unb64(t).buffer)));
  async function pull(name,force){const g=await gist(force);const t=await text((g.files||{})[name],limite(LEER));if(!t)return null;return dec(t)}
  async function patch(name,json){
    const enc=await encBuf(new TextEncoder().encode(json));
    const hd=Object.assign({'Content-Type':'application/json'},H());
    const r=await fetch(`https://api.github.com/gists/${K.gist}`,{method:'PATCH',headers:hd,signal:limite(ESCRIBIR),body:JSON.stringify({files:{[name]:{content:b64(enc)}}})});
    gc=null; if(!r.ok)throw await ERR(r); return r;
  }
  async function push(name,obj){ if(PV_MODE)return; await patch(name,JSON.stringify(obj)) }
  /* leer-mezclar-escribir: GET fresco justo antes de escribir; fn(remoto|null) devuelve lo que se escribe o undefined si ya está guardado. */
  async function update(name,fn,verify){
    if(PV_MODE)return;
    const PK='gg-pend:'+name; try{localStorage.setItem(PK,'1')}catch(_){}
    for(let attempt=0;;attempt++){
      if(verify&&authDead)throw new Error('Credenciales inválidas');
      const obj=await fn(await pull(name,true));
      const json=obj===undefined?undefined:JSON.stringify(obj);
      if(json!==undefined)await patch(name,json);
      if(json===undefined||!verify||verify(JSON.parse(json),await pull(name,true))){
        try{localStorage.removeItem(PK)}catch(_){}
        return obj;
      }
      if(attempt>=2)throw new Error('No se pudo confirmar el guardado');
      await new Promise(resolve=>setTimeout(resolve,1000+Math.random()*2000));
    }
  }
  /* ¿quedó un guardado sin confirmar de este archivo? si sí, se reintenta al abrir (ms de espera) */
  const pending=(name,fn,ms)=>{let p=false;try{p=localStorage.getItem('gg-pend:'+name)==='1'}catch(_){}if(p&&on&&!PV_MODE)setTimeout(fn,ms||1500)};
  /* reintentos con backoff exponencial (15s, 30s, 60s… máx 5 min). Con la página oculta solo siguen en la app de Android, hasta 6 intentos; nunca con error de autenticación */
  let authDead=false; const RT={}, RN={}, RP={}, RF={};
  window.addEventListener('ggauth',()=>{authDead=true}); window.addEventListener('ggtoken',()=>{authDead=false});
  function retry(key,fn){
    if(authDead||PV_MODE)return;
    const n=RN[key]=(RN[key]||0)+1; clearTimeout(RT[key]); delete RP[key]; RF[key]=fn;
    RT[key]=setTimeout(()=>{delete RT[key];if(authDead)return;if(document.hidden&&!(window.AndroidApp&&n<=6)){RP[key]=fn;return}fn()},Math.min(300000,15000*Math.pow(2,n-1)));
  }
  const ok=key=>{RN[key]=0;clearTimeout(RT[key]);delete RT[key];delete RP[key];delete RF[key]};
  /* «Enviar ahora»: adelanta los reintentos que estaban esperando */
  const enviarYa=()=>{if(authDead||PV_MODE)return;for(const key of Object.keys(RT)){clearTimeout(RT[key]);delete RT[key];RN[key]=0;RF[key]?.()}};
  /* Cambia solo si cambió el archivo: evita descifrar lo que ya se leyó. */
  const firma=name=>{const f=gc?.files?.[name];return f&&(f.truncated?f.raw_url:f.content)||''};
  window.addEventListener('online',()=>{Object.keys(RN).forEach(k=>RN[k]=0)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden||authDead)return;const p=Object.assign({},RP);Object.keys(p).forEach(k=>{delete RP[k];p[k]()})});
  const merge=(a,b)=>{const m={};[...(a||[]),...(b||[])].forEach(x=>{if(x&&x.id&&(!m[x.id]||(x.u||0)>(m[x.id].u||0)))m[x.id]=x});return Object.values(m)};
  function contains(written,remote,extra=()=>true){
    const byId=new Map(merge([],remote).map(x=>[x.id,x]));
    return written.every(x=>{
      const found=byId.get(x.id);
      return found&&(found.u||0)>=(x.u||0)&&extra(x,found);
    });
  }
  const shrink=(file,max=1200)=>jpegFoto(file,Math.min(max,1600));
  const PC=lruBlobs(), attachmentTexts=new Map(), videoBlobs=new Map();
  function cachePhoto(id,blob){
    if(PC.has(id))return PC.get(id);
    const url=PC.set(id,URL.createObjectURL(blob));
    if(blob.type==='text/plain')attachmentTexts.set(url,blob);
    if(blob.type.startsWith('video/'))videoBlobs.set(id,blob);
    return url;
  }
  async function photoLocal(id,clave=id){
    if(PC.has(id))return PC.get(id);
    const bytes=await fotosSinRed.get(clave);
    if(bytes)try{return cachePhoto(id,new Blob([await decBuf(bytes)],{type:'image/jpeg'}))}catch(e){}
  }
  async function newPhoto(blob,chunkSize=blob.size||1,onEncrypted){
    if(PV_MODE)throw new Error('En vista previa no se guardan fotos');
    const files={};
    for(let offset=0,i=1;offset<blob.size||i===1;offset+=chunkSize,i++){
      const bytes=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
      const name=i===1?'f.bin':'f-'+i+'.bin';
      const encrypted=await encBuf(bytes);
      files[name]={content:b64(encrypted)};
      if(onEncrypted&&i===1&&blob.size<=chunkSize)onEncrypted(encrypted.buffer);
    }
    const r=await fetch('https://api.github.com/gists',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},H()),body:JSON.stringify({description:'♥',public:false,files})});
    if(!r.ok)throw new Error(r.status); const id=(await r.json()).id; if(blob.type)cachePhoto(id,blob); return id;
  }
  async function photo(id,type,guardarCifrada){
    if(PC.has(id))return PC.get(id);
    const r=await fetch(`https://api.github.com/gists/${id}`,{headers:H(),cache:'no-store'}); if(!r.ok)throw new Error(r.status);
    const files=(await r.json()).files||{}, parts=[];
    for(const name of ['f.bin','f-2.bin']){
      if(name==='f-2.bin'&&!files[name])break;
      const t=await text(files[name]);if(!t)throw new Error('vacía');
      const bytes=unb64(t).buffer;
      parts.push(await decBuf(bytes));
      if(guardarCifrada&&name==='f.bin'&&!files['f-2.bin'])void guardarCifrada(bytes);
    }
    return cachePhoto(id,new Blob(parts,{type:type||'image/jpeg'}));
  }
  /* Foto de un recuerdo: sale del celular si ya se vio y, si no, se baja y se guarda cifrada. */
  const photoMemo=async id=>await photoLocal(id,'m:'+id)||photo(id,'image/jpeg',bytes=>fotosSinRed.save('m:'+id,bytes));
  async function cifradas(id){
    const r=await fetch(`https://api.github.com/gists/${id}`,{headers:H(),cache:'no-store'});
    if(!r.ok)throw await ERR(r);
    const files=(await r.json()).files||{}, lista=[files['f.bin']];
    for(let i=2;files['f-'+i+'.bin'];i++)lista.push(files['f-'+i+'.bin']);
    return Promise.all(lista.map(async f=>{
      const t=await text(f);
      if(!t)throw new Error('Falta una parte del archivo');
      return unb64(t).buffer;
    }));
  }
  const descifrar=lista=>Promise.all(lista.map(bytes=>decBuf(bytes)));
  const partes=async id=>descifrar(await cifradas(id));
  const media=async(id,type)=>PC.get(id)||cachePhoto(id,new Blob(await partes(id),{type}));
  /* Canciones: se guardan cifradas en el celular; si una ya viene en camino, no se pide dos veces. */
  const enCamino=new Map();
  function bajarCancion(id){
    if(!enCamino.has(id))enCamino.set(id,cifradas(id).finally(()=>enCamino.delete(id)));
    return enCamino.get(id);
  }
  async function cancion(id,type){
    if(PC.has(id))return PC.get(id);
    const guardada=await fotosSinRed.get('c:'+id);
    if(guardada)try{return cachePhoto(id,new Blob(await descifrar(guardada),{type}))}catch(e){}
    const lista=await bajarCancion(id), url=cachePhoto(id,new Blob(await descifrar(lista),{type}));
    void fotosSinRed.save('c:'+id,lista);
    return url;
  }
  const removePhoto=id=>PV_MODE?Promise.resolve():fetch(`https://api.github.com/gists/${id}`,{method:'DELETE',headers:H()});
  const files=async()=>Object.keys((await gist()).files||{});
  return window.__GG={on,files,firma,edad,enviarYa,pull,push,update,pending,retry,ok,merge,contains,shrink,newPhoto,removePhoto,photo,photoLocal,photoMemo,media,cancion,bajarCancion,partes,
    cachedPhoto:id=>PC.get(id),attachmentText:url=>attachmentTexts.get(url),videoBlob:id=>videoBlobs.get(id)};
})();
