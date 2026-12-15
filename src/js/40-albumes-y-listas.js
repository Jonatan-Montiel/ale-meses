  /* ---------- Álbumes por mes ---------- */
  safe(()=>{
    const box=$('alBox'); if(!box)return;
    let started=false;
    const S=SHARED('albumes.bin','t','albumes-cache',200,()=>{if(started)render(true)},{readOnly:PV_MODE});
    const title=k=>{const x=S.all().find(y=>y.id===k&&!y.x&&y.t);if(x)return x.t;if(k==='siempre')return 'Nuestras fotos de siempre';const [y,m]=k.split('-').map(Number);return MESN[m-1].charAt(0).toUpperCase()+MESN[m-1].slice(1)+' '+y};
    function photos(){
      const P=[], seen=new Set(), add=(k,o)=>{const id=o.g||o.src;if(!id||seen.has(id))return;seen.add(id);P.push(Object.assign({k},o))};
      GAL.items.forEach(x=>{
        if(esVideoMomento(x))return;
        const day=diaFotoGaleria(x);
        if(x.src||x.own)add(day?day.slice(0,7):'siempre',{g:x.own?x.id:null,src:x.src,a:x.a||0,day,own:x.own});
      });
      LSA('diario-cache').filter(x=>!x.x&&x.ph).forEach(x=>add((x.d||dayOf(x.a)).slice(0,7),{g:x.ph,a:x.a}));
      LSA('planes-cache').filter(x=>!x.x&&(x.ph||x.phy)).forEach(x=>{
        const a=x.d||x.a, k=dayOf(a).slice(0,7);
        [x.ph,x.phy].forEach(g=>add(k,{g,a}));
      });
      LSA('fotoreto-cache').filter(x=>!x.x&&x.g&&x.a).forEach(x=>add(dayOf(x.a).slice(0,7),{g:x.g,a:x.a}));
      LSA('bingo-cache').filter(x=>!x.x&&x.g&&x.a).forEach(x=>add(dayOf(x.a).slice(0,7),{g:x.g,a:x.a}));
      return P.filter(x=>x.k==='siempre'||/^\d{4}-\d\d$/.test(x.k));
    }
    const setImg=(im,p,host)=>{
      if(p.src){
        im.src=repoPhotoStates.get(p.src)?.url||p.src;
        if(repoPhotoStates.has(p.src)&&!repoPhotoStates.get(p.src).url){
          im.classList.add('photo-wait');const status=repoPhotoStatus(p.src);
          if(host)host.append(status);else queueMicrotask(()=>im.after(status));
        }
      }else if(p.own)alAcercarseFoto(host||im,()=>loadPhotoInto(im,()=>GAL.loadPhoto(p.g,true),host));
      else loadPhotoInto(im,()=>pic(p.g),host);
    };
    let key='';
    function render(force){
      const P=photos(), sig=JSON.stringify([P.map(p=>[p.k,p.day,p.g||p.src,!!p.src]),S.all().map(x=>[x.id,x.t,x.u])]);
      if(!force&&sig===key)return; key=sig;
      const by={}; P.forEach(p=>(by[p.k]=by[p.k]||[]).push(p));
      const ks=Object.keys(by).filter(k=>k!=='siempre').sort().reverse(); if(by.siempre)ks.push('siempre');
      box.innerHTML='';
      if(!ks.length){const c=mk('div','card');c.append(mk('div','tr-h','Cuando suban fotos se van acomodando aquí solas, por mes'));box.append(c);return}
      const g=mk('div','al-g');
      ks.forEach(k=>{const L=by[k].sort((a,b)=>(b.a||0)-(a.a||0)), b=mk('button','al-c'); b.type='button';
        const cover=mk('div','al-cover');cover.append(b);
        const im=mk('img');im.alt='Foto de portada del álbum';im.loading='lazy';im.decoding='async';setImg(im,L[0],cover);const t=mk('div');t.append(mk('b',null,title(k)),mk('small',null,L.length+(L.length===1?' foto':' fotos')));b.append(im,t);b.onclick=()=>openA(k,L);g.append(cover)});
      box.append(g);
    }
    function openA(k,L){
      const ov=mk('div','al-ov'), hd=mk('div','al-hd'), x=mk('button',null,'Cerrar'); x.type='button'; x.onclick=()=>ov.remove();
      ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Álbum: '+title(k));
      hd.append(mk('b',null,title(k)),x); ov.append(hd);
      if(k!=='siempre'&&!PV_MODE){const f=mk('form','al-nm'),i=mk('input');i.placeholder='Ponle nombre (ej. «El mes del viaje»)';i.maxLength=40;i.value=(S.all().find(y=>y.id===k&&!y.x)||{}).t||'';
        const sv=mk('button',null,'Guardar');f.append(i,sv);f.onsubmit=e=>{e.preventDefault();const t=i.value.trim(),ex=S.all().find(y=>y.id===k);if(ex){ex.t=t;ex.x=0;ex.u=Date.now();S.save()}else S.add({id:k,t,w:ME(),a:Date.now(),u:Date.now()});hd.querySelector('b').textContent=title(k);burst(8)};ov.append(f)}
      const byDay=new Map();
      L.forEach(p=>{const day=p.day||'';if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push(p)});
      const th=mk('div','al-th');
      function appendPhoto(p){
        const thumb=mk('div','al-thumb'),im=mk('img');thumb.append(im);im.alt='Foto de un momento';im.loading='lazy';im.decoding='async';setImg(im,p,thumb);keyboardClick(im,'Ampliar foto del álbum');im.onclick=()=>{
        if(!im.src||repoPhotoStates.has(im.getAttribute('src')))return;
        const bg=mk('div','al-big'),b2=mk('img');b2.decoding='async';b2.src=im.src;b2.alt='Foto ampliada del álbum';bg.append(b2);
        bg.setAttribute('role','dialog');bg.setAttribute('aria-label','Foto ampliada');
        const cerrar=mk('button','lb-close','×');cerrar.type='button';cerrar.setAttribute('aria-label','Cerrar foto ampliada');
        bg.onclick=()=>{bg.remove();im.focus({preventScroll:true})};
        bg.append(cerrar);document.body.append(bg);cerrar.focus({preventScroll:true});
        };th.append(thumb);
      }
      [...byDay.keys()].sort().reverse().forEach(day=>{
        if(day){
          const date=CAL.format(day,{weekday:'long',day:'numeric',month:'long'});
          th.append(mk('h3','al-dia',date.charAt(0).toUpperCase()+date.slice(1)));
        }else if(byDay.size>1){
          th.append(mk('h3','al-dia','Más fotos'));
        }
        byDay.get(day).forEach(appendPhoto);
      });
      ov.append(th); document.body.append(ov);
    }
    LAZY('albumes',()=>{
      started=true;
      render(true);
      const renderCurrent=()=>{if(sectionActive($('albumes')))render()};
      sectionInterval('albumes',renderCurrent,8000);
      window.addEventListener('resize',renderCurrent);
      window.addEventListener('foto-lista',renderCurrent);
      window.addEventListener('indice-fotos',renderCurrent);
    });
  });

  /* ---------- Nuestra historia ---------- */
  safe(()=>{
    const box=$('hiBox'); if(!box)return;
    let started=false;
    const S=SHARED('historia.bin','h','historia-cache',300,()=>{if(started)render(true)});
    let all=false, key='';
    function events(){
      const E=[], st=new Date(C.inicio+'T12:00:00'), now=MXD();
      if(isDK(C.inicio))E.push({d:C.inicio,e:'💞',t:'El día que empezó todo'});
      for(let m=1;m<600;m++){const d=new Date(st.getFullYear(),st.getMonth()+m,st.getDate(),12);if(d>now)break;E.push({d:DK(d),e:m%12===0?'🥂':'🌙',t:m%12===0?'¡'+(m/12)+(m===12?' año':' años')+' juntos!':m+(m===1?' mes':' meses')+' juntos',sm:m%12!==0})}
      LSA('planes-cache').filter(x=>!x.x&&x.c==='d'&&x.d).forEach(x=>E.push({d:dayOf(x.d),e:'🎉',t:'Cumplimos un plan: '+x.t,g:x.ph||x.phy,section:'planes'}));
      LSA('eventos-cache').filter(x=>!x.x&&isDK(x.f)&&x.f<=TODAY()).forEach(x=>E.push({d:x.f,e:'🗓️',t:String(x.t||''),section:'viene'}));
      S.all().filter(x=>!x.x&&isDK(x.d)).forEach(x=>E.push({d:x.d,e:x.e||'⭐',t:x.t,g:x.g,own:x}));
      return E.filter(x=>isDK(x.d)).sort((a,b)=>b.d.localeCompare(a.d)||(a.sm?1:0)-(b.sm?1:0));
    }
    eventosHistoria=events;
    const EM=['⭐','💋','✈️','🏠','🎂','💍','🍽️','🎬','🌊','⛰️','🎶','🐶','🎁'];
    function render(force){
      const E=events(), sig=JSON.stringify([all,E.map(x=>[x.d,x.t,x.g])]); if(!force&&sig===key)return; key=sig;
      box.innerHTML='';
      const l=mk('div','hi-l'); (all?E:E.slice(0,10)).forEach(x=>{
        const r=mk('div','hi-e'+(x.sm?' sm':'')), c=mk('div','card');
        c.append(mk('small',null,new Date(x.d+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'})),mk('div',null,x.t));
        if(x.own&&x.own.w===ME()){const del=mk('button','hi-x');buttonIcon(del,'trash','Borrar');del.type='button';del.onclick=()=>{confirmAction(del,'Borrar para los dos',()=>deleteSharedItem(S,x.own.id))};c.prepend(del)}
        if(x.g){const im=mk('img');im.alt='Foto de un momento';im.loading='lazy';im.decoding='async';loadPhotoInto(im,()=>pic(x.g));c.append(im)}
        r.append(mk('span',null,x.e),c); l.append(r)});
      box.append(l);
      if(E.length>10){const b=mk('button','pq-ed',all?'Ver menos':'Ver toda nuestra historia ('+E.length+')');b.type='button';b.onclick=()=>{all=!all;render(true)};const w=mk('div');w.style.textAlign='center';w.append(b);box.append(w)}
      const c=mk('div','card');c.style.marginTop='14px';c.append(mk('div','daily-l','Agregar un momento'));
      const f=mk('form','hi-add'), se=mk('select'), d=mk('input'), t=mk('input'), b=mk('button','btn small','＋ Guardar en nuestra historia');
      EM.forEach(e=>{const o=mk('option',null,e);o.value=e;se.append(o)}); d.type='date'; d.value=TODAY(); d.max=TODAY(); t.type='text'; t.placeholder='ej. Nuestra primera cita'; t.maxLength=120;
      f.append(se,d,t,b); f.onsubmit=e=>{e.preventDefault();const tx=t.value.trim();if(!tx||!isDK(d.value))return;S.add({id:UID(),d:d.value,e:se.value,t:tx,w:ME(),a:Date.now(),u:Date.now()});burst(14);avisar(`📜 ${C.ella} agregó un momento a nuestra historia: ${tx}`,'historia')};
      c.append(f); box.append(c);
    }
    LAZY('historia',()=>{
      started=true;
      render(true);
      const renderCurrent=()=>{if(sectionActive($('historia')))render()};
      sectionInterval('historia',renderCurrent,15000);
      window.addEventListener('resize',renderCurrent);
    });
  });

  /* ---------- Botón de tregua ---------- */
  safe(()=>{
    const box=$('trBox'); if(!box)return;
    const S=SHARED('tregua.bin','t','tregua-cache',200,render);
    const K={abrazo:['🤗','Necesito un abrazo'],ratito:['🌿','Necesito un ratito'],hablamos:['💬','¿Hablamos?']};
    const R={voy:'🏃 Voy para allá',aqui:'💗 Aquí estoy',ok:'🤍 Tómate tu tiempo, aquí estoy',si:'💬 Sí, hablemos'};
    const RS={abrazo:['voy','aqui'],ratito:['ok'],hablamos:['si','aqui']};
    function render(){
      const L=S.all().filter(x=>!x.x).sort((a,b)=>b.a-a.a), fresh=x=>Date.now()-x.a<36*3600e3;
      const inc=L.find(x=>x.w===OT()&&fresh(x)), mine=L.find(x=>x.w===ME()&&fresh(x));
      box.innerHTML='';
      if(inc){const k=K[inc.k]||K.abrazo, c=mk('div','card tr-in');
        c.append(mk('div','tr-t',NM(OT())+': «'+k[1]+'»'),mk('div','tr-w',fmtDia(inc.a)+' a las '+fmtHora(inc.a)));
        if(inc.r)c.append(mk('div','tr-r','Le contestaste: '+sinEmoji(R[inc.r]||'')));
        else{const bs=mk('div','cm-chips');(RS[inc.k]||RS.abrazo).forEach(r=>{const b=mk('button',null,sinEmoji(R[r]));b.type='button';b.onclick=()=>{inc.r=r;inc.ra=Date.now();inc.u=Date.now();S.save();burst(12);avisar(`🕊️ ${C.ella} te contestó: ${R[r]}`,'tregua')};bs.append(b)});c.append(bs)}
        box.append(c)}
      const c=mk('div','card'); c.append(mk('div','daily-l','Para cuando las cosas están tensas'),mk('div','tr-h','Con un toque le llega a '+NM(OT())+', sin tener que escribir nada'));
      const g=mk('div','tr-g'); Object.entries(K).forEach(([k,[e,t]])=>{const b=mk('button','tr-b');b.type='button';b.append(mk('b',null,t));
        b.onclick=()=>{S.add({id:UID(),w:ME(),k,a:Date.now(),u:Date.now()});burst(10);avisar(`${e} ${C.ella}: «${t}»`,'tregua')};g.append(b)});
      c.append(g);
      if(mine)c.append(mk('div','tr-st',mine.r?NM(OT())+' te contestó: '+sinEmoji(R[mine.r]||''):'Le mandaste «'+(K[mine.k]||K.abrazo)[1]+'» a las '+fmtHora(mine.a)));
      box.append(c);
      PEND.set('tregua',{n:inc&&!inc.r?1:0,t:'🕊️ '+NM(OT())+': «'+(inc?(K[inc.k]||K.abrazo)[1]:'')+'»',go:()=>GOTO('tregua')});
    }
    render(); everyVis(render,60000);
  });

  /* ---------- Lista compartida ---------- */
  safe(()=>{
    const box=$('liBox'); if(!box)return;
    const syncStatus=h('div',{class:'kb-st',role:'status',hidden:true});
    const showPending=()=>{
      const pending=!PV_MODE&&GG.on&&navigator.onLine===false&&LS.get('lista-cache-pend')==='1';
      syncStatus.hidden=!pending;
      syncStatus.textContent=pending?PENDIENTE_SIN_RED:'';
    };
    const S=SHARED('lista.bin','l','lista-cache',500,render,{readOnly:PV_MODE});
    window.addEventListener('online',showPending);
    window.addEventListener('offline',showPending);
    const CAT=[['super','Súper'],['casa','Casa'],['viaje','Viaje'],['otro','Otro']];
    let cat='super'; try{cat=localStorage.getItem('li-cat')||'super'}catch(e){} if(!CAT.some(c=>c[0]===cat))cat='super';
    function render(focus){
      box.innerHTML='';
      const ch=mk('div','cm-chips'); CAT.forEach(([k,l])=>{const n=S.all().filter(x=>!x.x&&!x.ok&&x.c===k).length;const b=mk('button',k===cat?'cur':'',l+(n?' ('+n+')':''));b.type='button';b.onclick=()=>{cat=k;if(!PV_MODE)try{localStorage.setItem('li-cat',k)}catch(_){}render()};ch.append(b)});
      box.append(ch);
      const lab=CAT.find(c=>c[0]===cat), f=mk('form','kb-add li-add'), i=mk('input'), b=mk('button','btn small');buttonIcon(b,'plus','Agregar');
      i.placeholder='Agregar a '+lab[1].toLowerCase()+'…'; i.maxLength=80; i.disabled=b.disabled=PV_MODE; f.append(i,b);
      f.onsubmit=e=>{e.preventDefault();if(PV_MODE)return;const t=i.value.trim();if(!t)return;S.add({id:UID(),c:cat,t,w:ME(),a:Date.now(),u:Date.now()});
        let l=0;try{l=+(localStorage.getItem('li-av')||0)}catch(_){}if(Date.now()-l>15*60e3){try{localStorage.setItem('li-av',String(Date.now()))}catch(_){}avisar(`🛒 ${C.ella} agregó a nuestra lista: ${t}`,'lista')}
        render(true)};
      box.append(f,syncStatus);
      queueMicrotask(showPending);
      const L=S.all().filter(x=>!x.x&&x.c===cat).sort((a,b)=>(a.ok?1:0)-(b.ok?1:0)||a.a-b.a), ul=mk('div','li-l');
      if(!L.length)ul.append(mk('div','nb-empty','Nada por aquí todavía'));
      L.forEach(x=>{const r=mk('label','li-i'+(x.ok?' ok':'')), c=mk('input');c.type='checkbox';c.checked=!!x.ok;c.disabled=PV_MODE;
        c.onchange=()=>{x.ok=c.checked?Date.now():0;x.ow=ME();x.u=Date.now();S.save()};r.append(c,mk('span',null,x.t),mk('small',null,NM(x.w)));ul.append(r)});
      box.append(ul);
      if(!PV_MODE&&L.some(x=>x.ok)){const w=mk('div');w.style.textAlign='center';const cl=mk('button','pq-ed','Quitar los palomeados');cl.type='button';cl.onclick=()=>{S.all().forEach(x=>{if(!x.x&&x.c===cat&&x.ok){x.x=1;x.u=Date.now()}});S.save()};w.append(cl);box.append(w)}
      if(focus)setTimeout(()=>{const n=box.querySelector('.li-add input');n&&n.focus()},20);
    }
    render();
  });

  /* ---------- Bingo de citas ---------- */
  safe(()=>{
    const box=$('bgBox'); if(!box)return;
    const S=SHARED('bingo.bin','b','bingo-cache',300,render);
    const DEF=['Picnic en un parque','Cocinar algo nuevo','Noche de karaoke','Ver el amanecer','Ir a un museo','Maratón de pelis con cobijas','Probar un restaurante nuevo','Paseo en bici',
      'Noche de juegos de mesa','Cita sin celulares','Ir a un mercado o tianguis','Hacer un postre juntos','Bailar en la sala','Ver las estrellas','Escribirnos una carta y leerla juntos','Visitar un pueblo cerca'];
    const base=()=>{const L=(C.bingo||[]).map(FILL).map(s=>String(s).trim()).filter(Boolean);DEF.forEach(d=>{if(L.length<16&&!L.includes(d))L.push(d)});return L.slice(0,16)};
    const round=()=>{const x=S.all().find(y=>y.id==='round');return x?(+x.r||0):0};
    const card=r=>{const L=base();let s=r*9301+49297;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280};if(r)for(let i=L.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[L[i],L[j]]=[L[j],L[i]]}return L};
    const mark=(r,i)=>S.all().find(x=>x.id==='r'+r+':'+i&&!x.x);
    const LINES=[[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],[0,4,8,12],[1,5,9,13],[2,6,10,14],[3,7,11,15],[0,5,10,15],[3,6,9,12]];
    const lines=r=>LINES.filter(l=>l.every(i=>mark(r,i))).length;
    let sel=null, busy=false;
    function setMark(r,i,t,g){const id='r'+r+':'+i, ex=S.all().find(x=>x.id===id), before=lines(r);
      if(ex){Object.assign(ex,{x:0,g:g||ex.g||'',w:ME(),a:Date.now(),u:Date.now()});S.save()}else S.add({id,r,i,t,g:g||'',w:ME(),a:Date.now(),u:Date.now()});
      const after=lines(r); burst(after>before?40:14);
      if(after===16||after===LINES.length)avisar(`🏆 ¡Llenaron toda la tarjeta del bingo de citas!`,'bingo');
      else if(after>before)avisar(`🎯 ¡Hicieron línea en el bingo de citas! (${C.ella} marcó: ${t})`,'bingo');
      else avisar(`🎯 ${C.ella} marcó en el bingo de citas: ${t}`,'bingo')}
    function render(){
      const r=round(), L=card(r), n=L.filter((_,i)=>mark(r,i)).length, ln=lines(r);
      box.innerHTML=''; const c=mk('div','card');
      c.append(mk('div','daily-l',n+' de 16 citas y '+(ln===1?'1 línea':ln+' líneas')));
      const g=mk('div','bg-g');
      L.forEach((t,i)=>{const m=mark(r,i), b=mk('button','bg-c'+(m?' on':'')+(sel===i?' sel':'')+(m&&m.g?' ph':''));b.type='button';b.append(mk('span',null,t));
        b.onclick=()=>{sel=sel===i?null:i;render()};
        if(m&&m.g){
          const cell=mk('div','tr-photo-cell');cell.append(b);
          loadPhotoInto(b,()=>pic(m.g),cell);g.append(cell);
        }else g.append(b)});
      c.append(g);
      if(sel!=null){const t=L[sel], m=mark(r,sel), s=mk('div','bg-s');s.append(mk('div','t',m?t+' · Marcada':t));
        if(m){if(m.g){const im=mk('img');im.alt='Foto de un momento';im.loading='lazy';im.decoding='async';loadPhotoInto(im,()=>pic(m.g));s.append(im)}s.append(mk('div','tr-w','La marcó '+NM(m.w)+' el '+fmtDia(m.a)));
          const un=mk('button','pq-ed','Desmarcar');un.type='button';un.onclick=()=>{confirmAction(un,'Desmarcar',()=>deleteSharedItem(S,m.id))};s.append(un)}
        else{const fi=mk('input');fi.type='file';fi.accept='image/*';fi.hidden=true;
          const bp=mk('button','btn small',busy?'Subiendo…':'Marcar con foto'), bn=mk('button','btn small alt','Marcar sin foto');bp.type=bn.type='button';bp.disabled=busy;
          bp.onclick=()=>fi.click(); bn.onclick=()=>{setMark(r,sel,t,'');sel=null;render()};
          fi.onchange=async()=>{const f=fi.files[0];if(!f)return;busy=true;render();try{const g2=await GG.newPhoto(await GG.shrink(f));setMark(r,sel,t,g2);sel=null}catch(e){}busy=false;render()};
          bn.style.marginLeft='8px'; s.append(bp,bn,fi)}
        c.append(s)}
      if(ln){const p=mk('div','card bg-pz');p.style.marginTop='12px';
        p.append(mk('b',null,n===16?'¡Tarjeta completa!':'¡Hicieron línea!'),mk('div',null,FILL(n===16?(C.premioBingoTodo||'Una cita sorpresa planeada por los dos 💞'):(C.premioBingo||'Quien marcó la última casilla elige la próxima cita 💗'))));
        if(n===16){const nb=mk('button','btn small','Nueva tarjeta');nb.type='button';nb.onclick=()=>{const x=S.all().find(y=>y.id==='round');if(x){x.r=r+1;x.u=Date.now();S.save()}else S.add({id:'round',r:r+1,a:Date.now(),u:Date.now()});sel=null};p.append(nb)}
        c.append(p)}
      box.append(c);
    }
    render();
  });
})();
