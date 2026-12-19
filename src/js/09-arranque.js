/* ====== Arranque después del candado ====== */
const desbloqueoListo=new Promise(resolve=>{
  window.addEventListener('unlocked',()=>{
    // Da tiempo al candado para salir antes de las celebraciones y los avisos.
    setTimeout(()=>{
      window.dispatchEvent(new Event('hoyClosed'));
      resolve();
    },600);
  },{once:true});
});
window.addEventListener('unlocked',()=>{
  if(VIEWER()!=='yo')avisar(`👀 ${C.ella} entró a nuestra app`,'entrada');
  else if(window.__unlockRestore)window.__unlockRestore=false;
  else avisarEntradaJon();
});
{
  const years=Math.floor(MONTHS/12), rest=MONTHS%12;
  document.getElementById('big8').textContent=MONTHS<12?MONTHS:years;
  document.getElementById('mesesTxt').textContent=MONTHS<12?MESES+' juntos':
    (years===1?'año':'años')+(rest?` y ${rest} ${rest===1?'mes':'meses'}`:'')+' juntos';
}
