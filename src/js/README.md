# JavaScript de Nuestro lugar

El orden lo define `src/index.html`. Los primeros scripts preparan el tema, las utilidades, la accesibilidad y la identidad. `04-boot.js` abre `boot(C)` y `41-buscador-y-cierre-boot.js` lo cierra. Dentro de `boot`, `LAZY` prepara una sección al abrirla y los efectos asociados a secciones se pausan al salir o al ocultar la página.

| Archivos | Responsabilidad |
| --- | --- |
| `05-datos-base.js`, `05-fotos-y-estado-local.js` | Fechas, textos y estado local de fotos. |
| `04-voz.js` | Pantalla para hablar (onda, sin texto) y modo de ventana flotante (`FLOTA`), que usa el widget de Android. Va antes de `boot(C)` para escuchar mientras carga lo demás. |
| `07-privado.js`, `40-mi-dia.js`, `40-adjuntos.js`, `40-asistente.js` | Sesión personal con PIN y app autenticadora, datos privados cifrados y pestaña «Mi día». El asistente convierte una frase en un registro con reglas, sin red; lo compartido lo guarda con `AGREGAR` y `EVS`. |
| `06-compatibilidad.js`, `06-datos-compartidos.js`, `07-ruleta-y-avisos.js` | Compatibilidad con destinos y tipos antiguos, sincronización de gists, listas compartidas y catálogo de avisos. |
| `08-galeria.js`, `08-transiciones.js`, `21-probable-y-comentarios.js`, `32-publicaciones.js`, `32-perfil.js`, `42-portada.js` | `GAL` y `fotos.bin` alimentan Momentos, la portada, el perfil, las publicaciones y el flujo de compartir desde Android. Los comentarios y reacciones de fotos se comparten entre los visores. |
| `09-candado.js`, `09-arranque.js`, `30-pendientes.js`, `31-historial.js`, `32-pestanas.js` | Candado, arranque, campana, historial y navegación. `hoyClosed` se emite después del primer desbloqueo para los consumidores del evento. |
| `10-abrela.js`, `17-vales.js`, `28-cartas-biblioteca.js`, `28-cartas-fiesta.js`, `28-duo.js` | Ábrela cuando…, vales y carta del cumpleaños de Jon. Las cartas con fecha del 25 de diciembre y del 1 de enero se abren a pantalla completa. `parajon.bin` conserva el contenido compartido y las versiones de cartas. |
| `11-notas-y-pendientes.js` | `NOTAS`: pendientes y notas de cada plan (`plan-notas.bin`) y la sección «Nuestras notas» (`apuntes.bin`). |
| `11-ruleta.js`, `12-recuerdos-y-kanban.js`, `16-cancion.js`, `23-elige.js`, `35-comida.js`, `36-calendario.js` | Ruleta, tableros y sus recuerdos, canciones, elección, comida y calendario. El boleto de Pelis y series elige entre los pendientes sin modificar el tablero. |
| `35-sorteos.js` | Intercambio de regalos. El historial privado vive en `localStorage['sorteos-privados']` y tiene su propia copia cifrada. La recuperación combina por id y conserva los envíos. La ruleta del destinatario vive en `sorteo.html`. |
| `19-compartir-y-mesario.js`, `20-altura-portada.js`, `27-cumpleanos-y-extrano.js`, `31-recorrido-y-fechas.js`, `37-contador-y-corazones.js`, `39-temporadas.js` | Portada, celebraciones, fechas y contador. |
| `24-versiones.js`, `25-pregunta-y-ajustes.js`, `29-avisos-y-presencia.js`, `40-avisos-recibidos.js`, `40-estado-y-recuerdos.js`, `40-foto-del-dia.js` | Versiones, ajustes, presencia, historial de avisos, estado, recuerdo del día y widget de foto. |
| `40-cuentas-y-bebes.js`, `40-preguntas-profundas.js`, `40-promesas-y-pregunta-semanal.js`, `40-tregua-y-lista.js`, `42-accesos.js`, `43-nochebuena.js` | Cuentas, nombres, preguntas semanales, promesas, tregua, lista, accesos de Inicio y la sorpresa de Nochebuena. |
| `43-defaults.js`, `44-carga-del-contenido.js` | Forma del contenido, lectura de `data.bin`, cachés y respaldos. |
| `45a-esquema-del-editor.js`, `45b-sincronizacion-de-letras.js`, `45c-revision-de-respaldos.js`, `45d-panel-del-editor.js` | Campos editables, letras, revisión de respaldos y publicación del borrador. |

## Compatibilidad

El borrador se construye con el contenido completo de `data.bin`. El esquema decide qué campos muestra y modifica el editor. La publicación conserva los campos históricos, las preferencias y las claves de visibilidad. Los respaldos también incluyen los archivos antiguos y sus adjuntos.

DUO conserva los registros históricos durante la sincronización y muestra los vales, las cartas de Ábrela cuando… y la carta del cumpleaños. Los registros y marcadores de secciones retiradas se conservan y se omiten en la actividad, la campana y el indicador de sincronización. Los enlaces de secciones retiradas llevan a Inicio. Las pestañas y los grupos antiguos recuperan su destino vigente en Recuerdos o Juntos cuando corresponde.
