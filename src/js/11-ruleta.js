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
