/* ====== Pestañas ====== */
const pendingSince=new Map();
// Cómo se llama para la pareja cada archivo que puede quedar por enviar.
const ARCHIVOS_ENVIO={planes:'Nuestros planes',pelis:'Pelis y series',aprender:'Cosas que aprender',canciones:'Nuestras canciones',
  fotos:'Nuestras fotos',fotocom:'Comentarios y corazones',publicaciones:'Publicaciones',probable:'¿Quién es más probable?',
  elige:'¿Quién elige hoy?',preguntas:'Pregunta del día',profunda:'Pregunta de la semana',promesas:'Nuestras promesas',extrano:'Te extraño',
  parajon:'Vales y cartas',vales:'Vales',especiales:'Fechas especiales',cuentas:'Nuestras cuentas',
  bebes:'Nombres para bebé',tregua:'Botón de tregua',lista:'Nuestra lista',apuntes:'Nuestras notas','plan-notas':'Notas y pendientes de los planes',eventos:'Nuestro calendario',juegos:'Ruleta',
  prefs:'Preferencias de avisos','priv-yo':'Mi día','priv-ella':'Mi día',ayuda:'Pedidos de ayuda',tema:'Tema'};
// Registros que la app escribe sola: se reintentan, pero no son algo que hayan hecho ellos.
const ARCHIVOS_INTERNOS=new Set(['uso','versiones','diag','actividad','tokaviso','avisos-ale','avisos','sesion-yo','sesion-ella','permiso-yo','permiso-ella']);
(function(){
  // Cada submenú reúne solo secciones relacionadas; lo que no se parece a nada va en el suyo.
  const GRP={
    recuerdos:[
      ['canciones','Canciones',['cancion'],'musica'],
      ['cartas','Cartas',['abrela','tregua'],'cartas'],
      ['fotos','Fotos',['momentos'],'galeria']
    ],
    juntos:[
      ['pl','Planes',['planes','calendario','promesa'],'planes'],
      ['listas','Listas',['pelis','aprender','lista'],'listas'],
      ['notas','Notas',['apuntes'],'editar'],
      ['juego','Decidir',['elige','ruleta','comida','probable'],'juegos'],
      ['vales','Vales',['vales'],'vales'],
      ['bebes','Bebé',['bebes'],'bebes'],
      ['cuentas','Cuentas',['cuentas'],'cuentas']
    ],
    midia:[
      ['hoy','Hoy',['mipend','mihab'],'listas'],
      ['avisos','Avisos',['mirec','mivenc'],'avisos'],
      ['gastos','Gastos',['migastos'],'dinero'],
      ['notas','Notas',['minotas'],'editar']
    ]
  };
  const seccionesDe=tab=>GRP[tab].flatMap(([, ,ids])=>ids);
  const TABS=[
    ['inicio','inicio','Inicio',['inicio','accesos','contador','cumple','cumpleyo','aniversario','sanvalentin','extrano','pregunta','profunda','presencia']],
    ['recuerdos','recuerdos','Recuerdos',seccionesDe('recuerdos')],
    ['juntos','juntos','Juntos',seccionesDe('juntos')],
    ['midia','listas','Mi día',seccionesDe('midia')],
    ['perfil',null,'Perfil',['perfil','configuracion']]
  ];
  const plantillaSorteos=document.getElementById('sorteosPlantilla');
  const intercambio=plantillaSorteos.content.firstElementChild;
  plantillaSorteos.remove();
  function montarIntercambio(){
    const mostrar=!PV_MODE&&VIEWER()==='yo';
    if(intercambio.isConnected===mostrar)return false;
    for(const ids of [GRP.juntos.find(([id])=>id==='juego')[2],TABS.find(([id])=>id==='juntos')[3]])
      ids.splice(ids.indexOf('comida')+1,mostrar?0:1,...(mostrar?['sorteos']:[]));
    if(mostrar){
      intercambio.dataset.tab='juntos';intercambio.dataset.grp='juego';
      intercambio.classList.toggle('oculta',C.ocultas?.sorteos==='dos');
      document.getElementById('comida').after(intercambio);
    }else intercambio.remove();
    return true;
  }
  montarIntercambio();
  // Solo en diciembre, con la fecha de México.
  const temporadaIntercambio=()=>intercambio.classList.toggle('fuera',MXD().getMonth()!==11);
  temporadaIntercambio();everyVis(temporadaIntercambio,60e3);
  const nav=document.querySelector('nav.tabbar');
  const legacyTabs=new Map([
    ['nosotros','recuerdos'],['cartas','recuerdos'],['juegos','juntos'],['planes','juntos'],
    ['avisos','perfil'],['chat','inicio'],['mensajes','inicio'],['logros','inicio'],
    ['rec','recuerdos'],['det','recuerdos'],['esp','recuerdos'],['msj','recuerdos'],
    ['pl','juntos'],['ideas','juntos'],['juego','juntos'],['prem','juntos'],['compartido','juntos']
  ]);
  const gruposViejos=new Map([['ideas','listas'],['rec','fotos'],['dia','juego'],['jugar','juego'],['prem','vales'],['compartido','vales'],
    ['msj','cartas'],['leer','cartas'],['escr','cartas']]);
  const grupoCanon=key=>gruposViejos.get(key)||key;
  const tabCanon=(key,group)=>key==='mensajes'&&['leer','escr','msj','cartas'].includes(group)
    ?'recuerdos':legacyTabs.get(key)||key;
  const putSections=(ids,key,field)=>ids.forEach(id=>{const s=document.getElementById(id);if(s)s.dataset[field]=key});
  TABS.forEach(([k,,,ids])=>putSections(ids,k,'tab'));
  Object.values(GRP).flat().forEach(([k,,ids])=>putSections(ids,k,'grp'));
  for(const [id,flag] of Object.entries(C.ocultas||{})){
    const sec=document.getElementById(id==='p-ver'?'verBox':id);
    if(sec?.dataset.tab!=='midia'&&(flag==='dos'||flag==='ella'&&VIEWER()==='ella'))
      sec?.classList.add('oculta');
  }
  // Los paneles personales navegan igual que las secciones comunes y quedan fuera de sus métricas.
  const pantallas='main :is(section, article.mi-dia)';
  const isOff=s=>s.hidden||s.classList.contains('oculta')||s.classList.contains('fuera');
  const curG={};try{Object.assign(curG,JSON.parse(sessionStorage.getItem('grp')||'{}'))}catch(e){}
  for(const tab in GRP)curG[tab]=grupoCanon(curG[tab]);
  const saveG=()=>{if(PV_MODE)return;try{sessionStorage.setItem('grp',JSON.stringify(curG))}catch(e){}};
  const gVis=(t,k)=>[...document.querySelectorAll(pantallas)].some(s=>s.dataset.tab===t&&s.dataset.grp===k&&!isOff(s));
  const gOf=t=>{
    const groups=GRP[t];
    if(!groups)return null;
    return gVis(t,curG[t])?curG[t]:(groups.find(([k])=>gVis(t,k))||groups[0])[0];
  };
  const subBar=document.createElement('div');subBar.className='subtabs';
  document.getElementById('avisosPagina').after(subBar);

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

  // «seguir»: la opción abre otra hoja, que ocupa el lugar del menú en el historial.
  function menu(id, opciones, seguir=true){
    const dialog=document.getElementById(id);
    dialog.querySelector('.nav-menu-list').replaceChildren(...opciones.map(([label,action,icon])=>
      h('button',{type:'button',onclick:()=>{if(seguir)NAV_HISTORY.close(id,true);dialog.close();action()}},
        icon?h('span',{class:'nav-menu-icon',html:icoSVG(icon,20)}):null,h('span',null,label))));
    if(!dialog.querySelector('.carta-x'))dialog.append(botonX(()=>dialog.close()));
    dialog.showModal();
  }
  document.querySelectorAll('.nav-menu').forEach(dialog=>dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }));
  NAV_HISTORY.watchDialog(document.getElementById('menuAgregar'),{restore:true});
  NAV_HISTORY.watchDialog(document.getElementById('menuTarjeta'));
  window.MENU_TARJETA=(titulo,opciones)=>{
    document.getElementById('tituloTarjeta').textContent=titulo;
    menu('menuTarjeta',opciones,false);
  };
  // Los diálogos de destino reutilizan su propio formulario.
  queueMicrotask(()=>['calEditor','cuenta-dialogo','bebe-dialogo'].forEach(id=>NAV_HISTORY.watchDialog(document.getElementById(id))));
  const enfocar=control=>control.focus({preventScroll:true});
  const opcionesAgregar=[
    // Las fotos del perfil se pueden subir aunque «Nuestros momentos» esté oculta.
    ['Subir foto o video','momentos','#carAdd',null,()=>!PV_MODE&&!document.getElementById('carAdd')?.hidden,'galeria'],
    ['Plan','planes','#kbIn',enfocar,null,'check'],
    ['Nota para los dos','apuntes','#apunteNuevo',null,null,'editar'],
    ['Evento al calendario','calendario','#calAgenda[aria-pressed="false"],.cal-agenda-add',control=>{
      control.click();
      if(control.id==='calAgenda')controlAgregar('calendario','.cal-agenda-add')?.click();
    },null,'planes'],
    ['Cuenta','cuentas','#cuentaAgregar',null,null,'cuentas'],
    ['Nombre de bebé','bebes','#bebeAgregar',null,null,'bebes'],
    ['Intercambio de regalos','sorteos','#sorteoNombre',control=>{control.closest('details').open=true;enfocar(control)},null,'juegos'],
    ['Pendiente','mipend','#mipendNuevo',enfocar,null,'check'],
    ['Hábito','mihab','.mi-dia-agregar',null,null,'listas'],
    ['Recordatorio','mirec','.mi-dia-agregar',null,null,'avisos'],
    ['Vencimiento','mivenc','.mi-dia-agregar',null,null,'planes'],
    ['Gasto','migastos','.mi-dia-agregar',null,null,'dinero'],
    ['Nota','minotas','.mi-dia-agregar',null,null,'editar']
  ];
  function controlAgregar(id,selector){
    const sec=document.getElementById(id), control=sec?.querySelector(selector);
    if(!control||isOff(sec)||control.matches(':disabled,[readonly],[aria-disabled="true"]')||
      control.closest('[hidden],[inert],.oculta,.fuera'))return null;
    // La subpestaña inactiva oculta la sección, aunque sus controles estén disponibles al navegar.
    const offTab=sec.classList.contains('tab-off');
    for(let el=control;el;el=el.parentElement){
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
    const abiertas=openedDuoLetters().filter(({id})=>{
      const sec=document.getElementById(id);return sec&&!isOff(sec);
    });
    if(abiertas.length)counts.push(['Cartas abiertas',abiertas.length]);
    perfilNumeros.replaceChildren(...counts.map(([label,count])=>h('div',null,h('dt',null,label),h('dd',null,String(count)))));
    const posts=PUBS.lista();
    const saved=profileView==='guardadas'?posts.filter(post=>PUB_GUARDADAS.has(post.id)):null;
    // Lo decide Jon y vale para los dos celulares.
    const jon=!PV_MODE&&VIEWER()==='yo', ocultas=ELLA_PREF.fotosOcultas(), conFotos=cur==='perfil'&&(profileView==='fotos'||!!saved);
    perfilOcultar.hidden=!jon||!posts.length;
    perfilOcultar.textContent=ocultas?'Mostrar fotos':'Ocultar fotos';
    if(conFotos&&!ocultas)paintProfilePhotos(saved||posts);
    else perfilFotos.hidden=true;
    document.querySelector('#perfilFotosOcultas p').textContent=jon?C.ella+' tampoco las ve. Toca «Mostrar fotos» cuando quieras.':'Por ahora no se muestran en el perfil.';
    document.getElementById('perfilFotosOcultas').hidden=!(conFotos&&ocultas&&(saved||posts).length);
    document.getElementById('perfilGuardadasVacio').hidden=!(cur==='perfil'&&saved&&!saved.length);
    if(cur==='perfil'&&profileView==='archivo')paintProfilePhotos(PUBS.lista('archivo'),archivoFotos);
  }
  const perfilOcultar=document.getElementById('perfilOcultar');
  perfilOcultar.onclick=()=>{
    const ocultar=!ELLA_PREF.fotosOcultas();
    ELLA_PREF.ocultarFotos(ocultar);
    appToast(ocultar?'Fotos ocultas para los dos':'Fotos visibles para los dos');
  };
  ELLA_PREF.on(()=>{if(cur==='perfil')paintProfile()});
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
  {let on=null,q=false;const sc=()=>{q=false;const v=window.scrollY>4;if(v!==on){on=v;subBar.classList.toggle('sc',v)}};window.addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(sc)}},{passive:true});requestAnimationFrame(sc)}
  const PK={fotocom:'momentos',pregunta:'pregunta',probable:'probable'};
  const sidOf=x=>x.sid||PK[x.k]||(/^pj-/.test(x.k)?PJSEC[x.k.slice(3)]:(!x.act&&document.getElementById(x.k))?x.k:null);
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
    for(const [key,label,,icono] of GRP[cur]||[]){
      if(!gVis(cur,key))continue;
      const active=key===selected;
      const pending=[...DOT].some(id=>{
        const sec=document.getElementById(id);
        return sec?.dataset.tab===cur&&sec.dataset.grp===key;
      });
      const button=anteriores.get(key)||h('button',{
        type:'button','data-grp':key,onclick:()=>setGrp(cur,key)
      },h('span',{class:'sub-ico','aria-hidden':'true',html:icoSVG(icono,20)}),h('span',null,label));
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
    ...[...document.querySelectorAll('.dp-a > .pj-slot')].map(view=>[view,'.nb-empty',true])
  ];
  const emptyCard=document.createElement('div');emptyCard.className='card empty-card';emptyCard.hidden=true;
  document.querySelector('main').append(emptyCard);
  let emptyKey='';
  function renderEmpty(){
    const g=gOf(cur);
    let rows=[];
    emptyViews.forEach(([view,marker,duo])=>{
      const sec=view.closest('section');
      const empty=view.firstElementChild?.matches(marker)&&view.childElementCount===1;
      if(!empty&&sec.classList.contains('empty-open'))sec.classList.remove('empty-open');
      sec.classList.toggle('is-empty',!!empty&&(!duo||sec.dataset.pane==='a'));
      if(!sec.classList.contains('is-empty')||isOff(sec)||sec.dataset.tab!==cur||(g&&sec.dataset.grp!==g))return;
      rows.push(sec);
    });
    // toggle(…, true) no toca la clase si ya está: add() avisaría al observador sin fin.
    // Si no hay nada más en la pantalla, las vacías se ven directo; si ya están abiertas, no se repiten.
    const aLaVista=[...document.querySelectorAll(pantallas)].filter(sec=>sec.dataset.tab===cur&&!isOff(sec)&&(!g||sec.dataset.grp===g));
    if(aLaVista.every(sec=>rows.includes(sec)))rows.forEach(sec=>sec.classList.toggle('empty-open',true));
    rows=rows.filter(sec=>!sec.classList.contains('empty-open'));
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
      b.onclick=()=>{
        sec.classList.add('empty-open');
        sec.tabIndex=-1;sec.focus({preventScroll:true});
        sec.scrollIntoView({behavior:'smooth',block:'start'});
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
    document.body.classList.toggle('perfil-on',cur==='perfil');
    document.body.classList.toggle('config-on',cur==='perfil'&&profilePage==='configuracion');
    const g=gOf(cur), sections=document.querySelectorAll(pantallas);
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
    curG[t]=grupoCanon(k);saveG();
    if(t===cur){
      apply();
      if(t!=='midia'&&gOf(t)!==anterior)registrarAperturasAle('grupo:'+t+':'+gOf(t));
      recordPage();
      if(!keep)window.scrollTo(0,0);
      window.dispatchEvent(new Event('resize'));
    }
  }
  function dots(){DOT=new Set();try{(window.PEND_VIS?PEND_VIS():PEND.all()).forEach(x=>{if(!x||!(x.n>0))return;const id=sidOf(x);if(id&&id!=='inicio'&&document.getElementById(id)&&!isOff(document.getElementById(id)))DOT.add(id)})}catch(e){}
    const tabs=new Set([...DOT].filter(id=>id!=='misavisos').map(id=>document.getElementById(id).dataset.tab));
    nav.querySelectorAll('button').forEach(b=>b.classList.toggle('dot',tabs.has(b.dataset.k)&&b.dataset.k!==cur));renderSub()}
  window.SEC_OF=sidOf; window.TABNAV={GRP,TABS,legacyTabs,grupoCanon,tabCanon,gOf,setGrp,cur:()=>cur,dots:()=>DOT,refresh:()=>dots()};
  /* Una sola línea de contexto debajo del título. */
  {
    const FOR={cumple:'ella',cumpleyo:'yo'};
    const E=VIEWER()==='ella', other=E?C.yo:C.ella;
    const toMe='para ti, de '+other;
    const labels={ella:E?toMe:'para '+C.ella+'. Así lo ve ella',yo:E?'para '+C.yo+'. Tú se lo dejas':toMe};
    document.querySelectorAll('main section[id]').forEach(sec=>{
      const title=sec.querySelector(':scope>h2'), label=labels[FOR[sec.id]];
      if(!title||!label)return;
      let sub=sec.querySelector(':scope>.sub');
      if(!sub){sub=document.createElement('div');sub.className='sub';title.after(sub)}
      sub.textContent=[sub.textContent.trim(),label].filter(Boolean).join(' · ');
    });
  }
  let cur=null, profilePage='perfil', profileView='fotos', navStarted=false;
  const route=()=>({tab:cur,group:gOf(cur),profile:cur==='perfil'?profileView:null});
  function recordPage(){if(navStarted)NAV_HISTORY.page(route())}
  function showProfile(view){
    if(view?.startsWith('duo:')&&!DUO.some(([id])=>view==='duo:'+id))return setTab('inicio');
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
  function startGroup(tab,key,stored){
    if(!GRP[tab])return;
    const group=grupoCanon(stored||(key==='juegos'?curG.juegos||'juego':key==='planes'?curG.planes||'pl':key));
    if(gVis(tab,group)){curG[tab]=group;saveG()}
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
    if(k===cur){
      if(volverAlPerfil){apply();recordPage()}
      if(!keep)window.scrollTo(0,0);
      return;
    }
    cur=k;paintCurrent();apply();recordPage();
    if(k!=='midia')registrarAperturasAle('tab:'+k,gOf(k)?'grupo:'+k+':'+gOf(k):null);
    if(!PV_MODE)try{sessionStorage.setItem('tab',k)}catch(e){}
    if(!keep)window.scrollTo(0,0);
    window.dispatchEvent(new Event('resize'));
    dots();
  }
  const gestureMain=document.querySelector('main');
  const gestureControls='#momentos, #ordenFotos, .lb-frame, #calendario, .pend-ov, .subtabs, .ed-panel, input, textarea, select, canvas, [contenteditable], [role="slider"]';
  const gestureOverlays=overlaysCandado+', dialog[open], [aria-modal="true"], [role="dialog"].open, .pr-sheet.open, .pend-ov.open, .ed-panel.open, .idx-ov, .an-ov, .celebrate.open, .sh-ask';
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
  {const secs=[...new Set([...document.querySelectorAll(pantallas),intercambio])], sig=()=>secs.map(s=>isOff(s)?1:0).join(''); let lastS=sig();
   const chk=()=>{const n=sig();if(n!==lastS){lastS=n;try{window.TABNAV.rebuild()}catch(e){}}};
   secs.forEach(s=>{try{new MutationObserver(chk).observe(s,{attributes:true,attributeFilter:['hidden','class']})}catch(e){}})}
  // Una pestaña sin ninguna sección visible no aparece en la barra.
  function tabVisible(k){return [...document.querySelectorAll(pantallas)].some(s=>s.dataset.tab===k&&!isOff(s))}
  function paintTabs(){nav.querySelectorAll('button[data-k]').forEach(b=>{b.hidden=b.dataset.k!=='perfil'&&!tabVisible(b.dataset.k)});if(cur&&cur!=='perfil'&&!tabVisible(cur))setTab('inicio')}
  window.TABNAV.rebuild=()=>{paintTabs();apply();dots();window.dispatchEvent(new Event('secciones-visibles'))};
  window.addEventListener('viewerchange',()=>{
    if(!montarIntercambio())return;
    const menu=document.getElementById('menuAgregar');
    if(menu.open)menu.close();
    menu.querySelector('.nav-menu-list').replaceChildren();
    window.TABNAV.rebuild();
  });
  const orig=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(...a){try{const s=this.closest&&this.closest(pantallas);
    if(s&&(isOff(s)||this.closest('.oculta')||!nav.querySelector('button[data-k="'+s.dataset.tab+'"]'))){setTab('inicio');window.scrollTo(0,0);return}
    if(s){
    window.RULETA_VER?.(s.id);
    const tab=s.dataset.tab, group=s.dataset.grp;
    const groupChanged=group&&GRP[tab]&&gOf(tab)!==group;
    const profileChanged=tab==='perfil'&&s.id!==profilePage;
    if(profileChanged){profilePage=s.id;profileView=s.id==='perfil'?'fotos':'config'}
    if(groupChanged){curG[tab]=group;saveG()}
    if(tab&&tab!==cur)setTab(tab,true);
    else if(groupChanged||profileChanged){
      apply();recordPage();
      if(tab!=='midia'&&groupChanged)registrarAperturasAle('grupo:'+tab+':'+group);
    }
    if(tab!=='midia'&&sectionActive(s)&&s.id)registrarAperturasAle('sec:'+s.id);
    renderEmpty();
    if(s.classList.contains('is-empty')){s.classList.add('empty-open');renderEmpty()}
    }}catch(e){}return orig.apply(this,a)};
  PEND.on(dots);
  window.GOTO=id=>{
    if(id==='avisos'||id==='misavisos')return CONFIG_GO('notificaciones');
    if(id==='configuracion')return CONFIG_GO();
    if(id==='perfil')return showProfile('fotos');
    if(id==='parajon'){
      const p=(window.PEND_VIS?PEND_VIS():[]).find(x=>/^pj-/.test(x.k)&&x.n>0);
      if(window.DUO_GO)return DUO_GO(p?PJSEC[p.k.slice(3)]:'vales','a');
    }
    if(seccionesRetiradas.has(id)||tipoAvisoRetirado(id))return setTab('inicio');
    if(id==='presencia')return window.PR_OPEN?.();
    const section=document.getElementById(id);
    if(section)return section.scrollIntoView({behavior:'smooth'});
    const tab=tabCanon(id);
    startGroup(tab,id);
    if(tab===cur&&GRP[tab]){apply();recordPage()}
    return setTab(tab);
  };
  const hash=location.hash.slice(1).split('&').find(part=>part&&part!=='editar'&&!part.includes('='))||'';
  let legacyGo=!PV_MODE?(new URLSearchParams(location.search).get('ir')||hash):'';
  function after(){
    const go=window.__goAfterUnlock||legacyGo, share=window.__pendingShare;
    window.__goAfterUnlock=window.__pendingShare=null;legacyGo='';
    if(share&&window.__sharePhotos)__sharePhotos(share);
    else if(go)(window.GO_ANY||GOTO)(go);
  }
  window.addEventListener('unlocked',()=>setTimeout(after,900));
  const off=document.createElement('div');off.className='offline';off.setAttribute('role','status');document.getElementById('avisosTemporales').append(off);
  const net=()=>{
    const offline=navigator.onLine===false;
    off.classList.toggle('on',offline);
    off.textContent=offline?'Sin internet. Lo que mandes se envía cuando vuelva.':'';
  };net();
  window.addEventListener('online',net);window.addEventListener('offline',net);
  if(!PV_MODE){
    const pill=h('button',{type:'button',class:'sync-pill',hidden:true,onclick:()=>abrirPendientes()},
      h('span',{class:'sync-ico',html:icoSVG('nube',16)}),h('span',{role:'status'}));
    const pillText=pill.lastChild;
    document.getElementById('avisosTemporales').append(pill);
    const nombrePendiente=k=>ARCHIVOS_ENVIO[k.slice(8,-4)]||(/^perfil/.test(k.slice(8))?'Foto de perfil':'Otros cambios');
    const avisables=()=>[...since.keys()].filter(k=>!ARCHIVOS_INTERNOS.has(k.slice(8,-4)));
    const pendientes=()=>[...new Set(avisables().map(nombrePendiente))].sort((a,b)=>a.localeCompare(b,'es'));
    function abrirPendientes(){
      if(document.body.classList.contains('locked')||document.getElementById('envioPendiente'))return;
      const lista=h('ul',{class:'envio-lista'}), estado=h('p',{class:'envio-estado',role:'status'});
      const enviar=h('button',{type:'button',class:'btn small'},'Enviar ahora');
      let antes='', pedido=0;
      const pintar=()=>{
        check();
        const nombres=pendientes(), firma=nombres.join('|'), sinRed=navigator.onLine===false;
        if(firma!==antes||!lista.childElementCount){
          antes=firma;
          lista.replaceChildren(...nombres.map(n=>h('li',null,h('span',{class:'envio-punto','aria-hidden':'true'}),h('span',null,n))));
        }
        lista.hidden=!nombres.length;
        enviar.hidden=!nombres.length||sinRed;
        enviar.disabled=Date.now()-pedido<8000;
        const texto=!nombres.length?'Todo está enviado.':sinRed?'Está guardado en este celular. Se enviará cuando vuelva el internet.'
          :enviar.disabled?'Enviando…':'Está guardado en este celular. Puedes seguir usando la app mientras se envía.';
        if(estado.textContent!==texto)estado.textContent=texto;
      };
      enviar.onclick=()=>{if(document.body.classList.contains('locked'))return;pedido=Date.now();GG.enviarYa();window.dispatchEvent(new Event('online'));pintar()};
      hojaLocal('envioPendiente','Por enviar',h('div',null,estado,lista),enviar);
      pintar();
      const tic=setInterval(pintar,1000);
      lista.closest('dialog').addEventListener('close',()=>clearInterval(tic));
    }
    const since=pendingSince;
    const check=()=>{
      const now=Date.now(), keys=new Set();
      try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(esPendienteGitHub(k))keys.add(k)}}catch(e){return}
      for(const k of since.keys())if(!keys.has(k))since.delete(k);
      for(const k of keys)if(!since.has(k))since.set(k,now);
      const mios=avisables(), edades=mios.map(k=>now-since.get(k)), n=pendientes().length;
      pill.hidden=navigator.onLine===false||!edades.some(t=>t>=6000)&&!(n&&!pill.hidden);
      if(!pill.hidden){
        const label=edades.some(t=>t>=30000)?(n===1?'1 cosa por enviar':n+' cosas por enviar'):'Enviando…';
        if(pillText.textContent!==label)pillText.textContent=label;
      }
    };
    check();pollVisible(check,3000);
    ['online','offline','storage'].forEach(ev=>window.addEventListener(ev,check));
  }
  let start='inicio'; try{start=sessionStorage.getItem('tab')||'inicio'}catch(e){}
  const target=tabCanon(start,curG[start]);
  startGroup(target,start,curG[start]);
  setTab(target);
  if(start==='avisos'&&!legacyGo&&!window.__goAfterUnlock&&!PV_MODE)showProfile('notificaciones');
  NAV_HISTORY.init(route(),next=>{
    const tab=tabCanon(next.tab,next.group);
    startGroup(tab,next.tab,next.group);
    if(tab==='perfil')showProfile(next.profile);
    else if(cur===tab){apply();window.scrollTo(0,0)}
    else setTab(tab);
  });
  navStarted=true;
})();

