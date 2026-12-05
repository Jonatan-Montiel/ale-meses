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
const RICH=x=>esc(FILL(x)).replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/\n/g,'<br>');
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
document.getElementById('letterBody').innerHTML=FILL(C.carta).split(/\n\s*\n/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('');
document.getElementById('secretTxt').innerHTML=RICH(C.secreto);
document.getElementById('prizeE').textContent=C.rasca.emoji; document.getElementById('prizeT').textContent=FILL(C.rasca.titulo); document.getElementById('prizeX').textContent=FILL(C.rasca.texto);
document.getElementById('skySub').textContent=fdate(C.inicio)+' en Ciudad de México';
{const h=+C.horaCielo.slice(0,2), mi=C.horaCielo.slice(3,5); const hh=h%12||12; document.getElementById('skyTxt').textContent=`Así estaban las estrellas sobre nosotros a las ${hh}${mi!=='00'?':'+mi:''} de la ${h<12?'mañana':(h<19?'tarde':'noche')} del día que empezó todo`}
document.getElementById('capTxt').textContent='Se abre el '+fdate(C.capsula.fecha);
document.getElementById('finalQ').innerHTML=RICH(C.fraseFinal);
const photoURL=p=>/^(https?:|data:|blob:)/.test(p)?p:p;
