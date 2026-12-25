/* ====== Tregua y lista compartida ====== */
const LISTAS=[['super','Súper'],['casa','Casa'],['viaje','Viaje'],['otro','Otro']];
(function(){
  const $=id=>document.getElementById(id), ME=VIEWER, OT=()=>ME()==='yo'?'ella':'yo';
  const NM=w=>w==='yo'?C.yo:C.ella;
  const mk=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};

  /* ---------- Botón de tregua ---------- */
  (()=>{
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
  })();

  /* ---------- Lista compartida ---------- */
  (()=>{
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
    const CAT=LISTAS;
    let cat='super'; try{cat=localStorage.getItem('li-cat')||'super'}catch(e){} if(!CAT.some(c=>c[0]===cat))cat='super';
    function agregar(ts,c){
      for(const t of ts)S.add({id:UID(),c,t,w:ME(),a:Date.now(),u:Date.now()});
      let l=0;try{l=+(localStorage.getItem('li-av')||0)}catch(_){}if(Date.now()-l>15*60e3){try{localStorage.setItem('li-av',String(Date.now()))}catch(_){}avisar(`🛒 ${C.ella} agregó a nuestra lista: ${ts.join(', ')}`,'lista')}
    }
    AGREGAR.lista=(ts,c)=>{agregar(ts,c);render()};
    function render(focus){
      // Lo que se está escribiendo sigue ahí cuando llega algo del otro celular.
      const previo=box.querySelector('.li-add input'), borrador=previo?.value||'', escribiendo=!!previo&&document.activeElement===previo, cursor=previo?.selectionStart;
      box.innerHTML='';
      const ch=mk('div','cm-chips'); CAT.forEach(([k,l])=>{const n=S.all().filter(x=>!x.x&&!x.ok&&x.c===k).length;const b=mk('button',k===cat?'cur':'',l+(n?' ('+n+')':''));b.type='button';b.onclick=()=>{cat=k;if(!PV_MODE)try{localStorage.setItem('li-cat',k)}catch(_){}render()};ch.append(b)});
      box.append(ch);
      const lab=CAT.find(c=>c[0]===cat), f=mk('form','kb-add li-add'), i=mk('input'), b=mk('button','btn small');buttonIcon(b,'plus','Agregar');
      i.placeholder='Agregar a '+lab[1].toLowerCase()+'…'; i.maxLength=80; i.disabled=b.disabled=PV_MODE; i.value=borrador; f.append(i,b);
      f.onsubmit=e=>{e.preventDefault();if(PV_MODE)return;const t=i.value.trim();if(!t)return;i.value='';agregar([t],cat);render(true)};
      box.append(f,syncStatus);
      if(escribiendo){i.focus({preventScroll:true});i.setSelectionRange(cursor,cursor)}
      queueMicrotask(showPending);
      const L=S.all().filter(x=>!x.x&&x.c===cat).sort((a,b)=>(a.ok?1:0)-(b.ok?1:0)||a.a-b.a), ul=mk('div','li-l');
      if(!L.length)ul.append(contentEmpty('Nada por aquí todavía',{icon:'listas'}));
      L.forEach(x=>{const r=mk('label','li-i'+(x.ok?' ok':'')), c=mk('input');c.type='checkbox';c.checked=!!x.ok;c.disabled=PV_MODE;
        c.onchange=()=>{x.ok=c.checked?Date.now():0;x.ow=ME();x.u=Date.now();S.save()};r.append(c,mk('span',null,x.t),mk('small',null,NM(x.w)));
        ul.append(filaDeslizable(r,x.t,btn=>confirmAction(btn,'Borrar para los dos',()=>{
          const cur=S.all().find(y=>y.id===x.id);if(!cur||cur.x)return;cur.x=1;cur.u=Date.now();S.save()})))});
      box.append(ul);
      if(!PV_MODE&&L.some(x=>x.ok)){const w=mk('div');w.style.textAlign='center';const cl=mk('button','pq-ed','Quitar los palomeados');cl.type='button';cl.onclick=()=>{S.all().forEach(x=>{if(!x.x&&x.c===cat&&x.ok){x.x=1;x.u=Date.now()}});S.save()};w.append(cl);box.append(w)}
      if(focus)setTimeout(()=>{const n=box.querySelector('.li-add input');n&&n.focus()},20);
    }
    render();
  })();
})();
