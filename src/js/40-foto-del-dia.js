async function fuenteFotoGaleria(photo){
  if(esVideoMomento(photo))return '';
  if(photo.own&&!photo.src)return GAL.loadPhoto?.(photo.id)||'';
  const state=repoPhotoStates.get(photo.src);
  return state?state.url||await loadRepoPhoto(photo.src)||'':photo.src||'';
}

/* ====== Foto del día para el widget de Ale ====== */
(function(){
  const bridge=window.AndroidApp, dayKey='foto-dia-cifrada-d', photoKey='foto-dia-id';
  if(PV_MODE||VIEWER()!=='ella'||typeof bridge?.setFotoDiaCifrada!=='function')return;
  let busy=false, cleared=false, pendingClear=cambioLlave;
  const locked=()=>document.body.classList.contains('locked');
  const hidden=()=>['dos','ella'].includes(C.ocultas?.momentos);
  // Las fotos del repo conservan su ruta y las compartidas su id de gist.
  const identity=photo=>photo.own?photo.id:photo.id.slice(2);
  function clear(){
    const ok=typeof bridge.clearFotoDia!=='function'||bridge.clearFotoDia()===true;
    try{localStorage.removeItem(dayKey);localStorage.removeItem(photoKey)}catch(e){}
    cleared=ok;
    pendingClear=!ok;
    return ok;
  }
  async function push(){
    if(busy||document.hidden)return;
    busy=true;
    try{
      await GAL.ready;
      // Sin una lista conocida no se puede elegir la foto del día.
      if(pendingClear&&!clear())return;
      if(GAL.ok===false&&!GAL.indiceLocal)return;
      const today=DK(MXD());
      const photos=hidden()?[]:GAL.items.filter(photo=>!esVideoMomento(photo)&&publicadoHoy(photo,today))
        .sort((a,b)=>a.id.localeCompare(b.id));
      const previous=LS.get(photoKey), day=LS.get(dayKey);
      if(!photos.length){
        if((hidden()||GAL.ok!==false)&&(!cleared||previous||day))clear();
        return;
      }
      if(GAL.ok!==false&&((previous&&!photos.some(photo=>identity(photo)===previous))||(day&&!previous))){
        if(!clear())return;
      }else if(day===today&&previous)return;
      if(locked()||document.hidden)return;
      const photo=photos[Number(today.replaceAll('-',''))%photos.length];
      const src=await fuenteFotoGaleria(photo);
      if(!src)return;
      registrarUsoFoto(photo);
      let blob=await jpegFoto(src,600,.8);
      if(blob.size>300000)blob=await jpegFoto(src,420,.65);
      if(blob.size>300000)blob=await jpegFoto(src,300,.55);
      const base64=b64(new Uint8Array(await blob.arrayBuffer()));
      const id=identity(photo);
      if(base64.length>400000||DK(MXD())!==today||locked()||document.hidden||hidden()||
        !GAL.items.some(item=>!esVideoMomento(item)&&identity(item)===id&&publicadoHoy(item,today)))return;
      const date=photo.fecha||photo.d||(photo.a?DK(MXD(photo.a)):today);
      const caption=String(photo.pie||photo.titulo||photo.t||'').replace(/\s+/g,' ').trim();
      const text=String(caption||date).slice(0,60).replace(/[\uD800-\uDBFF]$/,'');
      if(bridge.setFotoDiaCifrada(base64,text)!==true)return;
      cleared=false;
      LS.set(photoKey,id);
      LS.set(dayKey,today);
    }catch(e){}finally{busy=false}
  }
  window.addEventListener('unlocked',push);
  window.addEventListener('foto-lista',push);
  window.addEventListener('indice-fotos',push);
  window.addEventListener('online',()=>setTimeout(push,0));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)push()});
  pollVisible(push,30000);
  push();
})();
