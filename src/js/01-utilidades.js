const ARRANQUE_INICIO=performance.now();
const PV_MODE=/[?&]pv=1\b/.test(location.search);
const EDIT = !PV_MODE && (/[?&]editar\b/.test(location.search) || location.hash==='#editar');
const buscarEnCache=window.caches?.match.bind(window.caches);
/* Vista previa «así lo ve Ale» (iframe del editor): solo lectura, sin escribir nada ni avisar */
if(PV_MODE){try{
  Storage.prototype.setItem=function(){};Storage.prototype.removeItem=function(){};Storage.prototype.clear=function(){};
  try{Object.defineProperty(window,'AndroidApp',{value:undefined,configurable:true})}catch(e){}
  try{Object.defineProperty(window,'caches',{value:undefined,configurable:true})}catch(e){}
  const _f=window.fetch;window.fetch=function(u,o){const m=String((o&&o.method)||(u&&u.method)||'GET').toUpperCase();if(m!=='GET'&&m!=='HEAD')return Promise.reject(new Error('vista previa'));return _f.apply(this,arguments)};
  navigator.sendBeacon=()=>false;
}catch(e){}}
{const f=document.getElementById('fontCss');if(f)f.rel='stylesheet'}
const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
function h(tag,attrs,...kids){const e=document.createElement(tag);for(const k in (attrs||{})){const v=attrs[k];if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='html')e.innerHTML=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}kids.flat().forEach(c=>{if(c!=null)e.append(c.nodeType?c:document.createTextNode(c))});return e}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* fecha de publicación según la hora de la Ciudad de México (como el resto de la app) */
function pubOk(x){
  if(!x?.desde)return true;
  let hoy;
  try{hoy=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}catch(e){}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(hoy||'')){const d=new Date();hoy=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  return x.desde<=hoy;
}
const pubTexto=x=>typeof x==='string'?x:(x?.t??x?.texto??'');
/* url(...) seguro para CSS (escapa comillas, barras y saltos de línea) */
const cssUrl=u=>'url("'+String(u??'').replace(/["\\\n\r()]/g,m=>'\\'+m.charCodeAt(0).toString(16)+' ')+'")';
/* repetir cada cierto tiempo solo con la página visible (y al volver a verla se actualiza al momento) */
const everyVis=(f,ms)=>{setInterval(()=>{if(!document.hidden)f()},ms);document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{f()}catch(e){}}})};
const sinEmoji=t=>t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim();
// La verificación de Android no dejó instalar; el código no dice cuál protección fue.
const UPD_BLOQUEADA=err=>/VERIFICATION_FAILURE/.test(err||'');
const UPD_BLOQUEO='Android no dejó instalar la actualización. Puede ser Play Protect o el Bloqueador automático del celular.';
// ntfy ya no acepta avisos publicados desde una página: salen por api/aviso.js (leerlos sigue directo).
const AVISO_ENVIO='https://nuestrolugar.vercel.app/api/aviso';
const ICO={candado:'<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',nube:'<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 5.8 5.8 0 0 1 11.2 1.3A3.9 3.9 0 0 1 17 18.5"/><path d="M12 20v-7M9.2 15.4 12 12.6l2.8 2.8"/>',mas:'<path d="M5 12h.01M12 12h.01M19 12h.01"/>',inicio:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',nosotros:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',cartas:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/>',juegos:'<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><path d="M15.5 12h.01M18 14h.01"/>',planes:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',avisos:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',editar:'<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',buscar:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',ajustes:'<path d="m10 3-.6 2.6-1.6.9-2.5-.8-2 3.5 1.9 1.8v2l-1.9 1.8 2 3.5 2.5-.8 1.6.9.6 2.6h4l.6-2.6 1.6-.9 2.5.8 2-3.5-1.9-1.8v-2l1.9-1.8-2-3.5-2.5.8-1.6-.9L14 3Z"/><circle cx="12" cy="12" r="3"/>',vamos:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'};

Object.assign(ICO,{
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  cuadricula:'<path d="M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16"/>',
  guardar:'<path d="M6 3.5h12v17l-6-4.6-6 4.6Z"/>',
  archivo:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
  chincheta:'<path d="M16 3l5 5-3 1-3 4v3l-2 2-7-7 2-2h3l4-3 1-3ZM9.5 14.5 3 21"/>',
  burbuja:'<path d="M21 11a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4Z"/>',
  burbujaOff:'<path d="m3 3 18 18M9 4a8 8 0 0 1 11 11M17 18a8 8 0 0 1-4 1H4l2-4a8 8 0 0 1 0-9"/>',
  atras:'<path d="m11 5-7 7 7 7M4 12h16"/>',
  candado:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  expandir:'<path d="M4 10V4h6M14 20h6v-6M4 4l6 6m4 4 6 6"/>',
  play:'<path d="m8 5 12 7-12 7Z"/>',
  varias:'<rect x="3" y="8" width="13" height="13" rx="2"/><path d="M8 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2"/>',
  video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  sonido:'<path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  silencio:'<path d="M3 9h4l5-4v14l-5-4H3Zm13 1 4 4m0-4-4 4"/>',
  pause:'<path d="M9 5v14m6-14v14"/>',
  undo:'<path d="m9 5-5 5 5 5M4 10h10a5 5 0 0 1 0 10"/>',
  camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="3.5"/>',
  send:'<path d="m3 4 18 8-18 8 4-8-4-8Zm4 8h14"/>',
  share:'<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  ojo:'<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  ojoOff:'<path d="m3 3 18 18M10 6.2c.6-.1 1.3-.2 2-.2 6.4 0 10 6 10 6a16 16 0 0 1-3 3.5M6 7.9A16 16 0 0 0 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.9-.8"/>',
  clip:'<path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  pregunta:'<path d="M21 11a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4Z"/><path d="M11 8a2 2 0 1 1 2 3v1m0 3h.01"/>',
  peli:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m10 10 5 2.5-5 2.5Z"/>',
  comida:'<path d="M5 3v5a2 2 0 0 0 4 0V3M7 10v11M18 3c-3 2-4 5-4 9h4m0-9v18"/>',
  musica:'<path d="M9 17V5l11-2v12M9 7l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2"/><ellipse cx="17" cy="15" rx="3" ry="2"/>',
  serie:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8"/>'
});
Object.assign(ICO,{
  listas:'<path d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  aprender:'<path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5 .5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5Zm0 0v13"/>',
  vales:'<path d="M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3ZM14 7v2m0 2v2m0 2v2"/>',
  bebes:'<circle cx="12" cy="12.5" r="8"/><path d="M12 4.5c-1.5-1.5.5-3 1.5-1.5M9 12h.01M15 12h.01M9.5 15.5c1.5 1.3 3.5 1.3 5 0"/>',
  nina:'<circle cx="12" cy="14.500" r="6.500"/><path d="M12 5.500 7.500 3v5ZM12 5.500 16.500 3v5ZM9.500 14h.01M14.500 14h.01M9.800 17c1.300 1.200 3.100 1.200 4.400 0"/>',
  persona:'<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500a7.500 7.500 0 0 1 15 0"/>',
  nino:'<circle cx="12" cy="13" r="7"/><path d="M5.500 10.500C9 11 12.500 9.500 14 6.500c.5 2 2 3.500 4.500 4M9.800 16c1.300 1.200 3.100 1.200 4.400 0M9.500 13h.01M14.500 13h.01"/>',
  corazon:'<path d="M12 20s-7.500-4.600-7.500-10.300A4.200 4.200 0 0 1 12 7.200a4.200 4.200 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20Z"/>',
  dado:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01"/>',
  pastel:'<path d="M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2ZM4 15.500c2.700 2 5.300-2 8 0s5.300-2 8 0M12 11V7M12 4v.01"/>',
  letra:'<path d="M3 18 8 6l5 12M4.700 14h6.600M15 18l3-7 3 7M16 15.800h4"/>',
  dinero:'<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.3c-.5-1-1.5-1.5-2.8-1.5-1.6 0-2.8.8-2.8 2.1 0 3 5.7 1.3 5.7 4.3 0 1.3-1.2 2.1-2.9 2.1-1.4 0-2.5-.6-3-1.6M12 6v1.8m0 8.5V18"/>',
  buscar:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  cuentas:'<circle cx="8" cy="15.5" r="4.5"/><path d="m11.2 12.3 8.3-8.3M16 7.5l3 3"/>',
  copiar:'<rect x="9" y="9" width="11" height="12" rx="2.500"/><path d="M5.500 15H5a1.500 1.500 0 0 1-1.500-1.500v-9A1.500 1.500 0 0 1 5 3h8a1.500 1.500 0 0 1 1.500 1.500V5"/>',
  agregar:'<path d="M12 5v14M5 12h14"/>',
  recuerdos:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="m4 16 4-3 3 2 4-4 5 5"/>',
  galeria:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-4.5-4.5L6 21"/>',
  juntos:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m5 9v-2a5 5 0 0 0-3-4.6"/>'
});
const icoSVG=(k,sz=20)=>'<svg aria-hidden="true" width="'+sz+'" height="'+sz+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+(ICO[k]||'')+'</svg>';
function contentEmpty(text,{icon='cartas',label,onAdd}={}){
  return h('div',{class:'kb-empty content-empty'},
    h('span',{class:'content-empty-icon',html:icoSVG(icon,28)}),
    h('p',null,text),
    !PV_MODE&&label&&onAdd?h('button',{type:'button',class:'btn small alt',onclick:onAdd},label):null);
}
function buttonIcon(btn,key,label,size=20){
  btn.innerHTML=icoSVG(key,size);
  btn.setAttribute('aria-label',label);
}
/* Fila que se desliza a la izquierda para enseñar el botón de eliminar. Con la fila abierta, tocarla solo la cierra. */
function filaDeslizable(contenido,etiqueta,eliminar,tag='div'){
  const fila=h(tag,{class:'desliza'},contenido,
    PV_MODE?null:h('button',{type:'button',class:'desliza-borrar','aria-label':'Eliminar: '+etiqueta,html:icoSVG('trash',24),onclick:e=>eliminar(e.currentTarget)}));
  fila.addEventListener('click',e=>{
    if(fila.scrollLeft<=8||e.target.closest('.desliza-borrar'))return;
    e.preventDefault();e.stopPropagation();fila.scrollTo({left:0,behavior:'smooth'});
  },true);
  return fila;
}
// La «X» de todas las ventanas.
const botonX=(onclick,attrs)=>h('button',{type:'button',class:'carta-x','aria-label':'Cerrar',html:icoSVG('x',20),onclick,...attrs});
function iconLabel(btn,label){
  btn.setAttribute('aria-label',label);btn.title=label;
}
function keyboardClick(el,label){
  el.setAttribute('role','button');
  el.tabIndex=0;
  el.dataset.keyboardClick='';
  el.setAttribute('aria-label',label);
  el.addEventListener('keydown',e=>{
    if(e.target!==el||e.defaultPrevented||(e.key!=='Enter'&&e.key!==' '))return;
    e.preventDefault();
    if(!e.repeat)el.click();
  });
}
function appToast(t, duration=2600, icon){
  const dialog=document.querySelector('dialog[open]');
  const editor=document.querySelector('.ed-panel.open .ed-head');
  // Solo se ve el más reciente; los de cobros no se quitan porque salen una sola vez.
  document.querySelectorAll('.zb-toast:not(.cuenta-aviso)').forEach(previo=>previo.remove());
  const n=h('div',{class:'zb-toast',role:dialog||editor?'status':null},icon?h('span',{class:'zb-ico',html:icoSVG(icon,18)}):null,t);
  if(dialog)dialog.prepend(n);
  else if(editor)editor.after(n);
  else document.getElementById('avisosTemporales').append(n);
  setTimeout(()=>n.remove(),duration);
  return n;
}
function confirmAction(btn,label,onOk,detail){
  if(PV_MODE)return;
  const dlg=document.createElement('dialog'), actions=document.createElement('div');
  dlg.className='confirm-action';dlg.setAttribute('aria-label',label);
  actions.className='confirm-actions';
  if(detail)for(const line of [detail].flat())dlg.append(h('p',null,line));
  const ok=h('button',{type:'button',class:'btn small'},label);
  const cancel=h('button',{type:'button',class:'btn small alt',autofocus:''},'Cancelar');
  let accepted=false;
  ok.onclick=()=>{accepted=true;dlg.close()};
  cancel.onclick=()=>dlg.close();
  dlg.onclose=()=>{dlg.remove();if(btn.isConnected)btn.focus({preventScroll:true});if(accepted)onOk()};
  actions.append(ok,cancel);dlg.append(actions);document.body.append(dlg);dlg.showModal();
  return dlg;
}
