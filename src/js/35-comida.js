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
