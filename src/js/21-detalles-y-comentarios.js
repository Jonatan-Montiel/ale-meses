/* ====== Detalles el uno para el otro: playlist, retos, fotos favoritas y antojos ====== */
(function(){
  const $=id=>document.getElementById(id), S=window.DET, me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const box=$('dtBox'), st=$('dtSt');
  const live=(k,w)=>S.all().filter(x=>!x.x&&x.k===k&&x.w===w).sort((a,b)=>a.a-b.a);
  const add=o=>S.add(Object.assign({id:UID(),w:me,a:Date.now(),u:Date.now()},o));
  const upd=(x,o)=>{Object.assign(x,o,{u:Date.now()});S.save()};
  const del=(b,x)=>{b.onclick=()=>confirmAction(b,'Borrar para los dos',()=>deleteSharedItem(S,x.id))};
  const doy=()=>{const n=MXD();return Math.floor((n-new Date(n.getFullYear(),0,0))/864e5)};
  const el=h=>{const d=document.createElement('div');d.innerHTML=h.trim();return d.firstElementChild};
  const okL=u=>/^https:\/\/[^\s]+$/i.test(u||'');
  const T=[['song','Playlist'],['reto','Retos'],['foto','Fotos'],['antojo','Antojos']];
  let who='mi', tab='song';
  const R={si:'¡Sí!',no:'Hoy no',otro:'Otro día'};
  function songOfDay(w){const L=live('song',w);return L.length?L[doy()%L.length]:null}
  function chips(){
    const W=$('dtWho'); W.innerHTML='';
    [['mi','in','Recibido',`lo que ${nm(oth)} te dejó`],['dar','out','Para '+nm(oth),`lo que tú le dejas`]].forEach(([k,c,l,sm])=>{const b=document.createElement('button');b.innerHTML=`${esc(l)}<small>${esc(sm)}</small>`;b.className=c+(who===k?' cur':'');b.onclick=()=>{who=k;render()};W.append(b)});
    const ban=$('dtBan'); ban.className='dt-ban '+(who==='mi'?'in':'out');
    ban.textContent=who==='mi'?`Aquí ves lo que ${nm(oth)} te dejó a ti`:`Lo que agregues aquí le aparece a ${nm(oth)} en su lado de «Recibido»`;
    const t=$('dtTabs'); t.innerHTML='';
    T.forEach(([k,l])=>{const b=document.createElement('button');const n=who==='mi'?live(k,oth).filter(x=>k==='reto'?!x.done:k==='antojo'?!x.r:x.a>(+(localStorage.getItem('dt-visto-'+k)||0))).length:0;
      b.textContent=l+(n?' ('+n+')':'');b.className=tab===k?'cur':'';b.onclick=()=>{tab=k;render()};t.append(b)});
    if(who==='mi')try{localStorage.setItem('dt-visto-'+tab,String(Date.now()))}catch(e){}
  }
  function form(fields,txt,onSave){
    const f=document.createElement('form');f.className='di-add card pj-f';f.autocomplete='off';
    fields.forEach(([k,ph,max])=>{const i=document.createElement(max>200?'textarea':'input');i.className='pq-in';i.name=k;i.placeholder=ph;i.maxLength=max||160;if(max>200)i.rows=2;f.append(i)});
    const b=document.createElement('button');b.className='btn small';b.textContent=txt;f.append(b);
    f.onsubmit=e=>{e.preventDefault();if(!GG.on){st.textContent='Activa el guardado compartido en el editor para usar esto';return}
      const v={};fields.forEach(([k])=>v[k]=f.elements[k].value.trim());if(!v[fields[0][0]])return f.elements[fields[0][0]].focus();onSave(v);f.reset();burst(10);st.textContent='Listo, ya le llegó'};
    return f;
  }
  const empty=t=>el(`<div class="kb-empty">${t}</div>`);
  const tag=mine=>mine?`<span class="dt-tag out">Tú → ${esc(nm(oth))}</span>`:`<span class="dt-tag in">De ${esc(nm(oth))} para ti</span>`;
  function item(x,html,mine){const r=el(`<div class="ds-i"><div class="ds-t">${tag(mine)}<br>${html}</div><div class="ds-f"><span>${fmtDia(x.a)}</span></div></div>`);
    if(mine){const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');del(d,x);r.querySelector('.ds-f').append(d)}return r}
  function songHTML(x){return `<b>${esc(x.t)}</b>${x.ar?', de '+esc(x.ar):''}${x.why?`<div style="margin-top:4px">“${esc(x.why)}”</div>`:''}${okL(x.l)?`<div><a class="dt-a" href="${esc(x.l)}" target="_blank" rel="noopener">Escuchar</a> <button class="sh-btn" data-song="${esc(x.id)}" aria-label="Compartir canción">${icoSVG('share',16)}</button></div>`:''}`}
  box.addEventListener('click',e=>{const b=e.target.closest('[data-song]');if(!b||!window.SHARE)return;const x=S.all().find(y=>y.id===b.dataset.song);if(x)SHARE.text(`🎵 ${x.t}${x.ar?' – '+x.ar:''}${x.why?'\n“'+x.why+'”':''}\n${x.l}`)});
  function photoInto(img,x){loadPhotoInto(img,()=>GG.photo(x.g))}
  function render(){
    chips(); box.innerHTML=''; pending();
    const from=who==='mi'?oth:me, mine=who==='dar', L=live(tab,from);
    $('dtSub').textContent=`cositas que ${nm(oth)} y tú se dejan`;
    if(tab==='song'){
      if(mine)box.append(form([['t','Canción',120],['ar','Artista (opcional)',80],['l','Link de Spotify o YouTube (opcional)',200],['why','¿Por qué te recuerda a '+nm(oth)+'? (opcional)',300]],'🎵 Agregar a la playlist de '+nm(oth),v=>{add({k:'song',t:v.t,ar:v.ar,l:okL(v.l)?v.l:'',why:v.why});avisar(`🎵 ${C.ella} agregó una canción a tu playlist: ${v.t}`,'detalle')}));
      else{const s=songOfDay(oth);if(s)box.append(el(`<div class="dt-hoy"><small>la canción que ${esc(nm(oth))} te dedica hoy</small>${songHTML(s)}</div>`))}
      const l=el('<div class="pj-l"></div>');if(!L.length)l.append(empty(mine?'agrega canciones que te recuerden a '+esc(nm(oth))+'':esc(nm(oth))+' todavía no te deja canciones'));
      L.slice().reverse().forEach(x=>l.append(item(x,songHTML(x),mine)));box.append(l);
    }
    if(tab==='reto'){
      if(mine)box.append(form([['t','Ej. Hoy mándame una selfie 🤳',160]],'🎯 Dejarle el reto a '+nm(oth),v=>{add({k:'reto',t:v.t});avisar(`🎯 ${C.ella} te dejó un reto: ${v.t}`,'detalle')}));
      const l=el('<div class="pj-l"></div>');if(!L.length)l.append(empty(mine?'déjale un retito divertido':esc(nm(oth))+' no te ha dejado retos'));
      L.slice().sort((a,b)=>(!!a.done-!!b.done)||b.a-a.a).forEach(x=>{const r=item(x,`${esc(x.t)}${x.done?`<div style="font-size:12px;opacity:.7;margin-top:3px">cumplido el ${fmtDia(x.done)}</div>`:''}`,mine);
        if(!mine&&!x.done){const b=document.createElement('button');b.className='ds-b';b.textContent='Marcar como cumplido';b.onclick=()=>{upd(x,{done:Date.now()});burst(20);avisar(`🎯 ${C.ella} cumplió tu reto: ${x.t}`,'detalle')};r.querySelector('.ds-f').append(b)}
        l.append(r)});box.append(l);
    }
    if(tab==='foto'){
      if(mine){const f=el(`<form class="di-add card pj-f"><label class="dt-pick"><input type="file" accept="image/*" hidden>Elegir una foto de ${esc(nm(oth))}</label><input class="pq-in" maxlength="160" placeholder="¿Por qué te encanta esta foto?"><button class="btn small">Guardársela a ${esc(nm(oth))}</button></form>`);
        const fi=f.querySelector('input[type=file]'),lb=f.querySelector('.dt-pick');fi.onchange=()=>{if(fi.files[0])lb.textContent=fi.files[0].name.slice(0,30)};
        f.onsubmit=async e=>{e.preventDefault();if(!GG.on){st.textContent='Activa el guardado compartido en el editor para usar esto';return}if(!fi.files[0]){lb.click();return}
          const b=f.querySelector('.btn');b.disabled=true;st.textContent='Subiendo foto…';
          try{const blob=await GG.shrink(fi.files[0]),g=await GG.newPhoto(blob);add({k:'foto',g,c:f.querySelector('.pq-in').value.trim()});avisar(`📸 ${C.ella} guardó una foto tuya que le encanta`,'detalle');st.textContent='Guardada';burst(12)}
          catch(err){st.textContent='No se pudo subir la foto, intenta otra vez'}b.disabled=false};box.append(f)}
      const g=el('<div class="dt-ph"></div>');if(!L.length)box.append(empty(mine?'sube fotos de '+esc(nm(oth))+' que te encanten':esc(nm(oth))+' todavía no guarda fotos tuyas'));
      L.slice().reverse().forEach(x=>{const fg=el(`<figure><img loading="lazy" decoding="async" alt="Foto de un detalle"><figcaption>${tag(mine)}<br>${x.c?esc(x.c):''}<div style="font-size:11px;opacity:.6">${fmtDia(x.a)}</div></figcaption></figure>`);photoInto(fg.querySelector('img'),x);
        if(mine){const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');del(d,x);fg.append(d)}g.append(fg)});box.append(g);
    }
    if(tab==='antojo'){
      if(mine)box.append(form([['t','Ej. Hoy se me antojan unos tacos 🌮 / ¿Vamos al cine?',160]],'🍕 Proponérselo a '+nm(oth),v=>{add({k:'antojo',t:v.t});avisar(`🍕 ${C.ella} te propone: ${v.t}`,'detalle')}));
      const l=el('<div class="pj-l"></div>');if(!L.length)l.append(empty(mine?'¿qué se te antoja hacer con '+esc(nm(oth))+'?':esc(nm(oth))+' no te ha propuesto nada'));
      L.slice().reverse().forEach(x=>{const r=item(x,`${esc(x.t)}${x.r?`<div style="font-size:13px;margin-top:4px"><b>${mine?esc(nm(oth))+' dijo: ':'Tú dijiste: '}${R[x.r]}</b></div>`:(mine?'<div style="font-size:12px;opacity:.6;margin-top:3px">esperando respuesta…</div>':'')}`,mine);
        if(!mine){const rr=document.createElement('div');rr.className='dt-r';Object.entries(R).forEach(([k,t])=>{const b=document.createElement('button');b.textContent=t;b.className=x.r===k?'on':'';
          b.onclick=()=>{if(x.r===k)return;upd(x,{r:k});if(k==='si')burst(16);avisar(`🍕 ${C.ella} respondió a «${x.t}»: ${t}`,'detalle')};rr.append(b)});r.querySelector('.ds-t').append(rr)}
        l.append(r)});box.append(l);
    }
  }
  function pending(){
    const r=live('reto',oth).filter(x=>!x.done).length, a=live('antojo',oth).filter(x=>!x.r).length;
    const go=(t)=>()=>{who='mi';tab=t;render();GOTO('detalles')};
    PEND.set('dt-reto',{n:r,t:r===1?'🎯 '+nm(oth)+' te dejó un reto':'🎯 '+nm(oth)+' te dejó '+r+' retos',go:go('reto')});
    PEND.set('dt-antojo',{n:a,t:a===1?'🍕 '+nm(oth)+' te propone algo':'🍕 '+nm(oth)+' te propone '+a+' cosas',go:go('antojo')});
  }
  // en la pantalla del mensaje del día: su canción de hoy y una foto tuya que le encanta
  async function extra(){
    const x=$('hoyExtra'); if(!x)return; x.innerHTML='';
    const s=songOfDay(oth); if(s){const a=el(`<${okL(s.l)?'a':'div'} ${okL(s.l)?`href="${esc(s.l)}" target="_blank" rel="noopener"`:''}>${esc(nm(oth))} te dedica hoy: <b>${esc(s.t)}</b>${s.ar?', de '+esc(s.ar):''}</${okL(s.l)?'a':'div'}>`);x.append(a)}
    const F=live('foto',oth); if(F.length){const f=F[(doy()*7)%F.length];const w=el(`<div><img loading="lazy" decoding="async" alt="Foto de un detalle"><div style="margin-top:6px">${f.c?'“'+esc(f.c)+'”': 'una foto tuya que le encanta a '+esc(nm(oth))}</div></div>`);x.append(w);photoInto(w.querySelector('img'),f)}
  }
  window.DT_GO=(t,w)=>{if(t)tab=t;who=w||'mi';render();GOTO('detalles')};
  window.addEventListener('detalles',()=>{render();extra()}); render(); extra();
})();

/* ====== ¿Quién es más probable que…? ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const Q=(C.probable||[]).filter(Boolean); const sec=$('probable'); if(!Q.length){sec.hidden=true;return}
  const S=SHARED('probable.bin','v','probable-cache',800,render);
  const dayN=d=>Math.floor((new Date(d+'T12:00:00')-new Date('2026-01-01T12:00:00'))/864e5);
  const qOf=d=>FILL(Q[((dayN(d)%Q.length)+Q.length)%Q.length]);
  const vote=(d,w)=>S.all().find(x=>x.id===d+':'+w&&!x.x);
  const said=(v,from)=>v===me?'tú':v===from&&from!==me?(from==='yo'?'él mismo':'ella misma'):nm(v);
  let hist=false;
  function res(a,b){return a.v===b.v?`<b class="ok">¡Coincidieron!</b> Los dos dicen que ${a.v===me?'eres <b>tú</b>':'es <b>'+esc(nm(a.v))+'</b>'}.`
    :`Tú dijiste <b>${esc(said(a.v,me))}</b> y ${esc(nm(oth))} dijo <b>${esc(said(b.v,oth))}</b>. ¡No coincidieron!`}
  function render(){
    const d=DK(MXD()), q=qOf(d), mine=vote(d,me), his=vote(d,oth), box=$('mpBox');
    box.innerHTML=`<div class="card mp"><div class="daily-l">¿Quién es más probable que…</div><div class="mp-q">…${esc(q)}?</div><div class="mp-b"><button class="${me} ${mine&&mine.v===me?'on':''}" data-v="${me}">Yo</button><button class="${oth} ${mine&&mine.v===oth?'on':''}" data-v="${oth}">${esc(nm(oth))}</button></div><div class="mp-r"></div></div>`;
    const r=box.querySelector('.mp-r');
    if(!mine)r.innerHTML=his?`${esc(nm(oth))} ya votó. Vota para ver qué dijo`:`vota y luego ve si ${esc(nm(oth))} piensa lo mismo`;
    else r.innerHTML=his?res(mine,his):`Votaste. Falta que ${esc(nm(oth))} vote…`;
    if(mine&&his&&window.SHARE){const sb=SHARE.btn('📤 Compartir resultado',async()=>{const same=mine.v===his.v,who=v=>v==='yo'?C.yo:C.ella;
      SHARE.blob(await SHARE.card({emoji:same?'🎉':'😅',title:'¿Quién es más probable que…',big:'…'+q+'?',sub:same?'Los dos dijimos: '+who(mine.v)+' 💞':C.ella+' dijo '+who((me==='ella'?mine:his).v)+' y '+C.yo+' dijo '+who((me==='yo'?mine:his).v)}))});sb.style.marginTop='12px';r.after(sb)}
    box.querySelectorAll('.mp-b button').forEach(b=>b.onclick=()=>{const v=b.dataset.v,id=d+':'+me,ex=S.all().find(x=>x.id===id);
      if(ex&&ex.v===v&&!ex.x)return; const first=!ex; if(ex){ex.v=v;ex.x=0;ex.u=Date.now();S.save()}else S.add({id,d,w:me,v,a:Date.now(),u:Date.now()});
      burst(8); if(first)avisar(`🤔 ${C.ella} ya votó en «¿Quién es más probable que ${q}?». Vota para ver qué dijo`,'probable')});
    PEND.set('probable',{n:his&&!mine?1:0,t:'🤔 '+nm(oth)+' ya votó en «¿Quién es más probable?»',go:()=>GOTO('probable')});
    const days=[...new Set(S.all().filter(x=>!x.x&&x.d!==d).map(x=>x.d))].sort().reverse().filter(x=>vote(x,me)&&vote(x,oth));
    const hb=$('mpHistBtn'); hb.hidden=!days.length; hb.textContent=hist?'Ocultar días anteriores':`Ver días anteriores (${days.length})`; hb.onclick=()=>{hist=!hist;render()};
    const hs=$('mpHist'); hs.innerHTML='';
    if(hist){const L=document.createElement('div');L.className='mp-h';const same=days.filter(x=>vote(x,me).v===vote(x,oth).v).length;
      L.innerHTML=`<div style="text-align:center">Coincidieron en <b>${same} de ${days.length}</b></div>`+days.slice(0,30).map(x=>{const a=vote(x,me),b=vote(x,oth);return `<div>${a.v===b.v?'Coincidieron':'Eligieron distinto'} · …${esc(qOf(x))}<br><small style="opacity:.7">${fmtDia(new Date(x+'T12:00:00'))}. Tú: ${esc(said(a.v,me))} y ${esc(nm(oth))}: ${esc(said(b.v,oth))}</small></div>`}).join('');hs.append(L)}
  }
  render(); everyVis(render,60000);
})();

/* ====== Comentarios y ❤️ en las fotos del carrusel ====== */
(function(){
  const box=document.getElementById('fcBox'), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  if(!box)return; if(!(C.kanban&&C.kanban.gist)){box.remove();return}
  const S=SHARED('fotocom.bin','c','fotocom-cache',800,()=>{render();badges();pending()});
  const curId=()=>{const it=GAL.items[carIdx];return it&&it.id};
  const of=f=>S.all().filter(x=>!x.x&&x.f===f);
  const seen=()=>{try{return +(localStorage.getItem('fc-visto')||0)}catch(e){return 0}};
  let lastF=null;
  function render(){
    const f=curId(); if(!f){box.hidden=true;return} box.hidden=false;
    const keep=lastF===f?(box.querySelector('input')||{}).value||'':''; lastF=f;
    const L=of(f), likes=L.filter(x=>x.k==='lk'&&x.on), mineLk=likes.find(x=>x.w===me), coms=L.filter(x=>x.k==='c').sort((a,b)=>a.a-b.a);
    const who=likes.length===2?'a los dos les encanta':likes.length?(mineLk?'te encanta':'a '+nm(oth)+' le encanta'):'';
    box.innerHTML=`<div class="fc-top"><button class="fc-lk ${mineLk?'on':''}" aria-label="${mineLk?'Quitar Me gusta':'Dar Me gusta'}" aria-pressed="${!!mineLk}">${mineLk?'❤️':'🤍'} ${likes.length||''}</button><span class="fc-t">${esc(who||'¿qué te recuerda esta foto?')}</span></div><div class="fc-l"></div><form class="fc-f" autocomplete="off"><input class="pq-in" maxlength="200" placeholder="Escribe un comentario…"><button aria-label="Enviar"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 4 18 8-18 8 4-8-4-8Zm4 8h14"/></svg></button></form>`;
    box.querySelector('input').value=keep;
    const l=box.querySelector('.fc-l');
    coms.forEach(x=>{const d=document.createElement('div');d.className='fc-c';d.innerHTML=`<b>${esc(nm(x.w))}</b>${esc(x.t)}`;
      if(x.w===me){const b=document.createElement('button');b.className='x';buttonIcon(b,'trash','Borrar');b.onclick=()=>{confirmAction(b,'Borrar para los dos',()=>deleteSharedItem(S,x.id))};d.prepend(b)}
      l.append(d)});
    if(!coms.length)l.remove();
    box.querySelector('.fc-lk').onclick=()=>{const id='lk:'+f+':'+me,ex=S.all().find(x=>x.id===id);const on=!(ex&&ex.on);
      if(ex){ex.on=on;ex.x=0;ex.u=Date.now();S.save()}else S.add({id,k:'lk',f,w:me,on:true,a:Date.now(),u:Date.now()});
      if(on){burst(8);avisar(`❤️ A ${C.ella} le encantó una foto del carrusel`,'fotocom')}};
    box.querySelector('form').onsubmit=e=>{e.preventDefault();const i=box.querySelector('input'),t=i.value.trim();if(!t)return;i.value='';
      S.add({id:UID(),k:'c',f,w:me,t,a:Date.now(),u:Date.now()});avisar(`💬 ${C.ella} comentó una foto del carrusel: “${t.slice(0,80)}”`,'fotocom');burst(6)};
  }
  function badges(){document.querySelectorAll('#car .slide').forEach(s=>{const id=s.dataset.id;let b=s.querySelector('.fc-n');const L=id?of(id):[];
    const n=L.filter(x=>x.k==='c').length, lk=L.filter(x=>x.k==='lk'&&x.on).length;
    if(!n&&!lk){if(b)b.remove();return} if(!b){b=document.createElement('span');b.className='fc-n';s.append(b)} b.textContent=(lk?'❤️'+(lk>1?lk:''):'')+(n?' 💬'+n:'')})}
  function pending(){const sn=seen(),U=S.all().filter(x=>!x.x&&x.k==='c'&&x.w===oth&&x.a>sn).sort((a,b)=>b.a-a.a);
    PEND.set('fotocom',{n:U.length,t:U.length===1?'💬 '+nm(oth)+' comentó una foto':'💬 '+nm(oth)+' dejó '+U.length+' comentarios en fotos',go:()=>{if(U[0])goPhoto(U[0].f);else GOTO('momentos')}})}
  function goPhoto(f){GOTO('momentos');setTimeout(()=>{const i=GAL.items.findIndex(x=>x.id===f);if(i>=0)document.getElementById('car').scrollTo({left:i*carStep(),behavior:'smooth'})},500)}
  window.addEventListener('carmove',()=>{if(curId()!==lastF)render();setTimeout(badges,50)});
  new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&!document.body.classList.contains('locked'))setTimeout(()=>{try{localStorage.setItem('fc-visto',String(Date.now()))}catch(_){}pending()},2000)}),{threshold:.4}).observe(box);
  render(); setTimeout(badges,800); pending();
})();

