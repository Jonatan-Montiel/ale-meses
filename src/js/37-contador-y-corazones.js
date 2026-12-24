const fmt = n => n.toLocaleString('es-MX');
function addMonths(d,n){const x=new Date(d), dia=x.getDate();x.setDate(1);x.setMonth(x.getMonth()+n);x.setDate(Math.min(dia,new Date(x.getFullYear(),x.getMonth()+1,0).getDate()));return x}
function tick(){
  const now = new Date();
  const ms = Math.max(0, now - START);
  const s = Math.floor(ms/1000);
  document.getElementById('cDays').textContent = fmt(Math.floor(s/86400));
  document.getElementById('cH').textContent = fmt(Math.floor(s/3600));
  document.getElementById('cM').textContent = fmt(Math.floor(s/60));
  let k=1; while(addMonths(START,k) <= now) k++;
  const nxt = addMonths(START,k);
  const days = Math.ceil((nxt-now)/86400000);
  document.getElementById('next').innerHTML = days<=0
    ? `¡Hoy cumplimos <strong>${k} meses</strong>!`
    : `Faltan <strong>${days} ${days===1?'día':'días'}</strong> para nuestros ${k} meses`;
}
sectionInterval('contador',tick,1000,{immediate:true});

/* ====== Corazones flotantes ====== */
const H = document.getElementById('hearts');
const icons = ['♥','❤','💕','💗','♡'];
const EMO_SETS=[['corazones','Corazones',['♥','❤','💕','💗','♡']],['flores','Flores',['🌸','🌷','🌺','💮','🌼']],['estrellas','Estrellas',['⭐','✨','🌟','💫']],
  ['mariposas','Mariposas',['🦋','💜','✨']],['burbujas','Burbujas',['🫧','○','◦']],['dulces','Dulces',['🍓','🍬','🧁','🍭','🍫']],['patitas','Patitas',['🐾','🐶','🐱']],
  ['luna','Luna',['🌙','⭐','✨','☁️']],['nada','Nada',[]]];
function emoParse(t){let L=[];try{L=[...new Intl.Segmenter('es',{granularity:'grapheme'}).segment(String(t||''))].map(x=>x.segment)}catch(e){L=Array.from(String(t||''))}return L.filter(x=>x.trim()&&!/[<>&"'`\\]/.test(x)).slice(0,10)}
function emoApply(){let k='corazones',own='';try{k=localStorage.getItem('fondo-emo')||'corazones';own=localStorage.getItem('fondo-emo-mios')||''}catch(e){}
  const L=k==='mios'?emoParse(own):((EMO_SETS.find(x=>x[0]===k)||EMO_SETS[0])[2]); icons.length=0; L.forEach(x=>icons.push(x)); document.querySelectorAll('#hearts .fh').forEach(e=>{if(!icons.length)e.remove()})}
emoApply();
function heart(burst){
  return; /* sin emojis flotando */
  const h=document.createElement('span');
  h.className='fh';
  if(!icons.length)return;
  h.textContent=icons[Math.floor(Math.random()*icons.length)];
  h.style.left=(Math.random()*100)+'vw';
  h.style.fontSize=(12+Math.random()*(burst?26:16))+'px';
  h.style.animationDuration=(burst?3+Math.random()*2:7+Math.random()*6)+'s';
  H.appendChild(h);
  setTimeout(()=>h.remove(),14000);
}
window.LITE=(()=>{try{const f=localStorage.getItem('modo-ligero');if(f==='1')return true;if(f==='0')return false}catch(e){}
  const m=navigator.deviceMemory, c=navigator.hardwareConcurrency;return (m&&m<=4)||(c&&c<=4)||false})();
if(window.LITE)document.documentElement.classList.add('lite'); window.dispatchEvent(new Event('lite'));
function burst(n=30){const L=window.LITE;if(L)n=Math.ceil(n/2);for(let i=0;i<n;i++)setTimeout(()=>heart(true),i*(L?60:40))}
