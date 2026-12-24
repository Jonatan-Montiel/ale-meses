/* ====== Rueda de la comida ====== */
LAZY('comida',()=>{
  const P=((C.comida||[]).length?C.comida:['🌮 Tacos']).slice(0,12).map(FILL);
  const cv=document.getElementById('fdWheel'), x=cv.getContext('2d'), n=P.length;
  const btn=document.getElementById('fdSpin'), res=document.getElementById('fdRes');
  dibujarRueda(x,P,RUEDA.cubiertos);
  let rot=0,busy=false;
  btn.onclick=()=>{
    if(busy)return; busy=true; btn.disabled=true; res.textContent='';
    const k=Math.floor(Math.random()*n), target=360-(k*360/n+360/n/2);
    rot+=360*6+((target-(rot%360))+360)%360; cv.style.transform=`rotate(${rot}deg)`;
    setTimeout(()=>{busy=false;btn.disabled=false;btn.textContent='Girar otra vez';res.textContent='Hoy toca: '+sinEmoji(P[k]);burst(14);
      avisar(`🍽️ ${C.ella} giró la rueda de la comida: hoy toca ${P[k]}`,'comida')},4600);
  };
});
