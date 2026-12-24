/* ====== Adjuntos de «Mis notas» ======
   Cada archivo se cifra con su propia llave, que solo viaja dentro de la nota (cifrada con la llave personal).
   Primero queda en el celular y después se manda, así que se puede guardar sin internet. */
const ADJUNTOS=(()=>{
  // Es el tamaño que ya usan los videos de Momentos con el mismo guardado.
  const MAX=5*1024*1024, PARTE=700*1024, local=id=>'n:'+id;
  const llave=k=>crypto.subtle.importKey('raw',Uint8Array.from(atob(k),c=>c.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt']);
  let enviando=false;

  // Las imágenes se reducen; lo que no se pueda leer como imagen se guarda tal cual.
  async function preparar(file){
    let blob=file, n=file.name||'Archivo';
    if(/^image\/(?!gif|svg)/.test(file.type))try{blob=await jpegFoto(file,1600);n=n.replace(/\.[^.]*$/,'')+'.jpg'}catch(e){}
    if(!blob.size)throw new Error('«'+n+'» está vacío.');
    if(blob.size>MAX)throw new Error('«'+n+'» pesa más de 5 MB.');
    return {blob,n:n.slice(-120)};
  }
  async function guardar({blob,n}){
    const bytes=crypto.getRandomValues(new Uint8Array(32)), iv=crypto.getRandomValues(new Uint8Array(12));
    const ad={id:UID(),n,m:blob.type||'application/octet-stream',s:blob.size,k:b64(bytes)};
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await llave(ad.k),await blob.arrayBuffer());
    const cifrado=await new Blob([iv,ct]).arrayBuffer();
    await fotosSinRed.save(local(ad.id),cifrado);
    if(!await fotosSinRed.tiene(local(ad.id)))throw new Error('No hay espacio en este celular para guardar «'+n+'».');
    return ad;
  }
  async function leer(ad){
    let cifrado=await fotosSinRed.get(local(ad.id));
    if(!cifrado){
      if(!ad.g)throw new Error('Todavía no termina de enviarse desde el otro celular.');
      cifrado=await new Blob(await GG.partes(ad.g)).arrayBuffer();
      void fotosSinRed.save(local(ad.id),cifrado);
    }
    const u=new Uint8Array(cifrado);
    return new Blob([await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},await llave(ad.k),u.subarray(12))],{type:ad.m});
  }
  // Si no se alcanza a borrar en internet, lo que queda ya no se puede abrir: su llave se fue con la nota.
  function borrar(lista){
    for(const ad of lista||[]){
      void fotosSinRed.quitar(local(ad.id));
      if(ad.g)GG.removePhoto(ad.g).catch(()=>{});
    }
  }
  const buscar=id=>PRIVADO.all().find(x=>x.ad?.some(a=>a.id===id));
  async function enviar(){
    if(enviando||PV_MODE||!GG.on||!PRIVADO.disponible())return;
    enviando=true;
    const vistos=new Set();
    try{
      for(let ad;ad=PRIVADO.all().flatMap(x=>x.ad||[]).find(a=>!a.g&&!vistos.has(a.id));){
        vistos.add(ad.id);
        const cifrado=await fotosSinRed.get(local(ad.id));
        if(!cifrado)continue;
        const g=await GG.newPhoto(new Blob([cifrado]),PARTE), nota=buscar(ad.id);
        if(nota)PRIVADO.put({...nota,ad:nota.ad.map(a=>a.id===ad.id?{...a,g}:a)});
        else GG.removePhoto(g).catch(()=>{});
      }
      GG.ok('notas:adjuntos');
    }catch(e){GG.retry('notas:adjuntos',enviar)}
    finally{enviando=false}
  }
  if(!PV_MODE){
    PRIVADO.on(enviar);
    window.addEventListener('online',enviar);
  }
  return {preparar,guardar,leer,borrar};
})();
