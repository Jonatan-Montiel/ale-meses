/* ====== ¿Cómo te sientes hoy? ====== */
(function(){
  const M=(C.animo||[]).filter(o=>o.emoji).map(o=>({e:o.emoji,n:FILL(o.nombre),r:FILL(o.respuesta)}));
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
    M.forEach(m=>{const b=document.createElement('button');b.className='an-b'+(mine&&mine.m===m.e?' sel':'');b.innerHTML=`<span>${esc(m.e)}</span>${esc(GEN(m.n))}`;b.onclick=()=>pick(m);grid.append(b)});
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
  const b=document.createElement('button'); b.className='th-btn'; buttonIcon(b,'tema','Cambiar tema',20); hero.append(b);
  const sh=document.createElement('div'); sh.className='th-sheet';
  sh.innerHTML='<div class="th-box"><h3>Elige un tema</h3><p>se queda guardado en este celular</p><div class="th-grid"></div><div class="th-sub">Este celular</div><label class="th-lite"><span><b>Modo ligero</b><small>más rápido en celulares sencillos: menos efectos y animaciones</small></span><input type="checkbox"></label><div class="th-out"></div><button class="btn small" style="margin-top:16px">Listo</button></div>';
  {const vb=document.getElementById('verBox'),w=sh.querySelector('.th-out');if(vb&&w&&!vb.classList.contains('oculta'))w.before(vb)}
  {const lb=document.getElementById('logoutBtn'),w=sh.querySelector('.th-out');if(lb&&w){const p=lb.parentNode;w.append(lb);if(p&&!p.children.length)p.remove()}}
  {const lc=sh.querySelector('.th-lite input');const sync=()=>{lc.checked=document.documentElement.classList.contains('lite')};sync();window.addEventListener('lite',sync);
   lc.onchange=()=>{try{localStorage.setItem('modo-ligero',lc.checked?'1':'0')}catch(e){}window.LITE=lc.checked;document.documentElement.classList.toggle('lite',lc.checked)}}
  document.body.append(sh);
  const grid=sh.querySelector('.th-grid'), cur=()=>{try{return localStorage.getItem('tema')||'vino'}catch(e){return 'vino'}};
  let previewTema;
  function paint(){grid.innerHTML='';TEMAS.forEach(([k,n,,bg,c])=>{const o=document.createElement('button');o.className='th-op'+((previewTema||cur())===k?' sel':'');
    o.innerHTML=`<i style="background:${bg};--c:${c};border:1px solid var(--borde)"></i>${n}`;
    o.onclick=()=>{if(PV_MODE)previewTema=k;else try{localStorage.setItem('tema',k)}catch(e){}applyTema(k);paint()};grid.append(o)})}
  b.onclick=()=>{paint();sh.classList.add('open')};
  window.TEMA_OPEN=b.onclick; b.style.display='none';
  sh.addEventListener('click',e=>{if(e.target===sh||e.target.classList.contains('btn'))sh.classList.remove('open')});
})();

/* ====== App de Android: recibe su nombre secreto de avisos ====== */
try{if(window.AndroidApp){const E=VIEWER()==='ella';window.AndroidApp.setTopic(E?(AV.ntfyElla||''):(AV.ntfy||''));
  if(AndroidApp.setOther)AndroidApp.setOther(E?(AV.ntfy||''):(MUTE_E.on()?'':(AV.ntfyElla||'')),E?C.ella:C.yo);
  if(AndroidApp.setWidget&&E)AndroidApp.setWidget(JSON.stringify({inicio:C.inicio,msgs:(C.mensajesDia.length?C.mensajesDia:['Te quiero']).map(FILL)}));
  window.addEventListener('unlocked',()=>{try{AndroidApp.visited&&AndroidApp.visited()}catch(e){}});
  if(EDIT)try{AndroidApp.visited&&AndroidApp.visited()}catch(e){}}}catch(e){}

