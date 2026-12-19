/* ====== Intercambio de regalos ====== */
LAZY('sorteos',()=>{
  const sec=document.getElementById('sorteos'), form=sec.querySelector('form');
  const nombre=sec.querySelector('#sorteoNombre'), persona=sec.querySelector('#sorteoPersona');
  const lista=sec.querySelector('.sorteos-nombres'), nuevo=sec.querySelector('#sorteoNuevo'), historial=sec.querySelector('#sorteoHistorial');
  const clave='sorteos-privados', encoder=new TextEncoder(), personas=[];
  const privado=()=>!PV_MODE&&VIEWER()==='yo'&&sec.isConnected&&!document.body.classList.contains('locked');
  const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\p{M}\s]/gu,'');
  const texto=(s,max)=>typeof s==='string'&&!!s.trim()&&s.length<=max;
  const idValido=s=>typeof s==='string'&&/^[\da-f]{32}$/.test(s);
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const dado=new Uint32Array(1);
  function azar(n){
    const tope=2**32-(2**32%n);
    do{crypto.getRandomValues(dado)}while(dado[0]>=tope);
    return dado[0]%n;
  }
  function barajar(xs){
    const ys=xs.slice();
    for(let i=ys.length-1;i>0;i--){const j=azar(i+1);[ys[i],ys[j]]=[ys[j],ys[i]]}
    return ys;
  }
  function leer(){
    if(!privado())return [];
    try{
      const datos=JSON.parse(localStorage.getItem(clave));
      if(Array.isArray(datos))return datos.filter(x=>idValido(x?.id)&&texto(x.s,60)&&
        Number.isFinite(x.t)&&Math.abs(x.t)<=8.64e15&&Array.isArray(x.enlaces)&&x.enlaces.length>=3&&x.enlaces.length<=30&&
        x.enlaces.every(e=>idValido(e?.i)&&texto(e.p,40)&&Array.isArray(e.o)&&e.o.length===x.enlaces.length-1&&
          e.o.every(o=>texto(o,40))&&Number.isInteger(e.r)&&e.r>=0&&e.r<e.o.length)).sort((a,b)=>b.t-a.t);
    }catch(e){}
    return [];
  }
  function guardar(datos){
    if(!privado())return false;
    try{localStorage.setItem(clave,JSON.stringify(datos));return true}
    catch(e){appToast('No se pudo guardar el historial en este celular.');return false}
  }
  const boton=(label,onclick,attrs)=>h('button',{type:'button',class:'btn small alt',onclick,...attrs},label);
  let reciente='', confirmacion;
  function pintarPersonas(){
    lista.replaceChildren(...personas.map((p,i)=>h('li',null,h('span',null,p),
      boton('×',()=>{if(privado()){personas.splice(i,1);pintarPersonas();persona.focus()}},{'aria-label':'Quitar '+p}))));
  }
  function agregar(){
    if(!privado())return false;
    const altas=persona.value.split(/[,\r\n]+/).map(s=>s.trim()).filter(Boolean);
    if(!altas.length)return true;
    if(altas.some(p=>!texto(p,40)||!normal(p))){appToast('Cada nombre debe tener entre 1 y 40 caracteres.');return false}
    const vistos=new Set(personas.map(normal));
    for(const p of altas){
      const k=normal(p);
      if(vistos.has(k)){appToast('Ya hay un nombre igual en la lista.');return false}
      vistos.add(k);
    }
    if(vistos.size>30){appToast('Puedes agregar hasta 30 personas.');return false}
    personas.push(...altas);persona.value='';pintarPersonas();persona.focus();
    return true;
  }
  sec.querySelector('#sorteoAgregar').onclick=agregar;
  persona.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();agregar()}};
  persona.onpaste=e=>{
    const pegado=e.clipboardData?.getData('text');
    if(!privado()||!pegado||!/[\r\n,]/.test(pegado))return;
    e.preventDefault();
    persona.setRangeText(pegado);agregar();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(!privado()||!agregar())return;
    if(personas.length<3){appToast('Agrega al menos 3 personas.');persona.focus();return}
    const s=nombre.value.trim()||'Intercambio de regalos';
    if(!texto(s,60)){appToast('El nombre del sorteo debe tener hasta 60 caracteres.');return}
    let destinos;
    // Cada barajada es uniforme. Solo se aceptan las que asignan a todos otra persona.
    do{destinos=barajar(personas)}while(destinos.some((p,i)=>p===personas[i]));
    const enlaces=personas.map((p,i)=>{
      const o=barajar(personas.filter(q=>q!==p));
      return {i:id(),p,o,r:o.indexOf(destinos[i])};
    });
    const registro={id:id(),s,t:Date.now(),enlaces};
    if(!guardar([registro,...leer()]))return;
    reciente=registro.id;form.reset();personas.length=0;pintarPersonas();pintar();
  };
  async function enviar(registro,i,btn){
    const x=leer().find(x=>x.id===registro), e=x?.enlaces.find(e=>e.i===i);
    if(!e||btn.disabled)return;
    const {p,o,r}=e, s=x.s;
    const carga=b64(encoder.encode(JSON.stringify({v:1,i,s,p,o,r}))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    const url='https://ale-meses.vercel.app/sorteo.html#'+carga;
    const text='Hola, '+p+'. Gira la ruleta para saber a quién le regalas en '+s+'. Este enlace es solo para ti: '+url;
    btn.disabled=true;
    try{
      let enviado=false;
      try{enviado=window.AndroidApp?.shareText?.(text)===true}catch(e){}
      if(!enviado&&navigator.share){
        try{await navigator.share({text});enviado=true}catch(e){if(e.name==='AbortError')return}
      }
      if(!enviado){
        if(!privado())return;
        await navigator.clipboard.writeText(text);
        if(privado())appToast('Enlace copiado.');
      }
      const datos=leer(), actual=datos.find(x=>x.id===registro)?.enlaces.find(e=>e.i===i);
      if(actual){
        actual.enviado=true;guardar(datos);
        sec.querySelectorAll('[data-envio="'+i+'"]').forEach(b=>{
          b.textContent='Enviado';b.setAttribute('aria-label','Enviado. Volver a enviar a '+p);
        });
      }
    }catch(e){if(privado())appToast('No se pudo compartir ni copiar el enlace.')}
    finally{btn.disabled=false}
  }
  function participantes(x){
    return h('ul',{class:'sorteos-filas'},x.enlaces.map(e=>{
      const b=boton(e.enviado?'Enviado':'Enviar',()=>enviar(x.id,e.i,b),{
        'data-envio':e.i,'aria-label':(e.enviado?'Enviado. Volver a enviar a ':'Enviar a ')+e.p
      });
      return h('li',null,h('span',null,e.p),b);
    }));
  }
  function pintar(){
    nuevo.replaceChildren();historial.replaceChildren();
    form.hidden=!privado();
    if(!privado())return;
    const datos=leer(), ultimo=datos.find(x=>x.id===reciente);
    if(ultimo)nuevo.append(h('h3',null,ultimo.s),h('p',{class:'ed-note'},'Listo. Manda a cada persona su propio enlace.'),participantes(ultimo));
    historial.append(h('h3',null,'Historial'),h('p',{class:'ed-note'},'Este historial solo está en este celular'));
    for(const x of datos){
      const detalle=h('details',{class:'romance-entry card'},h('summary',null,x.s,' ',
        h('small',null,new Date(x.t).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'}))));
      const cuerpo=h('div',{class:'sorteos-detalle'});
      detalle.append(cuerpo);
      detalle.ontoggle=()=>{
        cuerpo.replaceChildren();
        if(!detalle.open||!privado())return;
        const ver=boton('Ver quién le tocó a quién',()=>{
          if(!privado())return;
          ver.replaceWith(h('ul',{class:'sorteos-filas'},x.enlaces.map(e=>h('li',null,e.p+' → '+e.o[e.r]))));
        });
        const borrar=boton('Borrar',()=>{
          if(!privado())return;
          confirmacion=confirmAction(borrar,'Borrar',()=>{
            if(guardar(leer().filter(a=>a.id!==x.id)))pintar();
          },'Se borrará de este celular. No se puede recuperar.');
        });
        cuerpo.append(participantes(leer().find(a=>a.id===x.id)||x),
          h('p',{class:'ed-note'},'Aquí verás también a quién le tocaste'),ver,borrar);
      };
      historial.append(detalle);
    }
  }
  const tapar=()=>{confirmacion?.close();pintar()};
  new MutationObserver(()=>{
    const bloqueado=document.body.classList.contains('locked');
    if(form.hidden!==bloqueado&&sec.isConnected)tapar();
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('viewerchange',()=>{
    if(VIEWER()!=='yo'){form.reset();personas.length=0;reciente='';pintarPersonas()}
    tapar();
  });
  window.addEventListener('storage',e=>{if(e.key===clave||e.key===null)tapar()});
  pintar();
});
