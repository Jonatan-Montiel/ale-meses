function boot(C){
/* El estado que usa la navegación se prepara al arrancar; estos renders esperan su subpestaña. */
const lazySections=new Map();
const sectionActive=s=>!!s?.dataset.tab&&!s.hidden&&!s.matches('.tab-off,.oculta,.fuera');
function initVisibleSection(s){
  if(!sectionActive(s))return;
  const init=lazySections.get(s.id);
  if(!init)return;
  lazySections.delete(s.id);
  init();
}
function LAZY(id,init){
  lazySections.set(id,init);
  initVisibleSection(document.getElementById(id));
}
const pollVisible=(fn,ms)=>setInterval(()=>{if(!document.hidden)fn()},ms);
