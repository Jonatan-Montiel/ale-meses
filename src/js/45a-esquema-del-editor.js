/* =====================================================================
   EDITOR
   ===================================================================== */
const SCHEMA=[
  {g:'General'},
  {t:'Página inactiva',special:'inactiva'},
  {t:'Ocultar secciones',special:'ocultas'},
  {t:'Importar listas',special:'importarListas'},
  {t:'Saber si usa la app',special:'actividad'},
  {t:'Nombres, fecha y candado',f:[['ella','Su nombre','text'],['yo','Tu nombre (firma)','text'],['nombreCompleto.yo','Tu nombre completo (sale junto a tu foto de perfil)','text'],['nombreCompleto.ella','Nombre completo de {ella} (sale junto a su foto de perfil)','text'],['inicio','Fecha en que empezó todo','date'],['pin','Código del candado (4 números)','text']]},
  {g:'Inicio'},
  {t:'Mensaje del día',sec:'hoy',f:[['pantallaDia.ella','Mostrar a {ella} el mensaje de hoy en grande la primera vez que desbloquee cada día','switch'],['pantallaDia.yo','Mostrarme el mensaje de hoy en grande la primera vez que desbloquee cada día','switch'],['mensajeFijo','Texto debajo del mensaje en la pantalla del día','textarea',2],['mensajesDia','Mensajes del día','list']]},
  {t:'Programados',f:[['programados','','programados']]},
  {t:'Horóscopo del amor',sec:'horoscopo',f:[['horoscopo','Predicciones (salen dos distintas cada día; puedes usar {ella} y {yo})','list']]},
  {t:'Reto de fotos (uno por semana)',sec:'fotoreto',f:[['retosFoto','Temas (cambia cada lunes)','list']]},
  {t:'¿Quién es más probable que…?',sec:'probable',f:[['probable','Preguntas (una distinta cada día; escribe solo el final, ej. «se quede dormido viendo una peli»)','list']]},
  {t:'Buenas noches (11 pm – 5 am)',f:[['modoNoche.on','Mostrar el mensaje de buenas noches','switch'],['buenasNoches','Mensajes de «Buenas noches» para Ale (uno distinto cada noche)','list']]},
  {t:'Cumpleaños de Ale',sec:'cumple',f:[['cumple','Fecha de su cumpleaños (el año no importa)','date'],['cartaCumple','Carta de cumpleaños (se abre solo ese día). Deja una línea vacía entre párrafos','textarea',8]]},
  {t:'Cumpleaños de Jon',sec:'cumpleyo',f:[['cumpleYo','Tu fecha de cumpleaños (el año no importa)','date']]},
  {t:'Fechas especiales',label:'San Valentín',sec:'sanvalentin',f:[['cartaSanValentin','Carta de San Valentín para Ale (se abre el 14 de febrero)','textarea',6]]},
  {t:'Racha de visitas',sec:'racha',f:[['racha','Premios por días seguidos','objlist',[['dias','Días seguidos (número)','text'],['emoji','Emoji','text'],['titulo','Título','text'],['texto','Texto del premio','textarea',2]]]]},
  {t:'¿Cómo te sientes hoy?',sec:'animo',f:[['animo','Caritas y lo que le respondes','objlist',[['emoji','Emoji','text'],['nombre','Cómo se siente','text'],['respuesta','Lo que le respondes','textarea',2]]]]},
  {t:'Pregunta del día',sec:'pregunta',f:[['preguntas','Preguntas (sale una distinta cada día, en orden)','list']]},
  {t:'Frase final y mensajitos',sec:'final',f:[['fraseFinal','Frase final (*palabra* para cursiva rosa)','textarea',3],['mensajitos','Mensajitos del botón «Toca para un poquito más de amor»','list']]},
  {t:'WhatsApp',sec:'final',f:[['whatsapp.numero','Tu número (con lada, ej. 5255…)','text'],['whatsapp.numeroElla','Número de Ale (para que tú le mandes mensajes; con lada, ej. 5255…)','text'],['whatsapp.mensajes','Botones (los usan los dos: Ale te los manda a ti y tú se los mandas a ella)','objlist',[['emoji','Emoji','text'],['boton','Texto del botón','text'],['mensaje','Mensaje que se envía','textarea',2]]]]},
  {g:'Nosotros'},
  {t:'Nuestras canciones',sec:'cancion',f:[['cancion.titulo','Título','text'],['cancion.artista','Artista','text'],['cancion.link','Link (Spotify, YouTube…)','text'],['cancion.mia','Una canción que tú le hiciste (MP3, aparece abajo con su propio reproductor)','audio'],['cancion.miaTitulo','Nombre de tu canción','text'],['cancion.letra','Letra de tu canción (pégala y luego toca «Sincronizar la letra con la canción» para que avance con la canción)','letra']]},
  {t:'Fotos',label:'Nuestros momentos',sec:'momentos',f:[['fotos','Galería (también se usan en el memorama y los créditos)','photos'],['polaroidTexto','Texto al revelar la polaroid (la foto sale al azar)','text'],['fotoRompecabezas','Número de foto para el rompecabezas','number']]},
  {t:'El cielo de esa noche',sec:'cielo',f:[['horaCielo','Hora del cielo (el día que empezó todo)','time']]},
  {t:'Créditos de película',sec:'final',f:[['creditos','Créditos','objlist',[['rol','Rol','text'],['quien','Quién / qué','text']]]]},
  {g:'Cartas'},
  {t:'Carta que se escribe sola',label:'Una carta que se escribe sola',sec:'escribir',f:[['cartaSola','Texto','textarea',9]]},
  {t:'Mensaje secreto (easter egg)',sec:'final',f:[['secreto','Texto','textarea',4]]},
  {g:'Juegos'},
  {t:'Ruleta de citas',sec:'ruleta',f:[['ruleta','Opciones (máximo 12)','list']]},
  {t:'Rueda de la comida',label:'¿Qué comemos?',sec:'comida',f:[['comida','Opciones (máximo 12)','list']]},
  {g:'Planes'},
  {t:'Nombres para bebé',sec:'bebes',f:[['apellidos.yo','Tu apellido','text'],['apellidos.ella','Apellido de {ella}','text']]},
  {t:'Reto de la semana',sec:'reto',f:[['retos','Retos (sale uno distinto cada lunes, en orden)','list']]},
  {t:'Bingo de citas',sec:'bingo',f:[['bingo','Citas de la tarjeta (16; si pones menos, se completan con ideas)','list'],['premioBingo','Premio por hacer línea','textarea',2],['premioBingoTodo','Premio por llenar toda la tarjeta','textarea',2]]},
  {t:'Planes, fotos, vales, notitas y eventos de Ale',special:'kanban'},
  {g:'Ajustes'},
  {t:'Avisos a tu celular',special:'avisos'},
  {t:'Respaldo y tokens',special:'respaldo'},
  {t:'Reiniciar',special:'reset'},
];
const getP=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setP=(o,p,v)=>{const ks=p.split('.');let a=o;ks.slice(0,-1).forEach(k=>{if(a[k]==null||typeof a[k]!=='object')a[k]={};a=a[k]});a[ks[ks.length-1]]=v};
const LISTAS_EDITOR=[
  ['preguntas','Preguntas'],['retos','Retos'],['probable','¿Quién es más probable?'],
  ['horoscopo','Horóscopo'],['retosFoto','Retos de fotos'],['buenasNoches','Buenas noches'],
  ['mensajitos','Mensajitos'],['comida','Comida',12],['ruleta','Ruleta',12],['bingo','Bingo',16]
];
function leerListasEditor(texto){
  const listas=new Map();
  let lista, nombre, max;
  texto.split(/\r\n?|\n/).forEach((renglon,i)=>{
    const linea=renglon.trim();
    if(!linea)return;
    const encabezado=linea.match(/^\[([^\]]*)\](.*)$/);
    const error=msg=>{throw new Error(`Línea ${i+1}: ${msg}`)};
    if(encabezado){
      const campo=LISTAS_EDITOR.find(([key])=>key.toLowerCase()===encabezado[1].trim().toLowerCase());
      if(!campo||encabezado[2])error(`encabezado desconocido: ${linea}`);
      const [key,label,limite]=campo;
      if(listas.has(key))error(`ya incluiste la lista [${key}].`);
      lista=[];nombre=label;max=limite;
      listas.set(key,{nombre,lista});
    }else{
      if(!lista)error('empieza con un encabezado de lista.');
      if(lista.length===max)error(`la lista «${nombre}» admite hasta ${max} elementos.`);
      lista.push(linea);
    }
  });
  if(!listas.size)throw new Error('Pega al menos un encabezado de lista.');
  return listas;
}
function b64buf(buf){const by=new Uint8Array(buf);let s='';for(let i=0;i<by.length;i+=0x8000)s+=String.fromCharCode.apply(null,by.subarray(i,i+0x8000));return btoa(s)}
function autosize(t){t.style.height='auto';if(!t.offsetParent)return;t.style.height=(t.scrollHeight+(t.offsetHeight-t.clientHeight)+1)+'px'}

