async function fuenteFotoGaleria(photo){
  if(esVideoMomento(photo))return '';
  if(photo.own&&!photo.src)return GAL.loadPhoto?.(photo.id)||'';
  const state=repoPhotoStates.get(photo.src);
  return state?state.url||await loadRepoPhoto(photo.src)||'':photo.src||'';
}

/* Ya no hay widgets: en la app vieja se borra una vez la foto que guardaba el widget. */
(function(){
  const b=window.AndroidApp;
  try{localStorage.removeItem('foto-dia-cifrada-d');localStorage.removeItem('foto-dia-id')}catch(e){}
  if(PV_MODE||typeof b?.clearFotoDia!=='function')return;
  let hecho=false;
  const go=()=>{if(hecho)return;try{hecho=b.clearFotoDia()===true}catch(e){}};
  go(); window.addEventListener('unlocked',go);
})();
