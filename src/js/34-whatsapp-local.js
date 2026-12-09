/* Importaciones privadas. El índice y cada página se cifran por separado. */
const WA_LIMIT=30*1024*1024, WA_TEXT_LIMIT=8*1024*1024, WA_PAGE=128;
const waSizeError=()=>new Error('El texto del chat supera el límite de 8 MB.');
const waYield=()=>new Promise(resolve=>setTimeout(resolve,0));
const WA_CRC=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^(0xedb88320&-(n&1));
  return n;
});
function waCRC(crc,bytes){
  for(const byte of bytes)crc=(crc>>>8)^WA_CRC[(crc^byte)&255];
  return crc;
}
async function leerWhatsApp(file){
  if(!file.size||file.size>WA_LIMIT)throw new Error('El archivo debe pesar entre 1 byte y 30 MB.');
  const raw=await file.arrayBuffer();
  const view=new DataView(raw);
  if(!/\.zip$/i.test(file.name)&&!/zip/i.test(file.type)&&
     !(view.byteLength>=4&&view.getUint32(0,true)===0x04034b50)){
    if(raw.byteLength>WA_TEXT_LIMIT)throw waSizeError();
    return {bytes:raw,name:file.name};
  }

  // EOCD y directorio central. El tamaño central también funciona con descriptores de datos.
  const zipError=()=>new Error('El ZIP está dañado o usa un formato incompatible.');
  let end=view.byteLength-22;
  const limit=Math.max(0,end-65535);
  while(end>=limit&&(view.getUint32(end,true)!==0x06054b50||end+22+view.getUint16(end+20,true)!==view.byteLength))end--;
  if(end<limit||view.getUint16(end+4,true)||view.getUint16(end+6,true))throw zipError();
  const entries=view.getUint16(end+10,true), size=view.getUint32(end+12,true), offset=view.getUint32(end+16,true);
  if(entries===65535||entries!==view.getUint16(end+8,true)||offset+size>end)throw zipError();
  let cursor=offset, selected=null;
  const decoder=new TextDecoder();
  for(let i=0;i<entries;i++){
    if(cursor+46>offset+size||view.getUint32(cursor,true)!==0x02014b50)throw zipError();
    const length=view.getUint16(cursor+28,true);
    const next=cursor+46+length+view.getUint16(cursor+30,true)+view.getUint16(cursor+32,true);
    if(next>offset+size)throw zipError();
    const path=decoder.decode(new Uint8Array(raw,cursor+46,length));
    const name=path.split(/[\\/]/).pop();
    if(/\.txt$/i.test(name)&&!path.startsWith('__MACOSX/')&&!name.startsWith('._')){
      const rank=/^_chat\.txt$/i.test(name)?2:/whatsapp|chat/i.test(name)?1:0;
      const plain=view.getUint32(cursor+24,true);
      if(!selected||rank>selected.rank||(rank===selected.rank&&plain>selected.plain)){
        selected={name,rank,plain,flags:view.getUint16(cursor+8,true),method:view.getUint16(cursor+10,true),
          crc:view.getUint32(cursor+16,true),packed:view.getUint32(cursor+20,true),start:view.getUint32(cursor+42,true),disk:view.getUint16(cursor+34,true)};
      }
    }
    cursor=next;
  }
  if(!selected)throw new Error('El ZIP no contiene un chat .txt.');
  const {name,plain,packed,start,flags,method,disk,crc}=selected;
  if(plain>WA_TEXT_LIMIT)throw waSizeError();
  if(disk||flags&1||start+30>offset||view.getUint32(start,true)!==0x04034b50||
    view.getUint16(start+8,true)!==method||(view.getUint16(start+6,true)&1))throw zipError();
  const data=start+30+view.getUint16(start+26,true)+view.getUint16(start+28,true);
  if(data+packed>offset)throw zipError();
  if(!(flags&8)&&(view.getUint32(start+14,true)!==crc||
    view.getUint32(start+18,true)!==packed||view.getUint32(start+22,true)!==plain))throw zipError();
  if(method===0){
    if(plain!==packed||((waCRC(-1,new Uint8Array(raw,data,packed))^-1)>>>0)!==crc)throw zipError();
    return {bytes:raw.slice(data,data+packed),name:name.toLowerCase()==='_chat.txt'?file.name:name};
  }
  if(method!==8)throw zipError();
  let inflater;
  try{inflater=new DecompressionStream('deflate-raw')}
  catch(e){throw new Error('No se puede descomprimir este ZIP en este navegador. Extrae el .txt e impórtalo directamente.')}
  const reader=new Blob([new Uint8Array(raw,data,packed)]).stream().pipeThrough(inflater).getReader();
  const bytes=new Uint8Array(plain);
  let written=0, checksum=-1;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(written+value.length>plain)throw zipError();
      checksum=waCRC(checksum,value);
      bytes.set(value,written);
      written+=value.length;
    }
    if(written!==plain||((checksum^-1)>>>0)!==crc)throw zipError();
  }catch(e){await reader.cancel().catch(()=>{});throw zipError()}
  return {bytes:bytes.buffer,name:name.toLowerCase()==='_chat.txt'?file.name:name};
}

const WhatsAppLocal=(()=>{
  const DB='nl-whatsapp-cifrado-v1';
  let opening, connection, namespace;
  const decoder=new TextDecoder(), encoder=new TextEncoder();
  const valid=()=>!PV_MODE&&cacheVigente();
  const usable=()=>valid()&&!document.body.classList.contains('locked');
  const requireSession=(check=usable)=>{if(!check())throw new Error('Sesión cerrada')};
  const prefixFor=key=>crypto.subtle.digest('SHA-256',encoder.encode('whatsapp:'+key))
    .then(bytes=>b64(new Uint8Array(bytes))+':');
  const prefix=()=>namespace||(namespace=prefixFor(KEY_B64));
  const range=base=>IDBKeyRange.bound(base,base+'\uffff');
  const encrypt=async value=>(await encBuf(encoder.encode(JSON.stringify(value)))).buffer;
  const unpack=async (bytes,decrypt=decBuf)=>JSON.parse(decoder.decode(await decrypt(bytes)));
  function close(){
    connection?.close();
    opening=connection=null;
  }
  function open(check){
    requireSession(check);
    if(!opening)opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(DB,2);
      request.onupgradeneeded=()=>{
        for(const store of ['indice','textos','paginas'])
          if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store);
      };
      request.onsuccess=()=>{
        if(!check()){request.result.close();opening=null;reject(new Error('Sesión cerrada'));return}
        connection=request.result;
        connection.onversionchange=close;
        resolve(connection);
      };
      request.onerror=()=>{opening=null;reject(request.error)};
    });
    return opening;
  }
  async function transact(stores,mode,run,check=usable){
    const db=await open(check);
    requireSession(check);
    const result=await new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,mode);
      tx.onabort=()=>reject(tx.error);
      const request=run(tx);
      tx.oncomplete=()=>resolve(request?.result);
    });
    requireSession(check);
    return result;
  }
  const get=(store,key,check)=>transact([store],'readonly',tx=>tx.objectStore(store).get(key),check);
  const pageKey=(key,n)=>key+':'+n;
  async function prepare(bytes,check=usable){
    requireSession(check);
    if(bytes.byteLength>WA_TEXT_LIMIT)throw waSizeError();
    const head=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));
    const encoding=head[0]===255&&head[1]===254?'utf-16le':head[0]===254&&head[1]===255?'utf-16be':'utf-8';
    const source=window.ChatParser.stream(new TextDecoder(encoding).decode(bytes),200000,4000);
    const pages=[], days=new Map();
    let batch=[], index=0, last=null;
    for(let step=source.next();;step=source.next()){
      if(step.done){
        if(batch.length)pages.push(await encrypt(batch));
        requireSession(check);
        if(!index)throw new Error('No se encontraron mensajes con formato de WhatsApp.');
        return {info:{...step.value,dateIndex:Array.from(days,([dayKey,index])=>({dayKey,index}))},
          pages,last};
      }
      const msg=step.value;
      if(!msg){await waYield();requireSession(check);continue}
      if(!days.has(msg.dayKey))days.set(msg.dayKey,index);
      index++;last=msg;
      batch.push(msg);
      if(batch.length===WA_PAGE){
        pages.push(await encrypt(batch));
        requireSession(check);
        batch=[];
      }
    }
  }
  async function commit(key,meta,pages,previous,check=usable){
    const bytes=await encrypt(meta);
    return transact(['indice','textos','paginas'],'readwrite',tx=>{
      const index=tx.objectStore('indice'), texts=tx.objectStore('textos'), data=tx.objectStore('paginas');
      if(previous){
        texts.delete(previous);
        if(previous!==key){
          index.delete(previous);
          data.delete(range(previous+':'));
        }
      }
      index.put(bytes,key);
      pages?.forEach((page,n)=>data.put(page,pageKey(key,n)));
    },check);
  }
  function invalidate(){
    close();
    window.dispatchEvent(new Event('chats-locales-invalidados'));
  }
  window.addEventListener('cerrar-chats-locales',invalidate);
  window.addEventListener('storage',e=>{
    if((e.key===null||e.key==='app-key')&&!valid())invalidate();
  });
  return {
    prepare,
    async all(){
      const current=await prefix();
      const keys=await transact(['indice'],'readonly',tx=>tx.objectStore('indice').getAllKeys());
      const entries=[];
      for(const key of keys){
        const id=key.slice(key.indexOf(':')+1);
        const opaque={id,key,title:'Chat importado',locked:true,last:0,created:0};
        let meta;
        if(key.startsWith(current))try{meta=await unpack(await get('indice',key))}catch(e){}
        requireSession();
        entries.push(meta?{...meta,key}:opaque);
      }
      return entries;
    },
    async upgrade(chat){
      if(chat.locked||chat.info)return chat;
      const bytes=await get('textos',chat.key);
      const {info,pages}=await prepare(await decBuf(bytes));
      const updated={...chat,info};
      await commit(chat.key,updated,pages,chat.key);
      return updated;
    },
    async read(chat,n){
      requireSession();
      const page=await unpack(await get('paginas',pageKey(chat.key,n)));
      requireSession();
      return page;
    },
    async save(meta,pages){
      const key=await prefix()+meta.id;
      await commit(key,meta,pages);
      return {...meta,key};
    },
    remove(chat){
      return transact(['indice','textos','paginas'],'readwrite',tx=>{
        tx.objectStore('indice').delete(chat.key);
        tx.objectStore('textos').delete(chat.key);
        tx.objectStore('paginas').delete(range(chat.key+':'));
      });
    },
    async rotate(previousKey){
      if(!previousKey||!valid()||!window.indexedDB)return;
      const [before,after]=await Promise.all([prefixFor(previousKey),prefix()]);
      if(before===after)return;
      if(indexedDB.databases&&!(await indexedDB.databases()).some(db=>db.name===DB))return;
      const oldKey=await crypto.subtle.importKey('raw',b64uDec(previousKey),'AES-GCM',false,['decrypt']);
      const decrypt=buf=>{
        const bytes=new Uint8Array(buf);
        return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},oldKey,bytes.subarray(12));
      };
      const keys=await transact(['indice'],'readonly',tx=>tx.objectStore('indice').getAllKeys(range(before)),valid);
      for(const key of keys){
        try{
          const meta=await unpack(await get('indice',key,valid),decrypt);
          const next=after+meta.id;
          let pages=[];
          if(meta.info){
            for(let n=0;n<Math.ceil(meta.info.count/WA_PAGE);n++){
              const rows=await unpack(await get('paginas',pageKey(key,n),valid),decrypt);
              pages.push(await encrypt(rows));
            }
          }else{
            const parsed=await prepare(await decrypt(await get('textos',key,valid)),valid);
            pages=parsed.pages;
            meta.info=parsed.info;
          }
          delete meta.key;
          await commit(next,meta,pages,key,valid);
        }catch(e){if(!valid())break} // Conserva el original si falla la migración.
      }
    }
  };
})();
