function boot(C){
/* El estado que usa la navegación se prepara al arrancar; estos renders esperan su subpestaña. */
const lazySections=new Map();
const sectionActive=s=>!!s?.dataset.tab&&!s.hidden&&!s.matches('.tab-off,.oculta,.fuera');
function initVisibleSection(s){
  if(!sectionActive(s))return;
  const inits=lazySections.get(s.id);
  if(!inits)return;
  lazySections.delete(s.id);
  inits.forEach(init=>init());
}
function LAZY(id,init){
  const inits=lazySections.get(id)||new Set();
  inits.add(init);
  lazySections.set(id,inits);
  initVisibleSection(document.getElementById(id));
}
/* Los efectos visuales siguen la misma actividad que LAZY y se detienen con la página oculta. */
const sectionEffects=new Map();
function updateSectionEffects(){
  for(const [section,effects] of sectionEffects){
    const active=sectionActive(section)&&!document.hidden;
    for(const effect of effects){
      if(effect.active===active)continue;
      effect.active=active;
      effect.change(active);
    }
  }
}
function onSectionActive(id,change){
  const section=document.getElementById(id);
  const effects=sectionEffects.get(section)||[];
  const active=sectionActive(section)&&!document.hidden;
  effects.push({active,change});
  sectionEffects.set(section,effects);
  if(active)change(true);
}
document.addEventListener('visibilitychange',updateSectionEffects);
function sectionInterval(id,fn,ms,{immediate=false}={}){
  let timer;
  onSectionActive(id,active=>{
    clearInterval(timer);
    if(!active)return;
    if(immediate)fn();
    timer=setInterval(fn,ms);
  });
}
function sectionTimeout(id){
  const pending=new Set();
  let active=false;
  function arm(task){
    task.due=performance.now()+task.remaining;
    task.timer=setTimeout(()=>{pending.delete(task);task.fn()},task.remaining);
  }
  onSectionActive(id,next=>{
    active=next;
    for(const task of pending){
      if(active)arm(task);
      else{
        clearTimeout(task.timer);
        task.remaining=Math.max(0,task.due-performance.now());
      }
    }
  });
  return (fn,remaining)=>{
    const task={fn,remaining};
    pending.add(task);
    if(active)arm(task);
  };
}
const pollVisible=(fn,ms)=>setInterval(()=>{if(!document.hidden)fn()},ms);
