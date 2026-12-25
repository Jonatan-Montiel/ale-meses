/* ====== Dibujo de las dos ruletas ====== */
// Ícono de cada opción: primero por su emoji y, si no trae uno conocido, por sus palabras.
const ICONOS_RUEDA=[
  [/🌮|\btacos?\b|quesadilla|tostada/u,'M3 18a9 9 0 0 1 18 0ZM6 10c.3-2 2-3 3.400-2.300C10.400 5.800 13.600 5.800 14.600 7.700 16.300 7 18 8.200 18 10M8.500 14.500h.01M12 13h.01M15.500 14.500h.01'],
  [/🍕|pizza/u,'M3.500 7.500C9 4 15 4 20.500 7.500L12 21ZM5.300 10.400c4.400-2.500 9-2.500 13.400 0M10 13h.01M13.500 12.500h.01M12 16.500h.01'],
  [/🍣|🍱|🍙|sushi|japones/u,'M4 9.500c0-3 16-3 16 0s-16 3-16 0ZM4 9.500V16c0 3 16 3 16 0V9.500M9.500 9.500c0-1 5-1 5 0s-5 1-5 0Z'],
  [/🍔|hamburguesa/u,'M4 10.500a8 6 0 0 1 16 0ZM3.500 14l2.800-1.200 2.900 1.200 2.800-1.200 2.900 1.200 2.800-1.200 2.800 1.200M4.500 17h15a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3ZM10 7.500h.01M13.500 7h.01'],
  [/🍜|🍲|🥣|ramen|sopa|caldo|pozole/u,'M3 12h18a9 8 0 0 1-5.500 7.500h-7A9 8 0 0 1 3 12ZM12 12l7-9M8.500 12l7-9.500M7 8.500c-1-1 1-2 0-3.500'],
  [/🍝|pasta|espagueti|lasana|italian/u,'M3 14h18a9 6 0 0 1-6 5.500H9A9 6 0 0 1 3 14ZM5.500 14c0-4 3-6 6.500-6s6.500 2 6.500 6M8.500 14c0-2.500 1.500-3.500 3.500-3.500s3.500 1 3.500 3.500M16 9l3-6'],
  [/🥗|🥬|🥑|sanit|ensalada|saludable|verdura/u,'M3 13h18a9 7 0 0 1-6 7H9a9 7 0 0 1-6-7ZM12 13c-5 0-6.500-3-6-7.500C10 5.500 12.500 8 12 13ZM12.500 13c.3-3.500 2.500-5 6-5 0 2.500-.8 4-2.500 5'],
  [/🌯|🥙|burrito|\bwraps?\b/u,'M8 10.500 9.500 20a1.500 1.500 0 0 0 1.500 1h2a1.500 1.500 0 0 0 1.500-1L16 10.500ZM8 10.500V7a4 4 0 0 1 8 0v3.500M8.700 15l6.600-2.500M10.500 6.500h.01M13.500 7.500h.01'],
  [/🍗|🍖|alitas|pollo/u,'M10 14.500C7.500 11 9 5 14 3.500c4-1 7 2 6 6-1.500 5-7.500 6.500-10 5ZM10 14.500l-3.500 3.500M6.500 18c-2-1.500-4 .5-2.800 2 .2.600.300.800.800.900C6 22 8 20 6.500 18Z'],
  [/🥘|🍳|👩‍🍳|👨‍🍳|🧑‍🍳|casera|cocinar|guisad|receta|desayun|huevo/u,'M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM3 10h18M9.500 10c0-3.500 5-3.500 5 0M12 7.300V6M2.500 13H5M19 13h2.500'],
  [/🥩|🍢|carne|\basad[ao]|\bcortes?\b/u,'M5 8c2-4 9-5 13-2s4 9 0 11c-3 1.500-4-1-7-1s-4 2-6 0-1.500-5 0-8ZM13 10a2 2 0 1 0 .01 0Z'],
  [/🍤|🦐|🐟|🐠|🦞|marisco|pescado|camaron|ceviche|acuario/u,'M3 12c3-6 10-7 14-1l4-4v10l-4-4c-4 6-11 5-14-1ZM7.500 11h.01M11 9c1.300 2 1.300 4 0 6'],
  [/🌭|🥪|🥖|🥐|🍞|hot ?dog|sandwich|\btortas?\b|\bpan\b/u,'M3 11a4 4 0 0 1 4-4h10a4 4 0 0 1 0 8H7a4 4 0 0 1-4-4ZM5 15v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2M8 9.500l1.500 2M11.500 9.500l1.500 2M15 9.500l1.500 2'],
  [/🍦|🍨|🍧|helado|nieve/u,'M7 11l5 10 5-10M6 11h12M7 11a5 5 0 1 1 10 0'],
  [/🍰|🎂|🧁|🍩|🍪|🥞|🍫|postre|pastel|crepa|waffle/u,'M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2ZM4 15.500c2.700 2 5.300-2 8 0s5.300-2 8 0M12 11V7M12 4v.01'],
  [/☕|🍵|🧋|cafe/u,'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4ZM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8.500 6V4M12.500 6V4'],
  [/🍷|🍸|🍹|🍺|🍻|🥂|🍾|\bvinos?\b|\bbar\b|coctel|cerveza|brindis/u,'M7 3h10l-.5 6a4.500 4.500 0 0 1-9 0ZM12 13.500V21M8.500 21h7M7 8h10'],
  [/🎬|🍿|🎥|🎞|📺|\bcine\b|peli|serie|netflix/u,'M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM10 10l5 2.500-5 2.500Z'],
  [/🎳|boliche/u,'M9 13.500a4 4 0 1 0 .01 0ZM8 16.500h.01M10 16h.01M16 3a2 2 0 0 1 2 2c0 2-1 2.500-1 4 0 2 2.500 4 2.500 7.500 0 2-.5 3.500-1 4.500h-3M14 5a2 2 0 0 1 2-2M14 5c0 2 1 2.500 1 4'],
  [/🎨|🖼|🖌|🏛|museo|pintar|\barte\b|dibuj/u,'M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.300-2.500-.8-1.300 0-2.500 1.700-2.500h2a4 4 0 0 0 4-4c0-5-4-9-9-9ZM7.500 12h.01M9.500 8h.01M14 7.500h.01M17 11h.01'],
  [/🎤|karaoke|cantar/u,'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21'],
  [/🎵|🎶|🎸|🎧|💃|🕺|musica|concierto|bail/u,'M9 17V5l11-2v12M9 7l11-2M6 15a3 2 0 1 0 .01 0ZM17 13a3 2 0 1 0 .01 0Z'],
  [/🎮|🕹|🎲|🃏|🧩|♟|videojuego|juego|arcade/u,'M8 7h8a5 5 0 0 1 5 5v2.500a2.500 2.500 0 0 1-4.700 1.200L15.500 15h-7l-.8.700A2.500 2.500 0 0 1 3 14.500V12a5 5 0 0 1 5-5ZM8.500 9.500v3M7 11h3M15 10h.01M17 12h.01'],
  [/🏖|🏝|🌊|🏊|☀|🌴|playa|\bmar\b|alberca|nadar/u,'M12 4a4 4 0 0 1 4 4M12 4a4 4 0 0 0-4 4M12 1.500V2M5.500 4.500l.4.400M18.500 4.500l-.4.400M2 13c2.500-2.500 4.200 2.500 6.700 0s4.200 2.500 6.600 0 4.200 2.500 6.700 0M2 18c2.500-2.500 4.200 2.500 6.700 0s4.200 2.500 6.600 0 4.200 2.500 6.700 0'],
  [/🏕|⛺|🔥|acampar|fogata|campamento/u,'M12 4 2.500 20h19ZM12 11l-4.500 9M12 11l4.500 9'],
  [/🌌|🌠|🌟|⭐|✨|🌙|🔭|🌃|estrella|noche/u,'M12 3l2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100L3.200 9.400l6.200-.7Z'],
  [/⛰|🏔|🥾|🗻|montana|senderis|cerro/u,'M2.500 19 9 7l4 7 2.500-4L21.500 19ZM7 10.700l2 1.300 2-1.300'],
  [/🏞|🌳|🌲|🧺|🌿|🚶|parque(?! de diver)|picnic|bosque|jardin|pase[ao]|caminar/u,'M12 21v-9M12 16l3-2.500M7.500 17a4.500 4.500 0 0 1-2-8 5 5 0 0 1 4-5.500 5 5 0 0 1 8 3 5 5 0 0 1-1 10.500Z'],
  [/🚲|🚴|\bbici/u,'M6 13a4 4 0 1 0 .01 0ZM18 13a4 4 0 1 0 .01 0ZM6 17l4-8h6l2 8M10 9l3.500 8L16 9M8.500 9h3M16 9V6h2'],
  [/🚗|🚙|🛣|🚌|🚐|carretera|\bviaj|\bcarro\b|road/u,'M3 16v-3l2-1 2-5h10l2 5 2 1v3ZM5 12h14M5 16v2.500h2.500V16M16.500 16v2.500H19V16M7 14h.01M17 14h.01'],
  [/✈|🧳|🗺|avion|pueblo|escapada/u,'M12 2.500c1 0 1.500 1 1.500 2V9l7.500 5v2l-7.500-2.500V18l2.500 2v1.500L12 20.500 8 21.500V20l2.500-2v-4.500L3 16v-2l7.500-5V4.500c0-1 .5-2 1.500-2Z'],
  [/🎡|🎢|🎠|🎪|🎟|🎫|🎭|feria|circo|teatro|diversiones/u,'M3 7h18v3.500a1.500 1.500 0 0 0 0 3V17H3v-3.500a1.500 1.500 0 0 0 0-3ZM14 7v2m0 2v2m0 2v2'],
  [/📚|📖|libro|\bleer|biblioteca/u,'M12 6.500C10 5 7 4.500 3.500 4.500v13c3.500 0 6.500.500 8.500 2 2-1.500 5-2 8.500-2v-13C17 4.500 14 5 12 6.500Zm0 0v13'],
  [/📷|📸|🤳|foto/u,'M3 7h4l2-3h6l2 3h4v13H3ZM12 9.500a3.500 3.500 0 1 0 .01 0Z'],
  [/🛍|🛒|compras|\bplaza\b|tianguis|mercado/u,'M5 8h14l1 13H4ZM8.500 11V7a3.500 3.500 0 0 1 7 0v4'],
  [/🎁|🎀|sorpresa|regalo/u,'M4 11h16v10H4ZM3 7h18v4H3ZM12 7v14M12 7C8 7 7 3 9.500 3S12 7 12 7ZM12 7c4 0 5-4 2.500-4S12 7 12 7Z'],
  [/🐶|🐾|🦁|🐘|🦒|🐼|zoologico|\bzoo\b|perrit/u,'M12 12c-3 0-5.500 3-5.500 5.500 0 3 3 2.500 5.500 2.500s5.500.500 5.500-2.500C17.500 15 15 12 12 12ZM5 10v1M9.500 5.500v2M14.500 5.500v2M19 10v1'],
  [/🌹|🌷|🌸|💐|🌻|🌺|flor/u,'M12 13V21M12 18c-3 0-4-1.500-4-3M12 18c3 0 4-1.500 4-3M8 4l2 2 2-3 2 3 2-2v5a4 4 0 0 1-8 0Z'],
  [/🏠|🏡|🛋|\bcasa\b/u,'M3 10.500 12 3l9 7.500M5 9.500V20h14V9.500M10 20v-6h4v6'],
  [/😘|💋|😍|🥰|💏|💆|\bbes(o|ito)s?\b|abraz|apapach|carin|mimos|masaje/u,'M12 20s-7.500-4.600-7.500-10.300A4.200 4.200 0 0 1 12 7.200a4.200 4.200 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20Z'],
  [/🍽|🍴|cena|restaurante|comer|comida|buffet/u,'M5 3v5a2 2 0 0 0 4 0V3M7 10v11M18 3c-3 2-4 5-4 9h4m0-9v18']
];
const RUEDA={corazon:'M12 20s-7.500-4.600-7.500-10.300A4.200 4.200 0 0 1 12 7.200a4.200 4.200 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20Z',
  cubiertos:ICONOS_RUEDA[ICONOS_RUEDA.length-1][1],check:'m5 12 4 4L19 6',
  vale:'M3 7h18v3.500a1.500 1.500 0 0 0 0 3V17H3v-3.500a1.500 1.500 0 0 0 0-3ZM14 7v2m0 2v2m0 2v2'};
function iconoRueda(t,otro){
  const plano=t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''), emojis=(t.match(/\p{Extended_Pictographic}/gu)||[]).join(' ');
  return (ICONOS_RUEDA.find(([re])=>re.test(emojis))||ICONOS_RUEDA.find(([re])=>re.test(plano))||[0,otro])[1];
}
// El mismo ícono para los vales, como SVG; si nada coincide, el de vale.
const iconoVale=(emoji,texto,sz=24)=>icoSVG('',sz).replace('></svg>','><path d="'+iconoRueda((emoji||'')+' '+texto,RUEDA.vale)+'"/></svg>');
function trazoRueda(x,d,cx,cy,tam,color){
  x.save();x.translate(cx-tam/2,cy-tam/2);x.scale(tam/24,tam/24);x.strokeStyle=color;x.lineWidth=1.75;x.lineCap=x.lineJoin='round';x.stroke(new Path2D(d));x.restore();
}
function dibujarRueda(x,opciones,centro,usadas=new Set()){
  const n=opciones.length, a=2*Math.PI/n;
  const orilla=colorTema('fondo'), colores=['acento-fondo','superficie-2','acento-hondo','borde'].map(colorTema);
  x.clearRect(0,0,600,600);
  opciones.forEach((p,i)=>{
    const off=usadas.has(p), color=off?'rgba(255,255,255,.5)':'#fff', texto=sinEmoji(p)||p;
    // La última rebanada nunca repite el color de la primera.
    const fondo=colores[i&&i===n-1&&i%4===0?2:i%4];
    x.beginPath();x.moveTo(300,300);x.arc(300,300,295,i*a-Math.PI/2,(i+1)*a-Math.PI/2);x.closePath();x.fillStyle=off?colorTema('superficie'):fondo;x.fill();
    x.strokeStyle=orilla;x.lineWidth=5;x.stroke();
    x.save();x.translate(300,300);x.rotate(i*a+a/2-Math.PI/2);
    x.save();x.translate(230,0);x.rotate(Math.PI/2);trazoRueda(x,off?RUEDA.check:iconoRueda(p,centro),0,0,42,color);x.restore();
    let tam=n>9?25:n>8?27:30, lineas=[texto];
    const letra=()=>{x.font=`700 ${tam}px system-ui, sans-serif`};
    const ancho=()=>Math.max(...lineas.map(l=>x.measureText(l).width));
    letra();
    // Lo que no cabe se parte en dos renglones por el espacio más cercano a la mitad.
    if(ancho()>150&&texto.includes(' ')){
      const m=texto.length/2, k=[...texto.matchAll(/ /g)].map(e=>e.index).sort((a,b)=>Math.abs(a-m)-Math.abs(b-m))[0];
      lineas=[texto.slice(0,k),texto.slice(k+1)];
    }
    while(tam>17&&ancho()>150){tam--;letra()}
    x.textAlign='right';x.textBaseline='middle';x.fillStyle=color;lineas.forEach((l,r)=>x.fillText(l,198,(r-(lineas.length-1)/2)*tam*1.1,150));x.restore();
  });
  x.beginPath();x.arc(300,300,36,0,7);x.fillStyle=orilla;x.fill();
  trazoRueda(x,centro,300,300,40,'#fff');
}
/* ====== Ruleta de citas (cada opción que sale se desactiva hasta reiniciar) ====== */
LAZY('ruleta',()=>{
  const P=(C.ruleta.length?C.ruleta:['💗 Sorpresa']).slice(0,12).map(FILL);
  const cv=document.getElementById('wheel'), x=cv.getContext('2d'), n=P.length;
  const btn=document.getElementById('spin'), res=document.getElementById('wheelRes'), usedBox=document.getElementById('wheelUsed');
  const usedList=()=>{const g=JUEGOS.get('ruleta');return g?(g.used||(g.opt?[{opt:g.opt,at:g.at||Date.now()}]:[])):[]};
  const usedSet=()=>new Set(usedList().map(u=>u.opt));
  let rot=0, busy=false;
  const angleFor=k=>360-(k*360/n+360/n/2);
  function paint(){
    dibujarRueda(x,P,RUEDA.corazon,usedSet()); const L=usedList(), left=P.filter(p=>!usedSet().has(p));
    if(!busy){
      if(L.length){const last=L[L.length-1]; res.textContent='Próxima cita: '+sinEmoji(last.opt);
        const k=P.indexOf(last.opt); if(k>=0&&rot===0){cv.style.transition='none';rot=angleFor(k);cv.style.transform=`rotate(${rot}deg)`;void cv.offsetWidth;cv.style.transition=''}}
      else res.textContent='';
      btn.disabled=!left.length; btn.textContent=left.length?(L.length?'Girar otra vez':'Girar'):'Ya salieron todas';
    }
    usedBox.innerHTML=''; if(L.length){const t=document.createElement('div');t.className='wu-t';t.textContent=left.length?`Ya salieron (${L.length} de ${n}):`:'¡Ya salieron todas! Cuando quieras, '+C.yo+' la reinicia';usedBox.append(t);
      L.slice().reverse().forEach(u=>{const c=document.createElement('span');c.className='wu';c.textContent=sinEmoji(u.opt)+' ('+fmtDia(u.at)+')';usedBox.append(c)})}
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
