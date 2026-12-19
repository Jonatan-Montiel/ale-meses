/* ====== Modo cumpleaños ====== */
(function(){
  const sec=document.getElementById('cumple'), box=document.getElementById('cuBox');
  if(VIEWER()==='yo')sec.querySelector('h2').textContent='El cumpleaños de '+C.ella;
  const raw=String(C.cumple||''), mm=+raw.slice(5,7), dd=+raw.slice(8,10);
  if(!mm||!dd){ sec.hidden=true; return; }
  const now=MXD(), days=diasParaCumple(now,mm,dd), isB=days===0, ella=VIEWER()==='ella';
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
