/* ====== Datos base ====== */
const START=new Date(C.inicio+'T00:00:00-06:00');
const SY=+C.inicio.slice(0,4), SM=+C.inicio.slice(5,7), SD=+C.inicio.slice(8,10);
const MXNOW=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Mexico_City'}));
const monthsAt=d=>(d.getFullYear()-SY)*12+(d.getMonth()+1-SM)-(d.getDate()<SD?1:0);
const MONTHS=Math.max(1,monthsAt(MXNOW));
const NUMW=['cero','un','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte','veintiún','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve','treinta','treinta y un','treinta y dos','treinta y tres','treinta y cuatro','treinta y cinco','treinta y seis'];
const MW=NUMW[MONTHS]||String(MONTHS), MWC=MW.charAt(0).toUpperCase()+MW.slice(1);
const MESES=MONTHS===1?'mes':'meses';
const TOQ=MONTHS===1?'Un toque para un mes':`${MWC} toques para ${MW} meses`;
const FILL=x=>String(x??'').replace(/\{ella\}/g,C.ella).replace(/\{yo\}/g,C.yo).replace(/\{meses\}/g,MONTHS+' '+MESES).replace(/\{Meses\}/g,(MONTHS===1?'Un':MWC)+' '+MESES).replace(/\{toques\}/g,TOQ);
const INI=(C.ella[0]||'A').toUpperCase()+' ♥ '+(C.yo[0]||'J').toUpperCase();
const SIGN='— '+C.yo+' ♥';
const RK=String(C.reinicio||'');
const CUTOF=k=>+C[k]||0, NEWER=(x,k)=>((x.a||x.u||0)>CUTOF(k));
const MESN=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fdate=d=>{const [y,m,dd]=d.split('-').map(Number);return `${dd} de ${MESN[m-1]} de ${y}`};
document.title=C.ella+' & '+C.yo+' ♥';
/* cada quien ve primero el nombre del otro: Jon ve «Ale & Jon», Ale ve «Jon & Ale» */
{const ella=VIEWER()==='ella';
document.getElementById('heroName').textContent=ella?C.yo:C.ella;
document.getElementById('heroMe').textContent=ella?C.ella:C.yo;}
document.getElementById('since').textContent=`desde el ${SD} de ${MESN[SM-1]} de ${SY}`;
document.getElementById('vinylLabel').textContent=INI;
document.getElementById('songTitle').textContent=C.cancion.titulo;
document.getElementById('songArtist').textContent=C.cancion.artista;
document.getElementById('playSong').href=C.cancion.link||'#';
const photoURL=p=>/^(https?:|data:|blob:)/.test(p)?p:p;
