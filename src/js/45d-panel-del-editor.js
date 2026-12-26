function initEditor(){
  if(PV_MODE||VIEWER()!=='yo')return;
  // Secciones que se esconden solas por no tener contenido (lista vacía, sin fecha…). Su edición va al panel, en «Secciones vacías».
  // No entran: las ocultas a propósito (C.ocultas) ni las que solo están fuera de fecha (cumpleaños 'auto' → clase «fuera»; San Valentín).
  const OCU=(CUR.ocultas&&typeof CUR.ocultas==='object')?CUR.ocultas:{};
  function emptyEnt(e){
    if(!e.sec||!e.f||OCU[e.sec]||e.sec==='sanvalentin')return false;
    const el=document.getElementById(e.sec);
    if(!el||!el.hidden||el.classList.contains('oculta')||el.classList.contains('fuera'))return false;
    return true;
  }
  function grpShown(i){for(let j=i+1;j<SCHEMA.length&&!SCHEMA[j].g;j++){if(!emptyEnt(SCHEMA[j]))return true}return false}
  let published=JSON.parse(JSON.stringify(CUR));
  let D=JSON.parse(JSON.stringify(published)), dirty=false, draftRevision=0;
  const markDirty=()=>{dirty=true;draftRevision++;syncPublishButtons()};
  let loadingVersion=false,contentEvents;
  document.body.classList.add('editing');
  document.body.append(h('div',{class:'ed-bar'},'Modo edición. Toca «Publicar cambios» para actualizar la página'));
  /* alto real de la barra (con la página inactiva ocupa dos renglones): lo de arriba se acomoda debajo */
  {const eb=document.querySelector('.ed-bar');const setH=()=>document.documentElement.style.setProperty('--edbar',(eb.offsetHeight||0)+'px');setH();try{new ResizeObserver(setH).observe(eb)}catch(e){}}
  if(String(CUR.pin||'').padStart(4,'0')==='0000'){
    const message=h('span',null,'El código del candado sigue siendo 0000. Cámbialo en Perfil › Configuración › Fecha de inicio y código.');
    keyboardClick(message,'Abrir el editor. '+message.textContent);
    const pw=h('div',{class:'pin-warn',role:'alert',onclick:()=>{pw.remove();window.CONFIG_GO?.();window.EDITOR_OPEN?.('Fecha de inicio y código')}},message,h('button',{'aria-label':'Cerrar',onclick:e=>{e.stopPropagation();pw.remove()}},'×'));
    document.getElementById('avisosPagina').append(pw);
  }
  const status=h('div',{class:'ed-status'});
  const saveBtn=h('button',{class:'ed-save',onclick:()=>save()},'Publicar cambios');
  const body=h('div',{class:'ed-body'});
  const focusedTitle=h('h2',{id:'editorTitulo',hidden:true});
  const header=h('div',{class:'ed-head'},
    h('div',{class:'ed-intro'},h('div',{class:'ed-title'},'Editar tu página'),h('div',{class:'ed-subt'},'Después de publicar, Ale ve los cambios cuando abre o recarga la app.'),
      h('button',{class:'ed-btn pv-all',type:'button',onclick:()=>openPV(null,'toda la app')},'Ver toda la app como la ve '+(CUR.ella||'Ale'))),
    h('button',{class:'ed-x',type:'button',onclick:()=>{if(!window.NAV_HISTORY.close('editor'))openPanel(false)},'aria-label':'Atrás',html:icoSVG('atras',24)}),
    focusedTitle);
  const panel=h('aside',{class:'ed-panel',inert:'',role:'dialog','aria-label':'Editar Nuestro lugar'},
    header,body,h('div',{class:'ed-foot'},status,saveBtn));
  document.body.append(panel);
  let editorTarget='';
  const editorViews={
    vacias:['Secciones vacías'],
    'Nombre visible':['Nombre','Nombres, fecha y candado','nombre'],
    'Juntos desde':['Juntos desde','Nombres, fecha y candado','juntos'],
    'Fecha de inicio y código':['Fecha de inicio y código','Nombres, fecha y candado','codigo'],
    'Fechas de las secciones':['Fechas de las secciones','Ocultar secciones','fechas'],
    'Ocultar secciones':['Ocultar secciones','Ocultar secciones','visibilidad'],
  };
  function showEditorTarget(title){
    const sec=SCHEMA.find(item=>item.t===title);
    const [label,target=title,fields='']=Object.hasOwn(editorViews,title)?editorViews[title]:[sec?.label||title];
    const cards=body.querySelectorAll('.ed-sec[data-editor-title]');
    const focused=title==='vacias'||[...cards].some(card=>card.dataset.editorTitle===target);
    editorTarget=focused?title:'';
    panel.dataset.editorFields=fields;
    panel.classList.toggle('ed-enfocado',focused);
    panel.classList.toggle('ed-vacias',title==='vacias');
    header.classList.toggle('config-barra',focused);
    focusedTitle.hidden=!focused;
    focusedTitle.textContent=focused?label:'';
    if(focused)panel.setAttribute('aria-labelledby',focusedTitle.id);
    else panel.removeAttribute('aria-labelledby');
    for(const card of cards)card.classList.toggle('ed-destino',focused&&card.dataset.editorTitle===target);
    syncPublishButtons();
    body.scrollTop=0;
    requestAnimationFrame(()=>body.querySelectorAll('.ed-sec textarea').forEach(input=>{if(input.offsetWidth)autosize(input)}));
  }
  const launchEditor=title=>{
    if(PV_MODE||VIEWER()!=='yo')return;
    showEditorTarget(title);
    openPanel(true);
    window.NAV_HISTORY.open('editor');
  };
  window.EDITOR_OPEN=launchEditor;
  window.NAV_HISTORY.overlay('editor',()=>openPanel(true),()=>openPanel(false));
  function openPV(id,title){
    document.querySelectorAll('.ale-pv').forEach(e=>e.remove());
    const quitar=()=>{ov.remove();document.body.classList.remove('ale-pv-open');document.removeEventListener('keydown',esc2)};
    const close=()=>{quitar();NAV_HISTORY.close('vista-ale')};
    const esc2=ev=>{if(ev.key==='Escape')close()};
    const fr=h('iframe',{class:'ale-pv-f',title:'Vista previa',src:location.pathname+'?ver=ella&pv=1'+(id?'&ir='+encodeURIComponent(id):'')+location.hash});
    const ov=h('div',{class:'ale-pv',role:'dialog','aria-label':'Vista previa de la página'},
      h('div',{class:'ale-pv-h'},h('div',{class:'ale-pv-t'},'Así lo ve '+(CUR.ella||'Ale')+': '+title),h('button',{class:'ale-pv-x',type:'button','aria-label':'Cerrar',onclick:close,html:icoSVG('x',20)})),
      dirty?h('div',{class:'ale-pv-n'},'Esta vista muestra lo último publicado. Tienes cambios pendientes de publicar.'):null,fr);
    document.body.append(ov);document.body.classList.add('ale-pv-open');document.addEventListener('keydown',esc2);
    NAV_HISTORY.overlay('vista-ale',()=>{},quitar);NAV_HISTORY.open('vista-ale');
  }
  function previewButton(sec){
    if(!sec.sec)return null;
    return h('button',{class:'ed-btn pv-b',type:'button',onclick:e=>{
      const hidden=(published||CUR).ocultas?.[sec.sec]; // lo publicado, aunque la página no se haya recargado
      if(hidden!=='ella'&&hidden!=='dos'){openPV(sec.sec,sec.label||sec.t);return}
      const button=e.currentTarget;
      if(!button.nextElementSibling?.classList.contains('pv-hidden-note'))
        button.after(h('div',{class:'ed-note pv-hidden-note',role:'status'},'Ale no ve esta sección (está oculta)'));
    }},'Ver esta sección como Ale');
  }
  function openPanel(v){panel.classList.toggle('open',v);panel.inert=!v;try{sessionStorage.setItem('ed-open',v?'1':'')}catch(e){}if(!v&&!document.body.classList.contains('locked'))recargarSiPublico(false)}
  /* después de publicar, la página se recarga una sola vez al cerrar el editor (o la tarjeta de la sección),
     y nunca con cambios sin publicar (ni una nota de voz sin adjuntar): esos se quedan hasta el siguiente cierre */
  let recargaPend=null;
  function recargarSiPublico(abierto){
    if(!recargaPend||publishing||dirty)return;
    const back=recargaPend.back; recargaPend=null;
    try{sessionStorage.setItem('ed-open',abierto?'1':'');if(back)sessionStorage.setItem('ed-sec-back',back);sessionStorage.setItem('ed-unlock',String(Date.now()+60000))}catch(e){}
    location.reload();
  }
  const inSt=[], inBtn=[];
  const say=(t,kind)=>{status.textContent=t;status.className='ed-status '+(kind||'');inSt.forEach(e=>{e.textContent=t;e.className='ed-status '+(kind||'')})};
  let publishing=false;
  function syncPublishButtons(){
    saveBtn.textContent=editorTarget?'Guardar':dirty?'Publicar cambios •':'Publicar cambios';
    saveBtn.disabled=publishing||Boolean(editorTarget&&!dirty);
    inBtn.forEach(b=>b.disabled=publishing);
  }
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});

  // Ayuda de comodines
  if(!KEY_B64) body.append(h('div',{class:'ed-help',html:'Abre esta página con tu link de edición completo (el que trae <b>#k=…</b>) para poder publicar.'}));
  const jumpBox=h('div',{class:'ed-jump'});body.append(jumpBox);
  /* aviso visible cuando a un token le faltan ≤30 días */
  const tokBn=h('div',{class:'ed-help',role:'status'});tokBn.hidden=true;body.append(tokBn);
  function tokBanner(){try{const L=[];
      [['planes',{kanban:D.kanban}],['editor',null]].forEach(([k,c])=>{const e=TOK.info(k,c);if(e&&e.days<=30)L.push(TOK.text(e))});
      tokBn.hidden=!L.length;tokBn.innerHTML='';L.forEach(t=>{const d=document.createElement('div');d.textContent=sinEmoji(t).replace(/ {2,}/g,' ');tokBn.append(d)});
    }catch(e){}}
  window.addEventListener('tokexp',tokBanner);setTimeout(tokBanner,600);
  body.append(h('div',{class:'ed-help',html:'Puedes escribir <b>{ella}</b>, <b>{yo}</b>, <b>{meses}</b> (ej. «8 meses»), <b>{Meses}</b> (ej. «Ocho meses»). Se actualizan solos cada mes.'}));

  // Conexión GitHub
  const R0=ghRepo()||{owner:'',repo:'',branch:'main'};
  const repoIn=h('input',{class:'ed-in',placeholder:'usuario/repositorio',value:R0.owner?R0.owner+'/'+R0.repo:''});
  const brIn=h('input',{class:'ed-in',placeholder:'main',value:R0.branch||'main'});
  const tokIn=h('input',{class:'ed-in',type:'password',placeholder:'github_pat_…',value:ghToken(),autocomplete:'off'});
  const conMsg=h('div',{class:'ed-note'});
  const storeCon=()=>{let v=repoIn.value.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\/+$/,'');if(v&&!v.includes('/'))v='Jonatan-Montiel/'+v;if(v!==repoIn.value)repoIn.value=v;const [o,r]=v.split('/');if(o&&r)LS.set('gh-repo',JSON.stringify({owner:o.trim(),repo:r.trim(),branch:brIn.value.trim()||'main'}));{const nt=tokIn.value.trim();if(nt!==ghToken())LS.set('gh-token-vence','');LS.set('gh-token',nt)}};
  [repoIn,brIn,tokIn].forEach(i=>i.addEventListener('change',storeCon));
  async function testCon(){
    storeCon(); const R=ghRepo(), t=ghToken();
    if(!R||!t){conMsg.textContent='Escribe el repositorio y el token.';conMsg.className='ed-note bad';return false}
    conMsg.textContent='Probando…';conMsg.className='ed-note';
    try{
      const r=await fetch(`https://api.github.com/repos/${R.owner}/${R.repo}`,{headers:ghH(t),cache:'no-store'});
      if(r.status===401){conMsg.textContent='El token no es válido o ya expiró.';conMsg.className='ed-note bad';return false}
      if(!r.ok){conMsg.textContent='No encontré el repositorio «'+R.owner+'/'+R.repo+'» con ese token.';conMsg.className='ed-note bad';return false}
      const j=await r.json();
      if(j.permissions&&j.permissions.push===false){conMsg.textContent='El token puede leer pero no escribir: dale permiso «Contents: Read and write».';conMsg.className='ed-note bad';return false}
      conMsg.textContent='Conectado a '+j.full_name+'. Ya puedes publicar cambios.';conMsg.className='ed-note ok';return true;
    }catch(e){conMsg.textContent='No me pude conectar a GitHub ('+e.message+').';conMsg.className='ed-note bad';return false}
  }
  const conSec=section('Conexión con GitHub',[
    h('label',{class:'ed-lab'},h('span',null,'Repositorio'),repoIn),
    h('label',{class:'ed-lab'},h('span',null,'Rama'),brIn),
    h('label',{class:'ed-lab'},h('span',null,'Token de GitHub (se guarda solo en este dispositivo)'),tokIn),
    h('button',{class:'ed-btn',onclick:testCon},'Probar conexión'),conMsg,
    h('details',{class:'ed-how'},h('summary',null,'¿Cómo saco el token?'),h('ol',{html:
      '<li>Abre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>.</li>'+
      '<li>Ponle un nombre (ej. «Editor Ale») y la caducidad que quieras.</li>'+
      '<li>En <b>Repository access</b> elige <b>Only select repositories</b> y escoge el repo de la app.</li>'+
      '<li>En <b>Permissions → Repository permissions → Contents</b> elige <b>Read and write</b>.</li>'+
      '<li>Toca <b>Generate token</b>, cópialo y pégalo aquí.</li>'}))
  ], !ghToken());


  const versionsMsg=h('div',{class:'ed-note',role:'status'});
  const versionsList=h('ol',{class:'ed-how'});
  const formatVersionDate=date=>new Date(date).toLocaleString('es-MX',{dateStyle:'long',timeStyle:'short'});
  const versionNote=(message,kind='')=>{versionsMsg.textContent=message;versionsMsg.className='ed-note '+kind};
  function versionRepo(){
    const R=ghRepo(),t=ghToken();
    if(!t)throw new Error('Agrega tu token en «Conexión con GitHub».');
    if(!R)throw new Error('Configura el repositorio en «Conexión con GitHub».');
    return {base:`https://api.github.com/repos/${R.owner}/${R.repo}`,branch:R.branch||'main',t};
  }
  async function readVersion(url,headers){
    if(navigator.onLine===false)throw new Error('Conéctate a internet e intenta de nuevo.');
    let r;
    try{r=await fetchT(url,{headers,cache:'no-store'},20000,fetchGitHubRead)}
    catch(e){throw new Error('No pude conectar con GitHub. Revisa tu conexión a internet e intenta de nuevo.')}
    if(!r.ok)throw new Error({
      401:'El token de GitHub no es válido o ya expiró.',
      403:'GitHub rechazó la lectura. Revisa los permisos del token o intenta más tarde.',
      404:'GitHub no encontró el repositorio, la rama o el archivo con ese token.'
    }[r.status]||`GitHub respondió ${r.status}.`);
    return r;
  }
  async function listVersions(){
    if(loadingVersion)return;
    listBtn.disabled=true;
    versionsList.replaceChildren();
    versionNote('Consultando versiones…');
    try{
      const {base,branch,t}=versionRepo();
      const r=await readVersion(`${base}/commits?path=data.bin&sha=${encodeURIComponent(branch)}&per_page=15`,ghH(t));
      const commits=await r.json();
      for(const {sha,commit} of commits){
        const date=formatVersionDate(commit.committer.date);
        const btn=h('button',{class:'ed-btn',type:'button'},'Cargar en el editor');
        btn.onclick=()=>{
          if(loadingVersion||publishing||backupBusy)return;
          confirmAction(btn,'Cargar en el editor',()=>loadVersion(base,branch,sha,date),
            `¿Cargar la versión del ${date}? Reemplazará el contenido que tienes en el editor, incluidos los cambios sin publicar.`);
        };
        versionsList.append(h('li',null,h('div',{class:'ed-flab'},date),
          h('div',{class:'ed-note',style:'white-space:pre-wrap;overflow-wrap:anywhere'},commit.message),btn));
      }
      versionNote(commits.length?'':'No hay versiones de data.bin en esta rama.');
    }catch(e){versionNote(e.message,'bad')}
    finally{listBtn.disabled=false}
  }
  async function loadVersion(base,branch,sha,date){
    if(PV_MODE||VIEWER()!=='yo'||loadingVersion||publishing||backupBusy)return;
    loadingVersion=true;
    const revision=draftRevision;
    listBtn.disabled=true;
    versionNote('Cargando la versión…');
    try{
      const repo=versionRepo();
      if(repo.base!==base||repo.branch!==branch)throw new Error('La conexión cambió. Vuelve a consultar las versiones.');
      const r=await readVersion(`${base}/contents/data.bin?ref=${encodeURIComponent(sha)}`,
        Object.assign(ghH(repo.t),{Accept:'application/vnd.github.raw+json'}));
      let old;
      try{
        old=await decodeContent(await r.arrayBuffer());
        if(!old||typeof old!=='object'||Array.isArray(old))throw new Error('Formato inválido');
      }catch(e){throw new Error('No pude abrir esta versión con la llave actual.')}
      if(revision!==draftRevision||backupBusy)throw new Error('El borrador cambió mientras se cargaba la versión. Intenta de nuevo.');
      const next=mergeC(DEFAULTS,old);
      try{renderContent(next)}catch(e){renderContent(D);throw new Error('No pude mostrar el contenido de esta versión en el editor.')}
      D=next;
      tokBanner();
      markDirty();
      const message=`Cargaste la versión del ${date.replace(/\.$/,'')}. Revisa y toca «Publicar cambios» para usarla, o recarga para descartarla.`;
      versionNote(message,'ok');
      say(message,'ok');
    }catch(e){versionNote(e.message,'bad')}
    finally{loadingVersion=false;listBtn.disabled=false}
  }
  const listBtn=h('button',{class:'ed-btn',type:'button',onclick:listVersions},'Consultar versiones');
  body.append(section('Versiones anteriores',[listBtn,versionsMsg,versionsList]));

  const content=h('div',{class:'ed-contenido'});
  body.append(content,conSec);
  function renderContent(D,setDirty=markDirty){
    contentEvents?.abort();
    contentEvents=new AbortController();
    inSt.length=inBtn.length=0;
    content.replaceChildren();
    const contentEventsForDraft=contentEvents;
    const markDirty=()=>{if(!contentEventsForDraft.signal.aborted)setDirty()};
    const renderLists=new Map();
    const draftField=fd=>{
      const control=field(fd,D,markDirty,renderLists);
      if(control instanceof HTMLElement)control.dataset.edPath=fd[0];
      return control;
    };
    jumpBox.replaceChildren(...SCHEMA.filter((x,i)=>x.g&&grpShown(i)).map(x=>h('button',{onclick:()=>{const e=document.getElementById('edg-'+x.g.replace(/[^a-záéíóúñ]/gi,''));if(e)body.scrollTo({top:e.offsetTop-8,behavior:'smooth'})}},x.g)));
    // Secciones de contenido
    const emptyEnts=[];
    SCHEMA.forEach((sec,si)=>{
      if(emptyEnt(sec)){emptyEnts.push(sec);return}
      if(sec.g){if(!grpShown(si))return;const gid='edg-'+sec.g.replace(/[^a-záéíóúñ]/gi,'');content.append(h('div',{class:'ed-group',id:gid},sec.g));return}
      if(sec.special==='importarListas'){
        const entrada=h('textarea',{class:'ed-in',rows:6,'aria-label':'Texto para importar listas'});
        const revisar=h('button',{type:'submit',class:'ed-btn'},'Revisar');
        const estado=h('div',{class:'ed-note',role:'status'});
        const form=h('form',{class:'ed-import-lists'},
          h('p',{class:'ed-note'},LISTAS_EDITOR.map(([key])=>`[${key}]`).join(', ')+'. Escribe un elemento por línea. Un bloque vacío vacía esa lista.'),
          entrada,revisar,estado);
        const permitido=()=>!PV_MODE&&VIEWER()==='yo'&&!contentEventsForDraft.signal.aborted;
        form.onsubmit=e=>{
          e.preventDefault();
          if(!permitido())return;
          estado.textContent='';
          try{
            const texto=entrada.value, listas=leerListasEditor(texto);
            const resumen=[...listas].map(([key,{nombre,lista}])=>`${nombre}: ${getP(D,key)?.length||0} → ${lista.length}, se reemplazan`);
            confirmAction(revisar,'Reemplazar listas',()=>{
              if(!permitido()||entrada.value!==texto)return;
              for(const [key,{lista}] of listas){setP(D,key,lista);renderLists.get(key)?.()}
              markDirty();
              entrada.value='';autosize(entrada);
              estado.className='ed-note ok';
              estado.textContent='Listas reemplazadas en el borrador. Publica los cambios para aplicarlas.';
            },resumen);
          }catch(error){estado.className='ed-note bad';estado.textContent=error.message}
        };
        const tarjeta=section(sec.t,[form]);
        tarjeta.id='ed-importar-listas';
        content.append(tarjeta);
        return;
      }
      if(sec.special==='inactiva'){
        const st=h('div',{class:'ed-note'});
        const tg=h('button',{class:'ed-btn',style:'display:block;margin:6px 0'});
        const desinstalar=h('input',{type:'checkbox'});
        const paint=()=>{tg.textContent=D.inactiva?'Volver a activar la página':'Poner la página inactiva';tg.style.background=D.inactiva?'var(--exito)':'var(--peligro)';
          st.textContent=D.inactiva?'Ahora: INACTIVA. '+(D.ella||'Ale')+' solo verá el aviso que escribes abajo'+(D.inactivaDesinstalar?' y se le pedirá desinstalar la app.':'.'):'Ahora: activa. '+(D.ella||'Ale')+' ve toda la página normal.';st.className='ed-note '+(D.inactiva?'bad':'ok');
          desinstalar.disabled=!D.inactiva;
          desinstalar.checked=!!(D.inactiva&&D.inactivaDesinstalar);
          document.body.classList.toggle('ed-inactiva',!!D.inactiva)};
        const changed=()=>{markDirty();paint();st.textContent+=' Se aplica al publicar los cambios.'};
        tg.onclick=()=>{D.inactiva=!D.inactiva;if(!D.inactiva)D.inactivaDesinstalar=false;changed()};
        desinstalar.onchange=()=>{if(!D.inactiva)return;D.inactivaDesinstalar=desinstalar.checked;changed()};
        const t1=h('input',{class:'ed-in',value:D.inactivaTitulo||'Página inactiva'});t1.addEventListener('input',()=>{D.inactivaTitulo=t1.value;markDirty()});
        const t2=h('textarea',{class:'ed-in',rows:3});t2.value=D.inactivaTexto||'Esta página se desactivó por no entrar a verla.';t2.addEventListener('input',()=>{D.inactivaTexto=t2.value;markDirty()});
        paint();
        content.append(section(sec.t,[h('div',{class:'ed-note'},'Con un botón, '+(D.ella||'Ale')+' deja de ver la página y solo le aparece un aviso de que está inactiva. Nada se borra: al reactivarla todo vuelve a estar igual. Tú sigues viendo todo aquí en el editor.'),
          tg,h('label',{class:'ed-lab'},desinstalar,'Además, pedirle que desinstale la app'),
          h('div',{class:'ed-note'},'Cada vez que abra la app le aparecerá la ventana de Android para desinstalarla; ella decide si acepta. No se borra nada. Funciona desde la antigua v42, incluidas las versiones 1.0.0.N. En el navegador y en apps anteriores a v42 solo verá el aviso.'),
          st,h('label',{class:'ed-lab'},h('span',null,'Título que verá'),t1),h('label',{class:'ed-lab'},h('span',null,'Mensaje que verá'),t2)]));
        return;
      }
      if(sec.special==='actividad'){
        D.actividad=(D.actividad&&typeof D.actividad==='object'&&!Array.isArray(D.actividad))?D.actividad:{}; const A=D.actividad, E=D.ella||'Ale';
        const rows=[['online','En línea ahora','si tiene la app abierta en este momento, o cuándo entró por última vez'],['visto','✓✓ Visto','si entró después de cada aviso que se le mandó'],
          ['ruta','Lo que vio hoy','las secciones que abrió y lo que hizo, con la hora'],['resumen','Resumen de la semana','días que entró, tiempo aproximado y lo que más ve'],['inactiva','Días sin entrar','avisa en la campanita cuando lleve varios días sin entrar']];
        const cb=(f,w)=>{const c=h('input',{type:'checkbox'});const o=A[f]||{};c.checked=w==='yo'?o.yo!==false:o.ella===true;c.addEventListener('change',()=>{A[f]=A[f]||{};A[f][w]=c.checked;markDirty()});return h('label',{style:'display:flex;gap:6px;align-items:center;font-size:13px;font-weight:600'},c,w==='yo'?'Yo veo lo de '+E:E+' ve lo mío')};
        const list=h('div',null); rows.forEach(([f,t,d])=>list.append(h('div',{style:'padding:10px 0;border-top:1px solid var(--borde)'},h('div',{style:'font-weight:600;font-size:14.5px'},t),h('div',{class:'ed-note',style:'margin:2px 0 6px'},d),h('div',{style:'display:flex;flex-wrap:wrap;gap:6px 16px'},cb(f,'yo'),cb(f,'ella')))));
        const di=h('input',{class:'ed-in',type:'number',min:'1',max:'30',value:String((A.inactiva||{}).dias||3),style:'max-width:90px'}); di.addEventListener('input',()=>{A.inactiva=A.inactiva||{};A.inactiva.dias=Math.max(1,Math.min(30,parseInt(di.value)||3));markDirty()});
        content.append(section(sec.t,[h('div',{class:'ed-note'},'Activa o apaga cada cosa por separado. «Yo veo lo de '+E+'» es lo que tú ves de ella; «'+E+' ve lo mío» es lo que ella ve de ti. Lo de cada quien solo se guarda si al otro le toca verlo, y todo va cifrado. Se aplica al publicar los cambios.'),list,
          h('div',{style:'display:flex;align-items:center;gap:10px;margin-top:8px'},h('span',{style:'font-weight:700;font-size:14px'},'Avisar cuando lleve estos días sin entrar:'),di)]));
        return;
      }
      if(sec.special==='ocultas'){
        D.ocultas=(D.ocultas&&typeof D.ocultas==='object'&&!Array.isArray(D.ocultas))?D.ocultas:{};
        const TN={inicio:'Inicio',recuerdos:'Recuerdos',juntos:'Juntos',perfil:'Perfil'};
        const ORD=['inicio','recuerdos','juntos','perfil'];
        const secs=[...document.querySelectorAll('main section[id]')].filter(x=>x.querySelector(':scope>h2')&&!['perfil','misavisos'].includes(x.id)).sort((a,b)=>ORD.indexOf(a.dataset.tab||'inicio')-ORD.indexOf(b.dataset.tab||'inicio'));
        D.fechasVer=(D.fechasVer&&typeof D.fechasVer==='object'&&!Array.isArray(D.fechasVer))?D.fechasVer:{};
        const FECHAS=['cumple','cumpleyo','aniversario','sanvalentin'];
        const cnt=h('div',{class:'ed-note'}), list=h('div',null);
        const rows=secs.map(x=>({id:x.id,t:x.dataset.tab||'inicio',n:x.querySelector(':scope>h2').textContent.trim()}));
        rows.push({id:'p-ver',t:'perfil',n:'Versiones de la app'});
        const paintC=ch=>{
          const n=rows.filter(({id})=>D.ocultas[id]==='dos'||D.ocultas[id]==='ella'&&id!=='sorteos').length;
          cnt.textContent=(n?('Tienes '+n+(n===1?' sección oculta.':' secciones ocultas.')):'Todas las secciones están visibles.')+
            (ch?' Se aplica al publicar los cambios.':'');
        };
        let last='';
        rows.forEach(x=>{const t=x.t;if(t!==last){last=t;list.append(h('div',{class:'ed-flab',style:'margin-top:12px'},TN[t]||t))}
          const sel=h('select',{class:'ed-in ed-ocultar','aria-label':'Visibilidad de '+x.n,style:'max-width:150px;padding:6px 8px'});
          (x.id==='sorteos'?[['','En diciembre'],['dos','Ocultar']]:[['','Visible'],['ella','Ocultar a '+(D.ella||'Ale')],['dos','Ocultar a los dos']]).forEach(([v,l])=>{const o=h('option',{value:v},l);if((D.ocultas[x.id]||'')===v)o.selected=true;sel.append(o)});
          sel.addEventListener('change',()=>{if(sel.value)D.ocultas[x.id]=sel.value;else delete D.ocultas[x.id];markDirty();paintC(true)});
          let ctl=sel;
          if(FECHAS.includes(x.id)){
            const fs=h('select',{class:'ed-in ed-fecha','aria-label':'Cuándo mostrar '+x.n,style:'max-width:190px;padding:6px 8px;font-size:12px'});
            [['auto','Solo cerca de su fecha'],['siempre','Mostrar siempre']].forEach(([v,l])=>{const o=h('option',{value:v},l);if((D.fechasVer[x.id]||'auto')===v)o.selected=true;fs.append(o)});
            fs.addEventListener('change',()=>{if(fs.value==='siempre')D.fechasVer[x.id]='siempre';else delete D.fechasVer[x.id];markDirty();paintC(true)});
            ctl=h('div',{style:'display:flex;flex-direction:column;gap:4px;align-items:flex-end'},sel,fs);
          }
          list.append(h('div',{class:'ed-visibilidad'+(FECHAS.includes(x.id)?' ed-por-fecha':''),style:'display:flex;align-items:center;gap:8px;justify-content:space-between;padding:6px 0;border-top:1px solid var(--borde)'},h('span',{style:'font-weight:700;font-size:14px'},x.n),ctl))});
        paintC();
        cnt.classList.add('ed-ocultar');
        content.append(section(sec.t,[h('div',{class:'ed-note ed-ocultar'},'Elige qué secciones no se ven. «Ocultar a '+(D.ella||'Ale')+'» la quita solo de su app; «Ocultar a los dos» la quita también de la tuya. Nada se borra: si la vuelves a poner visible, todo sigue ahí.'),h('div',{class:'ed-note ed-fecha'},'Cumpleaños, aniversario y San Valentín solo se ven cerca de su fecha. Si quieres que se vean todo el año, elige «Mostrar siempre» en su fila. Intercambio de regalos solo te sale a ti, del 1 al 31 de diciembre.'),cnt,list]));
        return;
      }
      if(sec.special==='avisos'){
        D.avisos=D.avisos||{}; const A=D.avisos;
        const inp=(k,ph,type)=>{const i=h('input',{class:'ed-in',type:type||'text',placeholder:ph||'',value:A[k]||'',autocomplete:'off'});i.addEventListener('input',()=>{A[k]=i.value.trim();markDirty()});return i};
        const msg=h('div',{class:'ed-note'});
        async function test(e){
          const boton=e.currentTarget;
          boton.disabled=true;
          msg.textContent='Probando tus avisos…';msg.className='ed-note';
          try{
            const resultado=await window.probarAvisosPropios(String(A.ntfy||'').trim());
            msg.textContent=resultado;
            msg.className='ed-note '+(resultado.startsWith('Publicado en ntfy en ')?'ok':'bad');
          }finally{boton.disabled=false}
        }
        content.append(section(sec.t,[
          h('div',{class:'ed-note',html:'Cuando Ale use la app (canjea un vale, gira la ruleta, te deja una notita…) te llega un aviso automático, sin que ella haga nada. Abajo eliges de qué cosas. Te llega como <b>notificación en tu celular</b> con la app gratuita <b>ntfy</b>. Publica los cambios y luego toca «Enviar prueba».'}),
          (()=>{const t=inp('ntfy','Toca «Generar nombre secreto»');
            const gen=h('button',{class:'ed-btn',style:'background:var(--superficie-2)',onclick:()=>{const r=[...crypto.getRandomValues(new Uint8Array(15))].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x%32]).join('');t.value='nl-'+r;A.ntfy=t.value;markDirty()}},'Generar nombre secreto');
            return h('div',null,h('label',{class:'ed-lab'},h('span',null,'Nombre secreto para la notificación en tu celular (app ntfy)'),t),gen,
              h('details',{class:'ed-how',open:!A.ntfy},h('summary',null,'¿Cómo activo las notificaciones?'),h('ol',{html:
                '<li>Toca <b>Generar nombre secreto</b> y publica los cambios.</li>'+
                '<li>Instala la app <b>ntfy</b> en tu celular (Play Store o App Store, es gratis y no pide cuenta).</li>'+
                '<li>En ntfy toca <b>＋</b> (Subscribe to topic) y escribe <b>exactamente</b> el nombre secreto de arriba. Deja el servidor como viene (ntfy.sh).</li>'+
                '<li>Regresa aquí y toca <b>Enviar prueba</b>: te debe llegar una notificación.</li>'+
                '<li>Cópialo tal cual y no lo compartas: quien tenga ese nombre podría ver los avisos.</li>'})))})(),
          h('div',{class:'ed-flab',style:'margin-top:6px'},'¿De qué quieres que te avise?'),
          h('div',{class:'ed-list'},AV_TIPOS.map(([k,l])=>{const cb=h('input',{type:'checkbox'});const off=Object.assign({},AV_OFF_DEF,A.off||{});cb.checked=!(off[k]);
            cb.addEventListener('change',()=>{A.off=Object.assign({},AV_OFF_DEF,A.off||{});A.off[k]=cb.checked?0:1;markDirty()});
            return h('label',{class:'ed-lab',style:'display:flex;gap:10px;align-items:center;margin:0'},cb,h('span',{style:'margin:0;font-size:14px;color:var(--texto);font-weight:600'},l))})),
          h('button',{class:'ed-btn',onclick:test},'Enviar prueba'),msg,
          (()=>{const cb=h('input',{type:'checkbox'}); cb.checked=A.yo===true; cb.addEventListener('change',()=>{A.yo=cb.checked;markDirty()});
            return h('label',{class:'ed-lab',style:'display:flex;gap:10px;align-items:center;margin-top:8px'},cb,h('span',{style:'margin:0;font-size:14px;color:var(--texto);font-weight:700'},'Avisarme también de lo que haga yo (sale con mi nombre)'))})(),
          h('div',{class:'ed-note',html:'Los avisos normales se envían cifrados cuando la otra app lo admite. En versiones anteriores llega un aviso genérico. La prueba de tus avisos también se envía cifrada.'}),
          (()=>{const t=inp('ntfyElla','Toca «Generar»'); const m2=h('div',{class:'ed-note'});
            const ok=(x,good)=>{m2.textContent=x;m2.className='ed-note '+(good?'ok':'bad')};
            const gen=h('button',{class:'ed-btn',style:'background:var(--superficie-2)',onclick:()=>{const r=[...crypto.getRandomValues(new Uint8Array(15))].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x%32]).join('');t.value='al-'+r;A.ntfyElla=t.value;markDirty();ok('Listo. Publica los cambios. Su app los toma sola la próxima vez que la abra.',true)}},'Generar');
            const send=async(title,message)=>{if(!A.ntfyElla){ok('Primero toca «Generar» para crear su nombre secreto.',false);return}
              try{const r=await NTFY({topic:A.ntfyElla,title,message,tags:['love_letter'],priority:4,claro:true});ok(r.ok?'Enviado a su celular.':'No se pudo enviar.',r.ok)}catch(e){ok('No se pudo enviar.',false)}};
            const cm=h('input',{class:'ed-in',placeholder:'Ej. Te dejé algo en nuestro lugar',maxlength:200});
            return h('div',{style:'margin-top:18px;padding-top:14px;border-top:1px solid var(--borde)'},
              h('div',{class:'ed-flab'},'Notificaciones para '+(D.ella||'Ale')+' (app ntfy)'),
              h('div',{class:'ed-note',html:'Cuando <b>tú</b> le dejas una notita, contestas la pregunta del día, etc., le llega una notificación a su celular por la app <b>ntfy</b> (igual que a ti).'}),
              h('label',{class:'ed-lab'},h('span',null,'Nombre secreto de sus avisos'),t),gen,
              h('label',{class:'ed-lab'},h('span',null,'Mandarle un aviso ahora'),cm),
              h('button',{class:'ed-btn',onclick:()=>{const v=cm.value.trim();if(!v){cm.focus();return}send(D.yo||'Jon',v).then(()=>{cm.value=''})}},'Enviar aviso'),
              h('button',{class:'ed-btn',style:'margin-left:6px;background:var(--superficie-2)',onclick:()=>send('Prueba','Así te van a llegar los avisos de '+(D.yo||'Jon'))},'Enviar prueba'),m2,
              h('details',{class:'ed-how'},h('summary',null,'¿Qué tiene que hacer '+(D.ella||'Ale')+'?'),h('ol',{html:
                '<li>Instala la app <b>ntfy</b> (Play Store o App Store, gratis y sin cuenta).</li>'+
                '<li>Toca <b>＋</b> y escribe <b>exactamente</b> su nombre secreto de arriba. Deja el servidor como viene (ntfy.sh).</li>'+
                '<li>Acepta el permiso de notificaciones.</li>'+
                '<li>Tú toca <b>Enviar prueba</b> aquí para confirmar que le llega.</li>'})))})(),
          (()=>{const campo=h('input',{class:'ed-in',readonly:true,hidden:true,'aria-label':'Dato para AVISO_CANALES'}), nota=h('div',{class:'ed-note',role:'status'});
            return h('div',{style:'margin-top:18px;padding-top:14px;border-top:1px solid var(--borde)'},
              h('div',{class:'ed-flab'},'Proteger el envío de avisos'),
              h('div',{class:'ed-note',html:'Copia este dato y guárdalo en Vercel con el nombre <b>AVISO_CANALES</b>: así solo se podrán mandar avisos a sus dos celulares. No revela los nombres secretos. Si generas un nombre nuevo, publica, copia el dato otra vez y cámbialo en Vercel.'}),
              h('button',{class:'ed-btn',onclick:async()=>{
                const canales=[A.ntfy,A.ntfyElla].map(x=>String(x||'').trim());
                if(canales.some(x=>!x)||!KEY_B64){nota.textContent='Primero genera los dos nombres secretos.';nota.className='ed-note bad';return}
                canales.push(await canalPresencia('yo'),await canalPresencia('ella'));
                campo.value=(await Promise.all(canales.map(async c=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c)))].map(b=>b.toString(16).padStart(2,'0')).join('')))).join(',');
                campo.hidden=false;nota.className='ed-note ok';
                try{await navigator.clipboard.writeText(campo.value);nota.textContent='Copiado. Pégalo en Vercel.'}catch(e){campo.select();nota.textContent='Copia el texto seleccionado.'}
              }},'Copiar dato para Vercel'),campo,nota)})()
        ]));
        return;
      }
      if(sec.special==='kanban'){
        D.kanban=D.kanban||{};
        const tk=h('input',{class:'ed-in',type:'password',placeholder:'github_pat_… (solo con permiso de Gists)',value:D.kanban.token||'',autocomplete:'off'});
        const msg=h('div',{class:'ed-note'},D.kanban.gist?('Activado. Los planes y fotos que agregue Ale se guardan cifrados y tú también los ves.'):'Sin activar: lo que escriba Ale solo se queda en su celular.');
        const restMsg=h('div',{class:'ed-note'});
        async function restore(e){
          if(PV_MODE||VIEWER()!=='yo')return;
          const button=e.currentTarget;
          button.disabled=true;
          restMsg.textContent='Revisando…';restMsg.className='ed-note';
          try{
            const K=D.kanban, H={Authorization:'Bearer '+K.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'};
            const g=await (await fetch('https://api.github.com/gists/'+K.gist+'?t='+Date.now(),{headers:H,cache:'no-store'})).json();
            const f=(g.files||{})['fotos.bin']; if(!f){restMsg.textContent='No hay fotos ocultas.';return}
            const u=Uint8Array.from(atob(f.content.trim()),c=>c.charCodeAt(0));
            const list=JSON.parse(new TextDecoder().decode(await decBuf(u.buffer))).fotos||[];
            const hidden=list.filter(x=>x.x&&String(x.id).startsWith('r:'));
            if(!hidden.length){restMsg.textContent='No hay fotos tuyas ocultas.';restMsg.className='ed-note ok';return}
            // Al subir u, la app vuelve a mostrar también las publicaciones de estas fotos.
            hidden.forEach(x=>{x.x=0;x.u=Math.max(Date.now(),(+x.u||0)+1)});
            const enc=await encBuf(new TextEncoder().encode(JSON.stringify({fotos:list})));
            const r=await fetch('https://api.github.com/gists/'+K.gist,{method:'PATCH',headers:H,body:JSON.stringify({files:{'fotos.bin':{content:b64buf(enc.buffer)}}})});
            if(!r.ok)throw new Error('GitHub respondió '+r.status);
            restMsg.textContent='Se volvieron a mostrar '+hidden.length+' foto(s). Recarga la página para verlas.';restMsg.className='ed-note ok';
          }catch(e){restMsg.textContent='No se pudo: '+e.message;restMsg.className='ed-note bad'}
          finally{button.disabled=false}
        }
        async function activate(){
          const t=tk.value.trim(); if(!t){msg.textContent='Pega el token en «Token solo de Gists».';msg.className='ed-note bad';return}
          msg.textContent='Activando…';msg.className='ed-note';
          try{
            const H={Authorization:'Bearer '+t,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'};
            let cache=[];try{cache=JSON.parse(localStorage.getItem('planes-cache')||'[]')}catch(e){}
            const enc=await encBuf(new TextEncoder().encode(JSON.stringify({cards:cache})));
            let gist=D.kanban.gist; const prevVence=D.kanban.vence;
            if(gist){const r=await fetch('https://api.github.com/gists/'+gist,{headers:H,cache:'no-store'});if(!r.ok)gist=''}
            if(!gist){
              const r=await fetch('https://api.github.com/gists',{method:'POST',headers:H,body:JSON.stringify({description:'♥',public:false,files:{'planes.bin':{content:b64buf(enc.buffer)}}})});
              if(r.status===401)throw new Error('el token no es válido');
              if(!r.ok)throw new Error('GitHub respondió '+r.status+' (revisa que el token tenga «Gists: Read and write»)');
              gist=(await r.json()).id;
            }
            D.kanban={gist,token:t};if(prevVence)D.kanban.vence=prevVence;markDirty();
            msg.textContent='Listo. Publica los cambios para activarlo en el celular de Ale.';msg.className='ed-note ok';
          }catch(e){msg.textContent='No se pudo activar: '+e.message+'.';msg.className='ed-note bad'}
        }
        content.append(section(sec.t,[
          h('div',{class:'ed-note',html:'Ale puede agregar planes, cosas que aprender, eventos y recuerdos, <b>subir fotos al carrusel</b> y canjear vales desde su celular, sin entrar al editor. Para que se guarden en línea (y tú también los veas) se usa un <b>gist privado y cifrado</b> de GitHub con un token que <b>solo</b> puede tocar gists, nunca tu repo.'}),
          h('label',{class:'ed-lab'},h('span',null,'Token solo de Gists'),tk),
          h('button',{class:'ed-btn',onclick:activate},D.kanban.gist?'Actualizar token':'Activar planes compartidos'),msg,
          D.kanban.gist?h('button',{class:'ed-btn',style:'background:var(--superficie-2)',onclick:restore},'Mostrar de nuevo las fotos ocultas'):null,restMsg,
          h('details',{class:'ed-how'},h('summary',null,'¿Cómo saco ese token?'),h('ol',{html:
            '<li>Abre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>.</li>'+
            '<li>Nombre: «Planes Ale». En <b>Repository access</b> deja <b>Public repositories</b> (solo lectura).</li>'+
            '<li>En <b>Permissions → Account permissions → Gists</b> elige <b>Read and write</b>. Nada más.</li>'+
            '<li>Toca <b>Generate token</b>, cópialo y pégalo aquí.</li>'}))
        ]));
        return;
      }
      if(sec.special==='respaldo'){
        const msg=h('div',{class:'ed-note'}), tmsg=h('div',{class:'ed-note'});
        function updateLast(){
          const t=lastBackup(D);
          last.textContent='Último respaldo: '+(t?new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'}):'sin respaldo')+' (automático cada semana en la app)';
        }
        const last=h('div',{class:'ed-note'});
        updateLast();
        window.addEventListener('backupchange',updateLast,{signal:contentEvents.signal});
        async function backup(){
          if(PV_MODE||VIEWER()!=='yo'||backupBusy)return;
          const K=D.kanban||{}; if(!K.gist||!K.token){msg.textContent='Toca «Activar planes compartidos» en «Planes, fotos, vales y eventos de Ale».';msg.className='ed-note bad';return}
          backupBusy=download.disabled=true;
          msg.textContent='Armando el respaldo… (puede tardar un poco por las fotos y audios)';msg.className='ed-note';
          try{
            const {name,out,files,media,missing,sinContenido}=await makeBackup(K,t=>{msg.textContent=t});
            if(sinContenido)throw new Error('no se pudo leer el contenido principal. Intenta otra vez en un momento');
            const missingNote=missing===1?' No se pudo bajar 1 adjunto.':` No se pudieron bajar ${missing} adjuntos.`;
            if(window.AndroidApp){if(AndroidApp.saveFile){const where=AndroidApp.saveFile(name,out);if(where){rememberManualBackup(D);markDirty()}msg.textContent=where?`Listo: se guardó en ${where} (${Math.round(out.length/1024)} KB).${missing?missingNote:''} Súbelo a tu Drive.`:'No se pudo guardar el archivo.';msg.className='ed-note '+(where?'ok':'bad');return}msg.innerHTML='Actualiza la app para respaldar desde aquí, o abre el editor en el navegador.';msg.className='ed-note bad';return}
            const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out],{type:'application/json'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
            rememberManualBackup(D);markDirty();
            msg.textContent=`Listo: ${name} (${Math.round(out.length/1024)} KB, ${Object.keys(files).length} archivos y ${Object.keys(media).length} fotos/audios).${missing?missingNote:''} Guárdalo en tu Drive o compu.`;msg.className='ed-note ok';
          }catch(e){msg.textContent='No se pudo armar el respaldo: '+e.message;msg.className='ed-note bad'}
          finally{backupBusy=download.disabled=false;window.dispatchEvent(new Event('backupchange'))}
        }
        const download=h('button',{class:'ed-btn',onclick:backup},'Descargar respaldo');
        async function tokens(){
          tmsg.textContent='Revisando tokens…';tmsg.className='ed-note';const out=[];let warning=false;
          const chk=async(label,tok,url)=>{if(!tok){out.push(`${label}: sin configurar`);return}
            try{const r=await fetch(url,{headers:{Authorization:'Bearer '+tok,Accept:'application/vnd.github+json'},cache:'no-store'});
              const ex=r.headers.get('github-authentication-token-expiration');
              if(r.status===401){warning=true;out.push(`${label}: venció o no es válido. Hay que crear uno nuevo.`);return}
              if(ex){const d=Math.round((new Date(ex)-Date.now())/864e5);warning=warning||d<=15;out.push(`${label}: vence en ${d} días (${new Date(ex).toLocaleDateString('es-MX')})`)}
              else out.push(`${label}: funciona (la fecha de vencimiento se pone abajo)`)}catch(e){out.push(`${label}: no se pudo revisar`)}};
          const R=ghRepo(); await chk('Token de la página (GitHub)',ghToken(),R?`https://api.github.com/repos/${R.owner}/${R.repo}`:'https://api.github.com/user');
          await chk('Token del guardado compartido (Gists)',(D.kanban||{}).token,(D.kanban||{}).gist?'https://api.github.com/gists/'+D.kanban.gist:'https://api.github.com/gists');
          tmsg.innerHTML=out.map(esc0).join('<br>');tmsg.className='ed-note '+(warning?'bad':'ok');
        }
        const esc0=esc;
        /* fecha de vencimiento de cada token: «Planes Ale» va dentro del contenido (D.kanban.vence); «Editor app Ale» solo en este dispositivo */
        const hasPl=!!(D.kanban&&D.kanban.token);
        if(hasPl){const hv=TOK.hdr('planes',D.kanban.token);if(hv&&hv!==D.kanban.vence){D.kanban.vence=hv;markDirty()}}
        const vdP=h('input',{class:'ed-in',type:'date',value:hasPl?(TOK.ymd('planes',{kanban:D.kanban})||''):'','aria-label':'Fecha en que vence el token Planes Ale',disabled:!hasPl});
        vdP.addEventListener('input',()=>{if(!D.kanban)return;D.kanban.vence=vdP.value;markDirty();tokBanner()});
        const vdE=h('input',{class:'ed-in',type:'date',value:TOK.ymd('editor')||TOK.DEF.editor,'aria-label':'Fecha en que vence el token Editor app Ale'});
        vdE.addEventListener('input',()=>{LS.set('gh-token-vence',vdE.value);tokBanner()});
        window.addEventListener('tokexp',()=>{try{if(D.kanban&&D.kanban.token){const hv=TOK.hdr('planes',D.kanban.token);if(hv){vdP.value=hv;if(D.kanban.vence!==hv){D.kanban.vence=hv;markDirty()}}}
          const he=TOK.hdr('editor',ghToken());if(he)vdE.value=he}catch(e){}},{signal:contentEvents.signal});
        const respaldo=section(sec.t,[
          h('div',{class:'ed-note',html:'Descarga en un archivo <b>todo</b> lo de la página: audios, fotos, cartas, respuestas, planes… (sigue cifrado). Hazlo de vez en cuando y guárdalo en tu Drive o compu.'}),
          download,backupReview(),last,msg,
          h('div',{class:'ed-flab',style:'margin-top:14px'},'Vencimiento de tus tokens'),
          h('div',{class:'ed-note'},'Si vence el token del editor, no puedes publicar. Si vence el de Gists, el guardado compartido deja de sincronizar.'),
          h('button',{class:'ed-btn',onclick:tokens},'Revisar tokens'),tmsg,
          h('div',{class:'ed-note'},'Si GitHub deja leer la fecha, se llena sola; si no, escríbela aquí. Te avisamos 30, 7 y 1 día antes (y si ya venció).'),
          h('label',{class:'ed-lab'},h('span',null,'«Planes Ale» (el que usa '+(D.ella||'Ale')+' para guardar planes y fotos) vence'),vdP),
          h('label',{class:'ed-lab'},h('span',null,'«Editor app Ale» (el de este editor) vence'),vdE)]);
        respaldo.id='ed-respaldo';
        content.append(respaldo);
        return;
      }
      if(sec.special==='reset'){
        const E=D.ella||'Ale';
        const msg=h('div',{class:'ed-note'});
        const done=(wrap,note)=>{markDirty();msg.textContent='Listo: '+note+' Se aplicará al publicar los cambios.';msg.className='ed-note ok';wrap.after(msg)};
        const item=(b,note)=>h('div',{class:'rs-i'},b,h('div',{class:'rs-n'},note));
        const bt=(label,fn,note)=>{let w;const b=h('button',{class:'ed-btn rs-b',onclick:()=>{fn();done(w,note)}},label);w=item(b,note);return w};
        const btD=(label,fn,note,cls)=>{const b=h('button',{class:'ed-btn rs-b del'+(cls?' '+cls:'')},label),w=item(b,note);
          b.onclick=()=>confirmAction(b,label,()=>{fn();done(w,note)},note);return w};
        const rs=(k,v)=>()=>{D[k]=Date.now()};
        const file=f=>()=>{D.resets=Object.assign({},D.resets,{[f]:Date.now()})};
        const R=(l,k,n)=>bt('↺ '+l,rs(k),n);
        const X=(l,k,n)=>btD('Borrar '+l,rs(k),n);
        const F=(l,f,n)=>btD('Borrar '+l,file(f),n);
        const grp=(t,kids)=>h('details',{class:'rs-g'},h('summary',null,h('span',null,t),h('small',null,kids.length+(kids.length===1?' opción':' opciones'))),h('div',{class:'rs-body'},kids));
        const groups=[
          grp('Lo que le dejas a '+E,[
            R('Sus vales','rpev','todos sus vales vuelven a estar sin usar.'),
            R('Volver a cerrar sus cartas','rpec','sus cartas de «Ábrela cuando…» vuelven a estar sin abrir.')]),
          grp('Lo que te deja '+E,[
            R('Tus vales','rpjv','tus vales vuelven a estar sin canjear.'),
            R('Volver a cerrar tus cartas','rpjc','tus cartas de «Ábrela cuando…» vuelven a estar sin abrir.'),
            X('vales y cartas de los dos','rpj','se quitan los vales y las cartas de «Ábrela cuando…», incluida la carta de cumpleaños.')]),
          grp('Inicio',[
            R('Pregunta del día','rpr','se borran las respuestas y la pregunta de hoy queda sin contestar.'),
            R('Te extraño','rex','los contadores de «Te extraño» vuelven a cero.'),
            F('Fechas especiales','especiales.bin','las fechas especiales quedan como nuevas.'),
            F('Campana: lo nuevo del otro','actividad.bin','la campana queda sin avisos.')]),
          grp('Recuerdos',[
            F('Comentarios y likes de fotos','fotocom.bin','los comentarios y corazones de las fotos se quitan.'),
            F('Botón de tregua','tregua.bin','el botón de tregua queda como nuevo.')]),
          grp('Decidir',[
            R('Ruleta de citas','rq','todas las opciones de la ruleta vuelven a estar disponibles.'),
            F('¿Quién es más probable que…?','probable.bin','«¿Quién es más probable?» queda como nuevo.'),
            F('¿Quién elige hoy?','elige.bin','«¿Quién elige hoy?» queda como nuevo.')]),
          grp('Planes',[
            X('Nuestros planes','rpl','el tablero de planes queda vacío.'),
            X('Cosas que aprender juntos','rap','el tablero de aprender queda vacío.'),
            X('Pelis y series','rpe','la lista de pelis y series queda vacía.'),
            X('Eventos del calendario','rev','los eventos compartidos se quitan del calendario.'),
            F('Nuestra lista','lista.bin','Nuestra lista queda vacía.'),
            F('Nuestras notas','apuntes.bin','«Nuestras notas» queda vacía.')])];
        const danger=h('div',{class:'rs-danger'},
          h('div',{class:'ed-flab'},'Reiniciar todo'),
          btD('Reiniciar todo',()=>{D.reinicio=String(Date.now());D.rpev=D.rpec=Date.now()},
            'Los vales vuelven a estar sin usar, las cartas vuelven a cerrarse y la ruleta vuelve a empezar.','all'));
        content.append(section(sec.t,[
          h('div',{class:'ed-note'},'Los botones con ↺ reinician el progreso (por ejemplo, vuelven a cerrar cartas). Los botones «Borrar…» piden confirmación. Publica los cambios para aplicar lo que elegiste.'),
          ...groups,danger]));
        return;
      }
      content.append(section(sec.t, [...sec.f.map(draftField),previewButton(sec)],false,sec.label));
    });
    if(emptyEnts.length){
      content.append(h('div',{class:'ed-group',id:'edg-vacias'},'Secciones vacías'),
        h('div',{class:'ed-note'},'Agrega contenido y publica los cambios para que aparezca en la app.'));
      emptyEnts.forEach(sec=>{
        const card=section(sec.t,[...sec.f.map(draftField),previewButton(sec)],false,sec.label);
        card.classList.add('ed-vacia');
        card.prepend(h('h3',{class:'ed-vacia-titulo'},sec.label||sec.t));
        content.append(card);
      });
      jumpBox.append(h('button',{onclick:()=>{const e=document.getElementById('edg-vacias');if(e)body.scrollTo({top:e.offsetTop-8,behavior:'smooth'})}},'Vacías'));
    }else content.append(h('p',{class:'ed-note ed-vacia ed-vacia-mensaje'},'No hay secciones vacías.'));
    if(editorTarget)showEditorTarget(editorTarget);
  }
  renderContent(D);

  function section(title,kids,open,label=title){
    const key='ed-sec-'+title;
    let isOpen=open; try{if(sessionStorage.getItem(key)==='1')isOpen=true}catch(e){}
    const content=h('div',{class:'ed-sec-body'},kids);
    const s=h('div',{class:'ed-sec'+(isOpen?' open':''),'data-editor-title':title},
      h('button',{class:'ed-sec-h',onclick:()=>{s.classList.toggle('open');try{sessionStorage.setItem(key,s.classList.contains('open')?'1':'')}catch(e){};s.querySelectorAll('textarea').forEach(autosize)}},h('span',null,label),h('i',null,'⌄')),content);
    return s;
  }
  function field([path,label,type,extra],D,markDirty,renderLists){
    if(path==='apellidos.ella'||path==='nombreCompleto.ella')label=label.replace('{ella}',()=>D.ella||'tu pareja');
    const wrap=h('div',{class:'ed-field'});
    const lab=h('div',{class:'ed-flab'},label);
    if(type==='text'||type==='date'){
      const i=h('input',{class:'ed-in',type,value:getP(D,path)??''});
      i.addEventListener('input',()=>{setP(D,path,i.value);markDirty()});
      wrap.append(h('label',{class:'ed-lab'},h('span',null,label),i));
    }else if(type==='textarea'){
      const t=h('textarea',{class:'ed-in',rows:extra||4});t.value=getP(D,path)??'';
      t.addEventListener('input',()=>{setP(D,path,t.value);markDirty();autosize(t)});
      wrap.append(h('label',{class:'ed-lab'},h('span',null,label),t));
    }else if(type==='list'){
      wrap.append(lab); const box=h('div',{class:'ed-list'}); wrap.append(box);
      const render=()=>{box.innerHTML='';const arr=getP(D,path)||[];
        arr.forEach((v,i)=>{const t=h('textarea',{class:'ed-in',rows:1});t.value=v;
          t.addEventListener('input',()=>{arr[i]=t.value;markDirty();autosize(t)});
          box.append(h('div',{class:'ed-row'},t,tools(arr,i,render,markDirty)));setTimeout(()=>autosize(t))});
        box.append(h('button',{class:'ed-add',onclick:()=>{arr.push('');setP(D,path,arr);markDirty();render();const last=box.querySelectorAll('textarea');last[last.length-1]?.focus()}},'+ Agregar'));
      };
      renderLists.set(path,render);
      render();
    }else if(type==='letra'){
      wrap.append(lab);
      const ta=h('textarea',{class:'ed-in',rows:8,placeholder:'[VERSO 1]\nPrimera línea…\nSegunda línea…'});ta.value=getP(D,path)||'';
      ta.addEventListener('input',()=>{setP(D,path,ta.value);markDirty();autosize(ta)});setTimeout(()=>autosize(ta));
      const sync=makeLetraSync(ta,()=>{
        const src=getP(D,'cancion.mia');
        return src?()=>photoBlobURL(src,'audio/mpeg',60000):null;
      },()=>{setP(D,path,ta.value);markDirty();autosize(ta)});
      wrap.append(ta,...sync.elements);
    }else if(type==='audio'){
      wrap.append(lab); const msg=h('div',{class:'ed-note'}), row=h('div',{style:'display:flex;flex-wrap:wrap;gap:8px;align-items:center'});
      const file=h('input',{type:'file',accept:'audio/mpeg,audio/mp3,.mp3',style:'display:none'});
      const prev=h('audio',{controls:true,preload:'none',style:'width:100%;margin-top:8px'}); prev.hidden=true;
      const clearPrev=()=>{try{prev.pause()}catch(e){}prev.removeAttribute('src');try{prev.load()}catch(e){}prev.hidden=true};
      const render=()=>{row.innerHTML='';const cur=getP(D,path);
        if(cur){row.append(h('span',null,'Ya hay una canción subida'),h('button',{class:'ed-add',type:'button',onclick:e=>{e.preventDefault();file.click()}},'Cambiar'),
          h('button',{class:'ed-add',type:'button',onclick:e=>{e.preventDefault();setP(D,path,'');clearPrev();markDirty();render()}},'Quitar'));
          if(prev.hidden&&!prev.src)photoBlobURL(cur,'audio/mpeg',60000).then(u=>{if(u&&getP(D,path)===cur&&!prev.src){prev.src=u;prev.hidden=false}}).catch(()=>{})}
        else row.append(h('button',{class:'ed-add',type:'button',onclick:e=>{e.preventDefault();file.click()}},'Subir MP3'))};
      file.addEventListener('change',async()=>{const f=file.files[0];file.value='';if(!f)return;
        const R=ghRepo(),t=ghToken(); if(!R||!t){msg.textContent='Primero configura «Conexión con GitHub» para poder subir la canción.';msg.className='ed-note bad';conSec.classList.add('open');return}
        if(!/\.mp3$/i.test(f.name)&&!/^audio\/(mpeg|mp3)$/.test(f.type)){msg.textContent='Solo se pueden subir canciones en MP3.';msg.className='ed-note bad';return}
        if(f.size>40*1024*1024){msg.textContent='La canción pesa más de 40 MB. Expórtala como MP3 más ligero.';msg.className='ed-note bad';return}
        msg.textContent='Subiendo «'+f.name+'» ('+Math.round(f.size/1024/1024*10)/10+' MB)… puede tardar un poquito.';msg.className='ed-note';
        try{
          const bytes=new Uint8Array(await f.arrayBuffer());
          const rnd=[...crypto.getRandomValues(new Uint8Array(9))].map(x=>x.toString(16).padStart(2,'0')).join('');
          const name=`fotos/${rnd}.bin`, enc=await encBuf(bytes);
          const r=await fetch(`https://api.github.com/repos/${R.owner}/${R.repo}/contents/${name}`,{method:'PUT',headers:Object.assign(ghH(t),{'Content-Type':'application/json'}),
            body:JSON.stringify({message:'Agregar canción',content:b64buf(enc.buffer),branch:R.branch||'main'})});
          if(!r.ok)throw new Error('GitHub respondió '+r.status);
          const u=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));PHOTO_CACHE.set(name,u);clearPrev();prev.src=u;prev.hidden=false;
          setP(D,path,name);markDirty();render();
          msg.textContent='Canción subida. Publica los cambios para que aparezca en la app.';msg.className='ed-note ok';
        }catch(e){msg.textContent='No pude subir la canción: '+e.message;msg.className='ed-note bad'}
      });
      render(); wrap.append(row,prev,file,msg);
    }else if(type==='photos'){
      wrap.append(lab); const grid=h('div',{class:'ed-photos'}); const msg=h('div',{class:'ed-note'});
      const file=h('input',{type:'file',accept:'image/*',multiple:true,style:'display:none'});
      file.addEventListener('change',()=>{uploadPhotos([...file.files]);file.value=''});
      const render=()=>{grid.innerHTML='';const arr=D.fotos;
        arr.forEach((src,i)=>{
          /* las fotos .bin están cifradas: si aún no se descifran (lazy en segundo plano) se pone un marcador y se cambia por la foto real al estar lista; nunca se apunta el <img> al .bin */
          const enc=/\.bin$/.test(src), im=h('img',{alt:'Foto de un momento'});
          if(enc&&!PHOTO_CACHE.has(src))loadPhotoInto(im,()=>photoBlobURL(src));
          else im.src=enc?PHOTO_CACHE.get(src):src;
          grid.append(h('div',{class:'ed-ph'},im,h('b',null,String(i+1)),tools(arr,i,render,markDirty)))});
        grid.append(h('button',{class:'ed-ph add',onclick:()=>file.click()},'Agregar fotos'))};
      let uploading=false;
      async function uploadPhotos(files,total=files.length,done=0){
        if(PV_MODE||uploading||!files.length)return;
        const R=ghRepo(),t=ghToken(); if(!R||!t){msg.textContent='Primero configura «Conexión con GitHub» para poder subir fotos.';msg.className='ed-note bad';conSec.classList.add('open');return}
        uploading=file.disabled=true;
        const failed=[];
        for(let k=0;k<files.length;k++){
          msg.textContent=`Subiendo foto ${k+1} de ${files.length}…`;msg.className='ed-note';
          try{
            const blob=await shrink(files[k]);
            const rnd=[...crypto.getRandomValues(new Uint8Array(9))].map(x=>x.toString(16).padStart(2,'0')).join('');
            const name=`fotos/${rnd}.bin`;
            const enc=await encBuf(new Uint8Array(await blob.arrayBuffer()));
            const r=await fetch(`https://api.github.com/repos/${R.owner}/${R.repo}/contents/${name}`,{method:'PUT',headers:Object.assign(ghH(t),{'Content-Type':'application/json'}),
              body:JSON.stringify({message:'Agregar foto',content:b64buf(enc.buffer),branch:R.branch||'main'})});
            if(!r.ok)throw new Error('GitHub respondió '+r.status);
            PHOTO_CACHE.set(name,URL.createObjectURL(blob));
            D.fotos.push(name);done++;
          }catch(e){failed.push(files[k]);continue}
          markDirty();render();
        }
        uploading=file.disabled=false;
        msg.className='ed-note '+(failed.length?'bad':'ok');
        const note=done?'Publica los cambios para mostrar las fotos subidas.':'Si alguna foto está en HEIC, conviértela a JPG.';
        photoBatchResult(msg,done,total,failed,uploadPhotos,note);
      }
      render(); wrap.append(grid,file,msg);
    }
    return wrap;
  }
  function tools(arr,i,render,markDirty){
    const b=(t,fn,title)=>h('button',{type:'button',class:'ed-tool',...(t==='trash'?{html:icoSVG(t,20)}:{}),title,'aria-label':title,onclick:e=>{e.preventDefault();fn();markDirty();render()}},t==='trash'?null:t);
    return h('div',{class:'ed-tools'},
      b('↑',()=>{if(i>0)[arr[i-1],arr[i]]=[arr[i],arr[i-1]]},'Mover arriba'),
      b('↓',()=>{if(i<arr.length-1)[arr[i+1],arr[i]]=[arr[i],arr[i+1]]},'Mover abajo'),
      b('trash',()=>{arr.splice(i,1)},'Quitar'));
  }
  async function shrink(f){
    let bmp; try{bmp=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){
      bmp=await new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{ok(im);URL.revokeObjectURL(u)};im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('formato no compatible'))};im.src=u})}
    const W=bmp.width,H=bmp.height,sc=Math.min(1,1200/Math.max(W,H));
    const cv=document.createElement('canvas');cv.width=Math.round(W*sc);cv.height=Math.round(H*sc);
    cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    return await new Promise(ok=>cv.toBlob(ok,'image/jpeg',.82));
  }
  function publicationSummary(before,after){
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const labels=new Map();
    for(const sec of SCHEMA){
      for(const [path,label] of sec.f||[]){
        if(!labels.has(path.split('.')[0]))labels.set(path.split('.')[0],sec.t);
      }
    }
    const units={
      fotos:['foto','fotos','a']
    };
    const lines=[];
    const editorObjects=new Set(['actividad','ocultas','fechasVer','avisos','kanban']);
    let settings=false;
    const keys=new Set([...Object.keys(DEFAULTS),...Object.keys(before),...Object.keys(after)]);
    for(const key of keys){
      const old=before[key], next=after[key];
      if(same(old,next)||editorObjects.has(key)&&same(old||{},next||{}))continue;
      const label=labels.get(key);
      if(!label){settings=true;continue}
      if(!Array.isArray(DEFAULTS[key])&&!Array.isArray(old)&&!Array.isArray(next)){
        if(!lines.includes(label+' · Cambios'))lines.push(label+' · Cambios');
        continue;
      }
      const groups=new Map();
      const add=(list,side)=>{
        for(const item of Array.isArray(list)?list:[]){
          const identity=item?.id!=null?['id',item.id]:['texto',pubTexto(item)||
            item?.titulo||item?.mensaje||item?.nombre||JSON.stringify(item)];
          const id=JSON.stringify(identity);
          if(!groups.has(id))groups.set(id,[[],[]]);
          groups.get(id)[side].push(JSON.stringify(item));
        }
      };
      add(old,0);
      add(next,1);
      let added=0,changed=0,removed=0;
      for(const [from,to] of groups.values()){
        for(let i=from.length-1;i>=0;i--){
          const j=to.indexOf(from[i]);
          if(j>=0){from.splice(i,1);to.splice(j,1)}
        }
        changed+=Math.min(from.length,to.length);
        added+=Math.max(0,to.length-from.length);
        removed+=Math.max(0,from.length-to.length);
      }
      const [one,many,gender='o']=units[key]||['elemento','elementos'];
      const count=(n,verb)=>n? n+' '+(key==='fotos'?'':(n===1?one:many)+' ')+verb+gender+(n===1?'':'s'):'';
      const counts=[count(added,'nuev'),count(changed,'editad'),count(removed,'quitad')].filter(Boolean);
      lines.push(label+' · '+(counts.join(', ')||'Orden actualizado'));
    }
    if(settings)lines.push('Ajustes cambiados');
    return lines;
  }
  let publicationDialog;
  function save(back){
    if(PV_MODE||VIEWER()!=='yo'||loadingVersion||publishing||publicationDialog?.open)return;
    const snapshot=JSON.parse(JSON.stringify(D));
    const summary=publicationSummary(published,snapshot);
    if(!summary.length){say('No hay cambios por publicar');appToast('No hay cambios por publicar');return}
    const revision=draftRevision, trigger=document.activeElement;
    const cancel=h('button',{type:'button',class:'btn small alt',autofocus:true},'Seguir editando');
    const ok=h('button',{type:'button',class:'btn small'},'Publicar');
    const dialog=h('dialog',{id:'editorPublicar',class:'confirm-action ed-publish','aria-labelledby':'ed-publish-title'},
      h('h3',{id:'ed-publish-title'},'Revisa tus cambios'),
      h('ul',null,summary.map(line=>h('li',null,line))),
      h('div',{class:'confirm-actions'},cancel,ok));
    publicationDialog=dialog;
    let accepted=false;
    cancel.onclick=()=>dialog.close();
    ok.onclick=()=>{accepted=true;dialog.close()};
    dialog.onclose=()=>{
      dialog.remove();
      publicationDialog=null;
      trigger?.focus({preventScroll:true});
      if(!accepted)return;
      if(revision!==draftRevision){save(back);return}
      publish(back,snapshot,revision);
    };
    document.body.append(dialog);
    window.NAV_HISTORY.watchDialog(dialog);
    dialog.showModal();
  }
  function endPublishing(){
    publishing=false;
    syncPublishButtons();
  }
  async function publish(back,snapshot,revision){
    if(PV_MODE||VIEWER()!=='yo'||loadingVersion||publishing)return;
    const R=ghRepo(),t=ghToken();
    if(!R||!t){say('Primero conecta GitHub en «Conexión con GitHub».','bad');if(!editorTarget){conSec.classList.add('open');conSec.scrollIntoView({behavior:'smooth'})}return}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(snapshot.inicio||'')){say('Revisa la fecha en que empezó todo.','bad');return}
    if(snapshot.cancion&&snapshot.cancion.link&&!/^https:\/\//.test(snapshot.cancion.link)){say('El link de la canción debe empezar con https://','bad');return}
    publishing=true;
    syncPublishButtons();say('Publicando…');
    try{
      const url=`https://api.github.com/repos/${R.owner}/${R.repo}/contents/data.bin`;
      let sha; const g=await fetch(url+`?ref=${encodeURIComponent(R.branch||'main')}&t=${Date.now()}`,{headers:ghH(t),cache:'no-store'});
      if(g.ok)sha=(await g.json()).sha; else if(g.status!==404)throw new Error(g.status===401?'token inválido':'GitHub respondió '+g.status);
      const enc=await encBuf(new TextEncoder().encode(JSON.stringify(snapshot)));
      const bodyJ={message:'Actualizar contenido',content:b64buf(enc.buffer),branch:R.branch||'main'}; if(sha)bodyJ.sha=sha;
      const p=await fetch(url,{method:'PUT',headers:Object.assign(ghH(t),{'Content-Type':'application/json'}),body:JSON.stringify(bodyJ)});
      if(!p.ok){const m={401:'el token no es válido',403:'el token no tiene permiso de escritura',404:'no encontré el repositorio',409:'alguien guardó al mismo tiempo, intenta otra vez',422:'GitHub rechazó el archivo'}[p.status]||('GitHub respondió '+p.status);throw new Error(m)}
      published=snapshot;
      if(revision!==draftRevision){
        say('Publicado. Tienes cambios nuevos pendientes.','ok');
        endPublishing();
        return;
      }
      // ya no se recarga al publicar: se sigue editando y la página se refresca una sola vez al cerrar el editor
      dirty=false; recargaPend={back}; say('¡Publicado! Verás los cambios al cerrar el editor.','ok');
      endPublishing();
      // si cerró el editor mientras se publicaba, se recarga ya
      if(!back&&!panel.classList.contains('open'))recargarSiPublico(false);
    }catch(e){say('No se pudo publicar: '+e.message+'.','bad');endPublishing()}
  }
  const paramsEditor=new URLSearchParams(location.search);
  const panelInicial=paramsEditor.get('panel');
  if(['respaldo','perfil','configuracion'].includes(panelInicial)){
    const url=new URL(location.href);
    const title=paramsEditor.get('entrada')||(panelInicial==='respaldo'?'Respaldo y tokens':undefined);
    url.searchParams.delete('panel');url.searchParams.delete('entrada');
    history.replaceState(history.state,'',url);
    window.addEventListener('unlocked',()=>{
      window.CONFIG_GO?.(['Nombre visible','Juntos desde'].includes(title)?'foto':undefined);
      launchEditor(title);
    },{once:true});
  }else try{if(sessionStorage.getItem('ed-open')==='1'){
    window.addEventListener('unlocked',()=>{window.CONFIG_GO?.();launchEditor()},{once:true});
  }}catch(e){}
  try{const bk=sessionStorage.getItem('ed-sec-back'); if(bk){sessionStorage.removeItem('ed-sec-back');setTimeout(()=>{try{window.GOTO&&GOTO(bk)}catch(e){}},700)}}catch(e){}
  if(!ghRepo()) say('Abre «Conexión con GitHub» para conectar tu repositorio.');
}

