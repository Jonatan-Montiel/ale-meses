/* ====== Pestañas ====== */
const pendingSince=new Map();
(function(){
  const J=VIEWER()==='yo';
  const TABS=[['inicio','🏠','Inicio',['inicio','contador','hoy','aniversario','sanvalentin','cumple','cumpleyo','racha','resumen','insignias','animo','termo','sello','horoscopo','pregunta','profunda','pense','extrano','tablero','noches','undia','mapa','final']],
    ['nosotros','💑','Nosotros',['detalles','cancion','momentos','albumes','polaroid','historia','diario','libro','luna','cielo','constelacion','arbol','sorpresas','capsula']],
    ['cartas','💌','Cartas',['carta','cartames','juntos','abrela','buzon','voz','chat','botella','pizarra','escribir','razones','galleta','medidor','abrazo','tregua']],
    ['juegos','🎮','Juegos',['probable','fotoreto','elige','debo','corazones','rasca','vales','memorama','rompecabezas','adivina','ruleta','comida']],
    ['planes','📝','Planes',['planes','calendario','viene','promesa','lista','bingo','aprender','pelis','recetas','reto','deseos']],
    ['avisos','🔔','Avisos',['misavisos']]];
  const nav=document.querySelector('nav'); nav.innerHTML=''; nav.classList.add('tabbar');
  TABS.forEach(([k,,,ids])=>ids.forEach(id=>{const s=document.getElementById(id);if(s)s.dataset.tab=k}));
  document.querySelectorAll('main section').forEach(s=>{if(!s.dataset.tab)s.dataset.tab='inicio'});
  {const O=(C.ocultas&&typeof C.ocultas==='object')?C.ocultas:{}, E=VIEWER()==='ella';
    const PZ={'p-frase':['#finalQ','#moreLove','#loveMsg'],'p-creditos':['#crBtn'],'p-wa':['#wa'],'p-ver':['#verBox']};
    const box=el=>el&&(el.id==='crBtn'?el.parentNode:el.id==='wa'?el.closest('details'):el);
    Object.entries(O).forEach(([id,v])=>{if(!(v==='dos'||(v==='ella'&&E)))return;
      if(PZ[id])PZ[id].forEach(q=>{const e=box(document.querySelector(q));if(e)e.classList.add('oculta')});
      else{const s=document.getElementById(id);if(s)s.classList.add('oculta')}})}
  const GRP={inicio:[['hoy','Hoy'],['logros','Logros',['racha','resumen','insignias','mapa']]],
    nosotros:[['rec','Recuerdos',['momentos','albumes','polaroid','historia','diario','libro']],['det','Detalles',['detalles','cancion']],['esp','Especiales',['luna','cielo','constelacion','arbol','sorpresas','capsula']]],
    cartas:[['leer','Leer',['carta','cartames','juntos','abrela','escribir','razones','galleta','medidor']],['escr','Escribir',['botella','pizarra']],['msj','Mensajes',['buzon','voz','tregua','abrazo']],['chat','Chat',['chat']]],
    juegos:[['dia','Diarios',['probable','fotoreto','elige','corazones']],['jugar','Jugar',['memorama','rompecabezas','adivina','ruleta','comida']],['prem','Premios',['rasca','vales','debo']]],
    planes:[['pl','Planes',['planes','calendario','viene','promesa','lista','bingo']],['ideas','Ideas',['aprender','pelis','recetas','reto','deseos']]]};
  Object.entries(GRP).forEach(([t,gs])=>{const def=gs.find(g=>!g[2])||gs[0];document.querySelectorAll('main section').forEach(s=>{if(s.dataset.tab!==t)return;const g=gs.find(g=>g[2]&&g[2].includes(s.id));s.dataset.grp=(g||def)[0]})});
  const curG={}; try{Object.assign(curG,JSON.parse(sessionStorage.getItem('grp')||'{}'))}catch(e){}
  const saveG=()=>{if(PV_MODE)return;try{sessionStorage.setItem('grp',JSON.stringify(curG))}catch(e){}};
  const isOff=s=>s.hidden||s.classList.contains('oculta')||s.classList.contains('fuera');
  const gVis=(t,k)=>[...document.querySelectorAll('main section')].some(s=>s.dataset.tab===t&&s.dataset.grp===k&&!isOff(s));
  const gOf=t=>{const gs=GRP[t];if(!gs)return null;if(gs.some(g=>g[0]===curG[t])&&gVis(t,curG[t]))return curG[t];const v=gs.find(g=>gVis(t,g[0]));return (v||gs[0])[0]};
  const subBar=document.createElement('div'); subBar.className='subtabs'; document.querySelector('main').prepend(subBar);
  const topActions=document.createElement('div');topActions.className='top-actions';
  [['buscar','Todas las secciones',()=>window.IDX_OPEN?.()],['vamos','Cómo vamos',()=>window.PR_OPEN?.()],['tema','Cambiar tema',()=>window.TEMA_OPEN?.()]].forEach(([ic,label,action])=>{
    const b=document.createElement('button');b.type='button';b.className='bell'+(ic==='vamos'?' pr-b':'');
    b.innerHTML=icoSVG(ic,18);iconLabel(b,label);b.onclick=action;topActions.append(b);
  });
  document.body.append(topActions);
  /* Los botones de la derecha siempre a la altura de la campana (en «página inactiva» algunos celulares los bajaban de más) */
  {let dy=0,q=false;const bell=document.querySelector('body>.bell');
    const alinear=()=>{q=false;if(!bell||!bell.getClientRects().length||!topActions.getClientRects().length){return}
      const real=topActions.getBoundingClientRect().top-dy, quiero=bell.getBoundingClientRect().top+(bell.offsetHeight-topActions.offsetHeight)/2;
      const n=Math.round(quiero-real);if(Math.abs(n-dy)>1){dy=n;topActions.style.transform=dy?`translateY(${dy}px)`:''}};
    const pedir=()=>{if(!q){q=true;requestAnimationFrame(alinear)}};
    try{new MutationObserver(pedir).observe(document.body,{attributes:true,attributeFilter:['class']});
      new MutationObserver(pedir).observe(document.documentElement,{attributes:true,attributeFilter:['style','data-letra-grande']})}catch(e){}
    window.addEventListener('resize',pedir);setTimeout(pedir,300);setTimeout(pedir,1500)}
  const zbChat=document.getElementById('zbChat'), zbHome=document.getElementById('zbHome');
  zbChat.innerHTML=icoSVG('zumbido',19);
  [zbChat,zbHome].forEach(b=>{b.disabled=PV_MODE;b.onclick=()=>{if(!PV_MODE)window.ZUMBIDO?.()}});
  window.ZB_PAINT?.();
  {let on=null,q=false;const sc=()=>{q=false;const v=window.scrollY>4;if(v!==on){on=v;subBar.classList.toggle('sc',v)}};window.addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(sc)}},{passive:true});sc()}
  const PK={botella:'botella',cartames:'cartames',dibujo:'pizarra',fotocom:'momentos',fotoreto:'fotoreto',likes:'buzon',notas:'buzon',pregunta:'pregunta',probable:'probable',resumen:'resumen',reto:'reto',voz:'voz'};
  const sidOf=x=>x.sid||PK[x.k]||(/^dt-/.test(x.k)?'detalles':/^pj-/.test(x.k)?(PJSEC[x.k.slice(3)]||'vales'):(!x.act&&document.getElementById(x.k))?x.k:null);
  let DOT=new Set(), activeSub=null, subFrame=0;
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
      if(keepActive){subBar.querySelector('.cur')?.scrollIntoView({inline:'nearest',block:'nearest'});activeSub=cur+':'+gOf(cur)}
      paintSubEdges();
    });
  }
  window.addEventListener('resize',()=>fitSub(true));
  function renderSub(){
    subBar.innerHTML=''; const gs=GRP[cur]||[], g=gOf(cur);
    gs.filter(([k])=>[...document.querySelectorAll('main section')].some(s=>s.dataset.tab===cur&&s.dataset.grp===k&&!isOff(s))).forEach(([k,l])=>{const b=document.createElement('button');b.type='button';b.textContent=l.replace(/^[^\p{L}\p{N}]+/u,'').trim();b.className=(k===g?'cur':'')+([...DOT].some(id=>{const s=document.getElementById(id);return s&&s.dataset.tab===cur&&s.dataset.grp===k})&&k!==g?' dot':'');b.onclick=()=>setGrp(cur,k);subBar.append(b)});
    topActions.querySelector('.pr-b').hidden=!window.PR_ON;
    topActions.querySelector('.pr-b').classList.toggle('live',!!window.PR_LIVE);
    subBar.classList.toggle('solo',subBar.querySelectorAll(':scope>button').length<2);
    const key=cur+':'+g;fitSub(key!==activeSub);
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
  function apply(){
    const g=gOf(cur), sections=document.querySelectorAll('main section');
    sections.forEach(s=>s.classList.toggle('tab-off',s.dataset.tab!==cur||(!!g&&!!s.dataset.grp&&s.dataset.grp!==g)));
    sections.forEach(initVisibleSection);
    renderSub();renderEmpty();
  }
  function setGrp(t,k,keep){
    const anterior=gOf(t);
    curG[t]=k;saveG();
    if(t===cur){
      apply();
      if(gOf(t)!==anterior)registrarAperturasAle('grupo:'+t+':'+gOf(t));
      if(!keep)window.scrollTo(0,0);
      window.dispatchEvent(new Event('resize'));
    }
  }
  function dots(){DOT=new Set();try{(window.PEND_VIS?PEND_VIS():PEND.all()).forEach(x=>{if(!x||!(x.n>0))return;const id=sidOf(x);if(id&&id!=='inicio'&&document.getElementById(id)&&!isOff(document.getElementById(id)))DOT.add(id)})}catch(e){}
    const tabs=new Set([...DOT].map(id=>document.getElementById(id).dataset.tab));
    nav.querySelectorAll('button').forEach(b=>b.classList.toggle('dot',tabs.has(b.dataset.k)&&b.dataset.k!==cur));renderSub()}
  window.SEC_OF=sidOf; window.TABNAV={GRP,TABS,gOf,setGrp,cur:()=>cur,dots:()=>DOT,refresh:()=>dots()};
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
  let cur=null;
  function setTab(k,keep){
    if(!nav.querySelector('button[data-k="'+k+'"]')){const f=nav.querySelector('button[data-k]');k=f?f.dataset.k:'inicio'}
    if(k===cur)return; cur=k;
    apply();
    registrarAperturasAle('tab:'+k,gOf(k)?'grupo:'+k+':'+gOf(k):null);
    nav.querySelectorAll('button').forEach(b=>b.classList.toggle('cur',b.dataset.k===k));
    if(!PV_MODE)try{sessionStorage.setItem('tab',k)}catch(e){}
    if(!keep)window.scrollTo(0,0);
    window.dispatchEvent(new Event('resize'));
    dots();
  }
  const gestureMain=document.querySelector('main');
  const gestureControls='#momentos, .lb-frame, #calendario, .pend-i, .pend-ov, .subtabs, .ed-panel, .ch-bubble, .ch-compose, .voice-note-editor, #voz, input, textarea, select, canvas, [contenteditable], [role="slider"]';
  const gestureOverlays=overlaysCandado+', dialog[open], [aria-modal="true"], [role="dialog"].open, #hoyOv.open, .th-sheet.open, .pr-sheet.open, .pend-ov.open, .ed-panel.open, .idx-ov, .an-ov, .al-ov, .al-big, .celebrate.open, .sh-ask';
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
  function buildNav(){
    nav.querySelectorAll('button[data-k]').forEach(b=>b.remove());
    const ed=nav.querySelector('.tab-ed');
    TABS.forEach(([k,i,n])=>{if(![...document.querySelectorAll('main section')].some(s=>s.dataset.tab===k&&!isOff(s)))return;const b=document.createElement('button');b.dataset.k=k;b.innerHTML=`<span>${icoSVG(k)}</span><b class="tb-l">${esc(n)}</b>`;b.setAttribute('aria-label',n);b.title=n;b.onclick=()=>setTab(k);if(ed)nav.insertBefore(b,ed);else nav.append(b)});
  }
  buildNav();
  {const secs=[...document.querySelectorAll('main section')], sig=()=>secs.map(s=>isOff(s)?1:0).join(''); let lastS=sig();
   const chk=()=>{const n=sig();if(n!==lastS){lastS=n;try{window.TABNAV.rebuild()}catch(e){}}};
   secs.forEach(s=>{try{new MutationObserver(chk).observe(s,{attributes:true,attributeFilter:['hidden','class']})}catch(e){}})}
  window.TABNAV.rebuild=()=>{buildNav();nav.querySelectorAll('button[data-k]').forEach(b=>b.classList.toggle('cur',b.dataset.k===cur));apply();dots();window.dispatchEvent(new Event('secciones-visibles'))};
  const orig=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(...a){try{const s=this.closest&&this.closest('main section');
    if(s&&(isOff(s)||this.closest('.oculta')||!nav.querySelector('button[data-k="'+s.dataset.tab+'"]'))){setTab('inicio');window.scrollTo(0,0);return}
    if(s){
    const tab=s.dataset.tab, group=s.dataset.grp;
    const groupChanged=group&&GRP[tab]&&gOf(tab)!==group;
    if(groupChanged){curG[tab]=group;saveG()}
    if(tab&&tab!==cur)setTab(tab,true);
    else if(groupChanged){
      apply();
      registrarAperturasAle('grupo:'+tab+':'+group);
    }
    if(sectionActive(s)&&s.id)registrarAperturasAle('sec:'+s.id);
    renderEmpty();
    if(s.classList.contains('is-empty')){
      s.classList.add('empty-open');
      emptyCard.querySelector(`[aria-controls="${s.id}"]`)?.setAttribute('aria-expanded','true');
    }
    if(s.classList.contains('dash-sec')&&!s.classList.contains('dash-open')&&window.DASH_OPEN)DASH_OPEN(s.id,true)}}catch(e){}return orig.apply(this,a)};
  PEND.on(dots);
  window.GOTO=id=>{if(id==='parajon'){const p=(window.PEND_VIS?PEND_VIS():[]).find(x=>/^pj-/.test(x.k)&&x.n>0);if(window.DUO_GO){DUO_GO(p?PJSEC[p.k.slice(3)]:'vales','a');return}}const s=document.getElementById(id);if(s)s.scrollIntoView({behavior:'smooth'})};
  let legacyGo=new URLSearchParams(location.search).get('ir')==='parajon'||location.hash==='#parajon'?'parajon':'';
  const after=()=>{const g=window.__goAfterUnlock||legacyGo,sh=window.__pendingShare;window.__goAfterUnlock=window.__pendingShare=null;legacyGo='';if(!g&&!sh)return;
    const ov=document.getElementById('hoyOv');if(ov&&ov.classList.contains('open'))document.getElementById('hoyBtn').click();
    setTimeout(()=>{if(sh&&window.__sharePhotos)__sharePhotos(sh);else if(g)(window.GO_ANY||GOTO)(g)},ov&&ov.classList.contains('open')?600:100)};
  window.addEventListener('unlocked',()=>setTimeout(after,900));
  const off=document.createElement('div');off.className='offline';off.setAttribute('role','status');document.body.append(off);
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
  setTab(nav.querySelector('button[data-k="'+start+'"]')?start:'inicio');
})();

