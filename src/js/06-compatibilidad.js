/* ====== Datos y destinos de versiones anteriores ====== */
const seccionesRetiradas=new Set([
  'hoy','tablero','pense','racha','resumen','mapa','insignias',
  'animo','termo','sello','horoscopo','noches','undia','detalles',
  'carta','cartames','juntos','buzon','diario','escribir','polaroid',
  'razones','galleta','medidor','botella','pizarra','abrazo','luna',
  'cielo','sorpresas','arbol','constelacion','capsula','albumes','historia',
  'libro','rasca','debo','fotoreto','memorama','rompecabezas','adivina',
  'recetas','reto','deseos','viene','bingo','p-frase','p-creditos',
  'p-wa','p-vernos','p-secreto','voz'
]);
const avisosRetirados=new Set([
  ...seccionesRetiradas,'nota','notas','vernos','sorpresa','insignia','dibujo','dibujos',
  'detalle','deseo','receta','secreto','chat','zumbido'
]);
const tipoAvisoRetirado=tipo=>avisosRetirados.has(tipo)||/^dt-/.test(tipo)||
  /^pj-(?!vale$|carta$)/.test(tipo);
const archivosRetirados=new Set([
  'racha','insignias','detalles','sellos','fotoreto','dibujos','botella',
  'debo','animo','deseos','diario','retos','recetas','notas',
  'noches','albumes','historia','bingo','juntos','pense','voz'
]);
const esPendienteGitHub=k=>{
  const archivo=k?.match(/^gg-pend:(.+)\.bin$/)?.[1];
  return Boolean(archivo&&!archivosRetirados.has(archivo)&&!/^chat-\d{4}-\d{2}$/.test(archivo));
};
// Algunos tipos antiguos compartían canal con las cartas, los vales, el audio o las fotos.
const duoDestinoAviso=texto=>{
  if(/cumpleaños/i.test(texto))return 'cumpleyo';
  if(/Ábrela cuando/i.test(texto))return 'abrela';
  if(/\bvales?\b/i.test(texto))return 'vales';
  if(/cartas nuevas|regalo de Nochebuena/i.test(texto))return 'abrela';
  return null;
};
function avisoRetirado(tipo,texto=''){
  if(tipoAvisoRetirado(tipo))return true;
  if(tipo==='parajon')return !duoDestinoAviso(String(texto));
  if(tipo==='like')return /notita|dibujito|carta del mes|mensaje de voz/i.test(texto);
  if(tipo==='recuerdo')return /diario|álbum|reto de fotos/i.test(texto);
  return false;
}
// Puente conservado para enlaces de Detalles de versiones anteriores.
window.DT_GO=()=>GOTO('inicio');
