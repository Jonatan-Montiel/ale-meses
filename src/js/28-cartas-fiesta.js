/* ====== Cartas especiales: tienen color y se abren a pantalla completa ======
   Quien la escribe elige color y animación («esp»:{c,a}). Las de Navidad y Año Nuevo lo son solas:
   Navidad: nieva y hay un regalo; al tocarlo se suelta el moño y sale la carta.
   Año Nuevo: cuenta regresiva, el año en grande y fuegos artificiales.
   Nochebuena (por su título): regalo con nieve, la foto elegida (o la de portada) y fuegos; ver 43-nochebuena.js. */
const FIESTA_COLORES={rojo:'Rojo',rosa:'Rosa',morado:'Morado',noche:'Azul noche',verde:'Verde',dorado:'Dorado'};
const FIESTA_ANIMACIONES={corazones:'Regalo con corazones',nieve:'Regalo con nieve',fuegos:'Cuenta regresiva y fuegos artificiales'};
// Las reconoce por su fecha o, si no tienen, por su título («sea Navidad», «empiece el año nuevo»).
const esNochebuena=x=>/nochebuena/.test(normalizarCuando(x.w).replace('noche buena','nochebuena'));
const temaCarta=x=>esNochebuena(x)?'nochebuena':({'12-25':'navidad','01-01':'anio'})[fechaValida(x.f)?x.f.slice(5):'']
  ||({'12-25':'navidad','01-01':'anio'})[cartaBiblioteca(x.w)?.abre]||'';
// En la lista no se repite «Ábrela cuando…»; las de un día fijo dicen solo cuál: «sea Navidad» → «Navidad».
function motivoCarta(x){
  const w=String(x.w).trim(), t=fechaValida(x.f)||temaCarta(x)?w.replace(/^(?:sea|llegue|empiece)\s+(?:(?:el|la)\s+)?(?=\S)/i,''):w;
  return t.charAt(0).toLocaleUpperCase('es-MX')+t.slice(1);
}
function estiloCarta(x){
  const tema=temaCarta(x), {c,a,foto}=x.esp||{}, elegida=Object.hasOwn(FIESTA_COLORES,c||'');
  if(!tema&&!elegida)return null;
  return {tema,foto,sola:!elegida&&tema!=='nochebuena',color:elegida?c:tema==='anio'?'noche':tema==='nochebuena'?'morado':'rojo',
    anim:elegida&&Object.hasOwn(FIESTA_ANIMACIONES,a||'')?a:tema==='anio'?'fuegos':tema?'nieve':'corazones'};
}
const claseFiesta=e=>e?` de-fiesta fc-${e.color} ${e.anim==='fuegos'?'con-luces':''}${e.tema?' de-'+e.tema:''}`:'';
const anioCarta=(x,hoy=MXD())=>fechaValida(x.f)&&x.f.endsWith('-01-01')?+x.f.slice(0,4):hoy.getFullYear()+(hoy.getMonth()===11?1:0);
const CARTA_FIESTA=(()=>{
  const REGALO=`<svg viewBox="0 0 200 210" width="200" height="210" aria-hidden="true">
    <g class="rg-caja"><rect x="26" y="96" width="148" height="104" rx="8"/><rect class="rg-cinta" x="88" y="96" width="24" height="104"/></g>
    <g class="rg-tapa"><rect x="16" y="70" width="168" height="34" rx="7"/><rect class="rg-cinta" x="88" y="70" width="24" height="34"/></g>
    <g class="rg-mono"><path d="M98 70C62 74 38 58 46 38C54 20 88 34 98 70Z"/><path d="M102 70C138 74 162 58 154 38C146 20 112 34 102 70Z"/><path d="M94 68L70 104L84 101L90 114L102 72ZM106 68L130 104L116 101L110 114L98 72Z"/><rect x="89" y="58" width="22" height="20" rx="7"/></g>
  </svg>`;
  const d=h('dialog',{id:'cartaFiesta',class:'fiesta','aria-labelledby':'fiestaTitulo'});
  const lienzo=h('canvas',{'aria-hidden':'true'}), escena=h('div',{class:'fiesta-escena'});
  const cerrar=h('button',{type:'button',class:'fiesta-x','aria-label':'Cerrar',html:icoSVG('x',20),onclick:()=>d.close()});
  d.append(lienzo,escena,cerrar);
  document.body.append(d);
  NAV_HISTORY.watchDialog(d);
  const quieto=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let turno=0, cielo=null;

  /* Nieve, chispas y cohetes en un solo lienzo. Se detiene al cerrar. */
  function iniciarCielo(tipo){
    const ctx=lienzo.getContext('2d'), r=Math.min(2,devicePixelRatio||1), poco=window.LITE;
    const color=n=>getComputedStyle(d).getPropertyValue(n).trim();
    const blanco=color('--blanco'), luces=['--fiesta-oro','--aro-rosa','--aro-claro','--fiesta-azul'].map(color);
    const an=lienzo.clientWidth, al=lienzo.clientHeight, azar=(a,b)=>a+Math.random()*(b-a);
    lienzo.width=an*r;lienzo.height=al*r;ctx.setTransform(r,0,0,r,0,0);
    const corazones=tipo==='corazones', copos=tipo==='nieve'||corazones?Array.from({length:(poco?45:110)/(corazones?3:1)},()=>({x:azar(0,an),y:azar(0,al),t:azar(1,3.4),f:azar(0,6.3)})):[];
    let chispas=[], cohetes=[], id=0, antes=performance.now(), sigue=0, fuegos=false;
    function estallar(x,y,n,fuerza,tonos=luces){
      const tono=tonos[Math.floor(azar(0,tonos.length))];
      for(let i=0;i<(poco?n/2:n);i++){
        const a=azar(0,6.283), v=fuerza*Math.sqrt(Math.random());
        chispas.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vida:1,gasto:azar(.45,.9),c:Math.random()<.2?blanco:tono,t:azar(1.2,2.6)});
      }
    }
    function pintar(ahora){
      const s=Math.min(.05,(ahora-antes)/1000);antes=ahora;
      ctx.clearRect(0,0,an,al);
      ctx.fillStyle=blanco;
      for(const c of copos){
        c.y+=c.t*17*s*(corazones?-1:1);c.x+=Math.sin(ahora/1400+c.f)*c.t*5*s;
        if(c.y>al+4){c.y=-4;c.x=azar(0,an)}
        if(c.y<-20){c.y=al+20;c.x=azar(0,an)}
        ctx.globalAlpha=.25+c.t*.18;ctx.beginPath();
        if(corazones){
          const m=c.t*3.6;ctx.fillStyle=luces[c.f>3?1:2];
          ctx.moveTo(c.x,c.y+m);ctx.bezierCurveTo(c.x-m*1.9,c.y-m*.3,c.x-m*.8,c.y-m*1.5,c.x,c.y-m*.5);
          ctx.bezierCurveTo(c.x+m*.8,c.y-m*1.5,c.x+m*1.9,c.y-m*.3,c.x,c.y+m);
        }else ctx.arc(c.x,c.y,c.t,0,6.283);
        ctx.fill();
      }
      if(fuegos&&ahora>sigue){
        sigue=ahora+azar(poco?900:450,poco?1700:1100);
        cohetes.push({x:azar(an*.12,an*.88),y:al,meta:azar(al*.1,al*.42),c:luces[Math.floor(azar(0,4))]});
      }
      cohetes=cohetes.filter(c=>{
        c.y-=al*.95*s;
        ctx.globalAlpha=.9;ctx.fillStyle=c.c;ctx.fillRect(c.x-1,c.y,2,16);
        if(c.y>c.meta)return true;
        estallar(c.x,c.y,80,azar(130,210),[c.c]);
      });
      chispas=chispas.filter(p=>{
        p.vida-=p.gasto*s;if(p.vida<=0)return false;
        p.vx*=1-1.3*s;p.vy=p.vy*(1-1.3*s)+70*s;p.x+=p.vx*s;p.y+=p.vy*s;
        ctx.globalAlpha=p.vida;ctx.strokeStyle=p.c;ctx.lineWidth=p.t;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.05,p.y-p.vy*.05);ctx.stroke();
        return true;
      });
      ctx.globalAlpha=1;
      if(!quieto())id=requestAnimationFrame(pintar);
    }
    pintar(antes);
    return {estallar,fuegos(){fuegos=true},parar(){cancelAnimationFrame(id);ctx.clearRect(0,0,an,al)}};
  }

  // «close» llega después de cerrar: si ya se abrió otra vez, no debe borrar la escena nueva.
  d.addEventListener('close',()=>{if(d.open)return;turno++;cielo?.parar();cielo=null;escena.replaceChildren()});

  /* alMostrar() marca la carta como abierta y devuelve su papel; solo corre si la apertura llega al final. */
  function abrir({tema,sola,color,anim,para,foto},anio,alMostrar){
    if(d.open)return;
    const yo=++turno, vigente=()=>yo===turno&&d.open;
    const espera=ms=>new Promise(r=>setTimeout(r,quieto()?0:ms));
    const vibra=p=>{try{navigator.vibrate?.(p)}catch(e){}};
    d.className='fiesta fc-'+color+(sola?' sola':'')+(tema==='nochebuena'?' de-nochebuena':'');d.dataset.anim=anim;delete d.dataset.paso;
    const regalo=anim!=='fuegos', nuevo=tema==='anio';
    const nombre=tema==='navidad'?'Feliz Navidad':tema==='nochebuena'?'Feliz Nochebuena, '+para:nuevo?'Feliz '+anio:'Una carta para ti';
    const titulo=h('h2',{id:'fiestaTitulo'},nombre);
    const boton=h('button',{type:'button',class:'fiesta-abrir',html:regalo?REGALO:`<span class="fiesta-num" aria-hidden="true">${nuevo?'11:59':'3, 2, 1'}</span>`},
      h('span',null,regalo?'Toca el regalo para abrirlo':'Toca para empezar la cuenta regresiva'));
    escena.replaceChildren(...(regalo?[titulo,boton]:[boton]));
    if(!regalo)d.setAttribute('aria-label',nombre);else d.removeAttribute('aria-label');
    d.showModal();
    cielo?.parar();
    cielo=iniciarCielo(anim);
    boton.focus({preventScroll:true});
    function mostrar(){
      const papel=alMostrar();
      const carta=h('div',{class:'fiesta-carta',tabindex:-1});
      carta.innerHTML=papel;
      if(tema==='nochebuena'){
        // La foto que eligió quien la escribe o, si no hay, la de portada, como instantánea.
        const src=/^data:image\/jpeg;base64,/.test(foto||'')?foto:document.querySelector('#inicio .portada-foto.lista img')?.src;
        carta.firstElementChild.classList.add('carta-nochebuena');
        if(src)carta.firstElementChild.prepend(h('figure',null,h('img',{alt:'Nuestra foto',src})));
      }
      d.dataset.paso='carta';
      escena.replaceChildren(titulo,carta);
      if(tema==='nochebuena')cielo?.fuegos();
      carta.focus({preventScroll:true});
    }
    boton.onclick=async()=>{
      boton.onclick=null;boton.classList.add('abriendo');
      if(regalo){
        vibra(20);
        await espera(620);if(!vigente())return;
        const c=boton.getBoundingClientRect();
        if(!quieto())for(const n of [90,300,190,340])cielo.estallar(c.left+c.width/2,c.top+c.height*.42,60,n);
        vibra([30,40,30]);
        await espera(1000);
      }else{
        for(const n of [3,2,1]){
          if(!vigente())return;
          escena.replaceChildren(h('p',{class:'fiesta-num fiesta-cuenta',role:'status'},String(n)));
          vibra(25);
          await espera(950);
        }
        if(!vigente())return;
        escena.replaceChildren(nuevo?h('p',{class:'fiesta-num fiesta-anio',role:'status'},String(anio)):h('p',{class:'fiesta-nombre fiesta-anio',role:'status'},nombre));
        vibra([40,50,40,50,120]);
        if(!quieto()){
          const w=lienzo.clientWidth, a=lienzo.clientHeight;
          cielo.estallar(w*.5,a*.42,170,340);cielo.estallar(w*.2,a*.25,90,220);cielo.estallar(w*.82,a*.28,90,220);
          cielo.fuegos();
        }
        await espera(2300);
      }
      if(vigente())mostrar();
    };
  }
  return {abrir};
})();
