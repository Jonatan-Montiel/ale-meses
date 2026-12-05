/* ====== ¿Cómo te sientes hoy? ====== */
(function(){
  /* Caritas extra: se agregan después de las del editor; si el editor ya tiene ese emoji, gana el del editor */
  const EXTRA=[['🤩','Emocionada','¡Así me gusta! Cuéntame qué te tiene así 🤩'],['😌','Tranquila','Qué bonito que estés en paz. Disfruta tu día, mi amor 😌'],
    ['🙏','Agradecida','Yo también agradezco tenerte en mi vida 🙏💗'],['🥺','Con ganas de verte','Yo también, mi amor. Ya falta menos para abrazarte 🥺💗'],
    ['🤗','Con ganas de apapachos','Te mando todos los apapachos del mundo 🤗'],['😬','Nerviosa','Respira conmigo: inhala, exhala. Todo va a salir bien y aquí estoy 💗'],
    ['😟','Preocupada','Cuéntame qué pasa. Lo que sea, lo vemos juntos 💗'],['🤒','Enferma','Ay, mi amor. Toma agüita, descansa y cuídate mucho. Te mando apapachos 🤒💗'],
    ['🥱','Aburrida','¿Aburrida? Mándame mensaje y te hago compañía 😜'],['😋','Con hambre','¡Ve por algo rico y luego me cuentas qué comiste! 😋'],
    ['🥳','De fiesta','¡Disfruta mucho! Y mándame fotos 🥳'],['💪','Motivada','¡Así se hace! Hoy te comes el mundo 💪💗'],
    ['😂','Divertida','¡Me encanta cuando andas así! Cuéntame el chisme 😂'],['🤔','Pensativa','¿En qué piensas, mi amor? Si quieres platicarlo, aquí estoy 💭'],
    ['😪','Con sueño','Ve a dormir tantito, que mañana te quiero con energía 😴💗'],['🥶','Con frío','Ponte una cobija y hazte de cuenta que te estoy abrazando 🥶🤗'],
    ['🥵','Con calor','¡Toma agüita fría y busca sombra! 🥵💧'],['😇','Consentida','Te lo mereces todo, mi amor 😇💗'],
    ['🥹','Sentimental','Ven, déjame abrazarte. Aquí estoy para lo que necesites 🥹'],['😎','Orgullosa','¡Y yo de ti! Siempre 😎💗']];
  const VISIBLES=8;let todas=false;
  const M=[...(C.animo||[]).filter(o=>o.emoji).map(o=>({e:o.emoji,n:FILL(o.nombre),r:FILL(o.respuesta)}))];
  EXTRA.forEach(([e,n,r])=>{if(!M.some(m=>m.e===e))M.push({e,n,r})});
  const $=id=>document.getElementById(id), grid=$('anGrid'), res=$('anRes'), hoy=$('anHoy');
  const S=SHARED('animo.bin','e','animo-cache',60,render);
  const yo=()=>VIEWER(), today=()=>DK(MXD());
  const CUT=Math.max(+C.ra||0,+RK>1e11?+RK:0);
  const lastOf=w=>S.all().filter(x=>!x.x&&x.a>CUT&&x.w===w&&DK(MXD(x.a))===today()).sort((a,b)=>b.a-a.a)[0];
  let shown=false;
  function render(){
    const mine=lastOf(yo());
    $('anSub').textContent=yo()==='yo'?'¿y tú cómo te sientes hoy?':'toca una carita y cuéntame';
    grid.innerHTML='';
    /* solo las primeras caritas a la vista; la elegida hoy siempre se ve; el resto en «Más emociones» */
    const iSel=mine?M.findIndex(m=>m.e===mine.m):-1;
    const orden=iSel>=VISIBLES?[...M.slice(0,VISIBLES-1),M[iSel],...M.filter((_,i)=>i>=VISIBLES-1&&i!==iSel)]:M;
    orden.forEach((m,i)=>{const b=document.createElement('button');b.type='button';b.className='an-b'+(mine&&mine.m===m.e?' sel':'');b.innerHTML=`<span aria-hidden="true">${esc(m.e)}</span>${esc(GEN(m.n))}`;b.setAttribute('aria-label',GEN(m.n));if(i>=VISIBLES&&!todas)b.hidden=true;b.onclick=()=>pick(m);grid.append(b)});
    if(orden.length>VISIBLES){const mas=document.createElement('button');mas.type='button';mas.className='an-mas';mas.setAttribute('aria-expanded',String(todas));
      mas.textContent=todas?'Menos emociones ▴':'Más emociones ('+(orden.length-VISIBLES)+') ▾';
      mas.onclick=()=>{todas=!todas;render();if(todas)grid.querySelectorAll('.an-b')[VISIBLES]?.focus({preventScroll:true})};grid.append(mas)}
    const L=[['ella',C.ella],['yo',C.yo]].map(([w,nm])=>{const x=lastOf(w);return x?`Hoy ${esc(nm)} se siente ${esc(x.m)} ${esc(GEN(x.n||'',w).toLowerCase())} <span style="opacity:.6">· ${fmtHora(x.a)}</span>`:''}).filter(Boolean);
    hoy.innerHTML=L.join('<br>');
    if(mine&&!shown){shown=true;respond(M.find(m=>m.e===mine.m),false)}
  }
  function respond(m,fresh){
    if(!m){res.hidden=true;return}
    res.hidden=false;
    if(yo()==='ella')res.innerHTML=`<div class="daily-l">${esc(m.e)} ${esc(m.n)}</div><div class="daily">${esc(m.r)}</div><div class="sg">${esc(SIGN)}</div>`;
    else res.innerHTML=`<div class="daily-l">${esc(m.e)} ${esc(GEN(m.n))}</div><div class="daily">Listo, ${esc(C.ella)} va a ver cómo te sientes hoy</div>`;
    if(fresh){res.style.animation='none';void res.offsetWidth;res.style.animation=''}
  }
  function pick(m){
    S.add({id:UID(),w:yo(),m:m.e,n:m.n,a:Date.now(),u:Date.now()});
    respond(m,true); burst(12);
    avisar(`🌤️ ${C.ella} se siente ${m.e} ${GEN(m.n).toLowerCase()} hoy`,'animo');
  }
  render();
})();

/* ====== Pregunta del día ====== */
(function(){
  const Q=(C.preguntas||[]).map(FILL).filter(x=>x.trim()); if(!Q.length)return;
  const $=id=>document.getElementById(id), box=$('pqBox'), hist=$('pqHist'), hb=$('pqHistBtn');
  const S=SHARED('preguntas.bin','r','preguntas-cache',400,render);
  const me=()=>VIEWER(), other=()=>me()==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const d0=new Date(SY,SM-1,SD);
  const idxOf=k=>{const [y,m,d]=k.split('-').map(Number);return ((Math.round((new Date(y,m-1,d)-d0)/864e5)%Q.length)+Q.length)%Q.length};
  const ans=(k,w)=>S.all().filter(x=>!x.x&&NEWER(x,'rpr')&&x.d===k&&x.w===w).sort((a,b)=>b.u-a.u)[0];
  let editing=false, showH=false;
  const bub=(w,t)=>`<div class="pq-a ${w===me()?'me':'them'}"><b>${esc(nm(w))}</b>${esc(t).replace(/\n/g,'<br>')}</div>`;
  function render(){
    const k=DK(MXD()), q=Q[idxOf(k)], mine=ans(k,me()), his=ans(k,other());
    PEND.set('pregunta',{n:his&&!mine?1:0,t:'💭 '+nm(other())+' ya contestó la pregunta del día',go:()=>GOTO('pregunta')});
    const [y,m,d]=k.split('-').map(Number);
    let h=`<div class="card pq"><div class="daily-l">Pregunta del día del ${d} de ${MESN[m-1]}</div><div class="daily">${esc(GEN(q))}</div>`;
    if(!mine||editing){
      h+=`<textarea id="pqIn" class="pq-in" maxlength="500" rows="3" placeholder="Escribe tu respuesta…">${mine?esc(mine.t):''}</textarea><button class="btn small" id="pqSend">${mine?'Guardar':'Responder'}</button>`;
      h+=`<div class="pq-st">${his?''+esc(nm(other()))+' ya contestó. Responde para ver su respuesta':esc(nm(other()))+' todavía no contesta'}</div>`;
    }else{
      h+=bub(me(),mine.t)+(his?bub(other(),his.t):`<div class="pq-st">Esperando la respuesta de ${esc(nm(other()))}…</div>`);
      h+=`<button class="pq-ed" id="pqEd">Cambiar mi respuesta</button>`;
    }
    const keepV=$('pqIn')?$('pqIn').value:null, foc=document.activeElement&&document.activeElement.id==='pqIn';
    box.innerHTML=h+'</div>';
    if(keepV!=null&&$('pqIn')){$('pqIn').value=keepV;if(foc)$('pqIn').focus()}
    const send=$('pqSend'); if(send)send.onclick=()=>{
      const t=$('pqIn').value.trim().slice(0,500); if(!t){$('pqIn').focus();return}
      const first=!mine; const x=mine||{id:k+'|'+me()+'|'+UID(),d:k,w:me(),a:Date.now()}; x.t=t; x.u=Date.now();
      editing=false; if(first){S.add(x);burst(16);avisar(`💭 ${C.ella} respondió la pregunta del día: «${q}» → ${t}`,'pregunta')}else S.save();
    };
    const ed=$('pqEd'); if(ed)ed.onclick=()=>{editing=true;render();$('pqIn').focus()};
    // anteriores
    const days=[...new Set(S.all().filter(x=>!x.x&&NEWER(x,'rpr')&&x.d!==k&&x.w===me()).map(x=>x.d))].sort().reverse().slice(0,60);
    hb.hidden=!days.length; hb.textContent=showH?'Ocultar respuestas anteriores':`Ver respuestas anteriores (${days.length})`;
    hist.innerHTML=showH?days.map(dk=>{const [yy,mm,dd]=dk.split('-').map(Number),a1=ans(dk,me()),a2=ans(dk,other());
      return `<div class="card pq old"><div class="daily-l">${dd} de ${MESN[mm-1]}</div><div class="pq-q">${esc(GEN(Q[idxOf(dk)]))}</div>${bub(me(),a1.t)}${a2?bub(other(),a2.t):`<div class="pq-st">${esc(nm(other()))} no contestó ese día</div>`}</div>`}).join(''):'';
  }
  hb.onclick=()=>{showH=!showH;render()};
  render();
  let last=DK(MXD()); pollVisible(()=>{const k=DK(MXD());if(k!==last){last=k;editing=false;render()}},60000);
})();

/* ====== Selector de tema ====== */
(function(){
  const hero=document.getElementById('inicio'); if(!hero)return;
  const campos=['t','c','par'];
  const mismoTema=(a,b)=>campos.every(k=>a[k]===b[k]);
  let temaVisto=0;
  try{temaVisto=+localStorage.getItem('tema-compartido-u')||0}catch(e){}
  const entrada=()=>S.all().find(x=>x.id==='tema');
  const temaCompartido=()=>!PV_MODE&&entrada()?.on===true;
  const estadoRemoto=x=>({t:x.t,c:temaMotor.color(x.c),par:typeof x.par==='boolean'?x.par:temaGuardado.par});
  const S=SHARED('tema.bin','t','tema-cache',4,actualizarTema,{readOnly:PV_MODE});
  function actualizarTema(){
    if(PV_MODE)return;
    const x=entrada();
    if(x&&Number.isFinite(x.u)&&x.u>temaVisto){
      temaVisto=x.u;
      try{localStorage.setItem('tema-compartido-u',String(temaVisto))}catch(e){}
      if(x.on&&x.w!==VIEWER()&&['yo','ella'].includes(x.w)&&temaMotor.valido(x.t)){
        const estado=estadoRemoto(x);
        if(!mismoTema(estado,temaGuardado)){
          guardarTema({...estado,hora:temaGuardado.hora});
          const aviso=h('div',{class:'ins-pop',role:'status'},(x.w==='yo'?C.yo:C.ella)+' cambió el tema');
          document.body.append(aviso);
          setTimeout(()=>aviso.remove(),3200);
        }
      }
    }
    if(!compartirEditado)compartir.checked=temaCompartido();
    if(temaBorrador){
      for(const k of campos)if(!editados.has(k))temaBorrador[k]=temaGuardado[k];
      par.checked=temaBorrador.par;
      color.value=temaBorrador.c;
      applyTema();
      pintar();
    }
  }
  function publicarTema(on,estado){
    if(PV_MODE||!GG.on)return;
    const x=entrada();
    if(on===temaCompartido()&&(!on||mismoTema(estado,estadoRemoto(x))))return;
    const u=Math.max(Date.now(),(x?.u||0)+1,temaVisto+1);
    const {t,c,par}=estado;
    const valores={on,t,c,par,u,w:VIEWER()};
    if(x){Object.assign(x,valores);S.save()}
    else S.add({id:'tema',a:u,...valores});
  }
  const b=document.createElement('button'); b.className='th-btn'; buttonIcon(b,'tema','Cambiar tema',20); hero.append(b);
  const sh=document.createElement('div'); sh.className='th-sheet';
  sh.innerHTML=`<div class="th-box" role="dialog" aria-label="Elige un tema">
    <h3>Elige un tema</h3>
    <div class="th-grid th-principales"></div>
    <label class="th-lite th-color" hidden><b>Elige tu color</b><input type="color"></label>
    <h4 class="th-grupo">Oscuros</h4><div class="th-grid th-oscuros"></div>
    <h4 class="th-grupo">Claros</h4><div class="th-grid th-claros"></div>
    <label class="th-lite"><b>Cambiar con el modo claro/oscuro del celular</b><input class="th-par" type="checkbox"></label>
    <label class="th-lite"><b>Según la hora</b><input class="th-hora" type="checkbox"></label>
    <label class="th-lite th-compartir"><b>Usar el mismo tema los dos</b><input type="checkbox"></label>
    <label class="th-lite"><span><b>Modo ligero</b><small>más rápido en celulares sencillos: menos efectos y animaciones</small></span><input class="th-ligero" type="checkbox"></label>
    <label class="th-lite th-tamano"><b>Tamaño de letra</b><select></select></label>
    <label class="th-lite th-tamano th-entrar" hidden><span><b>Entrar a la app</b><small>solo en este celular</small></span><select></select></label>
    <div class="th-out"></div>
    <div class="th-listo"><button class="btn small" type="button">Listo</button></div>
  </div>`;
  {const vb=document.getElementById('verBox'),w=sh.querySelector('.th-out');if(vb&&w&&!vb.classList.contains('oculta'))w.before(vb)}
  {const lb=document.getElementById('logoutBtn'),w=sh.querySelector('.th-out');if(lb&&w){const p=lb.parentNode;w.append(lb);if(p&&!p.children.length)p.remove()}}
  {const lc=sh.querySelector('.th-ligero');const sync=()=>{lc.checked=document.documentElement.classList.contains('lite')};sync();window.addEventListener('lite',sync);
   lc.disabled=PV_MODE;lc.onchange=()=>{if(PV_MODE)return;try{localStorage.setItem('modo-ligero',lc.checked?'1':'0')}catch(e){}window.LITE=lc.checked;document.documentElement.classList.toggle('lite',lc.checked)}}
  const letra=sh.querySelector('.th-tamano select');
  for(const [valor,nombre] of Object.entries(tamanosLetra))letra.add(new Option(nombre,valor));
  letra.value=tamanoLetra;
  letra.disabled=PV_MODE;
  letra.onchange=()=>guardarTamanoLetra(letra.value);
  {const cm=window.CANDADO_MODO,lab=sh.querySelector('.th-entrar'),sel=lab.querySelector('select'),nota=lab.querySelector('small');
   if(cm?.disponible()){lab.hidden=false;
     [['huella','Con huella'],...(cm.conCodigo()?[['codigo','Con el código de 4 números']]:[]),['directo','Directo, sin pedir nada']].forEach(([v,n])=>sel.add(new Option(n,v)));
     const pinta=()=>{sel.value=cm.get();nota.textContent=sel.value==='directo'?'cualquiera con tu celular desbloqueado podrá entrar':'solo en este celular'};pinta();
     sel.onchange=()=>{const quiere=sel.value;if(quiere!=='huella')nota.textContent='Confirma con tu huella para cambiarlo…';
       cm.set(quiere,ok=>{pinta();if(!ok&&quiere!=='huella')nota.textContent='No se cambió: hay que confirmar con tu huella'})}}}
  document.body.append(sh);
  const par=sh.querySelector('.th-par'), hora=sh.querySelector('.th-hora'), color=sh.querySelector('.th-color input');
  const compartir=sh.querySelector('.th-compartir input'), listo=sh.querySelector('.th-listo button');
  compartir.closest('label').hidden=PV_MODE||!GG.on;
  const editados=new Set();
  let compartirEditado=false;
  compartir.onchange=()=>{compartirEditado=true};
  const opciones=TEMAS.map(([t,n])=>{
    const o=document.createElement('button');
    o.type='button';
    o.className='th-op';
    o.innerHTML='<span class="th-cover" aria-hidden="true"><span class="th-mini">Ale &amp; Jon<i></i></span></span>';
    o.setAttribute('aria-label',n);
    o.append(n);
    const portada=o.firstElementChild;
    const grupo=t==='auto'||t==='propio'?'principales':temaMotor.esClaro(t)?'claros':'oscuros';
    sh.querySelector('.th-'+grupo).append(o);
    o.onclick=()=>{editados.add('t');temaBorrador.t=t;applyTema();pintar()};
    return {t,o,portada};
  });
  function pintar(){
    hora.checked=temaBorrador.hora;
    par.disabled=temaBorrador.hora;
    color.closest('label').hidden=temaBorrador.t!=='propio';
    for(const {t,o,portada} of opciones){
      const seleccionado=t===temaBorrador.t;
      o.classList.toggle('sel',seleccionado);
      o.setAttribute('aria-pressed',String(seleccionado));
      portada.dataset.t=temaMotor.resolver({t,par:false});
      if(t==='propio'){
        const {vars}=temaMotor.paleta(temaBorrador.c,temaMotor.esClaro(t,temaBorrador));
        for(const [k,v] of Object.entries(vars))portada.style.setProperty(k,v);
      }
    }
  }
  par.onchange=()=>{editados.add('par');temaBorrador.par=par.checked;applyTema();pintar()};
  hora.onchange=()=>{editados.add('hora');temaBorrador.hora=hora.checked;applyTema();pintar()};
  color.oninput=()=>{editados.add('c');temaBorrador.c=temaMotor.color(color.value);applyTema();pintar()};
  temaMotor.sistema.addEventListener('change',()=>{if(temaBorrador)pintar()});
  function abrir(){
    if(temaBorrador)return;
    temaBorrador={...temaGuardado};
    par.checked=temaBorrador.par;
    color.value=temaBorrador.c;
    editados.clear();
    compartirEditado=false;
    compartir.checked=temaCompartido();
    pintar();
    sh.classList.add('open');
    sh.querySelector('.th-box').scrollTop=0;
    {const bx=sh.querySelector('.th-box');bx.tabIndex=-1;bx.focus({preventScroll:true})}
  }
  function cerrar(confirmar=false){
    if(!temaBorrador)return;
    const estado={...temaGuardado};
    for(const k of editados)estado[k]=temaBorrador[k];
    const cambioCompartible=!mismoTema(estado,temaGuardado);
    const cambioTema=cambioCompartible||estado.hora!==temaGuardado.hora;
    const on=compartirEditado?compartir.checked:temaCompartido();
    temaBorrador=null;
    sh.classList.remove('open');
    if(confirmar&&cambioTema)guardarTema(estado);
    else applyTema();
    if(confirmar&&(cambioCompartible||on!==temaCompartido()))publicarTema(on,estado);
  }
  b.onclick=()=>{
    if(temaBorrador)return;
    if(!history.state?.hojaTema)history.pushState({...history.state,hojaTema:true},'');
    abrir();
  };
  function salir(confirmar){
    cerrar(confirmar);
    if(history.state?.hojaTema)history.back();
  }
  window.addEventListener('popstate',e=>{if(e.state?.hojaTema)abrir();else cerrar()});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&temaBorrador&&!e.defaultPrevented){e.preventDefault();salir(false)}
  });
  window.TEMA_OPEN=b.onclick; b.style.display='none';
  sh.addEventListener('click',e=>{if(e.target===sh)salir(false)});
  listo.onclick=()=>salir(true);
  actualizarTema();
})();

/* ====== App de Android: recibe su nombre secreto de avisos ====== */
try{if(window.AndroidApp&&!PV_MODE){const E=VIEWER()==='ella';window.AndroidApp.setTopic(E?(AV.ntfyElla||''):(AV.ntfy||''));
  if(AndroidApp.setOther)AndroidApp.setOther(E?(AV.ntfy||''):(MUTE_E.on()&&!AndroidApp.setLocks?'':(AV.ntfyElla||'')),E?C.ella:C.yo);
  if(AndroidApp.setWidget&&E)AndroidApp.setWidget(JSON.stringify({inicio:C.inicio,msgs:(C.mensajesDia.length?C.mensajesDia:['Te quiero']).map(FILL)}));
  window.addEventListener('unlocked',()=>{try{AndroidApp.visited&&AndroidApp.visited()}catch(e){}});
  if(EDIT)try{AndroidApp.visited&&AndroidApp.visited()}catch(e){}}}catch(e){}

