/* ====== Sorpresa de Nochebuena ======
   El 24 de diciembre, la carta que Jon tituló «Nochebuena» se abre sola al entrar Ale, hasta que toca el regalo.
   Después se repite desde el letrero de Inicio o desde Cartas. Sin carta no sale nada. */

/* Borrador para Jon: su historia, armada en su celular con lo que ya guardaron. Lo edita antes de guardarlo; aquí no van datos de ellos. */
function borradorNochebuena(){
  const mes=dia=>MESN[+dia.slice(5,7)-1], momentos=new Map();
  for(const {record} of window.PUBS?.lista('fotos')||[]){
    const texto=String(record?.c||'').replace(/\s+/g,' ').trim().replace(/\.$/,''), dia=record?.t?DK(MXD(record.t)):'';
    if(!texto||!dia||dia<C.inicio)continue;
    const m=dia.slice(0,7);
    if(!momentos.has(m)||texto.length>momentos.get(m).length)momentos.set(m,texto);
  }
  const lista=[...momentos].sort().slice(-9).map(([m,x])=>`En ${mes(m+'-01')}: «${x.length>140?x.slice(0,139).trimEnd()+'…':x}».`);
  if(lista.length<2)lista.length=0;
  const cancion=String(C.cancion?.titulo||'').trim();
  return [
    'Mi amor:',
    'Hoy es Nochebuena, y mientras todos esperan las doce para abrir su regalo, yo quise darte algo que no cabe en una caja: nuestra historia, contada por mí, desde el principio hasta esta noche.',
    `Todo empezó el ${SD} de ${MESN[SM-1]}. Ese día yo no sabía lo que venía. Solo sabía que contigo el tiempo se me iba más rápido, que me gustaba quién era cuando estabas cerca y que quería volver a verte. Con eso me bastó para apostarle a lo nuestro, y hasta hoy es la mejor decisión que he tomado.`,
    'Los primeros días fueron de nervios bonitos. De ver el celular a cada rato por si eras tú, de pensar dos veces lo que te iba a escribir, de quedarme con ganas de cinco minutos más cada vez que nos despedíamos. Yo intentaba disimular. Creo que no me salió muy bien.',
    'Después pasó algo que no te he contado como debería: sin darme cuenta te volviste la primera persona en la que pienso cuando algo me sale bien, y también cuando algo me sale mal. Dejaste de ser una parte de mi día y empezaste a ser con quien quiero compartirlo.',
    cancion&&`Hasta canción tenemos. Cada vez que suena «${cancion}» se me olvida lo que estaba haciendo y me voy contigo, aunque estés lejos.`,
    lista.length&&'Hace rato me puse a ver lo que hemos ido guardando aquí, y ahí estábamos los dos:\n\n'+lista.join('\n'),
    lista.length&&'Los leí despacio y pensé lo mismo con cada uno: qué suerte haber estado ahí, y qué suerte que haya sido contigo.',
    'También quiero acordarme de lo que nadie fotografía. Las pláticas que empezaron por cualquier cosa y terminaron tardísimo. Las veces que nos reímos de algo que nadie más entendería. Los días normales, sin plan, que contigo dejaron de sentirse normales. Si me preguntas en qué momento supe que esto iba en serio, fue en uno de esos.',
    'No todo ha sido perfecto, y no quiero contártelo como si lo hubiera sido. Ha habido días de cansancio, de extrañarnos y de no saber cómo decir las cosas. Pero hasta esos los guardo, porque en ellos entendí que quererte no es solo pasarla bien: es quedarme, escucharte y volver a buscarte. Gracias por hacer lo mismo conmigo. Gracias por tu paciencia en mis días difíciles y por no soltarme la mano.',
    'Por eso hice este lugar. Quería que lo nuestro tuviera una casa donde no se perdiera nada: las fotos, los planes, las tonterías y las cartas como esta. Cada vez que le agrego algo estoy pensando en ti, abriéndolo, y ojalá sonriendo.',
    `Hoy llevamos ${MW} ${MESES}. Habrá quien diga que es poco. A mí me alcanzó para conocer tu risa, para extrañarte aunque te acabara de ver y para darme cuenta de que cuando imagino lo que sigue, siempre sales tú.`,
    'Y me gusta imaginarlo. Quiero más viajes, aunque sean cortitos. Quiero cocinar contigo y que se nos queme algo. Quiero cumplir los planes que tenemos apuntados e inventar otros. Quiero verte lograr todo lo que te propongas y estar en primera fila. Y quiero que en muchas Nochebuenas volvamos a leer esta carta y nos dé risa lo poquito que llevábamos.',
    'Así que mi regalo de hoy es una promesa sencilla: voy a seguir aquí. En los días bonitos para celebrarlos, y en los otros para que no los pases sin mí.',
    'Gracias por decirme que sí, por cada uno de estos días y por dejarme quererte como te quiero.',
    'Feliz Nochebuena, mi amor. Te amo hoy, y te voy a amar en todas las que nos faltan.'
  ].filter(Boolean).join('\n\n');
}

(function(){
  if(VIEWER()==='yo'||FLOTA)return;
  const ocupado=overlaysCandado+', dialog[open], [role="dialog"].open, .pr-sheet.open, .pend-ov.open, .idx-ov, .an-ov, .celebrate.open';
  let espera, limite=0;
  function letrero(){
    const b=document.querySelector('#inicio .esp-b');
    if(b&&!b.querySelector('button'))b.replaceChildren(h('button',{type:'button',class:'esp-abrir',onclick:()=>CARTA_NOCHEBUENA()?.abrir()},b.textContent));
  }
  function intentar(){
    clearTimeout(espera);
    if(DK(MXD()).slice(5)!=='12-24'||document.hidden||document.body.classList.contains('locked'))return;
    const carta=CARTA_NOCHEBUENA();
    if(carta?.vista)return letrero();
    // La carta puede tardar en llegar; pasado un minuto ya no interrumpe.
    if(!carta||document.querySelector(ocupado)){if(Date.now()<limite)espera=setTimeout(intentar,1500);return}
    carta.abrir();
  }
  const entrar=()=>{limite=Date.now()+60e3;clearTimeout(espera);espera=setTimeout(intentar,300)};
  window.addEventListener('hoyClosed',entrar);
  window.addEventListener('unlocked',()=>{limite=Date.now()+60e3;clearTimeout(espera);espera=setTimeout(intentar,900)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)entrar()});
  window.addEventListener('cartas-abiertas',()=>{if(CARTA_NOCHEBUENA()?.vista&&DK(MXD()).slice(5)==='12-24')letrero()});
})();
