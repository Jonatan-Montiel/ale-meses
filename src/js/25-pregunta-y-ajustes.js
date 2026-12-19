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

/* ====== Ajustes ====== */
(function(){
  // ya no hay tema compartido: se retira el envío pendiente que pudo dejar la versión anterior (el gist no se toca)
  if(!PV_MODE)try{localStorage.removeItem('gg-pend:tema.bin');localStorage.removeItem('tema-cache-pend')}catch(e){}
  if(!document.getElementById('inicio'))return;
  const apariencia=document.getElementById('configApariencia'),candado=document.getElementById('configCandado');
  {const lc=apariencia.querySelector('.th-ligero');const sync=()=>{lc.checked=document.documentElement.classList.contains('lite')};sync();window.addEventListener('lite',sync);
   lc.disabled=PV_MODE;lc.onchange=()=>{if(PV_MODE)return;try{localStorage.setItem('modo-ligero',lc.checked?'1':'0')}catch(e){}window.LITE=lc.checked;document.documentElement.classList.toggle('lite',lc.checked)}}
  const letra=apariencia.querySelector('.th-tamano select');
  for(const [valor,nombre] of Object.entries(tamanosLetra))letra.add(new Option(nombre,valor));
  letra.value=tamanoLetra;
  letra.disabled=PV_MODE;
  letra.onchange=()=>guardarTamanoLetra(letra.value);
  {const cm=window.CANDADO_MODO,lab=candado.querySelector('.th-entrar'),sel=lab.querySelector('select'),nota=lab.querySelector('small');
   if(cm?.disponible()){lab.hidden=false;document.getElementById('configCandadoInfo').hidden=true;
     [['huella','Con huella'],...(cm.conCodigo()?[['codigo','Con el código de 4 números']]:[]),['directo','Directo, sin pedir nada']].forEach(([v,n])=>sel.add(new Option(n,v)));
     const pinta=()=>{sel.value=cm.get();nota.textContent=sel.value==='directo'?'cualquiera con tu celular desbloqueado podrá entrar':'solo en este celular'};pinta();
     sel.onchange=()=>{const quiere=sel.value;if(quiere!=='huella')nota.textContent='Confirma con tu huella para cambiarlo…';
       cm.set(quiere,ok=>{pinta();if(!ok&&quiere!=='huella')nota.textContent='No se cambió: hay que confirmar con tu huella'})}}}
  window.AJUSTES_OPEN=modo=>window.CONFIG_GO(modo==='candado'?'candado':'apariencia');
})();

/* ====== App de Android: recibe su nombre secreto de avisos ====== */
try{if(window.AndroidApp&&!PV_MODE){const E=VIEWER()==='ella';window.AndroidApp.setTopic(E?(AV.ntfyElla||''):(AV.ntfy||''));
  if(AndroidApp.setOther)AndroidApp.setOther(E?(AV.ntfy||''):(MUTE_E.on()&&!AndroidApp.setLocks?'':(AV.ntfyElla||'')),E?C.ella:C.yo);
  window.addEventListener('unlocked',()=>{try{AndroidApp.visited&&AndroidApp.visited()}catch(e){}});
  if(EDIT)try{AndroidApp.visited&&AndroidApp.visited()}catch(e){}}}catch(e){}
