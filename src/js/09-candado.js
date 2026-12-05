/* ====== Candado ====== */
const overlaysCandado='.lb.open,.modal.open,.secret.open,.credits.open';
(function(){
  const CODE=String(C.pin||'').padStart(4,'0'), lock=document.getElementById('lock'), pad=document.getElementById('pad'), dots=document.querySelectorAll('#pinDots i'), msg=document.getElementById('pinMsg');
  const MAX=5, WAIT=5*60*1000, IDLE=5*60*1000, AWAY=2*60*1000;
  const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}}, set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
  let v='', open=false, cd=null;
  ['1','2','3','4','5','6','7','8','9','','0','⌫'].forEach(k=>{
    if(!k){const sp=document.createElement('span');sp.setAttribute('aria-hidden','true');pad.appendChild(sp);return}
    const b=document.createElement('button'); b.textContent=k; if(k==='♥'||k==='⌫')b.className='ghost';
    if(k==='♥')b.setAttribute('aria-label','Borrar todo'); if(k==='⌫')b.setAttribute('aria-label','Borrar uno');
    b.addEventListener('click',()=>press(k)); pad.appendChild(b);
  });
  const btns=()=>pad.querySelectorAll('button');
  function paint(){dots.forEach((d,i)=>d.classList.toggle('f',i<v.length))}
  /* ---- Pausa tras varios intentos fallidos ---- */
  function lockedFor(){return Math.max(0,(+get('pin-until')||0)-Date.now())}
  function checkWait(){
    const ms=lockedFor(); btns().forEach(b=>b.disabled=ms>0);
    if(ms>0){const m=Math.floor(ms/60000), s=Math.ceil(ms%60000/1000)%60; msg.textContent=`Demasiados intentos. Espera ${m}:${String(s).padStart(2,'0')}`;
      clearTimeout(cd); cd=setTimeout(checkWait,1000)}
    else if(msg.textContent.startsWith('Demasiados')){msg.textContent=''}
  }
  function press(k){
    if(lockedFor()>0)return;
    if(k==='⌫'){v=v.slice(0,-1);paint();return}
    if(k==='♥'){if(v){v='';paint();const d=document.getElementById('pinDots');d.classList.remove('err');void d.offsetWidth;d.classList.add('err')}return}
    if(v.length>=4)return; v+=k; paint();
    if(v.length===4)setTimeout(test,200);
  }
  function test(){
    if(v===CODE){
      ok();
    }else{
      const d=document.getElementById('pinDots'); d.classList.remove('err'); void d.offsetWidth; d.classList.add('err');
      const n=(+get('pin-fails')||0)+1; v=''; setTimeout(paint,300);
      if(n>=MAX){set('pin-fails','0');set('pin-until',String(Date.now()+WAIT));checkWait();return}
      set('pin-fails',String(n));
      msg.textContent=`Código incorrecto. Te quedan ${MAX-n} ${MAX-n===1?'intento':'intentos'}`;
      setTimeout(()=>{if(!v&&!lockedFor())msg.textContent=''},2500);
    }
  }
  function ok(){
    if(gated)return;
    // con la app de Android se espera a saber si hay que actualizar antes de abrir
    if(!revisado){window.addEventListener('upd-revisado',()=>ok(),{once:true});return}
    set('pin-fails','0');
    msg.textContent='';
    setTimeout(()=>{if(gated)return;lock.classList.add('out');document.body.classList.remove('locked');burst(45);open=true;last=Date.now();window.dispatchEvent(new Event('unlocked'))},600);
    setTimeout(()=>{if(open)lock.style.display='none'},1500);
  }
  /* ---- Huella (solo dentro de la app de Android) ---- */
  const bioB=document.getElementById('bioBtn');
  const hasBio=()=>{try{return !!(window.AndroidApp&&AndroidApp.hasBio&&AndroidApp.hasBio())}catch(e){return false}};
  /* La app nueva expone AndroidApp.bioOk(): la huella o el bloqueo del celular se validó en nativo hace poco.
     Si existe, la página solo se abre cuando devuelve true (nadie puede "decir" que ya pasó la huella).
     Con una app vieja (sin bioOk) todo sigue como antes. */
  const nativeBio=()=>{try{return !!(window.AndroidApp&&typeof AndroidApp.bioOk==='function')}catch(e){return false}};
  const nativeOk=()=>{try{return nativeBio()&&AndroidApp.bioOk()===true}catch(e){return false}};
  /* Cómo entrar en ESTE celular: 'huella' (como siempre), 'codigo' (PIN de la app) o 'directo' (sin pedir nada).
     Lo guarda la app de Android (AndroidApp.entrada/pedirEntrada), no la página: así vale igual en los dos servidores,
     y para quitar la huella la app pide una huella nueva solo para ese cambio. Con APK sin ese puente siempre es huella. */
  const nativeModo=()=>{try{return nativeBio()&&typeof AndroidApp.entrada==='function'&&typeof AndroidApp.pedirEntrada==='function'}catch(e){return false}};
  const pinValido=()=>/^\d{1,4}$/.test(String(C.pin??''))&&CODE!=='0000';
  const modo=()=>{if(!hasBio()||!nativeModo())return 'huella';let m='huella';try{m=AndroidApp.entrada()}catch(e){}return m==='codigo'&&pinValido()?'codigo':m==='directo'?'directo':'huella'};
  let alCambiar=null;
  window.__entradaCambio=ok=>{pintaModo();const cb=alCambiar;alCambiar=null;cb?.(ok===true)};
  window.CANDADO_MODO={disponible:()=>!PV_MODE&&hasBio()&&nativeModo(),conCodigo:pinValido,get:modo,
    /* volver a huella es inmediato; quitarla pide en Android una huella nueva solo para este cambio */
    set:(m,cb)=>{if(PV_MODE||!nativeModo()||!['huella','codigo','directo'].includes(m))return cb?.(false);
      if(m==='codigo'&&!pinValido())return cb?.(false);
      let r=false;
      if(m==='huella'){try{r=AndroidApp.pedirEntrada('huella')===true}catch(e){}pintaModo();return cb?.(r)}
      alCambiar=cb;try{r=AndroidApp.pedirEntrada(m)===true}catch(e){}
      if(!r){alCambiar=null;cb?.(false)}}};
  const askBio=()=>{if(open||gated||modo()!=='huella'||(lockedFor()>0&&!nativeBio())||!hasBio())return;try{AndroidApp.bio()}catch(e){}};
  window.__bioOk=()=>{if(open||gated)return; if(nativeBio()&&!nativeOk())return; v='';paint();ok()};
  // después de guardar en el editor, la página se recarga: no vuelvas a pedir el código
  let edU=0; if(!PV_MODE)try{edU=+(sessionStorage.getItem('ed-unlock')||0);sessionStorage.removeItem('ed-unlock')}catch(e){}
  /* ---- Actualización obligatoria (solo en la app de Android): con una versión vieja no se entra, ni con huella, código o directo ----
     La versión más nueva sale de dl/version.json (la publica el CI junto con la APK). Sin internet se usa la última que se vio. */
  const appVc=(()=>{try{return typeof window.AndroidApp?.appVersion==='function'?(+AndroidApp.appVersion()||0):0}catch(e){return 0}})();
  const conPuerta=!PV_MODE&&!!window.AndroidApp;
  let gated=false, revisado=!conPuerta, gate=null, meta=0;
  /* versión válida: entero positivo que cabe en el int del puente (un número raro nunca debe encerrar a nadie) */
  const vcOk=x=>{x=+x;return Number.isInteger(x)&&x>0&&x<1e6?x:0};
  const vistaMin=()=>{let x=0;try{x=vcOk(localStorage.getItem('ver-min'))}catch(e){}try{x=Math.max(x,vcOk(JSON.parse(localStorage.getItem('ver-latest')||'{}').v))}catch(e){}return x};
  const permiso=()=>{try{return JSON.parse(AndroidApp.updInfo?.()||'{}').perm===true}catch(e){return false}};
  let autoVc=0, permAntes=false;
  function actualizar(vc,toque){
    try{if(typeof AndroidApp.startManualUpdate==='function'&&AndroidApp.startManualUpdate(vc))return}catch(e){}
    if(toque)location.href=APK_URL(VIEWER());
  }
  function puerta(vc){
    meta=vc; gated=true;
    if(open){open=false;document.querySelectorAll(overlaysCandado).forEach(e=>e.classList.remove('open'));lock.style.display='';lock.classList.remove('out');document.body.classList.add('locked')}
    lock.classList.add('upd');
    if(!gate){
      gate=document.createElement('div');gate.className='upd-gate';gate.setAttribute('role','alert');
      gate.innerHTML='<b>Hay una versión nueva de la app 💗</b><p>Para entrar, primero actualízala. No se borra nada.</p><button type="button" class="btn">Actualizar ahora</button><a target="_blank" rel="noopener">Descargar desde el navegador</a>';
      gate.querySelector('a').href=APK_URL(VIEWER());
      gate.querySelector('button').onclick=()=>actualizar(meta,true);
      lock.append(gate);
    }
    // la ventana del actualizador se abre sola una vez por versión cada que se abre la app; después queda el botón
    if(autoVc!==vc){autoVc=vc;permAntes=permiso();setTimeout(()=>{if(gated&&!document.hidden)actualizar(meta)},800)}
  }
  function quitarPuerta(){gated=false;lock.classList.remove('upd');gate?.remove();gate=null}
  async function revisar(){
    if(!conPuerta)return;
    let vr=0;
    for(const u of ['dl/version.json','https://raw.githubusercontent.com/Jonatan-Montiel/ale-meses/main/dl/version.json']){
      const ac=new AbortController(),t=setTimeout(()=>ac.abort(),5000);
      try{const r=await fetch(u+'?t='+Date.now(),{cache:'no-store',signal:ac.signal});
        if(r.ok){vr=vcOk((await r.json()).vc);if(vr)break}}catch(e){}finally{clearTimeout(t)}
    }
    // nunca baja: un servidor rezagado no levanta un bloqueo ya visto (las versiones solo suben)
    const m=Math.max(vr,vistaMin());
    if(m)try{localStorage.setItem('ver-min',String(m))}catch(e){}
    if(m>appVc)puerta(m);
    else if(gated){quitarPuerta();pintaModo();if(modo()==='directo')abrirDirecto();else setTimeout(askBio,300)}
    revisado=true;window.dispatchEvent(new Event('upd-revisado'));
  }
  // al regresar (p. ej. de Ajustes después de dar el permiso de instalar) se vuelve a abrir el actualizador solo si el permiso cambió
  let ultimaRev=0;
  document.addEventListener('visibilitychange',()=>{if(document.hidden||!conPuerta)return;
    // con la sesión abierta también se revisa al regresar (máximo cada 5 min): si salió una versión, se cierra
    if(!gated){if(Date.now()-ultimaRev>5*60e3){ultimaRev=Date.now();revisar()}return}const p=permiso();if(p&&!permAntes){permAntes=true;setTimeout(()=>{if(gated&&!document.hidden)actualizar(meta)},800)}revisar()});
  if(PV_MODE||(EDIT&&edU>Date.now())){const abrirEd=()=>{if(gated)return;lock.style.display='none';lock.classList.add('out');document.body.classList.remove('locked');open=true;window.__unlockRestore=true;setTimeout(()=>{if(gated)return;try{last=Date.now()}catch(e){}window.dispatchEvent(new Event('unlocked'))},50)};
    // en la app, la recarga del editor también espera a saber si hay que actualizar
    if(revisado)abrirEd();else window.addEventListener('upd-revisado',abrirEd,{once:true})}
  /* directo: se abre en cuanto termina de arrancar (antes, otras partes aún no existen) */
  else if(hasBio()&&modo()==='directo'){
    // con la app vieja no se entra: primero se revisa la versión
    pintaModo();
    if(revisado)setTimeout(abrirDirecto,0);else window.addEventListener('upd-revisado',()=>setTimeout(abrirDirecto,0),{once:true})}
  else if(hasBio()){pintaModo();setTimeout(askBio,500)}
  bioB.onclick=askBio;
  function abrirDirecto(){if(open||gated)return;lock.style.display='none';lock.classList.add('out');document.body.classList.remove('locked');open=true;last=Date.now();window.dispatchEvent(new Event('unlocked'))}
  // revisión de versión: va después de la entrada para poder cerrar lo que se haya abierto (p. ej. la recarga del editor)
  if(conPuerta){const m=vistaMin();if(m>appVc)puerta(m);revisar()}
  /* en directo tampoco se ve el teclado del PIN (mientras se revisa la versión, el candado queda sin teclado) */
  function pintaModo(){if(!hasBio())return;const m=modo(),h=m==='huella';bioB.hidden=!h;lock.classList.toggle('nat',(h&&nativeBio())||m==='directo')}
  /* ---- Volver a bloquear si se deja sin usar o al regresar de otra app ---- */
  function relock(){
    if(PV_MODE||!open||modo()==='directo'||!document.getElementById('lock'))return; open=false; v=''; paint();
    document.querySelectorAll(overlaysCandado).forEach(e=>e.classList.remove('open'));
    msg.textContent='';
    pintaModo(); revisar(); lock.style.display=''; void lock.offsetWidth; lock.classList.remove('out'); document.body.classList.add('locked'); checkWait(); setTimeout(askBio,400);
  }
  let last=Date.now(), hiddenAt=0;
  ['pointerdown','keydown','scroll','touchstart'].forEach(ev=>window.addEventListener(ev,()=>{last=Date.now()},{passive:true,capture:true}));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){hiddenAt=Date.now()}
    else if(hiddenAt&&Date.now()-hiddenAt>=AWAY){relock()}
  });
  setInterval(()=>{if(open&&!document.hidden&&Date.now()-last>=IDLE)relock()},15000);
  checkWait();
})();

/* ====== Cerrar sesión en este dispositivo ====== */
(function(){
  const b=document.getElementById('logoutBtn'); b.style.display=''; b.textContent='Cerrar sesión en este dispositivo';
  b.onclick=()=>{
    confirmAction(b,'Cerrar sesión',async()=>{
      cacheCerrada=true;
      const borrarCaches=Promise.all([fotosSinRed.borrar(),borrarContenidoLocal()]);
      try{Object.keys(localStorage).filter(k=>/^(app-key|respaldo-manual-t|planes-cache|aprender-cache|notas-cache|notas-visto|racha-|animo-cache|preguntas-cache|deseos-cache|data-cache|rs-visto|versiones-cache|ver-latest|botella-cache|debo-cache|elige-cache|corazones-cache|dibujos-cache|dw-visto|sellos-cache|fotoreto-cache|probable-cache|fotocom-cache|fc-visto|dt-visto-|detalles-cache|pend-quitados|actividad-cache|act-visto|act-desde|insignias-cache|insig-init|hoy-visto|especiales-cache|sv-av-|an-av-|prefs-cache|tema-cache|tema-compartido-u|voz-visto|like-visto|tip-|parajon-cache|cumpleyo-av-|extrano-cache|recetas-cache|cumple-av-|diario-cache|retos-cache|voz-cache|pelis-cache|cm-av-|eventos-cache|canciones-cache|juegos-cache|yo-soy|av-last-|fotos-ale-cache|fotos-pend:|gh-token|gh-repo|pin-fails|pin-until|vales-ale-|abrela-ale-|lista-ale-)/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}
      await borrarCaches;
      try{sessionStorage.clear()}catch(e){}
      try{if(window.AndroidApp){window.AndroidApp.relink();return}}catch(e){}
      location.replace(location.pathname);
    },'Tendrás que abrir de nuevo el link especial.');
  };
})();

