/* ====== ¿Quién es más probable que…? ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const Q=(C.probable||[]).filter(Boolean); const sec=$('probable'); if(!Q.length){sec.hidden=true;return}
  const S=SHARED('probable.bin','v','probable-cache',800,render);
  const dayN=d=>Math.floor((new Date(d+'T12:00:00Z')-new Date('2026-01-01T12:00:00Z'))/864e5);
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
