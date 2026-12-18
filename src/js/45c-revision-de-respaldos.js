function backupReview(){
  const allowed=()=>!PV_MODE&&VIEWER()==='yo';
  if(!allowed())return null;
  const input=h('input',{type:'file',accept:'.json,application/json',hidden:true});
  const status=h('div',{class:'ed-note',role:'status'});
  const results=h('ul',{class:'ed-note'});
  const button=h('button',{type:'button',class:'ed-btn',onclick:()=>{if(allowed())input.click()}},'Revisar un respaldo');
  const frame=()=>new Promise(resolve=>setTimeout(resolve,0));
  const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
  async function bytes(text){
    const encoded=text.trim();
    const output=new Uint8Array(Math.floor(encoded.length*3/4));
    let offset=0;
    for(let i=0;i<encoded.length;i+=262144){
      const block=atob(encoded.slice(i,i+262144));
      for(let j=0;j<block.length;j++)output[offset++]=block.charCodeAt(j);
      await frame();
    }
    if(offset<28)throw new Error('Archivo incompleto');
    return output.subarray(0,offset);
  }
  input.onchange=async()=>{
    const file=input.files[0];
    input.value='';
    if(!file||!allowed()||button.disabled)return;
    button.disabled=true;results.replaceChildren();
    status.className='ed-note';status.textContent='Leyendo el respaldo…';
    try{
      await frame();
      const backup=await new Response(file).json();
      const date=new Date(backup?.fecha);
      if(backup?.tipo!=='respaldo-nuestro-lugar'||backup.v!==2||typeof backup.fecha!=='string'||isNaN(date)||
        (backup.dataBin!==undefined&&typeof backup.dataBin!=='string')||typeof backup.nota!=='string'||!record(backup.gist)||!record(backup.media))
        throw new Error('Formato');
      const shared=Object.entries(backup.gist);
      const media=Object.values(backup.media);
      if(shared.some(([,content])=>typeof content!=='string')||media.some(parts=>
        !record(parts)||Object.values(parts).some(content=>typeof content!=='string')))
        throw new Error('Formato');
      const files=backup.dataBin?[['data.bin',backup.dataBin],...shared]:shared;
      const entries=files.map(([name,content])=>[name,content,true]).concat(media.flatMap((parts,i)=>Object.entries(parts).map(
        ([name,content])=>['Adjunto '+(i+1)+' · '+name,content])));
      const summary=date.toLocaleString('es-MX',{dateStyle:'long',timeStyle:'short'})+
        ' · '+files.length+' archivos · '+media.length+' fotos y audios';
      let checked=0, passed=0, authFailures=0;
      const ids=new Set(), decoder=new TextDecoder();
      for(const [name,content,isIndex] of entries){
        if(!allowed()||!input.isConnected)return;
        status.textContent=summary+' · Revisando '+(checked+1)+'/'+entries.length+'…';
        await frame();
        let ok=false;
        try{
          const plain=await decBuf(await bytes(content));
          if(isIndex)backupAttachments(name,JSON.parse(decoder.decode(plain)),ids);
          ok=true;passed++;
        }
        catch(e){if(e.name==='OperationError')authFailures++}
        results.append(h('li',null,(ok?'✓ ':'✗ ')+name));
        checked++;
      }
      let message=entries.length?'Archivos descifrados '+passed+'/'+entries.length:'El respaldo está vacío';
      if(!passed&&authFailures)message='Este respaldo es de otra llave o sus archivos están dañados';
      const missing=[...ids].filter(id=>!Object.hasOwn(backup.media,id)||!backup.media[id]['f.bin']?.trim()).length;
      const omissions=[];
      if(!backup.dataBin)omissions.push('falta data.bin');
      if(missing)omissions.push(missing===1?'falta 1 adjunto':'faltan '+missing+' adjuntos');
      status.textContent=summary+' · '+message+(omissions.length?' · Respaldo incompleto ('+omissions.join(', ')+')':'');
      if(passed!==entries.length||omissions.length)status.className='ed-note bad';
    }catch(e){
      status.className='ed-note bad';status.textContent='No pude leer un respaldo válido';
    }finally{button.disabled=false}
  };
  return h('div',null,button,input,status,results);
}

