/* ====== Detalles el uno para el otro: playlist, retos, fotos favoritas y antojos ====== */
let corazonesGaleria=()=>[];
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
  const whoButtons=[['mi','Recibido'],['dar','Para '+nm(oth)]].map(([k,label])=>{
    const b=h('button',{type:'button',onclick:()=>{who=k;render()}},label);
    $('dtWho').append(b);return [k,b];
  });
  const tabButtons=T.map(([k,label])=>{
    const b=h('button',{type:'button',onclick:()=>{tab=k;render()}},label);
    $('dtTabs').append(b);return [k,label,b];
  });
  function chips(){
    for(const [k,b] of whoButtons){
      b.classList.toggle('cur',who===k);
      b.setAttribute('aria-pressed',who===k);
    }
    $('dtBan').textContent=who==='mi'?`Aquí ves lo que ${nm(oth)} te dejó a ti`:`Lo que agregues aquí le aparece a ${nm(oth)} en su lado de «Recibido»`;
    for(const [k,label,b] of tabButtons){
      const visto=Number(LS.get('dt-visto-'+k)||0);
      const n=who==='mi'?live(k,oth).filter(x=>k==='reto'?!x.done:k==='antojo'?!x.r:x.a>visto).length:0;
      b.textContent=label+(n?' ('+n+')':'');
      b.classList.toggle('cur',tab===k);
      b.setAttribute('aria-pressed',tab===k);
    }
    if(!PV_MODE&&who==='mi')LS.set('dt-visto-'+tab,String(Date.now()));
  }
  function form(fields,txt,icon,onSave){
    const f=document.createElement('form');f.className='di-add card pj-f';f.autocomplete='off';
    fields.forEach(([k,ph,max])=>{const i=document.createElement(max>200?'textarea':'input');i.className='pq-in';i.name=k;i.placeholder=ph;i.maxLength=max||160;if(max>200)i.rows=2;f.append(i)});
    const b=document.createElement('button');b.className='btn small';b.append(...iconText(icon,txt));f.append(b);
    f.onsubmit=e=>{e.preventDefault();if(!GG.on){st.textContent='Activa el guardado compartido en el editor para usar esto';return}
      const v={};fields.forEach(([k])=>v[k]=f.elements[k].value.trim());if(!v[fields[0][0]])return f.elements[fields[0][0]].focus();onSave(v);f.reset();burst(10);st.textContent='Listo, ya le llegó'};
    return f;
  }
  const empty=(text,icon,label,selector='.pq-in')=>contentEmpty(text,{
    icon,label,onAdd:who==='dar'&&GG.on?()=>box.querySelector(selector)?.focus():null
  });
  const tag=mine=>mine?`<span class="dt-tag out">Tú → ${esc(nm(oth))}</span>`:`<span class="dt-tag in">De ${esc(nm(oth))} para ti</span>`;
  function item(x,html,mine){const r=el(`<div class="ds-i"><div class="ds-t">${tag(mine)}<br>${html}</div><div class="ds-f"><span>${fmtDia(x.a)}</span></div></div>`);
    if(mine){const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');del(d,x);r.querySelector('.ds-f').append(d)}return r}
  function songHTML(x){return `<b>${esc(x.t)}</b>${x.ar?', de '+esc(x.ar):''}${x.why?`<div style="margin-top:4px">“${esc(x.why)}”</div>`:''}${okL(x.l)?`<div><a class="dt-a" href="${esc(x.l)}" target="_blank" rel="noopener">Escuchar</a> <button class="sh-btn" data-song="${esc(x.id)}" aria-label="Compartir canción">${icoSVG('share',20)}</button></div>`:''}`}
  box.addEventListener('click',e=>{const b=e.target.closest('[data-song]');if(!b||!window.SHARE)return;const x=S.all().find(y=>y.id===b.dataset.song);if(x)SHARE.text(`🎵 ${x.t}${x.ar?' – '+x.ar:''}${x.why?'\n“'+x.why+'”':''}\n${x.l}`)});
  function photoInto(img,x){loadPhotoInto(img,()=>GG.photo(x.g))}
  function render(){
    chips(); box.innerHTML=''; pending();
    const from=who==='mi'?oth:me, mine=who==='dar', edit=mine&&!PV_MODE, L=live(tab,from);
    $('dtSub').textContent=`cositas que ${nm(oth)} y tú se dejan`;
    if(tab==='song'){
      if(edit)box.append(form([['t','Canción',120],['ar','Artista (opcional)',80],['l','Link de Spotify o YouTube (opcional)',200],['why','¿Por qué te recuerda a '+nm(oth)+'? (opcional)',300]],'Agregar a la playlist de '+nm(oth),'musica',v=>{add({k:'song',t:v.t,ar:v.ar,l:okL(v.l)?v.l:'',why:v.why});avisar(`🎵 ${C.ella} agregó una canción a tu playlist: ${v.t}`,'detalle')}));
      else if(!mine){const s=songOfDay(oth);if(s)box.append(el(`<div class="dt-hoy"><small>la canción que ${esc(nm(oth))} te dedica hoy</small>${songHTML(s)}</div>`))}
      const l=el('<div class="pj-l"></div>');if(!L.length)l.append(empty(mine?'agrega canciones que te recuerden a '+nm(oth):nm(oth)+' todavía no te deja canciones','musica','Agregar canción'));
      L.slice().reverse().forEach(x=>l.append(item(x,songHTML(x),edit)));box.append(l);
    }
    if(tab==='reto'){
      if(edit)box.append(form([['t','Ej. Hoy mándame una selfie 🤳',160]],'Dejarle el reto a '+nm(oth),'check',v=>{add({k:'reto',t:v.t});avisar(`🎯 ${C.ella} te dejó un reto: ${v.t}`,'detalle')}));
      const l=el('<div class="pj-l"></div>');if(!L.length)l.append(empty(mine?'déjale un retito divertido':nm(oth)+' no te ha dejado retos','check','Agregar reto'));
      L.slice().sort((a,b)=>(!!a.done-!!b.done)||b.a-a.a).forEach(x=>{const r=item(x,`${esc(x.t)}${x.done?`<div style="font-size:12px;opacity:.7;margin-top:3px">cumplido el ${fmtDia(x.done)}</div>`:''}`,edit);
        if(!PV_MODE&&!mine&&!x.done){const b=document.createElement('button');b.className='ds-b';b.textContent='Marcar como cumplido';b.onclick=()=>{upd(x,{done:Date.now()});burst(20);avisar(`🎯 ${C.ella} cumplió tu reto: ${x.t}`,'detalle')};r.querySelector('.ds-f').append(b)}
        l.append(r)});box.append(l);
    }
    if(tab==='foto'){
      if(edit){const f=el(`<form class="di-add card pj-f"><input type="file" accept="image/*" hidden><button type="button" class="dt-pick">Elegir una foto de ${esc(nm(oth))}</button><input class="pq-in" maxlength="160" placeholder="¿Por qué te encanta esta foto?"><button class="btn small">Guardársela a ${esc(nm(oth))}</button></form>`);
        const fi=f.querySelector('input[type=file]'),lb=f.querySelector('.dt-pick');lb.onclick=()=>fi.click();fi.onchange=()=>{if(fi.files[0])lb.textContent=fi.files[0].name.slice(0,30)};
        f.onsubmit=async e=>{e.preventDefault();if(!GG.on){st.textContent='Activa el guardado compartido en el editor para usar esto';return}if(!fi.files[0]){lb.click();return}
          const b=f.querySelector('.btn');b.disabled=true;st.textContent='Subiendo foto…';
          try{const blob=await GG.shrink(fi.files[0]),g=await GG.newPhoto(blob);add({k:'foto',g,c:f.querySelector('.pq-in').value.trim()});avisar(`📸 ${C.ella} guardó una foto tuya que le encanta`,'detalle');st.textContent='Guardada';burst(12)}
          catch(err){st.textContent='No se pudo subir la foto, intenta otra vez'}b.disabled=false};box.append(f)}
      const g=el('<div class="dt-ph"></div>');if(!L.length)box.append(empty(mine?'sube fotos de '+nm(oth)+' que te encanten':nm(oth)+' todavía no guarda fotos tuyas','galeria','Agregar foto','.dt-pick'));
      L.slice().reverse().forEach(x=>{const fg=el(`<figure><img loading="lazy" decoding="async" alt="Foto de un detalle"><figcaption>${tag(mine)}<br>${x.c?esc(x.c):''}<div style="font-size:11px;opacity:.6">${fmtDia(x.a)}</div></figcaption></figure>`);photoInto(fg.querySelector('img'),x);
        if(edit){const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');del(d,x);fg.append(d)}g.append(fg)});box.append(g);
    }
    if(tab==='antojo'){
      if(edit)box.append(form([['t','Ej. Hoy se me antojan unos tacos 🌮 / ¿Vamos al cine?',160]],'Proponérselo a '+nm(oth),'comida',v=>{add({k:'antojo',t:v.t});avisar(`🍕 ${C.ella} te propone: ${v.t}`,'detalle')}));
      const l=el('<div class="pj-l"></div>');if(!L.length)l.append(empty(mine?'¿qué se te antoja hacer con '+nm(oth)+'?':nm(oth)+' no te ha propuesto nada','comida','Agregar antojo'));
      L.slice().reverse().forEach(x=>{const r=item(x,`${esc(x.t)}${x.r?`<div style="font-size:13px;margin-top:4px"><b>${mine?esc(nm(oth))+' dijo: ':'Tú dijiste: '}${R[x.r]}</b></div>`:(mine?'<div style="font-size:12px;opacity:.6;margin-top:3px">esperando respuesta…</div>':'')}`,edit);
        if(!PV_MODE&&!mine){const rr=document.createElement('div');rr.className='dt-r';Object.entries(R).forEach(([k,t])=>{const b=document.createElement('button');b.textContent=t;b.className=x.r===k?'on':'';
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

/* ====== Comentarios y corazones en Momentos ====== */
(function(){
  const box=document.getElementById('fcBox'), home=box?.parentNode, anchor=box?.nextSibling;
  if(!box)return;
  const viewing=()=>lb.classList.contains('open');
  const curId=()=>viewing()?lbOpenId:GAL.items[carIdx]?.id;
  const other=()=>VIEWER()==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const visible=w=>C.ocultas?.momentos!=='dos'&&(w!=='ella'||C.ocultas?.momentos!=='ella');
  const canWrite=()=>!PV_MODE&&GG.on&&visible(VIEWER());
  const notify=txt=>{if(visible(other()))avisar(txt,'fotocom')};
  const S=SHARED('fotocom.bin','c','fotocom-cache',800,()=>{render();badges();pending();window.dispatchEvent(new Event('fotocom-cambio'))});
  corazonesGaleria=()=>S.all().filter(x=>!x.x&&x.k==='lk'&&x.on);
  const of=f=>S.all().filter(x=>!x.x&&x.f===f);
  const settings=f=>window.PUBS?.recordsByMedia().get(f);
  const seen=()=>+LS.get('fc-visto')||0;
  function markSeen(id){
    if(PV_MODE||document.hidden||document.body.classList.contains('locked'))return;
    if(id&&!of(id).some(x=>x.k==='c'&&x.w===other()&&(x.u||x.a)>seen()))return;
    LS.set('fc-visto',String(Date.now()));
    pending();
  }
  const stamp=x=>Math.max(Date.now(),(+x?.u||0)+1);
  let lastF=null;
  // Lo usa el visor de «Publicaciones» del perfil: mismos datos y mismas reglas que el visor de Momentos.
  // Desde el perfil se puede comentar aunque «Nuestros momentos» esté oculta.
  const canWriteProfile=()=>!PV_MODE&&GG.on;
  window.FOTOCOM={
    of,visible,canWrite:canWriteProfile,name:nm,markSeen,
    like(f){
      if(!canWriteProfile())return;
      const me=VIEWER(), id='lk:'+f+':'+me, old=S.all().find(x=>x.id===id), on=!(old&&!old.x&&old.on), u=stamp(old);
      if(old){Object.assign(old,{on,x:0,u});S.save()}
      else S.add({id,k:'lk',f,w:me,on,a:u,u});
      if(on)notify('❤️ Le encantó una foto');
      window.dispatchEvent(new Event('fotocom-cambio'));
    },
    // Cada quien borra sus comentarios; quien subió la publicación también puede borrar los del otro.
    canRemove(x){
      if(!canWriteProfile()||!x||x.x||x.k!=='c')return false;
      const me=VIEWER();
      return x.w===me||(window.PUBS?.recordById(x.f)||settings(x.f))?.w===me;
    },
    remove(id){
      const x=S.all().find(c=>c.id===id&&!c.x);
      if(!window.FOTOCOM.canRemove(x))return false;
      Object.assign(x,{x:1,u:stamp(x)});S.save();
      window.dispatchEvent(new Event('fotocom-cambio'));
      return true;
    },
    comment(f,t){
      t=String(t||'').trim();
      if(!canWriteProfile()||(window.PUBS?.recordById(f)||settings(f))?.nc||!t||t.length>140)return false;
      const me=VIEWER(), items=of(f).filter(x=>x.k==='c');
      const own=items.find(x=>x.id==='c:'+f+':'+me)||items.filter(x=>x.w===me).at(-1);
      if(t===own?.t)return false;
      const id=own?.id||'c:'+f+':'+me, old=S.all().find(x=>x.id===id), u=stamp(old);
      if(old){Object.assign(old,{t,x:0,u});S.save()}
      else S.add({id,k:'c',f,w:me,t,a:u,u});
      notify('💬 Comentó una foto');
      window.dispatchEvent(new Event('fotocom-cambio'));
      return true;
    }
  };
  function render(){
    const f=curId();
    box.hidden=!f||!visible(VIEWER())||(!GG.on&&!of(f).length);
    if(box.hidden)return;
    const me=VIEWER(), writable=canWrite();
    const previous=lastF===f?box.querySelector('input'):null;
    const draft=previous&&previous.value!==previous.defaultValue?previous.value:null;
    lastF=f;
    const flags=settings(f), items=of(f), likes=items.filter(x=>x.k==='lk'&&x.on);
    const mine=likes.some(x=>x.w===me), comments=flags?.nc?[]:items.filter(x=>x.k==='c').sort((a,b)=>a.a-b.a);
    const ownComment=comments.find(x=>x.id==='c:'+f+':'+me)||comments.filter(x=>x.w===me).at(-1);
    const heart=h(writable?'button':'span',{class:'fc-lk'+(mine?' on':''),type:writable?'button':null,
      'aria-label':writable?(mine?'Quitar corazón':'Dar corazón'):'Corazones',
      'aria-pressed':writable?String(mine):null},(mine||(!flags?.hl&&likes.length)?'❤️':'🤍')+(!flags?.hl&&likes.length?' '+likes.length:''));
    box.replaceChildren(h('div',{class:'fc-top'},heart,flags?.nc?null:h('span',{class:'fc-t'},'¿Qué te recuerda esta foto?')));
    if(comments.length)box.append(h('div',{class:'fc-l'},comments.map(x=>{
      const row=h('div',{class:'fc-c'},h('b',null,nm(x.w)),x.t);
      if(writable&&window.FOTOCOM.canRemove(x)){
        const remove=h('button',{class:'x',type:'button'});
        buttonIcon(remove,'trash','Borrar comentario');
        remove.onclick=()=>confirmAction(remove,'Borrar para los dos',()=>{
          if(canWrite())window.FOTOCOM.remove(x.id);
        });
        row.prepend(remove);
      }
      return row;
    })));
    if(!writable)return;
    heart.onclick=()=>{
      if(!canWrite()||VIEWER()!==me||curId()!==f)return;
      const id='lk:'+f+':'+me, old=S.all().find(x=>x.id===id), on=!(old&&!old.x&&old.on), u=stamp(old);
      if(old){Object.assign(old,{on,x:0,u});S.save()}
      else S.add({id,k:'lk',f,w:me,on,a:u,u});
      if(on)notify('❤️ Le encantó una foto');
      box.querySelector('button')?.focus({preventScroll:true});
    };
    if(flags?.nc)return;
    const input=h('input',{class:'pq-in',maxlength:'140','aria-label':'Comentario de la foto',
      placeholder:'Deja un comentario…',required:true});
    input.defaultValue=ownComment?.t||'';
    if(draft!==null)input.value=draft;
    const form=h('form',{class:'fc-f',autocomplete:'off'},input,
      h('button',{type:'submit','aria-label':ownComment?'Actualizar comentario':'Enviar comentario'},'✓'));
    form.onsubmit=e=>{
      e.preventDefault();
      if(!canWrite()||VIEWER()!==me||curId()!==f||settings(f)?.nc)return;
      const t=input.value.trim();
      if(!t||t.length>140||t===ownComment?.t)return;
      const id=ownComment?.id||'c:'+f+':'+me, old=S.all().find(x=>x.id===id), u=stamp(old);
      input.defaultValue=t;
      if(old){Object.assign(old,{t,x:0,u});S.save()}
      else S.add({id,k:'c',f,w:me,t,a:u,u});
      notify('💬 Comentó una foto');
      box.querySelector('input')?.focus({preventScroll:true});
    };
    box.append(form);
  }
  function badges(){const byMedia=window.PUBS?.recordsByMedia();document.querySelectorAll('#car .slide').forEach(s=>{const id=s.dataset.id;let b=s.querySelector('.fc-n');const L=id?of(id):[],flags=byMedia?.get(id);
    const n=flags?.nc?0:L.filter(x=>x.k==='c').length, lk=flags?.hl?0:L.filter(x=>x.k==='lk'&&x.on).length;
    if(!n&&!lk){if(b)b.remove();return} if(!b){b=document.createElement('span');b.className='fc-n';s.append(b)} b.textContent=(lk?'❤️'+(lk>1?lk:''):'')+(n?' 💬'+n:'')})}
  function pending(){
    const unseen=visible(VIEWER())?S.all().filter(x=>!x.x&&x.k==='c'&&x.w===other()&&(x.u||x.a)>seen()).sort((a,b)=>(b.u||b.a)-(a.u||a.a)):[];
    PEND.set('fotocom',{n:unseen.length,t:unseen.length===1?'💬 Tienes un comentario en una foto':'💬 Tienes '+unseen.length+' comentarios en fotos',go:()=>{
      const id=unseen[0]?.f;
      const view=window.PUBS?.recordById(id)?.ar?'archivo':'fotos';
      if(window.PUBS?.lista(view).some(post=>post.record?.id===id)){
        PERFIL_GO(view);
        PUBLICACIONES_OPEN(id,view);
        return;
      }
      GOTO('momentos');
      const i=GAL.items.findIndex(x=>x.id===id);
      if(i>=0&&galMounted)openLB(i,false);
    }});
  }
  window.addEventListener('carmove',()=>{if(curId()!==lastF)render();badges()});
  window.addEventListener('publicaciones-cambio',()=>{render();badges()});
  window.addEventListener('visor-foto',()=>{
    if(viewing()&&box.parentNode!==lb)lb.append(box);
    if(!viewing()&&box.parentNode!==home)home.insertBefore(box,anchor);
    if(curId()!==lastF)render();
  });
  window.addEventListener('viewerchange',()=>{lastF=null;render();pending()});
  if(!PV_MODE){
    let seenTimer;
    new IntersectionObserver(([entry])=>{
      clearTimeout(seenTimer);
      if(entry.isIntersecting&&!document.body.classList.contains('locked'))seenTimer=setTimeout(markSeen,2000);
    },{threshold:.4}).observe(box);
  }
  render();badges();pending();
})();
