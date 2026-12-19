/* ====== Inicio llena la pantalla: la sección de abajo no se asoma detrás de la barra de pestañas ====== */
(function(){
  const hero=document.getElementById('inicio'), main=document.querySelector('main');
  if(!hero||!main)return;
  let q=0;
  function ajustar(){
    q=0;
    if(!hero.getClientRects().length)return;
    const top=hero.getBoundingClientRect().top+window.scrollY, zoom=parseFloat(getComputedStyle(main).zoom)||1;
    const alto=Math.round((window.innerHeight-top)/zoom);
    if(alto>200)hero.style.minHeight=alto+'px';
  }
  const pedir=()=>{if(!q)q=requestAnimationFrame(ajustar)};
  for(const ev of ['load','resize','orientationchange','secciones-visibles','unlocked','pageshow'])window.addEventListener(ev,pedir);
  new ResizeObserver(pedir).observe(document.body);
  pedir();
})();
