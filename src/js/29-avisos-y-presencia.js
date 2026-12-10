/* ====== Avisos que Ale quiere recibir ====== */
const TIPOS_AVISO=[['entrada','Entra a la app'],['cancion','Sube una canción'],['chat','Te escribe en el chat'],['nota','Te deja una notita'],['voz','Te manda un mensaje de voz'],['like','Le da like a lo tuyo'],['extrano','Te dice que te extraña'],['pregunta','Contesta la pregunta del día'],
    ['animo','Dice cómo se siente'],['diario','Guarda un momento en el diario'],['plan','Agrega o cumple un plan'],['aprender','Cosas que aprender'],['peli','Pelis y series'],
    ['evento','Agrega algo a «Lo que viene»'],['deseo','Lista de deseos'],['receta','Agrega una receta'],['reto','Reto de la semana'],['insignia','Desbloquean una insignia'],['probable','Vota en «¿Quién es más probable?»'],['botella','Encuentra tu mensaje en una botella'],['debo','Anota o paga algo en «Me debes…»'],['dibujo','Te manda un dibujito'],['fotoreto','Sube su foto del reto de la semana'],['sello','Elige el sello de su día'],['fotocom','Comenta o le da a una foto'],['detalle','Te deja un detalle (canción, reto, foto o antojo)'],['termo','Te dice cuánto te extraña'],['foto','Sube fotos'],['recuerdo','Guarda un recuerdo'],['parajon','Usa lo que le dejas en «Para ti»'],['zumbido','Te manda un zumbido'],['noches','Te manda las buenas noches'],['tregua','Usa el botón de tregua'],['lista','Agrega algo a «Nuestra lista»'],['bingo','Marca algo en el bingo de citas'],['historia','Agrega un momento a «Nuestra historia»'],...AV_ROMANTICOS];
if(!PV_MODE&&VIEWER()==='yo'&&typeof window.AndroidApp?.setLocks==='function'){
  function sincronizarCandadosAndroid(){
    if(PV_MODE||VIEWER()!=='yo')return;
    const allowed=Object.fromEntries(TIPOS_AVISO.map(([tipo])=>[tipo,ELLA_PREF.ok(tipo)&&AV_VE(tipo,'ella')]));
    try{AndroidApp.setLocks(JSON.stringify({allowed,muteUntil:MUTE_E.get(),quiet:ELLA_PREF.quiet()}))}catch(e){}
  }
  ELLA_PREF.on(sincronizarCandadosAndroid);
  window.addEventListener('muteElla',sincronizarCandadosAndroid);
  sincronizarCandadosAndroid();
}
(function(){
  const sec=document.getElementById('misavisos'), box=document.getElementById('maBox');
  const juntos=ajustesAvisosPequenos(), silencio=ajustesSilencio();
  if(!PV_MODE&&VIEWER()==='yo'){
    sec.querySelector('.sub').textContent='Elige cómo te llegan los avisos';
    if(silencio)box.append(silencio);
    if(juntos)box.append(juntos);
    box.append(ajustesImportantesJon(),controlPruebaAvisos());
    return;
  }
  /* solo las opciones de secciones que Ale sí ve */
  const SEC={cuentas:AV_SEC.cuentas,bebes:AV_SEC.bebes,juntos:['juntos'],promesa:['promesa'],pense:['pense'],profunda:['profunda'],vernos:['contador'],cancion:['cancion'],chat:['chat'],nota:['buzon'],voz:['voz'],like:['buzon'],extrano:['extrano'],pregunta:['pregunta'],animo:['animo'],diario:['diario'],plan:['planes'],aprender:['aprender'],peli:['pelis'],evento:['viene'],deseo:['deseos'],receta:['recetas'],reto:['reto'],insignia:['insignias'],probable:['probable'],botella:['botella'],debo:['debo'],dibujo:['pizarra'],fotoreto:['fotoreto'],sello:['sello'],fotocom:['momentos','albumes'],detalle:['detalles'],termo:['termo'],foto:['momentos','albumes','polaroid'],recuerdo:['momentos','albumes','diario'],parajon:['vales','rasca','carta','cartames','abrela','razones','galleta','sorpresas','capsula'],zumbido:['buzon'],noches:['noches'],tregua:['tregua'],lista:['lista'],bingo:['bingo'],historia:['historia']};
  const O=(C.ocultas&&typeof C.ocultas==='object')?C.ocultas:{};
  const ve=id=>{const e=document.getElementById(id);return !!e&&!e.hidden&&O[id]!=='ella'&&O[id]!=='dos'};
  const visible=k=>!SEC[k]||SEC[k].some(ve);
  if(!juntos&&!silencio&&!TIPOS_AVISO.some(([k])=>visible(k))){box.hidden=true;return}
  function render(){
    const off=ELLA_PREF.off(), lock=ELLA_PREF.lock(); box.innerHTML='';
    if(silencio)box.append(silencio);
    if(juntos)box.append(juntos);
    TIPOS_AVISO.filter(([k])=>visible(k)).forEach(([k,l])=>{const r=document.createElement('label');r.className='ma-r';
      const fijo=lock[k]==='on'||lock[k]==='off', activo=fijo?lock[k]==='on':!off[k];
      r.innerHTML=`<span>${l}${fijo?'<small class="ma-fijo">Lo decidió '+esc(C.yo)+'</small>':''}</span><input type="checkbox" ${activo?'checked':''} ${fijo?'disabled':''}><i></i>`;
      if(fijo)r.classList.add('fijo');
      r.querySelector('input').onchange=e=>{if(ELLA_PREF.lock()[k]){render();return}const o=Object.assign({},ELLA_PREF.off());if(e.target.checked)delete o[k];else o[k]=1;ELLA_PREF.set(o)};box.append(r)});
  }
  ELLA_PREF.on(render); render();
})();

function ajustesImportantesJon(){
  const predeterminados={chat:1,abrela:1,cartames:1,cumple:1,parajon:1,nota:1,voz:1,extrano:1,zumbido:1};
  const tipos=new Map([...TIPOS_AVISO,...AV_TIPOS]);
  tipos.set('botella','Te manda o encuentra un mensaje en una botella');
  const A=window.AndroidApp, nativo=typeof A?.setImportantes==='function';
  const ayuda=h('small',null,nativo?'':'Este ajuste se aplica en la app de Android.');
  const estado=h('small',{role:'status'});
  let imp=null;
  try{
    const guardado=JSON.parse(localStorage.getItem('jon-imp'));
    if(guardado&&typeof guardado==='object'&&!Array.isArray(guardado))imp=guardado;
  }catch(e){}
  function aplicar(){
    if(!nativo)return;
    ayuda.textContent=imp?'':'Cambia un interruptor para aplicar tu selección.';
    if(!imp)return;
    let ok=false;
    try{ok=A.setImportantes(JSON.stringify(imp))}catch(e){}
    estado.textContent=ok?'':'No se pudo aplicar el ajuste en Android.';
  }
  aplicar();
  const filas=[];
  for(const [tipo,texto] of tipos){
    if(!AV_VE(tipo,'yo'))continue;
    const on=h('input',{type:'checkbox',role:'switch'});
    on.checked=(imp||predeterminados)[tipo]===1;
    on.onchange=()=>{
      if(PV_MODE||VIEWER()!=='yo')return;
      const siguiente={...(imp||predeterminados)};
      if(on.checked)siguiente[tipo]=1;
      else delete siguiente[tipo];
      try{localStorage.setItem('jon-imp',JSON.stringify(siguiente))}
      catch(e){
        on.checked=(imp||predeterminados)[tipo]===1;
        estado.textContent='No se pudo guardar el ajuste en este dispositivo.';
        return;
      }
      imp=siguiente;
      estado.textContent='';
      aplicar();
    };
    filas.push(h('label',{class:'ma-r'},h('span',null,texto),on,h('i',{'aria-hidden':'true'})));
  }
  return h('details',{class:'ma-silencio'},h('summary',null,'Lo importante suena fuerte'),ayuda,estado,filas);
}

function ajustesAvisosPequenos(){
  const A=window.AndroidApp;
  if(PV_MODE||typeof A?.getJuntarAvisos!=='function'||typeof A.setJuntarAvisos!=='function')return null;
  const on=h('input',{type:'checkbox',role:'switch'});
  const estado=h('small',{role:'status'});
  try{on.checked=A.getJuntarAvisos()}catch(e){return null}
  on.onchange=()=>{
    let ok=false;
    try{ok=A.setJuntarAvisos(on.checked)}catch(e){}
    if(!ok)on.checked=!on.checked;
    estado.textContent=ok?'':'No se pudo guardar el ajuste.';
  };
  return h('div',{class:'ma-silencio'},
    h('label',{class:'ma-r'},h('span',null,'Juntar avisos pequeños sin sonido'),on,h('i',{'aria-hidden':'true'})),estado);
}

function ajustesSilencio(){
  const A=window.AndroidApp;
  if(PV_MODE||typeof A?.setSilencio!=='function')return null;
  let saved;
  const nativo=typeof A.getSilencio==='function';
  try{saved=JSON.parse(nativo?A.getSilencio():LS.get('silencio'))}catch(e){}
  const horario=(value,fallback)=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?value:fallback;
  const on=h('input',{type:'checkbox',role:'switch','aria-describedby':'silencio-ayuda'});
  on.checked=saved?.on===true;
  const desde=h('input',{type:'time',value:horario(saved?.desde,'23:00'),required:true});
  const hasta=h('input',{type:'time',value:horario(saved?.hasta,'07:00'),required:true});
  const ayuda=h('small',{id:'silencio-ayuda'},'Llegan igual, pero sin sonar ni vibrar.');
  const estado=h('small',{role:'status'});
  function aplicar(){
    if(!desde.value||!hasta.value)return;
    const json=JSON.stringify({on:on.checked,desde:desde.value,hasta:hasta.value});
    let ok=false;
    try{ok=A.setSilencio(json)}catch(e){}
    if(ok&&!nativo)LS.set('silencio',json);
    estado.textContent=ok?'':'No se pudo aplicar el horario.';
  }
  for(const input of [on,desde,hasta])input.onchange=aplicar;
  return h('div',{class:'ma-silencio'},
    h('label',{class:'ma-r'},h('span',null,'Avisos sin sonido de noche'),on,h('i',{'aria-hidden':'true'})),
    h('div',{class:'ma-horas'},h('label',null,'Desde ',desde),h('label',null,'Hasta ',hasta)),
    ayuda,estado);
}

let ultimaPresenciaAle=()=>0, comparteVistoAle=()=>false, presenciaEnLinea=()=>false;
/* ====== Saber si el otro está usando la app (en línea, visto, ruta, resumen, días sin entrar) ====== */
(function(){
  const sec=document.getElementById('presencia'); if(!sec)return;
  // Los pendientes conservan su hoja y Configuración reutiliza el contenido.
  const sheet=document.createElement('div'); sheet.className='pr-sheet'; const sbox=document.createElement('div'); sbox.className='pr-sbox'; sbox.setAttribute('role','dialog'); sbox.setAttribute('aria-label','Cómo vamos');
  const x=document.createElement('button'); x.className='pend-x pr-x'; x.setAttribute('aria-label','Cerrar'); x.textContent='×'; sbox.append(x,sec); sheet.append(sbox); document.body.append(sheet);
  const config=document.getElementById('configComoVamos'),box=document.getElementById('prBox');
  const info=h('p',{class:'sub'},'No hay actividad compartida para mostrar.');
  const inConfig=()=>window.PERFIL_VIEW?.()==='comovamos';
  const isOpen=()=>sheet.classList.contains('open')||inConfig();
  window.PR_CONFIG=()=>{config.replaceChildren(info,box);render();poll()};
  const show=()=>{sec.append(box);render();sheet.classList.add('open');poll()};
  const hide=()=>{sheet.classList.remove('open');if(inConfig())config.append(box)};
  NAV_HISTORY.overlay('como-vamos',show,hide);
  window.PR_OPEN=()=>{show();NAV_HISTORY.open('como-vamos')};
  const prClose=()=>{hide();NAV_HISTORY.close('como-vamos')}; x.onclick=prClose; sheet.addEventListener('click',e=>{if(e.target===sheet)prClose()});
  const me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella, $=id=>document.getElementById(id);
  const AC=(C.actividad&&typeof C.actividad==='object')?C.actividad:{};
  // F(f,w): ¿w puede ver eso del otro?  Por defecto Jon sí y Ale no
  const F=(f,w)=>{const o=AC[f]||{};return w==='yo'?o.yo!==false:o.ella===true};
  const FEATS=['online','visto','ruta','resumen','inactiva'];
  const veo=f=>F(f,me), meVen=f=>F(f,oth);
  const dias=Math.max(1,Math.min(30,parseInt((AC.inactiva||{}).dias)||3));
  const today=()=>DK(MXD());
  const S=SHARED('uso.bin','u','uso-cache',40,()=>{render();window.dispatchEvent(new Event('uso'))});
  const recs=w=>S.all().filter(x=>!x.x&&x.w===w);
  /* ---------- lo mío: solo se guarda si al otro le toca verlo ---------- */
  const graba=!PV_MODE&&FEATS.some(meVen);
  let R=null, dirty=false;
  const rec=()=>{const id=me+':'+today();if(!R||R.id!==id){R=S.all().find(x=>x.id===id)||null;if(!R){R={id,w:me,d:today(),ms:0,n:0,sec:{},r:[],lv:{},a:Date.now(),u:Date.now()};S.all().push(R)}}return R};
  const flush=()=>{if(!graba||!dirty)return;dirty=false;const r=rec();r.ls=Date.now();r.u=Date.now();S.save()};
  const unlocked=()=>!document.body.classList.contains('locked');
  const label=id=>{const s=$(id);const h=s&&s.querySelector(':scope>h2');return id==='inicio'?'Inicio':h?h.textContent.trim():id};
  if(graba){
    let t0=null; const tick=()=>{const on=!document.hidden&&unlocked();const now=Date.now();if(t0&&on){const r=rec();r.ms=(r.ms||0)+Math.min(now-t0,60e3);dirty=true}t0=on?now:null};
    setInterval(tick,15e3);
    let away=0;
    const sesion=()=>{const r=rec();r.n=(r.n||0)+1;dirty=true;flush()};
    window.addEventListener('unlocked',()=>{t0=Date.now();sesion()});
    document.addEventListener('visibilitychange',()=>{tick();if(document.hidden){away=Date.now();flush()}else if(unlocked()&&away&&Date.now()-away>5*60e3)sesion()});
    window.addEventListener('pagehide',()=>{tick();flush()});
    setInterval(flush,90e3);
    // qué secciones ve (si se queda al menos 1.5 s)
    // la sección que está a la mitad de la pantalla, si se queda ahí ~2 s
    let cand=null, seenId=null;
    setInterval(()=>{if(document.hidden||!unlocked()||document.querySelector('.modal.open,.pend-ov.open,#hoyOv.open'))return;
      const e=document.elementFromPoint(innerWidth/2,innerHeight*.45), s=e&&e.closest&&e.closest('main section[id]'), id=s&&!s.classList.contains('tab-off')?s.id:null;
      if(!id||id==='presencia'){cand=null;return}
      if(id!==cand){cand=id;return}
      if(id===seenId)return; seenId=id;
      const r=rec(),now=Date.now();r.sec[id]=(r.sec[id]||0)+1;r.lv[id]=now;r.r.push([now,id]);if(r.r.length>40)r.r=r.r.slice(-40);dirty=true},1000);
    window.addEventListener('unlocked',()=>{seenId=null});
  }
  /* ---------- en línea: señal cifrada por ntfy mientras la app está abierta ---------- */
  const topic=async w=>{const d=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('nl-pr:'+KEY_B64+':'+w)));return 'nlpr'+[...d.slice(0,12)].map(b=>b.toString(16).padStart(2,'0')).join('')};
  if(!PV_MODE&&meVen('online')){
    let lastP=0;
    const ping=async on=>{try{if(!KEY_B64)return;if(on&&Date.now()-lastP<100e3)return;lastP=on?Date.now():0;const t=Date.now();
      const b=await encBuf(new TextEncoder().encode(JSON.stringify({t,on:on?1:0})));let s='';b.forEach(c=>s+=String.fromCharCode(c));
      await fetch('https://ntfy.sh/'+await topic(me),{method:'POST',body:btoa(s),keepalive:true})}catch(e){}};
    window.addEventListener('unlocked',()=>ping(true));
    document.addEventListener('visibilitychange',()=>{if(!unlocked())return;ping(!document.hidden)});
    setInterval(()=>{if(!document.hidden&&unlocked())ping(true)},30e3);
  }
  let pr=null;
  async function poll(){if(!veo('online')||!KEY_B64)return;try{
    const r=await fetch('https://ntfy.sh/'+await topic(oth)+'/json?poll=1&since=12h',{cache:'no-store'});if(!r.ok)return;const M=[];
    (await r.text()).split('\n').forEach(l=>{try{const x=JSON.parse(l);if(x.event==='message'&&x.message)M.push(x.message)}catch(e){}});
    for(const m of M.slice(-12)){try{const u=Uint8Array.from(atob(String(m).trim()),c=>c.charCodeAt(0));const o=JSON.parse(new TextDecoder().decode(await decBuf(u.buffer)));if(o&&o.t&&(!pr||o.t>=pr.t))pr=o}catch(e){}}
    render()}catch(e){}}
  const visto=()=>{let t=0;recs(oth).forEach(x=>{if((x.ls||0)>t)t=x.ls});if(pr&&pr.t>t)t=pr.t;return t};
  if(!PV_MODE&&me==='yo'){
    comparteVistoAle=()=>veo('visto');
    ultimaPresenciaAle=()=>veo('visto')||veo('online')||veo('inactiva')?visto():0;
  }
  const enLinea=()=>!!(pr&&pr.on&&Date.now()-pr.t<3*60e3);
  presenciaEnLinea=()=>!PV_MODE&&me===VIEWER()&&veo('online')&&enLinea();
  const ago=t=>{const m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<2?'hace un momento':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':(()=>{const d=Math.floor(m/1440);return d===1?'ayer':'hace '+d+' días'})()};
  window.CHAT_PRESENCE=()=>{
    if(PV_MODE||VIEWER()!==me)return '';
    if(veo('online')&&enLinea())return 'En línea';
    // «Activo(a) hace…» es presencia: solo con el permiso de en línea, nunca con el de Visto.
    const time=veo('online')?visto():0;
    return time?(oth==='ella'?'Activa ':'Activo ')+ago(time):'';
  };
  /* ---------- visto (para las notitas y lo que le dejas) ---------- */
  const lvOf=id=>{let t=0;recs(oth).forEach(x=>{const v=(x.lv||{})[id]||0;if(v>t)t=v});return t};
  window.USO_VISTO=(id,t)=>{if(!veo('visto'))return null;const v=lvOf(id);return v&&v>=t?v:0};
  /* ---------- pintar ---------- */
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  const fmtMs=ms=>{const m=Math.round(ms/6e4);return m<1?'<1 min':m<60?m+' min':Math.floor(m/60)+' h '+(m%60?m%60+' min':'')};
  function render(){
    const any=FEATS.some(veo); window.PR_ON=any; sec.hidden=!any;info.hidden=any;
    {const on=any&&veo('online')&&enLinea(); if(on!==window.PR_LIVE){window.PR_LIVE=on;window.TABNAV&&TABNAV.refresh();window.dispatchEvent(new Event('presencia-en-linea'))}}
    if(!any)return;
    box.replaceChildren();
    // en línea / última vez
    const lv=visto(), sinDatos=!lv;
    if(veo('online')||veo('inactiva')){const c=mk('div','pr-card pr-on');
      if(veo('online')&&enLinea()){c.classList.add('live');c.append(mk('span','pr-dot'),mk('b',null,nm(oth)+' está en la app ahora'))}
      else{c.append(mk('span','pr-dot off'),mk('b',null,sinDatos?'Todavía no hay datos de '+nm(oth):nm(oth)+' entró '+ago(lv)));
        if(!sinDatos)c.append(mk('small',null,fmtDia(lv)+' a las '+fmtHora(lv)))}
      if(veo('inactiva')&&!sinDatos&&Date.now()-lv>dias*864e5){const w=mk('div','pr-warn',''+nm(oth)+' no entra desde hace '+Math.floor((Date.now()-lv)/864e5)+' días');
        const b=mk('button','pr-btn','Mándale algo bonito');b.type='button';b.onclick=()=>GOTO('buzon');w.append(b);c.append(w)}
      box.append(c)}
    // ruta de hoy
    if(veo('ruta')){const c=mk('div','pr-card');c.append(mk('h4',null,'Lo que vio hoy'));
      const r=(recs(oth).find(x=>x.d===today())||{}).r||[];
      let ev=[];try{ev=(window.ACT?ACT.all():[]).filter(x=>!x.x&&x.w===oth&&x.k!=='entrada'&&DK(MXD(x.a||0))===today()).map(x=>[x.a,null,x.t])}catch(e){}
      const A=r.map(([t,id])=>[t,id]).concat(ev).sort((a,b)=>a[0]-b[0]), L=[];
      A.forEach(x=>{const p=L[L.length-1];if(p&&!x[2]&&!p[2]&&p[1]===x[1])L[L.length-1]=x;else L.push(x)}); L.reverse();
      if(!L.length)c.append(mk('small',null,'hoy todavía no ha entrado'));
      else{const ul=mk('div','pr-ruta');L.forEach(([t,id,tx])=>{const li=mk('div',tx?'pr-ev':'');li.append(mk('span','h',fmtHora(t)),mk('span',null,tx||label(id)));ul.append(li)});c.append(ul);
        if(L.length>5)c.append(mk('small','pr-more','desliza para ver más. Hay '+L.length+' en total'))}
      box.append(c)}
    // resumen de la semana
    if(veo('resumen')){const c=mk('div','pr-card');c.append(mk('h4',null,'Su semana'));
      const d0=new Date(MXD());d0.setDate(d0.getDate()-6);const k0=DK(d0);
      const W=recs(oth).filter(x=>x.d>=k0);
      if(!W.length)c.append(mk('small',null,'todavía no hay datos de esta semana'));
      else{const ms=W.reduce((s,x)=>s+(x.ms||0),0),n=W.reduce((s,x)=>s+(x.n||0),0),cnt={};W.forEach(x=>Object.entries(x.sec||{}).forEach(([k,v])=>{if(k!=='inicio')cnt[k]=(cnt[k]||0)+v}));
        const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>label(k));
        const g=mk('div','pr-stats');[[W.filter(x=>(x.n||0)||(x.ms||0)).length+'/7','días que entró'],[fmtMs(ms),'en la app (aprox.)'],[n,n===1?'vez que abrió':'veces que abrió']].forEach(([v,l])=>{const s=mk('div');s.append(mk('b',null,String(v)),mk('small',null,l));g.append(s)});
        c.append(g);if(top.length)c.append(mk('div','pr-top','Lo que más ve: '+top.join(', ')))}
      box.append(c)}
    // lo último que le dejaste y si ya lo vio
    if(veo('visto')){const c=mk('div','pr-card');c.append(mk('h4',null,'✓✓ Lo último que le dejaste'));
      const LS=datosLocales;
      const L=[...LS('notas-cache').filter(x=>!x.x&&x.w===me).map(x=>[ 'buzon',String(x.t||'').slice(0,60),x.a]),
        ...LS('voz-cache').filter(x=>!x.x&&x.w===me).map(x=>['voz','Mensaje de voz',x.a]),
        ...LS('dibujos-cache').filter(x=>!x.x&&x.w===me).map(x=>['pizarra','Un dibujito',x.a])].filter(x=>x[2]).sort((a,b)=>b[2]-a[2]).slice(0,6);
      if(!L.length)c.append(mk('small',null,'todavía no le dejas notitas, voz ni dibujitos'));
      else L.forEach(([id,t,a])=>{const v=lvOf(id),r=mk('div','pr-vi');r.append(mk('span',null,t));r.append(mk('em',v>=a?'ok':'',v>=a?'✓✓ visto '+fmtHora(v):'✓ enviado'));c.append(r)});
      box.append(c)}
    // aviso en la campana si lleva días sin entrar
    if(veo('inactiva')&&!sinDatos&&Date.now()-lv>dias*864e5)PEND.set('uso-inactiva',{n:1,t:'😢 '+nm(oth)+' lleva '+Math.floor((Date.now()-lv)/864e5)+' días sin entrar',go:()=>PR_OPEN()});
    else PEND.set('uso-inactiva',null);
  }
  render(); setTimeout(poll,2500);
  setInterval(()=>{if(!document.hidden&&(isOpen()||veo('online')))poll()},isOpen()?30e3:30e3);
  setInterval(()=>{if(!document.hidden)render()},60e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
})();

