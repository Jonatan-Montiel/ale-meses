/* ====== Mensaje en una botella (llega a una hora sorpresa) ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const sec=$('botella'); if(!(C.kanban&&C.kanban.gist)){sec.hidden=true;return}
  const S=SHARED('botella.bin','b','botella-cache',200,render);
  // hora sorpresa: entre 20 min y 6 h; si cae de madrugada, se recorre a la mañana
  function when(){let t=Date.now()+(20+Math.random()*340)*6e4;const h=MXD(t).getHours();if(h<8){const add=((8-h)*60+Math.random()*180)*6e4;t+=add}return Math.round(t)}
  const topic=w=>w==='yo'?(AV.ntfy||''):(AV.ntfyElla||'');
  let bottle=null, modal=null;
  function float(){
    const now=Date.now(), L=S.all().filter(x=>!x.x&&x.w===oth&&x.at<=now&&!x.o).sort((a,b)=>a.at-b.at);
    PEND.set('botella',{n:L.length,t:L.length===1?'🍾 Te llegó un mensaje en una botella':'🍾 Te llegaron '+L.length+' mensajes en una botella',go:()=>L[0]&&openB(L[0])});
    if(!L.length){if(bottle){bottle.remove();bottle=null}return}
    if(!bottle){bottle=document.createElement('button');bottle.className='bt-float';bottle.setAttribute('aria-label','Mensaje en una botella');buttonIcon(bottle,'cartas','Mensaje en una botella',22);document.body.append(bottle)}
    bottle.onclick=()=>openB(L[0]);
  }
  function openB(x){
    if(!modal){modal=document.createElement('div');modal.className='modal';modal.setAttribute('aria-label','Mensaje en una botella');modal.innerHTML='<div class="paper bt-paper"><button class="x" aria-label="Cerrar">×</button><div class="when-t"></div><p class="bt-t"></p></div>';document.body.append(modal);
      modal.querySelector('.x').onclick=()=>modal.classList.remove('open');modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open')})}
    modal.querySelector('.when-t').textContent='Un mensaje en una botella de '+nm(x.w);
    modal.querySelector('.bt-t').textContent=x.t; modal.classList.add('open'); burst(20);
    if(!x.o){x.o=Date.now();x.u=Date.now();S.save();avisar(`🍾 ${C.ella} encontró tu mensaje en una botella`,'botella')}
    float();
  }
  function render(){
    const now=Date.now(), mine=S.all().filter(x=>!x.x&&x.w===me).sort((a,b)=>b.a-a.a), got=S.all().filter(x=>!x.x&&x.w===oth&&x.at<=now).sort((a,b)=>b.at-a.at);
    const l=$('btList'); l.innerHTML='';
    mine.slice(0,8).forEach(x=>{const d=document.createElement('div');d.className='ds-i';d.innerHTML=`<div class="ds-t"><span class="dt-tag out">Tú → ${esc(nm(oth))}</span><br>${esc(x.t)}</div><div class="ds-f"><span>${x.o?'la encontró el '+fmtDia(x.o)+' '+fmtHora(x.o):x.at<=now?'ya llegó · Sin abrir':'va flotando… llega a una hora sorpresa'}</span></div>`;
      // editar o tirar la botella (las tuyas)
      const f=d.querySelector('.ds-f'), bx=document.createElement('span');bx.style.cssText='display:flex;gap:6px';
      const be=document.createElement('button');be.className='ds-b';be.textContent='Editar';
      const bd=document.createElement('button');bd.className='ds-b';buttonIcon(bd,'trash','Borrar');
      be.onclick=()=>{const t=d.querySelector('.ds-t');t.innerHTML='';const ta=document.createElement('textarea');ta.className='pq-in';ta.rows=3;ta.maxLength=600;ta.value=x.t;ta.style.width='100%';
        const ok=document.createElement('button');ok.className='ds-b';ok.textContent='Guardar';const no=document.createElement('button');no.className='ds-b';no.textContent='Cancelar';
        const r=document.createElement('div');r.style.cssText='display:flex;gap:6px;margin-top:6px';r.append(ok,no);t.append(ta,r);ta.focus();
        ok.onclick=()=>{const v=ta.value.trim();if(!v)return;x.t=v;x.u=Date.now();S.save();$('btSt').textContent='Botella editada'};no.onclick=()=>render()};
      const id=x.id;
      bd.onclick=()=>{confirmAction(bd,'Tirar la botella',()=>{
        const x=S.all().find(item=>item.id===id&&!item.x);if(!x)return;
        deleteSharedItem(S,x.id);$('btSt').textContent='Botella eliminada';
        if(x.nid&&!x.o&&x.at>Date.now()){const tp=topic(oth);if(tp)fetch('https://ntfy.sh/'+encodeURIComponent(tp.trim())+'/'+encodeURIComponent(x.nid),{method:'DELETE'}).catch(()=>{})}
      })};
      bx.append(be,bd);f.append(bx);
      l.append(d)});
    got.slice(0,8).forEach(x=>{const d=document.createElement('div');d.className='ds-i';d.innerHTML=`<div class="ds-t"><span class="dt-tag in">De ${esc(nm(oth))} para ti</span><br>${x.o?esc(x.t):'¡Te llegó! Toca la botella para abrirla'+unopened}</div><div class="ds-f"><span>${fmtDia(x.at)} ${fmtHora(x.at)}</span></div>`;if(!x.o)d.onclick=()=>openB(x);l.append(d)});
    if(!mine.length&&!got.length)l.append(contentEmpty('todavía no hay botellas en el mar',{
      label:'Escribir un mensaje',onAdd:()=>$('btIn').focus()
    }));
    float();
  }
  $('btForm').onsubmit=e=>{e.preventDefault();const i=$('btIn'),t=i.value.trim();if(!t)return;const at=when();
    const rec={id:UID(),w:me,t,at,a:Date.now(),u:Date.now()}; S.add(rec);i.value='';burst(10);$('btSt').textContent='¡Al agua! Le va a llegar a una hora sorpresa';
    const tp=topic(oth), aviso={topic:tp,title:'Mensaje en una botella',message:'Te llegó un mensaje en una botella de '+nm(me)+'. Ábrelo en Nuestro lugar',
      tags:['love_letter'],priority:4,click:location.origin+location.pathname+'?ir=botella'};
    const envio=oth==='ella'?enviarAvisoElla('botella',aviso,{at}):
      tp&&AV_VE('botella',oth)?NTFY({...aviso,delay:String(Math.round(at/1000))}):null;
    envio?.then(r=>r&&r.json?r.json():null).then(j=>{if(j&&j.id){const x=S.all().find(y=>y.id===rec.id);if(x){x.nid=String(j.id);x.u=Date.now();S.save()}}}).catch(()=>{})};
  render(); pollVisible(float,30000); window.addEventListener('unlocked',()=>setTimeout(float,1500));
})();

/* ====== «Me debes…» ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const S=SHARED('debo.bin','d','debo-cache',300,render);
  const Q=[['😘','beso'],['🤗','abrazo'],['💆','masaje'],['🍽️','cena'],['🍦','helado'],['🎬','peli'],['☕','café']];
  let who=oth, pick=0;
  const pl=(n,w)=>n===1?w:(/[aeiouáéíóú]$/.test(w)?w+'s':w+'es');
  let mounted=false;
  function render(){
    if(!mounted)return;
    const L=S.all().filter(x=>!x.x&&(x.n-(x.p||0))>0);
    const col=(debtor,el,title)=>{const it=L.filter(x=>x.d===debtor).sort((a,b)=>b.a-a.a);el.innerHTML=`<div class="db-h">${title}</div>`;
      if(!it.length)el.innerHTML+='<div class="db-e">nada pendiente</div>';
      it.forEach(x=>{const r=x.n-(x.p||0),d=document.createElement('div');d.className='db-i';d.innerHTML=`<span class="e">${esc(x.e||'💗')}</span><span class="t"><b>${r}</b> ${esc(pl(r,x.t))}</span>`;
        const b=document.createElement('button');b.textContent='pagado';b.title='Marcar uno como pagado';
        b.onclick=()=>{x.p=(x.p||0)+1;x.u=Date.now();S.save();burst(10);avisar(`✓ ${C.ella} marcó como pagado: 1 ${x.t} ${x.e||'💗'}`,'debo')};
        d.append(b);el.append(d)})};
    col(oth,$('dbA'),`${nm(oth)} te debe`); col(me,$('dbB'),'Tú le debes');
    const w=$('dbWho');w.innerHTML='';[[oth,'Me debe'],[me,'Le debo']].forEach(([k,l])=>{const b=document.createElement('button');b.textContent=l;b.className=who===k?'cur':'';b.onclick=()=>{who=k;render()};w.append(b)});
    const q=$('dbQ');q.innerHTML='';Q.forEach(([e,t],i)=>{const b=document.createElement('button');b.textContent=e+' '+t;b.className=pick===i?'cur':'';b.onclick=()=>{pick=i;$('dbOtro').value='';render()};q.append(b)});
  }
  LAZY('debo',()=>{
    mounted=true;
    $('dbForm').onsubmit=e=>{e.preventDefault();const n=Math.max(1,Math.min(99,+$('dbN').value||1)),otro=$('dbOtro').value.trim();const [e0,t0]=otro?['💗',otro]:Q[pick];
      S.add({id:UID(),d:who,by:me,e:e0,t:t0,n,p:0,a:Date.now(),u:Date.now()});burst(8);$('dbN').value='1';$('dbOtro').value='';
      avisar(who===oth?`${e0} ${C.ella} anotó que le debes ${n} ${pl(n,t0)} 😘`:`${e0} ${C.ella} anotó que te debe ${n} ${pl(n,t0)} 😘`,'debo');render()};
    render();
  });
})();

/* ====== ¿Quién elige hoy? ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const CATS=[['peli','peli','La peli'],['comida','comida','Dónde comer'],['musica','musica','La música'],['plan','planes','El plan'],['serie','serie','La serie']];
  const S=SHARED('elige.bin','e','elige-cache',400,render);
  let mounted=false;
  function render(){
    if(!mounted)return;
    const box=$('qeBox'), open=new Set([...box.querySelectorAll('details[open]')].map(d=>d.dataset.cat));
    box.replaceChildren();
    CATS.forEach(([k,e,t])=>{const L=S.all().filter(x=>!x.x&&x.c===k).sort((a,b)=>b.a-a.a), na=L.filter(x=>x.w==='ella').length, nj=L.filter(x=>x.w==='yo').length, last=L[0];
      const turn=na===nj?(last?(last.w==='yo'?'ella':'yo'):null):(na<nj?'ella':'yo');
      const d=document.createElement('div');d.className='qe-r';
      const status=turn?'Hoy elige '+esc(nm(turn)):'Nadie ha elegido';
      d.innerHTML=`<details data-cat="${k}"><summary>${icoSVG(e,20)}<span><b>${t}</b><small class="qe-t">${status}</small></span></summary><div class="qe-c">${esc(C.ella)}: ${na} y ${esc(C.yo)}: ${nj}${last?'. La última vez eligió '+esc(nm(last.w)):''}</div><div class="qe-b"></div></details>`;
      d.firstElementChild.open=open.has(k);
      const bb=d.querySelector('.qe-b');
      const add=w=>{if(PV_MODE)return;S.add({id:UID(),c:k,w,a:Date.now(),u:Date.now()});burst(6)};
      const btn=(parent,t,f,cls='')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=t;b.disabled=PV_MODE;b.onclick=()=>f(b);parent.append(b)};
      if(!turn)btn(d,'Sortear',b=>{b.disabled=true;b.textContent='…';setTimeout(()=>add(Math.random()<.5?'ella':'yo'),700)},'qe-sort');
      btn(bb,turn===me?'Ya elegí yo':turn?'Mejor elegí yo':'Elegí yo',()=>add(me));
      btn(bb,(turn===oth?'Ya eligió ':turn?'Mejor eligió ':'Eligió ')+nm(oth),()=>add(oth));
      box.append(d)});
  }
  LAZY('elige',()=>{
    mounted=true;
    render();
  });
})();

/* ====== Horóscopo del amor ====== */
(function(){
  const $=id=>document.getElementById(id), box=$('hoBox'); if(!box)return;
  const L=(C.horoscopo||[]).filter(Boolean); if(!L.length){$('horoscopo').hidden=true;return}
  const COL=['rosa 💗','rojo ❤️','dorado ✨','azul 💙','morado 💜','blanco 🤍','verde 💚','naranja 🧡'];
  function render(){const d=DK(MXD()), n=Math.floor((new Date(d+'T12:00:00')-new Date('2026-01-01T12:00:00'))/864e5);
    let s=n*2654435761>>>0; const r=()=>{s=(s*1103515245+12345)>>>0;return s/4294967296};
    const a=L[Math.floor(r()*L.length)]; let b=L[Math.floor(r()*L.length)]; if(L.length>1)while(b===a)b=L[Math.floor(r()*L.length)];
    box.innerHTML=`<div class="card ho"><div class="daily-l">${esc(MXD().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'}))}</div><p>🔮 ${esc(FILL(a))}</p><p>✨ ${esc(FILL(b))}</p><div class="ho-x"><span>🍀 número de la suerte: <b>${1+Math.floor(r()*99)}</b></span><span>🎨 color del día: <b>${COL[Math.floor(r()*COL.length)]}</b></span><span>💞 compatibilidad hoy: <b>${85+Math.floor(r()*16)}%</b></span></div></div>`}
  LAZY('horoscopo',()=>sectionInterval('horoscopo',render,600000,{immediate:true}));
})();


