/* ====== ¿Quién elige hoy? ====== */
(function(){
  const $=id=>document.getElementById(id), me=VIEWER(), oth=me==='yo'?'ella':'yo', nm=w=>w==='yo'?C.yo:C.ella;
  const CATS=[['peli','peli','La peli'],['comida','comida','Dónde comer'],['musica','musica','La música'],['plan','planes','El plan'],['serie','serie','La serie']];
  const S=SHARED('elige.bin','e','elige-cache',400,render);
  let mounted=false;
  function render(){
    if(!mounted)return;
    const box=$('qeBox'), open=new Set([...box.querySelectorAll('details[open]')].map(d=>d.dataset.cat));
    box.replaceChildren();
    CATS.forEach(([k,e,t])=>{const L=S.all().filter(x=>!x.x&&x.c===k).sort((a,b)=>b.a-a.a), na=L.filter(x=>x.w==='ella').length, nj=L.filter(x=>x.w==='yo').length, last=L[0];
      const turn=na===nj?(last?(last.w==='yo'?'ella':'yo'):null):(na<nj?'ella':'yo');
      const d=document.createElement('div');d.className='qe-r';
      const status=turn?'Hoy elige '+esc(nm(turn)):'Nadie ha elegido';
      d.innerHTML=`<details data-cat="${k}"><summary>${icoSVG(e,20)}<span><b>${t}</b><small class="qe-t">${status}</small></span></summary><div class="qe-c">${esc(C.ella)}: ${na} y ${esc(C.yo)}: ${nj}${last?'. La última vez eligió '+esc(nm(last.w)):''}</div><div class="qe-b"></div></details>`;
      d.firstElementChild.open=open.has(k);
      const bb=d.querySelector('.qe-b');
      const add=w=>{if(PV_MODE)return;S.add({id:UID(),c:k,w,a:Date.now(),u:Date.now()});burst(6)};
      const btn=(parent,t,f,cls='')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=t;b.disabled=PV_MODE;b.onclick=()=>f(b);parent.append(b)};
      if(!turn)btn(d,'Sortear',b=>{b.disabled=true;b.textContent='…';setTimeout(()=>add(Math.random()<.5?'ella':'yo'),700)},'qe-sort');
      btn(bb,turn===me?'Ya elegí yo':turn?'Mejor elegí yo':'Elegí yo',()=>add(me));
      btn(bb,(turn===oth?'Ya eligió ':turn?'Mejor eligió ':'Eligió ')+nm(oth),()=>add(oth));
      box.append(d)});
  }
  LAZY('elige',()=>{
    mounted=true;
    render();
  });
})();
