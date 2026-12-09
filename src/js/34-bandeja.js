/* Bandeja y visor de WhatsApp. Los importados nunca entran al chat compartido. */
(function(){
  const $=id=>document.getElementById(id);
  const parser=window.ChatParser, inbox=$('chatBandeja'), conversation=$('chatConversacion'), viewer=$('chatVisor');
  const upload=$('chatImportar'), fileInput=$('chatArchivo'), globalQuery=$('chatBuscar'), resultBox=$('chatResultados');
  const dialog=$('waDialog'), choices=$('waOpciones'), scroll=$('waScroll'), messages=$('waMensajes');
  const localQuery=$('waBuscar'), slider=$('waDesplazar');
  const dayFormat=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short'});
  const dateFormat=new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'});
  const timeFormat=new Intl.DateTimeFormat('es-MX',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const number=new Intl.NumberFormat('es-MX');
  const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
  const canUse=()=>!PV_MODE&&cacheVigente()&&!document.body.classList.contains('locked');
  let chats=[], listJob, listReady=PV_MODE, active=null;
  let shownView, visible=false, viewToken=0, searchToken=0, insideToken=0, pendingImport=null, importing=false;
  let timer, insideTimer, sliderTimer, fastTimer, scrollFrame=0, start=0, end=0, seeking=false, windowJob=0, extending=false;
  let matches=[], rank=-1, total=0;
  const PAGE=48, WINDOW=120, GLOBAL_LIMIT=50;
  const other=()=>VIEWER()==='yo'?'ella':'yo';
  const name=w=>w==='yo'?C.yo:C.ella;
  const initial=s=>Array.from(s.trim())[0]?.toLocaleUpperCase('es-MX')||'';
  const icon=(id,sz=22)=>icoSVG(id,sz);
  const iconButton=(key,label,action)=>h('button',{type:'button','aria-label':label,html:icon(key),onclick:action});
  const localSummary=x=>!x?'':x.kind==='attachment'?'📎 '+x.text:x.kind==='media'?'📎 Multimedia omitido':x.text;
  const short=(s,n=118)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
  const locked=()=>document.body.classList.contains('locked');
  const dateKey=d=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();

  function when(time){
    if(!time)return '';
    const hours=Math.floor((Date.now()-time)/3600000);
    if(hours>=1&&hours<24)return hours+' h';
    if(hours===0)return Math.max(1,Math.floor((Date.now()-time)/60000))+' min';
    const d=new Date(time), now=new Date(), prev=new Date();
    prev.setDate(now.getDate()-1);
    if(dateKey(d)===dateKey(now))return timeFormat.format(time);
    if(dateKey(d)===dateKey(prev))return 'Ayer';
    return dateFormat.format(time);
  }
  function dayText(msg){
    const today=new Date(), prev=new Date();
    prev.setDate(today.getDate()-1);
    const label=msg.dayKey===dateKey(today)?'HOY':msg.dayKey===dateKey(prev)?'AYER':dayFormat.format(msg.timestamp).replaceAll('.','').toLocaleUpperCase('es-MX');
    return label+' '+timeFormat.format(msg.timestamp);
  }
  function avatar(label,actor){
    const el=h('span',{class:'chat-avatar tab-avatar','aria-hidden':'true'},initial(label));
    if(actor)window.PERFIL_AVATAR?.(el,actor);
    return el;
  }
  function goBack(){
    if(!NAV_HISTORY.back())CHAT_GO(null,true);
  }
  function sectionNotice(id,text){
    const el=$(id);
    el.textContent=text||'';
    el.hidden=!text;
  }
  function heading(host,title,subtitle,actor,extra){
    // replaceChildren(null) pinta el texto «null»: el botón extra solo va cuando existe.
    host.replaceChildren(...[iconButton('atras','Volver a Mensajes',goBack),avatar(title,actor),
      h('div',{class:'chat-detail-name'},h('strong',null,title),h('small',null,subtitle)),extra].filter(Boolean));
  }
  function ourHeading(){
    heading($('chatCabecera'),name(other()),window.CHAT_PRESENCE?.()||'',other());
  }
  function ourPresence(){
    const node=$('chatCabecera').querySelector('.chat-detail-name small');
    if(node)node.textContent=window.CHAT_PRESENCE?.()||'';
  }
  function toggleSearch(open){
    $('waHerramientas').hidden=!open;
    $('waLupa')?.setAttribute('aria-expanded',String(open));
    if(open)localQuery.focus();
    else if(localQuery.value){localQuery.value='';void findInside()}
  }
  function importedHeading(chat,data){
    const count=number.format(data.count)+' mensajes';
    const extra=[
      data.unassignedLines?number.format(data.unassignedLines)+(data.unassignedLines===1?' línea sin asignar':' líneas sin asignar'):'',
      data.truncated?'Algunos mensajes se recortaron a 4,000 caracteres':''
    ];
    const search=iconButton('buscar','Buscar en la conversación',()=>toggleSearch($('waHerramientas').hidden));
    search.id='waLupa';
    search.setAttribute('aria-expanded',String(!$('waHerramientas').hidden));
    search.setAttribute('aria-controls','waHerramientas');
    const date=iconButton('fechaChat','Ir a fecha',chooseDate);
    date.id='waFecha';
    heading($('waCabecera'),chat.title,[count,...extra].filter(Boolean).join(' · '),null,
      h('div',{class:'chat-detail-actions'},search,date,iconButton('mas','Cambiar quién eres en este chat',changeAuthor)));
  }
  function drawNotes(){
    $('chatNotas').replaceChildren(...[VIEWER(),other()].map(actor=>{
      const mine=actor===VIEWER();
      // La foto se pinta después y reemplaza el contenido del avatar: el «+» va al lado, no adentro.
      const pic=h('span',{class:'chat-note-pic'},avatar(name(actor),actor));
      if(mine&&!PV_MODE)pic.append(iconButton('plus','Cambiar mi foto de perfil',()=>$('perfilCambiarFoto')?.click()));
      return h('div',{class:'chat-note'},pic,h('small',null,mine?'Tú':name(actor)));
    }));
  }
  function row({title,person,preview,time,actor,open,menu}){
    const line=h('div',{class:'chat-entry'});
    const button=h('button',{type:'button',class:'chat-entry-main',onclick:open},
      avatar(person||title,actor),h('span',{class:'chat-entry-info'},
        h('strong',null,title),
        h('small',null,[person&&person!==title?person:'',short(preview),when(time)].filter(Boolean).join(' · '))));
    line.append(button);
    if(menu)line.append(iconButton('mas','Opciones de '+title,menu));
    return line;
  }
  function drawOurRow(){
    const latest=window.CHAT_PREVIEW?.();
    $('chatNuestro').replaceChildren(row({title:'Nuestro chat',person:name(other()),actor:other(),
      preview:latest?.text||'Abre la conversación',time:latest?.a,open:()=>CHAT_GO('propio')}));
  }
  function drawList(){
    drawOurRow();
    if(!canUse()){$('chatImportados').replaceChildren();return}
    const q=parser.normalize(globalQuery.value.trim());
    $('chatImportados').replaceChildren(...chats.filter(chat=>!q||parser.normalize(chat.title).includes(q))
      .map(chat=>row({title:chat.title,preview:chat.locked?'No se pudo abrir con la llave actual':chat.preview,time:chat.last,
        open:()=>chat.locked?removeDialog(chat):openChat(chat.id),
        menu:()=>removeDialog(chat)})));
  }

  function readIndex(){
    if(listReady||!canUse())return Promise.resolve();
    if(!listJob)listJob=WhatsAppLocal.all().then(entries=>{
      if(!canUse())return;
      chats=entries.sort((a,b)=>b.last-a.last||b.created-a.created);
      listReady=true;
      if(visible&&shownView===null){drawList();scheduleGlobal()}
    }).catch(()=>{if(canUse())sectionNotice('chatImportarEstado','No se pudieron leer los chats locales.')})
      .finally(()=>{listJob=null});
    return listJob;
  }
  async function upgrade(chat){
    const next=await WhatsAppLocal.upgrade(chat);
    if(!canUse())throw new Error('Sesión cerrada');
    if(next!==chat)chats=chats.map(item=>item.key===chat.key?next:item);
    return next;
  }
  function showDialog(title,...nodes){
    $('waTitulo').textContent=title;
    choices.replaceChildren(...nodes,h('button',{type:'button',class:'btn small alt',onclick:()=>dialog.close()},'Cancelar'));
    if(!dialog.open)dialog.showModal();
  }
  NAV_HISTORY.watchDialog(dialog);
  function leaveDialog(){
    NAV_HISTORY.close(dialog.id,true);
    if(dialog.open)dialog.close();
  }
  function authorDialog(data,title,onSelect){
    const options=data.participants.map(({name})=>
      h('button',{type:'button',class:'wa-author',onclick:()=>onSelect(name)},name));
    if(!options.length)options.push(h('button',{type:'button',class:'wa-author',onclick:()=>onSelect('')},'Ver sin alinear'));
    showDialog('¿Quién eres tú en este chat?',h('p',null,title),...options);
  }
  function chatTitle(fileName,data,me){
    const partner=data.participants.filter(p=>p.name!==me);
    return partner.length===1?partner[0].name:
      fileName.replace(/\.(txt|zip)$/i,'').replace(/^Chat de WhatsApp con\s*/i,'').trim()||'Chat importado';
  }

  upload.hidden=PV_MODE;
  upload.innerHTML=icon('redactarChat',26);
  upload.onclick=()=>{if(canUse()&&!importing)fileInput.click()};
  fileInput.onchange=async()=>{
    const file=fileInput.files[0];fileInput.value='';
    if(!file||!canUse()||importing)return;
    importing=true;upload.disabled=true;
    sectionNotice('chatImportarEstado','Leyendo el chat…');
    try{
      const {bytes,name:filename}=await leerWhatsApp(file);
      if(!canUse()||!visible||shownView!==null)return;
      const prepared=await WhatsAppLocal.prepare(bytes,()=>canUse()&&visible&&shownView===null);
      if(!canUse()||!visible||shownView!==null)return;
      const data=prepared.info;
      const size=bytes.byteLength;
      const approx=size>=1024*1024?number.format(Math.round(size/104857.6)/10)+' MB':Math.max(1,Math.round(size/1024))+' KB';
      pendingImport=prepared;
      sectionNotice('chatImportarEstado','');
      authorDialog(data,approx+' aproximadamente · solo en este celular'+(data.truncated?' · Algunos mensajes se recortaron a 4,000 caracteres':''),async me=>{
        if(!pendingImport||!canUse()||importing)return;
        importing=true;upload.disabled=true;
        const current=pendingImport;
        pendingImport=null;
        leaveDialog();
        const last=current.last;
        let chat={id:crypto.randomUUID(),title:chatTitle(filename,data,me),
          me,filename,info:data,bytes:size,created:Date.now(),last:last.timestamp,preview:short(localSummary(last))};
        sectionNotice('chatImportarEstado','Guardando el chat en este celular…');
        try{
          chat=await WhatsAppLocal.save(chat,current.pages);
          await readIndex();
          if(!canUse())return;
          chats=[chat,...chats.filter(other=>other.id!==chat.id)].sort((a,b)=>b.last-a.last||b.created-a.created);
          globalQuery.value='';
          sectionNotice('chatImportarEstado','');
          if(visible&&shownView===null)openChat(chat.id);
        }catch(e){if(canUse())sectionNotice('chatImportarEstado','No se pudo guardar el chat. Revisa el espacio disponible y vuelve a intentar.')}
        finally{importing=false;upload.disabled=false}
      });
    }catch(e){if(canUse()&&visible&&shownView===null)sectionNotice('chatImportarEstado',e.message||'No se pudo abrir el archivo.')}
    finally{importing=false;upload.disabled=false}
  };
  dialog.addEventListener('close',()=>{pendingImport=null});
  function removeDialog(chat){
    if(!canUse())return;
    showDialog('¿Eliminar este chat importado?',h('p',null,chat.title),
      h('button',{type:'button',class:'btn small peligro',onclick:async e=>{
        if(!canUse())return;
        e.currentTarget.disabled=true;
        try{
          await WhatsAppLocal.remove(chat);
          if(!canUse())return;
          leaveDialog();
          chats=chats.filter(item=>item.key!==chat.key);
          if(shownView===chat.id)CHAT_GO(null,true);
          else if(visible){drawList();scheduleGlobal()}
        }catch(err){leaveDialog();if(canUse())sectionNotice('chatImportarEstado','No se pudo eliminar el chat.')}
      }},'Eliminar chat'));
  }

  function snippet(text,range){
    const value=h('span',{class:'wa-snippet'});
    if(!range){value.textContent=short(text);return value}
    const left=Math.max(0,range.start-42), right=Math.min(text.length,range.end+70);
    value.append((left?'…':'')+text.slice(left,range.start),h('mark',null,text.slice(range.start,range.end)),
      text.slice(range.end,right)+(right<text.length?'…':''));
    return value;
  }
  function scheduleGlobal(){
    const token=++searchToken;
    clearTimeout(timer);
    resultBox.replaceChildren();
    resultBox.hidden=true;
    const q=parser.normalize(globalQuery.value.trim());
    if(!visible||shownView!==null||!canUse()||q.length<2)return;
    timer=setTimeout(()=>void globalResults(q,token),220);
  }
  async function globalResults(q,token){
    const list=[];
    const current=()=>token===searchToken&&canUse();
    for(const entry of chats){
      if(!current())return;
      if(entry.locked)continue;
      try{
        const chat=await upgrade(entry);
        for(let n=Math.ceil(chat.info.count/WA_PAGE)-1;n>=0&&current();n--){
          const page=await WhatsAppLocal.read(chat,n);
          if(!current())return;
          for(let i=page.length-1;i>=0;i--){
            const message=page[i];
            if(list.length===GLOBAL_LIMIT&&message.timestamp<=list.at(-1).time)continue;
            const text=localSummary(message), folded=parser.normalize(text);
            if(!folded.includes(q))continue;
            const hit={chat,i:n*WA_PAGE+i,text,time:message.timestamp,range:parser.findMatches(text,q,folded,1)[0]};
            let at=list.findIndex(x=>x.time<hit.time);
            if(at<0)at=list.length;
            list.splice(at,0,hit);
            if(list.length>GLOBAL_LIMIT)list.pop();
          }
          await wait();
        }
      }catch(e){}
    }
    if(!current())return;
    resultBox.replaceChildren(h('h3',null,'En chats importados'),...(list.length?list.map(hit=>
      h('button',{type:'button',class:'wa-result',onclick:()=>openChat(hit.chat.id,hit.i,q)},h('strong',null,hit.chat.title),
        snippet(hit.text,hit.range),h('small',null,when(hit.time)))):[h('p',null,'No se encontraron mensajes.')]));
    resultBox.hidden=false;
  }
  globalQuery.oninput=()=>{drawList();scheduleGlobal()};

  let target=null;
  function openChat(id,index=null,query=''){
    if(!canUse())return;
    target={id,index,query};
    CHAT_GO(id);
  }
  function stopViewer(){
    ++viewToken;
    ++windowJob;
    extending=false;
    ++insideToken;
    clearTimeout(insideTimer);clearTimeout(sliderTimer);clearTimeout(fastTimer);
    active=null;
    seeking=false;
    messages.replaceChildren();
    localQuery.value='';
    $('waHerramientas').hidden=true;
    $('waRapido').classList.remove('show');
    $('waFechaActual').textContent='';
    $('waFinal').hidden=true;
    matches=[];rank=-1;total=0;start=end=0;
  }
  async function showImported(id,request){
    const token=++viewToken;
    sectionNotice('waEstado','Abriendo el chat…');
    await readIndex();
    if(token!==viewToken||!canUse())return;
    let chat=chats.find(x=>x.id===id);
    try{
      if(!chat)throw new Error('No se encontró el chat importado.');
      if(chat.locked)throw new Error('No se pudo abrir con la llave actual');
      chat=await upgrade(chat);
      if(token!==viewToken||!canUse())return;
      const data=chat.info;
      active={chat,data,rows:new Map()};
      importedHeading(chat,data);
      slider.max=String(data.count-1);
      updateMatch();
      sectionNotice('waEstado','');
      $('waFinal').hidden=false;
      await jump(request?.index??data.count-1,request?.index==null?'end':'center');
      if(request?.query&&token===viewToken&&canUse()){
        toggleSearch(true);
        localQuery.value=request.query;
        void findInside(request.index);
      }
    }catch(e){
      if(token===viewToken&&canUse()){
        if(listReady&&!chat){CHAT_GO(null,true);return}
        sectionNotice('waEstado',e.message||'No se pudo abrir el chat importado.');
      }
    }
  }
  window.CHAT_PAINT=view=>{
    if(view===shownView&&visible)return;
    visible=true;
    shownView=view;
    const request=target?.id===view?target:null;
    target=null;
    ++searchToken;
    stopViewer();
    inbox.hidden=!!view;conversation.hidden=view!=='propio';viewer.hidden=!view||view==='propio';
    if(!view){
      $('chatUsuario').textContent=name(VIEWER());
      drawNotes();drawList();void readIndex();scheduleGlobal();
    }else if(view==='propio')ourHeading();
    else if(!PV_MODE&&canUse()){
      heading($('waCabecera'),'Chat importado','',null);
      void showImported(view,request);
    }else if(PV_MODE)CHAT_GO(null,true);
  };
  window.CHAT_SUSPEND=()=>{
    if(!visible)return;
    visible=false;
    ++searchToken;
    stopViewer();
  };
  window.addEventListener('unlocked',()=>{
    if(TABNAV.cur()==='mensajes'){
      shownView=undefined;
      CHAT_PAINT(CHAT_VIEW());
    }
  });
  window.addEventListener('chat-preview',()=>{if(visible&&shownView===null)drawOurRow()});
  for(const event of ['viewerchange','foto-perfil'])window.addEventListener(event,()=>{
    if(!visible)return;
    if(shownView==='propio'){ourHeading();window.CHAT_PAINT_ROWS?.()}
    else if(shownView===null){$('chatUsuario').textContent=name(VIEWER());drawNotes();drawOurRow()}
  });
  for(const event of ['uso','presencia-en-linea'])window.addEventListener(event,ourPresence);
  pollVisible(()=>{if(visible&&shownView==='propio')ourPresence()},60000);
  function clearPrivate(){
    pendingImport=target=null;
    chats=[];listReady=PV_MODE;
    ++searchToken;
    stopViewer();
    if(dialog.open)dialog.close();
    choices.replaceChildren();
    $('waTitulo').textContent='';
    $('chatImportados').replaceChildren();resultBox.replaceChildren();
    globalQuery.value='';
    sectionNotice('chatImportarEstado','');
    sectionNotice('waEstado','');
    $('waCabecera').replaceChildren();
    if(visible&&shownView&&shownView!=='propio'&&!cacheVigente()){
      heading($('waCabecera'),'Chat importado','',null);
      sectionNotice('waEstado','Vuelve a abrir la app para usar la llave actual.');
    }
  }
  window.addEventListener('chats-locales-invalidados',clearPrivate);
  new MutationObserver(()=>{
    if(locked())clearPrivate();
  }).observe(document.body,{attributes:true,attributeFilter:['class']});

  function changeAuthor(){
    if(!active||!canUse())return;
    const {chat,data}=active;
    authorDialog(data,chat.title,async me=>{
      leaveDialog();
      const edited={...chat,me,title:chatTitle(chat.filename,data,me)};
      try{
        await WhatsAppLocal.save(edited);
        if(!canUse())return;
        chats=chats.map(item=>item.id===chat.id?edited:item);
        if(active?.chat.id===chat.id){
          active.chat=edited;
          importedHeading(edited,data);
          repaint();
        }
      }catch(e){if(canUse())sectionNotice('waEstado','No se pudo guardar quién eres en este chat.')}
    });
  }

  function dateRow(msg){return h('div',{class:'ch-day'},dayText(msg))}
  function selected(){
    let low=0, high=matches.length;
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(matches[mid].rank<=rank)low=mid+1;
      else high=mid;
    }
    return matches[low-1];
  }
  function messageRow(index,first){
    const message=active.rows.get(index), text=localSummary(message);
    const previous=active.rows.get(index-1), next=active.rows.get(index+1);
    const group=selected();
    const hits=localQuery.value.trim()?parser.findMatches(text,localQuery.value.trim(),undefined,64):[];
    const contents=h('div',{class:'ch-text'});
    let offset=0;
    for(const [ordinal,hit] of hits.entries()){
      contents.append(text.slice(offset,hit.start),h('mark',{
        class:group?.index===index&&group.rank+ordinal===rank?'wa-match-current':''
      },text.slice(hit.start,hit.end)));
      offset=hit.end;
    }
    contents.append(text.slice(offset));
    const mine=message.sender&&message.sender===active.chat.me;
    const title=message.sender&&!mine&&active.data.participants.length>2?h('strong',{class:'wa-sender'},message.sender):null;
    const gap=(left,right)=>!left||!right||left.dayKey!==right.dayKey||right.timestamp-left.timestamp>=3600000;
    const mineClass=mine?' mine':'', systemClass=message.sender?'':' wa-system';
    const joined=message.sender&&previous?.sender===message.sender&&!gap(previous,message);
    const photo=!mine&&message.sender&&(next?.sender!==message.sender||gap(message,next))?avatar(message.sender):null;
    const row=h('div',{class:'wa-message','data-wa-index':index},
      h('div',{class:'ch-row'+mineClass+systemClass+(joined?' join':'')},photo,
        h('div',{class:'ch-bubble'},title,contents,message.edited?h('small',{class:'ch-meta'},'Editado'):null)));
    if(first||gap(previous,message))row.prepend(dateRow(message));
    return row;
  }
  function fragment(from,to,first=false){
    const part=document.createDocumentFragment();
    for(let i=from;i<to;i++)part.append(messageRow(i,first&&i===from));
    return part;
  }
  function controls(){
    $('waPrevPagina').hidden=start===0;
    $('waSigPagina').hidden=!active||end>=active.data.count;
  }
  async function drawWindow(from,to){
    const token=++windowJob, view=active;
    if(!view||!canUse())return false;
    const left=Math.max(0,from-1), right=Math.min(view.data.count,to+1);
    const rows=new Map();
    try{
      for(let n=Math.floor(left/WA_PAGE);n<=Math.floor((right-1)/WA_PAGE);n++){
        const prev=view.rows;
        const first=Math.max(left,n*WA_PAGE), last=Math.min(right,(n+1)*WA_PAGE);
        const page=prev.has(first)&&prev.has(last-1)?null:await WhatsAppLocal.read(view.chat,n);
        if(token!==windowJob||view!==active||!canUse())return false;
        for(let i=first;i<last;i++)rows.set(i,page?page[i%WA_PAGE]:prev.get(i));
      }
      const point=anchor();
      view.rows=rows;
      start=from;end=to;
      messages.replaceChildren(fragment(from,to,true));
      controls();restoreAnchor(point);
      return true;
    }catch(e){
      if(token===windowJob&&canUse())sectionNotice('waEstado','No se pudo leer esta parte del chat.');
      return false;
    }
  }
  const rowAt=index=>index>=start&&index<end?messages.children[index-start]:null;
  function anchor(){
    const top=scroll.getBoundingClientRect().top;
    const row=[...messages.children].find(row=>row.lastElementChild.getBoundingClientRect().bottom>top);
    return row?{i:Number(row.dataset.waIndex),top:row.lastElementChild.getBoundingClientRect().top}:null;
  }
  function restoreAnchor(point){
    const row=point&&rowAt(point.i);
    if(row)scroll.scrollTop+=row.lastElementChild.getBoundingClientRect().top-point.top;
  }
  async function repaint(){
    if(end>start)await drawWindow(start,end);
  }
  function seekIndex(index){
    if(!active||!canUse())return;
    slider.value=String(index);
    const message=active.rows.get(index);
    let day=message?.dayKey;
    if(!day){
      let low=0, high=active.data.dateIndex.length;
      while(low<high){
        const mid=Math.floor((low+high)/2);
        if(active.data.dateIndex[mid].index<=index)low=mid+1;
        else high=mid;
      }
      day=active.data.dateIndex[low-1]?.dayKey;
    }
    if(!day)return;
    const key=String(day).padStart(8,'0');
    $('waFechaActual').textContent=message?dayText(message):dateFormat.format(
      new Date(Number(key.slice(0,4)),Number(key.slice(4,6))-1,Number(key.slice(6))));
  }
  async function jump(index,align='center'){
    if(!active||!canUse())return;
    const size=active.data.count;
    index=Math.max(0,Math.min(index,size-1));
    if(!rowAt(index)){
      const from=Math.max(0,Math.min(index-Math.floor(PAGE/2),size-PAGE));
      if(!await drawWindow(from,Math.min(from+PAGE,size)))return;
    }
    if(!canUse()||!rowAt(index))return;
    const row=rowAt(index).lastElementChild.getBoundingClientRect();
    if(align==='end')scroll.scrollTop=scroll.scrollHeight;
    else scroll.scrollTop+=row.top-scroll.getBoundingClientRect().top-(scroll.clientHeight-row.height)/2;
    seekIndex(index);
  }
  async function extend(direction){
    if(!active||extending||!canUse())return;
    const view=active;
    const from=direction<0?Math.max(0,start-PAGE):Math.max(start,Math.min(active.data.count,end+PAGE)-WINDOW);
    const to=direction<0?Math.min(end,from+WINDOW):Math.min(active.data.count,end+PAGE);
    if(from===start&&to===end)return;
    extending=true;
    try{await drawWindow(from,to)}finally{if(active===view)extending=false}
  }
  function showFast(){
    $('waRapido').classList.add('show');
    clearTimeout(fastTimer);
    fastTimer=setTimeout(()=>$('waRapido').classList.remove('show'),1300);
  }
  scroll.addEventListener('scroll',()=>{
    if(scrollFrame||seeking)return;
    scrollFrame=requestAnimationFrame(()=>{
      scrollFrame=0;
      if(!active||seeking||!canUse())return;
      showFast();
      if(scroll.scrollTop<150&&start>0)void extend(-1);
      else if(scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<150)void extend(1);
      const bottom=end===active.data.count&&scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<2;
      seekIndex(bottom?end-1:anchor()?.i??start);
    });
  },{passive:true});
  $('waPrevPagina').onclick=()=>extend(-1);
  $('waSigPagina').onclick=()=>extend(1);
  $('waFinal').onclick=()=>{if(active)jump(active.data.count-1,'end')};
  slider.oninput=()=>{
    if(!active)return;
    const index=Number(slider.value);
    seeking=true;showFast();seekIndex(index);
    clearTimeout(sliderTimer);
    sliderTimer=setTimeout(async()=>{await jump(index);seeking=false},75);
  };
  slider.onchange=async()=>{
    clearTimeout(sliderTimer);
    await jump(Number(slider.value));seeking=false;
  };
  function chooseDate(){
    if(!active||!canUse())return;
    const current=active.rows.get(Number(slider.value))||active.rows.values().next().value;
    if(!current)return;
    const key=String(current.dayKey).padStart(8,'0');
    const date=h('input',{type:'date',required:true,value:key.slice(0,4)+'-'+key.slice(4,6)+'-'+key.slice(6)});
    const error=h('small',{role:'status'});
    const form=h('form',{onsubmit:e=>{
      e.preventDefault();
      const target=Number(date.value.replaceAll('-',''));
      let closest;
      for(const day of active.data.dateIndex)if(day.dayKey>=target&&(!closest||day.dayKey<closest.dayKey))closest=day;
      if(!closest){error.textContent='No hay mensajes en esa fecha ni después.';return}
      dialog.close();jump(closest.index);
    }},h('label',null,'Fecha ',date),h('button',{type:'submit',class:'btn small'},'Ir a la fecha'),error);
    showDialog('Ir a fecha',form);
  };
  function updateMatch(){
    $('waAnterior').disabled=$('waSiguiente').disabled=!total;
    $('waCoincidencias').textContent=total?number.format(rank+1)+' de '+number.format(total):
      localQuery.value.trim()?'Sin coincidencias':'';
  }
  async function goMatch(next){
    if(!total||!canUse())return;
    rank=(next+total)%total;
    const hit=selected();
    updateMatch();
    if(rowAt(hit.index))await repaint();
    await jump(hit.index);
    if(!canUse())return;
    const mark=rowAt(hit.index)?.querySelector('.wa-match-current');
    if(mark)scroll.scrollTop+=mark.getBoundingClientRect().top-scroll.getBoundingClientRect().top-scroll.clientHeight/2;
    updateMatch();
  }
  async function findInside(preferred=null){
    const token=++insideToken, q=parser.normalize(localQuery.value.trim());
    const view=active;
    if(!view||!canUse())return;
    const current=()=>token===insideToken&&active===view&&canUse();
    const found=[];
    let count=0;
    try{
      if(q)for(let n=0;n<Math.ceil(view.data.count/WA_PAGE)&&current();n++){
        const page=await WhatsAppLocal.read(view.chat,n);
        if(!current())return;
        for(const [i,msg] of page.entries()){
          const text=parser.normalize(localSummary(msg));
          let hits=0,offset=0;
          while((offset=text.indexOf(q,offset))!==-1){hits++;offset+=q.length}
          if(hits){found.push({index:n*WA_PAGE+i,rank:count});count+=hits}
        }
        await wait();
      }
    }catch(e){return}
    if(!current())return;
    matches=found;total=count;
    if(total){goMatch(found.find(x=>x.index===preferred)?.rank??total-1)}
    else{rank=-1;repaint();updateMatch()}
  }
  localQuery.oninput=()=>{
    ++insideToken;clearTimeout(insideTimer);
    insideTimer=setTimeout(()=>void findInside(),150);
  };
  localQuery.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();goMatch(rank+(e.shiftKey?-1:1))}
  };
  $('waAnterior').onclick=()=>goMatch(rank-1);
  $('waSiguiente').onclick=()=>goMatch(rank+1);
  if(TABNAV.cur()==='mensajes')CHAT_PAINT(CHAT_VIEW());
})();
