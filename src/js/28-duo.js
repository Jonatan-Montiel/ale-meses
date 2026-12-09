/* ====== Secciones de los dos: «De [otro]» / «Para [otro]» ======
   Lo que Jon le deja a Ale (editor) y lo que Ale le deja a Jon (antes «Para Jon») viven en la misma sección.
   Cada quien solo puede abrir/canjear lo suyo; lo del otro se ve con candado (o para configurarlo). */
const DUO=[['vales','vale'],['rasca','rasca'],['carta','cartaj'],['cartames','mes'],['abrela','carta'],['razones','razon'],['galleta','fortuna'],['sorpresas','sorpresa'],['capsula','capsula'],['hoy','msg']];
const PJSEC={};DUO.forEach(([id,k])=>PJSEC[k]=id);
(function(){
  const $=id=>document.getElementById(id), ME=VIEWER(), E=ME==='ella', OTH=E?'yo':'ella';
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  const setPane=(s,p)=>{s.dataset.pane=p;s.querySelectorAll(':scope>.dp-chips button').forEach(b=>{const on=b.dataset.p===p;b.classList.toggle('cur',on);b.setAttribute('aria-pressed',String(on))});
    s.querySelector(':scope>.dp-a').classList.toggle('dp-off',p!=='a');s.querySelector(':scope>.dp-b').classList.toggle('dp-off',p!=='b');
    window.dispatchEvent(new CustomEvent('duo',{detail:{id:s.id,p}}));window.dispatchEvent(new Event('resize'))};
  /* pane «a» = lo que recibo (para mí) · pane «b» = lo que le dejo al otro */
  window.DUO_GO=(id,p)=>{const s=$(id);if(!s)return;if(s.querySelector(':scope>.dp-chips'))setPane(s,p||'a');s.scrollIntoView({behavior:'smooth'})};
  DUO.forEach(([id,k])=>{const s=$(id);if(!s)return;
    const keep=c=>c.tagName==='H2'||c.classList.contains('sub');
    const a=mk('div','dp-pane dp-a'), b=mk('div','dp-pane dp-b'), sa=mk('div','pj-slot'), sb=mk('div','pj-slot');
    sa.dataset.k=sb.dataset.k=k; sa.dataset.r=ME; sb.dataset.r=OTH;
    const old=[...s.children].filter(c=>!keep(c));
    if(id==='hoy')a.append(...old); // su tarjeta del día sigue siendo la de siempre (la llena «myDaily»)
    else{const lg=mk('div','dp-legacy');lg.hidden=true;lg.style.display='none';lg.append(...old);a.append(lg,sa)}
    const ch=mk('div','dp-chips'), OT=E?C.yo:C.ella;
    [['a','De '+OT],['b','Para '+OT]].forEach(([p,l])=>{const bt=mk('button',null,l);bt.type='button';bt.dataset.p=p;bt.onclick=()=>setPane(s,p);ch.append(bt)});
    b.append(mk('div','pj-note',E?'Esto es para '+C.yo+': tú se lo dejas y solo él lo puede abrir':'Esto es para '+C.ella+': tú se lo dejas y solo ella lo puede abrir'),sb);
    s.append(ch,a,b); s.classList.add('duo'); setPane(s,'a');
  });
})();

/* ====== Contenido de DUO + cumpleaños de Jon ====== */
let indexDuoLetters=()=>[];
let openedDuoLetters=()=>[];
(function(){
  const $=id=>document.getElementById(id), cs=$('cumpleyo'), cb=$('cyBox'); let box;
  const SLOTS=()=>[...document.querySelectorAll('.pj-slot')];
  const goK=k=>()=>window.DUO_GO&&DUO_GO(PJSEC[k]||'vales','a');
  const MAX_DUO=600;
  const S=SHARED('parajon.bin','p','parajon-cache',MAX_DUO,render,{readOnly:PV_MODE});
  const soyJon=()=>VIEWER()==='yo';
  /* cada registro es para alguien: para:'yo' (Jon) o 'ella' (Ale); los viejos no traen «para» = Jon */
  const P=x=>x.para||'yo', ME=()=>VIEWER(), RC=()=>ME()==='yo'?'ella':'yo', NM=w=>w==='yo'?C.yo:C.ella, OTN=()=>NM(RC()), HRT=()=>RC()==='ella'?'💙':'💗';
  const live=(k,para)=>S.all().filter(x=>!x.x&&x.k===k&&P(x)===para&&NEWER(x,'rpj')).sort((a,b)=>a.a-b.a);
  function add(...items){
    if(PV_MODE)return;
    const now=Date.now();
    const nuevos=items.map(o=>({id:UID(),a:now,u:now,para:RC(),...o}));
    if(nuevos.length===1)S.add(nuevos[0]);
    else if(nuevos.length){S.all().push(...nuevos);S.save()}
  }
  const upd=(x,o)=>{if(PV_MODE)return;Object.assign(x,o,{u:Date.now()});S.save()};
  const del=(btn,x)=>{btn.onclick=()=>{confirmAction(btn,'Borrar para los dos',()=>{const current=live(x.k,P(x)).find(y=>y.id===x.id);if(current){
    if(x.k==='mes'){discardLetterVoice('edit:'+x.id);discardLetterVoice('mes:'+x.m)}
    upd(current,{x:1});
  }})}};
  let scratching=false, mesSel=0;
  /* vista del receptor: RV = quien recibe; PV = vista previa del creador (sin efectos); estado local separado real/previa */
  let RV=ME_(), PV=false; const rS={}, pvS={}, pvm={};
  function ME_(){return VIEWER()}
  const SN=()=>NM(RV==='yo'?'ella':'yo'), HT=()=>RV==='yo'?'💙':'💗';
  const CX=()=>{const pv=PV||PV_MODE;return{pv,s:PV?pvS:rS,upd:(x,o)=>pv||upd(x,o),add:o=>pv||add(o),avisar:(...a)=>pv||avisar(...a)}};
  function pjReset(){let ch=false;const now=Date.now(),K={yo:['rpjv','rpjr','rpjc'],ella:['rpev','rper','rpec']};
    S.all().forEach(x=>{if(x.x)return;const [cv,cr,cc]=K[P(x)].map(CUTOF);
      if(cv&&x.k==='vale'&&x.c&&x.c<=cv){delete x.c;x.u=now;ch=true}
      if(cr&&(x.k==='ticket'||x.k==='win')&&(x.a||0)<=cr){x.x=1;x.u=now;ch=true}
      if(cr&&x.k==='premio'&&x.used&&x.used<=cr){delete x.used;x.u=now;ch=true}
      if(cc&&(x.k==='cartaj'||x.k==='mes'||x.k==='carta'||x.k==='sorpresa'||x.k==='capsula')&&x.o&&x.o<=cc){delete x.o;x.u=now;ch=true}});
    if(ch)S.save()}
  window.PJ_GO=t=>{render();goK(t||'carta')()};
  const doy=()=>{const n=MXD();return Math.floor((n-new Date(n.getFullYear(),0,0))/864e5)};
  const el=(h)=>{const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild};
  function todayMsg(para){const L=live('msg',para);return L.length?L[doy()%L.length]:null}
  /* el mensaje del día de cada quien lo escribe el otro */
  function myDaily(){
    pending(); const me=ME(), sn=OTN();
    /* los mensajes programados que Jon dejó en data.bin y ya se publicaron entran en la misma rotación */
    const LL=live('msg',me), PG=me==='ella'&&LL.length?(C.programados||[]).filter(x=>x.campo==='mensajesDia'):[];
    const L=LL.concat(PG), m=L.length?L[doy()%L.length]:null, Lm=L.map(x=>FILL(x.t));
    if(me==='yo'){$('hoyFix').style.display='none'; $('hoyFix').previousElementSibling.style.display='none'}
    $('hoy').querySelector('.dp-a > .duo-empty-action')?.remove();
    if(!m&&!Lm.length&&(me==='yo'||!C.mensajesDia.length))$('hoy').querySelector('.dp-a').append(giftAction('hoy'));
    for(const id of ['daily','hoyMsg'])renderVoiceNote($(id),m?m.voz:me==='ella'?baseDailyVoice:null);
    if(!m){if(me==='yo'){$('hoyMsg').textContent='Que tengas un día bonito, '+C.yo+'';$('hoySign').textContent=''}
      else {$('hoyMsg').textContent=$('daily').textContent=baseDailyText;$('hoySign').textContent=SIGN}
      return}
    $('hoyMsg').textContent=FILL(m.t); $('daily').textContent=FILL(m.t);
    $('hoySign').textContent='— '+sn+' '+HRT();
    $('dailyL').textContent='Mensaje de '+sn+' para ti, '+MXD().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});
  }
  const ST=new Date((C.inicio||'2026-01-01')+'T00:00:00'), opensAt=m=>new Date(ST.getFullYear(),ST.getMonth()+m,ST.getDate()).getTime();
  const curM=()=>{let m=0;while(opensAt(m+1)<=MXD().getTime())m++;return m};
  openedDuoLetters=()=>{
    const sections={cartaj:'carta',mes:'cartames',carta:'abrela',capsula:'capsula'};
    return S.all().filter(x=>!x.x&&sections[x.k]&&NEWER(x,'rpj')&&x.o>CUTOF(P(x)==='ella'?'rpec':'rpjc'))
      .map(x=>({id:sections[x.k],t:[x.h,x.t].filter(Boolean).join('\n\n'),a:x.o,de:P(x)==='ella'?'yo':'ella'}));
  };
  indexDuoLetters=()=>{
    const viewer=VIEWER(), now=MXD(), today=DK(now);
    const opened=x=>x.o>CUTOF(viewer==='ella'?'rpec':'rpjc');
    const pastDate=f=>/^\d{4}-\d{2}-\d{2}$/.test(f||'')&&f<=today;
    const out=[];
    const add=(id,t,a,fecha)=>out.push({id,t:FILL(t),a,fecha});
    const carta=live('cartaj',viewer).slice(-1)[0], cap=live('capsula',viewer).slice(-1)[0];
    if(carta)add('carta',carta.t,carta.a);
    if(cap&&pastDate(cap.f))add('capsula',cap.t,cap.a);
    live('mes',viewer).forEach(x=>{
      if(+x.m>0&&opensAt(+x.m)<=now)add('cartames',[x.h,x.t].filter(Boolean).join(' · '),opensAt(+x.m),DK(new Date(opensAt(+x.m))));
    });
    live('carta',viewer).filter(opened).forEach(x=>add('abrela',x.t,x.a));

    // El contenido anterior a DUO era para Ale. La migración lo reemplaza.
    if(viewer==='ella'&&!S.all().some(x=>x.id==='mig-ella-1')){
      const hasDuo=k=>S.all().some(x=>x.k===k&&P(x)==='ella');
      if(!hasDuo('cartaj')&&C.carta)add('carta',C.carta);
      if(!hasDuo('mes'))(C.cartasMes||[]).forEach(x=>{
        const m=parseInt(x.mes);
        if(m>0&&m<=MONTHS&&opensAt(m)<=now&&String(x.texto||'').trim())
          add('cartames',[x.titulo,x.texto].filter(Boolean).join(' · '),opensAt(m),DK(new Date(opensAt(m))));
      });
      if(!hasDuo('carta')){
        let read={};try{read=JSON.parse(LS.get('abrela-ale-'+RK+(C.rab?'.'+C.rab:''))||'{}')}catch(e){}
        if(!CUTOF('rpec'))WHENS.forEach((x,i)=>{if(read?.[i])out.push({id:'abrela',t:x[2]})});
      }
      if(!hasDuo('capsula')&&pastDate(C.capsula?.fecha)&&new Date(C.capsula.fecha+'T00:00:00-06:00')<=Date.now())
        add('capsula',C.capsula.texto,new Date(C.capsula.fecha+'T12:00:00').getTime(),C.capsula.fecha);
    }
    return out;
  };
  const fecha=t=>new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'});
  const paper=(t,head)=>`<div class="paper">${head?`<p style="font-weight:800;text-align:center">${esc(FILL(head))}</p>`:''}${FILL(t).split(/\n\s*\n/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('')}<p class="sign">— ${esc(SN())} ${HT()}</p></div>`;
  /* la campana solo avisa lo NUEVO de cada tipo (desde la última vez que viste esa sección), no todo lo que sigue sin abrir */
  const PJK=['mes','cartaj','sorpresa','capsula','carta','vale','rasca'];
  const seenK=k=>'pjv-'+k+'-'+ME(), getSeen=k=>{let v=0;try{v=+localStorage.getItem(seenK(k))||0;if(!v){v=Date.now();if(!PV_MODE)localStorage.setItem(seenK(k),String(v))}}catch(e){}return v};
  const markK=k=>{if(PV_MODE)return;try{localStorage.setItem(seenK(k),String(Date.now()))}catch(e){}pending()};
  PJK.forEach(k=>{getSeen(k); /* la marca se crea al abrir la app: lo que llegue después sí avisa, aunque sea el primero de su tipo */
    const sec=$(PJSEC[k]);if(!sec||!window.IntersectionObserver)return;let t=0;
    new IntersectionObserver(es=>es.forEach(e=>{clearTimeout(t);const seen=e.isIntersecting&&(e.intersectionRatio>=.3||e.intersectionRect.height>=innerHeight*.5);
      if(seen&&!document.body.classList.contains('locked'))t=setTimeout(()=>{if((sec.dataset.pane||'a')==='a')markK(k)},1500)}),{threshold:[0,.3,.6]}).observe(sec)});
  function pending(){
    const me=ME(),sn=OTN(),go=k=>()=>{markK(k);goK(k)()},L=k=>live(k,me),now=MXD().getTime(),td=DK(MXD());
    const dayT=f=>new Date(f+'T00:00:00-06:00').getTime(), nw=(k,x,t)=>Math.max(x.a||0,x.u||0,t||0)>getSeen(k);
    const cm=L('mes').filter(x=>!x.o&&opensAt(+x.m)<=now&&nw('mes',x,opensAt(+x.m))).length,
      cj=L('cartaj').filter(x=>!x.o&&nw('cartaj',x)).length,
      c=L('carta').filter(x=>!x.o&&nw('carta',x)).length,
      v=L('vale').filter(x=>!x.c&&nw('vale',x)).length,
      r=Math.min(Math.max(0,L('ticket').length-L('win').length),L('ticket').filter(x=>nw('rasca',x)).length),
      su=L('sorpresa').filter(x=>!x.o&&x.f&&x.f<=td&&nw('sorpresa',x,dayT(x.f))).length,
      cp=L('capsula').filter(x=>!x.o&&x.f&&x.f<=td&&nw('capsula',x,dayT(x.f))).length;
    PEND.set('pj-mes',{n:cm,t:cm===1?'✉️ Ya puedes abrir una carta del mes de '+sn:'✉️ '+cm+' cartas del mes de '+sn+' para abrir',go:go('mes'),del:()=>markK('mes')});
    PEND.set('pj-cartaj',{n:cj,t:'💌 '+sn+' te escribió una carta',go:go('cartaj'),del:()=>markK('cartaj')});
    PEND.set('pj-sorpresa',{n:su,t:su===1?'🎁 Ya puedes abrir una sorpresa de '+sn:'🎁 Ya puedes abrir '+su+' sorpresas de '+sn,go:go('sorpresa'),del:()=>markK('sorpresa')});
    PEND.set('pj-capsula',{n:cp,t:'⏳ Ya se abrió la cápsula del tiempo de '+sn,go:go('capsula'),del:()=>markK('capsula')});
    PEND.set('pj-carta',{n:c,t:c===1?'📬 '+sn+' te dejó una carta nueva':'📬 '+sn+' te dejó '+c+' cartas nuevas',go:go('carta'),del:()=>markK('carta')});
    PEND.set('pj-vale',{n:v,t:v===1?'🎟️ '+sn+' te regaló un vale nuevo':'🎟️ '+sn+' te regaló '+v+' vales nuevos',go:go('vale'),del:()=>markK('vale')});
    PEND.set('pj-rasca',{n:r,t:r===1?'🌠 '+sn+' te regaló un rasca y gana':'🌠 '+sn+' te regaló '+r+' rasca y gana',go:go('rasca'),del:()=>markK('rasca')});
  }
  const OPEN={}, SCP={};
  function scUpd(sc){sc.classList.toggle('more',sc.scrollHeight-sc.scrollTop-sc.clientHeight>6)}
  function scrollBox(node,cls){const sc=document.createElement('div');sc.className='pj-sc'+(cls?' '+cls:'');sc.append(node);sc.addEventListener('scroll',()=>scUpd(sc),{passive:true});requestAnimationFrame(()=>{scUpd(sc);setTimeout(()=>scUpd(sc),250)});return sc}
  function fold(f,btnTxt,k=box.dataset.k||'x'){
    const w=document.createElement('div');w.className='pj-fw'+(OPEN[k]?' open':'');
    const o=document.createElement('button');o.type='button';o.className='pj-open';o.textContent=String(btnTxt).replace(/^[^\p{L}\p{N}]+/u,'');
    const x=document.createElement('button');x.type='button';x.className='pj-x';x.textContent='Cerrar';
    o.onclick=()=>{OPEN[k]=true;w.classList.add('open');const i=f.querySelector('input:not([type=hidden]),textarea,select');if(i)try{i.focus()}catch(e){}};
    x.onclick=()=>{OPEN[k]=false;w.classList.remove('open')};
    f.append(x);w.append(o,f);return w;
  }
  function form(fields,btnTxt,onSave,always){
    const f=document.createElement('form'); f.className='di-add card pj-f'; f.autocomplete='off';
    fields.forEach(([k,ph,type,max])=>{const i=document.createElement(type==='ta'?'textarea':'input');i.className='pq-in';i.name=k;i.placeholder=ph;i.maxLength=max||200;if(type==='ta')i.rows=3;if(type==='date'){i.type='date';i.title=ph;const l=document.createElement('label');l.className='pj-dl';l.textContent=ph;f.append(l)}f.append(i)});
    const b=document.createElement('button');b.className='btn small';b.textContent=btnTxt.replace(/^[^\p{L}\p{N}]+/u,'');f.append(b);
    f.onsubmit=e=>{e.preventDefault();if(PV_MODE)return;const v={};fields.forEach(([k])=>v[k]=f.elements[k].value.trim());if(!v[fields[0][0]])return f.elements[fields[0][0]].focus();f.reset();f.querySelectorAll('input,textarea').forEach(i=>{i.dataset.fresh=1});onSave(v);burst(10)};
    return always?f:fold(f,btnTxt);
  }
  /* ---- Editar lo que le dejaste al otro (solo quien lo creó; no aparece en la vista previa) ----
     Si cambia el texto (txt) se resetea el estado de abierta/canjeada y se avisa; cambios menores (emoji) no. */
  let editing=null;
  const letterVoices=new Map();
  function letterVoice(key,note,form){
    if(!soyJon()||PV_MODE)return;
    let editor=letterVoices.get(key);
    if(!editor){
      editor=voiceNoteEditor(note);
      letterVoices.set(key,editor);
    }
    editor.refreshVoice(note);
    editor.guardVoiceSubmit(form);
    return editor;
  }
  function discardLetterVoice(key){
    letterVoices.get(key)?.discardVoice();
    letterVoices.delete(key);
  }
  const nz=v=>String(v==null?'':v).trim();
  const MAX_CARTA_PRINCIPAL=4000;
  const separarVersiones=t=>t.split(/^[^\S\r\n]*---[^\S\r\n]*$/m).map(nz).filter(Boolean);
  const tituloVersiones='Otras versiones (se muestran al volver a abrirla; separa cada una con una línea ---)';
  const textoVersiones=x=>Array.isArray(x.v)?x.v.join('\n---\n'):'';
  const EDS={
    carta:{f:[['w','Ábrela cuando…','in',80],['t','La carta','ta',2000]],req:['w','t'],txt:['w','t'],reset:{o:0},st:x=>x.o,nt:'Ya la abrió; si la cambias le aparece como nueva',av:x=>`✏️ ${C.ella} cambió una carta «Ábrela cuando ${x.w}»`},
    vale:{f:[['t','Vale por…','in',80],['d','Detalle (opcional)','in',120],['e','Emoji (opcional)','in',4]],req:['t'],txt:['t','d'],reset:{c:0},st:x=>x.c,nt:'Ya lo canjeó; si lo cambias le aparece como nuevo',av:x=>`✏️ ${C.ella} cambió un vale: ${x.t}`,def:{e:'🎟️'}},
    mes:{f:[['h','Título (opcional)','in',80],['t','La carta','ta',4000]],req:['t'],txt:['h','t'],reset:{o:0},st:x=>x.o,nt:'Ya la abrió; si la cambias le aparece como nueva',av:x=>`✏️ ${C.ella} cambió la carta de los ${x.m} meses`},
    razon:{f:[['t','Razón','in',200]],req:['t'],txt:['t'],av:()=>`✏️ ${C.ella} cambió una razón de tu frasco`},
    fortuna:{f:[['t','Fortuna','in',160]],req:['t'],txt:['t']},
    msg:{f:[['t','Mensaje','ta',300]],req:['t'],txt:['t']},
    premio:{f:[['t','Premio','in',120],['e','Emoji (opcional)','in',4]],req:['t'],txt:[],def:{e:'🎁'}},
    sorpresa:{f:[['n','Nombre de la sorpresa','in',60],['f','Se abre el','date'],['t','Lo que le quieres decir','ta',1500],['e','Emoji (opcional)','in',4]],req:['t','f'],txt:['n','f','t'],reset:{o:0},st:x=>x.o,nt:'Ya la abrió; si la cambias le aparece como nueva',av:x=>`✏️ ${C.ella} cambió la sorpresa «${x.n||'Sorpresa'}»`,def:{e:'🎁'}}
  };
  function editRow(x,sp){
    const r=el('<div class="ds-i open pj-edrow"></div>'),f=document.createElement('form');f.className='pj-ed';f.autocomplete='off';
    if(sp.st&&sp.st(x))f.append(el(`<div class="pj-note">${esc(sp.nt)}</div>`));
    sp.f.forEach(([k,ph,type,max])=>{const i=document.createElement(type==='ta'?'textarea':'input');i.className='pq-in';i.name=k;i.placeholder=''+ph;i.maxLength=max||200;
      if(type==='ta')i.rows=k==='t'&&max>1000?7:4;
      if(type==='date'){i.type='date';i.title=ph;const l=document.createElement('label');l.className='pj-dl';l.textContent=ph;f.append(l)}
      i.value=x[k]||'';f.append(i)});
    if(x.k==='carta'){
      const campo=h('textarea',{class:'pq-in',name:'v',rows:'5',id:'pj-versiones-'+x.id});
      campo.placeholder=tituloVersiones;
      campo.value=textoVersiones(x);
      f.append(h('label',{class:'pj-dl',for:campo.id},tituloVersiones),campo);
    }
    const bs=document.createElement('div');bs.className='pj-ed-b';
    const ok=document.createElement('button');ok.className='btn small';ok.textContent='Guardar cambios';
    const no=document.createElement('button');no.type='button';no.className='ds-b pj-ed-c';no.textContent='Cancelar';
    const voiceKey='edit:'+x.id, editor=x.k==='mes'?letterVoice(voiceKey,x.voz,f):null;
    if(editor)f.append(editor);
    bs.append(ok,no);f.append(bs);
    no.onclick=()=>{
      if(editor?.voicePending()&&!confirm('¿Cancelar y descartar la nota de voz pendiente?'))return;
      discardLetterVoice(voiceKey);editing=null;render();
    };
    f.onsubmit=e=>{e.preventDefault();if(PV_MODE)return;const v={};sp.f.forEach(([k])=>v[k]=nz(f.elements[k].value));
      const miss=sp.req.find(k=>!v[k]);if(miss)return f.elements[miss].focus();
      if(sp.def)Object.keys(sp.def).forEach(k=>{if(!v[k])v[k]=sp.def[k]});
      const txtCh=sp.txt.some(k=>nz(x[k])!==v[k]),any=sp.f.some(([k])=>nz(x[k])!==nz(v[k]));
      const versiones=f.elements.v&&separarVersiones(f.elements.v.value);
      const cambioVersiones=versiones&&versiones.join('\n---\n')!==textoVersiones(x);
      editing=null;
      const voz=editor?editor.voiceValue(x.voz):x.voz;
      const voiceChanged=voz!==x.voz, changed=txtCh||voiceChanged;
      discardLetterVoice(voiceKey);
      if(!any&&!voiceChanged&&!cambioVersiones){render();return}
      if(voiceChanged)v.voz=voz;
      if(cambioVersiones)v.v=versiones;
      upd(x,changed&&sp.reset?Object.assign(v,sp.reset):v);
      if(changed&&sp.av)avisar(sp.av(x),'parajon');
      burst(10);render()};
    r.append(f);return r;
  }
  function listAle(items,fmt,sp){
    const l=document.createElement('div');l.className='pj-l';
    if(!items.length){l.innerHTML='<div class="kb-empty">todavía no hay nada aquí</div>';return l}
    const wr=document.createElement('div');
    wr.append(el(`<div class="pj-lh">Lo que le dejaste a ${esc(OTN())} (${items.length})</div>`));
    const sc=scrollBox(l);
    items.slice().reverse().forEach(x=>{
      if(sp&&!PV_MODE&&editing===x.id){l.append(editRow(x,sp));return}
      const r=el(`<div class="ds-i"><div class="ds-t">${fmt(x)}</div><div class="ds-f"><span>${fmtDia(x.a)}</span></div></div>`);
      if(sp&&!PV_MODE){const g=document.createElement('button');g.type='button';g.className='ds-b ed';g.textContent='Editar';g.setAttribute('aria-label','Editar');g.onclick=()=>{editing=x.id;render()};r.querySelector('.ds-f').append(g)}
      const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');del(d,x);r.querySelector('.ds-f').append(d);
      r.onclick=e=>{if(e.target.closest('.ds-b'))return;r.classList.toggle('open');scUpd(sc)};l.append(r)});
    wr.append(sc);return wr;
  }
  function keepVals(){const m={};[...SLOTS(),cb].forEach(r=>r.querySelectorAll('input,textarea').forEach(i=>{if(i.value)m[i.placeholder]=i.value}));return m}
  function putVals(m){[...SLOTS(),cb].forEach(r=>r.querySelectorAll('input,textarea').forEach(i=>{if(m[i.placeholder]!=null&&!i.dataset.fresh)i.value=m[i.placeholder]}))}
  function modeBar(k){const d=el(`<div class="pj-mode"><button class="${pvm[k]?'':'cur'}">Editar</button><button class="${pvm[k]?'cur':''}">Ver como lo ve ${esc(OTN())}</button></div>`),b=d.querySelectorAll('button');
    b[0].onclick=()=>{pvm[k]=false;render()};b[1].onclick=()=>{pvm[k]=true;render()};return d}
  let rend=false;
  function render(){
    if(rend)return; rend=true; try{
    if(scratching){myDaily();return}
    try{pjReset()}catch(e){}
    const kv=keepVals();
    myDaily(); cumple();
    SLOTS().forEach(sl=>{const k=sl.dataset.k,r=sl.dataset.r,s=sl.closest('section'),mine=r===ME();
      box=sl; SCP[k+r]=[...sl.querySelectorAll('.pj-sc')].map(e=>e.scrollTop); sl.innerHTML='';
      const legacy=mine?s.querySelector('.dp-legacy'):null;
      if(legacy&&r==='ella'){
        const respaldo=!live(k,r).length&&(
          (k==='cartaj'&&String(C.carta||'').trim())||
          (k==='mes'&&C.cartasMes?.some(x=>parseInt(x?.mes)>0&&String(x.texto||'').trim()))||
          (k==='carta'&&C.abrela?.length));
        legacy.hidden=!respaldo;
        legacy.style.display=respaldo?'':'none';
        if(respaldo)return;
      }
      try{if(mine){RV=ME();PV=false;JON[k]()}else{box.append(modeBar(k));if(pvm[k]){RV=RC();PV=true;box.append(el(`<div class="pj-note">Vista previa: así lo ve ${esc(OTN())}. Nada de lo que hagas aquí cuenta ni se le avisa.</div>`));try{JON[k]()}finally{PV=false;RV=ME()}}else ALE[k]()}}catch(e){console.error(e)}
      const sv=SCP[k+r]||[];sl.querySelectorAll('.pj-sc').forEach((e,i)=>{if(sv[i]){e.scrollTop=sv[i];scUpd(e)}})});
    putVals(kv);
    window.dispatchEvent(new Event('cartas-abiertas'));
    }finally{rend=false}
  }
  function cartasLegado(){
    return (C.abrela||[]).filter(x=>nz(x?.texto))
      .map(x=>({k:'carta',para:'ella',w:x.cuando||'',t:x.texto,o:Date.now()}));
  }
  function mesesLegado(now){
    return (C.cartasMes||[]).filter(x=>parseInt(x?.mes)>0&&nz(x.texto)).map(x=>{
      const m=parseInt(x.mes);
      return {k:'mes',para:'ella',m,h:x.titulo||'',t:x.texto,...(opensAt(m)<=now?{o:now}:{})};
    });
  }
  const claveCuando=w=>normalizarCuando(w)||nz(w);
  const claveTexto=t=>nz(t).toLowerCase().replace(/\s+/g,' ');
  const claveSorpresa=({f,n})=>`${claveTexto(f)}:${claveTexto(n)}`;
  const LISTAS_IMPORTACION={vales:['vale','Vales'],razones:['razon','Razones'],galletas:['fortuna','Galletas'],mensajes:['msg','Mensajes']};
  function separarEmoji(texto,def){
    const emoji=texto.match(/^(?:\p{Regional_Indicator}{2}|[#*\d]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)/u)?.[0];
    return [emoji||def,emoji?texto.slice(emoji.length).trimStart():texto];
  }
  function leerImportacion(texto){
    const items=[], claves=new Set();
    let bloque;
    function revisar(){
      if(!bloque)return;
      const {encabezado, titulo, linea, cuerpo}=bloque;
      const t=cuerpo.join('\n').trim();
      if(!t)return;
      const error=(mensaje,n=linea)=>{throw new Error(`Línea ${n}: ${mensaje}`)};
      const limite=(valor,max,campo,n)=>{if(valor.length>max)error(`${campo} supera el límite de ${max} caracteres.`,n)};
      const lista=LISTAS_IMPORTACION[encabezado.toLowerCase()];
      if(titulo&&!/^mes\s/i.test(encabezado))error('solo [mes N] admite un título después de ].');
      if(lista){
        const [k]=lista;
        cuerpo.forEach((renglon,i)=>{
          const texto=renglon.trim(), n=linea+i+1;
          if(!texto)return;
          const item={k,t:texto};
          if(k==='vale'){
            const corte=texto.indexOf('|');
            const nombre=corte<0?texto:texto.slice(0,corte).trim();
            [item.e,item.t]=separarEmoji(nombre,EDS.vale.def.e);
            item.d=corte<0?'':texto.slice(corte+1).trim();
            if(!item.t)error('escribe por qué es el vale.',n);
          }
          EDS[k].f.forEach(([campo,label,,max])=>limite(item[campo],max,label,n));
          items.push(item);
        });
        return;
      }
      const mes=encabezado.match(/^mes\s+(\d+)$/i);
      const abrela=encabezado.match(/^abrela\s+(.+)$/i);
      const sorpresa=encabezado.match(/^sorpresa\s+(\d{4}-\d{2}-\d{2})\s+(.+)$/i);
      let item, clave;
      if(encabezado.toLowerCase()==='carta'){
        limite(t,MAX_CARTA_PRINCIPAL,'la carta principal');
        item={k:'cartaj',t}; clave='cartaj';
      }else if(mes){
        const m=Number(mes[1]);
        if(m<1||m>120)error('el mes debe estar entre 1 y 120.');
        const [maxTitulo,maxTexto]=EDS.mes.f.map(campo=>campo[3]);
        limite(titulo,maxTitulo,`el título del mes ${m}`);
        limite(t,maxTexto,`el texto del mes ${m}`);
        item={k:'mes',m,h:titulo,t}; clave='mes:'+m;
      }else if(abrela){
        const cuando=abrela[1].trim();
        const w=cuando.replace(/^[^\p{L}\p{N}¿¡]+/u,'').trim();
        const versiones=separarVersiones(t);
        if(!versiones.length)return;
        if(!w)error('escribe cuándo se abre la carta.');
        const [maxCuando,maxTexto]=EDS.carta.f.map(campo=>campo[3]);
        limite(w,maxCuando,'el campo «cuándo»');
        versiones.forEach((v,i)=>limite(v,maxTexto,i?`la versión ${i} de «${w}»`:`el texto principal de «${w}»`));
        const [principal,...v]=versiones;
        item={k:'carta',w,t:principal,...(v.length?{v}:{})}; clave='abrela:'+claveCuando(w);
      }else if(sorpresa){
        const [,f,nombre]=sorpresa, fecha=new Date(f+'T00:00:00Z');
        if(f.startsWith('0000')||isNaN(fecha)||fecha.toISOString().slice(0,10)!==f)
          error('escribe una fecha válida en formato AAAA-MM-DD.');
        const [e,n]=separarEmoji(nombre,EDS.sorpresa.def.e);
        if(!n)error('escribe el nombre de la sorpresa.');
        item={k:'sorpresa',f,e,n,t};
        EDS.sorpresa.f.forEach(([campo,label,,max])=>{if(max)limite(item[campo],max,label)});
        clave='sorpresa:'+claveSorpresa(item);
      }else if(/^sorpresa\b/i.test(encabezado))error('usa [sorpresa AAAA-MM-DD 🎁 Nombre].');
      else error('encabezado desconocido.');
      if(claves.has(clave))error('este encabezado repite un bloque del mismo lote.');
      claves.add(clave);
      items.push(item);
    }
    texto.split(/\r\n?|\n/).forEach((linea,i)=>{
      const partes=linea.trim().match(/^\[([^\]]*)\](.*)$/);
      if(partes&&/^(carta|mes\s+\d+|abrela\s+.+|vales|razones|galletas|mensajes|sorpresa\b.*)$/i.test(partes[1].trim())){
        revisar();
        bloque={encabezado:partes[1].trim(),titulo:partes[2].trim(),linea:i+1,cuerpo:[]};
      }else if(bloque)bloque.cuerpo.push(linea);
      else if(linea.trim())throw new Error(`Línea ${i+1}: empieza con un encabezado del importador.`);
    });
    revisar();
    return items;
  }
  function planImportacion(items){
    const cartas=items.filter(x=>x.k==='cartaj'||x.k==='mes'||x.k==='carta');
    const principales=live('cartaj','ella'), meses=live('mes','ella'), abrela=live('carta','ella');
    const mesesPrevios=S.all().filter(x=>x.k==='mes'&&P(x)==='ella');
    const mesesBase=meses.length||!cartas.some(x=>x.k==='mes')?meses:
      mesesLegado(Date.now()).filter(o=>!mesesPrevios.some(x=>+x.m===o.m));
    const hayAbrela=S.all().some(x=>x.k==='carta'&&P(x)==='ella');
    const abrelaBase=hayAbrela||!cartas.some(x=>x.k==='carta')?abrela:cartasLegado();
    const nuevas=[...mesesBase,...abrelaBase].filter(x=>!x.id), cambios=[];
    const totales={mes:[0,0],carta:[0,0]}, numeros=[];
    let principal='', aviso=false;
    for(const carta of cartas){
      const {k,m,w,...datos}=carta;
      const actual=k==='cartaj'?principales.at(-1):k==='mes'?mesesBase.find(x=>+x.m===m):
        abrelaBase.find(x=>claveCuando(x.w)===claveCuando(w));
      const cambiaTexto=!actual||nz(actual.t)!==datos.t||(k==='mes'&&nz(actual.h)!==datos.h);
      const cambiaVersiones=actual&&k==='carta'&&'v' in datos&&JSON.stringify(actual.v||null)!==JSON.stringify(datos.v);
      if(k==='cartaj')principal=cambiaTexto?(actual||nz(C.carta)?'se reemplaza':'se crea'):'sin cambios';
      if(!cambiaTexto&&!cambiaVersiones)continue;
      if(k!=='cartaj')totales[k][actual?1:0]++;
      if(k==='mes')numeros.push(m);
      if(!actual){
        nuevas.push(carta);
        aviso=true;
        continue;
      }
      if(cambiaTexto){datos.o=0;aviso=true}
      if(actual.id)cambios.push([actual,datos]);
      else Object.assign(actual,datos);
    }
    const resumen=[];
    if(principal)resumen.push('Carta principal: '+principal);
    if(cartas.length){
      resumen.push(`Cartas del mes: ${totales.mes[0]} nuevas, ${totales.mes[1]} actualizadas`+
        (numeros.length?` (meses ${numeros.sort((a,b)=>a-b).join(', ')})`:''));
      resumen.push(`Ábrela cuando: ${totales.carta[0]} nuevas, ${totales.carta[1]} actualizadas`);
    }
    for(const [k,label] of Object.values(LISTAS_IMPORTACION)){
      const lista=items.filter(x=>x.k===k);
      if(!lista.length)continue;
      const claves=new Set(live(k,'ella').map(x=>claveTexto(x.t)));
      let agregados=0;
      for(const item of lista){
        const clave=claveTexto(item.t);
        if(claves.has(clave))continue;
        claves.add(clave);nuevas.push(item);agregados++;
      }
      resumen.push(`${label}: ${agregados} nuevos (${lista.length-agregados} ya estaban)`);
      aviso=aviso||agregados>0;
    }
    const sorpresas=items.filter(x=>x.k==='sorpresa');
    if(sorpresas.length){
      const existentes=live('sorpresa','ella');
      let agregadas=0, actualizadas=0;
      for(const item of sorpresas){
        const actual=existentes.find(x=>claveSorpresa(x)===claveSorpresa(item));
        if(!actual){nuevas.push(item);agregadas++;aviso=true;continue}
        const {t,e}=item, cambiaTexto=nz(actual.t)!==t;
        if(!cambiaTexto&&nz(actual.e)===e)continue;
        cambios.push([actual,{t,e,...(cambiaTexto?EDS.sorpresa.reset:{})}]);
        actualizadas++;aviso=aviso||cambiaTexto;
      }
      resumen.push(`Sorpresas: ${agregadas} nuevas, ${actualizadas} actualizadas`);
    }
    /* margen: si otro celular agrega algo mientras se guarda, no se recorta nada viejo */
    const sobran=nuevas.length-Math.max(0,MAX_DUO-20-S.all().length);
    if(sobran>0)throw new Error(`El lote rebasa el límite de ${MAX_DUO} registros compartidos de DUO. ${sobran===1?'Sobra 1 registro nuevo':`Sobran ${sobran} registros nuevos`}.`);
    return {nuevas,cambios,resumen,aviso,soloCartas:cartas.length===items.length};
  }
  let formularioImportacion;
  function importadorCartas(){
    if(formularioImportacion)return formularioImportacion;
    const entrada=h('textarea',{class:'pq-in',rows:7,placeholder:'Pega aquí el contenido','aria-label':'Texto para importar cartas y listas'});
    const revisar=h('button',{type:'submit',class:'btn small'},'Revisar');
    const estado=h('div',{class:'kb-st',role:'status'});
    const f=h('form',{class:'di-add card pj-f pj-import'},
      h('p',{class:'pj-note'},'Escribe el texto debajo de [carta], [mes 3] Título opcional, [abrela 💧 necesites una pausa] o [sorpresa 2099-01-01 🎁 Nombre]. Separa versiones de «Ábrela cuando…» con una línea que solo diga ---. En [vales], [razones], [galletas] y [mensajes], pon un elemento por línea. Formato del vale: 🎟️ Texto | detalle opcional. Los emojis son opcionales.'),
      entrada,revisar,estado);
    f.onsubmit=async e=>{
      e.preventDefault();
      if(!soyJon()||PV_MODE||pvm.carta||revisar.disabled)return;
      estado.textContent='';
      try{
        const items=leerImportacion(entrada.value);
        if(!items.length)throw new Error('Pega al menos un bloque con contenido.');
        const borrador=entrada.value;
        revisar.disabled=true;
        await S.refresh(true);
        if(!soyJon()||PV_MODE||pvm.carta||!f.isConnected||entrada.value!==borrador)return;
        const {resumen}=planImportacion(items);
        confirmAction(revisar,'Importar',()=>{
          if(!soyJon()||PV_MODE||pvm.carta||!f.isConnected||entrada.value!==borrador)return;
          try{
            const lote=planImportacion(items);
            if(lote.resumen.join('\n')!==resumen.join('\n'))return appToast('El contenido cambió. Toca Revisar de nuevo.');
            if(!lote.nuevas.length&&!lote.cambios.length)return appToast('Ese contenido ya está en la app.');
            const now=Date.now();
            for(const [actual,datos] of lote.cambios)Object.assign(actual,datos,{u:now});
            entrada.value='';
            if(lote.nuevas.length)add(...lote.nuevas);
            else S.save();
            if(lote.aviso)avisar(`💌 ${C.yo} te dejó ${lote.soloCartas?'cartas nuevas':'cosas nuevas en la app'}`,'parajon','ella');
            appToast(lote.soloCartas?'Cartas importadas.':'Contenido importado.');
          }catch(error){appToast(error.message)}
        },resumen);
      }catch(error){estado.textContent=error.message}
      finally{revisar.disabled=false}
    };
    formularioImportacion=fold(f,'Importar cartas','importarCartas');
    return formularioImportacion;
  }
  const extrasBiblioteca=x=>(cartaBiblioteca(x.w)?.textos||[]).filter(t=>nz(t)!==nz(x.t));
  function loteCartas(accion){
    if(!soyJon()||PV_MODE)return [];
    const cartas=live('carta','ella');
    if(accion==='versiones')return cartas.filter(x=>!Array.isArray(x.v)&&extrasBiblioteca(x).length);
    const legado=cartas.length?[]:cartasLegado();
    const titulos=new Set([...cartas,...legado].map(x=>cartaBiblioteca(x.w)));
    return CARTAS_BIBLIOTECA.filter(x=>x.nueva&&!titulos.has(x));
  }
  function botonesBiblioteca(){
    const acciones=h('div',{class:'pj-mode'});
    for(const [accion,etiqueta] of [['nuevas','Agregar cartas nuevas'],['versiones','Agregar versiones']]){
      const total=loteCartas(accion).length;
      if(!total)continue;
      const boton=h('button',{type:'button'},`${etiqueta} (${total})`);
      boton.onclick=()=>{
        const lote=loteCartas(accion);
        if(!lote.length||!confirm(`¿${etiqueta} (${lote.length})?`))return;
        if(accion==='nuevas'){
          const legado=live('carta','ella').length?[]:cartasLegado();
          add(...legado,...lote.map(({w,textos:[t,...v]})=>({k:'carta',para:'ella',w,t,v})));
        }else{
          const u=Date.now();
          lote.forEach(x=>Object.assign(x,{v:extrasBiblioteca(x),u}));
          S.save();
        }
      };
      acciones.append(boton);
    }
    if(acciones.childElementCount)box.append(acciones);
  }
  const ALE={
    msg(){box.append(el(`<div class="pj-note">A ${esc(OTN())} le sale uno distinto cada día al entrar, en grande, como a ti</div>`),
      form([['t','Escribe un mensajito para '+OTN(),'ta',300]],'Agregar mensaje',v=>add({k:'msg',t:v.t})),
      listAle(live('msg',RC()),x=>esc(x.t)+(todayMsg(RC())===x?' <b style="color:var(--texto)">(hoy)</b>':''),EDS.msg))},
    razon(){const RL=live('razon',RC());box.append(el(`<div class="pj-note">${esc(OTN())} saca un papelito al azar de su frasco</div>`));if(RL.length)box.append(JARBOX(RL.map(x=>x.t)));box.append(
      form([['t','Una razón por la que quieres a '+OTN(),'in',200]],'🫙 Agregar al frasco',v=>{add({k:'razon',t:v.t});avisar(`🫙 ${C.ella} agregó una razón a tu frasco`,'parajon')}),
      listAle(live('razon',RC()),x=>esc(x.t),EDS.razon))},
    cartaj(){const L=live('cartaj',RC()),cur=L[L.length-1];
      box.append(el(`<div class="pj-note">Una carta para ${esc(OTN())}, como «Una carta para ti». Le aparece en un sobre para abrir${cur?'. Si la cambias, le vuelve a llegar como nueva':''}</div>`));
      const voiceKey='cartaj';
      const f=form([['t','Escribe tu carta para '+OTN(),'ta',MAX_CARTA_PRINCIPAL]],cur?'Guardar cambios':'Guardar carta',v=>{
        const voz=editor?editor.voiceValue(cur?.voz):cur?.voz;
        if(cur&&nz(cur.t)===v.t&&voz===cur.voz)return;
        discardLetterVoice(voiceKey);
        if(cur){if(nz(cur.t)!==v.t||voz!==cur.voz){upd(cur,{t:v.t,o:0,...(voz!==cur.voz?{voz}:{})});avisar(`✏️ ${C.ella} cambió su carta «Una carta para ti»`,'parajon')}}
        else{add({k:'cartaj',t:v.t,...(voz?{voz}:{})});avisar(`💌 ${C.ella} te escribió una carta`,'parajon')}
      },true);
      const editor=letterVoice(voiceKey,cur?.voz,f);
      if(editor)f.lastElementChild.before(editor);
      if(cur){const ta=f.querySelector('textarea');ta.value=cur.t;ta.dataset.fresh='1';ta.rows=8}
      box.append(f); if(cur)box.append(el(`<div class="pj-note">${cur.o?`${esc(OTN())} la abrió el ${fmtDia(cur.o)}. Si la cambias le aparece como nueva`:'Sin abrir'}</div>`))},
    mes(){const L=live('mes',RC()),cm=curM(),have=new Set(L.map(x=>+x.m));
      const opts=[];for(let m=cm;m<=cm+12;m++){if(m<1)continue;if(opensAt(m)<MXD().getTime()-864e5*20&&m===cm)continue;opts.push(m)}
      box.append(el(`<div class="pj-note">Cada mes que cumplen se abre una carta tuya para ${esc(OTN())} (igual que la tuya de cada mes)</div>`));
      const f=el(`<form class="di-add card pj-f" autocomplete="off"><select class="pq-in" name="m">${opts.map(m=>`<option value="${m}">Carta de los ${m} ${m===1?'mes':'meses'} (se abre el ${fecha(opensAt(m))})${have.has(m)?' · Ya escrita':''}</option>`).join('')}</select><input class="pq-in" name="h" maxlength="80" placeholder="Título (opcional, ej. Nueve meses contigo)"><textarea class="pq-in" name="t" rows="6" maxlength="4000" placeholder="Escribe la carta"></textarea><button class="btn small">Guardar carta del mes</button></form>`);
      if(mesSel&&opts.includes(mesSel))f.elements.m.value=mesSel;
      let editor;
      const voiceKey=m=>'mes:'+m;
      const fillSel=()=>{mesSel=+f.elements.m.value;const x=L.find(y=>+y.m===mesSel);f.elements.t.value=x?x.t:'';f.elements.h.value=x?x.h||'':'';f.elements.t.dataset.fresh=f.elements.h.dataset.fresh='1';
        editor?.remove();
        editor=letterVoice(voiceKey(mesSel),x?.voz,f);
        if(editor)f.lastElementChild.before(editor);
      };f.elements.m.onchange=fillSel;fillSel();
      f.onsubmit=e=>{e.preventDefault();const m=+f.elements.m.value,t=f.elements.t.value.trim(),h=f.elements.h.value.trim();if(!t)return f.elements.t.focus();
        const x=L.find(y=>+y.m===m), voz=editor?editor.voiceValue(x?.voz):x?.voz;
        if(x&&nz(x.t)===t&&nz(x.h)===h&&voz===x.voz){burst(10);return}
        discardLetterVoice(voiceKey(m));
        if(x){const ch=nz(x.t)!==t||nz(x.h)!==h||voz!==x.voz;if(ch){upd(x,{t,h,o:0,...(voz!==x.voz?{voz}:{})});avisar(`✏️ ${C.ella} cambió la carta de los ${m} meses`,'parajon')}}else{add({k:'mes',m,t,h,...(voz?{voz}:{})});avisar(`✉️ ${C.ella} te dejó la carta de los ${m} meses (se abre el ${fecha(opensAt(m))})`,'parajon')}burst(10)};
      box.append(fold(f,'Guardar carta del mes'),listAle(L.slice().sort((a,b)=>a.m-b.m),x=>`Carta de los ${x.m} meses${x.h?': '+esc(x.h):''}<br><small>se abre el ${fecha(opensAt(+x.m))}</small>`+(x.o?` <b style="color:var(--exito-texto)">la abrió el ${fmtDia(x.o)}</b>`:unopened),EDS.mes))},
    carta(){box.append(el(`<div class="pj-note">Cartas para que ${esc(OTN())} las abra cuando las necesite</div>`));
      if(soyJon()&&!PV_MODE){botonesBiblioteca();box.append(importadorCartas())}
      box.append(form([['w','Ábrela cuando… (ej. estés triste)','in',80],['t','Escribe la carta','ta',2000]],'📬 Guardar carta',v=>{if(!v.t)return;add({k:'carta',w:v.w,t:v.t});avisar(`📬 ${C.ella} te dejó una carta: «Ábrela cuando ${v.w}»`,'parajon')}),
      listAle(live('carta',RC()),x=>'Ábrela cuando '+esc(x.w)+(x.o?` <b style="color:var(--exito-texto)">la abrió el ${fmtDia(x.o)}</b>`:unopened),EDS.carta))},
    vale(){box.append(el(`<div class="pj-note">Vales que ${esc(OTN())} puede canjear cuando quiera</div>`),
      form([['t','Vale por… (ej. un masaje)','in',80],['d','Detalle (opcional)','in',120],['e','Emoji (opcional)','in',4]],'🎟️ Regalar vale',v=>{add({k:'vale',t:v.t,d:v.d,e:v.e||'🎟️'});avisar(`🎟️ ${C.ella} te regaló un vale: ${v.t}`,'parajon')}),
      listAle(live('vale',RC()),x=>esc(x.e||'🎟️')+' Vale por: '+esc(x.t)+(x.c?` <b style="color:var(--exito-texto)">✓ canjeado el ${fmtDia(x.c)}</b>`:unused),EDS.vale))},
    rasca(){const P=live('premio',RC()), tk=live('ticket',RC()).length, w=live('win',RC());
      const g=document.createElement('div');g.className='card pj-tk';
      g.innerHTML=`<div class="daily-l">Rasca y gana de ${esc(OTN())}</div><div>${tk-w.length>0?`Tiene <b>${tk-w.length}</b> por raspar`:'No tiene ninguno pendiente'}</div>`;
      const b=document.createElement('button');b.className='btn small';b.textContent='Regalarle un rasca y gana';
      b.onclick=()=>{if(!P.filter(p=>!p.used).length){alertBox('Primero agrega al menos un premio abajo');return}add({k:'ticket'});burst(16);avisar(`🌠 ${C.ella} te regaló un rasca y gana`,'parajon')};
      g.append(b); box.append(g,
      form([['t','Premio (ej. Te invito a cenar)','in',120],['e','Emoji (opcional)','in',4]],'Agregar premio',v=>add({k:'premio',t:v.t,e:v.e||'🎁'})),
      listAle(P,x=>esc(x.e||'🎁')+' '+esc(x.t)+(x.used?' <b style="color:var(--exito-texto)">✓ ya lo ganó</b>':''),EDS.premio))},
    fortuna(){box.append(el(`<div class="pj-note">Mensajitos para la galleta de ${esc(OTN())}: cada vez que la rompa le sale uno al azar</div>`),
      form([['t','Una fortuna para '+OTN()+' (ej. Hoy te va a ir increíble)','in',160]],'Agregar a su galleta',v=>add({k:'fortuna',t:v.t})),
      listAle(live('fortuna',RC()),x=>esc(x.t),EDS.fortuna))},
    sorpresa(){box.append(el(`<div class="pj-note">Sorpresas para ${esc(OTN())} que se abren en la fecha que elijas</div>`),
      form([['n','Nombre de la sorpresa (ej. 9 meses)','in',60],['f','Se abre el','date'],['t','Lo que le quieres decir','ta',1500],['e','Emoji (opcional)','in',4]],'🎁 Guardar sorpresa',v=>{if(!v.t||!v.f)return;add({k:'sorpresa',e:v.e||'🎁',n:v.n,f:v.f,t:v.t});avisar(`🎁 ${C.ella} te dejó una sorpresa (se abre el ${fecha(new Date(v.f+'T12:00:00'))})`,'parajon')}),
      listAle(live('sorpresa',RC()).slice().sort((a,b)=>String(a.f).localeCompare(String(b.f))),x=>esc(x.e||'🎁')+' '+esc(x.n||'Sorpresa')+`<br><small>se abre el ${x.f?fecha(new Date(x.f+'T12:00:00')):'?'}</small>`+(x.o?` <b style="color:var(--exito-texto)">✓ la abrió el ${fmtDia(x.o)}</b>`:unopened),EDS.sorpresa))},
    capsula(){const L=live('capsula',RC()),cur=L[L.length-1];
      box.append(el(`<div class="pj-note">Un mensaje para ${esc(OTN())} que no podrá abrir hasta la fecha que elijas</div>`));
      const f=form([['f','Se abre el','date'],['t','Tu mensaje para el futuro','ta',4000]],cur?'Guardar cambios':'Guardar cápsula',v=>{if(!v.t||!v.f)return;if(cur){if(nz(cur.t)!==v.t||nz(cur.f)!==v.f){upd(cur,{f:v.f,t:v.t,o:0});avisar(`✏️ ${C.ella} cambió la cápsula del tiempo (se abre el ${fecha(new Date(v.f+'T12:00:00'))})`,'parajon')}}else{add({k:'capsula',f:v.f,t:v.t});avisar(`⏳ ${C.ella} te dejó una cápsula del tiempo (se abre el ${fecha(new Date(v.f+'T12:00:00'))})`,'parajon')}},true);
      if(cur){f.elements.f.value=cur.f||'';f.elements.t.value=cur.t;f.elements.f.dataset.fresh=f.elements.t.dataset.fresh='1';f.elements.t.rows=6}
      box.append(f);if(cur)box.append(el(`<div class="pj-note">${cur.o?`${esc(OTN())} la abrió el ${fmtDia(cur.o)}`:`Se abre el ${cur.f?fecha(new Date(cur.f+'T12:00:00')):'?'}${unopened}`}</div>`))}
  };
  const peek=(fn,t)=>{const a=el(`<button class="pj-peek">Leer ahora (solo tú): ${esc(t)}</button>`);a.onclick=fn;return a};
  const alertBox=appToast;
  const scr=(g,n)=>n>4?scrollBox(g,'rv'):g;
  const empty=t=>{
    const d=el(`<div class="nb-empty">${t}</div>`);
    if(!PV&&box.closest('.dp-a'))d.append(giftAction(box.closest('section').id));
    return d;
  };
  function giftAction(id){
    return h('button',{type:'button',class:'btn small alt duo-empty-action',onclick:()=>DUO_GO(id,'b')},'Dejarle algo a '+OTN());
  }
  function voicedPaper(html,note){
    const p=el(html);if(note?.g)p.append(voiceNotePlayer(note));return p;
  }
  function abrirCartaDuo(cx,x,titulo,textoInicial){
    const primera=!x.o;
    if(!cx.pv){
      if(primera){cx.upd(x,{o:Date.now()});if(x.k!=='cartaj')burst(14)}
      cartaLeida(PJSEC[x.k],x.id,primera,titulo,textoInicial);
    }
    render();
  }
  const JON={
    msg(){const {pv,s,upd,add,avisar}=CX();const m=todayMsg(RV); box.append(m?el(`<div class="card"><div class="daily-l">Mensaje de hoy de ${esc(SN())}</div><div class="daily">${esc(FILL(m.t))}</div><div class="cu-t">— ${esc(SN())} ${HT()}</div></div>`):empty(esc(SN())+' todavía no te escribe mensajes del día'))},
    razon(){const {pv,s,upd,add,avisar}=CX();const L=live('razon',RV); if(!L.length){box.append(empty('tu frasco todavía está vacío… '+esc(SN())+' lo irá llenando'));return}
      box.append(JARBOX(L.map(x=>FILL(x.t))))},
    cartaj(){const cx=CX(), {s}=cx;const L=live('cartaj',RV),x=L[L.length-1]; if(!x){box.append(empty(esc(SN())+' todavía no te escribe una carta'));return}
      if(s.cjOpen!==x.id||(!x.o&&!cx.pv)){const b=el(`<button class="pj-env" aria-label="Abrir carta"><div>Una carta de ${esc(SN())} para ti</div><small>toca para abrirla</small>${!x.o?unopened:''}</button>`);
        b.onclick=()=>{s.cjOpen=x.id;abrirCartaDuo(cx,x,'Una carta para ti',
          nombre=>`💌 ${nombre} abrió la carta que le escribiste`);burst(16)};
        box.append(b);return}
      const cerrar=el('<button type="button" class="btn small">Guardar carta</button>');
      cerrar.onclick=()=>{s.cjOpen=null;render()};
      box.append(voicedPaper(paper(x.t),x.voz),cerrar)},
    mes(){const cx=CX(), {pv,s}=cx;const L=live('mes',RV).slice().sort((a,b)=>a.m-b.m).sort((a,b)=>!!(a.o&&!PV)-!!(b.o&&!PV)),now=MXD().getTime(); if(!L.length){box.append(empty('cuando '+esc(SN())+' te escriba cartas del mes aparecerán aquí'));return}
      const g=document.createElement('div');g.className='whens';
      L.forEach(x=>{const ok=opensAt(+x.m)<=now,b=el(`<button class="when${x.o&&!pv?' read':''}"><div class="when-t">Carta de los ${x.m} meses</div><small style="opacity:.7">${ok?(x.h?esc(FILL(x.h)):'ya la puedes abrir'):'se abre el '+fecha(opensAt(+x.m))}</small>${ok&&!x.o&&!pv?unopened:''}</button>`);
        b.onclick=()=>{
          if(!ok){alertBox('Esta carta se abre el '+fecha(opensAt(+x.m)));return}
          if(s.mesOpen?.id===x.id){s.mesOpen=null;render();return}
          s.mesOpen=x;
          abrirCartaDuo(cx,x,`de los ${x.m} meses`,nombre=>`✉️ ${nombre} abrió la carta de los ${x.m} meses que le escribiste`);
        };g.append(b)});
      box.append(scr(g,L.length));if(PV)L.filter(x=>opensAt(+x.m)>now).forEach(x=>box.append(peek(()=>{s.mesOpen=s.mesOpen===x?null:x;render()},'Carta de los '+x.m+' meses')));if(s.mesOpen)box.append(voicedPaper(paper(s.mesOpen.t,s.mesOpen.h||('Carta de los '+s.mesOpen.m+' meses')),s.mesOpen.voz))},
    carta(){const cx=CX(), {pv,s}=cx, lector=RV;const L=live('carta',lector).sort((a,b)=>!!(a.o&&!PV)-!!(b.o&&!PV)); if(!L.length){box.append(empty('aquí aparecerán las cartas que te deje '+esc(SN())));return}
      const g=document.createElement('div');g.className='whens';
      L.forEach(x=>{const b=el(`<button class="when${x.o&&!pv?' read':''}"><div class="when-t">Ábrela cuando ${esc(x.w)}</div>${!x.o&&!pv?unopened:''}</button>`);
        b.onclick=()=>{
          if(s.carta?.id===x.id){s.carta=null;render();return}
          const extras=Array.isArray(x.v)?x.v:P(x)==='ella'?extrasBiblioteca(x):[];
          const versiones=[...new Set([x.t,...extras.filter(t=>typeof t==='string'&&nz(t))])];
          s.girosCartas??=new Map();
          s.carta={id:x.id,t:girarCarta(x.id,lector,versiones,s.girosCartas,{pv,primera:!x.o})};
          const titulo=`Ábrela cuando ${x.w}`;
          abrirCartaDuo(cx,x,titulo,nombre=>`📬 ${nombre} abrió tu carta «${titulo}»`);
        };g.append(b)});
      box.append(scr(g,L.length)); if(L.some(x=>x.id===s.carta?.id))box.append(el(paper(s.carta.t)))},
    vale(){const {pv,s,upd,add,avisar}=CX();const L=live('vale',RV).sort((a,b)=>!!(a.c&&!pv)-!!(b.c&&!pv)); if(!L.length){box.append(empty('cuando '+esc(SN())+' te regale vales aparecerán aquí'));return}
      const g=document.createElement('div');g.className='coupons';
      L.forEach(x=>{const c=el(`<div class="coupon${x.c&&!pv?' used':''}"><div class="c-emoji">${esc(x.e||'🎟️')}</div><div class="c-txt"><b>Vale por: ${esc(String(FILL(x.t)).replace(/^\s*vale\s+por:?\s*/i,''))}</b><small>${esc(FILL(x.d||''))}</small>${x.c&&!pv?`<div class="c-when">Canjeado el ${fmtDia(x.c)} ✓</div>`:!x.c&&!pv?unused:''}</div></div>`);
        if(pv)c.querySelector('.c-txt').append(el(`<div class="c-when">solo ${esc(NM(RV))} lo puede canjear</div>`));else if(!x.c){const b=document.createElement('button');b.className='c-btn';b.textContent='Canjear';
          b.onclick=()=>{confirmAction(b,'Canjear vale',()=>{const current=live('vale',ME()).find(y=>y.id===x.id);if(!current||current.c)return;upd(current,{c:Date.now()});burst(20);avisar(`🎟️ ${C.ella} canjeó tu vale: ${x.t}`,'parajon')})};c.append(b)}
        g.append(c)}); box.append(scr(g,L.length))},
    rasca(){const {pv,s,upd,add,avisar}=CX();const tk=live('ticket',RV).length, W=live('win',RV), P=live('premio',RV).filter(p=>!p.used);
      if(tk>W.length&&P.length){
        if(!s.pick||!P.includes(s.pick))s.pick=P[Math.floor(Math.random()*P.length)];const pick=s.pick;
        const wrap=el(`<div class="scratch"><div class="prize"><div class="prize-emoji">${esc(pick.e||'🎁')}</div><div class="prize-title">¡Ganaste!</div><div class="prize-text">${esc(FILL(pick.t))}</div></div><canvas></canvas></div>`);
        box.append(wrap,el(`<div class="tap">raspa con tu dedito ✨</div>`)); scratch(wrap.querySelector('canvas'),()=>{const p=pick;s.pick=null;if(pv){render();return}upd(p,{used:Date.now()});add({k:'win',para:RV,p:p.id,t:p.t,e:p.e});if(window.confetti)confetti(60);burst(20);avisar(`🌠 ${C.ella} raspó su rasca y gana: ${p.e||'🎁'} ${p.t}`,'parajon')});
      } else box.append(empty('cuando '+esc(SN())+' te regale un rasca y gana aparecerá aquí'));
      if(W.length)box.append(el(`<div class="wheel-used" style="margin-top:14px"><div class="wu-t">Lo que has ganado:</div>${W.slice().reverse().map(w=>`<span class="wu" style="text-decoration:none">${esc(w.e||'🎁')} ${esc(w.t)} el ${fmtDia(w.a)}</span>`).join('')}</div>`))},
    fortuna(){const {pv,s,upd,add,avisar}=CX();const L=live('fortuna',RV);if(!L.length){box.append(empty('cuando '+esc(SN())+' te deje fortunas, aquí podrás romper tu galleta'));return}
      const b=el(`<button class="pj-env" aria-label="Romper galleta"><div class="pj-env-e">🥠</div><div>${s.fortuna?'Otra galleta':'Rompe tu galleta'}</div><small>toca para ver tu suerte</small></button>`);
      b.onclick=()=>{let x;do{x=L[Math.floor(Math.random()*L.length)]}while(L.length>1&&x===s.fortuna);s.fortuna=x;burst(10);render()};box.append(b);
      if(s.fortuna)box.append(el(`<div class="paper"><p style="text-align:center;font-size:18px">«${esc(FILL(s.fortuna.t))}»</p><p class="sign">— ${esc(SN())} ${HT()}</p></div>`))},
    sorpresa(){const {pv,s,upd,add,avisar}=CX();const L=live('sorpresa',RV).slice().sort((a,b)=>String(a.f).localeCompare(String(b.f))).sort((a,b)=>!!(a.o&&!PV)-!!(b.o&&!PV)),td=DK(MXD());if(!L.length){box.append(empty('aquí aparecerán las sorpresas que te deje '+esc(SN())));return}
      const g=document.createElement('div');g.className='whens';
      L.forEach(x=>{const ok=x.f&&x.f<=td,b=el(`<button class="when${x.o&&!pv?' read':''}">${ok?`<div class="when-e">${esc(x.e||'🎁')}</div>`:''}<div class="when-t">${esc(x.n||'Sorpresa')}</div><small style="opacity:.7">${ok?'ya la puedes abrir':'se abre el '+fecha(new Date(x.f+'T12:00:00'))}</small>${ok&&!x.o&&!pv?unopened:''}</button>`);
        b.onclick=()=>{if(!ok){alertBox('Esta sorpresa se abre el '+fecha(new Date(x.f+'T12:00:00')));return}s.surOpen=s.surOpen===x?null:x;if(!x.o&&!pv){upd(x,{o:Date.now()});avisar(`🎁 ${C.ella} abrió la sorpresa «${x.n||'Sorpresa'}» que le dejaste`,'parajon');burst(20)}else render()};g.append(b)});
      box.append(scr(g,L.length));if(PV)L.filter(x=>!(x.f&&x.f<=td)).forEach(x=>box.append(peek(()=>{s.surOpen=s.surOpen===x?null:x;render()},x.n||'Sorpresa')));if(s.surOpen)box.append(el(paper(s.surOpen.t,(s.surOpen.e||'🎁')+' '+(s.surOpen.n||'Sorpresa'))))},
    capsula(){const {pv,s,upd,add,avisar}=CX();const L=live('capsula',RV),x=L[L.length-1],td=DK(MXD());if(!x){box.append(empty(esc(SN())+' todavía no te deja una cápsula del tiempo'));return}
      if(!(x.f&&x.f<=td)&&!(PV&&s.capOpen)){box.append(el(`<div class="pj-env" style="cursor:default"><div>Cápsula del tiempo de ${esc(SN())}</div><small>se abre el ${fecha(new Date(x.f+'T12:00:00'))}</small></div>`));if(PV)box.append(peek(()=>{s.capOpen=true;render()},'Cápsula del tiempo'));return}
      if(!s.capOpen||(!x.o&&!pv)){const b=el(`<button class="pj-env" aria-label="Abrir cápsula"><div>Ya puedes abrir la cápsula de ${esc(SN())}</div><small>toca para abrirla</small>${!x.o?unopened:''}</button>`);
        b.onclick=()=>{s.capOpen=true;if(!x.o&&!pv){upd(x,{o:Date.now()});avisar(`⏳ ${C.ella} abrió la cápsula del tiempo que le dejaste`,'parajon')}else render();burst(30)};box.append(b);return}
      box.append(el(paper(x.t,'Cápsula del tiempo')));if(PV&&!(x.f&&x.f<=td))box.append(peek(()=>{s.capOpen=false;render()},'ocultar'))}
  };
  function scratch(cv,done){
    const go=()=>{if(!cv.isConnected)return;const r=cv.getBoundingClientRect(); if(r.width<2||r.height<2){setTimeout(go,400);return} /* oculto: reintenta hasta que tenga tamaño */
      const dpr=window.devicePixelRatio||1; cv.width=r.width*dpr; cv.height=r.height*dpr; const x=cv.getContext('2d'); x.scale(dpr,dpr);
      const g=x.createLinearGradient(0,0,r.width,r.height); g.addColorStop(0,'#e9b872'); g.addColorStop(.5,'#f7dca8'); g.addColorStop(1,'#c99550');
      x.fillStyle=g; x.fillRect(0,0,r.width,r.height); x.fillStyle='rgba(90,40,10,.7)'; x.font='700 22px Nunito,sans-serif'; x.textAlign='center'; x.fillText('Raspa aquí',r.width/2,r.height/2+8);
      x.globalCompositeOperation='destination-out'; x.lineWidth=46; x.lineCap='round'; x.lineJoin='round'; let down=false, n=0, fin=false, lx=0, ly=0;
      const at=e=>{const b=cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
      const check=()=>{const d=x.getImageData(0,0,cv.width,cv.height).data;let c=0;for(let i=3;i<d.length;i+=64)if(d[i]===0)c++;
        if(c/(d.length/64)>.45){fin=true;cv.style.transition='opacity .6s';cv.style.opacity=0;setTimeout(()=>{scratching=false;done()},700)}};
      const paint=e=>{if(!down||fin)return;const [px,py]=at(e);x.beginPath();x.moveTo(lx,ly);x.lineTo(px,py);x.stroke();lx=px;ly=py;if(++n%10===0)check()};
      cv.addEventListener('pointerdown',e=>{down=true;scratching=true;cv.setPointerCapture(e.pointerId);[lx,ly]=at(e);paint(e)}); cv.addEventListener('pointermove',paint); cv.addEventListener('pointerup',()=>{down=false;if(!fin)check();setTimeout(()=>{if(!fin)scratching=false},4000)});
      cv.style.touchAction='none'; if(cv.parentElement)cv.parentElement.classList.add('ready');};
    requestAnimationFrame(go);
  }
  /* ---- Cumpleaños de Jon ---- */
  let cyOpen=false, cyBanner=false;
  function cumple(){
    const raw=String(C.cumpleYo||''), mm=+raw.slice(5,7), dd=+raw.slice(8,10);
    cs.querySelector('h2').textContent=soyJon()?'Tu cumpleaños':'El cumpleaños de '+C.yo;
    if(!mm||!dd){cs.hidden=true;cb.innerHTML='';return}
    cs.hidden=false;
    const now=MXD(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    let next=new Date(now.getFullYear(),mm-1,dd); if(next<today)next=new Date(now.getFullYear()+1,mm-1,dd);
    const days=Math.round((next-today)/864e5), isB=days===0, fecha=`${dd} de ${MESN[mm-1]}`;
    const L=S.all().find(x=>x.id==='cumpleyo'&&!x.x&&NEWER(x,'rpj'));
    if(isB&&!cyBanner){cyBanner=true;const h=$('inicio'),bn=document.createElement('div');bn.className='cu-banner';bn.textContent=soyJon()?'¡Feliz cumpleaños, '+C.yo+'!':'Hoy es el cumpleaños de '+C.yo+'';bn.textContent=sinEmoji(bn.textContent);h.prepend(bn);
      window.addEventListener('hoyClosed',()=>setTimeout(()=>{if(window.confetti)confetti(120);burst(40)},300))}
    const seenKey='cumpleyo-av-'+now.getFullYear(), seen=LS.get(seenKey)==='1';
    let h='';
    if(isB&&soyJon())h=`<div class="card cu today"><h3 class="cu-h">¡Feliz cumpleaños, ${esc(C.yo)}!</h3><div class="cu-t">hoy todo es para ti</div>${L?`<button class="btn small" id="cyBtn">${cyOpen?'Guardar carta':'Abrir la carta de '+esc(C.ella)}</button>${seen||cyOpen?'':unopened}`:''}</div>${cyOpen&&L?`<div class="paper">${esc(L.t).split(/\n\s*\n/).map(p=>'<p>'+p.replace(/\n/g,'<br>')+'</p>').join('')}<p class="sign">— ${esc(C.ella)} 💙</p></div>`:''}`;
    else h=`<div class="card cu${isB?' today':''}"><div class="daily-l">${soyJon()?'Tu cumpleaños':'El cumpleaños de '+esc(C.yo)} el ${fecha}</div>
      ${isB?`<h3 class="cu-h">¡Hoy es el cumpleaños de ${esc(C.yo)}!</h3><div class="cu-t">no olvides felicitarlo</div>`:`<div class="cu-n"><b>${days}</b><span>${days===1?'día':'días'}</span></div><div class="cu-t">${CUMPLE_TXT(days,soyJon(),'')}</div>${soyJon()?(L?`<div class="cu-x">${esc(C.ella)} te está preparando algo para ese día</div>`:''):'<div class="cu-x">escríbele su carta abajo y se la mostramos ese día</div>'}`}</div>`;
    cb.innerHTML=h;
    if(!soyJon()){
      const f=document.createElement('div');f.className='di-add card pj-f';
      f.innerHTML=`<div class="daily-l">Su carta de cumpleaños</div><textarea class="pq-in" rows="5" maxlength="3000" placeholder="Escríbele algo bonito… ${esc(C.yo)} no lo verá hasta el ${fecha}">${L?esc(L.t):''}</textarea><button class="btn small">${L?'Guardar cambios':'Guardar carta'}</button><div class="kb-st"></div>`;
      f.querySelector('button').onclick=()=>{const t=f.querySelector('textarea').value.trim().slice(0,3000);if(!t)return;
        if(L)upd(L,{t,x:0});else{S.add({id:'cumpleyo',k:'cumpleyo',t,a:Date.now(),u:Date.now()});avisar(`🤫 ${C.ella} te escribió algo para tu cumpleaños`,'parajon')}
        f.querySelector('.kb-st').textContent='Guardada. '+C.yo+' la verá el '+fecha;burst(12)};
      cb.append(f);
    }
    const ob=$('cyBtn'); if(ob)ob.onclick=()=>{cyOpen=!cyOpen;cumple();if(cyOpen){if(window.confetti)confetti(120);burst(30);
      LS.set(seenKey,'1');
      if(!seen)avisar(`🎂 ${C.ella} abrió la carta de cumpleaños que le escribiste`,'parajon')}};
  }
  window.addEventListener('duo',()=>render());
  render();
  /* ---- Migración única (solo en el cel de Jon, modo editar): lo que Jon le dejaba a Ale en el editor pasa a la app ---- */
  async function migrar(){
    if(PV_MODE||!(soyJon()&&EDIT)||!GG.on)return;
    try{if(localStorage.getItem('mig-ella-1')==='1')return}catch(e){}
    const flag=()=>{try{localStorage.setItem('mig-ella-1','1')}catch(e){}};
    try{
      if(S.all().some(x=>x.id==='mig-ella-1')){flag();return}
      const r=await GG.pull('parajon.bin',true);
      if(r&&Array.isArray(r.p)&&r.p.some(x=>x&&x.id==='mig-ella-1')){flag();return}
      const vr=await GG.pull('vales.bin',true), VK=RK+'.'+(C.reinicioVales||0), st=(vr&&vr.rk===VK&&vr.v)||{};
      const now=Date.now(), td=DK(MXD()), out=[], arr=a=>Array.isArray(a)?a:[], tx=v=>String(v==null?'':v).trim();
      const put=o=>{out.push(Object.assign({id:UID(),a:now+out.length,u:now+out.length,para:'ella'},o));return out[out.length-1]};
      arr(C.vales).forEach(o=>{if(!o||!tx(o.titulo))return;const x=st[o.emoji+'|'+FILL(o.titulo)],v={k:'vale',e:o.emoji||'🎟️',t:o.titulo,d:o.detalle||''};if(x&&x.on)v.c=x.t||Date.now();put(v)});
      const pr=[];arr(C.rascaPremios).forEach(o=>{if(!o||!tx(o.titulo))return;pr.push([o,put({k:'premio',e:o.emoji||'🎁',t:o.titulo+(tx(o.texto)?' — '+o.texto:'')})])});
      if(pr.length){const g=JUEGOS.get('rasca'),gp=g&&g.p;
        if(gp){const m=pr.find(([o])=>FILL(o.titulo)===gp.titulo||o.titulo===gp.titulo);if(m){m[1].used=now;put({k:'win',p:m[1].id,t:m[1].t,e:m[1].e})}else put({k:'win',t:(gp.titulo||'')+(gp.texto?' — '+gp.texto:''),e:gp.emoji||'🎁'})}
        put({k:'ticket'})}
      const cartasExistentes=GG.merge(S.all(),arr(r?.p)).filter(x=>P(x)==='ella');
      if(tx(C.carta)&&!cartasExistentes.some(x=>x.k==='cartaj'))put({k:'cartaj',t:C.carta,o:now});
      mesesLegado(now).forEach(o=>{
        if(!cartasExistentes.some(x=>x.k==='mes'&&+x.m===o.m))put(o);
      });
      cartasLegado().forEach(o=>{
        if(!cartasExistentes.some(x=>x.k==='carta'&&(
          (x.w===o.w&&x.t===o.t)||(Array.isArray(x.v)&&claveCuando(x.w)===claveCuando(o.w))
        )))put(o);
      });
      arr(C.razones).forEach(t=>{if(tx(t))put({k:'razon',t})});
      arr(C.fortunas).forEach(t=>{if(tx(t))put({k:'fortuna',t})});
      arr(C.sorpresas).forEach(o=>{if(!o||!tx(o.fecha)||!(tx(o.titulo)||tx(o.texto)))return;const x={k:'sorpresa',e:o.emoji||'🎁',n:o.nombre||'',f:tx(o.fecha),t:(tx(o.titulo)?o.titulo+'\n\n':'')+(o.texto||'')};if(x.f<=td)x.o=now;put(x)});
      if(C.capsula&&tx(C.capsula.texto))put({k:'capsula',f:C.capsula.fecha||'',t:C.capsula.texto});
      arr(CUR.mensajesDia).forEach(t=>{if(tx(t))put({k:'msg',t})});
      put({id:'mig-ella-1',k:'mig'});
      const L=S.all();out.forEach(x=>L.push(x));flag();S.save();
    }catch(e){GG.retry('migrar',migrar)}
  }
  setTimeout(migrar,2500);
})();

