/* ====== Nuestro jardín ====== */
LAZY('jardin',()=>{
  const escena=document.querySelector('#jardin .jardin-escena');
  const conteo=document.querySelector('#jardin .jardin-conteo');
  const lienzo=h('canvas',{role:'img'});
  const plantar=h('button',{class:'jardin-plantar',type:'button','aria-label':'Plantar una flor en el jardín'});
  const reloj=h('time',{class:'jardin-hora'});
  // Videos reales del campo (día, atardecer y noche) sobre el dibujo, que queda de respaldo.
  const capas=[0,1].map(()=>{
    const v=h('video',{class:'jardin-video',muted:true,playsinline:true,preload:'none','aria-hidden':'true'});
    v.muted=true;v.defaultMuted=true;
    return v;
  });
  // vista: lo que mueve la persona (mirar y avanzar); camino: un avance lento solo, por debajo.
  const camino=h('div',{class:'jardin-camino'},...capas);
  const vista=h('div',{class:'jardin-vista'},camino);
  const pista=h('p',{class:'jardin-pista','aria-hidden':'true'},'Desliza para mirar y pellizca para avanzar');
  escena.append(lienzo,vista,plantar,h('div',{class:'jardin-dedicatoria'},reloj,
    h('p',{class:'jardin-texto'},'Te gustan las flores…',h('br'),'así que te hice un jardín')),pista);

  const ctx=lienzo.getContext('2d',{alpha:false});
  if(!ctx){plantar.hidden=true;return}
  const fondo=h('canvas'), paisaje=fondo.getContext('2d',{alpha:false});
  const movimiento=matchMedia('(prefers-reduced-motion: reduce)');
  const limitar=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
  const suave=x=>x*x*(3-2*x);
  const rgb=([r,g,b],a=1)=>'rgba('+r+','+g+','+b+','+a+')';
  const giro=2*Math.PI;
  const horizonte=.40, corte=.64;
  const duracion=.9;
  const demorar=d=>2.1*d**1.4;
  const finalLejanas=demorar(corte)+.09+duracion;
  const finalFloracion=demorar(1)+.09+duracion;
  const tallos=['#315843','#3d6949','#54704b','#386650'];
  function azar(semilla){
    return ()=>{semilla=semilla*16807%2147483647;return semilla/2147483647};
  }
  const azarCampo=azar(140628);
  const colores=[
    ['rosa','#aa3256','#e95878','#ffa1ac'],['rosa','#9d293f','#d64455','#ff887f'],
    ['peonía','#cf5875','#f28c9e','#ffbdb4'],['peonía','#9159a7','#cd86c6','#f5b8dc'],
    ['margarita','#d4a6b5','#fff5df','#fffdf6'],['margarita','#de8048','#ffcc68','#ffe5ab'],
    ['tulipán','#b84956','#ef755c','#ffc093'],['tulipán','#ac633f','#ffa651','#ffe18d'],
    ['tulipán','#a34175','#e4749f','#ffc1cb'],['silvestre','#6a61ac','#9d8dde','#ded0ff'],
    ['silvestre','#ad487b','#ee88b6','#ffd0dd'],['silvestre','#5b779e','#86aed2','#d4ecfc']
  ];

  // Cada corola se dibuja una vez. Durante el viento solo se vuelven a trazar los tallos.
  const celda=96;
  const corolas=h('canvas',{width:celda*colores.length,height:celda});
  const florCtx=corolas.getContext('2d');
  function petalos(n,radio,largo,ancho,color,fase){
    florCtx.fillStyle=color;
    florCtx.beginPath();
    for(let i=0;i<n;i++){
      const a=i*giro/n+fase, x=Math.cos(a)*radio, y=Math.sin(a)*radio;
      florCtx.moveTo(x+Math.cos(a)*largo,y+Math.sin(a)*largo);
      florCtx.ellipse(x,y,largo,ancho,a,0,giro);
    }
    florCtx.fill();
  }
  function punto(c,x,y,r,color){
    if(r<=0)return;
    c.fillStyle=color;
    c.beginPath();c.arc(x,y,r,0,giro);c.fill();
  }
  colores.forEach(([tipo,oscuro,medio,claro],i)=>{
    florCtx.save();
    florCtx.translate((i+.5)*celda,celda/2);
    if(tipo==='tulipán'){
      florCtx.fillStyle=oscuro;
      florCtx.beginPath();
      florCtx.moveTo(-34,-21);
      florCtx.bezierCurveTo(-14,-15,-12,-33,0,-37);
      florCtx.bezierCurveTo(12,-33,14,-15,34,-21);
      florCtx.bezierCurveTo(37,11,19,26,0,29);
      florCtx.bezierCurveTo(-19,26,-37,11,-34,-21);
      florCtx.fill();
      florCtx.fillStyle=medio;
      florCtx.beginPath();
      florCtx.moveTo(-34,-21);
      florCtx.quadraticCurveTo(-13,-27,2,-6);
      florCtx.quadraticCurveTo(18,-26,34,-21);
      florCtx.quadraticCurveTo(35,19,0,29);
      florCtx.quadraticCurveTo(-28,23,-34,-21);
      florCtx.fill();
      florCtx.fillStyle=claro;
      florCtx.beginPath();
      florCtx.moveTo(0,23);
      florCtx.quadraticCurveTo(-17,3,-13,-22);
      florCtx.quadraticCurveTo(9,-17,0,23);florCtx.fill();
    }else if(tipo==='rosa'||tipo==='peonía'){
      const n=tipo==='rosa'?5:8;
      petalos(n,22,18,16,oscuro,.2);
      petalos(n,17,18,13,medio,.6);
      petalos(n,12,14,9,claro,.25);
      petalos(n,8,11,6,medio,.75);
      petalos(n-2,5,7,3,oscuro,.4);
      petalos(3,3,4,2,claro,0);
    }else{
      const margarita=tipo==='margarita', n=margarita?11:5;
      petalos(n,23,17,margarita?6:12,oscuro,.4);
      petalos(n,23,16,margarita?5:11,medio,0);
      petalos(n,25,11,margarita?3:7,claro,0);
      punto(florCtx,0,0,margarita?11:8,margarita?'#ac643c':oscuro);
      punto(florCtx,-1,-2,margarita?8:5,margarita?'#f6c05a':'#ffe1a1');
    }
    florCtx.restore();
  });

  function flor(random,x,d){
    return {x,d,tono:Math.floor(random()*colores.length),verde:Math.floor(random()*tallos.length),
      fase:random()*giro,tamano:.75+.5*random(),inclinacion:(random()-.5)*.75,
      inicio:demorar(d)+.09*random()};
  }
  const base=Array.from({length:500},()=>flor(azarCampo,azarCampo(),azarCampo()**1.6));
  // Primera fila de flores grandes para dar profundidad, como en un campo visto de cerca.
  const frente=Array.from({length:14},(_,i)=>flor(azarCampo,(i+.2+azarCampo()*.6)/14,.86+azarCampo()*.14));
  const estrellas=Array.from({length:58},()=>[azarCampo(),azarCampo()*.36,.4+azarCampo(),azarCampo()*giro]);
  const luciernagas=Array.from({length:13},()=>[azarCampo(),.42+azarCampo()*.45,azarCampo()*giro]);
  const destello=h('canvas',{width:28,height:28});
  const luzCtx=destello.getContext('2d');
  degradado(luzCtx,14,14,14,[225,248,148],.55);
  punto(luzCtx,14,14,2.9,'#f7ffb5');
  const plantadas=[];
  let petalosSueltos=[], lejos=[], cerca=[];
  let ancho=0, alto=0, escala=1, dpr=0, cantidad=0, ligero=false;
  let hora='', minuto=-1, cielo, bruma, sombra;
  let fondoSucio=true, floresEnFondo=false, activo=false, aLaVista=false;
  let cuadro=0, anterior=null, tiempo=0;

  // Horas locales en minutos. La primera y última paleta cierran el ciclo a medianoche.
  const noche=[[13,20,48],[52,66,112],1];
  const paletas=[
    [0,...noche],[290,...noche],[380,[105,107,163],[255,170,146],0],
    [485,[96,169,217],[247,218,181],0],[660,[103,173,220],[213,235,243],0],
    [920,[103,173,220],[213,235,243],0],[1050,[119,120,181],[255,178,125],0],
    [1140,[85,73,133],[244,136,122],.2],[1240,...noche],[1440,...noche]
  ];
  function paleta(m){
    const i=paletas.findIndex(([desde])=>desde>m);
    const [a,arribaA,abajoA,nocheA]=paletas[i-1], [b,arribaB,abajoB,nocheB]=paletas[i];
    const t=suave((m-a)/(b-a));
    const mezcla=(p,q)=>p.map((v,i)=>Math.round(v+(q[i]-v)*t));
    return {arriba:mezcla(arribaA,arribaB),abajo:mezcla(abajoA,abajoB),noche:nocheA+(nocheB-nocheA)*t};
  }
  function accesibilidad(){
    lienzo.setAttribute('aria-label','Campo de '+(cantidad+plantadas.length)+' flores bajo el cielo de las '+hora);
  }
  function medir(){
    const rect=escena.getBoundingClientRect();
    const proporcion=ligero?1:Math.min(2,window.devicePixelRatio||1);
    if(!rect.width||!rect.height)return false;
    if(rect.width!==ancho||rect.height!==alto||proporcion!==dpr){
      ancho=rect.width;alto=rect.height;dpr=proporcion;
      escala=Math.min(ancho/380,alto/500);
      lienzo.width=fondo.width=Math.max(1,Math.floor(ancho*dpr));
      lienzo.height=fondo.height=Math.max(1,Math.floor(alto*dpr));
      for(const c of [ctx,paisaje])c.setTransform(lienzo.width/ancho,0,0,lienzo.height/alto,0,0);
      fondoSucio=true;
    }
    return true;
  }
  function actualizar(){
    const ahora=new Date();
    const m=ahora.getHours()*60+ahora.getMinutes();
    if(m!==minuto){
      minuto=m;cielo=paleta(m);
      hora=[ahora.getHours(),ahora.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':');
      reloj.textContent=hora;
      reloj.dateTime=hora;
      fondoSucio=true;
    }
    ligero=document.documentElement.classList.contains('lite');
    const total=Math.min(base.length,120+6*Math.max(0,monthsAt(MXD())));
    const visible=ligero?Math.ceil(total/2):total;
    if(cantidad!==visible){
      cantidad=visible;
      const ordenadas=[...base.slice(0,cantidad),...(ligero?frente.slice(0,7):frente)].sort((a,b)=>a.d-b.d);
      lejos=ordenadas.filter(f=>f.d<corte);
      cerca=ordenadas.filter(f=>f.d>=corte);
      conteo.textContent=cantidad+' flores por nuestros meses juntos';
      fondoSucio=true;
    }
    accesibilidad();
  }
  function degradado(c,x,y,r,color,a){
    const brillo=c.createRadialGradient(x,y,0,x,y,r);
    brillo.addColorStop(0,rgb(color,a));brillo.addColorStop(1,rgb(color,0));
    c.fillStyle=brillo;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function dibujarFondo(fijas){
    const y=alto*horizonte;
    const cieloGrad=paisaje.createLinearGradient(0,0,0,y);
    cieloGrad.addColorStop(0,rgb(cielo.arriba));cieloGrad.addColorStop(1,rgb(cielo.abajo));
    paisaje.fillStyle=cieloGrad;paisaje.fillRect(0,0,ancho,alto);
    degradado(paisaje,ancho*.38,y,ancho*.61,cielo.abajo,.63);
    if(cielo.noche){
      const x=ancho*.79, lunaY=alto*.24, r=19*escala;
      paisaje.globalAlpha=cielo.noche;
      degradado(paisaje,x,lunaY,r*3,[247,221,171],.18);
      paisaje.fillStyle='#ffe9bf';
      paisaje.beginPath();paisaje.arc(x,lunaY,r,.82,4.95);
      paisaje.bezierCurveTo(x-r*.44,lunaY-r*.40,x-r*.34,lunaY+r*.58,
        x+Math.cos(.82)*r,lunaY+Math.sin(.82)*r);
      paisaje.fill();
      paisaje.globalAlpha=1;
    }
    const campo=paisaje.createLinearGradient(0,y,0,alto);
    campo.addColorStop(0,'#788d72');campo.addColorStop(.45,'#4d7455');campo.addColorStop(1,'#203f34');
    paisaje.fillStyle=campo;
    paisaje.beginPath();paisaje.moveTo(0,y+5);
    paisaje.bezierCurveTo(ancho*.16,y-22,ancho*.39,y+12,ancho*.58,y+1);
    paisaje.quadraticCurveTo(ancho*.81,y-22,ancho,y+4);
    paisaje.lineTo(ancho,alto);paisaje.lineTo(0,alto);paisaje.fill();

    // El pastizal y los helechos forman parte del fondo fijo.
    const random=azar(1412), verdes=['#355d47','#638559','#85a16c','#426e50'];
    for(let i=0;i<(ligero?160:320);i++){
      const d=random()**1.6, x=random()*ancho, suelo=alto*(horizonte+.6*d);
      const l=(2+13*d)*(1+random())*escala, lado=random()<.5?-1:1;
      paisaje.fillStyle=verdes[i%verdes.length];
      paisaje.beginPath();paisaje.moveTo(x,suelo);
      paisaje.quadraticCurveTo(x,suelo-l*.65,x+lado*l*.5,suelo-l);
      paisaje.quadraticCurveTo(x+lado*l*.18,suelo-l*.24,x,suelo);paisaje.fill();
    }
    for(let i=0;i<(ligero?9:18);i++){
      const x=random()*ancho, suelo=alto*(.60+.41*random()), l=alto*(.026+.096*random());
      const curva=(random()-.5)*l;
      paisaje.fillStyle=verdes[i%verdes.length];
      paisaje.beginPath();
      for(let j=0;j<7;j++){
        const t=j/7, px=x+curva*t*t, py=suelo-l*t, hoja=l*(.34-.28*t);
        paisaje.moveTo(px,py);
        paisaje.quadraticCurveTo(px-hoja,py-hoja*.2,px-hoja,py-hoja*.75);
        paisaje.quadraticCurveTo(px,py-hoja*.65,px,py);
        paisaje.quadraticCurveTo(px+hoja,py-hoja*.2,px+hoja,py-hoja*.75);
        paisaje.quadraticCurveTo(px,py-hoja*.65,px,py);
      }
      paisaje.fill();
      paisaje.lineWidth=Math.max(.65,l*.025);paisaje.strokeStyle=paisaje.fillStyle;
      paisaje.beginPath();paisaje.moveTo(x,suelo);
      paisaje.quadraticCurveTo(x,suelo-l*.55,x+curva,suelo-l);paisaje.stroke();
    }

    bruma=paisaje.createLinearGradient(0,y-alto*.06,0,y+alto*.20);
    bruma.addColorStop(0,rgb(cielo.abajo,0));bruma.addColorStop(.30,rgb(cielo.abajo,.54));
    bruma.addColorStop(1,rgb(cielo.abajo,0));
    if(fijas){
      lejos.forEach(f=>dibujarFlor(paisaje,f,1,0));
      pintarBruma(paisaje);
    }
    sombra=ctx.createLinearGradient(0,alto*.23,0,alto);
    sombra.addColorStop(0,rgb([9,17,49],0));
    sombra.addColorStop(.33,rgb([9,17,49],.52*cielo.noche));
    sombra.addColorStop(1,rgb([9,17,49],.73*cielo.noche));
    floresEnFondo=fijas;fondoSucio=false;
  }
  function pintarBruma(c){
    c.fillStyle=bruma;c.fillRect(0,alto*(horizonte-.06),ancho,alto*.26);
  }
  function dibujarFlor(c,f,progreso,viento){
    if(progreso<=0)return;
    const x=f.x*ancho, d=f.d;
    const largo=(7+84*d**1.3)*f.tamano*escala;
    const y=f.toque?Math.max(alto*horizonte+5,f.y*alto+largo):alto*(horizonte+.607*d);
    const alza=suave(limitar(progreso*1.65));
    const punta=y-(f.toque?y-f.y*alto:largo)*alza;
    const r=(2.6+20*d**1.55+30*d**4)*f.tamano*escala;
    const dx=r*(viento+(f.toque?0:f.inclinacion))*alza;
    const tallo=tallos[f.verde];
    c.strokeStyle=tallo;c.lineWidth=Math.max(.65,r*.105);
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-dx*.2,(y+punta)/2,x+dx,punta);c.stroke();
    if(d>.19){
      c.fillStyle=tallo;
      c.beginPath();
      for(const lado of [-1,1]){
        const py=y-(y-punta)*(lado<0?.36:.57), px=x+dx*.12*(lado<0?1:2);
        const ala=r*lado*alza;
        c.moveTo(px,py);
        c.bezierCurveTo(px+ala*.35,py-r,px+ala*.95,py-r*.65,px+ala*1.24,py-r*.8);
        c.quadraticCurveTo(px+ala*.88,py+r*.14,px,py);
      }
      c.fill();
    }
    const apertura=suave(limitar((progreso-.26)/.74));
    const rx=r*(.19+.97*apertura)*alza, ry=r*(.55+.61*apertura)*alza;
    if(rx>.1)c.drawImage(corolas,f.tono*celda,0,celda,celda,x+dx-rx,punta-ry,rx*2,ry*2);
  }
  function luces(quieto){
    for(const [x,y,r,fase] of estrellas){
      const brillo=quieto ? .66 : .61+.32*Math.sin(tiempo*1.7+fase);
      punto(ctx,x*ancho,y*alto,r,rgb([250,241,224],brillo*cielo.noche));
    }
    if(!ligero){
      for(const [px,py,fase] of luciernagas){
        ctx.globalAlpha=(quieto ? .45 : .5+.45*Math.sin(tiempo*2.6+fase))*cielo.noche;
        const lx=px*ancho+(quieto?0:Math.sin(tiempo*.9+fase)*12);
        const ly=py*alto+(quieto?0:Math.cos(tiempo*.7+fase)*7);
        ctx.drawImage(destello,lx-7,ly-7,14,14);
      }
      ctx.globalAlpha=1;
    }
  }
  function pintar(){
    const quieto=movimiento.matches;
    const fijas=quieto||tiempo>=finalLejanas;
    if(fondoSucio||fijas!==floresEnFondo)dibujarFondo(fijas);
    ctx.drawImage(fondo,0,0,ancho,alto);
    if(!fijas){
      for(const f of lejos)dibujarFlor(ctx,f,limitar((tiempo-f.inicio)/duracion),0);
      pintarBruma(ctx);
    }
    for(const f of cerca){
      const viento=quieto?0:.3*Math.sin(tiempo*1.45+f.fase)+.1*Math.sin(tiempo*.82-f.x*4);
      dibujarFlor(ctx,f,quieto?1:limitar((tiempo-f.inicio)/duracion),viento);
    }
    for(const f of plantadas){
      const viento=quieto?0:.26*Math.sin(tiempo*1.45+f.fase);
      dibujarFlor(ctx,f,quieto?1:limitar((tiempo-f.inicio)/duracion),viento);
    }
    if(cielo.noche){
      ctx.fillStyle=sombra;ctx.fillRect(0,alto*.23,ancho,alto*.77);
      luces(quieto);
    }
    petalosSueltos=petalosSueltos.filter(p=>tiempo-p.inicio<1);
    for(const p of petalosSueltos){
      const t=tiempo-p.inicio;
      ctx.globalAlpha=(1-t)*.9;
      ctx.fillStyle=p.color;
      ctx.beginPath();
      ctx.ellipse(p.x*ancho+p.vx*t,p.y*alto+p.vy*t+56*t*t,4*(1-t),2*(1-t),p.giro+t*7,0,giro);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function animar(ahora){
    if(anterior!==null)tiempo+=Math.min(50,ahora-anterior)/1000;
    anterior=ahora;
    pintar();
    cuadro=requestAnimationFrame(animar);
  }
  /* ====== Videos ======
     Dos capas que se alternan con un fundido: al acercarse el final, la otra empieza desde 0 (repetición sin corte),
     y al cambiar de tramo del día, la otra carga el video nuevo. Sin conexión o en modo ligero queda el dibujo. */
  const videos={dia:'media/jardin-dia.mp4',atardecer:'media/jardin-atardecer.mp4',noche:'media/jardin-noche.mp4'};
  const tramo=m=>m>=330&&m<420?'atardecer':m>=420&&m<1020?'dia':m>=1020&&m<1170?'atardecer':'noche';
  let capa=0, conVideo=false, cruzando=false, videoFallo=false;
  const otra=()=>capas[1-capa];
  const usarVideo=()=>!ligero&&!videoFallo&&!movimiento.matches;
  function mostrarCapa(i){
    capa=i;cruzando=false;
    const atras=capas[1-i];
    // La capa nueva aparece encima y la de atrás sigue opaca hasta que termina el fundido.
    if(atras.classList.contains('on')){atras.classList.remove('on');atras.classList.add('atras')}
    capas[i].classList.remove('atras');capas[i].classList.add('on');
    if(!conVideo){
      conVideo=true;escena.classList.add('con-video');ponerCamara(false);
      plantar.setAttribute('aria-label','Recorrer el jardín: flechas para mirar, más y menos para avanzar; Enter suelta pétalos');
      sincronizar();
    }
    setTimeout(()=>{if(!atras.classList.contains('on')){atras.classList.remove('atras');atras.pause()}},700);
  }
  function cargar(v,src){
    const url=new URL(src,location.href).href;
    if(v.src!==url){v.src=src;v.load()}
    else v.currentTime=0;
    return v.play();
  }
  function entrar(src){
    if(!activo||!aLaVista)return;
    const v=otra(), i=1-capa;
    cruzando=true;
    cargar(v,src).then(()=>{
      // Pudo pausarse mientras arrancaba (la sección salió y volvió a la vista): se reanuda.
      if(activo&&aLaVista){mostrarCapa(i);if(v.paused)v.play().catch(()=>{})}
      else{v.pause();cruzando=false}
    })
      .catch(()=>{cruzando=false;if(v.error)alFallar()});
  }
  capas.forEach((v,i)=>{
    v.addEventListener('timeupdate',()=>{
      if(i!==capa||cruzando||!v.duration||!activo||!aLaVista||!usarVideo())return;
      if(v.duration-v.currentTime<.9)entrar(v.getAttribute('src'));
    });
    v.addEventListener('error',()=>{if(i===capa||!conVideo)alFallar()});
  });
  // Sin video (sin conexión, archivo dañado): vuelve al dibujo. Se reintenta la próxima vez que se abra.
  function alFallar(){
    videoFallo=true;cruzando=false;
    capas.forEach(v=>{v.pause();v.classList.remove('on','atras')});
    if(conVideo){conVideo=false;escena.classList.remove('con-video');plantar.setAttribute('aria-label','Plantar una flor en el jardín');fondoSucio=true;sincronizar()}
  }
  function controlarVideos(visible){
    if(!usarVideo()){
      capas.forEach(v=>{v.pause();v.classList.remove('on','atras')});
      if(conVideo){conVideo=false;escena.classList.remove('con-video');plantar.setAttribute('aria-label','Plantar una flor en el jardín');fondoSucio=true}
      return;
    }
    if(!visible){capas.forEach(v=>v.pause());return}
    const src=videos[tramo(minuto<0?0:minuto)], actual=capas[capa];
    if(conVideo&&actual.getAttribute('src')===src){
      if(actual.paused)actual.play().catch(()=>{});
    }else if(!cruzando)entrar(src);
  }
  function sincronizar(){
    const visible=activo&&aLaVista;
    controlarVideos(visible);
    escena.classList.toggle('quieta',!visible);
    escena.classList.toggle('con-pista',conVideo&&!pistaVista&&!LS.get('jardin-pista'));
    if(conVideo&&ancho)ponerCamara(false);
    if(!visible||movimiento.matches||conVideo){
      cancelAnimationFrame(cuadro);cuadro=0;anterior=null;
    }
    if(!visible||!medir()||conVideo)return;
    if(movimiento.matches){
      tiempo=Math.max(tiempo,finalFloracion);
      petalosSueltos=[];
      pintar();
    }else if(!cuadro){
      pintar();
      cuadro=requestAnimationFrame(animar);
    }
  }
  /* ====== Recorrer el jardín (solo con video) ======
     Arrastrar a los lados mira alrededor; pellizcar, la rueda del ratón o tocar dos veces avanza hacia ese punto.
     Al llegar al fondo, tocar dos veces regresa al inicio. */
  const ZMIN=1.12, ZMAX=2.6;
  const cam={x:0,y:0,z:ZMIN};
  const dedos=new Map();
  let movido=false, ultimoToque=0, ultimoX=0, ultimoY=0, pistaVista=false;
  function ponerCamara(suave){
    const mx=(cam.z-1)/2*ancho, my=(cam.z-1)/2*alto;
    cam.z=Math.min(ZMAX,Math.max(ZMIN,cam.z));
    cam.x=Math.min(mx,Math.max(-mx,cam.x));cam.y=Math.min(my,Math.max(-my,cam.y));
    vista.classList.toggle('suave',!!suave);
    vista.style.transform=`translate3d(${cam.x.toFixed(1)}px,${cam.y.toFixed(1)}px,0) scale(${cam.z.toFixed(3)})`;
  }
  // Acerca o aleja dejando fijo el punto (px, py), medido desde el centro de la escena.
  function acercar(factor,px,py){
    const z=Math.min(ZMAX,Math.max(ZMIN,cam.z*factor)), k=z/cam.z;
    cam.x=px-(px-cam.x)*k;cam.y=py-(py-cam.y)*k;cam.z=z;
  }
  function yaSupo(){
    if(!escena.classList.contains('con-pista'))return;
    escena.classList.remove('con-pista');pistaVista=true;
    if(!PV_MODE)LS.set('jardin-pista','1');
  }
  const centro=e=>{const rect=escena.getBoundingClientRect();return [e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2]};
  plantar.addEventListener('pointerdown',e=>{
    if(!conVideo)return;
    if(!dedos.size)movido=false;
    dedos.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{plantar.setPointerCapture(e.pointerId)}catch(err){}
  });
  plantar.addEventListener('pointermove',e=>{
    const antes=dedos.get(e.pointerId);
    if(!conVideo||!antes)return;
    const ahora={x:e.clientX,y:e.clientY};
    if(dedos.size===1){
      const dx=ahora.x-antes.x, dy=e.pointerType==='mouse'?ahora.y-antes.y:0;
      if(!movido&&Math.hypot(dx,dy)<2)return;
      movido=true;cam.x+=dx;cam.y+=dy;
    }else if(dedos.size===2){
      const [a,b]=[...dedos.entries()].map(([id,p])=>id===e.pointerId?ahora:p);
      const [c,d]=[...dedos.values()];
      const factor=Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,Math.hypot(c.x-d.x,c.y-d.y));
      const [px,py]=centro({clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2});
      acercar(factor,px,py);movido=true;
    }
    dedos.set(e.pointerId,ahora);
    if(movido)yaSupo();
    ponerCamara(false);
  });
  const soltar=e=>{
    if(!dedos.delete(e.pointerId))return;
    if(!dedos.size)ponerCamara(true);
  };
  plantar.addEventListener('pointerup',soltar);
  plantar.addEventListener('pointercancel',soltar);
  // Dos dedos: que el navegador no lo tome como desplazamiento y cancele el pellizco.
  plantar.addEventListener('touchmove',e=>{if(conVideo&&e.touches.length>1)e.preventDefault()},{passive:false});
  // La rueda normal sigue desplazando la página; el pellizco del trackpad (ctrl + rueda) avanza.
  plantar.addEventListener('wheel',e=>{
    if(!conVideo||!e.ctrlKey)return;
    e.preventDefault();
    const [px,py]=centro(e);
    acercar(Math.exp(-e.deltaY*.0015),px,py);yaSupo();ponerCamara(false);
  },{passive:false});

  // Teclado: flechas para mirar, + y − para avanzar o retroceder, 0 para volver al inicio.
  plantar.addEventListener('keydown',e=>{
    if(!conVideo||e.altKey||e.metaKey||e.ctrlKey)return;
    const paso=Math.max(24,ancho*.08);
    const mover={ArrowLeft:[paso,0],ArrowRight:[-paso,0],ArrowUp:[0,paso],ArrowDown:[0,-paso]}[e.key];
    if(mover){cam.x+=mover[0];cam.y+=mover[1]}
    else if(e.key==='+'||e.key==='=')acercar(1.25,0,0);
    else if(e.key==='-'||e.key==='_')acercar(1/1.25,0,0);
    else if(e.key==='0'){cam.x=cam.y=0;cam.z=ZMIN}
    else return;
    e.preventDefault();yaSupo();ponerCamara(true);
  });

  plantar.addEventListener('click',e=>{
    if(conVideo&&movido){movido=false;return}
    if(conVideo&&e.detail){
      const ahora=performance.now(), cerca=Math.hypot(e.clientX-ultimoX,e.clientY-ultimoY)<40;
      if(ahora-ultimoToque<350&&cerca){
        ultimoToque=0;yaSupo();
        if(cam.z>=ZMAX-.01){cam.x=cam.y=0;cam.z=ZMIN}
        else{const [px,py]=centro(e);acercar(1.45,px,py)}
        ponerCamara(true);
        return;
      }
      ultimoToque=ahora;ultimoX=e.clientX;ultimoY=e.clientY;
    }
    if(!activo||!medir())return;
    const rect=escena.getBoundingClientRect();
    if(conVideo){
      // Sobre el video: unos pétalos que salen de donde se tocó.
      if(movimiento.matches)return;
      const x=e.detail?e.clientX-rect.left:ancho/2, y=e.detail?e.clientY-rect.top:alto*.7;
      for(let i=0;i<9;i++){
        const p=h('span',{class:'jardin-petalo','aria-hidden':'true'});
        p.style.cssText=`left:${x}px;top:${y}px;--dx:${Math.round(120*(Math.random()-.5))}px;--dy:${Math.round(-60-90*Math.random())}px;--giro:${Math.round(360*Math.random())}deg;--tono:${['#ff8fb1','#ffd1dc','#ff6b6b','#fff3f6','#ffb37a'][i%5]}`;
        p.addEventListener('animationend',()=>p.remove(),{once:true});
        escena.append(p);
      }
      return;
    }
    const x=e.detail?limitar((e.clientX-rect.left)/ancho):.27+Math.random()*.46;
    const y=e.detail?limitar((e.clientY-rect.top)/alto):.67+Math.random()*.17;
    const d=limitar((y-horizonte)/.6,.25,1);
    const f={...flor(Math.random,x,d),y,toque:true,inicio:tiempo-(movimiento.matches?duracion:0)};
    plantadas.push(f);
    if(!movimiento.matches){
      for(let i=0;i<8;i++){
        petalosSueltos.push({x,y,inicio:tiempo,vx:70*(Math.random()-.5),vy:-25-55*Math.random(),
          color:colores[f.tono][2],giro:Math.random()*giro});
      }
    }
    accesibilidad();
    sincronizar();
  });
  const refrescar=()=>{actualizar();sincronizar()};
  const tamano=new ResizeObserver(sincronizar);
  const visibilidad=new IntersectionObserver(([entrada])=>{
    aLaVista=entrada.isIntersecting;sincronizar();
  });
  movimiento.addEventListener('change',sincronizar);
  const modo=new MutationObserver(()=>{
    if(activo&&ligero!==document.documentElement.classList.contains('lite'))refrescar();
  });

  onSectionActive('jardin',visible=>{
    activo=visible;
    if(visible){
      videoFallo=false;
      actualizar();
      tamano.observe(escena);visibilidad.observe(escena);
      modo.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    }else{
      aLaVista=false;tamano.disconnect();visibilidad.disconnect();modo.disconnect();
    }
    sincronizar();
  });
  sectionInterval('jardin',refrescar,5000);
});
