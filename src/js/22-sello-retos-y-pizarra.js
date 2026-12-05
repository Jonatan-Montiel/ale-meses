/* ====== Sello del día ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const E=[['☀️','Soleado'],['🥰','Con cariño'],['🥳','De celebración'],['😌','En calma'],['😴','Con sueño'],['🌧️','Lluvioso'],['😤','Con frustración'],['🤒','Con malestar'],['💼','De trabajo'],['📚','De estudio'],['🍕','De pizza'],['🏃','De ejercicio'],['🎮','De videojuegos'],['🛋️','De descanso'],['✈️','De viaje'],['🎉','De fiesta'],['🥺','Sensible'],['💪','Con energía']];
  const S=SHARED('sellos.bin','s','sellos-cache',900,render);
  const get=(d,w)=>S.all().find(x=>x.id===d+':'+w&&!x.x);
  let mo=null;
  function render(){
    const now=MXD(), d=DK(now), mine=get(d,me), o=get(d,oth);
    const p=$('slPick'); p.innerHTML='';
    E.forEach(([e,label])=>{const b=document.createElement('button');b.textContent=e;b.setAttribute('aria-label','Elegir sello: '+label);b.className=mine&&mine.e===e?'on':'';b.onclick=()=>{const id=d+':'+me,ex=S.all().find(x=>x.id===id);if(ex&&ex.e===e&&!ex.x)return;
      if(ex){ex.e=e;ex.x=0;ex.u=Date.now();S.save()}else S.add({id,d,w:me,e,a:Date.now(),u:Date.now()});burst(6);avisar(`🗓️ ${C.ella} eligió el sello de su día: ${e}`,'sello')};p.append(b)});
    $('slSt').innerHTML=(mine?`Tu sello de hoy: <b>${esc(mine.e)}</b>.`:'¿Cómo resumirías tu día?')+(o?` ${esc(nm(oth))}: <b>${esc(o.e)}</b>`:` ${esc(nm(oth))} todavía no elige`);
    if(!mo)mo=new Date(now.getFullYear(),now.getMonth(),1);
    const y=mo.getFullYear(),m=mo.getMonth(), first=(new Date(y,m,1).getDay()+6)%7, days=new Date(y,m+1,0).getDate();
    const cal=$('slCal'); cal.innerHTML=`<div class="sl-mh"><button aria-label="Mes anterior">‹</button><span>${mo.toLocaleDateString('es-MX',{month:'long',year:'numeric'})}</span><button aria-label="Mes siguiente">›</button></div><div class="sl-g">${['L','M','M','J','V','S','D'].map(x=>`<div class="h">${x}</div>`).join('')}</div><div class="sl-leg">en cada día: ${esc(C.ella)} y ${esc(C.yo)}</div>`;
    const g=cal.querySelector('.sl-g');
    for(let i=0;i<first;i++)g.append(document.createElement('div'));
    for(let i=1;i<=days;i++){const k=y+'-'+String(m+1).padStart(2,'0')+'-'+String(i).padStart(2,'0'),a=get(k,'ella'),b=get(k,'yo'),c=document.createElement('div');
      c.className='d'+(k===d?' today':''); c.innerHTML=`<span class="n">${i}</span><span class="e">${a?esc(a.e):''}${b?esc(b.e):''}</span>`; g.append(c)}
    const [pv,nx]=cal.querySelectorAll('.sl-mh button'); pv.onclick=()=>{mo=new Date(y,m-1,1);render()};
    nx.disabled=y===now.getFullYear()&&m===now.getMonth(); nx.style.opacity=nx.disabled?.3:1; nx.onclick=()=>{if(!nx.disabled){mo=new Date(y,m+1,1);render()}};
  }
  render(); everyVis(render,60000);
})();

/* ====== Reto de fotos de la semana ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const T=(C.retosFoto||[]).filter(Boolean); const sec=$('fotoreto'); if(!T.length||!(C.kanban&&C.kanban.gist)){sec.hidden=true;return}
  const S=SHARED('fotoreto.bin','f','fotoreto-cache',300,render);
  const monK=t=>{const d=MXD(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return DK(d)};
  const wn=k=>Math.floor((new Date(k+'T12:00:00')-new Date('2026-01-05T12:00:00'))/(7*864e5));
  const theme=k=>FILL(T[((wn(k)%T.length)+T.length)%T.length]);
  const get=(k,w)=>S.all().find(x=>x.id===k+':'+w&&!x.x);
  const urls={}; let hist=false, busy=false;
  function img(el,x){loadPhotoInto(el,async()=>urls[x.g]||(urls[x.g]=await GG.photo(x.g)))}
  function card(x,who,blur){const c=document.createElement('div');c.className='fr-c';c.innerHTML=`<div class="fr-ph${blur?' blur':''}">${x?'<img loading="lazy" decoding="async" alt="Foto compartida">':'Sin foto'}${x&&blur?'<span class="lk">sube la tuya para verla</span>':''}</div>${esc(who)}`;if(x)img(c.querySelector('img'),x);return c}
  function render(){
    const k=monK(), mine=get(k,me), o=get(k,oth), box=$('frBox');
    const end=new Date(k+'T12:00:00');end.setDate(end.getDate()+6);
    box.innerHTML=`<div class="card" style="text-align:center"><div class="daily-l">Reto de esta semana</div><div class="fr-t">${esc(theme(k))}</div><div class="fr-w">hasta el ${end.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})}</div><div class="fr-g"></div></div>`;
    const g=box.querySelector('.fr-g'); g.append(card(mine,'Tú',false),card(o,nm(oth),!mine&&!!o));
    const b=document.createElement('button');b.className='btn small fr-up';b.textContent=busy?'Subiendo…':mine?'Cambiar mi foto':'Subir mi foto';b.disabled=busy;
    const fi=document.createElement('input');fi.type='file';fi.accept='image/*';fi.hidden=true;
    b.onclick=()=>fi.click();
    fi.onchange=async()=>{const f=fi.files[0];if(!f)return;busy=true;render();
      try{const blob=await GG.shrink(f),gid=await GG.newPhoto(blob),id=k+':'+me,ex=S.all().find(x=>x.id===id);
        if(ex){ex.g=gid;ex.x=0;ex.u=Date.now();S.save()}else S.add({id,wk:k,w:me,g:gid,a:Date.now(),u:Date.now()});
        if(!ex)avisar(`📸 ${C.ella} subió su foto del reto «${theme(k)}»`,'fotoreto');burst(14)}catch(e){$('frSt').textContent='No se pudo subir la foto, intenta otra vez'}
      busy=false;render()};
    box.querySelector('.card').append(b,fi);
    if(mine&&o&&window.SHARE){const sb=SHARE.btn('📤 Compartir',async()=>{const a=urls[mine.g]||(urls[mine.g]=await GG.photo(mine.g)),c=urls[o.g]||(urls[o.g]=await GG.photo(o.g));SHARE.blob(await SHARE.photos(me==='ella'?[a,c]:[c,a],'📸 '+theme(k)))});sb.style.margin='10px 0 0 8px';box.querySelector('.card').append(sb)}
    PEND.set('fotoreto',{n:o&&!mine?1:0,t:'📸 '+nm(oth)+' ya subió su foto del reto de la semana',go:()=>GOTO('fotoreto')});
    const past=[...new Set(S.all().filter(x=>!x.x&&x.wk!==k).map(x=>x.wk))].sort().reverse();
    const hb=$('frHistBtn'); hb.hidden=!past.length; hb.textContent=hist?'Ocultar semanas anteriores':`Ver semanas anteriores (${past.length})`; hb.onclick=()=>{hist=!hist;render()};
    const hs=$('frHist'); hs.innerHTML='';
    if(hist){const L=document.createElement('div');L.className='fr-h';past.slice(0,12).forEach(w=>{const d=document.createElement('div');d.innerHTML=`<div class="daily-l" style="text-align:center">${esc(theme(w))}, del ${fmtDia(new Date(w+'T12:00:00'))}</div>`;
      const gg=document.createElement('div');gg.className='fr-g';gg.append(card(get(w,me),'Tú',false),card(get(w,oth),nm(oth),false));d.append(gg);L.append(d)});hs.append(L)}
  }
  render(); pollVisible(()=>{if(!busy)render()},60000);
})();

/* ====== Corazones escondidos (cambian de lugar cada mes) ====== */
(function(){
  /* Jon pidió quitar la búsqueda de corazones: se retira la sección y no se esconden corazones */
  document.getElementById('corazones')?.remove();return;
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const N=Math.max(3,Math.min(12,+C.corazonesN||6)), S=SHARED('corazones.bin','h','corazones-cache',600,render);
  const ym=()=>{const d=MXD();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  let seed=0; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
  const found=(w,m)=>S.all().filter(x=>!x.x&&x.m===(m||ym())&&x.w===w);
  const placed=[];
  function place(){
    placed.forEach(b=>b.remove()); placed.length=0;
    const m=ym(); seed=[...(m+me)].reduce((a,c)=>(a*31+c.charCodeAt(0))&0x7fffffff,7);
    const secs=[...document.querySelectorAll('main section[id]')].filter(s=>!['inicio','corazones','final','misavisos'].includes(s.id)&&!s.hidden);
    const pool=secs.slice(); const pick=[];
    for(let i=0;i<N&&pool.length;i++)pick.push(pool.splice(Math.floor(rnd()*pool.length),1)[0]);
    const got=new Set(found(me).map(x=>x.i));
    pick.forEach((sec,i)=>{if(got.has(i))return;const b=document.createElement('button');b.className='hh';b.textContent=['💗','💖','💕','❤️','💘','💞'][i%6];b.setAttribute('aria-label','Corazón escondido');
      b.style.top=(8+rnd()*70)+'%'; b.style[rnd()<.5?'left':'right']=(rnd()*14)+'px';
      b.onclick=e=>{e.stopPropagation();const id=m+':'+me+':'+i;if(S.all().some(x=>x.id===id))return;S.add({id,m,w:me,i,s:sec.id,a:Date.now(),u:Date.now()});b.remove();burst(16);
        const n=found(me).length; toast(n>=N?`¡Encontraste los ${N} corazones de este mes!`:`¡Encontraste un corazón! Llevas ${n} de ${N}`);
        if(n>=N){if(window.confetti)confetti(90);avisar(`💗 ${C.ella} encontró los ${N} corazones escondidos de este mes`,'corazones')}};
      sec.append(b); placed.push(b)});
    window.__hhSecs=pick.map(s=>s.id);
  }
  function toast(t){const d=document.createElement('div');d.className='ins-pop';d.innerHTML=t;document.body.append(d);setTimeout(()=>d.remove(),3200)}
  const TABN={inicio:'Inicio',nosotros:'Nosotros',cartas:'Cartas',juegos:'Juegos',planes:'Planes'};
  let hint=false;
  function render(){
    const box=$('hhBox'); if(!box)return; const mine=found(me), o=found(oth), done=mine.length>=N;
    const left=(window.__hhSecs||[]).filter((s,i)=>!mine.some(x=>x.i===i)).map(s=>{const e=document.getElementById(s);return e&&TABN[e.dataset.tab]}).filter(Boolean);
    const tabs=[...new Set(left)];
    box.innerHTML=`<div class="card hh-p"><div class="daily-l">Corazones de ${esc(MXD().toLocaleDateString('es-MX',{month:'long'}))}</div><div class="hh-n">${mine.length} / ${N}</div><div class="hh-dots">${Array.from({length:N},(_,i)=>mine.some(x=>x.i===i)?'💗':'🤍').join('')}</div>`+
      (done?`<div class="hh-prize"><b>¡Los encontraste todos!</b>${C.premioCorazones?`<div style="margin-top:6px">${esc(FILL(C.premioCorazones))}</div>`:''}</div>`:`<div style="font-size:14px;opacity:.85">Están escondidos en distintas secciones de la app. Cada mes cambian de lugar</div><button class="pq-ed" style="margin-top:10px">${hint?'Ocultar pista':'Ver pista'}</button>${hint?`<div style="margin-top:8px;font-size:14px">Te faltan en: <b>${tabs.map(esc).join(', ')}</b></div>`:''}`)+
      `<div style="font-size:12.5px;opacity:.7;margin-top:12px">${esc(nm(oth))} lleva ${o.length} de ${N}</div></div>`;
    const hb=box.querySelector('.pq-ed'); if(hb)hb.onclick=()=>{hint=!hint;render()};
  }
  setTimeout(()=>{place();render()},1200);
  let lm=ym(); pollVisible(()=>{if(ym()!==lm){lm=ym();place()}render()},60000);
})();

/* ====== Pizarra para dibujar ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const sec=$('pizarra'); if(!(C.kanban&&C.kanban.gist)){sec.hidden=true;return}
  const S=SHARED('dibujos.bin','d','dibujos-cache',120,render);
  const cv=$('dwCv'), x=cv.getContext('2d'); const W=720; cv.width=W; cv.height=W;
  const clear=()=>{x.globalCompositeOperation='source-over';x.fillStyle='#fff';x.fillRect(0,0,W,W)}; clear();
  const COL={'#2a0a14':'Vino','#e85d84':'Rosa','#b3204f':'Rojo','#e9b872':'Dorado','#4f86f7':'Azul','#3aa76d':'Verde','#9b59b6':'Morado','#ffffff':'Borrador'};
  let col=Object.keys(COL)[1], size=10, drawn=false, down=false, lx=0, ly=0;
  const tools=$('dwTools'); 
  Object.entries(COL).forEach(([c,label])=>{const b=document.createElement('button');b.setAttribute('aria-label',c==='#ffffff'?'Usar borrador':'Elegir color '+label.toLowerCase());b.className='c'+(c===col?' on':'');b.style.background=c;if(c==='#ffffff'){b.title='Borrador';b.style.boxShadow='inset 0 0 0 1px #ccc'}b.onclick=()=>{col=c;tools.querySelectorAll('.c').forEach(y=>y.classList.toggle('on',y===b))};tools.append(b)});
  [['S',5],['M',10],['L',22]].forEach(([t,v])=>{const b=document.createElement('button');b.className='s'+(v===size?' on':'');b.textContent=t;b.onclick=()=>{size=v;tools.querySelectorAll('.s').forEach(y=>y.classList.toggle('on',y===b))};tools.append(b)});
  const at=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*W/r.height]};
  cv.addEventListener('pointerdown',e=>{down=true;cv.setPointerCapture(e.pointerId);[lx,ly]=at(e);x.beginPath();x.fillStyle=col;x.arc(lx,ly,size/2,0,7);x.fill();drawn=true;e.preventDefault()});
  cv.addEventListener('pointermove',e=>{if(!down)return;const [px,py]=at(e);x.strokeStyle=col;x.lineWidth=size;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(lx,ly);x.lineTo(px,py);x.stroke();lx=px;ly=py;e.preventDefault()});
  ['pointerup','pointercancel'].forEach(t=>cv.addEventListener(t,()=>down=false));
  $('dwClear').onclick=()=>{clear();drawn=false};
  $('dwSend').onclick=async()=>{if(!drawn){$('dwSt').textContent='Primero dibuja algo';return}const b=$('dwSend');b.disabled=true;$('dwSt').textContent='Enviando…';
    try{const small=document.createElement('canvas');small.width=small.height=480;small.getContext('2d').drawImage(cv,0,0,480,480);
      const blob=await new Promise(ok=>small.toBlob(ok,'image/jpeg',.82)),g=await GG.newPhoto(blob);
      S.add({id:UID(),w:me,g,a:Date.now(),u:Date.now()});avisar(`🎨 ${C.ella} te mandó un dibujito`,'dibujo');clear();drawn=false;$('dwSt').textContent='Enviado';burst(12)}
    catch(e){$('dwSt').textContent='No se pudo enviar, intenta otra vez'}b.disabled=false};
  const urls={};
  const seen=()=>{try{return +(localStorage.getItem('dw-visto')||0)}catch(e){return 0}};
  function render(){
    const sn=seen(), live=S.all().filter(y=>!y.x);
    const n=live.filter(y=>y.w===oth&&y.a>sn).length;
    PEND.set('dibujo',{n,t:n===1?'🎨 '+nm(oth)+' te mandó un dibujito':'🎨 '+nm(oth)+' te mandó '+n+' dibujitos',go:()=>GOTO('pizarra')});
    if(!sectionActive(sec)){LAZY('pizarra',render);return}
    const L=live.sort((a,b)=>b.a-a.a), g=$('dwG'); g.innerHTML='';
    if(!L.length)g.innerHTML='<div class="kb-empty" style="grid-column:1/-1">todavía no hay dibujitos</div>';
    L.slice(0,20).forEach(y=>{const f=document.createElement('figure');if(y.w===oth&&y.a>sn)f.className='new';f.innerHTML=`<img loading="lazy" decoding="async" alt="Foto compartida"><figcaption>${y.w===me?'Tú':esc(nm(y.w))} el ${fmtDia(y.a)}</figcaption>`;
      loadPhotoInto(f.querySelector('img'),async()=>urls[y.g]||(urls[y.g]=await GG.photo(y.g)));
      if(y.w===me){const d=document.createElement('button');d.className='x';buttonIcon(d,'trash','Borrar');d.onclick=()=>{confirmAction(d,'Borrar para los dos',()=>deleteSharedItem(S,y.id))};f.append(d)}
      if(window.SHARE){const sb=SHARE.btn('📤',async()=>{const src=urls[y.g]||(urls[y.g]=await GG.photo(y.g));SHARE.blob(await SHARE.photos([src],'🎨 Un dibujito de '+(y.w==='yo'?C.yo:C.ella)))});sb.style.cssText='position:absolute;top:4px;left:4px;padding:3px 8px;font-size:12px';f.append(sb)}
      g.append(f)});
  }
  if(!PV_MODE){
    let readTimer, inView=false;
    const canRead=()=>inView&&!document.hidden&&sectionActive(sec)&&!document.body.classList.contains('locked');
    function markWhenVisible(){
      clearTimeout(readTimer);
      if(!canRead())return;
      readTimer=setTimeout(()=>{
        if(!canRead())return;
        const sn=seen();
        if(!S.all().some(y=>!y.x&&y.w===oth&&y.a>sn))return;
        try{localStorage.setItem('dw-visto',String(Date.now()))}catch(_){}
        render();
      },4000);
    }
    new IntersectionObserver(([entry])=>{
      inView=entry.isIntersecting;
      markWhenVisible();
    },{threshold:.3}).observe($('dwG'));
    window.addEventListener('unlocked',markWhenVisible);
    document.addEventListener('visibilitychange',markWhenVisible);
  }
  render();
})();

