/* La página solo existe dentro de las apps: en un navegador se muestra el aviso y no se carga nada más. */
if(!window.AndroidApp){
  document.title='No disponible';
  document.body.innerHTML='<main class="sin-app"><h1>Esta página ya no está disponible</h1></main>';
  window.stop(); // corta la lectura del documento: lo que sigue no se ejecuta
}

/* Ajustes que se aplican antes del primer pintado. */
const tamanosLetra=Object.freeze({'1':'Normal','1.15':'Grande','1.3':'Más grande'});
let tamanoLetra='1';
try{
  const guardado=localStorage.getItem('tamano-letra');
  if(Object.prototype.hasOwnProperty.call(tamanosLetra,guardado))tamanoLetra=guardado;
}catch(e){}
function aplicarTamanoLetra(tamano){
  document.documentElement.style.setProperty('--escala-letra',tamano);
  document.documentElement.toggleAttribute('data-letra-grande',tamano!=='1');
}
aplicarTamanoLetra(tamanoLetra);

document.body.dataset.t='negro';
// El widget de Android abre la página como ventana transparente sobre la pantalla de inicio.
try{if(window.AndroidApp?.flotante?.()===true&&!/[?&]pv=1\b/.test(location.search))document.documentElement.classList.add('flotante')}catch(e){}
