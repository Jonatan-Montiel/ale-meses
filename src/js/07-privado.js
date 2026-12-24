/* ====== Sesión personal y datos privados ======
   Cada quien configura su PIN y una app autenticadora (MFA). Los dos se piden para entrar en otro celular,
   y la sesión solo queda activa en uno. «sesion-yo.bin» y «sesion-ella.bin» guardan la llave privada envuelta con el PIN
   y con la parte que api/mfa.js entrega si el código MFA es correcto. Esa parte depende del PIN: así, probar cada PIN
   exige preguntarle al servidor, aunque alguien haya visto un código. Cada archivo lo escribe solo su dueño;
   el permiso que da el otro para configurar de nuevo va aparte, en «permiso-yo.bin» y «permiso-ella.bin».
   «priv-yo.bin» y «priv-ella.bin» van cifrados con la llave privada, así que el otro no puede leerlos. */
const SESION=window.SESION=(()=>{
  const MFA_URL='https://nuestrolugar.vercel.app/api/mfa', VUELTAS=600000, PERMISO=24*3600e3;
  const A=window.AndroidApp, yo=VIEWER(), otro=yo==='yo'?'ella':'yo';
  const ARCHIVO='sesion-'+yo+'.bin', PRIV='priv-'+yo+'.bin', PERM=w=>'permiso-'+w+'.bin';
  const nombre=w=>w==='yo'?C.yo:C.ella;
  const aplica=!PV_MODE&&GG.on&&typeof A?.privGet==='function';
  const leerNativo=()=>{try{return JSON.parse(A.privGet()||'{}')||{}}catch(e){return {}}};
  const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
  const de64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
  const hex=n=>[...bytes(n)].map(b=>b.toString(16).padStart(2,'0')).join('');
  let local=aplica?leerNativo():{}, llave=null, anterior=null, motivo='', provisional=false, panel=null;
  const activa=()=>aplica&&!!local.sid;
  const bloqueada=()=>aplica&&!local.sid&&!provisional;
  const emitir=n=>window.dispatchEvent(new Event(n));
  const aparato=()=>(navigator.userAgent.match(/;\s*([^;()]+?)\s+Build\//)?.[1]||'otro celular').slice(0,40);

  async function mfa(cuerpo){
    const r=await fetch(MFA_URL,{method:'POST',body:JSON.stringify(cuerpo),signal:AbortSignal.timeout?.(20000)}).catch(()=>null);
    if(r?.ok)return r.json();
    const falla=new Error(!r?'No hay conexión. Intenta otra vez.':r.status===401?'El código de tu app autenticadora no es correcto o ya cambió.':
      r.status===429?'Demasiados intentos. Espera 5 minutos.':
      r.status===503?'El segundo factor todavía no está configurado en el servidor.':'No pude revisar el código. Intenta otra vez.');
    falla.caido=!r||r.status>=500;
    throw falla;
  }
  const derivar=async(pin,sal,vueltas,uso)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sal,iterations:vueltas},
    await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},uso==='pv',['encrypt','decrypt']);
  /* Pide al servidor la parte que corresponde a este PIN. Con otro PIN contesta otra parte, que no abre nada. */
  async function pedirParte(kid,codigo,pin){
    const pv=await derivar(pin,new TextEncoder().encode('nl-pv:'+yo+':'+kid),VUELTAS,'pv');
    return (await mfa({a:'ver',kid,codigo,pv:b64(new Uint8Array(await crypto.subtle.exportKey('raw',pv)))})).parte;
  }
  const envoltura=(pin,parte,sal,vueltas)=>derivar(pin+':'+parte,sal,vueltas);
  const datosExtra=kid=>new TextEncoder().encode('nl-priv:'+yo+':'+kid);
  async function envolver(m,pin,parte,kid){
    const sal=bytes(16), iv=bytes(12);
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:datosExtra(kid)},await envoltura(pin,parte,sal,VUELTAS),m));
    return {sal:b64(sal),it:VUELTAS,iv:b64(iv),m:b64(ct)};
  }
  async function abrir(reg,pin,parte){
    const k=await envoltura(pin,parte,de64(reg.sal),reg.it);
    try{return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:de64(reg.iv),additionalData:datosExtra(reg.kid)},k,de64(reg.m)))}
    catch(e){throw new Error('Ese no es tu PIN.')}
  }
  const pinDebil=p=>!/^\d{6}$/.test(p)?'El PIN debe tener 6 números.':
    /^(\d)\1+$/.test(p)||'01234567890'.includes(p)||'09876543210'.includes(p)?'Ese PIN es muy fácil de adivinar. Elige otro.':'';
  const importar=m=>crypto.subtle.importKey('raw',de64(m),'AES-GCM',false,['encrypt','decrypt']);
  const cargarLlave=async()=>{
    llave=local.m?await importar(local.m):null;
    anterior=local.ant?{lid:local.ant.lid,llave:await importar(local.ant.m)}:null;
  };
  // El permiso deja de valer en cuanto se configura de nuevo, porque «kt» queda después.
  const permitido=(reg,p)=>!!p?.t&&p.t>(reg?.kt||0)&&Date.now()-p.t<PERMISO;

  async function guardarAqui(m,parte,reg,ant){
    const nuevo={sid:reg.sid,m:b64(m),p:parte,kid:reg.kid,lid:reg.lid,kt:reg.kt,t:reg.t,...(ant?{ant}:{})};
    if(A.privSet(JSON.stringify(nuevo))!==true)throw new Error('Este celular no pudo guardar tu sesión. Intenta otra vez.');
    local=nuevo;motivo='';provisional=false;
    await cargarLlave();
  }
  function avisarCierre(reg){
    const av=C.avisos||{}, topic=String((yo==='yo'?av.ntfy:av.ntfyElla)||'').trim();
    if(!topic)return;
    NTFY({topic,title:'Se cerró la sesión en este celular',message:'Tu app se abrió en '+reg.disp+'. Si no fuiste tú, entra otra vez y cambia tu PIN.',
      priority:5,sesion:{s:reg.sid,t:reg.t},click:location.origin+location.pathname+'?ir=sesion'}).catch(()=>{});
  }
  // Estos cambios los hace la persona en el momento: si fallan se le dice, no quedan por enviar.
  const escribir=(archivo,fn,verifica)=>GG.update(archivo,fn,verifica).catch(e=>{try{localStorage.removeItem('gg-pend:'+archivo)}catch(_){}throw e});
  const guardado=(mio,r)=>r?.sid===mio.sid&&r.m===mio.m;
  async function activar(m,parte,armar,ant){
    const sid=hex(12);
    let previo, reg;
    await escribir(ARCHIVO,r=>{
      // Si se repite porque no se pudo confirmar, lo que hay ya puede ser esto mismo.
      if(r?.sid!==sid)previo=r;
      // Siempre crece, aunque los relojes de los celulares no coincidan.
      return reg={...armar(previo),sid,disp:aparato(),t:Math.max(Date.now(),(previo?.t||0)+1)};
    },guardado);
    await guardarAqui(m,parte,reg,ant);
    if(previo?.sid)avisarCierre(reg);
  }
  async function crear(pin,kid,codigo){
    const permiso=await GG.pull(PERM(yo),true), parte=await pedirParte(kid,codigo,pin), m=bytes(32), env=await envolver(m,pin,parte,kid), lid=hex(8);
    await activar(m,parte,previo=>{
      // Otro celular pudo configurar la sesión mientras tanto.
      if(previo?.m&&!permitido(previo,permiso))throw new Error('Esta app ya tiene PIN.');
      return {...env,kid,lid,kt:Math.max(Date.now(),(previo?.kt||0)+1,(permiso?.t||0)+1)};
    });
  }
  async function entrar(pin,codigo){
    const reg=await GG.pull(ARCHIVO,true);
    if(!reg?.m)throw new Error('No encontré tu sesión. Intenta otra vez.');
    const permiso=await GG.pull(PERM(yo)), parte=await pedirParte(reg.kid,codigo,pin), m=await abrir(reg,pin,parte);
    let ant;
    if(reg.ant)ant={lid:reg.ant.lid,m:b64(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:de64(reg.ant.iv)},await importar(b64(m)),de64(reg.ant.m))))};
    await activar(m,parte,previo=>{
      if(previo?.m!==reg.m)throw new Error('Tu PIN cambió hace un momento. Intenta otra vez.');
      return previo;
    },ant);
    // Ya entró: el permiso para configurar de nuevo no hace falta.
    if(permitido(reg,permiso))marcarPermiso(yo,false).catch(()=>{});
  }
  /* Cambiar el PIN también cambia la llave privada, para que quien tuviera la anterior no lea lo nuevo.
     La anterior viaja cifrada con la nueva hasta que «Mi día» quede guardado otra vez: un corte a la mitad no pierde nada. */
  async function cambiarPin(actual,nuevo,codigo){
    const reg=await GG.pull(ARCHIVO,true);
    if(reg?.sid!==local.sid)throw new Error('Tu sesión ya no está activa en este celular.');
    await abrir(reg,actual,local.p);
    if(anterior&&(await GG.pull(PRIV))?.lid===anterior.lid)throw new Error('Todavía se está guardando tu cambio anterior. Intenta en un momento.');
    const parte=await pedirParte(reg.kid,codigo,nuevo), m=bytes(32), env=await envolver(m,nuevo,parte,reg.kid), lid=hex(8), iv=bytes(12);
    const ant={lid:local.lid,iv:b64(iv),m:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await importar(b64(m)),de64(local.m))))};
    let hecho;
    await escribir(ARCHIVO,r=>{
      if(r?.sid!==local.sid||r.m!==reg.m&&r.m!==env.m)throw new Error('Tu sesión cambió. Intenta otra vez.');
      return hecho={...r,...env,lid,ant,kt:Math.max(Date.now(),(reg.kt||0)+1)};
    },guardado);
    await guardarAqui(m,parte,hecho,{lid:local.lid,m:local.m});
    emitir('sesion-llave');
  }
  const marcarPermiso=(w,on)=>{const t=on?Date.now():0;return escribir(PERM(w),()=>({t}),(mio,r)=>r?.t===mio.t)};

  function cerrar(texto){
    if(!local.sid)return;
    try{A.privClear()}catch(e){}
    local={};llave=null;motivo=texto;provisional=false;
    // La copia local de «Mi día» se queda: va cifrada y sin el código no se abre, y así no se pierde lo que faltaba enviar.
    emitir('sesion-cerrada');emitir('sesion-cambio');
    pintar();
  }
  // Android la llama cuando el aviso de cierre llega con la app abierta.
  window.__sesionCerrada=()=>cerrar('Se cerró la sesión aquí porque tu app se abrió en otro celular.');
  async function revisar(){
    if(!activa())return;
    const sid=local.sid;
    try{
      const reg=await GG.pull(ARCHIVO);
      // Solo cierra otra sesión más nueva: una lectura vacía, fallida o atrasada no saca a nadie.
      if(reg?.sid&&local.sid===sid&&reg.sid!==sid&&reg.t>local.t)
        cerrar('Se cerró la sesión aquí porque tu app se abrió en '+reg.disp+'.');
    }catch(e){}
  }

  const campo=(id,label,auto='off',mfaCampo=false)=>{
    const input=h('input',{id,type:mfaCampo?'text':'password',inputmode:'numeric',pattern:'[0-9]*',autocomplete:auto,required:''});
    // Al completar los 6 números pasa al siguiente campo o continúa; también acepta un código pegado con espacios.
    input.oninput=()=>{
      input.value=input.value.replace(/\D/g,'').slice(0,6);
      if(input.value.length<6)return;
      const campos=[...input.form.elements].filter(x=>x.matches('input')), vacio=campos.find(x=>x.value.length<6);
      if(vacio)vacio.focus();else input.form.requestSubmit();
    };
    return [input,h('label',{for:id},label,input)];
  };
  function formulario(campos,boton,hacer){
    const msg=h('p',{class:'ses-msg',role:'alert'}), b=h('button',{type:'submit',class:'btn'},boton);
    const f=h('form',{class:'ses-form',novalidate:''},campos.map(c=>c[1]),msg,b);
    f.onsubmit=async e=>{
      e.preventDefault();
      if(b.disabled)return;
      msg.textContent='';b.disabled=true;b.textContent='Un momento…';
      try{await hacer(campos.map(c=>c[0].value))}
      catch(err){
        // Se borra solo lo que ya no sirve, para escribirlo otra vez.
        const ultimo=campos.at(-1)[0];ultimo.value='';ultimo.focus();
        msg.textContent=err.status||err instanceof TypeError||err.name==='TimeoutError'?'No hay conexión. Intenta otra vez.':err.message}
      finally{b.disabled=false;b.textContent=boton}
    };
    return f;
  }
  const nuevoPin=(pin,repetido)=>{
    const debil=pinDebil(pin);
    if(debil)throw new Error(debil);
    if(pin!==repetido)throw new Error('Los dos PIN no son iguales.');
  };
  // Instalar la app autenticadora puede tardar y recargar esta: durante una hora se sigue con la misma clave.
  const ALTA='mfa-alta';
  async function alta(){
    const g=LS.get(ALTA);
    try{const x=JSON.parse(g);if(x.w===yo&&Date.now()-x.t<3600e3)return x}catch(e){}
    const x={...await mfa({a:'alta'}),w:yo,t:Date.now()};
    LS.set(ALTA,JSON.stringify(x));
    return x;
  }
  /* Segundo paso al configurar: agregar la cuenta en la app autenticadora y comprobarla. */
  function pasoMfa(mio,pin,{kid,secreto}){
    const cuenta='Nuestro lugar ('+nombre(yo)+')';
    const enlace='otpauth://totp/'+encodeURIComponent(cuenta)+'?secret='+secreto+'&issuer='+encodeURIComponent('Nuestro lugar');
    const copiar=h('button',{type:'button',class:'btn alt',onclick:async()=>{
      try{await navigator.clipboard.writeText(secreto);copiar.textContent='Clave copiada'}catch(e){getSelection().selectAllChildren(clave)}
    }},'Copiar la clave');
    const clave=h('code',{class:'ses-clave'},secreto.match(/.{4}/g).join(' '));
    mio.replaceChildren(h('h2',null,'Conecta tu app autenticadora'),
      h('p',null,'Toca el botón para agregar la cuenta en Google o Microsoft Authenticator. Luego regresa y escribe los 6 números que te muestre.'),
      h('div',{class:'ses-form'},h('a',{class:'btn',href:enlace},'Abrir mi app autenticadora'),clave,copiar),
      formulario([campo('sesMfa','Código de 6 números','one-time-code',true)],'Terminar',async([c])=>{
        try{await crear(pin,kid,c)}catch(e){return despues(e)}
        try{localStorage.removeItem(ALTA)}catch(e){}
        listo();
      }),
      h('small',null,'Si no tienes una, el botón te lleva a instalar Google Authenticator: regresa y tócalo otra vez. Si ya la tienes y no se abre, elige en ella «Ingresar clave de configuración» y pega la clave.'));
  }
  // Si el servidor no responde, quien ya usaba la app en este celular entra y lo configura después.
  function despues(e){
    if(!e.caido||local.falta||motivo)throw e;
    provisional=true;listo();
    appToast('No se pudo configurar tu PIN. Te lo pediré la próxima vez.');
  }
  function configurar(mio){
    mio.replaceChildren(h('h2',null,'Configura tu PIN'),
      h('p',null,'Se pide para entrar en otro celular y protege «Mi día». En este seguirás entrando como siempre.'),
      formulario([campo('sesNuevo','PIN de 6 números','new-password'),campo('sesRepite','Repítelo','new-password')],'Continuar',async([a,b])=>{
        nuevoPin(a,b);
        let x;try{x=await alta()}catch(e){return despues(e)}
        pasoMfa(mio,a,x);
      }),h('small',null,'Solo tú debes saberlo. Es distinto del código con el que abren la app entre los dos.'));
  }
  function listo(){pintar();emitir('sesion-cambio');emitir('sesion-lista')}
  async function pintar(){
    const lock=document.getElementById('lock');
    lock.classList.toggle('ses',bloqueada());
    if(!bloqueada()){panel?.remove();panel=null;return}
    if(!panel){panel=h('div',{class:'ses'});lock.append(panel)}
    const mio=panel;
    mio.replaceChildren(h('p',{role:'status'},'Revisando tu sesión…'));
    let reg, permiso;
    try{reg=await GG.pull(ARCHIVO,true);permiso=await GG.pull(PERM(yo))}
    catch(e){
      if(mio!==panel)return;
      // Quien ya usaba la app no se queda fuera por no tener internet; se le pide configurar su PIN la próxima vez.
      if(!local.falta&&!motivo){provisional=true;return listo()}
      mio.replaceChildren(h('h2',null,'Sin conexión'),h('p',null,'Necesito internet para revisar tu sesión.'),
        h('button',{type:'button',class:'btn',onclick:pintar},'Reintentar'));
      return;
    }
    if(mio!==panel)return;
    if(!reg?.m)return configurar(mio);
    const puede=permitido(reg,permiso);
    const deNuevo=h('button',{type:'button',class:'btn alt',onclick:()=>confirmAction(deNuevo,'Configurar de nuevo',()=>configurar(mio),
      'Tu «Mi día» empezará vacío. Si recuerdas tu PIN y tienes tu app autenticadora, mejor entra con ellos.')},'Configurar de nuevo');
    mio.replaceChildren(h('h2',null,'La app de '+nombre(yo)),
      h('p',null,motivo||'Para entrar en este celular, escribe tu PIN y el código de tu app autenticadora.'),
      formulario([campo('sesPin','Tu PIN','current-password'),campo('sesCodigo','Código de tu app autenticadora','one-time-code',true)],'Entrar',
        async([a,b])=>{await entrar(a,b);listo()}),
      h('small',null,'Solo puede haber una sesión: al entrar aquí se cierra en el otro celular. '+
        (puede?nombre(otro)+' te permitió configurar de nuevo, si perdiste tu PIN o tu app autenticadora.':
          'Si perdiste tu PIN o tu app autenticadora, '+nombre(otro)+' puede permitirte configurarlos de nuevo.')),
      ...(puede?[h('div',{class:'ses-form'},deNuevo)]:[]));
  }

  let ventana;
  async function abrirAjustes(){
    if(!activa()||ventana?.open)return;
    if(!ventana){
      ventana=h('dialog',{id:'sesionVentana',class:'carta-ventana','aria-labelledby':'sesionVentanaTitulo',onclick:e=>{if(e.target===ventana)ventana.close()}});
      document.body.append(ventana);NAV_HISTORY.watchDialog(ventana);
    }
    const permiso=h('div',{class:'ses-permiso'}), hecho=h('p',{class:'ses-msg',role:'status'});
    const cambio=formulario([campo('sesActual','PIN actual','current-password'),campo('sesCambia','PIN nuevo','new-password'),campo('sesCambia2','Repite el nuevo','new-password'),campo('sesCambiaMfa','Código de tu app autenticadora','one-time-code',true)],
      'Cambiar PIN',async([a,b,c,d])=>{nuevoPin(b,c);await cambiarPin(a,b,d);cambio.reset();appToast('Tu PIN cambió')});
    ventana.replaceChildren(h('div',{class:'carta-hoja carta-form'},h('h2',{id:'sesionVentanaTitulo'},'Sesión y PIN'),
      h('p',null,'Tu sesión está activa en este celular ('+aparato()+').'),cambio,permiso,hecho),
      h('button',{type:'button',class:'carta-x','aria-label':'Cerrar',html:icoSVG('x',20),onclick:()=>ventana.close()}));
    ventana.showModal();
    const intentar=async(fn,bien)=>{hecho.textContent='Un momento…';try{await fn();hecho.textContent=bien}catch(e){hecho.textContent=e.status?'No se pudo guardar. Intenta otra vez.':e.message}};
    let mio, dado, suyo;try{mio=await GG.pull(ARCHIVO);dado=await GG.pull(PERM(yo));suyo=await GG.pull('sesion-'+otro+'.bin')}catch(e){}
    if(permitido(mio,dado)){
      const b=h('button',{type:'button',class:'btn small',onclick:()=>intentar(()=>marcarPermiso(yo,false),'Listo, se canceló el permiso.')},'Cancelar el permiso');
      permiso.append(h('p',null,nombre(otro)+' permitió configurar tu app de nuevo. Si no lo pediste, cancélalo.'),b);
    }
    if(suyo?.m){
      const b=h('button',{type:'button',class:'btn small alt'},'Permitir que '+nombre(otro)+' configure de nuevo');
      b.onclick=()=>confirmAction(b,'Permitir',()=>intentar(async()=>{
        await marcarPermiso(otro,true);
        const av=C.avisos||{}, topic=String((otro==='yo'?av.ntfy:av.ntfyElla)||'').trim();
        if(topic)NTFY({topic,title:'Tu sesión',message:nombre(yo)+' permitió configurar tu app de nuevo. Si no lo pediste, cancélalo en Configuración, Sesión y PIN.',priority:5}).catch(()=>{});
      },'Listo. Tiene 24 horas para configurarla.'),
        [nombre(otro)+' podrá elegir otro PIN y otra app autenticadora durante 24 horas, y recibirá un aviso.','Su «Mi día» empezará vacío: lo anterior no se puede recuperar sin su PIN anterior.']);
      permiso.append(b);
    }
  }

  const cargada=cargarLlave().catch(()=>{});
  if(aplica){
    window.addEventListener('gg-datos',()=>{void revisar()});
    setTimeout(revisar,1500);pollVisible(revisar,60e3);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisar()});
    if(bloqueada()){document.getElementById('lock').classList.add('ses');queueMicrotask(pintar)}
  }
  return {activa,bloqueada,abrirAjustes,revisar,cargada,llave:()=>llave,anterior:()=>anterior,lid:()=>local.lid,kt:()=>local.kt||0};
})();

/* ---- «Mi día»: registros privados por persona ---- */
const PRIVADO=window.PRIVADO=(()=>{
  const ARCHIVO='priv-'+VIEWER()+'.bin', LK='midia-cache', PEND=LK+'-pend', BORRADOR=LK+'-borrador', DIA=864e5;
  const A=window.AndroidApp, subs=[];
  let L=[], ocupado=false, otra=false, listo=false, cola=Promise.resolve(), firma='';
  const avisa=()=>{subs.forEach(f=>f());programar()};
  const cifrar=async (datos,k)=>{
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(datos))));
    const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return b64(o);
  };
  const descifrar=async (texto,k)=>{
    const u=Uint8Array.from(atob(texto),c=>c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},k,u.slice(12))));
  };
  const guardar=()=>cola=cola.then(async()=>{
    const k=SESION.llave();
    if(!k)return;
    const texto=await cifrar(L,k);
    if(SESION.llave()===k)LS.set(LK,texto);
  }).catch(()=>{});
  /* Lo que se está escribiendo, cifrado y solo en este celular: Android puede cerrar la app antes de guardarlo. */
  let leida;
  const leido=new Promise(ok=>{leida=ok});
  const borrador=v=>cola=cola.then(async()=>{
    if(!v){localStorage.removeItem(BORRADOR);return}
    const k=SESION.llave();
    if(k)LS.set(BORRADOR,await cifrar(v,k));
  }).catch(()=>{});
  async function leerBorrador(){
    await leido;
    const t=LS.get(BORRADOR), k=SESION.llave();
    if(!t||!k)return null;
    try{return await descifrar(t,k)}catch(e){return null}
  }
  /* Lo que hay en internet: null si no hay nada o si es de una configuración anterior que ya se reemplazó. */
  async function remoto(r,k){
    if(!r?.d)return null;
    if(r.lid===SESION.lid())return descifrar(r.d,k);
    const antes=SESION.anterior();
    if(antes&&r.lid===antes.lid)return descifrar(r.d,antes.llave);
    if((r.kt||0)>SESION.kt())throw new Error('Hay una sesión más nueva');
    return null;
  }
  async function enviar(){
    if(!SESION.activa()||!SESION.llave())return;
    if(ocupado){otra=true;return}
    ocupado=true;
    const k=SESION.llave();
    try{
      await GG.update(ARCHIVO,async r=>{
        // Primero se lee lo remoto: lo que se guarde mientras tanto ya está en L al combinar.
        const lista=await remoto(r,k), antes=JSON.stringify(L);
        L=GG.merge(L,lista);
        const datos=await cifrar(L,k);
        if(SESION.llave()!==k)throw new Error('La sesión cambió');
        if(JSON.stringify(L)!==antes){guardar();avisa()}
        return {d:datos,lid:SESION.lid(),kt:SESION.kt()};
      });
      GG.ok(ARCHIVO);
      if(!otra)try{localStorage.removeItem(PEND)}catch(e){}
    }catch(e){if(SESION.activa())GG.retry(ARCHIVO,enviar)}
    ocupado=false;
    if(otra){otra=false;enviar()}
  }
  async function traer(){
    const k=SESION.llave();
    if(!SESION.activa()||!k)return;
    try{
      const r=await GG.pull(ARCHIVO), f=GG.firma(ARCHIVO);
      if(f&&f===firma)return;
      const lista=await remoto(r,k);
      if(SESION.llave()!==k)return;
      firma=f;listo=true;
      const antes=JSON.stringify(L);
      L=GG.merge(L,lista);
      if(JSON.stringify(L)!==antes){guardar();avisa()}else programar();
      // Quedó con la llave anterior al cambiar el PIN: se guarda con la nueva.
      if(r?.lid&&r.lid===SESION.anterior()?.lid)enviar();
    }catch(e){}
  }
  async function iniciar(){
    await SESION.cargada;
    firma='';
    const k=SESION.llave();
    if(!SESION.activa()||!k){L=[];listo=false;subs.forEach(f=>f());return}
    const t=LS.get(LK), antes=SESION.anterior();
    if(t)try{const lista=await descifrar(t,k).catch(e=>{if(antes)return descifrar(t,antes.llave);throw e});L=GG.merge(L,lista);listo=true}catch(e){}
    avisa();leida();
    await traer();
    if(LS.get(PEND)==='1')enviar();
  }
  function cambio(){LS.set(PEND,'1');guardar();avisa();enviar()}
  const poner=x=>{
    const i=L.findIndex(y=>y.id===x.id), previo=L[i];
    const r={...x,id:x.id||UID(),a:previo?.a||x.a||Date.now(),u:Math.max(Date.now(),(previo?.u||0)+1)};
    if(i<0)L=[...L,r];else L=L.with?L.with(i,r):L.map((y,j)=>j===i?r:y);
    return r;
  };
  const put=x=>{const r=poner(x);cambio();return r};
  // Al borrar solo queda la marca: el contenido no se conserva.
  const del=id=>{const x=L.find(y=>y.id===id);if(x){poner({id,k:x.k,a:x.a,x:1});cambio()}};

  /* Fechas locales del celular, igual que las alarmas de Android. */
  const partes=x=>{const [y,m,d]=x.f.split('-').map(Number),[hh,mm]=(x.h||'10:00').split(':').map(Number);return {y,m:m-1,d,hh,mm}};
  function vez(p,rep,i){
    if(rep==='mes'||rep==='anio'){
      const meses=p.m+(rep==='mes'?i:i*12), ultimo=new Date(p.y,meses+1,0).getDate();
      return new Date(p.y,meses,Math.min(p.d,ultimo),p.hh,p.mm).getTime();
    }
    return new Date(p.y,p.m,p.d+(rep==='dia'?i:rep==='semana'?i*7:0),p.hh,p.mm).getTime();
  }
  function veces(x,desde,hasta){
    const p=partes(x), inicio=vez(p,'',0), out=[];
    if(!Number.isFinite(inicio))return out;
    if(!x.rep)return inicio>=desde&&inicio<=hasta?[inicio]:out;
    const paso={dia:DIA,semana:7*DIA,mes:31*DIA,anio:366*DIA}[x.rep];
    if(!paso)return out;
    for(let i=Math.max(0,Math.floor((desde-inicio)/paso)-1);;i++){
      const t=vez(p,x.rep,i);
      if(t>hasta)return out;
      if(t>=desde)out.push(t);
    }
  }
  const proximo=x=>veces(x,Date.now(),Date.now()+(x.rep?400*DIA:1e13))[0]??null;
  const avisosListos=()=>typeof A?.setRecordatorios==='function';
  const ANTES={10:'En 10 minutos: ',60:'En 1 hora: ',1440:'Mañana: '};
  let programado='';
  function programar(){
    // Sin haber leído la lista no se tocan las alarmas: vacía las borraría todas.
    if(!listo||!SESION.activa()||!avisosListos())return;
    const ahora=Date.now(), hasta=ahora+90*DIA, lista=[], primeros=[], marcas=new Set(L.filter(x=>!x.x&&x.k==='marca'&&x.on).map(x=>x.id));
    for(const x of L){
      if(x.x)continue;
      const desde=lista.length;
      const poner=(t,antes='')=>{if(t>=ahora)lista.push({t,x:antes+x.t,k:x.k})};
      // Lo que toca después de 90 días también se programa: puede que no se vuelva a abrir la app antes.
      const cuando=()=>{const v=veces(x,ahora,hasta), t=v.length?null:proximo(x);return t?[t]:v};
      if(x.k==='rec')for(const t of cuando()){
        poner(t);
        if(ANTES[x.av])poner(t-x.av*6e4,ANTES[x.av]);
      }
      if(x.k==='pend'&&x.f&&!x.ok)cuando().forEach(t=>poner(t));
      // Un hábito no avisa el día que ya se marcó.
      if(x.k==='hab'&&x.h)for(const t of veces({f:DK(new Date()),h:x.h,rep:'dia'},ahora,hasta))
        if(!marcas.has(x.id+':'+DK(new Date(t))))poner(t);
      if(x.k==='venc'){
        const p=partes(x);
        for(const n of [30,7,1,0].filter(n=>n<=(x.av??30))){
          const t=new Date(p.y,p.m,p.d-n,p.hh,p.mm).getTime();
          if(t>=ahora)lista.push({t,k:x.k,x:x.t+(n?n===1?' vence mañana':' vence en '+n+' días':' vence hoy')});
        }
      }
      // El primer aviso de cada registro siempre cabe, aunque otros se repitan a diario.
      if(lista.length>desde)primeros.push(...lista.splice(desde,1));
    }
    const orden=(a,b)=>a.t-b.t;
    const json=JSON.stringify([...primeros,...lista.sort(orden)].slice(0,500).sort(orden));
    if(json===programado)return;
    try{if(A.setRecordatorios(json)===true)programado=json}catch(e){}
  }
  if(!PV_MODE){
    window.addEventListener('sesion-cambio',()=>{programado='';if(!SESION.activa())L=[];iniciar()});
    window.addEventListener('sesion-llave',cambio);
    alLlegarDatos(ARCHIVO,traer);
    // Lo que se guardó desde el widget, con la app abierta detrás.
    window.addEventListener('storage',async e=>{
      const k=SESION.llave();
      if(e.key!==LK||!e.newValue||!k)return;
      try{const lista=await descifrar(e.newValue,k);if(SESION.llave()===k){L=GG.merge(L,lista);avisa()}}catch(_){}
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){traer();programar()}});
    window.addEventListener('online',()=>{if(LS.get(PEND)==='1')enviar()});
    queueMicrotask(iniciar);
  }
  return {disponible:()=>!PV_MODE&&SESION.activa(),all:()=>L.filter(x=>!x.x),put,del,borrador,leerBorrador,on:f=>subs.push(f),proximo,veces,avisosListos,
    pendiente:()=>LS.get(PEND)==='1'};
})();
