/* ====== Compartir en WhatsApp, Facebook, Instagram… ====== */
(function(){
  const W=1080,H=1350;
  function wrap(x,t,maxW){const words=String(t).split(' '),L=[];let cur='';words.forEach(w=>{const tt=cur?cur+' '+w:w;if(x.measureText(tt).width>maxW&&cur){L.push(cur);cur=w}else cur=tt});if(cur)L.push(cur);return L}
  function bg(x){const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#7a1d40');g.addColorStop(.55,'#3b0d1c');g.addColorStop(1,'#1e0610');x.fillStyle=g;x.fillRect(0,0,W,H);
    x.globalAlpha=.08;x.fillStyle='#fff';x.font='120px serif';[[90,180],[930,300],[160,1150],[900,1210],[520,90]].forEach(([a,b])=>x.fillText('♥',a,b));x.globalAlpha=1}
  function foot(x){x.textAlign='center';x.fillStyle='rgba(255,247,240,.75)';x.font='600 34px Nunito, sans-serif';x.fillText((C.ella||'')+' & '+(C.yo||'')+' en nuestro lugar ♥',W/2,H-60)}
  const done=cv=>new Promise(ok=>cv.toBlob(ok,'image/jpeg',.9));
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
  /* Imagen con el estilo de la app: fondo oscuro, letra del sistema y los aros del ícono. */
  const cuerpo='system-ui, Roboto, sans-serif', mano='Caveat, cursive';
  async function lienzo(){
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
    const tinta=getComputedStyle(document.documentElement), claro=tinta.getPropertyValue('--aro-claro').trim(), rosa=tinta.getPropertyValue('--aro-rosa').trim();
    try{await document.fonts.load('700 64px Caveat')}catch(e){}
    x.fillStyle='#0c1014';x.fillRect(0,0,W,H);
    // Escribe en una línea y achica la letra si no cabe.
    const pon=(t,px,py,{peso=400,tam,color=claro,lado='center',max=920,letra=cuerpo})=>{
      x.font=`${peso} ${tam}px ${letra}`;
      const ancho=x.measureText(t).width;
      if(ancho>max)x.font=`${peso} ${Math.floor(tam*max/ancho)}px ${letra}`;
      x.textAlign=lado;x.fillStyle=color;x.fillText(t,px,py);
    };
    const aros=(cy,lleno)=>{
      const circulo=cx=>{x.beginPath();x.arc(cx,cy,290,0,2*Math.PI)};
      if(lleno){x.save();circulo(390);x.clip();circulo(690);x.fillStyle=rosa;x.fill();x.restore()}
      x.lineWidth=16;
      circulo(390);x.strokeStyle=claro;x.stroke();circulo(690);x.strokeStyle=rosa;x.stroke();
    };
    return {cv,x,pon,aros,rosa};
  }
  /* «Nuestro tiempo juntos»: la foto de portada que se ve en Inicio; sin foto, los aros. */
  async function tiempoJuntos(){
    const {cv,x,pon,aros,rosa}=await lienzo();
    const n=fmt(Math.floor((Date.now()-new Date(C.inicio+'T00:00:00'))/864e5));
    const desde='desde el '+new Date(C.inicio+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'});
    const foto=document.querySelector('#inicio .portada-foto img');
    if(foto?.naturalWidth){
      const r=Math.max(W/foto.naturalWidth,H/foto.naturalHeight), w=foto.naturalWidth*r, a=foto.naturalHeight*r;
      const [fx,fy]=foto.style.objectPosition.split(' ').map(v=>parseFloat(v)/100);
      x.drawImage(foto,(W-w)*(fx>=0?fx:.5),(H-a)*(fy>=0?fy:.35),w,a);
      const velo=x.createLinearGradient(0,H*.4,0,H);
      velo.addColorStop(0,'rgb(8 10 14 / 0)');velo.addColorStop(.42,'rgb(8 10 14 / .66)');velo.addColorStop(1,'rgb(8 10 14 / .92)');
      x.fillStyle=velo;x.fillRect(0,0,W,H);
      pon(n,72,1086,{peso:700,tam:300,lado:'left'});
      pon('días juntos',80,1186,{peso:600,tam:76,lado:'left'});
      pon(desde,80,1270,{tam:38,max:560,lado:'left'});
      pon(C.ella+' y '+C.yo,1000,1270,{peso:700,tam:68,color:'#fff',lado:'right',max:340,letra:mano});
      return done(cv);
    }
    aros(560,true);
    pon(n,540,606,{peso:700,tam:136,color:'#2b0f18',max:228});
    pon(C.ella,245,578,{peso:600,tam:56,max:230});
    pon(C.yo,835,578,{peso:600,tam:56,color:rosa,max:230});
    pon('días juntos',540,1030,{peso:700,tam:84});
    pon(desde,540,1100,{tam:40,color:'#a8a8a8'});
    pon('Nuestro lugar',540,1270,{peso:700,tam:64,letra:mano});
    return done(cv);
  }
  /* «¿Quién es más probable?»: si coinciden, la respuesta va donde se cruzan los aros. */
  async function probable({q,ella,yo}){
    const {cv,x,pon,aros,rosa}=await lienzo(), igual=ella===yo;
    pon('¿Quién es más probable que…',540,130,{tam:42,color:'#a8a8a8'});
    let tam=88, lineas;
    do{tam-=4;x.font=`700 ${tam}px ${cuerpo}`;lineas=wrap(x,'…'+q+'?',920)}while(lineas.length>3&&tam>40);
    lineas.forEach((l,i)=>pon(l,540,230+i*tam*1.12,{peso:700,tam}));
    aros(765,igual);
    pon(C.ella+' dijo',240,igual?779:735,{tam:42,max:230});
    pon(C.yo+' dijo',840,igual?779:735,{tam:42,color:rosa,max:230});
    if(igual)pon(ella,540,794,{peso:700,tam:84,color:'#2b0f18',max:228});
    else{pon(ella,240,815,{peso:700,tam:72,max:230});pon(yo,840,815,{peso:700,tam:72,color:rosa,max:230})}
    pon(igual?'¡Coincidimos!':'No coincidimos',540,1155,{peso:700,tam:64});
    pon('Nuestro lugar',540,1285,{peso:700,tam:64,letra:mano});
    return done(cv);
  }
  const b64=blob=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.readAsDataURL(blob)});
  async function shareBlob(blob,text){
    try{if(window.AndroidApp&&AndroidApp.shareImage){AndroidApp.shareImage(await b64(blob),text||'');return}}catch(e){}
    const f=new File([blob],'nuestro-lugar.jpg',{type:'image/jpeg'});
    try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:text||''});return}}catch(e){if(e&&e.name==='AbortError')return}
    if(window.AndroidApp){alert('Actualiza la app (aviso «Hay una versión nueva») para poder compartir');return}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nuestro-lugar.jpg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  const run=async(btn,fn)=>{const face=Array.from(btn.childNodes);btn.disabled=true;btn.textContent='Compartiendo…';try{await fn()}catch(e){console.error(e)}btn.disabled=false;btn.replaceChildren(...face)};
  window.SHARE={probable,photos,blob:shareBlob,btn:(label,fn)=>{const b=document.createElement('button');b.className='sh-btn';if(label==='📤')buttonIcon(b,'share','Compartir');else b.textContent=label?label.replace(/^📤\s+/u,''):'Compartir';b.onclick=e=>{e.stopPropagation();run(b,fn)};return b}};

  /* contador */
  {const s=document.getElementById('contador');if(s){
    const b=SHARE.btn('Compartir contador',async()=>SHARE.blob(await tiempoJuntos()));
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
    const messages=indexDuoLetters().filter(item=>visible(item.id));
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
