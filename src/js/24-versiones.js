/* ====== Aviso de versión nueva de la app (por si el de la app no salió) ====== */
(function(){
  const A=window.AndroidApp; if(PV_MODE||!A)return;
  const url=APK_URL(VIEWER());
  const show=label=>{const bar=document.getElementById('updBar');
    const title=label?'Hay una versión nueva de la app ('+label+')':'Hay una versión nueva de la app';
    if(bar){if(label)bar.querySelector('b').textContent=title;return}const d=document.createElement('div');d.id='updBar';d.className='upd-bar';
    d.innerHTML=`<b>${esc(title)}</b><a href="${url}" target="_blank" rel="noopener">Actualizar</a><button aria-label="Cerrar">${icoSVG('x',20)}</button>`;
    d.querySelector('button').onclick=()=>d.remove(); document.getElementById('avisosPagina').append(d)};
  window.__showUpd=label=>{if(!document.body.classList.contains('locked'))show(label);else window.addEventListener('unlocked',()=>setTimeout(()=>show(label),2500),{once:true})};
  if(!A.appVersion){window.addEventListener('unlocked',()=>setTimeout(show,2500)); if(!document.body.classList.contains('locked'))setTimeout(show,2500)}
})();

/* ====== Versiones de la app (la mía, la del otro y la más nueva) ====== */
(function(){
  const A=window.AndroidApp, me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella, box=document.getElementById('verBox');
  const mine=()=>{if(!A)return 'web';try{if(A.appVersion)return String(A.appVersion())}catch(e){}return 'old'};
  const myName=()=>{try{return A&&A.appVersionName?A.appVersionName()||'':''}catch(e){return ''}};
  const S=SHARED('versiones.bin','v','versiones-cache',10,render,{readOnly:PV_MODE});
  let latest=0, latestName='';
  try{const c=JSON.parse(localStorage.getItem('ver-latest')||'{}');if(Date.now()-(c.t||0)<30*6e4){latest=c.v||0;latestName=c.n||''}}catch(e){}
  function saveLatest(v,n){
    latest=v;latestName=n;
    if(!PV_MODE)try{localStorage.setItem('ver-latest',JSON.stringify({v,t:Date.now(),n}))}catch(e){}
  }
  const url=w=>APK_URL(w);
  const myLabel=v=>VER_NAME(v,myName());
  const showUpdate=()=>{if(window.__showUpd)window.__showUpd(VER_NAME(latest,latestName))};
  // señal de «app instalada» que manda la app del otro cada ~30 min (cifrada, por ntfy; ntfy la guarda 12 h)
  let hb=null, hbDone=false;
  async function beat(){try{if(!KEY_B64)return;
    const d=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('nl-hb:'+KEY_B64+':'+oth)));
    const tp='nlhb'+[...d.slice(0,12)].map(b=>b.toString(16).padStart(2,'0')).join('');
    const r=await fetch('https://ntfy.sh/'+tp+'/json?poll=1&since=12h',{cache:'no-store'}); if(!r.ok)return; let last=null;
    (await r.text()).split('\n').forEach(l=>{try{const x=JSON.parse(l);if(x.event==='message'&&x.message)last=x.message}catch(e){}});
    hb=null; if(last){const u=Uint8Array.from(atob(String(last).trim()),c=>c.charCodeAt(0));hb=JSON.parse(new TextDecoder().decode(await decBuf(u.buffer)))}
    hbDone=true; render()}catch(e){}}
  const ago=t=>{const m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<2?'hace un momento':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'el '+fmtDia(t)};
  setTimeout(beat,3000); setInterval(()=>{if(!document.hidden)beat()},5*60e3);
  // última vez que la app intentó actualizarse (paso, error, hora): solo existe en apps nuevas
  const updInfo=()=>{try{return typeof A?.updInfo==='function'?JSON.parse(A.updInfo()||'null'):null}catch(e){return null}};
  const lastUpd=()=>{try{const j=updInfo();if(!j||!j.t||!j.step)return '';
    if(UPD_BLOQUEADA(j.err))return `<div class="ver-last">${UPD_BLOQUEO} Fue el ${fmtDia(j.t)} a las ${fmtHora(j.t)}.</div>`;
    return `<div class="ver-last">Última actualización: ${esc(j.step)}${j.err?'. '+esc(j.err):''} el ${fmtDia(j.t)} a las ${fmtHora(j.t)}</div>`}catch(e){return ''}};
  const intento=o=>{
    if(typeof o.step!=='string'||!o.step)return '';
    const fecha=Number.isSafeInteger(o.t)&&o.t>0&&o.t<=8.64e15?` el ${esc(fmtDia(o.t))} a las ${esc(fmtHora(o.t))}`:'';
    const err=typeof o.err==='string'?o.err:'';
    if(UPD_BLOQUEADA(err))return UPD_BLOQUEO+' Último intento:'+fecha;
    return 'Último intento: '+esc(o.step)+(err?'. '+esc(err):'')+fecha;
  };
  const num=v=>+String(v).replace(/\D/g,'')||0;
  function render(){
    if(!box)return;
    const o=S.all().find(x=>x.id===oth&&!x.x), mv=mine();
    const row=(k,v,...detalles)=>`<div class="ver-row"><span class="ver-k">${k}</span><span class="ver-v">${v}</span>${detalles.filter(Boolean).map(s=>`<small>${s}</small>`).join('')}</div>`;
    const hbl=!hbDone?'':hb&&hb.t?row('Su app','<b>instalada</b>','activa '+ago(+hb.t)):o&&num(o.v)>=29?row('Su app','<b>sin señal</b>','en las últimas 12 h. Puede que la haya desinstalado o que el celular la tenga dormida'):'';
    const st=v=>v==='web'||!latest?'':num(v)>=latest?'<i class="ver-pill ok">Al día</i>':'<i class="ver-pill new">Por actualizar</i>';
    if(me==='ella'){ // para Ale: solo su versión y el botón, sin el detalle de versiones
      box.innerHTML=A?`<div class="ver ver-ella">${row('Tu app',`<b>${esc(myLabel(mv))}</b>${st(mv)}`)}<div class="ver-btns"><button type="button" class="ver-chk">Buscar actualización</button></div><div class="ver-msg"></div>${lastUpd()}</div>`:'';
      const c2=box.querySelector('.ver-chk'); if(c2)c2.onclick=()=>chk(true);
      if(A&&latest&&num(mv)<latest)showUpdate(); return}
    const tiempos=leerArranques().map(duracionArranque).sort((a,b)=>a-b), mitad=Math.floor(tiempos.length/2);
    const mediana=tiempos.length%2?tiempos[mitad]:(tiempos[mitad-1]+tiempos[mitad])/2;
    const abre=ms=>row('Abre en',Number.isFinite(ms)&&ms>=0?`<b>${(ms/1000).toFixed(1)} s</b>`:'—');
    box.innerHTML=`<div class="ver"><div class="ver-h">Versiones de la app</div>
      ${row('Tú',`<b>${esc(myLabel(mv))}</b>${st(mv)}`)}
      ${abre(mediana)}
      ${row(esc(nm(oth)),o?`<b>${esc(VER_NAME(o.v,o.n))}</b>${st(o.v)}`:'<b>todavía no se sabe</b>',
        o?'visto el '+esc(fmtDia(o.u))+' a las '+esc(fmtHora(o.u)):'',
        typeof o?.perm==='boolean'?'Permiso para instalar: '+esc(o.perm?'sí':'no'):'',
        o?intento(o):'')}
      ${abre(o?.ms)}
      ${hbl}
      ${latest?row('La más nueva',`<b>${esc(VER_NAME(latest,latestName))}</b>`):''}
      ${A&&latest&&num(mv)<latest?`<a class="ver-upd" href="${url(me)}" target="_blank" rel="noopener">Actualizar mi app</a>`:''}
      <div class="ver-btns">${A?'<button type="button" class="ver-chk">Buscar actualización</button>':''}${!PV_MODE?'<button type="button" class="ver-estado">Estado</button>':''}<button type="button" class="ver-ask">Pedirle a ${esc(nm(oth))} que actualice</button></div>
      ${A?'<div class="ver-msg"></div>'+lastUpd():''}<div class="ver-ask-msg ver-msg">${askMsg}</div></div>`;
    const ck=box.querySelector('.ver-chk'); if(ck)ck.onclick=()=>chk(true);
    const estado=box.querySelector('.ver-estado');
    if(estado)estado.onclick=()=>abrirEstado(()=>{
      const v=S.all().find(x=>x.id==='ella'&&!x.x);
      const label=(code,name)=>VER_NAME(code,name||(num(code)?'1.0.0.'+num(code):''));
      return {v, actual:v?label(v.v,v.n):'Sin registro', reciente:latest?label(latest,latestName):'',
        pendiente:!!(v&&v.v!=='web'&&latest&&num(v.v)<latest)};
    }, {ask, askTick});
    const ak=box.querySelector('.ver-ask'); if(ak){ak.onclick=ask;askTick()}
    if(A&&latest&&num(mv)<latest)showUpdate();
  }
  // Jon le pide a Ale (por notificación) que actualice; al tocarla se abre la app y busca la actualización sola
  let askUntil=0, askMsg='', askT=null;
  function askTick(){
    const left=Math.ceil((askUntil-Date.now())/1000);
    clearTimeout(askT);
    for(const [root,label] of [[box,'Pedirle a '+nm(oth)+' que actualice'],[document.getElementById('estado-app'),'Pedirle que actualice']]){
      const b=root?.querySelector('.ver-ask'), m=root?.querySelector('.ver-ask-msg');
      if(!b)continue;
      b.disabled=left>0;
      b.textContent=left>0?'Espera '+left+' s para volver a pedir':label;
      if(m)m.textContent=askMsg;
    }
    if(left>0)askT=setTimeout(askTick,1000);
  }
  async function ask(){
    if(PV_MODE||VIEWER()!=='yo'||Date.now()<askUntil)return;
    const tp=(AV.ntfyElla||'').trim();
    if(!tp){askMsg='Primero configura los avisos de '+nm(oth)+' en Editar → Avisos a tu celular';askTick();return}
    askUntil=Date.now()+60000;askMsg='Enviando…';askTick();
    try{const r=await NTFY({topic:tp,title:'Actualiza nuestra app',message:C.yo+' te pide que actualices la app. Toca aquí y se descarga la versión nueva',tags:['love_letter'],priority:5,claro:true,click:location.origin+location.pathname+'?ir=actualizar'});if(!r.ok)throw new Error();askMsg='Aviso enviado a '+nm(oth)}
    catch(e){askUntil=0;askMsg='No se pudo enviar el aviso. Intenta otra vez en un rato.'}
    askTick()}
  // deep link «actualizar»: abre Configuración → Acerca de, baja a la tarjeta de versiones y busca la actualización sola
  let goAt=0;
  function verGo(){
    if(document.body.classList.contains('locked')){window.addEventListener('unlocked',()=>setTimeout(verGo,900),{once:true});return}
    if(Date.now()-goAt<3000)return; goAt=Date.now();
    try{window.CONFIG_GO?.('acerca')}catch(e){}
    setTimeout(()=>{try{box.scrollIntoView({behavior:'smooth',block:'center'})}catch(e){}
      if(A&&me==='ella'){chk()}},500)}
  window.VER_GO=verGo; window.VER_CHK=()=>{if(A)return chk()};
  if(/[?&]ir=actualizar\b/.test(location.search))setTimeout(verGo,1200);
  // botón «Buscar actualización»: pregunta la versión más nueva en ese momento y, si hay, la descarga
  async function chk(manual=false){if(PV_MODE)return;const b=box.querySelector('.ver-chk'),m=box.querySelector('.ver-msg');if(!b)return;b.disabled=true;b.textContent='Buscando…';m.textContent='';
    let v=0,n='';for(const u of ['dl/version.json','https://raw.githubusercontent.com/Jonatan-Montiel/nuestro-lugar/main/dl/version.json']){try{const r=await fetch(u+'?t='+Date.now(),{cache:'no-store'});if(r.ok){const j=await r.json();v=+j.vc||0;if(v){n=j.vn||'';break}}}catch(e){}}
    const cur=+String(mine()).replace(/\D/g,'')||0;
    if(!v){m.textContent='No pude revisar ahorita. Revisa tu internet e intenta otra vez.';b.disabled=false;b.textContent='Buscar actualización';return}
    saveLatest(v,n);
    render();const m2=box.querySelector('.ver-msg'), label=VER_NAME(v,n);
    if(cur>=v){if(m2)m2.textContent='Ya tienes la versión más reciente ('+label+')';return}
    if(manual&&A.startManualUpdate&&A.startManualUpdate(v)){
      if(m2)m2.textContent='Hay una nueva ('+label+'). Abriendo el actualizador…';
      return;
    }
    if(m2)m2.textContent='Hay una nueva ('+label+'). Se está descargando: ábrela e instálala encima, no se borra nada.';
    location.href=url(me)}
  const mv=mine(), mn=myName();
  if(!PV_MODE)setTimeout(async ()=>{
    let limite;
    const muestra=await Promise.race([
      arranqueListo,
      new Promise(resolve=>{limite=setTimeout(resolve,60000)})
    ]);
    clearTimeout(limite);
    // Un celular sin la sesión de su dueño no se registra como suyo.
    if(SESION.bloqueada())await new Promise(resolve=>window.addEventListener('sesion-lista',resolve,{once:true}));
    if(VIEWER()!==me)return;
    const ex=S.all().find(x=>x.id===me), t=Date.now(), detalles={};
    const cambioVersion=!ex||ex.x||ex.v!==mv||(ex.n||'')!==mn;
    if(cambioVersion||t-(ex.u||0)>6*3600e3){
      const ms=muestra?duracionArranque(muestra):NaN;
      if(Number.isFinite(ms))detalles.ms=Math.round(ms);
    }
    Object.assign(detalles,diagnostico());
    if(!cambioVersion&&!Object.entries(detalles).some(([k,v])=>ex[k]!==v))return;
    const cambios={v:mv,n:mn,x:0,u:t,...detalles};
    if(ex){Object.assign(ex,cambios);S.save()}else S.add({id:me,a:t,...cambios});
    // después, el estado del actualizador se vuelve a publicar solo si cambió (p. ej. un error al final de la descarga)
    setInterval(()=>{if(!document.hidden)publicarDiagnostico()},30000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(publicarDiagnostico,1500)});
  },2500);
  function diagnostico(){
    const j=updInfo();
    if(typeof j?.perm!=='boolean')return {};
    const texto=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
    return {perm:j.perm,fase:texto(j.fase,24),step:texto(j.step,140),
      err:texto(j.err,140),t:Number.isSafeInteger(j.t)&&j.t>0?j.t:0};
  }
  function publicarDiagnostico(){
    if(PV_MODE||VIEWER()!==me)return;
    const ex=S.all().find(x=>x.id===me&&!x.x), d=diagnostico();
    if(!ex||!Object.keys(d).length||!Object.entries(d).some(([k,v])=>ex[k]!==v))return;
    Object.assign(ex,d,{u:Date.now()});S.save();
  }
  if(!PV_MODE)arranqueListo.then(render);
  if(!latest)fetch('dl/version.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(!latest&&j&&+j.vc){saveLatest(+j.vc,j.vn||'');render()}}).catch(()=>{});
  render();
})();
