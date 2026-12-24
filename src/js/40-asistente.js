/* ====== Asistente: convierte una frase en un registro de «Mi día» o de lo que comparten ======
   Son reglas en el celular: no usa red ni guarda nada. Lo que no se entiende queda vacío para completarlo. */
const ASISTENTE=(()=>{
  const DIAS=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
  const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const NUM={un:1,una:1,uno:1,primero:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,quince:15,veinte:20,treinta:30};
  const CANTIDAD={...NUM,trece:13,catorce:14,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinticinco:25,cuarenta:40,cincuenta:50,
    sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,
    seiscientos:600,setecientos:700,ochocientos:800,novecientos:900,mil:1000};
  for(const p of ['un','una','uno','primero'])delete CANTIDAD[p];
  const dia=`(?:${DIAS.join('|')})`, mes=`(?:${MESES.join('|')}|setiembre)`, num=`(?:\\d{1,3}|${Object.keys(NUM).join('|')})`;
  const verbo='(?:(?:(?:agreg|anot|apunt|registr|guard|program|agend|cre)(?:as?|ar|u?es?)|anad(?:es?|ir|as?)|met(?:er?|es|as?)|inclu(?:ir|yes?|yas?)|pon(?:er|es|gas?)?|haz|haces)(?:me|nos|le)?|(?:hacer(?:me|nos)?|hagas?)(?= (?:una?|1|otr[oa]) ))';
  // Estos solo cuentan si después se dice qué crear: «genera un recordatorio», pero «configura la tele» es el pendiente.
  const crea=`(?:${verbo}|(?:(?:gener|sum|ingres|configur|elabor)(?:as?|ar|es?)|colo(?:c(?:as?|ar)|ques?)|establ(?:ecer?|eces|ezcas?))(?:me|nos|le)?)`;
  const agrega=`(?:${verbo}|nuev[oa]|quiero|necesito)`;
  const recordar='(?:recuerdame|recordar(?:me)?|avisar?me|acuerdame|acordarme|hazme acordar|me (?:recuerd|avis|acuerd)es?|(?:que )?no (?:se me (?:vaya a )?olvid(?:e|ar)|(?:me dejes|quiero|vaya a) olvidar(?:me)?))';
  // Lo que presenta el título: «que sea…», «que se llame…», «con el nombre de…».
  const pide='(?:\\b(?:quiero|quisiera|necesito|puedes|podrias)(?: que)? )?(?:\\b(?:me|te|nos) )?';
  const intro='(?:que (?:sean?|diga|se (?:llam|titul)[ae]|(?:me )?(?:recuerde|avise))|(?:llamad|titulad)[oa](?! (?:a|al|con|de)\\b)|con (?:el )?(?:titulo|nombre|texto)(?: de)?)(?=[ ,:]|$)';
  const enlace='(?: (?:de que|del?|para(?! las? (?:\\d|una\\b|dos\\b|tres\\b|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce))|que))?';
  const TIPOS=[
    ['rec','recordatorio|alarma|aviso'],['gasto','gasto'],['nota','nota'],['hab','habito'],
    ['pend','pendiente|tarea'],['venc','vencimiento'],['ev','evento'],['plan','plan'],
    ['peli','peli|pelicula|serie']
  ];
  // «…a la lista del súper», «…a nuestros planes», «…al calendario»: el destino manda sobre lo demás.
  const LUGARES=[
    ['ev','(?:al|en el|a nuestro|en nuestro) calendario'],
    ['pend','(?:a|en) (?:la lista de |los |mis )(?:pendientes|tareas)'],
    ['peli','(?:a|en) (?:la lista de |las |nuestras )?(?:pelis|peliculas|series)(?: y series)?'],
    ['plan','(?:a|en) (?:la lista de |los |nuestros )planes'],
    ['apr','(?:a|en) (?:la lista de |las |nuestras )?cosas (?:que|por|para) aprender'],
    ['lista','(?:a|en) (?:la|nuestra) lista(?: compartida)?(?: (?:del?|de la|para el|para la) (super|supermercado|compras|mandado|casa|viaje|otro|otros))?']
  ];
  // Nombres para bebé: «nuevo bebé Diego», «propón el nombre Sofía para niña», «agrega Mateo a los nombres de bebé».
  const propone=`(?:${crea}|propon(?:er|go|gas?|me)?|sugier[oe]|me gusta)`;
  const nene='(?:del |(?:de|para) (?:(?:el|la|un|una|nuestr[oa]) )?)(?:bebes?(?: (nin[oa]))?|(nin[oa])s?)';
  const BEBE=[
    `^(?:(?:me )?${propone} )?(?:(?:un|otro|el) )?(?:nuevo )?nombre ${nene}(?=$|[ ,:])(?: es(?= ))?`,
    `^(?:(?:me )?(?:${agrega}|${propone}) )?(?:(?:una?|otr[oa]|el|la) )?(?:nuevo|(nueva)) bebe(?: (nin[oa]))?(?=$|[ ,:])`,
    `^(?:me )?${propone} (?:(?:una?|otr[oa]) )?bebe(?: (nin[oa]))?(?=$|[ ,:])`,
    `,? (?:como|a|en) (?:la lista de )?(?:(?:los|nuestros|un) )?nombres? ${nene}$`
  ];
  const CATEGORIAS=[
    ['Comida','super|supermercado|comida|comer|restaurante|tacos?|cafes?|cena|desayuno|almuerzo|pizza|despensa|mercado|oxxo|tortas?|pan|tortillas|botanas?|helados?|sushi|hamburguesas?'],
    ['Transporte','gasolina|uber|didi|taxi|camion|metro|estacionamiento|casetas?|pasajes?|boletos? de (?:avion|autobus)|verificacion'],
    ['Casa','luz|agua|gas|renta|internet|telefono|predial|limpieza|muebles?|detergente|plomero|jabon'],
    ['Salud','doctora?|dentista|medicinas?|medicamentos?|farmacia|consulta|gimnasio|gym|vitaminas|lentes|analisis'],
    ['Gustos','cine|ropa|netflix|spotify|juegos?|regalos?|libros?|conciertos?|zapatos|tenis|maquillaje|flores|cervezas?']
  ];
  const n2=n=>String(n).padStart(2,'0');
  const clave=d=>d.getFullYear()+'-'+n2(d.getMonth()+1)+'-'+n2(d.getDate());
  const numero=t=>NUM[t]??Number(t);
  // Sin acentos ni mayúsculas, letra por letra: las posiciones coinciden con el texto original.
  const llano=t=>t.split('').map(c=>c.normalize('NFD')[0].toLowerCase()[0]).join('');
  const mayuscula=t=>t.charAt(0).toLocaleUpperCase('es-MX')+t.slice(1);

  function interpretar(frase,ahora=new Date(),forzado){
    let texto=String(frase||'').normalize('NFC').replace(/\s+/g,' ').trim(), plano=llano(texto);
    const saca=(re)=>{
      const m=new RegExp(re).exec(plano);
      if(!m)return null;
      const fin=m.index+m[0].length;
      texto=(texto.slice(0,m.index)+' '+texto.slice(fin)).replace(/^ /,'');
      plano=(plano.slice(0,m.index)+' '+plano.slice(fin)).replace(/^ /,'');
      return m;
    };
    saca('[.!?]+$');
    saca('(?:^|,? )(?:por favor|porfa(?:vor)?)(?:,? |$)');
    saca('^(?:(?:oye|hola|eh+|ey|bueno|ok|okey|asistente|a ver|haz(?:me)? (?:el |un )?favor de)[, ]+)+');
    // «¿Me puedes recordar…?», «quiero que me pongas…»: queda solo la orden.
    saca(`^¿?(?:me )?(?:puedes|podrias|quiero|quisiera|queremos|necesito|me gustaria|ayudame a)(?: que)?(?= (?:(?:me )?${crea}|${recordar}) )`);
    saca('^ +');
    if(!plano.trim())return null;
    if(!forzado&&/^¿|^(?:cuantos?|cuantas?|cuando|cual|borra|elimina|quita|edita|cambia|busca|abre|muestra|marca)(?:me)? /.test(plano))return null;

    /* ---- Qué es ---- */
    let k=null, sub='', nombrado=false, genero='ambos';
    if(!new RegExp(`^(?:${recordar}|recuerda|(?:gaste|pague|anota que|apunta que)\\b)`).test(plano)){
      let nombre=null;
      for(const re of BEBE)if(nombre=saca(re))break;
      if(!nombre&&new RegExp(`^(?:${propone} )?(?:el )?nombre `).test(plano))nombre=saca(` ${nene}$`);
      if(nombre){
        k='bebe';nombrado=true;
        const g=nombre.slice(1).find(Boolean);
        if(g)genero=/^n(?:ina|ueva)/.test(g)?'nina':'nino';
        saca(`^[ ,:]*(?:${propone}(?= ))?[ ,:]*`);saca('^(?:(?:el )?nombre(?: de)?|a)(?= )');
      }
      if(!k)for(const [tipo,re] of LUGARES){
        const m=saca('\\b'+re+'(?= |,|:|$)');
        if(m){k=tipo;sub=m[1]||'';saca('^[ ,:]+');saca(`^${agrega}(?= |$)`);saca('^[ ,:]+');break}
      }
      const m=!k&&saca(`^(?:${agrega} )?(?:una |la )?(?:nueva )?lista `+'(?:del?|de la|para el|para la) (super|supermercado|compras|mandado|casa|viaje)(?= |,|:|$)');
      if(m){k='lista';sub=m[1];nombrado=true}
      if(!k&&/^(?:(?:queremos|quiero que|vamos a|hay que|tenemos que|agregar?) )?aprend(?:er|amos)(?: |$)/.test(plano)&&
        /^(?:queremos|quiero que|vamos)|\bjuntos\b/.test(plano)){
        k='apr';saca('^(?:queremos|quiero que|vamos a|hay que|tenemos que|agregar?)(?= )');saca('\\bjuntos(?= |,|$)');
      }
      if(!k&&saca('^(?:quiero|queremos|hay que|tenemos que|vamos a) ver (?:(?:la|una) )?(?:peli|pelicula|serie)(?= )(?: de(?= ))?'))k='peli';
    }
    if(k==='bebe'){}
    else if(k){if(saca(`^(?:(?:un|una|el|la) )?(?:nuev[oa] )?(?:${TIPOS.find(([t])=>t===k)?.[1]||'cosa'})(?= |:|$)[:,]?(?: (?:de|para)(?= ))?`))nombrado=true}
    else for(const [tipo,nombres] of TIPOS){
      if(saca(`^(?:(?:me )?(?:${crea}|${agrega}) )?(?:(?:una?|1|otr[oa]|el|la|mi|como) )?(?:nuev[oa] )?(?:${nombres})(?=$|[ ,:])[,:]?(?: ${intro})?${enlace}(?=[ ,:]|$)`)){k=tipo;nombrado=true;break}
    }
    if(!k){
      if(saca(`(?:\\b${recordar}|^recuerda)${enlace}(?= |$)`))k='rec';
      // «Mañana a las 5 ponme un recordatorio para…»
      else if(saca(`${pide}\\b${crea} (?:un |una )?(?:${TIPOS[0][1]})(?: ${intro})?${enlace}(?= |$)`)){k='rec';nombrado=true}
      else if(/\b(?:vencen?|caducan?|expiran?)\b/.test(plano))k='venc';
      else if(saca('^(?:me )?(?:gaste|pague|compre|costo)(?= |$)'))k='gasto';
      // Con otro verbo también se entiende: «mándame un recordatorio para…», «activa una alarma a las 7».
      else if(!/^(?:cancel|desactiv|compr|gast|pag|no )/.test(plano)&&(saca(`${pide}(?:\\b(?!(?:hoy|manana|tarde|noche|mediodia|semana|mes|${DIAS.join('|')}) )[a-z]+ )?\\b(?:un|1|otro) (?:nuevo )?recordatorio(?: ${intro})?${enlace}(?=[ ,:]|$)`)||
        saca(`^(?:me )?(?:activ|mand|envi|dej|prend|da|fij)[a-z]* (?:una?|1|otr[oa]) (?:nuev[oa] )?(?:${TIPOS[0][1]})(?: ${intro})?${enlace}(?=[ ,:]|$)`))){k='rec';nombrado=true}
      else if(saca('^(?:(?:anota|apunta|escribe)(?:me)?|toma(?:r)? nota(?: de)?)(?: que)?(?= |$)'))k='nota';
      else if(saca('^(?:queremos|vamos a|hagamos|algun dia|tenemos ganas de)(?= |$)'))k='plan?';
      else if(saca('^tenemos(?= )(?! que )'))k='ev';
      else if(saca('^(?:tengo que|tenemos que|hay que|debo|necesito|me falta|agrega(?:r|me)?|pon(?:me)?|anade|agend(?:a|ar)(?:me)?(?: una?)?)(?= |$)'))k='pend?';
      else k=/\$ ?\d|\d ?pesos\b/.test(plano)?'gasto':'pend?';
    }
    if(forzado)k=forzado;
    const v={k:k==='pend?'?'pend':k==='plan?'?'plan':k,t:''};
    const limpio=()=>{
      if(nombrado)while(saca(`^[ ,:]*(?:(?:para|y|de) +)*${intro}`));
      if(/^(?:rec|pend\??|ev)$/.test(k))saca('^[ ,:]*(?:(?:que|y) +)?(?:tengo que|tenemos que|hay que|debo|debemos)(?= )');
      let t=texto.replace(/\s+/g,' ').replace(/ ([,.])/g,'$1').trim(), antes;
      do{antes=t;t=t.replace(/^(?:que|de que|de|del|para|y)\s+|^[\s,.:;-]+|[\s,:;-]+$|\s+(?:que|de|del|para|por|en|el|la|a|y|con|cada)$/gi,'')}while(t!==antes);
      return mayuscula(t);
    };
    if(k==='nota'){
      v.b=limpio();
      v.t=v.b.length>40?v.b.slice(0,41).replace(/\s+\S*$/,'')+'…':v.b;
      return v;
    }
    if(k==='lista'){
      // Una cosa por renglón: «leche, huevos y pan».
      saca(`^[ ,:]*(?:${intro}|con)(?= )`);saca('^ +');
      saca('^(?:falta(?:n|r)?|comprar)(?= )');
      v.t=limpio().split(/\s*,\s*(?:[ye]\s+)?|\s+[ye]\s+/i).filter(Boolean).map(mayuscula).join('\n');
      v.c=/^(casa|viaje|otro)/.exec(sub)?.[1]||'super';
      return v;
    }
    if(k==='bebe'){
      v.t=limpio().split(' ').map(p=>/^(?:de|del|la)$/.test(p)?p:mayuscula(p)).join(' ');
      v.g=genero;
      return v;
    }
    if(['hab','pend','plan','peli','apr'].includes(k)){
      if(k==='hab')saca('(?:todos los dias|cada dia|diario|diariamente)');
      v.t=limpio();
      return v;
    }

    /* ---- Cantidad ---- */
    const pasado=k==='gasto';
    // «Mil doscientos cincuenta»: algunos teclados escriben la cantidad con palabras.
    const enPalabras=(inicio='')=>{
      const una=`(?:${Object.keys(CANTIDAD).join('|')})`;
      const m=saca(`${inicio}\\b${una}(?: (?:y )?${una})*(?: ?pesos)?(?= |,|$)`);
      if(!m)return null;
      let total=0, grupo=0;
      for(const p of m[0].match(new RegExp(una+'(?![a-z])','g'))){
        if(p==='mil'){total=(grupo||1)*1000;grupo=0}else grupo+=CANTIDAD[p];
      }
      return [m[0],String(total+grupo)];
    };
    const monto=()=>{
      const cifra='(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?![\\d/:])( mil(?: (\\d{1,3}))?(?![\\d,.]))?';
      const cola='(?: ?(?:pesos|varos|mxn))?(?: con (\\d{1,2})(?: centavos)?(?= |$))?(?: ?pesos)?';
      const m=saca('\\$ ?'+cifra+cola)||saca('(?<![\\d/:])'+cifra+' ?(?:pesos|varos|mxn)(?: con (\\d{1,2})(?: centavos)?)?');
      if(m)return m;
      sacaFecha();
      // «Compré 2 cafés por 90»: el precio va después; «gasté 90 en 2 cafés»: va antes.
      return (/^compre\b/.test(llano(frase.trim()))&&saca('\\b(?:por|en|a) '+cifra+cola))||enPalabras('^ *')||saca('(?<![\\d/:])'+cifra+cola)||enPalabras();
    };

    /* ---- Fecha ---- */
    const hoy=new Date(ahora.getFullYear(),ahora.getMonth(),ahora.getDate());
    const mas=n=>new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+n);
    const real=(y,m,d)=>{const f=new Date(y,m,d);return f.getMonth()===m&&f.getDate()===d?f:null};
    let fecha=null, fin=null, hora=null, rep='', aviso='', revisada=false;
    // Sin año: la más cercana hacia adelante, o hacia atrás en los gastos.
    const cercana=(m,d,y)=>{
      if(y)return real(y<100?2000+y:y,m,d);
      for(let i=0;i<5;i++){
        const f=real(hoy.getFullYear()+(pasado?-i:i),m,d);
        if(f&&(pasado?f<=hoy:f>=hoy))return f;
      }
      return null;
    };
    const diaDelMes=d=>{
      for(let i=0;i<4;i++){
        const f=real(hoy.getFullYear(),hoy.getMonth()+(pasado?-i:i),d)||(()=>{
          const x=new Date(hoy.getFullYear(),hoy.getMonth()+(pasado?-i:i),1);return real(x.getFullYear(),x.getMonth(),d)})();
        if(f&&(pasado?f<=hoy:f>=hoy))return f;
      }
      return null;
    };
    const semana=(nombre,conHoy)=>{
      const n=(DIAS.indexOf(nombre)-hoy.getDay()+7)%7;
      return pasado?mas(n?n-7:-7):mas(n||(conHoy?0:7));
    };
    function sacaFecha(){
      if(revisada)return;
      revisada=true;
      let m;
      if(!pasado){
        if(m=saca(`\\b(?:cada|todos los) (\\d{1,2}) de (${mes})(?= |,|$)`)){rep='anio';fecha=cercana(mesDe(m[2]),+m[1])}
        else if(m=saca('(?:\\bel )?(?:\\b(?:dia|dias) )?(\\d{1,2}) (?:de cada mes|de todos los meses)(?= |,|$)')||saca('\\bcada (?:dia )(\\d{1,2})(?: del mes)?(?= |,|$)')){rep='mes';fecha=diaDelMes(+m[1])}
        else if(saca(`\\b(?:de )?lunes a (?:viernes|sabado|domingo)(?= |,|$)|\\bcada ${num} (?:dias|horas|semanas|meses|minutos)(?= |,|$)|\\bentre semana(?= |,|$)|\\b(?:cada |todos los |los |el )?${dia}s?(?:, ${dia}s?)*,? y (?:los |el )?${dia}s?(?= |,|$)`))
          aviso='Esa repetición todavía no se puede. Elige una de la lista.';
        else if(m=saca(`\\b(?:cada|todos los) (${dia})s?(?= |,|$)`)||saca(`\\blos (${dia})s?(?= |,|$)`)){rep='semana';fecha=semana(m[1],true)}
        else if(saca('\\b(?:todos los dias|cada dia|diariamente|a diario|diario)(?= |,|$)')){rep='dia';fecha=hoy}
        else if(saca('\\b(?:cada semana|semanalmente|todas las semanas)(?= |,|$)'))rep='semana';
        else if(saca('\\b(?:cada mes|mensualmente|todos los meses)(?= |,|$)'))rep='mes';
        else if(saca('\\b(?:cada ano|anualmente|todos los anos)(?= |,|$)'))rep='anio';
      }
      if(k==='ev'&&(m=saca(`\\bdel? (?:dia )?(\\d{1,2}|primero|uno)(?: de (${mes}))? al? (?:dia )?(\\d{1,2}) de (${mes})(?:,? (?:de |del )?(\\d{4}))?(?= |,|$)`))){
        fecha=cercana(mesDe(m[2]||m[4]),numero(m[1]),+m[5]||0);
        if(fecha){
          fin=real(fecha.getFullYear(),mesDe(m[4]),+m[3]);
          if(fin&&fin<fecha)fin=real(fecha.getFullYear()+1,mesDe(m[4]),+m[3]);
        }
      }
      else if(m=saca(`(?:\\bel )?(?:\\b${dia},? )?(?:\\bdia )?(?<!\\d)(\\d{1,2}|primero|uno) de (${mes})(?:,? (?:de |del )?(\\d{4}))?(?= |,|$)`))fecha=cercana(mesDe(m[2]),numero(m[1]),+m[3]||0)||fecha;
      else if(m=saca('(?:\\bel )?(?<!\\d)(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{4}|\\d{2}))?(?!\\d)'))fecha=(+m[2]>=1&&+m[2]<=12&&cercana(+m[2]-1,+m[1],+m[3]||0))||fecha;
      else if(saca('\\bpasado manana(?= |,|$)'))fecha=mas(2);
      else if(saca('\\b(?:antier|anteayer)(?= |,|$)'))fecha=mas(-2);
      else if(saca('\\bayer(?= |,|$)'))fecha=mas(-1);
      else if(saca('\\bhoy(?: mismo)?(?= |,|$)'))fecha=hoy;
      else if(saca('(?<!\\b(?:la|esta) )\\bmanana(?= |,|$)'))fecha=mas(1);
      else if(m=saca(`\\b(?:en|dentro de) (${num}) (dias?|semanas?|mes(?:es)?|anos?)(?= |,|$)`)){
        const n=numero(m[1]);
        if(/^dia/.test(m[2]))fecha=mas(n);
        else if(/^sem/.test(m[2]))fecha=mas(7*n);
        else{
          const total=hoy.getMonth()+(/^mes/.test(m[2])?n:12*n), ultimo=new Date(hoy.getFullYear(),total+1,0).getDate();
          fecha=new Date(hoy.getFullYear(),total,Math.min(hoy.getDate(),ultimo));
        }
      }
      else if(saca('\\b(?:a |en |el )?fin(?:es)? de(?:l)? mes(?= |,|$)'))fecha=new Date(hoy.getFullYear(),hoy.getMonth()+1,0);
      else if(saca('\\b(?:(?:en )?(?:el|este) )?fin de semana(?= |,|$)'))fecha=semana('sabado',true);
      else if(saca('\\b(?:en )?(?:la )?(?:proxima semana|semana que viene|semana que entra)(?= |,|$)'))fecha=mas(7);
      else if(m=saca(`(?:\\b(?:el|este|para el) )?(?:\\bproximo )?\\b(${dia})(?: pasado| proximo| que viene| que entra)?(?= |,|$)`)){if(!rep)fecha=semana(m[1])}
      else if(m=saca('\\bel (?:dia )?(\\d{1,2})(?= |,|$)(?! ?(?:pesos|a\\.? ?m|p\\.? ?m))'))fecha=diaDelMes(+m[1])||fecha;
    }
    const mesDe=t=>t==='setiembre'?8:MESES.indexOf(t);

    if(k==='gasto'){
      const m=monto();
      if(m){
        let n=Number(/^\d{1,3}(?:,\d{3})+/.test(m[1])?m[1].replace(/,/g,''):m[1].replace(',','.'));
        if(m[2])n=n*1000+Number(m[3]||0);
        if(m[4])n=Math.floor(n)+Number(m[4].padEnd(2,'0'))/100;
        v.n=n.toFixed(2);
      }
      sacaFecha();
      v.f=clave(fecha||hoy);
      let t=limpio(), antes;
      do{antes=t;t=t.replace(/^(?:en|de|del|por|para|con|a|al|el|la|los|las|un|una|unos|unas|mi|mis)\s+/i,'')}while(t!==antes);
      v.t=mayuscula(t);
      const p=llano(v.t);
      v.c=CATEGORIAS.find(([,re])=>new RegExp(`(?:^|[^a-z])(?:${re})(?![a-z])`).test(p))?.[0]||'Otro';
      return v;
    }

    if(k==='venc'){
      sacaFecha();
      saca('\\b(?:(?:se|me) )?(?:vencen?|caducan?|expiran?)(?= |,|$)');
      v.f=fecha?clave(fecha):'';
      let t=limpio();
      t=t.replace(/^(?:(?:mi|mis|el|la|los|las|de|del|que)\s+)+/i,'');
      v.t=mayuscula(t);
      return v;
    }

    /* ---- Hora ---- */
    const parte='(?: ?(a\\.? ?m\\.?|p\\.? ?m\\.?)(?![a-z])| (?:de|en|por) la (manana|tarde|noche|madrugada)(?= |,|$)| del dia(?= |,|$)(?! \\d))';
    const minutos='(?::(\\d{2})| y (media|cuarto|\\d{1,2})(?= |,|$)| (menos cuarto))?';
    let relativa=null;
    const rel=saca('\\b(?:en|dentro de) (?:(media hora|un cuarto de hora)|(\\d{1,3}|una?|dos|tres|cuatro|cinco|seis|diez|quince|veinte|treinta) (minutos?|horas?)( y media)?)(?= |,|$)');
    if(rel){
      const mins=rel[1]?(rel[1][0]==='m'?30:15):numero(rel[2])*(/^h/.test(rel[3])?60:1)+(rel[4]?30:0);
      relativa=new Date(ahora.getTime()+mins*6e4);
    }
    let m=saca(`\\b(?:a|para|desde|como a) las? (\\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?!\\d)${minutos}(?: ?(?:horas|hrs?|en punto)(?= |,|$))?${parte}?`)
      ||saca(`(?<![\\d/$.,])(\\d{1,2})(?::(\\d{2}))?()()${parte}`)||saca('(?<![\\d/$.,])(\\d{1,2}):(\\d{2})(?!\\d)');
    let h=null, min=0, cuando='';
    if(m){
      h=numero(m[1]);
      min=m[2]?+m[2]:m[3]==='media'?30:m[3]==='cuarto'?15:m[3]?+m[3]:0;
      if(m[4]){h=(h+23)%24||12;min=45}
      cuando=m[5]?(m[5][0]==='a'?'manana':'tarde'):m[6]||'';
      if(h>23||min>59)h=null;
    }else if(saca('\\b(?:al|a) mediodia(?= |,|$)')){h=12;cuando='tarde'}
    else if(saca('\\ba (?:la )?medianoche(?= |,|$)')){h=12;cuando='noche'}
    // «mañana en la tarde a las 5»: la parte del día puede ir separada de la hora.
    const suelta=saca('\\b(?:(?:en|por) la|esta) (manana|tarde|noche|madrugada)(?= |,|$)');
    if(suelta&&!cuando)cuando=suelta[1];
    sacaFecha();
    if(suelta&&!fecha&&!rep&&/^esta/.test(suelta[0]))fecha=hoy;
    // Sin hora exacta: es hoy, y la hora la elige la persona.
    if(saca('\\b(?:al rato|en un rato|mas tarde|mas al rato)(?= |,|$)')&&!fecha&&!rep)fecha=hoy;
    let otroDia=false;
    if(h===null&&cuando&&!relativa)h={manana:9,tarde:16,noche:20,madrugada:5}[cuando];
    else if(h!==null&&h<=12){
      if(cuando==='tarde')h=h===12?12:h+12;
      else if(cuando==='noche'){if(h===12){h=0;otroDia=true}else if(h>=5)h+=12}
      else if(cuando)h=h===12?0:h;
      // Una cena o el cine a las 8 son de noche aunque no se diga.
      else if(h>=7&&h<=11&&/\b(?:cenar?|cine|fiesta|concierto|posada|teatro|antro|bar)\b/.test(plano))h+=12;
      else if(h>=1&&h<=6)h+=12;
      else if(h>=7&&h<=11&&!rep&&!aviso&&(!fecha||+fecha===+hoy)&&new Date(+hoy).setHours(h,min)<=+ahora)h+=12;
    }
    if(relativa){fecha=relativa;hora=n2(relativa.getHours())+':'+n2(relativa.getMinutes())}
    else if(h!==null){
      hora=n2(h)+':'+n2(min);
      if(!fecha)fecha=!rep&&new Date(+hoy).setHours(h,min)<=+ahora&&!otroDia?mas(1):hoy;
      if(otroDia&&!rep)fecha=new Date(fecha.getFullYear(),fecha.getMonth(),fecha.getDate()+1);
    }else if(rep&&!fecha)fecha=hoy;

    // Sin decir qué es: con fecha u hora es recordatorio (o evento, si es de los dos); si no, pendiente o plan.
    if(/\?$/.test(k)&&!fecha&&!hora&&!rep&&!aviso){v.t=limpio();return v}
    v.k=k==='ev'||k==='plan?'?'ev':'rec';v.t=limpio();v.f=fecha?clave(fecha):'';v.h=hora||'';v.rep=rep;
    if(v.k==='ev'){
      v.ff=fin?clave(fin):'';
      if(rep==='dia'){v.rep='';aviso='El calendario no repite cada día. Elige otra opción de la lista.'}
    }
    if(aviso)v.aviso=aviso;
    return v;
  }
  return {interpretar};
})();
