/* ====== Contenido recibido y edición en Configuración ======
   Lo que Jon le deja a Ale (editor) y lo que Ale le deja a Jon (antes «Para Jon») viven en la misma sección.
   Cada quien solo puede abrir/canjear lo suyo; lo del otro se ve con candado (o para configurarlo). */
const DUO=[['vales','vale'],['abrela','carta']];
const PJSEC={};DUO.forEach(([id,k])=>PJSEC[k]=id);
(function(){
  const $=id=>document.getElementById(id), ME=VIEWER(), E=ME==='ella', OTH=E?'yo':'ella';
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  window.DUO_GO=(id,p)=>{
    if(!DUO.some(([section])=>section===id))return GOTO('inicio');
    if(p==='b')return window.CONFIG_GO?.('duo:'+id);
    GOTO(id);
  };
  DUO.forEach(([id,k])=>{const s=$(id);if(!s)return;
    const keep=c=>c.tagName==='H2'||c.classList.contains('sub');
    const a=mk('div','dp-pane dp-a'), b=mk('div','dp-pane dp-b'), sa=mk('div','pj-slot'), sb=mk('div','pj-slot');
    sa.dataset.k=sb.dataset.k=k; sa.dataset.r=ME; sb.dataset.r=OTH;
    const old=[...s.children].filter(c=>!keep(c));
    const lg=mk('div','dp-legacy');lg.hidden=true;lg.style.display='none';lg.append(...old);a.append(lg,sa);
    b.dataset.duoEditor=id;
    b.hidden=true;
    b.append(mk('div','pj-note',E?'Esto es para '+C.yo+': tú se lo dejas y solo él lo puede abrir':'Esto es para '+C.ella+': tú se lo dejas y solo ella lo puede abrir'),sb);
    s.append(a);s.classList.add('duo');s.dataset.pane='a';
    $('configDuo').append(b);
  });
})();

/* ====== Contenido de DUO + cumpleaños de Jon ====== */
let indexDuoLetters=()=>[];
let openedDuoLetters=()=>[];
(function(){
  const $=id=>document.getElementById(id), cs=$('cumpleyo'), cb=$('cyBox'); let box;
  const SLOTS=()=>[...document.querySelectorAll('.pj-slot')];
  const goK=k=>()=>window.DUO_GO&&DUO_GO(PJSEC[k],'a');
  const MAX_DUO=600;
  const S=SHARED('parajon.bin','p','parajon-cache',MAX_DUO,render,{preserve:x=>!['vale','carta','cumpleyo'].includes(x.k)});
  const soyJon=()=>VIEWER()==='yo';
  /* cada registro es para alguien: para:'yo' (Jon) o 'ella' (Ale); los viejos no traen «para» = Jon */
  const P=x=>x.para||'yo', ME=VIEWER, RC=()=>ME()==='yo'?'ella':'yo', NM=w=>w==='yo'?C.yo:C.ella, OTN=()=>NM(RC());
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
    upd(current,{x:1});
  }})}};
  /* vista del receptor: RV = quien recibe; PV = vista previa del creador (sin efectos); estado local separado real/previa */
  let RV=ME_(), PV=false; const rS={}, pvS={}, pvm={};
  function ME_(){return VIEWER()}
  const SN=()=>NM(RV==='yo'?'ella':'yo'), HT=()=>RV==='yo'?'💙':'💗';
  const CX=()=>{const pv=PV||PV_MODE;return{pv,s:PV?pvS:rS,upd:(x,o)=>pv||upd(x,o)}};
  function pjReset(){let ch=false;const now=Date.now(),K={yo:['rpjv','rpjc'],ella:['rpev','rpec']};
    S.all().forEach(x=>{if(x.x)return;const [cv,cc]=K[P(x)].map(CUTOF);
      if(cv&&x.k==='vale'&&x.c&&x.c<=cv){delete x.c;x.u=now;ch=true}
      if(cc&&x.k==='carta'&&x.o&&x.o<=cc){delete x.o;x.u=now;ch=true}});
    if(ch)S.save()}
  window.PJ_GO=(t='carta')=>PJSEC[t]?goK(t)():GOTO('inicio');
  const el=(h)=>{const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild};
  openedDuoLetters=()=>S.all()
    .filter(x=>!x.x&&x.k==='carta'&&NEWER(x,'rpj')&&x.o>CUTOF(P(x)==='ella'?'rpec':'rpjc')&&!cartaSellada(x))
    .map(x=>({id:'abrela',t:x.t,a:x.o,de:P(x)==='ella'?'yo':'ella'}));
  indexDuoLetters=()=>{
    const viewer=VIEWER();
    const out=live('carta',viewer).filter(x=>x.o>CUTOF(viewer==='ella'?'rpec':'rpjc')&&!cartaSellada(x))
      .map(x=>({id:'abrela',t:FILL(x.t),a:x.a}));
    if(viewer==='ella'&&!S.all().some(x=>x.id==='mig-ella-1'||x.k==='carta'&&P(x)==='ella')){
      let read={};
      try{read=JSON.parse(LS.get('abrela-ale-'+RK+(C.rab?'.'+C.rab:''))||'{}')}catch(e){}
      if(!CUTOF('rpec'))WHENS.forEach((x,i)=>{if(read?.[i])out.push({id:'abrela',t:x[2]})});
    }
    return out;
  };
  /* Fotos de la carta: cada una va cifrada en su propio gist, como las de los recuerdos; en la carta («fotos») solo queda su id. */
  const MAX_FOTOS=6, fotosDe=x=>(Array.isArray(x.fotos)?x.fotos:[]).filter(id=>/^[a-f0-9]{20,64}$/i.test(id)).map(id=>({id}));
  const fotosEnCamino=new Map();
  function traerFoto(id){
    if(!fotosEnCamino.has(id))fotosEnCamino.set(id,GG.photoMemo(id).catch(e=>{fotosEnCamino.delete(id);throw e}));
    return fotosEnCamino.get(id);
  }
  const adelantarFotos=x=>fotosDe(x).forEach(f=>traerFoto(f.id).catch(()=>{}));
  function marcoFoto(f){
    const marco=h('figure',{class:'carta-foto'});
    const cargar=async()=>{
      marco.replaceChildren('Cargando foto…');
      try{marco.replaceChildren(h('img',{alt:'Foto de la carta',src:f.src||await traerFoto(f.id)}))}
      catch(e){marco.replaceChildren(h('button',{type:'button',class:'btn small alt',onclick:cargar},'No cargó. Reintentar'))}
    };
    void cargar();
    return marco;
  }
  function camposFotos(x){
    let lista=fotosDe(x), lectura=Promise.resolve(), subiendo=false;
    const tira=h('div',{class:'carta-fotos-tira',role:'group','aria-label':'Fotos de la carta'});
    const archivo=h('input',{type:'file',accept:'image/*',multiple:true,hidden:true,class:'carta-fotos-archivo',onchange:()=>{
      const elegidas=[...archivo.files];archivo.value='';
      lectura=lectura.then(()=>leerElegidas(elegidas));
    }});
    const agregar=h('button',{type:'button',class:'btn small alt',onclick:()=>archivo.click()},'Agregar fotos');
    const nodo=h('div',{class:'carta-fotos',hidden:!GG.on},tira,agregar,archivo);
    async function leerElegidas(elegidas){
      let malas=0;
      for(const file of elegidas){
        if(lista.length>=MAX_FOTOS){appToast(`Caben hasta ${MAX_FOTOS} fotos por carta.`);break}
        try{const blob=await GG.shrink(file);lista.push({blob,src:URL.createObjectURL(blob)})}catch(e){malas++}
        pinta();
      }
      if(malas)appToast('No se pudo leer alguna foto. Prueba con otra.');
    }
    function pinta(){
      tira.hidden=!lista.length;
      agregar.hidden=lista.length>=MAX_FOTOS;
      tira.replaceChildren(...lista.map((f,i)=>{
        f.mini??=marcoFoto(f);
        return h('div',null,f.mini,h('button',{type:'button',class:'carta-foto-quitar','aria-label':'Quitar foto '+(i+1),html:icoSVG('x',16),
          onclick:()=>{if(subiendo)return;lista=lista.filter(y=>y!==f);pinta()}}));
      }));
    }
    // Las fotos se suben antes de guardar la carta: si algo falla, no se guarda a medias y lo ya subido no se repite.
    async function subir(boton){
      if(subiendo)return false;
      subiendo=true;
      const texto=boton.textContent;
      boton.disabled=agregar.disabled=true;
      try{
        await lectura;
        const faltan=lista.filter(f=>!f.id);
        for(const [i,f] of faltan.entries()){
          boton.textContent=`Subiendo foto ${i+1} de ${faltan.length}…`;
          let cifrada;
          f.id=await GG.newPhoto(f.blob,f.blob.size,bytes=>{cifrada=bytes});
          if(cifrada)void fotosSinRed.save('m:'+f.id,cifrada);
        }
        return true;
      }catch(e){
        appToast('No se pudieron subir las fotos. Tu carta sigue aquí: revisa el internet y vuelve a guardar.',4500);
        return false;
      }finally{subiendo=false;boton.disabled=agregar.disabled=false;boton.textContent=texto}
    }
    pinta();
    return {nodo,subir,lista:()=>lista,ids:()=>lista.map(f=>f.id),vaciar(){lista=[];pinta()}};
  }
  const paper=(t,fotos=[])=>{const papel=el(`<div class="paper">${FILL(t).split(/\n\s*\n/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('')}<p class="sign">— ${esc(SN())} ${HT()}</p></div>`);papel.querySelector('.sign').before(...fotos.map(marcoFoto));return papel};
  /* la campana solo avisa lo NUEVO de cada tipo (desde la última vez que viste esa sección), no todo lo que sigue sin abrir */
  const PJK=['carta','vale'];
  const seenK=k=>'pjv-'+k+'-'+ME(), getSeen=k=>{let v=0;try{v=+localStorage.getItem(seenK(k))||0;if(!v){v=Date.now();if(!PV_MODE)localStorage.setItem(seenK(k),String(v))}}catch(e){}return v};
  const markK=k=>{if(PV_MODE)return;try{localStorage.setItem(seenK(k),String(Date.now()))}catch(e){}pending()};
  PJK.forEach(k=>{getSeen(k); /* la marca se crea al abrir la app: lo que llegue después sí avisa, aunque sea el primero de su tipo */
    const sec=$(PJSEC[k]);if(!sec||!window.IntersectionObserver)return;let t=0;
    new IntersectionObserver(es=>es.forEach(e=>{clearTimeout(t);const seen=e.isIntersecting&&(e.intersectionRatio>=.3||e.intersectionRect.height>=innerHeight*.5);
      if(seen&&!document.body.classList.contains('locked'))t=setTimeout(()=>{if((sec.dataset.pane||'a')==='a')markK(k)},1500)}),{threshold:[0,.3,.6]}).observe(sec)});
  function pending(){
    const me=ME(),sn=OTN(),go=k=>()=>{markK(k);goK(k)()};
    const c=live('carta',me).filter(x=>!x.o&&!sorpresaPendiente(x)&&Math.max(x.a||0,x.u||0)>getSeen('carta')).length;
    const v=live('vale',me).filter(x=>!x.c&&Math.max(x.a||0,x.u||0)>getSeen('vale')).length;
    PEND.set('pj-carta',{n:c,t:c===1?'📬 '+sn+' te dejó una carta nueva':'📬 '+sn+' te dejó '+c+' cartas nuevas',go:go('carta'),del:()=>markK('carta')});
    PEND.set('pj-vale',{n:v,t:v===1?'🎟️ '+sn+' te regaló un vale nuevo':'🎟️ '+sn+' te regaló '+v+' vales nuevos',go:go('vale'),del:()=>markK('vale')});
  }
  const OPEN={}, SCP={};
  function scUpd(sc){sc.classList.toggle('more',sc.scrollHeight-sc.scrollTop-sc.clientHeight>6)}
  const slotObservers=new WeakMap();
  function observeSlot(callback){
    const observer=new ResizeObserver(callback);
    slotObservers.get(box).push(observer);
    return observer;
  }
  function scrollBox(node,cls){
    const sc=document.createElement('div');sc.className='pj-sc'+(cls?' '+cls:'');sc.append(node);
    sc.addEventListener('scroll',()=>scUpd(sc),{passive:true});
    const observer=observeSlot(()=>{if(sc.clientHeight)scUpd(sc)});
    observer.observe(sc);
    observer.observe(node);
    return sc;
  }
  function fold(f,btnTxt){
    const k=box.dataset.k||'x', w=document.createElement('div');w.className='pj-fw'+(OPEN[k]?' open':'');
    const o=document.createElement('button');o.type='button';o.className='pj-open principal';o.textContent=String(btnTxt).replace(/^[^\p{L}\p{N}]+/u,'');
    const x=document.createElement('button');x.type='button';x.className='pj-x';x.textContent='Cerrar';
    o.onclick=()=>{OPEN[k]=true;w.classList.add('open');const i=f.querySelector('input:not([type=hidden]),textarea,select');if(i)try{i.focus()}catch(e){}};
    x.onclick=()=>{OPEN[k]=false;w.classList.remove('open')};
    f.append(x);w.append(o,f);return w;
  }
  /* Hacerla especial: color, animación y una muestra que se puede tocar para ver cómo se abre. */
  function camposEspecial(x,clave){
    const fotos=camposFotos(x);
    const sel=(name,txt,ops,valor)=>{
      const s=h('select',{class:'pq-in',name,id:'esp-'+name+'-'+clave},Object.entries(ops).map(([v,t])=>h('option',{value:v},t)));
      s.value=valor;s.dataset.k=s.id;
      return [h('label',{class:'pj-dl',for:s.id},txt),s];
    };
    const tema=temaCarta(x);
    const color=sel('color','Hacerla especial (color)',{'':tema?`Automática (${tema==='navidad'?'Navidad':'Año Nuevo'})`:'No, carta normal',...FIESTA_COLORES},x.esp?.c||'');
    const anim=sel('anim','Al abrirla',FIESTA_ANIMACIONES,x.esp?.a||'corazones');
    const muestra=h('button',{type:'button',onclick:()=>{
      const carta=actual(), estilo=estiloCarta(carta);
      if(estilo)CARTA_FIESTA.abrir({...estilo,para:OTN()},anioCarta(carta),()=>{
        const antes=RV;RV=RC(); // firma quien la escribe
        try{return paper(carta.t||'Aquí irá tu carta.',fotos.lista())}finally{RV=antes}
      });
    }});
    // Foto de la carta de Nochebuena: va dentro de la carta, cifrada con ella.
    let foto=x.esp?.foto||'';
    const vistaFoto=h('img',{alt:'Foto de la carta',class:'carta-esp-foto'});
    const archivo=h('input',{type:'file',accept:'image/*',class:'pq-in',id:'esp-foto-'+clave,onchange:async()=>{
      const elegida=archivo.files[0];
      if(!elegida)return;
      try{
        const jpeg=await jpegFoto(elegida,1000);
        foto=await new Promise((ok,mal)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=mal;r.readAsDataURL(jpeg)});
      }catch(e){appToast('No se pudo leer esa foto. Prueba con otra.')}
      archivo.value='';pinta();
    }});
    const campoFoto=h('div',null,h('label',{class:'pj-dl',for:archivo.id},'Foto de la carta (si no eliges, sale la de portada)'),vistaFoto,archivo);
    const nodo=h('fieldset',{class:'carta-esp',onchange:()=>pinta()},campoFoto,color,anim,muestra);
    const resumen=h('span',{class:'romance-previa'});
    const plegable=h('details',{class:'romance-plegable carta-opciones'},h('summary',null,'Opciones especiales',resumen),nodo);
    const conFoto=()=>esNochebuena({w:nodo.form?.elements.w?.value});
    const leer=()=>{
      const esp={...(color[1].value?{c:color[1].value,a:anim[1].value}:{}),...(foto&&conFoto()?{foto}:{})};
      return Object.keys(esp).length?esp:null;
    };
    const actual=()=>{const de=k=>nodo.form?.elements[k]?.value.trim()||'';return {w:de('w'),t:de('t'),f:de('f'),esp:leer()}};
    function pinta(){
      const estilo=estiloCarta(actual());
      if(!nodo.form?.elements.w?.value)foto=''; // el formulario se vació al guardar
      campoFoto.hidden=!conFoto();
      vistaFoto.hidden=!foto;
      if(foto)vistaFoto.src=foto;
      anim.forEach(e=>{e.hidden=!color[1].value});
      resumen.textContent=[FIESTA_COLORES[color[1].value],foto&&conFoto()&&'Con foto'].filter(Boolean).join(', ');
      muestra.hidden=!estilo;
      muestra.className='when'+claseFiesta(estilo);
      muestra.replaceChildren(h('div',{class:'when-t'},'Ver cómo se abre'));
    }
    return {nodo,plegable,leer,pinta,fotos};
  }
  function form(fields,btnTxt,onSave,always,especial){
    const f=document.createElement('form'); f.className='di-add card pj-f'; f.autocomplete='off';
    fields.forEach(([k,ph,type,max])=>{const i=document.createElement(type==='ta'?'textarea':'input');i.className='pq-in';i.name=k;i.placeholder=ph;i.maxLength=max||200;if(type==='ta')i.rows=3;if(type==='date')i.type='date';if(type==='date'||especial){i.title=ph;i.placeholder='';i.id='pj-nueva-'+k;f.append(h('label',{class:'pj-dl',for:i.id},ph))}f.append(i)});
    const b=document.createElement('button');b.className='btn small';b.textContent=btnTxt.replace(/^[^\p{L}\p{N}]+/u,'');if(especial){f.elements.t.after(especial.fotos.nodo);f.append(especial.plegable);f.addEventListener('input',especial.pinta);especial.pinta()}f.append(especial?h('div',{class:'ventana-pie'},b):b);
    f.onsubmit=async e=>{e.preventDefault();if(PV_MODE)return;if(especial&&!await especial.fotos.subir(b))return;const v={};fields.forEach(([k])=>v[k]=f.elements[k].value.trim());if(!v[fields[0][0]])return f.elements[fields[0][0]].focus();if(especial){v.esp=especial.leer();v.fotos=especial.fotos.ids()}f.reset();especial?.fotos.vaciar();especial?.pinta();f.querySelectorAll('input,textarea,select').forEach(i=>{i.dataset.fresh=1});onSave(v);burst(10)};
    return always?f:fold(f,btnTxt);
  }
  /* ---- Editar lo que le dejaste al otro (solo quien lo creó; no aparece en la vista previa) ----
     Si cambia el texto (txt) se resetea el estado de abierta/canjeada y se avisa; cambios menores (emoji) no. */
  let editing=null;
  const nz=v=>String(v==null?'':v).trim();
  const separarVersiones=t=>t.split(/^[^\S\r\n]*---[^\S\r\n]*$/m).map(nz).filter(Boolean);
  const tituloVersiones='Otras versiones (se muestran al volver a abrirla; separa cada una con una línea ---)';
  const textoVersiones=x=>Array.isArray(x.v)?x.v.join('\n---\n'):'';
  const EDS={
    carta:{f:[['w','Ábrela cuando…','in',80],['t','La carta','ta',15000],['f','Fecha para abrirla (opcional)','date']],req:['w','t'],txt:['w','t'],reset:{o:0},st:x=>x.o,nt:'Ya la abrió; si la cambias le aparece como nueva',av:x=>`✏️ ${C.ella} cambió una carta «Ábrela cuando ${x.w}»`},
    vale:{f:[['t','Vale por…','in',80],['d','Detalle (opcional)','in',120],['e','Emoji (opcional)','in',4]],req:['t'],txt:['t','d'],reset:{c:0},st:x=>x.c,nt:'Ya lo canjeó; si lo cambias le aparece como nuevo',av:x=>`✏️ ${C.ella} cambió un vale: ${x.t}`,def:{e:'🎟️'}}
  };
  // fin() quita el formulario: cierra la ventana (cartas) o vuelve a pintar la lista (vales).
  function formEditar(x,sp,fin){
    const f=document.createElement('form');f.className='pj-ed';f.autocomplete='off';
    if(sp.st&&sp.st(x))f.append(el(`<div class="pj-note">${esc(sp.nt)}</div>`));
    sp.f.forEach(([k,ph,type,max])=>{const i=document.createElement(type==='ta'?'textarea':'input');i.className='pq-in';i.name=k;i.placeholder=''+ph;i.maxLength=max||200;
      if(type==='ta')i.rows=k==='t'&&max>1000?7:4;
      if(type==='date')i.type='date';
      if(type==='date'||x.k==='carta'){i.title=ph;i.placeholder='';i.id='pj-'+k+'-'+x.id;f.append(h('label',{class:'pj-dl',for:i.id},ph))}
      i.value=x[k]||'';f.append(i)});
    const especial=x.k==='carta'?camposEspecial(x,x.id):null;
    if(x.k==='carta'){
      f.elements.t.after(especial.fotos.nodo);f.append(especial.plegable);f.addEventListener('input',especial.pinta);especial.pinta();
      const campo=h('textarea',{class:'pq-in',name:'v',rows:'5',id:'pj-versiones-'+x.id});
      campo.value=textoVersiones(x);
      especial.nodo.append(h('label',{class:'pj-dl',for:campo.id},tituloVersiones),campo);
    }
    const bs=document.createElement('div');bs.className='pj-ed-b';
    const ok=document.createElement('button');ok.className='btn small';ok.textContent='Guardar cambios';
    const no=document.createElement('button');no.type='button';no.className='ds-b pj-ed-c';no.textContent='Cancelar';
    bs.append(ok,no);f.append(bs);
    let cancelada=false;
    no.onclick=()=>{cancelada=true;fin()};
    f.onsubmit=async e=>{e.preventDefault();if(PV_MODE)return;
      if(especial&&(!await especial.fotos.subir(ok)||cancelada))return;
      const v={};sp.f.forEach(([k])=>v[k]=nz(f.elements[k].value));
      const miss=sp.req.find(k=>!v[k]);if(miss)return f.elements[miss].focus();
      if(sp.def)Object.keys(sp.def).forEach(k=>{if(!v[k])v[k]=sp.def[k]});
      const fotos=especial?especial.fotos.ids():[], antes=fotosDe(x).map(f=>f.id), cambioFotos=fotos.join()!==antes.join();
      // Una foto nueva cuenta como cambio de la carta: vuelve a aparecer sin abrir.
      const txtCh=sp.txt.some(k=>nz(x[k])!==v[k])||fotos.some(id=>!antes.includes(id)),any=sp.f.some(([k])=>nz(x[k])!==nz(v[k]));
      const versiones=f.elements.v&&separarVersiones(f.elements.v.value);
      const cambioVersiones=versiones&&versiones.join('\n---\n')!==textoVersiones(x);
      const esp=especial&&especial.leer(), cambioEsp=especial&&JSON.stringify(esp)!==JSON.stringify(x.esp||null);
      if(f.isConnected)fin(); // mientras subían las fotos pudo abrirse otra carta
      if(!any&&!cambioVersiones&&!cambioEsp&&!cambioFotos)return;
      // Pudo sincronizarse mientras se editaba: se guarda sobre lo que hay ahora.
      const actual=live(x.k,P(x)).find(y=>y.id===x.id);
      if(!actual)return appToast('Eso ya se borró.');
      if(cambioVersiones)v.v=versiones;
      if(cambioEsp)v.esp=esp;
      if(cambioFotos)v.fotos=fotos;
      upd(actual,txtCh&&sp.reset?Object.assign(v,sp.reset):v);
      if(txtCh&&sp.av&&!(soyJon()&&esNochebuena(actual)))avisar(sp.av(actual),'parajon');
      burst(10);render()};
    return f;
  }
  function listAle(items,fmt,sp){
    const l=document.createElement('div');l.className='pj-l';
    if(!items.length){l.append(contentEmpty('Todavía no hay nada aquí'));return l}
    const wr=document.createElement('div');
    wr.append(el(`<div class="pj-lh">Lo que le dejaste a ${esc(OTN())} (${items.length})</div>`));
    const sc=scrollBox(l);
    items.slice().reverse().forEach(x=>{
      if(sp&&!PV_MODE&&editing===x.id){l.append(h('div',{class:'ds-i open pj-edrow'},formEditar(x,sp,()=>{editing=null;render()})));return}
      const r=el(`<div class="ds-i"><div class="ds-t">${fmt(x)}</div><div class="ds-f"><span>${fmtDia(x.a)}</span></div></div>`);
      if(sp&&!PV_MODE){const g=document.createElement('button');g.type='button';g.className='ds-b ed';g.textContent='Editar';g.setAttribute('aria-label','Editar');g.onclick=()=>{if(x.k==='carta')return editarCarta(x);editing=x.id;render()};r.querySelector('.ds-f').append(g)}
      const d=document.createElement('button');d.className='ds-b';buttonIcon(d,'trash','Borrar');del(d,x);r.querySelector('.ds-f').append(d);
      r.onclick=e=>{if(e.target.closest('.ds-b'))return;r.classList.toggle('open');scUpd(sc)};l.append(r)});
    wr.append(sc);return wr;
  }
  function keepVals(){const m={};[...SLOTS(),cb].forEach(r=>r.querySelectorAll('input,textarea,select').forEach(i=>{if(i.value)m[i.dataset.k||i.placeholder]=i.value}));return m}
  function putVals(m){[...SLOTS(),cb].forEach(r=>r.querySelectorAll('input,textarea,select').forEach(i=>{const k=i.dataset.k||i.placeholder;if(m[k]==null||i.dataset.fresh)return;i.value=m[k];if(i.dataset.k)i.dispatchEvent(new Event('change',{bubbles:true}))}))}
  function modeBar(k){const d=el(`<div class="pj-mode"><button class="${pvm[k]?'':'cur'}">Editar</button><button class="${pvm[k]?'cur':''}">Ver como lo ve ${esc(OTN())}</button></div>`),b=d.querySelectorAll('button');
    b[0].onclick=()=>{pvm[k]=false;render()};b[1].onclick=()=>{pvm[k]=true;render()};return d}
  const mountedSlots=new WeakSet();
  function renderSlot(sl){
    const k=sl.dataset.k, mine=!sl.closest('[data-duo-editor]'), r=mine?ME():RC(),s=sl.closest('section');
    sl.dataset.r=r;
    if(mine&&!mountedSlots.has(sl))return;
    slotObservers.get(sl)?.forEach(observer=>observer.disconnect());
    slotObservers.set(sl,[]);
    box=sl; SCP[k+r]=[...sl.querySelectorAll('.pj-sc')].map(e=>e.scrollTop); sl.innerHTML='';
    const legacy=mine?s.querySelector('.dp-legacy'):null;
    if(legacy&&r==='ella'){
      const respaldo=!live(k,r).length&&k==='carta'&&C.abrela?.length;
      legacy.hidden=!respaldo;
      legacy.style.display=respaldo?'':'none';
      if(respaldo)return;
    }
    try{if(mine){RV=ME();PV=false;JON[k]()}else{box.append(modeBar(k));if(pvm[k]){RV=RC();PV=true;box.append(el(`<div class="pj-note">Vista previa: así lo ve ${esc(OTN())}. Nada de lo que hagas aquí cuenta ni se le avisa.</div>`));try{JON[k]()}finally{PV=false;RV=ME()}}else ALE[k]()}}catch(e){console.error(e)}
    const sv=SCP[k+r]||[];sl.querySelectorAll('.pj-sc').forEach((e,i)=>{if(sv[i]){e.scrollTop=sv[i];scUpd(e)}});
  }
  let rend=false;
  // Al cambiar el día se abren solas las cartas con fecha.
  let diaCartas=DK(MXD());
  everyVis(()=>{const d=DK(MXD());if(d!==diaCartas){diaCartas=d;render()}},60e3);
  function render(){
    if(rend)return; rend=true; try{
    try{pjReset()}catch(e){}
    const kv=keepVals();
    pending(); cumple();
    SLOTS().forEach(renderSlot);
    putVals(kv);
    window.dispatchEvent(new Event('cartas-abiertas'));
    }finally{rend=false}
  }
  function cartasLegado(){
    return (C.abrela||[]).filter(x=>nz(x?.texto))
      .map(x=>({k:'carta',para:'ella',w:x.cuando||'',t:x.texto,o:Date.now()}));
  }
  const claveCuando=w=>normalizarCuando(w)||nz(w);
  const claveTexto=t=>nz(t).toLowerCase().replace(/\s+/g,' ');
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
      if(titulo)error('el texto va debajo del encabezado.');
      if(encabezado.toLowerCase()==='vales'){
        cuerpo.forEach((renglon,i)=>{
          const texto=renglon.trim(), n=linea+i+1;
          if(!texto)return;
          const [e,resto]=separarEmoji(texto,EDS.vale.def.e);
          const corte=resto.indexOf('|');
          const titulo=(corte<0?resto:resto.slice(0,corte)).trim();
          const d=corte<0?'':resto.slice(corte+1).trim();
          if(!titulo)error('escribe el texto del vale.',n);
          limite(titulo,80,'El vale',n);
          limite(d,120,'El detalle',n);
          items.push({k:'vale',e,t:titulo,d});
        });
        return;
      }
      const abrela=encabezado.match(/^abrela\s+(.+)$/i);
      if(!abrela)error('encabezado desconocido: ['+encabezado+'].');
      {
        const cuando=abrela[1].trim();
        const w=cuando.replace(/^[^\p{L}\p{N}¿¡]+/u,'').trim();
        const versiones=separarVersiones(t);
        if(!versiones.length)return;
        if(!w)error('escribe cuándo se abre la carta.');
        const [maxCuando,maxTexto]=EDS.carta.f.map(campo=>campo[3]);
        limite(w,maxCuando,'el campo «cuándo»');
        versiones.forEach((v,i)=>limite(v,maxTexto,i?`la versión ${i} de «${w}»`:`el texto principal de «${w}»`));
        const [principal,...v]=versiones;
        const clave=claveCuando(w);
        if(claves.has(clave))error('ya incluiste esta carta de Ábrela.');
        claves.add(clave);
        items.push({k:'carta',w,t:principal,...(v.length?{v}:{})});
      }
    }
    texto.split(/\r\n?|\n/).forEach((linea,i)=>{
      const partes=linea.trim().match(/^\[([^\]]*)\](.*)$/);
      if(partes&&/^(abrela\s+.+|vales)$/i.test(partes[1].trim())){
        revisar();
        bloque={encabezado:partes[1].trim(),titulo:partes[2].trim(),linea:i+1,cuerpo:[]};
      }else if(bloque)bloque.cuerpo.push(linea);
      else if(linea.trim())throw new Error(`Línea ${i+1}: empieza con un encabezado del importador.`);
    });
    revisar();
    return items;
  }
  function planImportacion(items){
    const cartas=items.filter(x=>x.k==='carta'), vales=items.filter(x=>x.k==='vale');
    const actuales=live('carta','ella'), existen=S.all().some(x=>x.k==='carta'&&P(x)==='ella');
    const base=existen||!cartas.length?actuales:cartasLegado();
    const nuevas=base.filter(x=>!x.id), cambios=[], resumen=[];
    let agregadas=0, actualizadas=0, agregados=0, aviso=false;
    for(const {w,t,v} of cartas){
      const actual=base.find(x=>claveCuando(x.w)===claveCuando(w));
      if(!actual){
        nuevas.push({k:'carta',w,t,...(v?{v}:{})});agregadas++;aviso=true;
        continue;
      }
      const distinto=nz(actual.t)!==t;
      const versiones=v&&JSON.stringify(actual.v||[])!==JSON.stringify(v);
      if(!distinto&&!versiones)continue;
      const datos={t,...(distinto?{o:0}:{}),...(v?{v}:{})};
      if(actual.id)cambios.push([actual,datos]);else Object.assign(actual,datos);
      actualizadas++;aviso||=distinto;
    }
    const claves=new Set(live('vale','ella').map(x=>claveTexto(x.t)));
    for(const vale of vales){
      const clave=claveTexto(vale.t);
      if(claves.has(clave))continue;
      claves.add(clave);nuevas.push(vale);agregados++;aviso=true;
    }
    if(cartas.length)resumen.push(`Ábrela cuando… · ${agregadas} nuevas, ${actualizadas} actualizadas`);
    if(vales.length)resumen.push(`Vales · ${agregados} nuevos`);
    const activos=S.all().filter(x=>['carta','vale','cumpleyo'].includes(x.k)).length;
    const sobran=nuevas.length-Math.max(0,MAX_DUO-20-activos);
    if(sobran>0)throw new Error(`El lote rebasa el límite de ${MAX_DUO} registros compartidos de DUO. ${sobran===1?'Sobra 1 registro nuevo':`Sobran ${sobran} registros nuevos`}.`);
    return {nuevas,cambios,resumen,aviso,soloCartas:!vales.length};
  }
  let ventanaImportar;
  function importarCartas(){
    if(ventanaImportar){ventanaImportar.showModal();return}
    const entrada=h('textarea',{class:'pq-in',rows:7,placeholder:'Pega aquí el contenido','aria-label':'Texto para importar cartas y listas'});
    const revisar=h('button',{type:'submit',class:'btn small'},'Revisar');
    const estado=h('div',{class:'kb-st',role:'status'});
    const f=h('form',{class:'di-add card pj-f pj-import'},
      h('p',{class:'pj-note'},'Escribe el texto debajo de [abrela 💧 necesites una pausa]. Separa las versiones con una línea que solo diga ---. En [vales], pon un vale por línea. Formato del vale: 🎟️ Texto | detalle opcional. Los emojis son opcionales.'),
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
            ventanaImportar.close();
            if(lote.nuevas.length)add(...lote.nuevas);
            else S.save();
            if(lote.aviso)avisar(`💌 ${C.yo} te dejó ${lote.soloCartas?'cartas nuevas':'vales nuevos'}`,'parajon','ella');
            appToast(lote.soloCartas?'Cartas importadas.':'Contenido importado.');
          }catch(error){appToast(error.message)}
        },resumen);
      }catch(error){estado.textContent=error.message}
      finally{revisar.disabled=false}
    };
    ventanaImportar=crearVentana('cartasImportar');
    ponerFormulario(ventanaImportar,'Importar cartas',f);
    ventanaImportar.showModal();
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
          add(...legado,...lote.map(({w,abre,textos:[t,...v]})=>({k:'carta',para:'ella',w,t,v,...(abre?{f:proximaApertura(abre)}:{})})));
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
  const botonVentana=(texto,abrir,principal)=>h('div',{class:'pj-fw'},h('button',{type:'button',class:'pj-open'+(principal?' principal':''),onclick:abrir},texto));
  const ALE={
    carta(){box.append(el(`<div class="pj-note">Cartas para que ${esc(OTN())} las abra cuando las necesite</div>`));
      if(soyJon()&&!PV_MODE){botonesBiblioteca();box.append(botonVentana('Importar cartas',importarCartas));
        const hoy=DK(MXD());
        if(/^12-(1\d|2[0-4])$/.test(hoy.slice(5))&&!live('carta','ella').some(x=>esNochebuena(x)&&!cartaArchivada(x)))
          box.append(botonVentana('Carta de Nochebuena, ya escrita',()=>escribirCarta({w:'sea Nochebuena',t:borradorNochebuena(),f:hoy.slice(0,5)+'12-24'})))}
      box.append(botonVentana('Escribir una carta',escribirCarta,true),
      listAle(live('carta',RC()),x=>'Ábrela cuando '+esc(x.w)+(fechaValida(x.f)&&!x.o?` <small class="gift-unopened">Se abre el ${fechaCarta(x.f)}</small>`:'')+(x.o?` <b style="color:var(--exito-texto)">la abrió el ${fmtDia(x.o)}</b>`:unopened),EDS.carta))},
    vale(){box.append(el(`<div class="pj-note">Vales que ${esc(OTN())} puede canjear cuando quiera</div>`),
      form([['t','Vale por… (ej. un masaje)','in',80],['d','Detalle (opcional)','in',120],['e','Emoji (opcional)','in',4]],'🎟️ Regalar vale',v=>{add({k:'vale',t:v.t,d:v.d,e:v.e||'🎟️'});avisar(`🎟️ ${C.ella} te regaló un vale: ${v.t}`,'parajon')}),
      listAle(live('vale',RC()),x=>'<span class="c-ico">'+iconoVale(x.e,x.t,18)+'</span> Vale por: '+esc(x.t)+(x.c?` <b style="color:var(--exito-texto)">✓ canjeado el ${fmtDia(x.c)}</b>`:unused),EDS.vale))}
  };
  const scr=(g,n)=>n>4?scrollBox(g,'rv'):g;
  const empty=(t,icon)=>{
    const d=contentEmpty(t,{icon});
    if(!PV&&box.closest('.dp-a'))d.append(giftAction(box.closest('section').id));
    return d;
  };
  function giftAction(id){
    return h('button',{type:'button',class:'btn small alt duo-empty-action',onclick:()=>DUO_GO(id,'b')},'Dejarle algo a '+OTN());
  }
  function crearVentana(id){
    const d=h('dialog',{id,class:'carta-ventana','aria-labelledby':id+'Titulo',onclick:e=>{if(e.target===d)d.close()}});
    document.body.append(d);
    NAV_HISTORY.watchDialog(d);
    return d;
  }
  const botonCerrar=d=>botonX(()=>d.close());
  const ventanaCarta=crearVentana('cartaVentana');
  function abrirVentanaCarta(titulo,papel){
    if(ventanaCarta.open)return;
    const hoja=h('div',{class:'carta-hoja',tabindex:-1},papel);
    hoja.firstElementChild.prepend(h('h2',{id:'cartaVentanaTitulo'},titulo));
    ventanaCarta.replaceChildren(hoja,botonCerrar(ventanaCarta));
    ventanaCarta.showModal();
    hoja.focus({preventScroll:true});hoja.scrollTop=0;
  }
  function ponerFormulario(d,titulo,f){
    d.replaceChildren(h('div',{class:'carta-hoja carta-form'},h('h2',{id:d.id+'Titulo'},titulo),f),botonCerrar(d));
  }
  // Si se cierra sin guardar ni cancelar, los cambios siguen ahí al volver a tocar Editar.
  let ventanaEditar, editada='';
  function editarCarta(x){
    ventanaEditar??=crearVentana('cartaEditar');
    if(ventanaEditar.open)return;
    if(editada!==x.id+':'+x.u){
      editada=x.id+':'+x.u;
      ponerFormulario(ventanaEditar,'Editar la carta',formEditar(x,EDS.carta,()=>{editada='';ventanaEditar.close()}));
    }
    ventanaEditar.showModal();
  }
  // La ventana se conserva: si se cierra sin guardar, lo escrito sigue ahí al volver a abrirla.
  let ventanaNueva;
  function escribirCarta(lista){
    if(!ventanaNueva){
      const f=form([['w','Ábrela cuando… (ej. estés triste)','in',80],['t','Escribe la carta','ta',15000],['f','Se abre el (opcional)','date']],'📬 Guardar carta',v=>{
        if(!v.t)return;
        ventanaNueva.close();
        add({k:'carta',w:v.w,t:v.t,...(fechaValida(v.f)?{f:v.f}:{}),...(v.esp?{esp:v.esp}:{}),...(v.fotos.length?{fotos:v.fotos}:{})});
        // La de Nochebuena se abre sola al entrar: su aviso invita sin decir que es una carta.
        if(soyJon()&&esNochebuena(v))avisar(`🎁 ${C.ella}, tienes un regalo de Nochebuena. Entra a abrirlo, ${C.yo} te está esperando`,'parajon','ella');
        else avisar(`📬 ${C.ella} te dejó una carta: «Ábrela cuando ${v.w}»`,'parajon');
      },true,camposEspecial({},'nueva'));
      f.elements.w.required=f.elements.t.required=true;
      f.elements.t.rows=6;
      ventanaNueva=crearVentana('cartaNueva');
      ponerFormulario(ventanaNueva,'Escribir una carta',f);
    }
    const campos=ventanaNueva.querySelector('form').elements;
    if(lista?.w&&campos.w.value!==lista.w&&(!campos.t.value||confirm('¿Cambiar lo que tenías escrito por la carta de Nochebuena?'))){
      for(const k of ['w','t','f'])campos[k].value=lista[k];
      campos.t.rows=14;
      campos.t.dispatchEvent(new Event('input',{bubbles:true}));
    }
    if(!ventanaNueva.open)ventanaNueva.showModal();
    if(!lista?.w)campos.w.focus();
  }
  function abrirCartaDuo(cx,x,titulo,textoInicial){
    const primera=!x.o;
    if(!cx.pv){
      if(primera){cx.upd(x,{o:Date.now()});burst(14)}
      cartaLeida(PJSEC[x.k],x.id,primera,titulo,textoInicial);
    }
    render();
  }
  function abrirRecibida(x,cx,lector){
    const {pv,s}=cx, fiesta=estiloCarta(x);
    adelantarFotos(x);
    const extras=Array.isArray(x.v)?x.v:P(x)==='ella'&&!esNochebuena(x)?extrasBiblioteca(x):[];
    const versiones=[...new Set([x.t,...extras.filter(t=>typeof t==='string'&&nz(t))])];
    s.girosCartas??=new Map();
    const titulo=`Ábrela cuando ${x.w}`;
    const leer=actual=>{
      const t=girarCarta(x.id,lector,versiones,s.girosCartas,{pv,primera:!actual.o});
      abrirCartaDuo(cx,actual,titulo,nombre=>`📬 ${nombre} abrió tu carta «${titulo}»`);
      return t;
    };
    const papel=()=>{
      const actual=live('carta',lector).find(y=>y.id===x.id)||x, t=leer(actual), antes=RV;
      RV=lector; // la firma es de quien la escribió
      try{return paper(t,fotosDe(actual))}finally{RV=antes}
    };
    if(fiesta)CARTA_FIESTA.abrir({...fiesta,para:NM(lector)},anioCarta(x),papel);
    else abrirVentanaCarta(titulo,papel());
  }
  // La sorpresa de Nochebuena (43-nochebuena.js) abre la última carta con ese título.
  window.CARTA_NOCHEBUENA=()=>{
    const x=live('carta','ella').filter(x=>esNochebuena(x)&&!cartaSellada(x)).pop();
    return x&&{vista:!!x.o,abrir:()=>abrirRecibida(x,CX(),'ella')};
  };
  // Ese día no se asoma en la lista ni en la campana antes de que salga sola.
  function sorpresaPendiente(x){return ME()==='ella'&&!PV_MODE&&!x.o&&esNochebuena(x)&&DK(MXD()).slice(5)==='12-24'}
  const JON={
    carta(){const cx=CX(), {pv,s}=cx, lector=RV;const L=live('carta',lector).filter(x=>!sorpresaPendiente(x)); if(!L.length){box.append(empty('Aquí aparecerán las cartas que te deje '+SN()));return}
      const g=document.createElement('div');g.className='whens';
      const archivo=h('div',{class:'whens'});
      const hoy=DK(MXD());
      L.forEach(x=>{
        // Una carta con fecha queda sellada hasta ese día (hora de México). Quien la escribió sí puede verla en la vista previa.
        const fiesta=estiloCarta(x);
        if(!pv&&cartaSellada(x,hoy)){
          const dias=Math.round((Date.parse(x.f)-Date.parse(hoy))/864e5);
          const b=el(`<button type="button" class="when sellada${claseFiesta(fiesta)}" aria-disabled="true"><span class="sello">${icoSVG('candado',18)}</span><div class="when-t">${esc(motivoCarta(x))}</div><small>Se abre el ${fechaCarta(x.f)}</small><small class="faltan">${dias===1?'Falta 1 día':'Faltan '+dias+' días'}</small></button>`);
          b.onclick=()=>appToast('Todavía no se puede abrir: espera al '+fechaCarta(x.f)+'.',2600,'candado');
          g.append(b);return;
        }
        if(!pv)adelantarFotos(x);
        // Se releen seguido: no se marcan como abiertas. La fecha «o» y el aviso al otro se conservan.
        const b=el(`<button class="when${claseFiesta(fiesta)}"><span class="sello">${icoSVG('cartas',18)}</span><div class="when-t">${esc(motivoCarta(x))}</div>${cartaArchivada(x)?`<small>Se abrió el ${fdate(DK(MXD(x.o)))}</small>`:''}</button>`);
        b.onclick=()=>abrirRecibida(x,cx,lector);(cartaArchivada(x)?archivo:g).append(b)});
      const n=g.childElementCount, guardadas=archivo.childElementCount;
      if(n)box.append(scr(g,n));
      if(guardadas)box.append(h('details',{class:'card romance-plegable cartas-archivo',open:!!s.archivo,ontoggle:e=>{s.archivo=e.target.open}},
        h('summary',null,`Cartas archivadas (${guardadas})`),archivo));},
    vale(){const {pv}=CX();const L=live('vale',RV).sort((a,b)=>!!(a.c&&!pv)-!!(b.c&&!pv)); if(!L.length){box.append(empty('Cuando '+SN()+' te regale vales, aparecerán aquí','vales'));return}
      const g=document.createElement('div');g.className='coupons';
      L.forEach(x=>{const c=el(`<div class="coupon${x.c&&!pv?' used':''}"><div class="c-emoji">${iconoVale(x.e,FILL(x.t))}</div><div class="c-txt"><b>Vale por: ${esc(String(FILL(x.t)).replace(/^\s*vale\s+por:?\s*/i,''))}</b><small>${esc(FILL(x.d||''))}</small>${x.c&&!pv?`<div class="c-when">Canjeado el ${fmtDia(x.c)} ✓</div>`:!x.c&&!pv?unused:''}</div></div>`);
        if(pv)c.querySelector('.c-txt').append(el(`<div class="c-when">solo ${esc(NM(RV))} lo puede canjear</div>`));else if(!x.c){const b=document.createElement('button');b.className='c-btn';b.textContent='Canjear';
          b.onclick=()=>{confirmAction(b,'Canjear vale',()=>{const current=live('vale',ME()).find(y=>y.id===x.id);if(!current||current.c)return;upd(current,{c:Date.now()});burst(20);avisar(`🎟️ ${C.ella} canjeó tu vale: ${x.t}`,'parajon')})};c.append(b)}
        g.append(c)}); box.append(scr(g,L.length))}
  };
  /* ---- Cumpleaños de Jon ---- */
  let cyOpen=false, cyBanner=false;
  function cumple(){
    const raw=String(C.cumpleYo||''), mm=+raw.slice(5,7), dd=+raw.slice(8,10);
    cs.querySelector('h2').textContent=soyJon()?'Tu cumpleaños':'El cumpleaños de '+C.yo;
    if(!mm||!dd){cs.hidden=true;cb.innerHTML='';return}
    cs.hidden=false;
    const now=MXD(), days=diasParaCumple(now,mm,dd), isB=days===0, fecha=`${dd} de ${MESN[mm-1]}`;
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
  SLOTS().filter(sl=>!sl.closest('[data-duo-editor]')).forEach(sl=>{
    LAZY(sl.closest('section').id,()=>{
      mountedSlots.add(sl);
      const previousBox=box, previousViewer=RV, previousPreview=PV;
      try{renderSlot(sl)}finally{box=previousBox;RV=previousViewer;PV=previousPreview}
    });
  });
  window.addEventListener('viewerchange',render);
  render();
  /* ---- Cartas con fecha: aviso a las 3 de la tarde (hora de México) a quien le toca abrirla ----
     ntfy guarda avisos hasta 3 días, así que lo programa cualquiera de los dos celulares al abrir la app en esos días.
     La misma clave por carta evita avisos dobles. ntfy no deja cancelar: si ya la abrió, se borró o cambió de fecha,
     se reemplaza por uno de tipo «chat», que la app descarta sin mostrar. */
  const RECORDADAS='cartas-recordadas', horaCarta=f=>Date.parse(f+'T15:00:00-06:00');
  const recordadas=()=>{try{return JSON.parse(LS.get(RECORDADAS))||{}}catch(e){return {}}};
  function cambiosRecordatorio(lista){
    const hechas=recordadas(), ahora=Date.now()+60e3, out=[];
    for(const x of lista){
      if(x.k!=='carta')continue;
      const w=P(x), antes=hechas[x.id], at=fechaValida(x.f)?horaCarta(x.f):0;
      const topic=String((w==='ella'?AV.ntfyElla:AV.ntfy)||'').trim();
      const permitido=topic&&AV_VE('abrela',w)&&(w==='ella'?ELLA_PREF.ok('parajon')&&MUTE_E.get()<at:avOn('parajon'));
      if(!x.x&&!x.o&&NEWER(x,'rpj')&&permitido&&at>ahora&&at-ahora<71*3600e3){
        if(antes!==x.f)out.push({x,topic,at,f:x.f});
      }else if(antes&&topic&&horaCarta(antes)>ahora&&NTFY_ENC(w))out.push({x,topic,at:horaCarta(antes),f:''});
    }
    return out;
  }
  async function programarCartas(){
    if(PV_MODE||document.body.classList.contains('locked')||!cambiosRecordatorio(S.all()).length)return;
    // Con lo último del otro celular: quizá ya la abrió.
    const remoto=GG.on?(await GG.pull('parajon.bin'))?.p:[];
    for(const {x,topic,at,f} of cambiosRecordatorio(GG.merge(S.all(),remoto))){
      const r=await NTFY({topic,title:'Hoy se abre tu carta',message:f?`💌 Ya puedes abrir «Ábrela cuando ${x.w}». ¡Que no se te olvide!`:'-',priority:4,
        delay:String(at/1000),sequence_id:'carta-'+String(x.id).replace(/[^\w-]/g,'').slice(0,58),
        click:location.origin+location.pathname+'?ir='+(f?'parajon':'chat')});
      if(!r?.ok)continue;
      const hechas=recordadas();
      if(f)hechas[x.id]=f;else delete hechas[x.id];
      LS.set(RECORDADAS,JSON.stringify(hechas));
    }
  }
  let colaCartas=desbloqueoListo;
  const revisarCartas=()=>{colaCartas=colaCartas.then(programarCartas).catch(()=>{})};
  revisarCartas();
  window.addEventListener('cartas-abiertas',revisarCartas);
  window.addEventListener('unlocked',revisarCartas);
  pollVisible(revisarCartas,3600e3);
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
      const now=Date.now(), out=[], arr=a=>Array.isArray(a)?a:[], tx=v=>String(v==null?'':v).trim();
      const put=o=>{out.push(Object.assign({id:UID(),a:now+out.length,u:now+out.length,para:'ella'},o));return out[out.length-1]};
      arr(C.vales).forEach(o=>{if(!o||!tx(o.titulo))return;const x=st[o.emoji+'|'+FILL(o.titulo)],v={k:'vale',e:o.emoji||'🎟️',t:o.titulo,d:o.detalle||''};if(x&&x.on)v.c=x.t||Date.now();put(v)});
      const cartasExistentes=GG.merge(S.all(),arr(r?.p)).filter(x=>P(x)==='ella');
      cartasLegado().forEach(o=>{
        if(!cartasExistentes.some(x=>x.k==='carta'&&(
          (x.w===o.w&&x.t===o.t)||(Array.isArray(x.v)&&claveCuando(x.w)===claveCuando(o.w))
        )))put(o);
      });
      put({id:'mig-ella-1',k:'mig'});
      const L=S.all();out.forEach(x=>L.push(x));flag();S.save();
    }catch(e){GG.retry('migrar',migrar)}
  }
  setTimeout(migrar,2500);
})();

