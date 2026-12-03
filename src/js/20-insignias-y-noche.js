/* ====== Insignias ====== */
(function(){
  const soyElla=VIEWER()==='ella', $=id=>document.getElementById(id);
  const S=SHARED('insignias.bin','i','insignias-cache',100,render);
  const L=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch(e){return []}}, live=a=>a.filter(x=>!x.x);
  /* racha por persona, con el reinicio de racha incluido (viene de la sección Racha de visitas) */
  function rb(w){if(window.RACHA)return window.RACHA.best(w);const set=new Set(L('racha-cache').filter(x=>!x.x&&(w==='yo'?String(x.id).startsWith('yo:'):!String(x.id).includes(':'))).map(x=>String(x.id).replace(/^yo:/,'')));let b=0,run=0,prev=null;[...set].sort().forEach(k=>{const t=new Date(k+'T12:00:00');run=prev&&(t-prev)/864e5<1.5?run+1:1;b=Math.max(b,run);prev=t});return b}
  function counts(){
    const by={};live(L('preguntas-cache')).forEach(x=>{by[x.d]=(by[x.d]||0)+1});
    return {dias:Math.floor((Date.now()-new Date(C.inicio+'T00:00:00'))/864e5), notas:live(L('notas-cache')).length, voz:live(L('voz-cache')).length,
      fotos:(C.fotos||[]).length+L('fotos-ale-cache').length, racha:rb('ella'), rachaJ:rb('yo'), extrano:live(L('extrano-cache')).length, diario:live(L('diario-cache')).length,
      preg:Object.values(by).filter(c=>c>=2).length, retos:live(L('retos-cache')).length, recetas:live(L('recetas-cache')).length,
      pelis:L('pelis-cache').filter(x=>!x.x&&x.c==='d').length, planes:L('planes-cache').filter(x=>!x.x&&x.c==='d').length};
  }
  /* [id, contador, meta, emoji, título, sección de la app a la que pertenece]
     Mapa insignia → sección (solo se muestra, se cuenta en «x de y» y se avisa si esa sección es visible para quien la ve):
       d30 d100 d183 d365 (días juntos)      → contador   (el contador de «nuestro tiempo»)
       n10 n50 (notitas)                     → buzon      (Buzón de notitas)
       v5 (mensajes de voz)                  → voz        (Mensajes de voz)
       f20 (fotos juntos)                    → momentos   (galería/carrusel de fotos; allí se suben y se ven)
       r7 r30 (racha de Ale) / j7 j30 (Jon)  → racha      (Racha de visitas)
       e50 (nos extrañamos)                  → extrano    (Te extraño)
       di10 (momentos en el diario)          → diario
       p15 (preguntas contestadas)           → pregunta   (Pregunta del día)
       t4 (retos cumplidos)                  → reto       (Reto de la semana)
       re5 (recetas)                         → recetas
       pe10 (pelis vistas)                   → pelis
       pl5 (planes cumplidos)                → planes
     Hoy ninguna insignia depende de cumpleaños/aniversario/San Valentín (secciones con fecha), pero si algún día se liga una,
     basta con poner su id de sección: «fuera» (fuera de fecha según C.fechasVer 'auto') y «oculta» (C.ocultas) la esconden igual. */
  const B=[['d30','dias',30,'🌱','Nuestro primer mes','contador'],['d100','dias',100,'💯','100 días juntos','contador'],['d183','dias',183,'🌗','Medio año','contador'],['d365','dias',365,'🏆','¡Un año juntos!','contador'],
    ['n10','notas',10,'💌','10 notitas','buzon'],['n50','notas',50,'📮','50 notitas','buzon'],['v5','voz',5,'🎙️','5 mensajes de voz','voz'],['f20','fotos',20,'📸','20 fotos juntos','momentos'],
    ['r7','racha',7,'🔥',`${C.ella}: 7 días seguidos`,'racha'],['r30','racha',30,'☄️',`${C.ella}: 30 días seguidos`,'racha'],
    ['j7','rachaJ',7,'🔥',`${C.yo}: 7 días seguidos`,'racha'],['j30','rachaJ',30,'☄️',`${C.yo}: 30 días seguidos`,'racha'],
    ['e50','extrano',50,'🥺','Nos extrañamos 50 veces','extrano'],
    ['di10','diario',10,'📔','10 momentos en el diario','diario'],['p15','preg',15,'💭','15 preguntas contestadas','pregunta'],['t4','retos',4,'🎯','4 retos cumplidos','reto'],
    ['re5','recetas',5,'🍳','5 recetas juntos','recetas'],['pe10','pelis',10,'🍿','10 pelis vistas','pelis'],['pl5','planes',5,'🎉','5 planes cumplidos','planes']];
  /* ¿la sección de esta insignia se ve hoy para quien mira? (C.ocultas: 'ella' = oculta para Ale, 'dos' = para los dos; clases oculta/fuera = lo mismo ya aplicado en pantalla y secciones con fecha) */
  const OC=(C.ocultas&&typeof C.ocultas==='object')?C.ocultas:{};
  function visible(id){
    const v=OC[id]; if(v==='dos'||(v==='ella'&&VIEWER()==='ella'))return false;
    const el=document.getElementById(id); return !!el&&!el.classList.contains('oculta')&&!el.classList.contains('fuera');
  }
  const VB=()=>B.filter(b=>visible(b[5]));
  let open=null;
  function render(){
    const c=counts(), got={}; S.all().forEach(x=>got[x.id]=x);
    const V=VB(), n=V.filter(b=>got[b[0]]||c[b[1]]>=b[2]).length;
    $('insTop').textContent=`${n} de ${V.length} desbloqueadas`;
    if(n&&window.SHARE&&!$('insTop').nextElementSibling.classList.contains('sh-btn')){const sb=SHARE.btn('📤 Compartir nuestras insignias',async()=>{const c=counts(),got={};S.all().forEach(x=>got[x.id]=x);const V=VB(),L=V.filter(b=>got[b[0]]||c[b[1]]>=b[2]);
      SHARE.blob(await SHARE.card({emoji:'🏅',title:'Nuestras insignias',big:L.length+' de '+V.length,sub:L.map(b=>b[3]).join(' ')}))});sb.style.display='block';sb.style.margin='-4px auto 14px';$('insTop').after(sb)}
    const g=$('insGrid'); g.innerHTML='';
    V.forEach(([k,f,goal,e,t])=>{const ok=!!got[k]||c[f]>=goal, el=document.createElement('button'); el.className='ins '+(ok?'ok':'lock');
      const when=got[k]?new Date(got[k].a).toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'}):'';
      el.innerHTML=`<span class="e">${e}</span><b>${esc(t)}</b>`+(ok?`<small>${open===k&&when?'desde el '+esc(when):'¡desbloqueada!'}</small>`:`<small>${Math.min(c[f],goal)} / ${goal}</small><div class="pb"><i style="width:${Math.round(Math.min(1,c[f]/goal)*100)}%"></i></div>`);
      el.onclick=()=>{open=open===k?null:k;render()}; g.append(el)});
  }
  function pop(b){const d=document.createElement('div');d.className='ins-pop';d.innerHTML=`<span class="e">${b[3]}</span>¡Nueva insignia!<br>${esc(b[4])}`;document.body.append(d);burst(24);setTimeout(()=>d.remove(),4200)}
  function check(){
    if(document.body.classList.contains('locked'))return;
    const c=counts(), have=new Set(S.all().map(x=>x.id)); let first=false;
    try{first=!localStorage.getItem('insig-init');localStorage.setItem('insig-init','1')}catch(e){}
    const nuevas=VB().filter(b=>!have.has(b[0])&&c[b[1]]>=b[2]); if(!nuevas.length){render();return}
    nuevas.forEach(b=>{S.all().push({id:b[0],a:Date.now(),u:Date.now()})}); S.save();
    if(first&&nuevas.length>1)return;
    nuevas.forEach((b,i)=>setTimeout(()=>{pop(b);const m=`🏅 Desbloquearon la insignia «${b[4]}» ${b[3]}`;if(soyElla)avisar(m,'insignia');else avisarElla(m,'insignia')},i*4500));
  }
  render(); setTimeout(render,600); window.addEventListener('racha',()=>{try{render()}catch(e){}}); window.addEventListener('unlocked',()=>setTimeout(check,5000)); if(EDIT)setTimeout(check,5000);
  pollVisible(check,30000); document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(check,3000)});
})();

/* ====== Modo noche (11 pm – 5 am) ====== */
(function(){
  const box=document.getElementById('nite'), ella=VIEWER()==='ella';
  const enabled=()=>!(C.modoNoche&&C.modoNoche.on===false); /* interruptor del editor «Activar modo noche»: apagado = nunca aviso ni tema nocturno */
  const night=()=>{if(!enabled())return false;const h=MXD().getHours();return h>=23||h<5};
  const key=()=>{const d=MXD();if(d.getHours()<5)d.setDate(d.getDate()-1);return 'noche-off-'+DK(d)};
  const off=()=>{try{return localStorage.getItem(key())==='1'}catch(e){return false}};
  const tema=()=>{try{return localStorage.getItem('tema')||'vino'}catch(e){return 'vino'}};
  let on=null;
  function apply(){
    const n=night()&&!off(); box.hidden=!night();
    if(night()){const d=MXD();if(d.getHours()<5)d.setDate(d.getDate()-1);const doy=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);
      const L=(C.buenasNoches||[]).filter(Boolean);
      document.getElementById('niteT').textContent=`🌙 Buenas noches, ${ella?C.ella:C.yo}`;
      document.getElementById('niteM').textContent=ella?(L.length?FILL(L[doy%L.length]):'Descansa mucho, mi amor 💤'):`Descansa mucho, ${C.yo}. Mañana es otro día bonito 💙`;
      document.getElementById('niteOff').textContent=off()?'Volver al modo noche':'Ver con mi tema';}
    if(n===on)return; on=n; const t=tema(); applyTema(n&&t!=='auto'?'noche':t);
  }
  document.getElementById('niteOff').onclick=()=>{try{off()?localStorage.removeItem(key()):localStorage.setItem(key(),'1')}catch(e){}on=null;apply()};
  apply(); setInterval(()=>{if(!document.hidden)apply()},60000); document.addEventListener('visibilitychange',()=>{if(!document.hidden)apply()});
})();

/* ====== Termómetro: ¿cuánto me extrañas hoy? ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const S=SHARED('detalles.bin','d','detalles-cache',400,()=>{window.dispatchEvent(new Event('detalles'))});
  window.DET=S;
  const E=v=>v>=90?'🥺':v>=70?'😩':v>=50?'🥹':v>=30?'🙂':v>=10?'😌':'😎';
  const today=w=>S.all().find(x=>x.id==='tm:'+w+':'+DK(MXD())&&!x.x);
  function render(){
    const mine=today(me), o=today(oth), r=$('tmR');
    if(document.activeElement!==r&&mine)r.value=mine.v;
    $('tmV').textContent=r.value; $('tmE').textContent=E(+r.value);
    $('tmH').innerHTML=`Tú → ${esc(nm(oth))} <i>· lo que tú sientes, le llega a ${esc(nm(oth))}</i>`;
    $('tmSt').textContent=mine?`${nm(oth)} ya sabe que hoy ${me==='yo'?'la':'lo'} extrañas ${mine.v}%`:`mueve la barra y suéltala para mandárselo a ${nm(oth)}`;
    const box=$('tmO'); box.hidden=false;
    const ov=o?Math.max(0,Math.min(100,Math.round(+o.v)||0)):0;
    box.innerHTML=`<div class="tm-h">${esc(nm(oth))} → tú <i>· lo que siente ${esc(nm(oth))} por ti</i></div>`+(o?`<b>${E(ov)} Hoy ${esc(nm(oth))} te extraña ${ov}%</b><div class="bar"><i style="width:${ov}%"></i></div><div style="font-size:12px;opacity:.65;margin-top:6px">${fmtHora(o.u||o.a)}</div>`:`<div style="font-size:14px;opacity:.75">${esc(nm(oth))} todavía no te dice hoy</div>`);
  }
  $('tmR').addEventListener('input',()=>{$('tmV').textContent=$('tmR').value;$('tmE').textContent=E(+$('tmR').value)});
  $('tmR').addEventListener('change',()=>{const v=+$('tmR').value,id='tm:'+me+':'+DK(MXD()),ex=S.all().find(x=>x.id===id);
    if(ex){ex.v=v;ex.x=0;ex.u=Date.now();S.save()}else S.add({id,k:'termo',w:me,v,a:Date.now(),u:Date.now()});
    if(v>=70)burst(10); avisar(`🌡️ ${C.ella} te extraña ${v}% hoy ${E(v)}`,'termo'); render()});
  window.addEventListener('detalles',render); render(); everyVis(render,60000);
})();

