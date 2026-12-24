/* ====== Pantalla para hablar ======
   Android oye y manda el volumen y el texto; aquí solo se dibuja la onda. Va antes de boot() porque el widget
   abre la página como ventana flotante (FLOTA) y se empieza a escuchar mientras lo demás termina de cargar. */
const FLOTA=document.documentElement.classList.contains('flotante');
const VOZ=(()=>{
  let d, oido='', espera=0, terminada=false, recibir=null, pendiente=null;
  const barras=[.4,.6,.8,.95,.75,1,.7,.9,.8,.55,.4];
  const boton=(icono,nombre,onclick,extra='')=>h('button',{type:'button',class:'voz-boton'+extra,'aria-label':nombre,onclick,html:icoSVG(icono,28)});
  const cerrar=()=>{oido='';if(d?.open)d.close()};
  function crear(){
    d=h('dialog',{id:'vozEscucha',tabindex:'-1',autofocus:'','aria-label':'Asistente de voz. Te escucho',
      // Tocar fuera de la barra cancela.
      onclick:e=>{if(e.target===d)cerrar()},onclose:()=>{
      clearTimeout(espera);
      if(terminada)return;
      try{AndroidApp.oirFin(false)}catch(e){}
      if(FLOTA&&!document.querySelector('dialog[open]'))AndroidApp.flotaFin('');
    }},h('div',{class:'voz-barra'},boton('x','Cancelar',cerrar),
      h('div',{class:'voz-onda','aria-hidden':'true'},barras.map((n,i)=>h('i',{style:`--n:${n};--i:${i}`}))),
      boton('mic','Listo',listo,' voz-listo')));
    document.body.append(d);
    // En la ventana flotante el botón Atrás lo atiende Android.
    if(!FLOTA)NAV_HISTORY.watchDialog(d);
  }
  // A veces Android no contesta al terminar: entonces se usa lo último que se alcanzó a oír.
  function listo(){
    try{AndroidApp.oirFin(true)}catch(e){}
    clearTimeout(espera);
    espera=setTimeout(()=>{if(d.open)window.__voz(oido)},2500);
  }
  window.__vozParcial=t=>{if(d?.open)oido=String(t)};
  window.__vozNivel=n=>{if(d?.open)d.style.setProperty('--voz',n)};
  // Android sigue con la ventana de Google o ya apagó el micrófono: solo se quita esta.
  window.__vozCerrar=()=>{terminada=true;cerrar()};
  // Respuesta de Android: el texto, vacío si no se dijo nada, o null si el celular no tiene servicio de voz.
  window.__voz=texto=>{
    // Android a veces oye la frase mientras se habla y al final contesta vacío: vale lo que se oyó.
    const dicho=String(texto||oido).trim().slice(0,300);
    clearTimeout(espera);
    if(!recibir){
      // Falta terminar de abrir la página: la onda sigue a la vista. Si no lo logra, se sigue en la app completa.
      pendiente=[dicho,texto===null];
      d?.style.setProperty('--voz',0);
      setTimeout(()=>{if(!recibir)AndroidApp.flotaApp()},12000);
      return;
    }
    terminada=true;
    // Se abre otra ventana enseguida: se quita del historial sin volver atrás, para no cerrar la nueva.
    if(d?.open&&!FLOTA)NAV_HISTORY.close(d.id,true);
    cerrar();
    recibir(dicho,texto===null);
  };
  function escuchar(){
    if(AndroidApp.oir()!==true)return false;
    if(!d)crear();
    oido='';terminada=false;d.style.setProperty('--voz',0);
    if(!d.open)d.showModal();
    return true;
  }
  return {escuchar,alOir(fn){
    recibir=fn;
    // Se espera a que la página acabe de prepararse (el candado también atiende esto).
    if(pendiente)setTimeout(()=>window.__voz(pendiente[1]&&!pendiente[0]?null:pendiente[0]));
  }};
})();
if(FLOTA){
  // Solo se ven la voz y su formulario: ninguna otra ventana de la página se abre encima.
  const abrir=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(){if(['vozEscucha','miDiaEditor'].includes(this.id))abrir.call(this)};
  VOZ.escuchar()||AndroidApp.flotaApp();
}
