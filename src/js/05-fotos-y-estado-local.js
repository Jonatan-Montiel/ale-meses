const PENDIENTE_SIN_RED='Pendiente, se manda al volver internet';
const SIN_ESPACIO='No hay espacio en este celular: no cierres la app hasta que vuelva internet';

async function jpegFoto(source,max,quality=.82){
  let bitmap, url;
  try{
    if(typeof source!=='string'&&typeof createImageBitmap==='function'){
      try{bitmap=await createImageBitmap(source,{imageOrientation:'from-image'})}catch(e){}
    }
    if(!bitmap){
      url=typeof source==='string'?source:URL.createObjectURL(source);
      const img=new Image();
      await new Promise((resolve,reject)=>{
        img.onload=resolve;
        img.onerror=()=>reject(new Error('formato'));
        img.src=url;
      });
      bitmap=img;
    }
    const width=bitmap.naturalWidth||bitmap.width, height=bitmap.naturalHeight||bitmap.height;
    const scale=Math.min(1,max/Math.max(width,height)), canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('formato')),'image/jpeg',quality);
    });
  }finally{
    bitmap?.close?.();
    if(url&&typeof source!=='string')URL.revokeObjectURL(url);
  }
}

function datosLocales(key){
  try{
    const items=leerCacheLocal(key);
    return Array.isArray(items)?items.filter(x=>x&&typeof x==='object'):[];
  }catch(e){return []}
}

function publicadoHoy(item,today){
  return (typeof pubOk==='function'?pubOk(item):true)&&!(item.desde&&item.desde>today);
}
