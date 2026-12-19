/* ====== Fechas especiales solo en su temporada ====== */
(function(){
    const md=s=>{s=String(s||'');const m=+s.slice(5,7),d=+s.slice(8,10);return m&&d?[m,d]:null};
    const near=([mm,dd],before,after)=>{const n=MXD(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate());
      return [-1,0,1].some(o=>{const diff=Math.round((new Date(t.getFullYear()+o,mm-1,dd)-t)/864e5);return diff<=before&&diff>=-after})};
    const FV=id=>!!(C.fechasVer&&C.fechasVer[id]==='siempre');
    const apply=()=>[['cumple',md(C.cumple),30,2],['cumpleyo',md(C.cumpleYo),30,2],['aniversario',md(C.inicio),30,7]].forEach(([id,d,b,a])=>{const s=document.getElementById(id);if(s&&d)s.classList.toggle('fuera',!FV(id)&&!near(d,b,a))});
    apply(); pollVisible(apply,3600e3);
})();
