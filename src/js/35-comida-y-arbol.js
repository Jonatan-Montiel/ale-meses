/* ====== Rueda de la comida ====== */
LAZY('comida',()=>{
  const P=((C.comida||[]).length?C.comida:['🌮 Tacos']).slice(0,12).map(FILL);
  const WC=['#e9b872','#fbe3d6','#e85d84','#ffd9e3','#b3204f','#f7c6d3','#8e1f45','#ffb3c6'];
  const cv=document.getElementById('fdWheel'), x=cv.getContext('2d'), n=P.length, a=2*Math.PI/n;
  const btn=document.getElementById('fdSpin'), res=document.getElementById('fdRes');
  P.forEach((p,i)=>{
    x.beginPath();x.moveTo(300,300);x.arc(300,300,295,i*a-Math.PI/2,(i+1)*a-Math.PI/2);x.closePath();x.fillStyle=WC[i%WC.length];x.fill();
    x.strokeStyle='rgba(255,255,255,.6)';x.lineWidth=3;x.stroke();
    x.save();x.translate(300,300);x.rotate(i*a+a/2-Math.PI/2);x.textAlign='right';
    x.fillStyle=[2,4,6].includes(i%8)?'#fff':'#3b0d1c';x.font=`700 ${n>9?21:n>8?23:26}px Nunito, sans-serif`;x.fillText(p,275,9);x.restore();
  });
  x.beginPath();x.arc(300,300,34,0,7);x.fillStyle='#fff';x.fill();x.font='34px serif';x.textAlign='center';x.fillText('🍽️',300,312);
  let rot=0,busy=false;
  btn.onclick=()=>{
    if(busy)return; busy=true; btn.disabled=true; res.textContent='';
    const k=Math.floor(Math.random()*n), target=360-(k*360/n+360/n/2);
    rot+=360*6+((target-(rot%360))+360)%360; cv.style.transform=`rotate(${rot}deg)`;
    setTimeout(()=>{busy=false;btn.disabled=false;btn.textContent='Girar otra vez';res.textContent='Hoy toca: '+P[k];burst(14);
      avisar(`🍽️ ${C.ella} giró la rueda de la comida: hoy toca ${P[k]}`,'comida')},4600);
  };
});

/* ====== Nuestro árbol (crece cada mes y florece al año) ====== */
LAZY('arbol',()=>{
  const svg=document.getElementById('treeSvg'), btn=document.getElementById('tree');
  let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const g=Math.min(MONTHS,12)/12, sc=.62+.38*g;
  const leaves=Math.min(48,4+MONTHS*3), flowers=MONTHS>=12?Math.min(30,(MONTHS-11)*5):0;
  const tips=[[150,62],[96,104],[204,100],[72,150],[228,146],[118,82],[182,80],[110,128],[190,124],[150,100]];
  let out=`<ellipse cx="150" cy="272" rx="120" ry="14" fill="rgba(0,0,0,.25)"/><path d="M40 270 Q150 255 260 270 L260 276 L40 276Z" fill="#3f8a4e"/>`;
  out+=`<g class="tr-sway"><g transform="translate(150 268) scale(${sc}) translate(-150 -268)">`;
  out+=`<path d="M138 270 C142 230 140 190 146 150 C148 130 150 110 150 96 L156 96 C157 120 158 140 160 160 C164 200 162 235 166 270Z" fill="#7a4a2e"/>`;
  const br=[[150,170,96,104],[154,160,204,100],[148,190,72,150],[158,188,228,146],[150,140,118,82],[154,138,182,80],[150,120,150,62]];
  br.forEach(([x1,y1,x2,y2])=>out+=`<path d="M${x1} ${y1} Q${(x1+x2)/2} ${(y1+y2)/2-10} ${x2} ${y2}" stroke="#7a4a2e" stroke-width="7" fill="none" stroke-linecap="round"/>`);
  const LC=['#5fbf72','#4aa862','#7dd38a','#3f9a57','#8fdc8f'];
  for(let i=0;i<leaves;i++){const t=tips[i%tips.length],r=14+rnd()*30,an=rnd()*6.283,x=t[0]+Math.cos(an)*r,y=t[1]+Math.sin(an)*r*.8,rot=rnd()*360;
    out+=`<ellipse class="tr-leaf" style="animation-delay:${(i*40)}ms" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="11" ry="6.5" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${LC[i%LC.length]}"/>`}
  for(let i=0;i<flowers;i++){const t=tips[i%tips.length],r=10+rnd()*34,an=rnd()*6.283,x=t[0]+Math.cos(an)*r,y=t[1]+Math.sin(an)*r*.8;
    out+=`<g class="tr-leaf" style="animation-delay:${leaves*40+i*60}ms">`;for(let k=0;k<5;k++){const pa=k*1.2566;out+=`<circle cx="${(x+Math.cos(pa)*4.5).toFixed(1)}" cy="${(y+Math.sin(pa)*4.5).toFixed(1)}" r="4" fill="#ffc2d4"/>`}out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#e9b872"/></g>`}
  out+=`</g></g>`;
  svg.innerHTML=out;
  const anniv=new Date(SY+1,SM-1,SD), falt=12-MONTHS;
  document.getElementById('arSub').textContent=`${MONTHS} ${MESES} creciendo juntos`;
  document.getElementById('arTxt').textContent=MONTHS>=12?'¡Nuestro árbol ya floreció! Cada mes le salen flores nuevas':
    `Cada mes le salen hojitas nuevas. ${falt===1?'Falta 1 mes':'Faltan '+falt+' meses'} para que florezca, el ${anniv.getDate()} de ${MESN[anniv.getMonth()]} de ${anniv.getFullYear()}`;
  btn.onclick=()=>{btn.classList.remove('shake');void btn.offsetWidth;btn.classList.add('shake');burst(10);setTimeout(()=>btn.classList.remove('shake'),750)};
});

