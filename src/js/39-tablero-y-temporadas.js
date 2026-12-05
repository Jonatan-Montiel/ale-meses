/* =====================================================================
   NUEVO: tablero de Hoy, temporadas, puntitos, índice y funciones
   (buenas noches, un día como hoy, mapa del año, álbumes, historia,
   tregua, lista compartida, bingo de citas, reacciones)
   ===================================================================== */
function REACT(btn,x,w,save,what){
  const old=btn.parentNode.querySelector('.re-pk'); if(old){old.remove();return}
  const pk=document.createElement('span'); pk.className='re-pk';
  [['😂','Risa'],['🥺','Ternura'],['😍','Me encanta'],['🙌','Celebración'],['🥰','Cariño'],['💗 yo también','Yo también']].forEach(([e,label])=>{const b=document.createElement('button');b.type='button';b.textContent=e;b.setAttribute('aria-label','Reaccionar: '+label);
    b.onclick=ev=>{ev.stopPropagation();const on=!(x.re&&x.re[w]===e);x.re=Object.assign({},x.re,{[w]:on?e:''});x.u=Date.now();save();
      if(on){burst(6);avisar(`${e.split(' ')[0]} ${C.ella} reaccionó a tu ${what}`,'like')}};pk.append(b)});
  btn.after(pk);
}
let eventosHistoria=()=>[];
(function(){
  const LSA=datosLocales;
  const ME=()=>VIEWER(), OT=()=>ME()==='yo'?'ella':'yo', NM=w=>w==='yo'?C.yo:C.ella;
  const TODAY=()=>DK(MXD()), dayOf=t=>DK(MXD(t)), isDK=k=>/^\d{4}-\d\d-\d\d$/.test(String(k||''));
  const $=id=>document.getElementById(id);
  const mk=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
  const urls={}; const pic=g=>urls[g]||(GG.photo(g).then(u=>urls[g]=u));
  const safe=f=>{try{f()}catch(e){console.error(e)}};

  /* ---------- Fechas especiales solo en su temporada ---------- */
  safe(()=>{
    const md=s=>{s=String(s||'');const m=+s.slice(5,7),d=+s.slice(8,10);return m&&d?[m,d]:null};
    const near=([mm,dd],before,after)=>{const n=MXD(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate());
      return [-1,0,1].some(o=>{const diff=Math.round((new Date(t.getFullYear()+o,mm-1,dd)-t)/864e5);return diff<=before&&diff>=-after})};
    const FV=id=>!!(C.fechasVer&&C.fechasVer[id]==='siempre');
    const apply=()=>[['cumple',md(C.cumple),30,2],['cumpleyo',md(C.cumpleYo),30,2],['aniversario',md(C.inicio),30,7]].forEach(([id,d,b,a])=>{const s=$(id);if(s&&d)s.classList.toggle('fuera',!FV(id)&&!near(d,b,a))});
    apply(); setInterval(apply,3600e3);
  });

  /* ---------- Tablero de Hoy ---------- */
  safe(()=>{
    const tb=$('tablero'); if(!tb||tb.classList.contains('oculta'))return; // si ocultan «Hoy», las secciones del día se ven normales
    const D=[['animo','animo','Cómo te sientes'],['termo','termo','Cuánto me extrañas'],['sello','planes','Sello del día'],['pregunta','pregunta','Pregunta del día'],
      ['noches','noches','Buenas noches'],['extrano','nosotros','Te extraño'],['horoscopo','horoscopo','Horóscopo']];
    let last=tb, open=null;
    const close=()=>{if(open){const s=$(open);if(s)s.classList.remove('dash-open');open=null}};
    D.forEach(([id])=>{const s=$(id);if(!s)return;s.classList.add('dash-sec');last.after(s);last=s;
      const bk=mk('button','tb-back','← Volver a Hoy');bk.type='button';bk.onclick=()=>{close();render();tb.scrollIntoView({block:'start'})};s.prepend(bk)});
    window.DASH_OPEN=(id,noScroll)=>{close();const s=$(id);if(!s)return;s.classList.add('dash-open');open=id;window.dispatchEvent(new Event('resize'));
      if(!noScroll)setTimeout(()=>s.scrollIntoView({behavior:'smooth',block:'start'}),30)};
    const td=TODAY;
    const lastBy=(k,w,f)=>LSA(k).filter(x=>!x.x&&x.w===w&&(f?f(x):dayOf(x.a)===td())).sort((a,b)=>(b.a||0)-(a.a||0))[0];
    const tm=w=>LSA('detalles-cache').find(x=>x.id==='tm:'+w+':'+td()&&!x.x);
    const sl=w=>LSA('sellos-cache').find(x=>x.id===td()+':'+w&&!x.x);
    const pq=w=>LSA('preguntas-cache').find(x=>!x.x&&x.d===td()&&x.w===w&&NEWER(x,'rpr'));
    const nk=()=>{const d=MXD();if(d.getHours()<5)d.setDate(d.getDate()-1);return DK(d)};
    const nc=w=>LSA('noches-cache').find(x=>x.id===nk()+':'+w&&!x.x);
    const ST={
      animo:()=>{const m=lastBy('animo-cache',ME()),o=lastBy('animo-cache',OT());return m?['✓ '+(m.m||'')+(o?' y '+NM(OT())+' '+(o.m||''):''),'ok']:o?[NM(OT())+' ya dijo cómo se siente','new']:['toca una carita','']},
      termo:()=>{const m=tm(ME()),o=tm(OT()),v=x=>Math.max(0,Math.min(100,Math.round(+x.v)||0))+'%';return m?['✓ '+v(m)+(o?' y '+NM(OT())+' '+v(o):''),'ok']:o?[NM(OT())+' te extraña '+v(o),'new']:['desliza y mándalo','']},
      sello:()=>{const m=sl(ME()),o=sl(OT());return m?['✓ '+m.e+(o?' y '+NM(OT())+' '+o.e:''),'ok']:o?[NM(OT())+' eligió '+o.e,'new']:['¿cómo fue tu día?','']},
      pregunta:()=>{const m=pq(ME()),o=pq(OT());return m?[o?'✓ los dos contestaron':'✓ contestada. Falta '+NM(OT()),'ok']:o?[NM(OT())+' ya contestó','new']:['contesta la de hoy','']},
      noches:()=>{const m=nc(ME()),o=nc(OT());return m&&o?['✓ los dos','ok']:m?['✓ falta '+NM(OT()),'ok']:o?[NM(OT())+' ya te la dio','new']:['dásela al dormir','']},
      extrano:()=>{const n=LSA('extrano-cache').filter(x=>!x.x&&x.w===OT()&&dayOf(x.a)===td()).length;return n?[NM(OT())+' te extrañó '+(n===1?'1 vez':n+' veces')+' hoy','']:['toca si me extrañas','']},
      horoscopo:()=>['lo que dicen los astros hoy',''],
    };
    const vis=id=>{const s=$(id);return !!s&&!s.hidden&&!s.classList.contains('oculta')};
    const noteTarget=()=>vis('buzon')?'buzon':'voz';
    const notaHoy=()=>!!(lastBy('notas-cache',ME())||lastBy('voz-cache',ME()));
    const P=[['entrar','👋','Entrar',()=>true],['animo','🌤️','Ánimo',()=>!!lastBy('animo-cache',ME())],['termo','🌡️','Termómetro',()=>!!tm(ME())],
      ['sello','🗓️','Sello',()=>!!sl(ME())],['pregunta','💭','Pregunta',()=>!!pq(ME())],['buzon','💌','Notita o voz',notaHoy]];
    function render(){
      const g=$('tbGrid'); g.innerHTML='';
      D.forEach(([id,ic,tt])=>{const s=$(id);if(!s||s.hidden||s.classList.contains('oculta'))return;let r=['',''];try{r=ST[id]()}catch(e){}
        const b=mk('button','tb-t'+(r[1]?' '+r[1]:''));b.type='button';const icon=mk('span','tb-i');icon.innerHTML=icoSVG(ic,18);b.append(icon,mk('b',null,tt),mk('small',null,r[0]));b.onclick=()=>DASH_OPEN(id);g.append(b)});
      const it=P.filter(p=>p[0]==='entrar'||vis(p[0]==='buzon'?noteTarget():p[0])).map(p=>{let ok=false;try{ok=p[3]()}catch(e){}return [p,ok]}), done=it.filter(x=>x[1]).length, pct=Math.round(done/it.length*100);
      const pr=$('tbProg'); pr.innerHTML='';
      const ring=mk('div','tb-ring'); ring.style.background=`conic-gradient(var(--acento) ${pct}%, var(--borde) 0)`; ring.append(mk('b',null,done+'/'+it.length));
      const left=it.length-done, r=mk('div','tb-r');
      r.append(mk('div','tb-h',left===0?'¡Todo listo por hoy!':left===1?'Te falta 1 por hoy':`Te faltan ${left} por hoy`));
      pr.append(ring,r);
    }
    render(); window.TB_RENDER=render;
    setInterval(()=>{if(!document.hidden&&!tb.classList.contains('tab-off'))render()},4000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
    window.addEventListener('detalles',()=>setTimeout(render,50));
  });

  /* ---------- Buenas noches ---------- */
  safe(()=>{
    const box=$('ncBox'); if(!box)return;
    const S=SHARED('noches.bin','n','noches-cache',400,render);
    const nk=d=>{d=d||MXD();if(d.getHours()<5)d.setDate(d.getDate()-1);return DK(d)};
    const has=(k,w)=>S.all().some(x=>x.id===k+':'+w&&!x.x);
    const both=k=>has(k,'yo')&&has(k,'ella');
    function streak(){const d=MXD();if(d.getHours()<5)d.setDate(d.getDate()-1);if(!both(DK(d)))d.setDate(d.getDate()-1);let n=0;while(both(DK(d))&&n<999){n++;d.setDate(d.getDate()-1)}return n}
    function render(){
      const k=nk(), m=has(k,ME()), o=has(k,OT());
      box.innerHTML=''; const c=mk('div','card nc');
      c.append(mk('div','nc-m',m&&o?'🌕':m||o?'🌓':'🌑'));
      c.append(mk('div','nc-t',m&&o?'Los dos se dieron las buenas noches 💞':m?'Ya le diste las buenas noches a '+NM(OT())+'. Falta que te las dé':o?NM(OT())+' ya te dio las buenas noches 🥰':'Todavía nadie da las buenas noches'));
      if(!m){const b=mk('button','btn small','Buenas noches');b.type='button';
        b.onclick=()=>{if(has(k,ME()))return;S.add({id:k+':'+ME(),d:k,w:ME(),a:Date.now(),u:Date.now()});burst(10);avisar(`🌙 ${C.ella} te dio las buenas noches`,'noches')};c.append(b)}
      const n=streak(); if(n)c.append(mk('div','nc-s','🔥 '+n+(n===1?' noche':' noches seguidas')+' de los dos'));
      box.append(c);
      PEND.set('noches',{n:o&&!m?1:0,t:'🌙 '+NM(OT())+' te dio las buenas noches',go:()=>GOTO('noches')});
      window.TB_RENDER&&TB_RENDER();
    }
    render(); everyVis(render,60000);
  });

  /* ---------- Un día como hoy ---------- */
  safe(()=>{
    const box=$('udBox'); if(!box)return;
    const sec=box.closest('section');
    let memo={}; const G=k=>memo[k]||(memo[k]=LSA(k));
    function items(k){
      const out=[];
      if(k===C.inicio)out.push(['💞','El día que empezó todo']);
      G('diario-cache').filter(x=>!x.x&&(x.d||dayOf(x.a))===k).forEach(x=>out.push(['📔','Diario: '+String(x.t||'').slice(0,120),x.ph]));
      G('planes-cache').filter(x=>!x.x&&x.c==='d'&&x.d&&dayOf(x.d)===k).forEach(x=>out.push(['🎉','Cumplieron un plan: '+x.t,x.ph]));
      G('eventos-cache').filter(x=>!x.x&&x.f===k).forEach(x=>out.push(['🗓️',String(x.t||'')]));
      G('notas-cache').filter(x=>!x.x&&x.a&&dayOf(x.a)===k).slice(-3).forEach(x=>out.push(['💌',NM(x.w)+': “'+String(x.t||'').slice(0,90)+'”']));
      const se=['ella','yo'].map(w=>G('sellos-cache').find(x=>x.id===k+':'+w&&!x.x)).filter(Boolean);
      if(se.length)out.push(['🗓️','Sellos del día: '+se.map(x=>NM(x.w)+' '+x.e).join(' y ')]);
      G('fotos-ale-cache').filter(x=>!x.x&&x.a&&!String(x.id).startsWith('r:')&&dayOf(x.a)===k).slice(0,3).forEach(x=>out.push(['📷','Subieron una foto',x.id]));
      G('fotoreto-cache').filter(x=>!x.x&&x.g&&x.a&&dayOf(x.a)===k).slice(0,2).forEach(x=>out.push(['📸','Foto del reto de '+NM(x.w),x.g]));
      return out;
    }
    let key='', renderedDay='', near=false, dirty=true, queued=false;
    function render(){
      if(!near||document.hidden||!sectionActive(sec))return;
      const today=TODAY();
      if(!dirty&&today===renderedDay)return;
      dirty=false;renderedDay=today;
      memo={}; const now=MXD(), d=now.getDate(), st=new Date(C.inicio+'T00:00:00'), list=[];
      for(let i=1;i<=36&&list.length<3;i++){const t=new Date(now.getFullYear(),now.getMonth()-i,d,12);if(t.getDate()!==d)continue;if(t<st)break;
        const k=DK(t),L=items(k);if(L.length)list.push([i,t,L])}
      const sig=JSON.stringify(list.map(x=>[DK(x[1]),x[2]])); if(sig===key)return; key=sig;
      box.innerHTML='';
      if(!list.length){const c=mk('div','card');c.append(mk('div','tr-h','Todavía no hay recuerdos de un día como hoy… ¡hoy puede ser el primero!'));box.append(c);return}
      list.forEach(([i,t,L])=>{const c=mk('div','card ud');
        c.append(mk('div','daily-l',(i%12===0?'Hace '+(i/12)+(i===12?' año':' años'):'Hace '+i+(i===1?' mes':' meses'))+', el '+t.toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'})));
        L.slice(0,6).forEach(([,tx,ph])=>{const r=mk('div','ud-i');r.append(mk('span',null,tx));if(ph){const im=mk('img','ud-ph');im.alt='Foto del recuerdo';im.loading='lazy';im.decoding='async';loadPhotoInto(im,()=>pic(ph));r.append(im)}c.append(r)});
        box.append(c)});
    }
    function change(){
      dirty=true;
      if(queued||!near||document.hidden)return;
      queued=true;
      queueMicrotask(()=>{queued=false;render()});
    }
    new IntersectionObserver(([entry])=>{
      near=entry.isIntersecting;
      if(near)change();
    }).observe(sec);
    EVS.on(change);
    window.addEventListener('cache-recuerdos',change);
    const caches=new Set(['diario-cache','planes-cache','eventos-cache','notas-cache','sellos-cache','fotos-ale-cache','fotoreto-cache']);
    window.addEventListener('storage',e=>{if(!e.key||caches.has(e.key))change()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)change()});
    pollVisible(()=>{if(near)render()},30000);
  });

  /* ---------- Mapa del año ---------- */
  safe(()=>{
    const box=$('yrBox'); if(!box)return;
    {const r=$('resumen'),m=$('mapa');if(r&&m)r.after(m)}
    function counts(){
      const c={}; const add=(k,e)=>{if(!isDK(k))return;const o=c[k]||(c[k]={n:0,t:{}});o.n++;o.t[e]=(o.t[e]||0)+1};
      LSA('racha-cache').forEach(x=>add(String(x.id).replace(/^yo:/,''),'👋'));
      [['notas-cache','💌'],['voz-cache','🎙️'],['animo-cache','🌤️'],['extrano-cache','🥺'],['dibujos-cache','🎨'],['botella-cache','🍾'],['fotoreto-cache','📸'],
       ['noches-cache','🌙'],['tregua-cache','🕊️'],['detalles-cache','💝'],['fotocom-cache','💬']].forEach(([k,e])=>LSA(k).filter(x=>!x.x&&x.a).forEach(x=>add(dayOf(x.a),e)));
      LSA('sellos-cache').filter(x=>!x.x).forEach(x=>add(x.d||String(x.id).split(':')[0],'🗓️'));
      LSA('preguntas-cache').filter(x=>!x.x).forEach(x=>add(x.d,'💭'));
      LSA('diario-cache').filter(x=>!x.x).forEach(x=>add(x.d||(x.a&&dayOf(x.a)),'📔'));
      LSA('fotos-ale-cache').filter(x=>!x.x&&x.a&&!String(x.id).startsWith('r:')).forEach(x=>add(dayOf(x.a),'📷'));
      return c;
    }
    const lvl=n=>!n?0:n<3?1:n<6?2:n<10?3:4;
    let sel=null, key='';
    function render(force){
      const c=counts(), sig=JSON.stringify(c); if(!force&&sig===key)return; key=sig;
      const today=MXD(); today.setHours(12,0,0,0);
      const st=new Date(C.inicio+'T12:00:00'), from=new Date(Math.max(st.getTime(),today.getTime()-364*864e5));
      const g0=new Date(from); g0.setDate(g0.getDate()-((g0.getDay()+6)%7));
      box.innerHTML=''; const card=mk('div','card');
      const w=mk('div','yr-w'), ms=mk('div','yr-m'), g=mk('div','yr-g');
      let prevM=-1, d=new Date(g0), days=0, best=0, run=0, top=null;
      while(d<=today||d.getDay()!==1){
        if(d.getDay()===1){const sp=mk('span',null,'');if(d.getMonth()!==prevM&&d<=today){sp.textContent=MESN[d.getMonth()].slice(0,3);prevM=d.getMonth()}ms.append(sp)}
        const k=DK(d), o=c[k], n=o?o.n:0, cell=mk('i');
        if(d<from||d>today)cell.className='out';
        else{cell.className='l'+lvl(n)+(sel===k?' sel':'');cell.title=k;cell.dataset.day=k;keyboardClick(cell,'Ver actividad del '+fmtDia(d));cell.onclick=()=>{const focused=document.activeElement===cell;sel=k;render(true);if(focused)box.querySelector(`[data-day="${k}"]`)?.focus({preventScroll:true})};
          if(n){days++;run++;best=Math.max(best,run);if(!top||n>c[top].n)top=k}else run=0}
        g.append(cell); d.setDate(d.getDate()+1);
        if(d.getDay()===1&&d>today)break;
      }
      w.append(ms,g); card.append(w);
      const lg=mk('div','yr-lg'); lg.append(mk('span',null,'menos'));[0,1,2,3,4].forEach(i=>{const x=mk('i');x.className='';x.style.background=['rgba(255,255,255,.1)','rgba(232,93,132,.35)','rgba(232,93,132,.6)','rgba(232,93,132,.85)','#ff6f97'][i];lg.append(x)});lg.append(mk('span',null,'más'));card.append(lg);
      const info=mk('div','yr-d');
      if(sel&&c[sel]){const o=c[sel];info.textContent=new Date(sel+'T12:00:00').toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})+': '+o.n+(o.n===1?' actividad':' actividades')}
      else if(sel)info.textContent=new Date(sel+'T12:00:00').toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})+': un día tranquilo';
      else info.textContent='toca un cuadrito para ver qué pasó ese día';
      card.append(info);
      const sx=mk('div','yr-st');
      [[days,days===1?'día con algo':'días con algo'],[best,best===1?'día seguido':'días seguidos'],[top?new Date(top+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'short'}):'—','el día con más']].forEach(([b,t])=>{const x=mk('div');x.append(mk('b',null,String(b)),mk('span',null,t));sx.append(x)});
      card.append(sx); box.append(card);
      setTimeout(()=>{w.scrollLeft=w.scrollWidth},30);
    }
    LAZY('mapa',()=>{
      render(true);
      const renderCurrent=()=>{if(!$('mapa').classList.contains('tab-off'))render()};
      pollVisible(renderCurrent,20000);
      window.addEventListener('resize',renderCurrent);
    });
  });

