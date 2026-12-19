/* ====== Pestañas ====== */
const pendingSince=new Map();
(function(){
  const TABS=[['inicio','inicio','Inicio',['inicio','contador','hoy','aniversario','sanvalentin','cumple','cumpleyo','racha','resumen','insignias','animo','termo','sello','horoscopo','pregunta','profunda','pense','extrano','tablero','noches','undia','mapa','final']],
    ['recuerdos','recuerdos','Recuerdos',['detalles','cancion','momentos','albumes','polaroid','historia','diario','libro','luna','cielo','constelacion','arbol','sorpresas','capsula','carta','cartames','juntos','abrela','buzon','voz','botella','pizarra','escribir','razones','galleta','medidor','abrazo','tregua']],
    ['mensajes','mensajes','Chat',['chat']],
    ['juntos','juntos','Juntos',['planes','calendario','viene','promesa','lista','bingo','aprender','pelis','recetas','reto','deseos','bebes','cuentas','probable','fotoreto','elige','debo','rasca','vales','memorama','rompecabezas','adivina','ruleta','comida']],
    ['perfil',null,'Perfil',['perfil','configuracion']]];
  const nav=document.querySelector('nav.tabbar');
  const legacyTabs=new Map([['nosotros','recuerdos'],['cartas','recuerdos'],['juegos','juntos'],['planes','juntos'],['avisos','perfil']]);
  const legacyGames=new Map([['dia','juego'],['jugar','juego'],['prem','prem']]);
  // Cartas y mensajes vivían en su propia pestaña; ahora están en Recuerdos y la pestaña del avión es solo el chat.
  const legacyCartas=new Map([['leer','cartas'],['escr','cartas'],['msj','msj']]);
  const legacyGroups=t=>t==='juegos'?(legacyGames.get(curG.juegos)||'juego'):t==='planes'?(curG.planes||'pl'):t==='cartas'?(legacyCartas.get(curG.cartas)||'cartas'):null;
  TABS.forEach(([k,,,ids])=>ids.forEach(id=>{const s=document.getElementById(id);if(s)s.dataset.tab=k}));
  document.querySelectorAll('main section').forEach(s=>{if(!s.dataset.tab)s.dataset.tab='inicio'});
  {const O=(C.ocultas&&typeof C.ocultas==='object')?C.ocultas:{}, E=VIEWER()==='ella';
    const PZ={'p-frase':['#finalQ','#moreLove','#loveMsg'],'p-creditos':['#crBtn'],'p-wa':['#wa'],'p-ver':['#verBox'],'p-vernos':['#vernos'],'p-secreto':['#secret']};
    const box=el=>el&&(el.id==='crBtn'?el.parentNode:el.id==='wa'?el.closest('details'):el);
    Object.entries(O).forEach(([id,v])=>{if(!(v==='dos'||(v==='ella'&&E)))return;
      if(PZ[id])PZ[id].forEach(q=>{const e=box(document.querySelector(q));if(e)e.classList.add('oculta')});
      else{const s=document.getElementById(id);if(s)s.classList.add('oculta')}})}
  /* Si «Frase final y mensajitos», los créditos y WhatsApp están ocultos, la tarjeta de abajo de Inicio no se queda vacía */
  {const fa=document.querySelector('#final .final-actions');
   const revisa=()=>{if(!fa)return;fa.classList.toggle('vacia',!['#moreLove','#crBtn','#waActions'].some(q=>{const e=fa.querySelector(q);return e&&!e.hidden&&!e.closest('.oculta,[hidden]')}))};
   window.addEventListener('secciones-visibles',revisa);window.addEventListener('load',revisa);requestAnimationFrame(revisa)}
  const GRUPOS={inicio:[['hoy','Hoy'],['logros','Logros',['racha','resumen','insignias','mapa']]],
    recuerdos:[['rec','Recuerdos',['momentos','albumes','polaroid','historia','diario','libro']],['det','Detalles',['detalles','cancion']],['esp','Especiales',['luna','cielo','constelacion','arbol','sorpresas','capsula']],
      ['cartas','Cartas',['carta','cartames','juntos','abrela','escribir','razones','galleta','medidor','botella','pizarra']],['msj','Mensajes',['buzon','voz','tregua','abrazo']]],
    mensajes:[['chat','Chat',['chat']]],
    juntos:[['pl','Planes',['planes','calendario','viene','promesa','lista','bingo']],['ideas','Ideas',['aprender','pelis','recetas','reto','deseos']],['compartido','Compartido',['bebes','cuentas']],
      ['juego','Juegos',['probable','fotoreto','elige','memorama','rompecabezas','adivina','ruleta','comida']],['prem','Premios',['rasca','vales','debo']]]};
  const isOff=s=>s.hidden||s.classList.contains('oculta')||s.classList.contains('fuera');
  /* Con pocas secciones sin ocultar, cada pestaña las junta en menos subpestañas; con más, vuelve a las de siempre. */
  const JUNTAS={recuerdos:{max:5,de:()=>[['rec','Recuerdos',['rec','det','esp','cartas','msj']]]},
    juntos:{max:12,de:activas=>[['pl','Planes',['pl','ideas']],
      ['juego',activas.some(id=>['probable','fotoreto','memorama','rompecabezas','adivina'].includes(id))?'Juegos':'Decidir',['juego']],
      ['compartido','Nuestro',['compartido','prem']]]}};
  const GRP={};
  function agrupar(){
    const todas=[...document.querySelectorAll('main section')];
    for(const [t,amplios] of Object.entries(GRUPOS)){
      const secs=todas.filter(s=>s.dataset.tab===t), activas=secs.filter(s=>!s.classList.contains('oculta')).map(s=>s.id);
      const juntas=JUNTAS[t]&&activas.length<=JUNTAS[t].max?JUNTAS[t].de(activas):null;
      GRP[t]=juntas||amplios;
      const def=amplios.find(g=>!g[2])||amplios[0];
      for(const s of secs){
        const amplio=(amplios.find(g=>g[2]?.includes(s.id))||def)[0];
        const grupo=juntas?juntas.find(g=>g[2].includes(amplio))[0]:amplio;
        if(s.dataset.grp!==grupo)s.dataset.grp=grupo;
      }
    }
  }
  agrupar();
  const curG={}; try{Object.assign(curG,JSON.parse(sessionStorage.getItem('grp')||'{}'))}catch(e){}
  const saveG=()=>{if(PV_MODE)return;try{sessionStorage.setItem('grp',JSON.stringify(curG))}catch(e){}};
  const gVis=(t,k)=>[...document.querySelectorAll('main section')].some(s=>s.dataset.tab===t&&s.dataset.grp===k&&!isOff(s));
  const gOf=t=>{const gs=GRP[t];if(!gs)return null;const k=(gs.find(g=>g[0]===curG[t])||(gs!==GRUPOS[t]&&gs.find(g=>g[2].includes(curG[t])))||[])[0];if(k&&gVis(t,k))return k;const v=gs.find(g=>gVis(t,g[0]));return (v||gs[0])[0]};
  const avisosPagina=document.getElementById('avisosPagina');
  const subBar=document.createElement('div'); subBar.className='subtabs'; avisosPagina.after(subBar);
  // Al reunir ambas subpestañas se mantiene primero el bloque de diarios.
  const juegos=GRUPOS.juntos.find(([k])=>k==='juego')[2].map(id=>document.getElementById(id)).filter(Boolean);
  for(let i=1;i<juegos.length;i++)juegos[i-1].after(juegos[i]);
  // Con los planes e ideas juntos, el calendario va enseguida de los planes.
  document.getElementById('planes').after(document.getElementById('calendario'));

  const topActions=document.querySelector('.top-actions');
  const agregar=document.getElementById('navAgregar');
  const perfilNombre=document.getElementById('perfilNombre'), perfilAvatar=document.getElementById('perfilAvatar');
  const perfilNumeros=document.getElementById('perfilNumeros'), perfilFotos=document.getElementById('perfilFotos');
  const nombreActual=()=>VIEWER()==='yo'?C.yo:C.ella;
  const inicial=()=>Array.from(String(nombreActual()??'').trim())[0]?.toLocaleUpperCase('es-MX')||'';
  topActions.hidden=false;
  agregar.hidden=PV_MODE;
  agregar.innerHTML=icoSVG('agregar',24);
  // En el perfil, «+» arriba a la izquierda como en Instagram; abre el mismo menú.
  const perfilAgregar=document.getElementById('perfilAgregar');
  perfilAgregar.hidden=PV_MODE;
  perfilAgregar.innerHTML=icoSVG('agregar',24);
  perfilAgregar.onclick=()=>agregar.click();

  function menu(id, opciones){
    const dialog=document.getElementById(id);
    dialog.querySelector('.nav-menu-list').replaceChildren(...opciones.map(([label,action,icon])=>
      h('button',{type:'button',onclick:()=>{NAV_HISTORY.close(id,true);dialog.close();action()}},
        icon?h('span',{class:'nav-menu-icon',html:icoSVG(icon,20)}):null,h('span',null,label))),
      h('button',{type:'button',class:'nav-menu-cerrar',onclick:()=>dialog.close()},'Cerrar'));
    dialog.showModal();
  }
  document.querySelectorAll('.nav-menu').forEach(dialog=>dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }));
  NAV_HISTORY.watchDialog(document.getElementById('menuAgregar'),{restore:true});
  // Los diálogos de destino reutilizan su propio formulario.
  queueMicrotask(()=>['calEditor','cuenta-dialogo','bebe-dialogo'].forEach(id=>NAV_HISTORY.watchDialog(document.getElementById(id))));
  const enfocar=control=>control.focus({preventScroll:true});
  const opcionesAgregar=[
    // Las fotos del perfil se pueden subir aunque «Nuestros momentos» esté oculta.
    ['Subir foto o video','momentos','#carAdd',null,()=>!PV_MODE&&!document.getElementById('carAdd')?.hidden,'cuadricula'],
    ['Plan','planes','#kbIn',enfocar,null,'check'],
    ['Evento al calendario','calendario','#calAgenda[aria-pressed="false"],.cal-agenda-add',control=>{
      control.click();
      if(control.id==='calAgenda')controlAgregar('calendario','.cal-agenda-add')?.click();
    },null,'planes'],
    ['Mensaje en el chat','chat','.ch-compose textarea',enfocar,null,'mensajes'],
    ['Cuenta','cuentas','#cuentaAgregar',null,null,'plus'],
    ['Nombre de bebé','bebes','#bebeAgregar',null,null,'nosotros']
  ];
  function controlAgregar(id,selector){
    const sec=document.getElementById(id), control=sec?.querySelector(selector);
    if(!control||isOff(sec)||control.matches(':disabled,[readonly],[aria-disabled="true"]')||
      control.closest('[hidden]:not(.chat-conversation),[inert],.oculta,.fuera'))return null;
    // La subpestaña inactiva oculta la sección, aunque sus controles estén disponibles al navegar.
    const hiddenChat=control.closest('.chat-conversation[hidden]');
    const offTab=sec.classList.contains('tab-off')||hiddenChat;
    for(let el=control;el;el=el.parentElement){
      if(el===hiddenChat)continue;
      const style=getComputedStyle(el);
      if(style.display==='none'||el.style.visibility==='hidden'||el.style.visibility==='collapse'||
        (!offTab&&style.visibility!=='visible'))return null;
      if(el===sec)break;
    }
    return control;
  }
  agregar.onclick=()=>{
    if(PV_MODE)return;
    const disponibles=opcionesAgregar.filter(([,id,selector,,always])=>always?always():controlAgregar(id,selector));
    menu('menuAgregar',disponibles.map(([label,id,selector,action,always,icon])=>[label,()=>{
      if(always){
        if(!always())return;
        if(isOff(document.getElementById(id)))showProfile('fotos');else GOTO(id);
        document.getElementById('carFile')?.click();
        return;
      }
      if(!controlAgregar(id,selector))return;
      GOTO(id);
      const control=controlAgregar(id,selector);
      if(control){if(action)action(control);else control.click()}
    },icon]));
  };
  let perfilReady=false;
  function paintProfile(){
    if(!perfilReady)return;
    // Junto a la foto va el nombre completo; en el resto de la app sigue el nombre corto (Jon / Ale).
    perfilNombre.textContent=String(C.nombreCompleto?.[VIEWER()]||'').trim()||nombreActual();
    document.getElementById('perfilUsuario').textContent=nombreActual();
    const avatar=nav.querySelector('.tab-avatar');
    if(window.PERFIL_AVATAR){
      PERFIL_AVATAR(perfilAvatar,VIEWER());PERFIL_AVATAR(avatar,VIEWER());
    }else{perfilAvatar.textContent=inicial();avatar.textContent=inicial()}
    window.PERFIL_PAINT?.(profileView);
    // Las fotos siguen en el perfil aunque la sección «Nuestros momentos» esté oculta.
    const photos=GAL.items.filter(it=>!esVideoMomento(it));
    const counts=[];
    if(CAL.valid(C.inicio))counts.push(['Meses juntos',Math.max(0,monthsAt(MXD()))]);
    if(photos.length)counts.push(['Fotos',photos.length]);
    // El conteo se limita a las cartas compartidas cuya apertura quedó registrada.
    const abiertas=[...openedDuoLetters(),...cartasJuntos.abiertas()].filter(({id})=>{
      const sec=document.getElementById(id);return sec&&!isOff(sec);
    });
    if(abiertas.length)counts.push(['Cartas abiertas',abiertas.length]);
    perfilNumeros.replaceChildren(...counts.map(([label,count])=>h('div',null,h('dt',null,label),h('dd',null,String(count)))));
    const posts=PUBS.lista();
    const saved=profileView==='guardadas'?posts.filter(post=>PUB_GUARDADAS.has(post.id)):null;
    if(cur==='perfil'&&(profileView==='fotos'||saved))paintProfilePhotos(saved||posts);
    else perfilFotos.hidden=true;
    document.getElementById('perfilGuardadasVacio').hidden=!(cur==='perfil'&&saved&&!saved.length);
    if(cur==='perfil'&&profileView==='archivo')paintProfilePhotos(PUBS.lista('archivo'),archivoFotos);
  }
  const archivoFotos=document.getElementById('archivoFotos');
  const photoCells=new WeakMap();
  function paintProfilePhotos(posts,grid=perfilFotos){
    const previous=photoCells.get(grid);
    const archive=grid===archivoFotos;
    const focused=document.activeElement?.dataset.publicacionPerfil;
    const next=new Map();
    for(const [i,post] of posts.entries()){
      const [it]=post.media, count=post.media.length;
      const pinned=Boolean(post.record?.pin)&&!archive;
      const label='Abrir publicación '+(i+1)+', '+(count>1?count+' archivos':PUBS.mediaType(it).toLowerCase())+
        (pinned?', fijada':'');
      let cell=previous?.get(post.id);
      if(!cell||cell.coverId!==it.id||cell.src!==it.src||cell.count!==count||cell.poster!==it.portada||cell.pinned!==pinned){
        const button=h('button',{type:'button','data-foto-perfil':it.id,'data-publicacion-perfil':post.id,
          onclick:()=>PUBLICACIONES_OPEN(post.id,profileView)});
        PUBS.cover(button,post);
        if(pinned)button.append(h('span',{class:'pub-portada-iconos pub-portada-pin',html:icoSVG('chincheta',20)}));
        cell={coverId:it.id,src:it.src,count,poster:it.portada,pinned,button};
      }
      cell.button.setAttribute('aria-label',label);
      next.set(post.id,cell);
    }
    const cells=[...next.values()].map(cell=>cell.button);
    if(cells.length!==grid.children.length||cells.some((button,i)=>button!==grid.children[i])){
      grid.replaceChildren(...cells);
      if(focused)next.get(focused)?.button.focus({preventScroll:true});
    }
    grid.hidden=!cells.length;
    if(archive)document.getElementById('archivoVacio').hidden=!!cells.length;
    photoCells.set(grid,next);
  }
  window.addEventListener('viewerchange',paintProfile);
  window.addEventListener('foto-perfil',paintProfile);
  window.addEventListener('pub-guardadas',()=>{if(cur==='perfil'&&profileView==='guardadas')paintProfile()});
  window.addEventListener('unlocked',paintProfile);
  for(const event of ['indice-fotos','foto-lista','publicaciones-cambio','cartas-abiertas'])window.addEventListener(event,()=>{if(cur==='perfil')paintProfile()});
  /* Conserva el indicador de página inactiva al editar. */
  {const ina=h('button',{type:'button',class:'ina-b','aria-label':'Página inactiva para '+C.ella,html:icoSVG('pause',20),
      onclick:()=>{const d=h('div',{class:'ins-pop'},'La página está inactiva para '+C.ella+'. Actívala en Perfil › Configuración › Página inactiva y toca «Publicar cambios».');
        document.getElementById('avisosTemporales').append(d);setTimeout(()=>d.remove(),4500)}});
    topActions.querySelector('.top-right').prepend(ina);
    const pinta=()=>{ina.hidden=!document.body.classList.contains('ed-inactiva')};
    pinta();new MutationObserver(pinta).observe(document.body,{attributes:true,attributeFilter:['class']});
  }
  const zbChat=document.getElementById('zbChat');
  zbChat.innerHTML=icoSVG('zumbido',20);
  zbChat.disabled=PV_MODE;
  zbChat.onclick=()=>{if(!PV_MODE)window.ZUMBIDO?.()};
  window.ZB_PAINT?.();
  {let on=null,q=false;const sc=()=>{q=false;const v=window.scrollY>4;if(v!==on){on=v;subBar.classList.toggle('sc',v)}};window.addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(sc)}},{passive:true});requestAnimationFrame(sc)}
  const PK={botella:'botella',cartames:'cartames',dibujo:'pizarra',fotocom:'momentos',fotoreto:'fotoreto',likes:'buzon',notas:'buzon',pregunta:'pregunta',probable:'probable',resumen:'resumen',reto:'reto',voz:'voz'};
  const legacySections=new Map([['nosotros','momentos'],['cartas','carta'],['juegos','probable'],['avisos','misavisos']]);
  const sidOf=x=>legacySections.get(x.sid)||x.sid||legacySections.get(x.k)||PK[x.k]||(/^dt-/.test(x.k)?'detalles':/^pj-/.test(x.k)?(PJSEC[x.k.slice(3)]||'vales'):(!x.act&&document.getElementById(x.k))?x.k:null);
  let DOT=new Set(), activeSub=null, subFrame=0, origenSub;
  const pildoras=new Map();
  function rectPildora(barra,selector){
    const marca=pildoras.get(barra);
    return (marca?.isConnected?marca:barra.querySelector(selector))?.getBoundingClientRect();
  }
  function moverPildora(barra,destino,origen){
    pildoras.get(barra)?.remove();
    pildoras.delete(barra);
    if(!destino||!origen?.width||!puedeAnimar())return;
    const rect=destino.getBoundingClientRect();
    if(!rect.width||rect.left===origen.left&&rect.width===origen.width&&rect.top===origen.top)return;
    const zoom=destino.currentCSSZoom||parseFloat(getComputedStyle(destino.closest('main')||barra).zoom)||1;
    const marca=h('span',{class:'pildora-en-movimiento','aria-hidden':'true'});
    destino.append(marca);
    pildoras.set(barra,marca);
    const x=(origen.left-rect.left)/zoom, y=(origen.top-rect.top)/zoom;
    const vuelo=marca.animate([
      {transform:`translate(${x}px,${y}px) scale(${origen.width/rect.width},${origen.height/rect.height})`},
      {transform:'none'}
    ],{duration:185,easing:'ease-out'});
    vuelo.onfinish=()=>{
      marca.remove();
      if(pildoras.get(barra)===marca)pildoras.delete(barra);
    };
  }
  function paintSubEdges(){
    subBar.style.setProperty('--sub-fade-left',subBar.scrollLeft>1?'36px':'0px');
    subBar.style.setProperty('--sub-fade-right',subBar.scrollWidth-subBar.clientWidth-subBar.scrollLeft>1?'36px':'0px');
  }
  subBar.addEventListener('scroll',paintSubEdges,{passive:true});
  function fitSub(keepActive){
    cancelAnimationFrame(subFrame);
    subFrame=requestAnimationFrame(()=>{
      subBar.classList.remove('tight');
      subBar.classList.toggle('tight',subBar.scrollWidth>subBar.clientWidth+1);
      const destino=subBar.querySelector('.cur');
      if(keepActive){
        // Solo se mueve el carril horizontal, sin cambiar el scroll de GOTO.
        if(destino){
          const limite=subBar.getBoundingClientRect(), rect=destino.getBoundingClientRect();
          const zoom=subBar.currentCSSZoom||parseFloat(getComputedStyle(subBar.closest('main')).zoom)||1;
          const dx=rect.left<limite.left?rect.left-limite.left:Math.max(0,rect.right-limite.right);
          if(dx)subBar.scrollBy({left:dx/zoom,behavior:'instant'});
        }
        activeSub=cur+':'+gOf(cur);
      }
      if(origenSub){moverPildora(subBar,destino,origenSub);origenSub=null}
      paintSubEdges();
    });
  }
  window.addEventListener('resize',()=>fitSub(true));
  function renderSub(){
    const focused=subBar.contains(document.activeElement)?document.activeElement.dataset.grp:null;
    const selected=gOf(cur), buttons=[];
    const anteriores=new Map([...subBar.children].map(button=>[button.dataset.grp,button]));
    const actual=subBar.querySelector('.cur');
    if(actual?.dataset.grp!==selected&&puedeAnimar())origenSub=rectPildora(subBar,'.cur')||origenSub;
    for(const [key,label] of GRP[cur]||[]){
      if(!gVis(cur,key))continue;
      const active=key===selected;
      const pending=[...DOT].some(id=>{
        const sec=document.getElementById(id);
        return sec?.dataset.tab===cur&&sec.dataset.grp===key;
      });
      const button=anteriores.get(key)||h('button',{
        type:'button','data-grp':key,onclick:()=>setGrp(cur,key)
      },label);
      if(button.textContent!==label)button.textContent=label;
      button.setAttribute('aria-pressed',String(active));
      button.className=active?'cur':pending?'dot':'';
      buttons.push(button);
    }
    if(buttons.length!==subBar.children.length||buttons.some((button,i)=>button!==subBar.children[i])){
      subBar.replaceChildren(...buttons);
      if(focused)buttons.find(button=>button.dataset.grp===focused)?.focus({preventScroll:true});
    }
    subBar.classList.toggle('solo',buttons.length<2);
    fitSub(cur+':'+selected!==activeSub);
  }
  // Solo listas con un estado vacío inequívoco y el lado receptor de DUO.
  const emptyViews=[
    ...[...document.querySelectorAll('.dp-a > .pj-slot')].map(view=>[view,'.nb-empty',true]),
    ...['nbList','diList','rcList','vzList','btList','dwG'].map(id=>[document.getElementById(id),'.nb-empty,.kb-empty',false])
  ].filter(([view])=>view);
  const emptyCard=document.createElement('div');emptyCard.className='card empty-card';emptyCard.hidden=true;
  document.querySelector('main').append(emptyCard);
  let emptyKey='';
  function renderEmpty(){
    const g=gOf(cur);
    const rows=[];
    emptyViews.forEach(([view,marker,duo])=>{
      const sec=view.closest('section');
      const empty=view.firstElementChild?.matches(marker)&&view.childElementCount===1;
      if(!empty&&sec.classList.contains('empty-open'))sec.classList.remove('empty-open');
      sec.classList.toggle('is-empty',!!empty&&(!duo||sec.dataset.pane==='a'));
      if(!sec.classList.contains('is-empty')||isOff(sec)||sec.dataset.tab!==cur||(g&&sec.dataset.grp!==g))return;
      rows.push(sec);
    });
    rows.sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
    const key=rows.map(sec=>sec.id).join(',');
    if(key===emptyKey)return;
    emptyKey=key;
    emptyCard.hidden=!rows.length;
    emptyCard.replaceChildren();
    if(!rows.length)return;
    const label=document.createElement('span');label.textContent='Aún vacías:';emptyCard.append(label);
    rows.forEach(sec=>{
      const b=document.createElement('button');b.type='button';
      b.textContent=sec.querySelector(':scope>h2').textContent;
      b.setAttribute('aria-controls',sec.id);
      b.setAttribute('aria-expanded',String(sec.classList.contains('empty-open')));
      b.onclick=()=>{
        const open=sec.classList.toggle('empty-open');
        b.setAttribute('aria-expanded',String(open));
        if(open){
          sec.tabIndex=-1;sec.focus({preventScroll:true});
          sec.scrollIntoView({behavior:'smooth',block:'start'});
        }
      };
      emptyCard.append(b);
    });
  }
  const watchEmpty=new MutationObserver(renderEmpty);
  emptyViews.forEach(([view])=>{
    watchEmpty.observe(view,{childList:true});
    watchEmpty.observe(view.closest('section'),{attributes:true,attributeFilter:['hidden','data-pane','class']});
  });
  let paginaPintada, entrada=0, entradas=[];
  function animarContenido(sections,clave){
    if(clave===paginaPintada)return;
    const anterior=paginaPintada;
    paginaPintada=clave;
    cancelAnimationFrame(entrada);
    entradas.forEach(animacion=>animacion.cancel());
    entradas=[];
    if(!anterior||!puedeAnimar())return;
    entrada=requestAnimationFrame(()=>{
      if(!puedeAnimar())return;
      for(const sec of sections){
        if(!sectionActive(sec))continue;
        const rect=sec.getBoundingClientRect();
        if(!rect.height||rect.bottom<=0||rect.top>=innerHeight)continue;
        entradas.push(sec.animate([
          {transform:'translateY(7px)',opacity:.82},{transform:'none',opacity:1}
        ],{duration:150,easing:'ease-out'}));
      }
    });
  }
  function apply(){
    paintChatRoute();
    document.body.classList.toggle('perfil-on',cur==='perfil');
    document.body.classList.toggle('config-on',cur==='perfil'&&profilePage==='configuracion');
    const g=gOf(cur), sections=document.querySelectorAll('main section');
    sections.forEach(s=>s.classList.toggle('tab-off',s.dataset.tab!==cur||
      (cur==='perfil'&&s.id!==profilePage)||Boolean(g&&s.dataset.grp&&s.dataset.grp!==g)));
    sections.forEach(initVisibleSection);
    updateSectionEffects();
    renderSub();renderEmpty();
    if(cur==='perfil')paintProfile();
    animarContenido(sections,cur+':'+g+':'+(cur==='perfil'?profilePage:''));
  }
  function setGrp(t,k,keep){
    const anterior=gOf(t);
    curG[t]=k;saveG();
    if(t===cur){
      apply();
      if(gOf(t)!==anterior)registrarAperturasAle('grupo:'+t+':'+gOf(t));
      recordPage();
      if(!keep)window.scrollTo(0,0);
      window.dispatchEvent(new Event('resize'));
    }
  }
  function dots(){DOT=new Set();try{(window.PEND_VIS?PEND_VIS():PEND.all()).forEach(x=>{if(!x||!(x.n>0))return;const id=sidOf(x);if(id&&id!=='inicio'&&document.getElementById(id)&&!isOff(document.getElementById(id)))DOT.add(id)})}catch(e){}
    const tabs=new Set([...DOT].filter(id=>id!=='misavisos').map(id=>document.getElementById(id).dataset.tab));
    nav.querySelectorAll('button').forEach(b=>b.classList.toggle('dot',tabs.has(b.dataset.k)&&b.dataset.k!==cur));renderSub()}
  window.SEC_OF=sidOf; window.TABNAV={GRP:GRUPOS,grupos:()=>GRP,TABS,legacyTabs,gOf,setGrp,cur:()=>cur,dots:()=>DOT,refresh:()=>dots()};
  /* Una sola línea de contexto debajo del título. */
  {
    const FOR={hoy:'cada',cumple:'ella',racha:'ella',escribir:'ella',medidor:'ella',adivina:'ella',
      misavisos:VIEWER()==='ella'?'ella':null,cumpleyo:'yo'};
    const E=VIEWER()==='ella', other=E?C.yo:C.ella;
    const toMe='para ti, de '+other;
    const labels={cada:toMe,ella:E?toMe:'para '+C.ella+'. Así lo ve ella',
      yo:E?'para '+C.yo+'. Tú se lo dejas':toMe};
    const nb=document.getElementById('nbSub'), vz=document.getElementById('vzSub');
    if(nb)nb.textContent=`notitas entre ${other} y tú: los dos escriben y se contestan`;
    if(vz)vz.textContent=`mensajes de voz entre ${other} y tú: los dos graban y escuchan`;
    document.querySelectorAll('main section[id]').forEach(sec=>{
      const title=sec.querySelector(':scope>h2'), label=labels[FOR[sec.id]];
      if(!title||!label)return;
      let sub=sec.querySelector(':scope>.sub');
      if(!sub){sub=document.createElement('div');sub.className='sub';title.after(sub)}
      sub.textContent=[sub.textContent.trim(),label].filter(Boolean).join(' · ');
    });
  }
  let cur=null, profilePage='perfil', profileView='fotos', navStarted=false;
  let chatView=null;
  const chatSection=document.getElementById('chat');
  const route=()=>({tab:cur,group:gOf(cur),profile:cur==='perfil'?profileView:null,chat:cur==='mensajes'?chatView:null});
  function paintChatRoute(){
    const view=cur==='mensajes'?chatView:null;
    chatSection.dataset.chatView=view==='propio'?'propio':view?'importado':'bandeja';
    document.body.classList.toggle('chat-area',cur==='mensajes');
    document.body.classList.toggle('chat-detalle',!!view);
    if(view){
      const cabecera=document.getElementById(view==='propio'?'chatCabecera':'waCabecera');
      if(cabecera.nextElementSibling!==avisosPagina)cabecera.after(avisosPagina);
    }else if(subBar.previousElementSibling!==avisosPagina)subBar.before(avisosPagina);
    if(cur==='mensajes')window.CHAT_PAINT?.(view);
    else window.CHAT_SUSPEND?.();
  }
  function showChat(view,replace=false){
    if(!tabVisible('mensajes'))return setTab('inicio');
    if(cur!=='mensajes'){chatView=null;setTab('mensajes',true)}
    if(!replace&&chatView&&view&&chatView!==view){chatView=null;recordPage()}
    chatView=view||null;
    paintChatRoute();
    if(navStarted)NAV_HISTORY.page(route(),replace);
    window.scrollTo(0,0);
  }
  window.CHAT_GO=showChat;
  window.CHAT_VIEW=()=>cur==='mensajes'?chatView:null;
  function recordPage(){if(navStarted)NAV_HISTORY.page(route())}
  function showProfile(view){
    profileView=view||'fotos';
    profilePage=['fotos','recibidos','guardadas'].includes(profileView)?'perfil':'configuracion';
    if(cur!=='perfil')setTab('perfil',true);
    else{apply();recordPage()}
    // Cada pantalla de Configuración abre desde arriba, aunque la fila tocada estuviera más abajo.
    window.scrollTo({top:0,left:0,behavior:'instant'});
  }
  window.PERFIL_GO=showProfile;
  window.CONFIG_GO=view=>showProfile(view||'config');
  window.PERFIL_VIEW=()=>cur==='perfil'?profileView:null;
  function startGroup(tab,key){
    const group=legacyGroups(key);
    if(group&&gVis(tab,group))curG[tab]=group;
  }
  function paintCurrent(){
    const origen=puedeAnimar()?rectPildora(nav,'.cur .tb-icon'):null;
    nav.querySelectorAll('button[data-k]').forEach(button=>{
      const active=button.dataset.k===cur;
      button.classList.toggle('cur',active);
      if(active)button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    moverPildora(nav,nav.querySelector('.cur .tb-icon'),origen);
  }
  function setTab(k,keep){
    const tab=legacyTabs.get(k)||k;
    k=TABS.some(([key])=>key===tab)?tab:'inicio';
    if(k!=='perfil'&&!tabVisible(k))k='inicio';
    const volverAlPerfil=k==='perfil'&&!keep&&profileView!=='fotos';
    if(volverAlPerfil){profilePage='perfil';profileView='fotos'}
    if(k==='mensajes'&&!keep)chatView=null;
    if(k===cur){
      if(k==='mensajes'){paintChatRoute();recordPage()}
      if(volverAlPerfil){apply();recordPage()}
      if(!keep)window.scrollTo(0,0);
      return;
    }
    cur=k;paintCurrent();apply();recordPage();
    registrarAperturasAle('tab:'+k,gOf(k)?'grupo:'+k+':'+gOf(k):null);
    if(!PV_MODE)try{sessionStorage.setItem('tab',k)}catch(e){}
    if(!keep)window.scrollTo(0,0);
    window.dispatchEvent(new Event('resize'));
    dots();
  }
  const gestureMain=document.querySelector('main');
  const gestureControls='#momentos, .portada-encuadre, #ordenFotos, .lb-frame, #calendario, .pend-i, .pend-ov, .subtabs, .ed-panel, #chat .chat-conversation, .ch-bubble, .ch-compose, .voice-note-editor, #voz, input, textarea, select, canvas, [contenteditable], [role="slider"]';
  const gestureOverlays=overlaysCandado+', dialog[open], [aria-modal="true"], [role="dialog"].open, #hoyOv.open, .pr-sheet.open, .pend-ov.open, .ed-panel.open, .idx-ov, .an-ov, .al-ov, .al-big, .celebrate.open, .sh-ask';
  const gestureBlocked=()=>document.body.classList.contains('locked')||Boolean(window.getSelection()?.toString())||
    [...document.querySelectorAll(gestureOverlays)].some(el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
  let tabTouch=null;
  window.addEventListener('touchstart',e=>{
    tabTouch=null;
    const target=e.target;
    if(e.touches.length!==1||!gestureMain.contains(target)||target.closest(gestureControls)||gestureBlocked())return;
    for(let el=target;el&&el!==document.documentElement;el=el.parentElement){
      const style=getComputedStyle(el);
      if(style.overflowX==='scroll'||(style.overflowX==='auto'&&el.scrollWidth>el.clientWidth)||
        style.touchAction==='none'||style.touchAction==='pan-y')return;
    }
    tabTouch={finger:e.touches[0],tab:cur};
  },{passive:true,capture:true});
  window.addEventListener('touchcancel',()=>{tabTouch=null},{passive:true});
  window.addEventListener('touchend',e=>{
    const start=tabTouch;tabTouch=null;
    if(!start||start.tab!==cur||e.touches.length||e.changedTouches.length!==1||gestureBlocked())return;
    const end=e.changedTouches[0];
    if(end.identifier!==start.finger.identifier)return;
    const dx=end.clientX-start.finger.clientX, dy=end.clientY-start.finger.clientY;
    if(Math.abs(dx)<=70||Math.abs(dx)<=Math.abs(dy)*1.6)return;
    const buttons=[...nav.querySelectorAll('button[data-k]')];
    const index=buttons.findIndex(b=>b.dataset.k===cur);
    const next=index<0?null:buttons[index+(dx<0?1:-1)];
    if(next)setTab(next.dataset.k);
  },{passive:true});
  TABS.forEach(([key,icon,label])=>{
    const button=h('button',{type:'button','data-k':key,'aria-label':label,title:label,onclick:()=>setTab(key)},
      h('span',{class:'tb-icon','aria-hidden':'true'},icon?h('span',{html:icoSVG(icon,24)}):h('span',{class:'tab-avatar'},inicial())),
      h('span',{class:'tb-l'},label));
    nav.append(button);
  });
  nav.hidden=false;
  paintTabs();
  queueMicrotask(()=>{perfilReady=true;paintProfile()});
  {const secs=[...document.querySelectorAll('main section')], sig=()=>secs.map(s=>isOff(s)?1:0).join(''); let lastS=sig();
   const chk=()=>{const n=sig();if(n!==lastS){lastS=n;try{window.TABNAV.rebuild()}catch(e){}}};
   secs.forEach(s=>{try{new MutationObserver(chk).observe(s,{attributes:true,attributeFilter:['hidden','class']})}catch(e){}})}
  // Una pestaña sin ninguna sección visible (p. ej. el chat oculto) no aparece en la barra.
  function tabVisible(k){return [...document.querySelectorAll('main section')].some(s=>s.dataset.tab===k&&!isOff(s))}
  function paintTabs(){nav.querySelectorAll('button[data-k]').forEach(b=>{b.hidden=b.dataset.k!=='perfil'&&!tabVisible(b.dataset.k)});if(cur&&cur!=='perfil'&&!tabVisible(cur))setTab('inicio')}
  window.TABNAV.rebuild=()=>{agrupar();paintTabs();apply();dots();window.dispatchEvent(new Event('secciones-visibles'))};
  const orig=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(...a){try{const s=this.closest&&this.closest('main section');
    if(s&&(isOff(s)||this.closest('.oculta')||!nav.querySelector('button[data-k="'+s.dataset.tab+'"]'))){setTab('inicio');window.scrollTo(0,0);return}
    if(s){
    const tab=s.dataset.tab, group=s.dataset.grp;
    const groupChanged=group&&GRP[tab]&&gOf(tab)!==group;
    const profileChanged=tab==='perfil'&&s.id!==profilePage;
    if(profileChanged){profilePage=s.id;profileView=s.id==='perfil'?'fotos':'config'}
    if(groupChanged){curG[tab]=group;saveG()}
    if(tab&&tab!==cur)setTab(tab,true);
    else if(groupChanged||profileChanged){
      apply();recordPage();
      if(groupChanged)registrarAperturasAle('grupo:'+tab+':'+group);
    }
    if(sectionActive(s)&&s.id)registrarAperturasAle('sec:'+s.id);
    renderEmpty();
    if(s.classList.contains('is-empty')){
      s.classList.add('empty-open');
      emptyCard.querySelector(`[aria-controls="${s.id}"]`)?.setAttribute('aria-expanded','true');
    }
    if(s.classList.contains('dash-sec')&&!s.classList.contains('dash-open')&&window.DASH_OPEN)DASH_OPEN(s.id,true)}}catch(e){}return orig.apply(this,a)};
  PEND.on(dots);
  window.GOTO=id=>{
    if(id==='avisos'||id==='misavisos')return CONFIG_GO('notificaciones');
    if(id==='configuracion')return CONFIG_GO();
    if(id==='chat')return showChat('propio');
    if(id==='perfil')return showProfile('fotos');
    if(id==='parajon'){
      const p=(window.PEND_VIS?PEND_VIS():[]).find(x=>/^pj-/.test(x.k)&&x.n>0);
      if(window.DUO_GO)return DUO_GO(p?PJSEC[p.k.slice(3)]:'vales','a');
    }
    // Los IDs de secciones tienen prioridad sobre las pestañas del mismo nombre.
    const s=document.getElementById(id);
    if(s)return s.scrollIntoView({behavior:'smooth'});
    const tab=legacyTabs.get(id)||id;
    if(!TABS.some(([key])=>key===tab))return;
    if(id==='juegos'||id==='cartas'){
      const group=legacyGroups(id);
      const dest=(GRUPOS[tab].find(([key])=>key===group)||[])[2]?.map(key=>document.getElementById(key)).find(sec=>sec&&!isOff(sec));
      if(dest)return dest.scrollIntoView({behavior:'smooth'});
    }
    setTab(tab);
  };
  const hash=location.hash.slice(1);
  let legacyGo=(!PV_MODE&&new URLSearchParams(location.search).get('ir'))||
    (legacyTabs.has(hash)||document.getElementById(hash)?.matches('main section')||hash==='parajon'?hash:'');
  const after=()=>{const g=window.__goAfterUnlock||legacyGo,sh=window.__pendingShare;window.__goAfterUnlock=window.__pendingShare=null;legacyGo='';if(!g&&!sh)return;
    const ov=document.getElementById('hoyOv');if(ov&&ov.classList.contains('open'))document.getElementById('hoyBtn').click();
    setTimeout(()=>{if(sh&&window.__sharePhotos)__sharePhotos(sh);else if(g)(window.GO_ANY||GOTO)(g)},ov&&ov.classList.contains('open')?600:100)};
  window.addEventListener('unlocked',()=>setTimeout(after,900));
  const off=document.createElement('div');off.className='offline';off.setAttribute('role','status');document.getElementById('avisosTemporales').append(off);
  const net=()=>{
    const offline=navigator.onLine===false;
    off.classList.toggle('on',offline);
    off.textContent=offline?'Sin internet. Lo que mandes se envía cuando vuelva.':'';
  };net();
  window.addEventListener('online',net);window.addEventListener('offline',net);
  if(!PV_MODE){
    const pill=document.createElement('div');pill.className='sync-pill';pill.hidden=true;
    pill.setAttribute('role','status');document.body.append(pill);
    const since=pendingSince;
    const check=()=>{
      const now=Date.now(), keys=new Set();
      try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith('gg-pend:'))keys.add(k)}}catch(e){return}
      for(const k of since.keys())if(!keys.has(k))since.delete(k);
      for(const k of keys)if(!since.has(k))since.set(k,now);
      pill.hidden=navigator.onLine===false||![...since.values()].some(t=>now-t>=6000)&&!(keys.size&&!pill.hidden);
      if(!pill.hidden){
        const old=[...since.values()].some(t=>now-t>=60000);
        const label=old?'Hay cambios sin enviar':'Enviando…';
        if(pill.textContent!==label)pill.textContent=label;
      }
    };
    check();pollVisible(check,3000);
    ['online','offline','storage'].forEach(ev=>window.addEventListener(ev,check));
  }
  let start='inicio'; try{start=sessionStorage.getItem('tab')||'inicio'}catch(e){}
  curG.recuerdos??=curG.nosotros;
  const viejaCarta=legacyCartas.get(curG.mensajes);
  if(viejaCarta){if(start==='mensajes'){start='recuerdos';curG.recuerdos=viejaCarta}delete curG.mensajes}
  const target=legacyTabs.get(start)||start;
  startGroup(target,start);
  setTab(target);
  if(start==='avisos'&&!legacyGo&&!window.__goAfterUnlock&&!PV_MODE)showProfile('notificaciones');
  NAV_HISTORY.init(route(),next=>{
    if(next.tab==='mensajes'&&next.group&&legacyCartas.has(next.group))next={...next,tab:'recuerdos',group:legacyCartas.get(next.group)};
    if(next.group)curG[next.tab]=next.group;
    if(next.tab==='perfil')showProfile(next.profile);
    else if(next.tab==='mensajes'){chatView=next.chat||null;if(cur!==next.tab)setTab(next.tab,true);else paintChatRoute()}
    else if(cur===next.tab){apply();window.scrollTo(0,0)}
    else setTab(next.tab);
  });
  navStarted=true;
})();

