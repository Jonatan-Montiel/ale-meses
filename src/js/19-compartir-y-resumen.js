/* ====== Compartir en WhatsApp, Facebook, Instagram… ====== */
(function(){
  const W=1080,H=1350;
  function wrap(x,t,maxW){const words=String(t).split(' '),L=[];let cur='';words.forEach(w=>{const tt=cur?cur+' '+w:w;if(x.measureText(tt).width>maxW&&cur){L.push(cur);cur=w}else cur=tt});if(cur)L.push(cur);return L}
  function bg(x){const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#7a1d40');g.addColorStop(.55,'#3b0d1c');g.addColorStop(1,'#1e0610');x.fillStyle=g;x.fillRect(0,0,W,H);
    x.globalAlpha=.08;x.fillStyle='#fff';x.font='120px serif';[[90,180],[930,300],[160,1150],[900,1210],[520,90]].forEach(([a,b])=>x.fillText('♥',a,b));x.globalAlpha=1}
  function foot(x){x.textAlign='center';x.fillStyle='rgba(255,247,240,.75)';x.font='600 34px Nunito, sans-serif';x.fillText((C.ella||'')+' & '+(C.yo||'')+' en nuestro lugar ♥',W/2,H-60)}
  const done=cv=>new Promise(ok=>cv.toBlob(ok,'image/jpeg',.9));
  async function card({emoji,title,big,sub}){
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');bg(x);x.textAlign='center';
    let y=360; if(emoji){x.font='200px serif';x.fillText(emoji,W/2,y);y+=110}
    if(title){x.fillStyle='#f7c6d3';x.font='700 46px Nunito, sans-serif';wrap(x,title.toUpperCase(),900).forEach(l=>{x.fillText(l,W/2,y);y+=60});y+=20}
    if(big){x.fillStyle='#fff7f0';x.font='italic 600 92px Fraunces, Georgia, serif';wrap(x,big,920).slice(0,5).forEach(l=>{y+=96;x.fillText(l,W/2,y)});y+=40}
    if(sub){x.fillStyle='rgba(255,247,240,.85)';x.font='500 42px Nunito, sans-serif';wrap(x,sub,900).slice(0,6).forEach(l=>{y+=56;x.fillText(l,W/2,y)})}
    foot(x); return done(cv);
  }
  const loadImg=src=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=src});
  function cover(x,img,dx,dy,dw,dh){const r=Math.max(dw/img.width,dh/img.height),w=img.width*r,h=img.height*r;x.save();x.beginPath();x.rect(dx,dy,dw,dh);x.clip();x.drawImage(img,dx+(dw-w)/2,dy+(dh-h)/2,w,h);x.restore()}
  async function photos(srcs,title){
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');bg(x);
    const imgs=await Promise.all(srcs.map(loadImg));
    if(title){x.textAlign='center';x.fillStyle='#fff7f0';x.font='italic 600 64px Fraunces, Georgia, serif';wrap(x,title,960).slice(0,2).forEach((l,i)=>x.fillText(l,W/2,140+i*74))}
    const top=title?260:110;
    if(imgs.length===1){x.fillStyle='#fff7f0';x.fillRect(90,top,900,1000);cover(x,imgs[0],120,top+30,840,840)}
    else imgs.slice(0,2).forEach((im,i)=>{const px=60+i*500;x.save();x.translate(px+230,top+300);x.rotate(i?.04:-.04);x.fillStyle='#fff7f0';x.fillRect(-230,-280,460,600);cover(x,im,-205,-255,410,450);x.restore()});
    foot(x); return done(cv);
  }
  const b64=blob=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.readAsDataURL(blob)});
  async function shareBlob(blob,text){
    try{if(window.AndroidApp&&AndroidApp.shareImage){AndroidApp.shareImage(await b64(blob),text||'');return}}catch(e){}
    const f=new File([blob],'nuestro-lugar.jpg',{type:'image/jpeg'});
    try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:text||''});return}}catch(e){if(e&&e.name==='AbortError')return}
    if(window.AndroidApp){alert('Actualiza la app (aviso «Hay una versión nueva») para poder compartir');return}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nuestro-lugar.jpg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  async function shareText(text){
    try{if(window.AndroidApp&&AndroidApp.shareText){AndroidApp.shareText(text);return}}catch(e){}
    try{if(navigator.share){await navigator.share({text});return}}catch(e){if(e&&e.name==='AbortError')return}
    const a=document.createElement('a');a.href='https://wa.me/?text='+encodeURIComponent(text);a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();
  }
  const run=async(btn,fn)=>{const face=Array.from(btn.childNodes);btn.disabled=true;btn.textContent='Compartiendo…';try{await fn()}catch(e){console.error(e)}btn.disabled=false;btn.replaceChildren(...face)};
  window.SHARE={card,photos,blob:shareBlob,text:shareText,run,btn:(label,fn)=>{const b=document.createElement('button');b.className='sh-btn';if(label==='📤')buttonIcon(b,'share','Compartir');else b.textContent=label?label.replace(/^📤\s+/u,''):'Compartir';b.onclick=e=>{e.stopPropagation();run(b,fn)};return b}};

  /* contador */
  {const s=document.getElementById('contador');if(s){const d=Math.floor((Date.now()-new Date(C.inicio+'T00:00:00'))/864e5);
    const b=SHARE.btn('Compartir contador',async()=>{const n=Math.floor((Date.now()-new Date(C.inicio+'T00:00:00'))/864e5);
      SHARE.blob(await card({emoji:'💞',title:C.ella+' & '+C.yo,big:n+' días juntos',sub:'desde el '+new Date(C.inicio+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'})+' y contando…'}))});
    s.querySelector('.time-card').append(b)}}
  /* foto del carrusel */
  {const a=document.querySelector('#momentos .car-actions');
    if(a){
      const share=SHARE.btn('📤 Compartir foto',async()=>{
        const it=GAL.items[carIdx];
        if(!it?.src||esVideoMomento(it))return;
        SHARE.blob(await photos([it.src]));
      });
      a.append(share);
      window.addEventListener('carmove',()=>{const it=GAL.items[carIdx];share.hidden=Boolean(it&&esVideoMomento(it))});
    }
  }
})();

/* ====== Resumen de la semana ====== */
(function(){
  const $=id=>document.getElementById(id), box=$('rsBox'); if(!box)return;
  const me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const L=datosLocales;
  const mon=(off)=>{const d=MXD();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)+7*off);return d};
  let off=0;
  function stats(o){
    const a=mon(o), b=new Date(a);b.setDate(b.getDate()+7);
    const inW=t=>{const x=MXD(t);return x>=a&&x<b};
    const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const days=[];for(let i=0;i<7;i++){const d=new Date(a);d.setDate(d.getDate()+i);days.push(ymd(d))}
    const dset=new Set(days), live=k=>L(k).filter(x=>!x.x);
    const cnt=(k,w)=>live(k).filter(x=>inW(x.a)&&(!w||x.w===w)).length;
    const pq={};live('preguntas-cache').filter(x=>dset.has(x.d)).forEach(x=>{pq[x.d]=(pq[x.d]||0)+1});
    const mp=days.filter(d=>{const A=live('probable-cache').find(x=>x.id===d+':ella'),B=live('probable-cache').find(x=>x.id===d+':yo');return A&&B&&A.v===B.v}).length;
    const tm=w=>{const v=days.map(d=>live('detalles-cache').find(x=>x.id==='tm:'+w+':'+d)).filter(Boolean).map(x=>+x.v);return v.length?Math.round(v.reduce((s,x)=>s+x,0)/v.length):null};
    const sellos=w=>days.map(d=>{const x=live('sellos-cache').find(y=>y.id===d+':'+w);return x?esc(x.e):'·'});
    const vis=w=>live('racha-cache').filter(x=>w==='yo'?String(x.id).startsWith('yo:')&&dset.has(String(x.id).slice(3)):dset.has(String(x.id))).length;
    const det=live('detalles-cache').filter(x=>x.k&&x.k!=='termo'&&inW(x.a)).length;
    const fotos=L('fotos-ale-cache').filter(x=>!x.x&&inW(x.a)).length+live('fotoreto-cache').filter(x=>inW(x.a)).length;
    const T=[['💌','notita|notitas',cnt('notas-cache')],['🎙️','mensaje de voz|mensajes de voz',cnt('voz-cache')],['📸','foto|fotos',fotos],['🥺','vez que se extrañaron|veces que se extrañaron',cnt('extrano-cache')],
      ['💭','pregunta contestada por los dos|preguntas contestadas por los dos',Object.values(pq).filter(c=>c>=2).length],['🤔','coincidencia en «¿quién es más probable?»|coincidencias en «¿quién es más probable?»',mp],['📔','momento en el diario|momentos en el diario',cnt('diario-cache')],
      ['💝','detalle|detalles',det],['🎨','dibujito|dibujitos',cnt('dibujos-cache')],['🍾','botella|botellas',cnt('botella-cache')],['🎯','reto cumplido|retos cumplidos',live('retos-cache').filter(x=>inW(x.a)).length]].filter(x=>x[2]>0).map(([e,l,n])=>[e,l.split('|')[n===1?0:1],n]);
    const all=[...sellos('ella'),...sellos('yo')].filter(e=>e!=='·'), freq={};all.forEach(e=>freq[e]=(freq[e]||0)+1);
    const top=Object.entries(freq).sort((x,y)=>y[1]-x[1])[0];
    return {a,b,days,T,sel:{ella:sellos('ella'),yo:sellos('yo')},tm:{ella:tm('ella'),yo:tm('yo')},vis:{ella:vis('ella'),yo:vis('yo')},top:top?top[0]:null};
  }
  function render(){
    const s=stats(off), end=new Date(s.b);end.setDate(end.getDate()-1);
    const f=d=>d.toLocaleDateString('es-MX',{day:'numeric',month:'short'});
    const W=['L','M','M','J','V','S','D'];
    box.innerHTML=`<div class="card rs">
      <div class="rs-h"><button aria-label="Semana anterior">‹</button><div><b>${off===0?'Esta semana':off===-1?'La semana pasada':'Semana del '+f(s.a)}</b><small>${f(s.a)} – ${f(end)}</small></div><button aria-label="Semana siguiente" ${off>=0?'disabled':''}>›</button></div>
      ${s.top?`<div class="rs-top">La semana en un sello: <span>${s.top}</span></div>`:''}
      <div class="rs-g">${s.T.length?s.T.map(([,l,n])=>`<div><b>${n}</b><small>${esc(l)}</small></div>`).join(''):'<div class="rs-empty">todavía no hay mucho esta semana… ¡a llenarla!</div>'}</div>
      <div class="rs-s"><div class="rs-d">${W.map(x=>`<i>${x}</i>`).join('')}</div>
        ${['ella','yo'].map(w=>`<div class="rs-row"><b>${esc(nm(w))}</b>${s.sel[w].map(e=>`<span>${e}</span>`).join('')}</div>`).join('')}</div>
      <div class="rs-f">${['ella','yo'].map(w=>`<div>${esc(nm(w))}: entró ${s.vis[w]} de 7 días${s.tm[w]!=null?` y extrañó ${s.tm[w]}% en promedio`:''}</div>`).join('')}</div></div>`;
    const [pv,nx]=box.querySelectorAll('.rs-h button'); pv.onclick=()=>{off--;render()}; nx.onclick=()=>{if(off<0){off++;render()}};
    if(window.SHARE&&s.T.length){const sb=SHARE.btn('📤 Compartir la semana',async()=>SHARE.blob(await SHARE.card({emoji:s.top||'💞',title:'Nuestra semana del '+f(s.a)+' al '+f(end),big:s.T.slice(0,3).map(x=>x[2]+' '+x[0]).join('  '),sub:s.T.slice(3,7).map(x=>x[0]+' '+x[2]+' '+x[1]).join(', ')})));sb.style.cssText='display:block;margin:12px auto 0';box.querySelector('.rs').append(sb)}
    // los domingos (y lunes) avisa que ya está el resumen
    const dow=MXD().getDay(), wk=String(mon(dow===1?-1:0).getTime()); let seen=''; try{seen=localStorage.getItem('rs-visto')||''}catch(e){}
    PEND.set('resumen',{n:(dow===0||dow===1)&&seen!==wk?1:0,t:'📊 Ya está su resumen de la semana',go:()=>{off=dow===1?-1:0;render();GOTO('resumen')}});
  }
  new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&!document.body.classList.contains('locked')){const dow=MXD().getDay();try{localStorage.setItem('rs-visto',String(mon(dow===1?-1:0).getTime()))}catch(_){}setTimeout(render,500)}}),{threshold:.3}).observe(box);
  setTimeout(render,2500); setInterval(()=>{if(!document.hidden)render()},120000); window.addEventListener('unlocked',()=>setTimeout(render,3000));
})();

/* ====== Resumen del mesario ====== */
(function(){
  const hero=document.getElementById('inicio');
  const visible=id=>{
    const flag=C.ocultas?.[id];
    return flag!=='dos'&&(flag!=='ella'||VIEWER()!=='ella');
  };
  let card, signature='', closed='';
  function render(){
    const today=CAL.today(), start=String(C.inicio||'');
    const years=+today.slice(0,4)-Number(start.slice(0,4));
    const months=years*12+Number(today.slice(5,7))-Number(start.slice(5,7));
    const annual=years>0&&today.slice(5)===start.slice(5);
    const dismissal=(annual?'aniversario-cerrado:':'mesario-cerrado:')+VIEWER();
    if(!visible('inicio')||!visible('aniversario')||!CAL.valid(start)||months<1||
      today.slice(8)!==start.slice(8)||closed===dismissal+today||(!PV_MODE&&LS.get(dismissal)===today)){
      card?.remove();card=null;
      return;
    }
    const first=CAL.shiftMonth(today,annual?-12:-1);
    const inPeriod=day=>day>=first&&day<today;
    const dated=item=>{
      const value=item?.fecha||item?.a;
      return typeof value==='string'?value:Number.isFinite(value)&&value>0?DK(MXD(value)):'';
    };
    const photos=visible('momentos')?GAL.items.filter(photo=>!esVideoMomento(photo)).map(photo=>({photo,day:diaFotoGaleria(photo)}))
      .filter(({photo,day})=>inPeriod(day)&&publicadoHoy(photo,today))
      .sort((a,b)=>b.day.localeCompare(a.day)):[];
    const thumbs=photos.slice(0,annual?6:3);
    const lines=[];
    if(!annual&&photos.length)lines.push(photos.length+(photos.length===1?' foto nueva':' fotos nuevas'));
    const messages=[
      ...(visible('chat')?indexChat():[]),
      ...(visible('buzon')?indexNotes():[]),
      ...indexDuoLetters().filter(item=>visible(item.id))
    ];
    const highlights=annual?messages.filter(item=>inPeriod(dated(item))&&typeof item.t==='string'&&item.t.trim())
      .map(item=>({item,score:['yo','ella'].reduce((n,w)=>n+Number(Boolean(item.lk?.[w]))+Number(Boolean(item.re?.[w])),0)}))
      .filter(({score})=>score>0)
      .sort((a,b)=>b.score-a.score||dated(b.item).localeCompare(dated(a.item)))
      .slice(0,3).map(({item})=>item.t.trim()):[];
    if(!annual&&messages.length){
      const n=messages.filter(item=>inPeriod(dated(item))).length;
      if(n)lines.push(n+(n===1?' mensaje o carta':' mensajes y cartas'));
    }
    if(visible('extrano')){
      const sent=indexExtrano();
      const n=sent.filter(item=>inPeriod(dated(item))).length;
      if(n||(annual&&sent.length))lines.push(n+(n===1?' «Te extraño» registrado':' «Te extraño» registrados'));
    }
    const next=JSON.stringify([today,dismissal,lines,highlights,thumbs.map(({photo})=>[photo.id,photo.src])]);
    if(card&&next===signature)return;
    signature=next;
    const close=h('button',{type:'button',class:'btn small','aria-label':annual?'Cerrar carta del aniversario':'Cerrar resumen del mesario'},'Cerrar');
    close.onclick=()=>{
      closed=dismissal+today;
      if(!PV_MODE)LS.set(dismissal,today);
      hero.tabIndex=-1;
      hero.focus({preventScroll:true});
      render();
    };
    const content=h('div',{class:'card mesario'},
      h('div',{class:'mesario-encabezado'},h('h2',null,annual?'Nuestro año '+years:'Feliz mes '+months+' 💞'),close),
      lines.length?h('ul',null,lines.map(line=>h('li',null,line))):h('p',{class:'mesario-p'},annual?'Un año más juntos.':'Un mes más juntos.'),
      highlights.length?h('ul',{'aria-label':'Mensajes más queridos'},highlights.map(t=>h('li',null,t))):null,
      thumbs.length?h('div',{class:'mesario-fotos'},thumbs.map(({photo})=>{
        const im=h('img',{alt:annual?'Foto del año':'Foto del mes',loading:'lazy',decoding:'async'});
        if(photo.src&&!repoPhotoStates.has(photo.src))im.src=photo.src;
        else alAcercarseFoto(im,async()=>{const src=await fuenteFotoGaleria(photo);if(src)im.src=src});
        return im;
      })):null
    );
    if(card)card.replaceWith(content);else hero.before(content);
    card=content;
  }
  (PV_MODE?Promise.resolve():arranqueListo).then(()=>{
    render();
    GAL.ready?.then(render);
    for(const event of ['foto-lista','indice-fotos','historial-extrano','cache-recuerdos','viewerchange']){
      window.addEventListener(event,render);
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
    pollVisible(render,30000);
  });
})();
