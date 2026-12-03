/* ---------- Buscador de secciones, mensajes y cartas ---------- */
(function(){
  const aliases={chat:'mensajes chat platicar',vales:'vales cupones',cancion:'música canciones canción',
    momentos:'fotos galería',carta:'cartas',cartames:'cartas',abrela:'cartas',avisos:'avisos campana'};
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
  const title=s=>s?.querySelector(':scope>h2')?.textContent.trim()||'';
  function excerpt(t,q){
    const at=norm(t).indexOf(q);
    if(!q||at<0)return esc(t.slice(0,80))+(t.length>80?'…':'');
    // Traduce las posiciones normalizadas al texto original, incluidos los acentos combinados.
    const offsets=[];
    let pos=0;
    for(const ch of t.match(/[^\u0300-\u036f][\u0300-\u036f]*|[\u0300-\u036f]+/gu)||[]){
      for(let j=0;j<norm(ch).length;j++)offsets.push(pos);
      pos+=ch.length;
    }
    const first=offsets[at], end=offsets[at+q.length]??t.length;
    const left=Math.max(0,first-Math.max(0,Math.floor((80-end+first)/2)));
    const right=Math.min(t.length,Math.max(end,left+80));
    return (left?'…':'')+esc(t.slice(left,first))+'<mark>'+esc(t.slice(first,end))+'</mark>'+esc(t.slice(end,right))+(right<t.length?'…':'');
  }
  function letters(){
    const now=MXD(), today=DK(now);
    const out=indexNotes().map(x=>({id:'buzon',t:x.t,a:x.a}));
    out.push(...indexDuoLetters(),{id:'escribir',t:FILL(C.cartaSola)});
    if(today.slice(5)===String(C.cumple||'').slice(5))
      out.push({id:'cumple',t:FILL(C.cartaCumple),a:now.getTime()});
    if(today.slice(5)==='02-14'&&VIEWER()==='ella')
      out.push({id:'sanvalentin',t:FILL(C.cartaSanValentin),a:now.getTime()});
    return out;
  }
  window.IDX_OPEN=()=>{
    const locked=()=>document.body.classList.contains('locked');
    if(locked())return;
    const ov=h('div',{class:'idx-ov'}), panel=h('div',{class:'idx-p'});
    const input=h('input',{type:'search',placeholder:'Buscar secciones, mensajes o cartas…','aria-label':'Buscar secciones, mensajes o cartas'});
    const list=h('div',{class:'idx-l'});
    const lockObserver=new MutationObserver(()=>{if(locked())close()});
    function close(){
      lockObserver.disconnect();
      ov.remove();
    }
    const visible=s=>{
      if(!s||s.hidden||s.classList.contains('fuera')||s.classList.contains('oculta'))return false;
      const flag=C.ocultas?.[s.id];
      return flag!=='dos'&&(flag!=='ella'||VIEWER()!=='ella');
    };
    function select(item){
      close();
      if(locked())return;
      if(item.id==='avisos'){document.querySelector('body>.bell')?.click();return}
      setTimeout(()=>{
        if(locked())return;
        if(item.label)document.getElementById(item.id)?.querySelector(':scope>.dp-chips button[data-p=a]')?.click();
        GOTO(item.id);
      },30);
    }
    function group(name,rows,q){
      if(!rows.length)return;
      list.append(h('div',{class:'idx-g'},name));
      rows.slice(0,8).forEach(item=>{
        const button=h('button',{type:'button',onclick:()=>select(item)});
        if(item.label)button.append(h('span',null,item.label));
        if(item.a)button.append(h('small',null,fmtDia(item.a)));
        button.append(h(item.label?'div':'span',{html:excerpt(item.t,q)}));
        list.append(button);
      });
    }
    function draw(){
      if(locked()){close();return}
      list.replaceChildren();
      const q=norm(clean(input.value));
      const matches=t=>norm(t).includes(q);
      const secs=[...document.querySelectorAll('main section[id]')].filter(visible).flatMap(s=>{
        const name=title(s), sub=clean(s.querySelector(':scope>.sub')?.textContent);
        if(!name||!matches(name+' '+sub+' '+(aliases[s.id]||'')))return [];
        return [{id:s.id,t:matches(name)?name:matches(sub)?name+' · '+sub:name}];
      });
      if(document.querySelector('body>.bell')&&matches(aliases.avisos))secs.push({id:'avisos',t:'Avisos'});
      group('Secciones',secs,q);
      if(q.length>=2){
        if(visible(document.getElementById('chat'))){
          const chat=indexChat().map(x=>({id:'chat',label:x.w==='yo'?C.yo:C.ella,t:clean(x.t),a:x.a}));
          group('Chat',chat.filter(x=>matches(x.t)).sort((a,b)=>b.a-a.a),q);
        }
        const cards=letters().flatMap(x=>{
          const sec=document.getElementById(x.id), t=clean(x.t);
          return visible(sec)&&t&&matches(t)?[{...x,t,label:title(sec)}]:[];
        });
        group('Cartas',cards.sort((a,b)=>(b.a||0)-(a.a||0)),q);
      }
      if(!list.children.length)list.append(h('div',{class:'idx-g'},'No encontré nada con eso'));
    }
    input.oninput=draw;
    input.onkeydown=e=>{if(e.key==='Escape')close()};
    ov.onclick=e=>{if(e.target===ov)close()};
    panel.append(input,list);ov.append(panel);document.body.append(ov);
    lockObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
    draw();
  };
})();
} /* fin de boot() */
