/* ====== Carta ====== */
const env=document.getElementById('env');
function closeLetter(){
  document.getElementById('letter').classList.remove('show');
  setTimeout(()=>{env.classList.remove('open');const h=document.getElementById('tapHint');h.textContent='toca el sobre';h.style.opacity=.7},600);
}
env.addEventListener('click',()=>{
  if(env.classList.contains('open')){closeLetter();return}
  env.classList.add('open');
  cartaLeidaLocal('carta','data:'+RK,'carta-data-leida:'+RK,'Una carta para ti',
    nombre=>`💌 ${nombre} abrió la carta que le escribiste`);
  const h=document.getElementById('tapHint'); h.textContent='toca el sobre para cerrarla'; 
  setTimeout(()=>{document.getElementById('letter').classList.add('show');burst(20)},500);
});
document.getElementById('closeLetter').onclick=()=>{closeLetter();document.getElementById('carta').scrollIntoView({behavior:'smooth'})};

document.querySelectorAll('.sign').forEach(e=>e.textContent=SIGN);

/* ====== Mensajitos finales ====== */
const LOVE = (C.mensajitos.length?C.mensajitos:['Te quiero']).map(FILL);
let li=0;
document.getElementById('moreLove').addEventListener('click',()=>{
  const el=document.getElementById('loveMsg');
  el.style.opacity=0;
  setTimeout(()=>{
    const i=li++%LOVE.length;
    el.textContent=LOVE[i]+' 💗';el.style.opacity=1;
    renderVoiceNote(el,VIEWER()==='ella'?C.vozProgramada.mensajitos[i]:null);
  },200);
  burst(15);
});

