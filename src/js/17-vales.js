const COUPONS=C.vales.map(o=>[o.emoji,FILL(o.titulo),FILL(o.detalle)]);
(function(){
  const VK=RK+'.'+(C.reinicioVales||0), LK='vales-ale-'+VK, key=c=>c[0]+'|'+c[1];
  let st={}; try{st=JSON.parse(localStorage.getItem(LK)||'{}')||{}}catch(e){}
  if(Object.keys(st).some(k=>/^\d+$/.test(k))){const n={};Object.keys(st).forEach(k=>{if(/^\d+$/.test(k)&&st[k]&&COUPONS[k])n[key(COUPONS[k])]={on:1,t:Date.now(),u:Date.now()}});st=n}
  const save=()=>{if(PV_MODE)return;try{localStorage.setItem(LK,JSON.stringify(st))}catch(e){}};
  const cwrap=document.getElementById('coupons'), els={};
  let mounted=false;
  function paint(){if(!mounted)return;COUPONS.forEach(c=>{const k=key(c),el=els[k],x=st[k],on=!!(x&&x.on);
    el.classList.toggle('used',on); el.querySelector('.c-btn').textContent=on?'Usado':'Canjear';
    el.querySelector('.c-when').textContent=on&&x.t?('Canjeado el '+fmtDia(x.t)):''})}
  const mergeSt=(a,b)=>{const m=Object.assign({},a);Object.keys(b||{}).forEach(k=>{if(!m[k]||(b[k].u||0)>(m[k].u||0))m[k]=b[k]});return m};
  async function sync(){ if(!GG.on)return; try{await GG.update('vales.bin',r=>{st=mergeSt(st,(r&&r.rk===VK)?r.v:{});save();return {rk:VK,v:st}}); paint(); GG.ok('vales')}catch(e){GG.retry('vales',sync)} }
  GG.pending('vales.bin',sync,1800);
  async function refresh(){ if(!GG.on)return; try{const r=await GG.pull('vales.bin'); if(r&&r.rk===VK){st=mergeSt(st,r.v);save();paint()}}catch(e){} }
  LAZY('vales',()=>{
    COUPONS.forEach(c=>{
      const k=key(c), el=document.createElement('div'); el.className='coupon'; els[k]=el;
      el.innerHTML=`<div class="c-emoji">${iconoVale(c[0],c[1])}</div><div class="c-body"><div class="c-title">Vale por: ${esc(c[1])}</div><div class="c-sub">${esc(c[2])}</div><div class="c-when"></div></div><button class="c-btn">Canjear</button><div class="stamp">CANJEADO ♥</div>`;
      el.querySelector('.c-btn').addEventListener('click',()=>{
        const on=!(st[k]&&st[k].on); st[k]={on:on?1:0,t:on?Date.now():0,u:Date.now()}; save(); paint();
        if(on){burst(15); avisar(`🎟️ ${C.ella} canjeó un vale: ${c[1]} ${c[0]}`,'vale')}
        sync();
      });
      cwrap.appendChild(el);
    });
    mounted=true;paint();
  });
  refresh(); document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();
