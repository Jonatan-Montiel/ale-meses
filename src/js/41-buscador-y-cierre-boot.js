/* ---------- Buscador de secciones, mensajes y cartas ---------- */
(function(){
  const aliases={chat:'mensajes chat platicar',vales:'vales cupones',cancion:'música canciones canción',
    momentos:'fotos galería',juntos:'cartas abrir juntos',luna:'luna fase noche',promesa:'promesas compromisos',
    pense:'pensé corazón hoy',libro:'libro año imprimir pdf',profunda:'pregunta respuestas semana',carta:'cartas',cartames:'cartas',abrela:'cartas',misavisos:'avisos campana'};
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
  const title=s=>s?.querySelector(':scope>h2')?.textContent.trim()||'';
  function excerpt(t,q){
    const at=norm(t).indexOf(q);
    if(!q||at<0)return esc(t.slice(0,80))+(t.length>80?'…':'');
    // Traduce las posiciones normalizadas al texto original, incluidos los acentos combinados.
    const offsets=[];
    let pos=0;
    for(const ch of t.match(/[^\u0300-\u036f][\u0300-\u036f]*|[\u0300-\u036f]+/gu)||[]){
      for(let j=0;j<norm(ch).length;j++)offsets.push(pos);
      pos+=ch.length;
    }
    const first=offsets[at], end=offsets[at+q.length]??t.length;
    const left=Math.max(0,first-Math.max(0,Math.floor((80-end+first)/2)));
    const right=Math.min(t.length,Math.max(end,left+80));
    return (left?'…':'')+esc(t.slice(left,first))+'<mark>'+esc(t.slice(first,end))+'</mark>'+esc(t.slice(end,right))+(right<t.length?'…':'');
  }
  function letters(){
    const now=MXD(), today=DK(now);
    const out=indexNotes().map(x=>({id:'buzon',t:x.t,a:x.a}));
    out.push(...cartasJuntos.abiertas(),...indexDuoLetters(),{id:'escribir',t:FILL(C.cartaSola)});
    if(today.slice(5)===String(C.cumple||'').slice(5))
      out.push({id:'cumple',t:FILL(C.cartaCumple),a:now.getTime()});
    if(today.slice(5)==='02-14'&&VIEWER()==='ella')
      out.push({id:'sanvalentin',t:FILL(C.cartaSanValentin),a:now.getTime()});
    return out;
  }
  function openIndex(record=true,host){
    const locked=()=>document.body.classList.contains('locked');
    if(locked())return;
    const ov=h('div',{class:'idx-ov'}), panel=h('div',{class:'idx-p',role:'dialog','aria-label':'Todas las secciones'});
    const input=h('input',{type:'search',placeholder:'Buscar secciones, mensajes o cartas…','aria-label':'Buscar secciones, mensajes o cartas'});
    const list=h('div',{class:'idx-l'});
    const lockObserver=new MutationObserver(()=>{if(locked())close()});
    function hide(){
      lockObserver.disconnect();
      ov.remove();
    }
    function close(){hide();NAV_HISTORY.close('buscador',locked())}
    if(!host)NAV_HISTORY.overlay('buscador',()=>openIndex(false),hide);
    const visible=s=>{
      if(!s||s.hidden||s.classList.contains('fuera')||s.classList.contains('oculta'))return false;
      const flag=C.ocultas?.[s.id];
      return flag!=='dos'&&(flag!=='ella'||VIEWER()!=='ella');
    };
    function select(item,e){
      if(!host){hide();NAV_HISTORY.close('buscador',true)}
      if(!locked()){registrarAcceso(e,item.id);GOTO(item.id)}
    }
    function group(name,rows,q){
      if(!rows.length)return;
      list.append(h('div',{class:'idx-g'},name));
      rows.slice(0,8).forEach(item=>{
        const button=h('button',{type:'button',onclick:e=>select(item,e)});
        if(item.label)button.append(h('span',null,item.label));
        if(item.a)button.append(h('small',null,fmtDia(item.a)));
        button.append(h(item.label?'div':'span',{html:excerpt(item.t,q)}));
        list.append(button);
      });
    }
    function draw(){
      if(locked()){if(!host)close();return}
      list.replaceChildren();
      const q=norm(clean(input.value));
      const matches=t=>norm(t).includes(q);
      const secs=[...document.querySelectorAll('main section[id]')].filter(visible).flatMap(s=>{
        const name=title(s);
        if(s.id==='cuentas')return matches(name)?[{id:s.id,t:name}]:[];
        const sub=clean(s.querySelector(':scope>.sub')?.textContent);
        if(!name||!matches(name+' '+sub+' '+(aliases[s.id]||'')))return [];
        return [{id:s.id,t:matches(name)?name:matches(sub)?name+' · '+sub:name}];
      });
      group('Secciones',secs,q);
      if(q.length>=2){
        if(visible(document.getElementById('chat'))){
          const chat=indexChat().map(x=>({id:'chat',label:x.w==='yo'?C.yo:C.ella,t:clean(x.t),a:x.a}));
          group('Chat',chat.filter(x=>matches(x.t)).sort((a,b)=>b.a-a.a),q);
        }
        const cards=letters().flatMap(x=>{
          const sec=document.getElementById(x.id), t=clean(x.t);
          return visible(sec)&&t&&matches(t)?[{...x,t,label:title(sec)}]:[];
        });
        group('Cartas',cards.sort((a,b)=>(b.a||0)-(a.a||0)),q);
      }
      if(!list.children.length)list.append(h('div',{class:'idx-g'},'No encontré nada con eso'));
    }
    input.oninput=draw;
    if(host){
      host.replaceChildren(input,list);
      draw();
      return;
    }
    input.onkeydown=e=>{if(e.key==='Escape')close()};
    ov.onclick=e=>{if(e.target===ov)close()};
    panel.append(input,list);ov.append(panel);document.body.append(ov);
    lockObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
    draw();
    if(record)NAV_HISTORY.open('buscador');
  }
  window.IDX_OPEN=()=>openIndex();
  window.IDX_CONFIG=()=>openIndex(false,document.getElementById('configBuscarSecciones'));
})();
/* ====== Novedades después de la bienvenida ====== */
(function(){
  const jon=VIEWER()==='yo';
  const NOVEDADES=[
    {v:1,items:[
      'Busca mensajes y cartas: toca la lupa de arriba y escribe una palabra.',
      'Nuevos temas: agrupados en oscuros y claros, uno con tu color, y pueden cambiar solos con el modo del celular.',
      jon&&'Tu app guarda un respaldo cada semana y en el editor puedes ver versiones anteriores.',
      window.AndroidApp&&'Si llegan varios avisos, ahora se juntan en uno.'
    ]},
    {v:2,items:[
      'Recuerdos de hace un año al abrir la app.',
      'Aviso claro cuando no hay internet; lo que mandes se envía al volver.',
      'Las fotos pesan menos y cargan más rápido.',
      'Nuevo widget con la foto del día (con la app nueva).'
    ]},
    {v:3,items:[
      'El día de nuestro mes, Inicio te muestra un resumen con fotos.',
      'Desliza a los lados para cambiar de pestaña.',
      'Las cartas pueden traer una nota de voz.',
      'Letra más grande: en el botón de temas, «Tamaño de letra».',
      'Las fotos de cada día se juntan en los álbumes.',
      window.AndroidApp&&'Horario sin sonido de noche en «Mis avisos», y en «Te extraña» puedes responder «Yo también» o «Te quiero».'
    ]},
    {v:4,items:[
      'Abran una carta juntos, aunque estén en lugares distintos.',
      'Miren la fase de la luna de los dos desde las 6 de la tarde.',
      'Escríbanse promesas y guarden cuándo las cumplieron.',
      'Manden un corazón desde «Pensé en ti hoy».',
      'Creen su libro del año para imprimirlo o guardarlo en PDF.',
      'Una pregunta profunda cada semana para contestar entre los dos.'
    ]}
  ];
  const NOVEDADES_V=Math.max(...NOVEDADES.map(({v})=>v));
  const marcar=()=>LS.set('novedades-v',String(NOVEDADES_V));
  const nombre=jon?C.yo:C.ella;
  const abiertos=overlaysCandado+', dialog[open], [role="dialog"].open, #hoyOv.open, .pr-sheet.open, .pend-ov.open, .idx-ov, .an-ov, .al-ov, .al-big, .celebrate.open';
  let reintentos=0;
  const recientes=visto=>NOVEDADES.filter(({v})=>v>visto).sort((a,b)=>b.v-a.v)
    .flatMap(({items})=>items).filter(Boolean).slice(0,6);
  const lista=novedades=>h('ul',null,novedades.map(texto=>h('li',null,texto)));
  window.NOVEDADES_CONFIG=()=>{
    document.getElementById('configNovedades').replaceChildren(lista(recientes(0)));
    if(!PV_MODE)marcar();
  };
  function mostrar(manual=false){
    const novedades=recientes(manual?0:Number(LS.get('novedades-v'))||0);
    if(!novedades.length)return;
    if(document.hidden||document.body.classList.contains('locked')||document.querySelector(abiertos)){
      if(!manual&&reintentos++<10)setTimeout(mostrar,3000);
      return;
    }
    const previo=document.activeElement;
    const boton=h('button',{type:'button',class:'btn small',autofocus:true},'Entendido');
    const hoja=h('dialog',{id:'novedades',class:'th-box',role:'dialog','aria-modal':'true','aria-labelledby':'novedades-titulo'},
      h('h3',{id:'novedades-titulo'},nombre?'Novedades, '+nombre:'Novedades'),
      lista(novedades),boton);
    const candado=new MutationObserver(()=>{
      if(document.body.classList.contains('locked'))aceptar();
    });
    function cerrar(){
      candado.disconnect();
      hoja.close();
      hoja.remove();
      window.removeEventListener('popstate',atras);
      if(!document.body.classList.contains('locked')&&previo?.getClientRects().length)previo.focus({preventScroll:true});
    }
    function atras(){if(!history.state?.hojaNovedades)cerrar()}
    function aceptar(){
      cerrar();
      if(history.state?.hojaNovedades)history.back();
    }
    boton.onclick=aceptar;
    hoja.addEventListener('cancel',e=>{e.preventDefault();aceptar()});
    document.body.append(hoja);
    hoja.showModal();
    candado.observe(document.body,{attributes:true,attributeFilter:['class']});
    if(!history.state?.hojaNovedades)history.pushState({...history.state,hojaNovedades:true},'');
    window.addEventListener('popstate',atras);
    if(!PV_MODE)marcar();
  }
  window.NOVEDADES_OPEN=()=>mostrar(true);
  if(estadoNovedades==='omitir')return;
  if(estadoNovedades==='primera'){marcar();return}
  if(Number(LS.get('novedades-v'))<NOVEDADES_V)Promise.all([arranqueListo,bienvenidaLista]).then(()=>mostrar());
})();

} /* fin de boot() */
