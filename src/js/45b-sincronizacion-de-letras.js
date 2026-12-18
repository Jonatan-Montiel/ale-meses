let activeSongStop=null;
function claimSongAudio(stop){
  if(activeSongStop&&activeSongStop!==stop)activeSongStop();
  activeSongStop=stop;
}
function makeLetraSync(ta,getAudioURL,onChange,{shared=false}={}){
  const missingAudio=shared?'Primero elige un archivo de audio.':'Primero sube la canción (MP3).';
  const saveHint=shared?'Toca «Guardar» para compartirla.':'Publica los cambios.';
  const complete='Letra sincronizada. '+(shared?saveHint:'Publica los cambios para que aparezca en la app.');
  const msg=h('div',{class:'ed-note',role:'status'}), box=h('div',{style:'display:none;margin-top:10px;border:1.5px dashed var(--borde);border-radius:14px;padding:12px'});
  const au=h('audio',{controls:true,preload:'none',style:'width:100%'});
  const now=h('div',{style:'margin:10px 0 6px;font-weight:700;text-align:center;min-height:2.6em'}), nxt=h('div',{style:'opacity:.6;text-align:center;font-size:13px;min-height:1.4em'});
  const tap=h('button',{class:shared?'btn small':'ed-btn',type:'button',style:'width:100%;padding:16px;font-size:16px'},'Empezar');
  const undo=h('button',{class:shared?'btn small alt':'ed-add',type:'button'},'Deshacer'), done=h('button',{class:shared?'btn small alt':'ed-add',type:'button'},'Cerrar');
  box.append(au,now,nxt,tap,h('div',{style:'display:flex;gap:8px;margin-top:8px'},undo,done));
  let lines=[], stamps=[], i=0, snap='', request=0;
  const fmt=t=>{const cs=Math.round(t*100);return '['+String(Math.floor(cs/6000)).padStart(2,'0')+':'+((cs%6000)/100).toFixed(2).padStart(5,'0')+']'};
  const show=()=>{now.textContent=i<lines.length?'Toca cuando empiece: «'+lines[i]+'»':'¡Listo! Ya quedó toda la letra';nxt.textContent=i+1<lines.length?'después: '+lines[i+1]:'';
    tap.textContent=au.paused&&!stamps.length?'Empezar':(i<lines.length?'Ahora':'Guardar en la letra');undo.disabled=!stamps.length};
  const write=()=>{let k=0;const out=parseLetra(snap).map(x=>{if(x.h)return '['+x.h+']';const t=k<stamps.length?stamps[k]:x.t;k++;return t!=null?fmt(t)+' '+x.s:x.s});const value=out.join('\n');if(ta.maxLength>=0&&value.length>ta.maxLength){msg.textContent='La letra con tiempos rebasa el límite de '+ta.maxLength+' caracteres.';msg.className='ed-note bad';return false}ta.value=value;onChange();return true};
  const finish=()=>{au.pause();box.style.display='none';ta.readOnly=false};
  const stop=()=>au.pause();
  const start=h('button',{class:shared?'btn small alt':'ed-add',type:'button'},'Sincronizar la letra con la canción');
  start.addEventListener('click',async e=>{e.preventDefault();const load=getAudioURL(), current=++request;
    snap=ta.value;lines=parseLetra(snap).filter(x=>x.s).map(x=>x.s);
    if(!lines.length){msg.textContent='Primero pega la letra arriba.';msg.className='ed-note bad';return}
    if(!load){msg.textContent=missingAudio;msg.className='ed-note bad';return}
    msg.textContent='Cargando la canción…';msg.className='ed-note';
    start.disabled=true;ta.readOnly=true;
    let u='';try{u=await load()}catch(e){}if(current!==request)return;
    start.disabled=false;ta.readOnly=false;if(!u){msg.textContent='No se pudo cargar la canción.';msg.className='ed-note bad';return}
    msg.textContent='Dale «Empezar» y toca «Ahora» justo cuando empiece cada línea. Si te equivocas, «Deshacer» regresa la canción un poquito.';
    au.src=u;stamps=[];i=0;ta.readOnly=true;box.style.display='block';show()});
  tap.addEventListener('click',e=>{e.preventDefault();
    if(au.paused&&!stamps.length&&i===0){au.currentTime=0;au.play().catch(()=>{});show();return}
    if(i<lines.length){const t=au.currentTime;if(stamps.length&&t<=stamps[stamps.length-1]+.05){msg.textContent='Ese toque quedó antes que la línea anterior. Deja que avance la canción o usa «Deshacer».';msg.className='ed-note bad';return}
      stamps.push(t);i++;if(i===lines.length)au.pause();show();return}
    if(!write())return;finish();msg.textContent=complete;msg.className='ed-note ok'});
  undo.addEventListener('click',e=>{e.preventDefault();if(!stamps.length)return;const t=stamps.pop();i--;au.currentTime=Math.max(0,t-3);if(au.paused)au.play().catch(()=>{});show()});
  done.addEventListener('click',e=>{e.preventDefault();finish();if(stamps.length&&write()){msg.textContent=stamps.length<lines.length?'Guardé los tiempos de '+stamps.length+' líneas (las demás conservan los que tenían). '+saveHint:complete;msg.className='ed-note ok'}});
  au.addEventListener('play',()=>{claimSongAudio(stop);show()});au.addEventListener('pause',show);
  return {elements:[start,box,msg],reset(){
    request++;finish();start.disabled=false;au.removeAttribute('src');au.load();
    if(activeSongStop===stop)activeSongStop=null;
    msg.textContent='';msg.className='ed-note';
  }};
}

