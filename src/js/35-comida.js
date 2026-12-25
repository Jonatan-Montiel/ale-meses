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

/* ====== Las dos ruletas comparten lugar: se ve una a la vez ====== */
(function(){
  const pares=[['ruleta','Cita'],['comida','Comida']].map(([id,nombre])=>({id,nombre,sec:document.getElementById(id)}));
  let actual='ruleta';
  const barras=pares.map(({sec,id:propia})=>{
    const barra=h('div',{class:'dp-chips ruletas-ver',role:'group','aria-label':'Qué ruleta ver'},pares.map(({id,nombre})=>
      h('button',{type:'button',class:id===propia?'cur':'','aria-pressed':String(id===propia),onclick:()=>{
        ver(id);
        pares.find(p=>p.id===id).sec.querySelector('.ruletas-ver .cur').focus({preventScroll:true});
      }},nombre)));
    sec.prepend(barra);
    return barra;
  });
  function ver(id){
    if(pares.some(p=>p.id===id))actual=id;
    const visibles=pares.filter(({sec})=>!sec.hidden&&!sec.matches('.oculta,.fuera')), dos=visibles.length===2;
    barras.forEach(b=>{b.hidden=!dos});
    pares.forEach(p=>p.sec.classList.toggle('otra-ruleta',dos&&p.id!==actual));
  }
  window.RULETA_VER=ver;
  ver();
  const cambios=new MutationObserver(()=>ver());
  pares.forEach(({sec})=>cambios.observe(sec,{attributes:true,attributeFilter:['hidden','class']}));
})();
