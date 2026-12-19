/* Historial de la página. Las hojas que ya tienen su propio historial conservan sus marcas. */
const NAV_HISTORY=window.NAV_HISTORY=(()=>{
  const overlays=new Map();
  let current, restorePage, restoring=false, replacing=false;
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function write(next,replace=false){
    const state=history.state||{}, previous=state.nuestroLugar;
    if(same(next,previous?.route)){current=next;return}
    const depth=previous?.depth||0;
    replace=replace||replacing;
    replacing=false;
    history[replace?'replaceState':'pushState']({...state,nuestroLugar:{route:next,depth:replace?depth:depth+1}},'');
    current=next;
  }
  function page(next,replace=false){
    if(!restoring)write(next,replace);
  }
  function overlay(id,show,hide){overlays.set(id,{show,hide})}
  function open(id){
    if(!current||restoring||current.overlay===id)return;
    write({...current,overlay:id});
  }
  function close(id,continueHere=false){
    if(restoring||current?.overlay!==id)return;
    const {overlay:_,...route}=current;
    if(continueHere){
      write(route,true);
      replacing=true;
      queueMicrotask(()=>{replacing=false});
    }else history.back();
    return true;
  }
  function watchDialog(dialog,{restore=false}={}){
    if(!dialog)return;
    overlay(dialog.id,()=>{if(restore&&!dialog.open)dialog.showModal()},()=>{if(dialog.open)dialog.close()});
    new MutationObserver(()=>{
      if(dialog.open)open(dialog.id);
      else close(dialog.id,document.body.classList.contains('locked'));
    }).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
  function init(base,restore){
    restorePage=restore;
    // Cada pantalla ya se acomoda sola; el navegador restauraba su posición tarde y movía la nueva.
    if('scrollRestoration' in history)history.scrollRestoration='manual';
    const route=history.state?.nuestroLugar?.route;
    if(route){current=route;restorePage(route)}
    else write(base,true);
  }
  window.addEventListener('popstate',e=>{
    const next=e.state?.nuestroLugar?.route;
    if(!next||!restorePage||same(next,current))return;
    const prev=current;
    current=next;
    restoring=true;
    try{
      if(prev?.overlay!==next.overlay)overlays.get(prev?.overlay)?.hide();
      if(!prev||prev.tab!==next.tab||prev.group!==next.group||prev.profile!==next.profile)restorePage(next);
      if(prev?.overlay!==next.overlay)overlays.get(next.overlay)?.show();
    }finally{restoring=false}
  });
  new MutationObserver(()=>{
    if(!document.body.classList.contains('locked')||!current?.overlay)return;
    const id=current.overlay;
    close(id,true);overlays.get(id)?.hide();
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
  return {init,page,overlay,open,close,watchDialog,
    back(){if((history.state?.nuestroLugar?.depth||0)>0)history.back();else return false;return true},
    restoring:()=>restoring};
})();
