/* ====== Cielo de esa noche ====== */
LAZY('cielo',()=>{
  const WHEN=new Date(C.inicio+'T'+(C.horaCielo||'21:00')+':00-06:00'), LAT=19.43, LON=-99.13;
  const S=[ // nombre, AR (h), Dec (°), magnitud
  ['Sirio',6.752,-16.72,-1.46],['Canopus',6.399,-52.70,-0.74],['Arturo',14.261,19.18,-0.05],['Vega',18.616,38.78,0.03],
  ['Capella',5.278,46.00,0.08],['Rigel',5.242,-8.20,0.13],['Proción',7.655,5.22,0.34],['Betelgeuse',5.919,7.41,0.5],
  ['Altair',19.846,8.87,0.77],['Aldebarán',4.599,16.51,0.85],['Antares',16.490,-26.43,1.0],['Espiga',13.420,-11.16,1.04],
  ['Pólux',7.755,28.03,1.14],['Deneb',20.690,45.28,1.25],['Régulo',10.139,11.97,1.35],['Adhara',6.977,-28.97,1.5],
  ['Cástor',7.577,31.89,1.58],['Bellatrix',5.419,6.35,1.64],['Elnath',5.438,28.61,1.65],['Alnilam',5.604,-1.20,1.69],
  ['Alnitak',5.679,-1.94,1.77],['Mintaka',5.533,-0.30,2.23],['Saiph',5.796,-9.67,2.06],['Alhena',6.629,16.40,1.93],
  ['Mirzam',6.378,-17.96,1.98],['Wezen',7.140,-26.39,1.83],['Aludra',7.402,-29.30,2.45],['Dubhe',11.062,61.75,1.79],
  ['Merak',11.031,56.38,2.37],['Phecda',11.897,53.69,2.44],['Megrez',12.257,57.03,3.31],['Alioth',12.900,55.96,1.77],
  ['Mizar',13.399,54.93,2.23],['Alkaid',13.792,49.31,1.86],['Polaris',2.530,89.26,1.98],['Denébola',11.818,14.57,2.13],
  ['Algieba',10.333,19.84,2.08],['Zosma',11.235,20.52,2.56],['Chertan',11.237,15.43,3.33],['Alfard',9.460,-8.66,1.98],
  ['Acrux',12.443,-63.10,0.77],['Mimosa',12.795,-59.69,1.25],['Gacrux',12.519,-57.11,1.63],['Hadar',14.064,-60.37,0.61],
  ['Menkalinan',5.992,44.95,1.9],['Mirfak',3.405,49.86,1.79],['Algol',3.136,40.96,2.1],['Hamal',2.120,23.46,2.0],
  ['Suhail',9.133,-43.43,2.21],['Naos',8.060,-40.00,2.25],['Avior',8.375,-59.51,1.86],['Miaplacidus',9.220,-69.72,1.67],
  ['Gienah',12.263,-17.54,2.59],['Kraz',12.573,-23.40,2.65],['Algorab',12.498,-16.52,2.95],['Porrima',12.695,-1.45,2.74],
  ['Muphrid',13.911,18.40,2.68],['Izar',14.750,27.07,2.37],['Cor Caroli',12.934,38.32,2.9],['Menkar',3.038,4.09,2.54],
  ['Kochab',14.845,74.16,2.08],['Alpheratz',0.140,29.09,2.06],['Wasat',7.335,21.98,3.5],['Mebsuta',6.732,25.13,3.0],['Tejat',6.383,22.51,2.9]];
  const LINES=[['Betelgeuse','Bellatrix'],['Bellatrix','Mintaka'],['Mintaka','Alnilam'],['Alnilam','Alnitak'],['Alnitak','Saiph'],['Saiph','Rigel'],['Rigel','Mintaka'],['Betelgeuse','Alnitak'],
    ['Sirio','Mirzam'],['Sirio','Wezen'],['Wezen','Adhara'],['Wezen','Aludra'],
    ['Dubhe','Merak'],['Merak','Phecda'],['Phecda','Megrez'],['Megrez','Dubhe'],['Megrez','Alioth'],['Alioth','Mizar'],['Mizar','Alkaid'],
    ['Régulo','Algieba'],['Algieba','Zosma'],['Zosma','Denébola'],['Denébola','Chertan'],['Chertan','Régulo'],
    ['Cástor','Mebsuta'],['Mebsuta','Tejat'],['Pólux','Wasat'],['Wasat','Alhena'],['Cástor','Pólux'],
    ['Acrux','Gacrux'],['Mimosa','Kraz'],['Gienah','Kraz'],['Kraz','Algorab'],['Algorab','Gienah'],['Arturo','Izar'],['Arturo','Muphrid']];
  const PLANETS=[['Júpiter',7.02,23.1,-2.5]];
  const jd=WHEN.getTime()/86400000+2440587.5;
  const gmst=(280.46061837+360.98564736629*(jd-2451545))%360;
  const lst=gmst+LON, rad=Math.PI/180, la=LAT*rad;
  function altaz(ra,dec){
    const H=(lst-ra*15)*rad, d=dec*rad;
    const alt=Math.asin(Math.sin(d)*Math.sin(la)+Math.cos(d)*Math.cos(la)*Math.cos(H));
    const az=Math.atan2(-Math.sin(H)*Math.cos(d),Math.cos(la)*Math.sin(d)-Math.sin(la)*Math.cos(d)*Math.cos(H));
    return [alt/rad,az];
  }
  const cv=document.getElementById('sky'), ctx=cv.getContext('2d');
  const D=Math.min(800,(cv.getBoundingClientRect().width||360)*(window.devicePixelRatio||1)); cv.width=cv.height=D;
  const c=D/2, R=D/2*0.96;
  function proj(alt,az){const r=(90-alt)/90*R;return [c-r*Math.sin(az),c-r*Math.cos(az)]}
  const pos={}; [...S,...PLANETS].forEach(s=>{const [a,z]=altaz(s[1],s[2]);if(a>0)pos[s[0]]=[...proj(a,z),s[3]]});
  // fondo + estrellas tenues de relleno (decorativas)
  const bg=ctx.createRadialGradient(c,c,0,c,c,R*1.05);bg.addColorStop(0,'#1d2147');bg.addColorStop(1,'#07081a');
  ctx.fillStyle=bg;ctx.fillRect(0,0,D,D);
  let seed=12032026; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<500;i++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*R;ctx.fillStyle=`rgba(255,255,255,${rnd()*.5})`;ctx.fillRect(c+r*Math.cos(a),c+r*Math.sin(a),D/800,D/800)}
  ctx.strokeStyle='rgba(247,198,211,.35)';ctx.lineWidth=D/400;
  LINES.forEach(([a,b])=>{if(pos[a]&&pos[b]){ctx.beginPath();ctx.moveTo(pos[a][0],pos[a][1]);ctx.lineTo(pos[b][0],pos[b][1]);ctx.stroke()}});
  const labels=['Sirio','Betelgeuse','Rigel','Proción','Cástor','Pólux','Régulo','Arturo','Capella','Aldebarán','Canopus','Espiga','Júpiter'];
  Object.entries(pos).forEach(([n,[x,y,m]])=>{
    const s=Math.max(.7,(3.2-m))*D/330, pl=n==='Júpiter';
    const g=ctx.createRadialGradient(x,y,0,x,y,s*4);g.addColorStop(0,pl?'rgba(255,220,160,.9)':'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,s*4,0,7);ctx.fill();
    ctx.fillStyle=pl?'#ffe0a8':'#fff';ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.fill();
    if(labels.includes(n)){ctx.fillStyle=pl?'rgba(233,184,114,.95)':'rgba(255,247,240,.7)';ctx.font=`${D/42}px Nunito, sans-serif`;ctx.fillText(n,x+s*2.5,y-s*1.5)}
  });
  ctx.fillStyle='rgba(233,184,114,.9)';ctx.font=`700 ${D/32}px Nunito, sans-serif`;ctx.textAlign='center';
  ctx.fillText('N',c,D*0.06);ctx.fillText('S',c,D*0.97);ctx.fillText('E',D*0.04,c+8);ctx.fillText('O',D*0.96,c+8);
  ctx.font=`${D/22}px Nunito, sans-serif`;ctx.fillStyle='rgba(247,198,211,.85)';ctx.fillText(INI,c-R*0.5,c+R*0.72);
});

/* ====== Contador ====== */
const fmt = n => n.toLocaleString('es-MX');
function addMonths(d,n){const x=new Date(d);x.setMonth(x.getMonth()+n);return x}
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

