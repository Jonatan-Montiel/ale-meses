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
  {t:'¿Quién es más probable que…?',sec:'probable',f:[['probable','Preguntas (una distinta cada día; escribe solo el final, ej. «se quede dormido viendo una peli»)','list']]},
  {t:'Cumpleaños de Ale',sec:'cumple',f:[['cumple','Fecha de su cumpleaños (el año no importa)','date'],['cartaCumple','Carta de cumpleaños (se abre solo ese día). Deja una línea vacía entre párrafos','textarea',8]]},
  {t:'Cumpleaños de Jon',sec:'cumpleyo',f:[['cumpleYo','Tu fecha de cumpleaños (el año no importa)','date']]},
  {t:'Fechas especiales',label:'San Valentín',sec:'sanvalentin',f:[['cartaSanValentin','Carta de San Valentín para Ale (se abre el 14 de febrero)','textarea',6]]},
  {t:'Pregunta del día',sec:'pregunta',f:[['preguntas','Preguntas (sale una distinta cada día, en orden)','list']]},
  {g:'Recuerdos'},
  {t:'Nuestras canciones',sec:'cancion',f:[['cancion.titulo','Título','text'],['cancion.artista','Artista','text'],['cancion.link','Link (Spotify, YouTube…)','text'],['cancion.mia','Una canción que tú le hiciste (MP3, aparece abajo con su propio reproductor)','audio'],['cancion.miaTitulo','Nombre de tu canción','text'],['cancion.letra','Letra de tu canción (pégala y luego toca «Sincronizar la letra con la canción» para que avance con la canción)','letra']]},
  {t:'Fotos',label:'Nuestros momentos',sec:'momentos',f:[['fotos','Galería','photos']]},
  {g:'Decidir'},
  {t:'Ruleta de citas',sec:'ruleta',f:[['ruleta','Opciones (máximo 12)','list']]},
  {t:'Rueda de la comida',label:'¿Qué comemos?',sec:'comida',f:[['comida','Opciones (máximo 12)','list']]},
  {g:'Planes'},
  {t:'Nombres para bebé',sec:'bebes',f:[['apellidos.yo','Tu apellido','text'],['apellidos.ella','Apellido de {ella}','text']]},
  {t:'Planes, fotos, vales y eventos de Ale',special:'kanban'},
  {g:'Ajustes'},
  {t:'Avisos a tu celular',special:'avisos'},
  {t:'Respaldo y tokens',special:'respaldo'},
  {t:'Reiniciar',special:'reset'},
];
const getP=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setP=(o,p,v)=>{const ks=p.split('.');let a=o;ks.slice(0,-1).forEach(k=>{if(a[k]==null||typeof a[k]!=='object')a[k]={};a=a[k]});a[ks[ks.length-1]]=v};
const LISTAS_EDITOR=[
  ['preguntas','Preguntas'],['probable','¿Quién es más probable?'],
  ['comida','Comida',12],['ruleta','Ruleta',12]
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

