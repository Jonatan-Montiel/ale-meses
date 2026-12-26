/* ====== Notas y pendientes de los dos: dentro de cada plan y en «Nuestras notas» ====== */
const NOTAS=(()=>{
  const nombre=w=>w==='yo'?C.yo:C.ella;
  const firma=x=>JSON.stringify([x.ti||'',x.t]);
  // Lo que se quedó a medio escribir si la ventana se cierra sola (candado) o sin guardar.
  const borradores=new Map();
  // Varias cosas seguidas mandan un solo aviso.
  function avisarUnaVez(clave,texto,tipo){
    if(Date.now()-(+LS.get(clave)||0)<15*60e3)return;
    LS.set(clave,String(Date.now()));avisar(texto,tipo);
  }
  const borrar=(S,id)=>{const x=S.all().find(y=>y.id===id);if(!x||x.x)return;x.x=1;x.u=Date.now();S.save()};
  const autor=x=>[nombre(x.w)+(x.ew&&x.ew!==x.w?' (editó '+nombre(x.ew)+')':''),fmtDia(x.ew?x.u:x.a)].join(' · ');

  function formulario({S,clave,nota,datos,titulo,alGuardar,alTerminar}){
    const base=nota?firma(nota):'', guardado=borradores.get(clave), previo=guardado?.base===base?guardado:null;
    const ti=titulo?h('input',{maxlength:80,placeholder:'Título (opcional)','aria-label':'Título de la nota',value:previo?.ti??nota?.ti??''}):null;
    const t=h('textarea',{maxlength:3000,rows:titulo?7:3,placeholder:'Escribe una nota…','aria-label':'Nota'});
    t.value=previo?.t??nota?.t??'';
    const guardar=h('button',{type:'submit',class:'btn small'},nota?'Guardar':'Agregar nota');
    const revisa=()=>{guardar.disabled=!t.value.trim()};
    const f=h('form',{class:'nota-form',oninput:()=>{revisa();borradores.set(clave,{base,ti:ti?.value||'',t:t.value})},onsubmit:e=>{
      e.preventDefault();
      const txt=t.value.trim(), tit=ti?.value.trim()||'';if(!txt)return;
      const cur=nota&&S.all().find(y=>y.id===nota.id), now=Date.now();
      borradores.delete(clave);
      if(cur&&!cur.x&&firma(cur)===base){
        if(firma({ti:tit,t:txt})!==base){cur.t=txt;if(titulo)cur.ti=tit;cur.ew=VIEWER();cur.u=now;S.save()}
      }else{
        // Si el otro la cambió o la borró mientras se escribía, no se pisa lo suyo.
        S.add({id:UID(),...datos,...(tit?{ti:tit}:{}),t:txt,w:VIEWER(),a:now,u:now});
        if(nota)appToast('La nota cambió mientras escribías. La tuya se guardó aparte.',4200);
        alGuardar?.(tit||txt);
      }
      t.value='';revisa();alTerminar?.();
    }},ti,t,h('div',{class:'nota-form-pie'},
      nota?h('button',{type:'button',class:'btn small alt',onclick:e=>confirmAction(e.currentTarget,'Borrar para los dos',()=>{
        borradores.delete(clave);borrar(S,nota.id);alTerminar?.()})},'Borrar'):null,
      guardar));
    revisa();
    return f;
  }

  /* ---------- Dentro de cada plan ---------- */
  const oyentes=new Set();
  const D=SHARED('plan-notas.bin','d','plan-notas-cache',3000,()=>oyentes.forEach(f=>f()),{readOnly:PV_MODE});
  const delPlan=(p,k)=>D.all().filter(x=>!x.x&&x.p===p&&x.k===k);
  function resumen(p){
    const c=delPlan(p,'c'), n=delPlan(p,'n').length;
    return [c.length?c.filter(x=>x.ok).length+' de '+c.length+(c.length===1?' listo':' listos'):'',n?n+(n===1?' nota':' notas'):''].filter(Boolean).join(' · ');
  }
  function abrir(plan){
    const cuenta=h('small'), cuantas=h('small'), listaC=h('div',{class:'li-l'}), listaN=h('div',{class:'plan-notas'});
    let editando=null, vistoC='', vistoN='';
    const campo=h('input',{maxlength:120,placeholder:'Qué falta','aria-label':'Pendiente nuevo'});
    const mas=h('button',{type:'submit'});buttonIcon(mas,'plus','Agregar pendiente');
    const agregar=h('form',{class:'kb-add',autocomplete:'off',onsubmit:e=>{
      e.preventDefault();const t=campo.value.trim();if(!t)return;
      const now=Date.now();campo.value='';
      D.add({id:UID(),p:plan.id,k:'c',t,w:VIEWER(),a:now,u:now});
      avisarUnaVez('plan-notas-av',`📝 ${C.ella} agregó un pendiente a «${plan.t}»: ${t}`,'plan');
    }},campo,mas);
    function pintar(){
      const c=delPlan(plan.id,'c').sort((a,b)=>(a.ok?1:0)-(b.ok?1:0)||a.a-b.a);
      const n=delPlan(plan.id,'n').sort((a,b)=>b.a-a.a);
      // Cada sincronización avisa: sin cambios no se vuelve a pintar, para no perder un toque ni una fila abierta.
      const firmaC='c'+JSON.stringify(c), firmaN='n'+JSON.stringify(n);
      cuenta.textContent=c.length?c.filter(x=>x.ok).length+' de '+c.length:'';
      cuantas.textContent=n.length||'';
      if(firmaC!==vistoC){vistoC=firmaC;pintarPendientes(c)}
      // La nota que se está corrigiendo no se vuelve a pintar.
      if(!editando&&firmaN!==vistoN){vistoN=firmaN;pintarNotas(n)}
    }
    function pintarPendientes(c){
      listaC.replaceChildren(...c.map(x=>{
        const marca=h('input',{type:'checkbox',onchange:()=>{
          const cur=D.all().find(y=>y.id===x.id);if(!cur||cur.x)return;
          cur.ok=marca.checked?Date.now():0;cur.ow=VIEWER();cur.u=Date.now();D.save()}});
        marca.checked=!!x.ok;marca.disabled=PV_MODE;
        return filaDeslizable(h('label',{class:'li-i'+(x.ok?' ok':'')},marca,h('span',null,x.t),h('small',null,nombre(x.ok?x.ow:x.w))),x.t,
          btn=>confirmAction(btn,'Borrar para los dos',()=>borrar(D,x.id)));
      }));
      if(!c.length)listaC.append(h('p',{class:'plan-vacio'},'Todavía no hay pendientes.'));
    }
    function pintarNotas(n){
      listaN.replaceChildren(...n.map(x=>{
        const fila=h('article',{class:'plan-nota'},h('p',null,x.t),h('footer',null,h('small',null,autor(x)),
          PV_MODE?null:h('button',{type:'button','aria-label':'Editar nota: '+x.t.slice(0,60),html:icoSVG('editar',18),onclick:()=>{
            if(editando)return;
            editando=x.id;
            const f=formulario({S:D,clave:x.id,nota:{...x},datos:{p:plan.id,k:'n'},alTerminar:()=>{editando=null;vistoN='';pintar()}});
            fila.replaceChildren(f);f.querySelector('textarea').focus();
          }})));
        return fila;
      }));
      if(!n.length)listaN.append(h('p',{class:'plan-vacio'},'Todavía no hay notas.'));
    }
    const cuerpo=h('div',{class:'plan-cuerpo'},
      h('section',{'aria-label':'Pendientes'},h('h4',null,'Pendientes',cuenta),PV_MODE?null:agregar,listaC),
      h('section',{'aria-label':'Notas'},h('h4',null,'Notas',cuantas),
        PV_MODE?null:formulario({S:D,clave:'plan:'+plan.id,datos:{p:plan.id,k:'n'},
          alGuardar:t=>avisarUnaVez('plan-notas-av',`📝 ${C.ella} dejó una nota en «${plan.t}»: ${t}`,'plan')}),listaN));
    pintar();oyentes.add(pintar);
    hojaLocal('planDetalle',plan.t,cuerpo);
    // Con una ventana abierta no llegan solos los cambios del otro celular.
    D.refresh();
    const reloj=pollVisible(D.refresh,20e3);
    cuerpo.closest('dialog').addEventListener('close',()=>{clearInterval(reloj);oyentes.delete(pintar)},{once:true});
  }
  const borrarPlan=p=>{let hubo=false;D.all().forEach(x=>{if(x.p===p&&!x.x){x.x=1;x.u=Date.now();hubo=true}});if(hubo)D.save()};

  /* ---------- «Nuestras notas» ---------- */
  function seccion(){
    const box=document.getElementById('apuntesBox');if(!box)return;
    const S=SHARED('apuntes.bin','n','apuntes-cache',3000,pintar,{readOnly:PV_MODE,encryptedCache:true});
    const lista=h('div',{class:'apuntes'});
    let visto='';
    function editar(nota){
      let cerrar;
      const f=formulario({S,clave:nota?.id||'apunte',nota:nota&&{...nota},datos:{},titulo:true,
        alGuardar:t=>avisarUnaVez('apuntes-av',`📝 ${C.ella} escribió en «Nuestras notas»: ${t}`,'apunte'),
        alTerminar:()=>cerrar()});
      cerrar=hojaLocal('apunteEditor',nota?'Editar nota':'Nueva nota',f);
      if(!nota)f.querySelector('textarea').focus();
    }
    function pintar(){
      const L=S.all().filter(x=>!x.x).sort((a,b)=>b.u-a.u), firmaL='l'+JSON.stringify(L);
      if(firmaL===visto)return;
      visto=firmaL;
      lista.replaceChildren(...L.map(x=>h(PV_MODE?'div':'button',{type:PV_MODE?null:'button',class:'apunte',onclick:PV_MODE?null:()=>editar(x)},
        x.ti?h('strong',null,x.ti):null,h('span',{class:'apunte-t'},x.t),h('small',null,autor(x)))));
      if(!L.length)lista.append(contentEmpty('Aquí van las notas de los dos',{icon:'editar'}));
    }
    if(!PV_MODE)box.append(h('button',{type:'button',class:'btn',id:'apunteNuevo',onclick:()=>editar()},'Nueva nota'));
    box.append(lista);pintar();
  }
  seccion();
  // Los planes solo se vuelven a pintar si cambió algún resumen.
  const totales=()=>JSON.stringify(D.all().filter(x=>!x.x).map(x=>[x.id,!!x.ok]));
  return {abrir,resumen,borrarPlan,alCambiar(f){let antes=totales();oyentes.add(()=>{const t=totales();if(t!==antes){antes=t;f()}})}};
})();
