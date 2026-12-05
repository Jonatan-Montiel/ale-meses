/* ====== Recuerdos (foto + nota) para lo que ya hicimos ====== */
const MEMO=(()=>{
  const m=document.getElementById('memoM'), img=document.getElementById('memoImg'), N=document.getElementById('memoN'), ed=document.getElementById('memoEdit'),
    file=document.getElementById('memoFile'), txt=document.getElementById('memoTxt'), st=document.getElementById('memoSt'), save=document.getElementById('memoSave'), pick=document.getElementById('memoPickTxt');
  let cur=null, cb=null, blob=null;
  document.getElementById('memoX').onclick=()=>m.classList.remove('open'); m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open')});
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;st.textContent='Preparando foto…';
    try{blob=await GG.shrink(f);img._photoStatus?.remove();img._photoStatus=null;img.style.display='block';blobBg(img,blob);pick.textContent='Cambiar foto';st.textContent=''}catch(e){st.textContent='No pude leer esa foto, prueba con otra'}};
  save.onclick=async()=>{
    if(!cur)return; save.disabled=true; st.textContent='Guardando…';
    try{ avisar(`📷 ${C.ella} guardó un recuerdo de: ${cur.t}`,'recuerdo'); if(blob)cur.ph=await GG.newPhoto(blob); cur.n=txt.value.trim().slice(0,300); cur.u=Date.now(); m.classList.remove('open'); burst(25); cb&&cb(); }
    catch(e){st.textContent='No se pudo guardar, intenta de nuevo'}
    save.disabled=false;
  };
  function open(x,changed,editNow){
    cur=x; cb=changed; blob=null; st.textContent=''; pick.textContent=x.ph?'Cambiar foto':'Elegir foto';
    document.getElementById('memoT').textContent=x.t+(x.d?' ('+fmtDia(x.d)+')':'');
    txt.value=x.n||''; N.textContent=x.n?'“'+x.n+'”':''; img.style.display=x.ph?'block':'none'; img.style.backgroundImage='';
    img._photoStatus?.remove();img._photoStatus=null;
    if(x.ph)loadPhotoInto(img,()=>GG.photo(x.ph));
    const eb=document.getElementById('memoEditBtn');
    ed.style.display=editNow?'block':'none'; N.style.display=editNow?'none':'block'; eb.style.display=editNow?'none':'';
    eb.onclick=()=>{ed.style.display='block';N.style.display='none';eb.style.display='none'};
    m.classList.add('open');
  }
  return {open};
})();

/* ====== Tableros tipo kanban (planes y aprender) ====== */
function makeBoard(B){
  const CFG=C.kanban||{}, CACHE=B.cache, FILE=B.file, $=id=>document.getElementById(B.p+id);
  const nowT=()=>Date.now(), uid=()=>nowT().toString(36)+Math.random().toString(36).slice(2,7);
  let cards=[]; try{cards=JSON.parse(localStorage.getItem(CACHE)||'null')||[]}catch(e){}
  if(!cards.length&&!CFG.gist){cards=(B.seed||[]).map(t=>({id:uid(),t:FILL(t),c:'p',a:nowT(),u:0}))}
  const P=$('P'), Dn=$('D'), st=$('St');
  const fmtD=t=>{const d=new Date(t);return d.toLocaleDateString('es-MX',d.getFullYear()===new Date().getFullYear()?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'2-digit'})};
  const remote=!!(CFG.gist&&CFG.token);
  const say=t=>st.textContent=t;
  const keep=()=>{if(PV_MODE)return;try{localStorage.setItem(CACHE,JSON.stringify(cards));if(CACHE==='planes-cache')window.dispatchEvent(new Event('cache-recuerdos'))}catch(e){}};
  function merge(a,b){const m={};[...a,...b].forEach(x=>{if(!m[x.id]||(x.u||0)>(m[x.id].u||0))m[x.id]=x});return Object.values(m)}
  function render(){
    const live=cards.filter(x=>!x.x&&NEWER(x,B.cut));
    const pend=live.filter(x=>x.c==='p').sort((a,b)=>a.a-b.a), done=live.filter(x=>x.c==='d').sort((a,b)=>(b.d||0)-(a.d||0));
    $('Np').textContent=pend.length; $('Nd').textContent=done.length;
    P.innerHTML=''; Dn.innerHTML='';
    if(!pend.length)P.innerHTML='<div class="kb-empty">'+B.emptyP+'</div>';
    if(!done.length)Dn.innerHTML='<div class="kb-empty">'+B.emptyD+'</div>';
    pend.forEach(x=>P.append(card(x))); done.forEach(x=>Dn.append(card(x)));
  }
  function card(x){
    const el=document.createElement('div'); el.className='kb-card'; el.draggable=true; el.dataset.id=x.id;
    const t=document.createElement('div'); t.className='kb-t'; t.textContent=x.t;
    const f=document.createElement('div'); f.className='kb-f';
    const d=document.createElement('span'); d.className='kb-d'; d.textContent=x.c==='d'?('✓ '+fmtD(x.d||x.u)):fmtD(x.a);
    const b=document.createElement('div'); b.className='kb-b';
    const mv=document.createElement('button'); mv.className=x.c==='p'?'go':''; mv.title=x.c==='p'?B.doneTitle:'Regresar a pendientes'; buttonIcon(mv,x.c==='p'?'check':'undo',mv.title);
    mv.onclick=()=>move(x.id,x.c==='p'?'d':'p');
    const ed=document.createElement('button'); buttonIcon(ed,'editar','Editar'); ed.title='Editar';
    ed.onclick=()=>{t.contentEditable='true';t.focus();const r=document.createRange();r.selectNodeContents(t);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)};
    t.addEventListener('blur',()=>{if(t.contentEditable!=='true')return;t.contentEditable='false';const v=t.textContent.trim().slice(0,160);
      if(v&&v!==x.t){x.t=v;x.u=nowT();changed()}else t.textContent=x.t});
    t.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();t.blur()}});
    const del=document.createElement('button'); buttonIcon(del,'trash','Borrar'); del.title='Borrar';
    del.onclick=()=>confirmAction(del,remote?'Borrar para los dos':'Borrar de este celular',()=>{
      const cur=cards.find(y=>y.id===x.id);if(!cur||cur.x)return;cur.x=1;cur.u=nowT();changed()});
    b.append(mv,ed,del); f.append(d,b); el.append(t,f);
    if(B.rate&&x.c==='d'){const r=x.r||{}, vw=VIEWER(), box=document.createElement('div'); box.className='kb-rate';
      [['ella',C.ella],['yo',C.yo]].forEach(([w,nm])=>{const row=document.createElement('div');row.className='kb-rr';const l=document.createElement('span');l.textContent=nm;row.append(l);
        for(let i=1;i<=5;i++){const sb=document.createElement('button');sb.type='button';sb.className='kb-star'+(i<=(r[w]||0)?' on':'');sb.textContent='★';sb.setAttribute('aria-label',w===vw?'Calificar con '+i+' de 5 estrellas':'Calificación de '+nm+': '+(r[w]||0)+' de 5 estrellas');
          if(w===vw)sb.onclick=()=>{x.r=Object.assign({},x.r,{[w]:i});x.u=nowT();avisar(`⭐ ${C.ella} calificó «${x.t}» con ${i} de 5 estrellas`,B.avTipo);changed()};else sb.disabled=true;row.append(sb)}
        box.append(row)}); el.append(box)}
    if(x.c==='d'&&GG.on&&!B.noMemo){
      if(x.ph||x.n){
        if(x.ph){const im=document.createElement('div');im.className='kb-mem';loadPhotoInto(im,async()=>{const url=await GG.photo(x.ph);if(url)keyboardClick(im,'Ver foto del recuerdo');return url});im.onclick=()=>MEMO.open(x,changed);el.append(im)}
        if(x.n){const n=document.createElement('div');n.className='kb-memn';n.textContent='“'+x.n+'”';keyboardClick(n,'Ver recuerdo: '+x.n);n.onclick=()=>MEMO.open(x,changed);el.append(n)}
      }else{const r=document.createElement('button');buttonIcon(r,'camera','Agregar recuerdo');r.title='Agregar recuerdo';r.onclick=()=>MEMO.open(x,changed,true);b.prepend(r)}
    }
    el.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',x.id);e.dataTransfer.effectAllowed='move'});
    return el;
  }
  function move(id,c){const x=cards.find(y=>y.id===id);if(!x||x.c===c)return;x.c=c;x.u=nowT();if(c==='d'){avisar(`${B.avDone} ${x.t}`,B.avTipo);x.d=nowT();burst(30);if(window.confetti)confetti(70)}changed()}
  document.querySelectorAll('#'+B.sec+' .kb-col').forEach(col=>{
    col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('over')});
    col.addEventListener('dragleave',()=>col.classList.remove('over'));
    col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('over');move(e.dataTransfer.getData('text/plain'),col.dataset.c)});
  });
  $('Form').addEventListener('submit',e=>{
    e.preventDefault(); const i=$('In'), v=i.value.trim().slice(0,160); if(!v)return;
    cards.push({id:uid(),t:v,c:'p',a:nowT(),u:nowT()}); avisar(`${B.avNew} ${v}`,B.avTipo); i.value=''; burst(10); changed();
  });
  /* --- sincronización cifrada (gist privado) --- */
  /* misma ruta que el resto (GG): GET fresco + mezcla justo antes de escribir; formato {cards} intacto */
  const pull=async()=>{const r=await GG.pull(FILE);return (r&&r.cards)||[]};
  let timer=null, busy=false, again=false;
  async function sync(){
    if(!remote)return; if(busy){again=true;return} busy=true; say(navigator.onLine===false?PENDIENTE_SIN_RED:'Guardando…');
    try{
      await GG.update(FILE,r=>{cards=merge(cards,r?.cards||[]);return {cards}},
        (written,remote)=>GG.contains(written.cards,remote?.cards));
      GG.ok('kb:'+FILE);keep();render();say('Guardado. '+C.yo+' también lo ve');
    }
    catch(e){say(navigator.onLine===false?PENDIENTE_SIN_RED:'No se pudo guardar ahorita, lo intento de nuevo en un momento');GG.retry('kb:'+FILE,sync)}
    busy=false; if(again){again=false;sync()}
  }
  if(remote)GG.pending(FILE,sync,1800);
  function changed(){keep();render(); if(remote){if(navigator.onLine===false)say(PENDIENTE_SIN_RED);clearTimeout(timer);timer=setTimeout(sync,700)} else say('Guardado en este celular')}
  async function refresh(){ if(!remote)return; try{const r=await pull();const before=JSON.stringify(cards);cards=merge(cards,r);keep();if(JSON.stringify(cards)!==before)render();say('Al día')}catch(e){} }
  render(); say(remote?'Cargando…':'Guardado en este celular');
  if(remote){refresh().then(()=>{ if(cards.some(x=>(x.u||0)===0)){cards.forEach(x=>x.u=x.u||nowT());sync()} });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
    window.addEventListener('online',sync);}
}
makeBoard({avTipo:'plan',avNew:'📝 '+C.ella+' agregó un plan:',avDone:'🎉 ¡Lo logramos! '+C.ella+' marcó como hecho:',sec:'planes',p:'kb',cut:'rpl',file:'planes.bin',cache:'planes-cache',seed:C.lista,emptyP:'¿qué hacemos? escríbelo arriba',emptyD:'aquí irán nuestros recuerdos',doneTitle:'¡Lo hicimos!'});
makeBoard({avTipo:'peli',avNew:'🍿 '+C.ella+' quiere que veamos:',avDone:'✅ Ya la vimos: '+C.ella+' marcó',sec:'pelis',p:'pl',cut:'rpe',file:'pelis.bin',cache:'pelis-cache',seed:[],emptyP:'¿qué vemos? escríbelo arriba',emptyD:'aquí irá todo lo que ya vimos juntos',doneTitle:'¡Ya la vimos!',rate:true,noMemo:true});
makeBoard({avTipo:'aprender',avNew:'📚 '+C.ella+' quiere que aprendamos:',avDone:'🎓 ¡Ya lo aprendimos! '+C.ella+' marcó:',sec:'aprender',p:'ap',cut:'rap',file:'aprender.bin',cache:'aprender-cache',seed:[],emptyP:'¿qué aprendemos? escríbelo arriba',emptyD:'aquí irá todo lo que ya aprendimos juntos',doneTitle:'¡Ya lo aprendimos!'});

