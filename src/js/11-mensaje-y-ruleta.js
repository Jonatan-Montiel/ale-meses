/* ====== Mensaje del día ====== */
let terminarBienvenida, baseDailyText, baseDailyVoice;
const bienvenidaLista=new Promise(resolve=>{terminarBienvenida=resolve});
(function(){
  const D=(C.mensajesDia.length?C.mensajesDia:['Te quiero']).map(FILL), now=new Date();
  const doy=Math.floor((now-new Date(now.getFullYear(),0,0))/86400000);
  const index=doy%D.length;
  baseDailyText=D[index];baseDailyVoice=C.vozProgramada.mensajesDia[index];
  document.getElementById('daily').textContent=baseDailyText;
  document.getElementById('dailyL').textContent='Mensaje de hoy, '+now.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});
  // Mensaje en grande cada vez que entra (después del candado)
  const ov=document.getElementById('hoyOv');
  document.getElementById('hoyDate').textContent=now.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});
  document.getElementById('hoyMsg').textContent=baseDailyText;
  document.getElementById('hoyFix').textContent=FILL(C.mensajeFijo||'Te amo mucho {ella}, y siempre estaré para ti en todo momento.');
  document.getElementById('hoySign').textContent=SIGN;
  let shown=false;
  const close=()=>{if(!ov.classList.contains('open'))return;ov.querySelector('.voice-note')?.pauseVoiceNote();ov.classList.add('out');setTimeout(()=>{ov.classList.remove('open','out');if(ov.dataset.bell){delete ov.dataset.bell;window.dispatchEvent(new Event('bellClosed'))}else window.dispatchEvent(new Event('hoyClosed'));terminarBienvenida()},480)};
  window.addEventListener('unlocked',()=>{if(VIEWER()!=='yo')avisar(`👀 ${C.ella} entró a nuestra app`,'entrada');else if(window.__unlockRestore)window.__unlockRestore=false;else avisarEntradaJon();if(shown)return;shown=true;
    // la pantalla del mensaje sale solo la primera vez de cada día
    // …o cuando Jon la reinicia desde el editor
    /* interruptores del editor «pantalla del día al abrir» (C.pantallaDia.ella / .yo; ausente = activado). La vista previa no cambia. */
    if(!PV_MODE&&C.pantallaDia&&C.pantallaDia[VIEWER()==='yo'?'yo':'ella']===false){setTimeout(()=>{window.dispatchEvent(new Event('hoyClosed'));terminarBienvenida()},600);return}
    const k=DK(MXD()), rc=String(CUTOF('rhoy')); let seen='',sr='0'; try{seen=localStorage.getItem('hoy-visto')||'';sr=localStorage.getItem('hoy-visto-r')||'0'}catch(e){}
    if(seen===k&&sr===rc){terminarBienvenida();return}
    try{localStorage.setItem('hoy-visto',k);localStorage.setItem('hoy-visto-r',rc)}catch(e){}
    setTimeout(()=>{ov.classList.add('open');burst(35)},500)});
  document.getElementById('hoyBtn').onclick=close;
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
})();

/* ====== Easter egg: 8 toques en el 8 ====== */
(function(){
  const e=document.querySelector('.big8'); let n=0, t;
  const M=MONTHS;
  const YRS=Math.floor(MONTHS/12), REM=MONTHS%12;
  // Hasta el año se cuentan meses; después, años (y meses)
  const SHOW=MONTHS<12?MONTHS:YRS;
  e.textContent=SHOW;
  document.getElementById('mesesTxt').textContent=MONTHS<12?(MESES+' juntos'):((YRS===1?'año':'años')+(REM?` y ${REM} ${REM===1?'mes':'meses'}`:'')+' juntos');
  const TAPS=SHOW;
  keyboardClick(e,'Tocar el contador: '+SHOW+' '+(MONTHS<12?MESES:YRS===1?'año':'años'));
  const secretoOculto=()=>{const v=C.ocultas?.['p-secreto'];return v==='dos'||(v==='ella'&&VIEWER()==='ella')};
  e.addEventListener('click',()=>{
    if(secretoOculto())return;
    n++; clearTimeout(t); t=setTimeout(()=>n=0,2500);
    e.classList.remove('boing'); void e.offsetWidth; e.classList.add('boing');
    if(n>=TAPS){n=0;avisar(`🤫 ${C.ella} encontró el mensaje secreto`,'secreto');document.getElementById('secret').classList.add('open');burst(90)}
  });
  document.getElementById('secretX').onclick=()=>document.getElementById('secret').classList.remove('open');
})();

/* ====== ¿Cuánto te quiero? ====== */
LAZY('medidor',()=>{
  const r=document.getElementById('meter'), v=document.getElementById('meterVal');
  const L=[[0,'Desliza para saber 👉'],[1,'Mucho 🙂'],[25,'Muchísimo 😊'],[45,'Hasta la luna 🌙'],[65,'Hasta la luna y de regreso 🚀'],[85,'Más que todas las estrellas ✨'],[99,'']];
  let boomed=false;
  r.addEventListener('input',()=>{
    const x=+r.value; r.style.setProperty('--p',x+'%');
    if(x>=100){
      v.textContent='¡Más que esto! Se rompió el medidor'; v.classList.remove('boom'); void v.offsetWidth; v.classList.add('boom');
      if(!boomed){boomed=true;burst(70)} return;
    }
    boomed=false; let t=L[0][1]; L.forEach(([k,s])=>{if(x>=k&&s)t=s}); v.textContent=t;
  });
});

/* ====== Ruleta de citas (cada opción que sale se desactiva hasta reiniciar) ====== */
LAZY('ruleta',()=>{
  const P=(C.ruleta.length?C.ruleta:['💗 Sorpresa']).slice(0,12).map(FILL);
  const WC=['#e85d84','#f7c6d3','#b3204f','#ffd9e3','#e9b872','#fbe3d6','#8e1f45','#ffb3c6'];
  const cv=document.getElementById('wheel'), x=cv.getContext('2d'), n=P.length, a=2*Math.PI/n;
  const btn=document.getElementById('spin'), res=document.getElementById('wheelRes'), usedBox=document.getElementById('wheelUsed');
  const usedList=()=>{const g=JUEGOS.get('ruleta');return g?(g.used||(g.opt?[{opt:g.opt,at:g.at||Date.now()}]:[])):[]};
  const usedSet=()=>new Set(usedList().map(u=>u.opt));
  function draw(){
    const U=usedSet(); x.clearRect(0,0,600,600);
    P.forEach((p,i)=>{
      const off=U.has(p);
      x.beginPath();x.moveTo(300,300);x.arc(300,300,295,i*a-Math.PI/2,(i+1)*a-Math.PI/2);x.closePath();x.fillStyle=off?'#5b3a46':WC[i%WC.length];x.fill();
      x.strokeStyle='rgba(255,255,255,.6)';x.lineWidth=3;x.stroke();
      x.save();x.translate(300,300);x.rotate(i*a+a/2-Math.PI/2);x.textAlign='right';
      x.fillStyle=off?'rgba(255,255,255,.45)':([0,2,6].includes(i%8)?'#fff':'#3b0d1c');x.font=`700 ${n>9?20:n>8?23:26}px Nunito, sans-serif`;x.fillText((off?'✓ ':'')+p,275,9);x.restore();
    });
    x.beginPath();x.arc(300,300,34,0,7);x.fillStyle='#fff';x.fill();x.font='34px serif';x.textAlign='center';x.fillText('💗',300,312);
  }
  let rot=0, busy=false;
  const angleFor=k=>360-(k*360/n+360/n/2);
  function paint(){
    draw(); const L=usedList(), left=P.filter(p=>!usedSet().has(p));
    if(!busy){
      if(L.length){const last=L[L.length-1]; res.textContent='Próxima cita: '+last.opt;
        const k=P.indexOf(last.opt); if(k>=0&&rot===0){cv.style.transition='none';rot=angleFor(k);cv.style.transform=`rotate(${rot}deg)`;void cv.offsetWidth;cv.style.transition=''}}
      else res.textContent='';
      btn.disabled=!left.length; btn.textContent=left.length?(L.length?'Girar otra vez':'Girar'):'Ya salieron todas';
    }
    usedBox.innerHTML=''; if(L.length){const t=document.createElement('div');t.className='wu-t';t.textContent=left.length?`Ya salieron (${L.length} de ${n}):`:'¡Ya salieron todas! Cuando quieras, '+C.yo+' la reinicia';usedBox.append(t);
      L.slice().reverse().forEach(u=>{const c=document.createElement('span');c.className='wu';c.textContent=u.opt+' ('+fmtDia(u.at)+')';usedBox.append(c)})}
  }
  paint(); JUEGOS.on(()=>{if(!busy)paint()});
  btn.onclick=()=>{
    if(busy)return; const U=usedSet(), avail=P.map((p,i)=>i).filter(i=>!U.has(P[i])); if(!avail.length)return;
    busy=true; res.textContent=''; btn.disabled=true;
    const k=avail[Math.floor(Math.random()*avail.length)];
    rot+= 360*6 + ((angleFor(k)-(rot%360))+360)%360;
    cv.style.transform=`rotate(${rot}deg)`;
    setTimeout(()=>{
      JUEGOS.set('ruleta',{used:[...usedList(),{opt:P[k],at:Date.now()}]});
      busy=false; paint(); avisar(`🎡 ${C.ella} giró la ruleta de citas: ${P[k]}`,'ruleta'); burst(20);
    },4600);
  };
});

