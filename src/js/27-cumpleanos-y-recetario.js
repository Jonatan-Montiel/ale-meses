/* ====== Modo cumpleaños ====== */
(function(){
  const sec=document.getElementById('cumple'), box=document.getElementById('cuBox');
  if(VIEWER()==='yo')sec.querySelector('h2').textContent='El cumpleaños de '+C.ella;
  const raw=String(C.cumple||''), mm=+raw.slice(5,7), dd=+raw.slice(8,10);
  if(!mm||!dd){ sec.hidden=true; return; }
  const now=MXD(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  let next=new Date(now.getFullYear(),mm-1,dd); if(next<today)next=new Date(now.getFullYear()+1,mm-1,dd);
  const days=Math.round((next-today)/864e5), isB=days===0, ella=VIEWER()==='ella';
  const fecha=`${dd} de ${MESN[mm-1]}`;
  if(!isB){
    box.innerHTML=`<div class="card cu"><div class="daily-l">${ella?'Tu cumpleaños':'El cumpleaños de '+esc(C.ella)} el ${fecha}</div>
      <div class="cu-n"><b>${days}</b><span>${days===1?'día':'días'}</span></div><div class="cu-t">${CUMPLE_TXT(days,ella,'💗')}</div></div>`;
    return;
  }
  document.body.classList.add('bday');
  const h=document.getElementById('inicio'), bn=document.createElement('div'); bn.className='cu-banner'; bn.textContent=ella?'¡Hoy es tu cumpleaños, mi amor!':'Hoy es el cumpleaños de '+C.ella+''; bn.textContent=sinEmoji(bn.textContent);h.prepend(bn);
  let open=false;
  const seenKey='cumple-av-'+now.getFullYear();
  let seen=LS.get(seenKey)==='1';
  const body=t=>FILL(t).split(/\n\s*\n/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('');
  function render(){
    box.innerHTML=`<div class="card cu today"><h3 class="cu-h">¡Feliz cumpleaños, ${esc(C.ella)}!</h3><div class="cu-t">hoy todo es para ti</div><button class="btn small" id="cuBtn">${open?'Guardar carta':'Abrir mi carta de cumpleaños'}</button>${seen?'':unopened}</div>${open?'<div class="paper">'+body(C.cartaCumple||'')+'<p class="sign">'+esc(SIGN)+'</p></div>':''}`;
    document.getElementById('cuBtn').onclick=()=>{open=!open;if(open){burst(30);if(window.confetti)confetti(120);
      if(!seen&&ella)avisar(`🎂 ${C.ella} abrió su carta de cumpleaños`,'cumple');
      seen=true;LS.set(seenKey,'1')}render()};
  }
  render();
  window.addEventListener('hoyClosed',()=>{setTimeout(()=>{if(window.confetti)confetti(120);burst(40)},300)});
})();

/* ====== Te extraño ====== */
let indexExtrano=()=>[];
(function(){
  const $=id=>document.getElementById(id), btn=$('exBtn'), info=$('exInfo');
  const S=SHARED('extrano.bin','e','extrano-cache',400,()=>{render();window.dispatchEvent(new Event('historial-extrano'))});
  indexExtrano=()=>S.all().filter(x=>x&&!x.x&&NEWER(x,'rex'));
  const me=()=>VIEWER(), other=()=>me()==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const mon=()=>{const d=MXD();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};
  const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'hace un momento':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'el '+fmtDia(t)};
  function render(){
    const live=indexExtrano(), w0=mon().getTime(), wk=live.filter(x=>MXD(x.a).getTime()>=w0);
    const n=w=>wk.filter(x=>x.w===w).length, last=live.sort((a,b)=>b.a-a.a)[0];
    $('exLbl').textContent='Toca para decirle a '+nm(other())+' que '+(other()==='yo'?'lo':'la')+' extrañas';
    info.innerHTML=`<div class="ex-cnt"><div><b>${n('ella')}</b><span>${esc(C.ella)}</span></div><div><b>${n('yo')}</b><span>${esc(C.yo)}</span></div></div><div class="ex-l">esta semana${last?'. La última vez: '+esc(nm(last.w))+', '+ago(last.a):''}</div>`;
  }
  btn.disabled=PV_MODE;
  btn.onclick=()=>{if(PV_MODE)return;S.add({id:UID(),w:me(),a:Date.now(),u:Date.now()});burst(14);btn.classList.remove('pop');void btn.offsetWidth;btn.classList.add('pop');
    avisar(`🥺 ${C.ella} te extraña`,'extrano')};
  try{if(!PV_MODE&&window.AndroidApp&&AndroidApp.takeExtrano){const n=AndroidApp.takeExtrano();for(let i=0;i<n;i++)S.add({id:UID(),w:me(),a:Date.now()-i,u:Date.now()-i})}}catch(e){}
  render(); everyVis(render,60000);
})();

/* ====== Nuestro recetario ====== */
(function(){
  const $=id=>document.getElementById(id), list=$('rcList'), st=$('rcSt'), file=$('rcFile'), pick=$('rcPick'), prev=$('rcPrev');
  const S=SHARED('recetas.bin','r','recetas-cache',200,render);
  const me=()=>VIEWER(), nm=w=>w==='yo'?C.yo:C.ella;
  let best='', blob=null, openId=null;
  document.querySelectorAll('#rcBest button').forEach(b=>{b.textContent=b.dataset.w==='ella'?C.ella:b.dataset.w==='yo'?C.yo:'Empate';b.onclick=()=>{best=b.dataset.w;document.querySelectorAll('#rcBest button').forEach(x=>x.classList.toggle('sel',x===b))}});
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;st.textContent='Preparando foto…';
    try{blob=await GG.shrink(f);blobBg(prev,blob);prev.hidden=false;pick.textContent='Cambiar foto';st.textContent=''}catch(e){st.textContent='No pude leer esa foto, prueba con otra'}};
  pick.onclick=()=>file.click(); if(!GG.on)pick.hidden=true;
  const crown=b=>b==='emp'?'¡Empate! los dos la cocinaron delicioso':b?'La cocinó mejor: '+esc(nm(b)):'';
  function render(){
    const live=S.all().filter(x=>!x.x&&NEWER(x,'rrt')).sort((a,b)=>b.a-a.a);
    list.innerHTML=live.length?'':'<div class="nb-empty">aquí irán las recetas que cocinemos juntos</div>';
    live.forEach(x=>{
      const el=document.createElement('div');el.className='rc-i';
      el.innerHTML=`${x.ph?'<div class="di-ph">🍳</div>':''}<div class="rc-b"><div class="rc-t">${esc(x.t)}</div><div class="rc-c">${crown(x.b)}</div><div class="rc-d">${fmtDia(x.a)}, por ${esc(nm(x.w))}</div>
        ${x.ing?`<button class="pq-ed rc-tg">${openId===x.id?'Ocultar ingredientes':'Ver ingredientes'}</button>${openId===x.id?'<div class="rc-ing">'+esc(x.ing).replace(/\n/g,'<br>')+'</div>':''}`:''}</div>`;
      if(x.ph){const ph=el.querySelector('.di-ph');ph.textContent='';loadPhotoInto(ph,()=>GG.photo(x.ph))}
      const tg=el.querySelector('.rc-tg'); if(tg)tg.onclick=()=>{openId=openId===x.id?null:x.id;render()};
      if(x.w===me()){const del=document.createElement('button');del.className='ds-b di-x';buttonIcon(del,'trash','Borrar');
        del.onclick=()=>{confirmAction(del,'Borrar para los dos',()=>deleteSharedItem(S,x.id))};el.append(del)}
      list.append(el);
    });
  }
  $('rcForm').addEventListener('submit',async e=>{
    e.preventDefault(); const t=$('rcIn').value.trim().slice(0,100), ing=$('rcIng').value.trim().slice(0,1000); if(!t){$('rcIn').focus();return}
    const b=$('rcSave'); b.disabled=true; st.textContent='Guardando…';
    try{let ph='';if(blob)ph=await GG.newPhoto(blob);
      S.add({id:UID(),w:me(),t,ing,b:best,ph,a:Date.now(),u:Date.now()});
      avisar(`🍳 ${C.ella} agregó una receta al recetario: ${t}`,'receta');
      $('rcIn').value='';$('rcIng').value='';best='';blob=null;prev.hidden=true;pick.textContent='Foto';document.querySelectorAll('#rcBest button').forEach(x=>x.classList.remove('sel'));st.textContent='Guardada';burst(12)}
    catch(err){st.textContent='No se pudo guardar, intenta de nuevo'}
    b.disabled=false;
  });
  render();
})();

/* ====== Adivina la foto ====== */
(function(){
  const $=id=>document.getElementById(id), P=C.fotos||[];
  if(!P.length){$('adivina').hidden=true;return}
  LAZY('adivina',()=>{
    const cv=$('agCv'), x=cv.getContext('2d');
    const LV=[14,20,28,40,56,80]; let lv=0, idx=-1, img=null, done=false;
    const tmp=document.createElement('canvas');
    function draw(){
      if(!img)return; const W=cv.width,H=cv.height, s=Math.min(img.width,img.height), sx=(img.width-s)/2, sy=(img.height-s)/2;
      if(done){x.imageSmoothingEnabled=true;x.drawImage(img,sx,sy,s,s,0,0,W,H);return}
      const n=LV[lv]; tmp.width=n;tmp.height=n; const t=tmp.getContext('2d'); t.imageSmoothingEnabled=true; t.drawImage(img,sx,sy,s,s,0,0,n,n);
      x.imageSmoothingEnabled=false; x.drawImage(tmp,0,0,n,n,0,0,W,H);
    }
    function paint(){
      $('agLv').textContent=done?'':`Nivel ${lv+1} de ${LV.length}`;
      $('agMore').hidden=done||lv>=LV.length-1; $('agForm').hidden=done; $('agNext').hidden=!done;
    }
    function nuevo(){
      let k; do{k=Math.floor(Math.random()*P.length)}while(P.length>1&&k===idx); idx=k; lv=0; done=false; $('agRes').textContent=''; $('agIn').value='';
      const src=P[idx];
      if(cv.nextElementSibling?.matches('[data-repo-photo]'))cv.nextElementSibling.remove();
      if(repoPhotoStates.has(src)){img=null;cv.after(repoPhotoStatus(src))}
      else{const im=new Image();im.onload=()=>{img=im;draw()};im.src=src}
      paint();
    }
    $('agMore').onclick=()=>{if(lv<LV.length-1){lv++;draw();paint()}};
    $('agForm').addEventListener('submit',e=>{e.preventDefault();const g=$('agIn').value.trim().slice(0,140);if(!g){$('agIn').focus();return}
      done=true;draw();paint();burst(16);
      $('agRes').innerHTML=`Tu respuesta: <b>${esc(g)}</b><br>${lv===0?'¡A la primera!':'La adivinaste en el nivel '+(lv+1)+''}`;
      avisar(`🔍 ${C.ella} adivinó la foto #${idx+1}: «${g}» (nivel ${lv+1} de ${LV.length})`,'adivina')});
    $('agNext').onclick=nuevo;
    window.addEventListener('foto-lista',e=>{if(idx>=0&&P[idx]===e.detail.u){const im=new Image();im.onload=()=>{img=im;draw()};im.src=P[idx]}});
    nuevo();
  });
})();

