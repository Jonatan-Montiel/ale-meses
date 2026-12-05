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
    set('pin-fails','0');
    msg.textContent='';
    setTimeout(()=>{lock.classList.add('out');document.body.classList.remove('locked');burst(45);open=true;last=Date.now();window.dispatchEvent(new Event('unlocked'))},600);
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
  const askBio=()=>{if(open||modo()!=='huella'||(lockedFor()>0&&!nativeBio())||!hasBio())return;try{AndroidApp.bio()}catch(e){}};
  window.__bioOk=()=>{if(open)return; if(nativeBio()&&!nativeOk())return; v='';paint();ok()};
  // después de guardar en el editor, la página se recarga: no vuelvas a pedir el código
  let edU=0; if(!PV_MODE)try{edU=+(sessionStorage.getItem('ed-unlock')||0);sessionStorage.removeItem('ed-unlock')}catch(e){}
  if(PV_MODE||(EDIT&&edU>Date.now())){lock.style.display='none';lock.classList.add('out');document.body.classList.remove('locked');open=true;window.__unlockRestore=true;setTimeout(()=>{try{last=Date.now()}catch(e){}window.dispatchEvent(new Event('unlocked'))},50)}
  /* directo: se abre en cuanto termina de arrancar (antes, otras partes aún no existen) */
  else if(hasBio()&&modo()==='directo'){setTimeout(()=>{if(open)return;lock.style.display='none';lock.classList.add('out');document.body.classList.remove('locked');open=true;last=Date.now();window.dispatchEvent(new Event('unlocked'))},0)}
  else if(hasBio()){pintaModo();setTimeout(askBio,500)}
  bioB.onclick=askBio;
  function pintaModo(){if(!hasBio())return;const h=modo()==='huella';bioB.hidden=!h;lock.classList.toggle('nat',h&&nativeBio())}
  /* ---- Volver a bloquear si se deja sin usar o al regresar de otra app ---- */
  function relock(){
    if(PV_MODE||!open||modo()==='directo'||!document.getElementById('lock'))return; open=false; v=''; paint();
    document.querySelectorAll(overlaysCandado).forEach(e=>e.classList.remove('open'));
    msg.textContent='';
    pintaModo(); lock.style.display=''; void lock.offsetWidth; lock.classList.remove('out'); document.body.classList.add('locked'); checkWait(); setTimeout(askBio,400);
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

