# Mapa de `src/js/`

`tools/build.py` arma `index.html` siguiendo las líneas `//@include js/…` de `src/index.html`.
**El orden lo pone `src/index.html`, no el número del archivo**: por ejemplo, `31-historial.js` y
`28-cartas-biblioteca.js` se cargan muy temprano.
Un archivo nuevo no entra a la página hasta que lo agregas ahí. Este README no se incluye en el armado.

## Antes de `boot(C)` (corren sin contenido descifrado)
| Archivo | Qué hay |
|---|---|
| `00-tema-inicial.js` | Tema y tamaño de letra antes del primer pintado (va en su propio `<script>` del `<head>`). |
| `01-utilidades.js` | `PV_MODE`, `h()` y utilidades que usa todo lo demás. |
| `02-accesibilidad.js` | Nombres para botones de solo ícono, diálogos y avisos para lectores de pantalla; también `lruBlobs()`. |
| `03-temas.js` | Barra del sistema, temas, tamaño de letra y `VIEWER()`. |

## Dentro de `boot(C)` (abre en `04-boot.js`, cierra en `41-buscador-y-cierre-boot.js`)
| Archivo | Qué hay |
|---|---|
| `04-boot.js` | `LAZY`, `onSectionActive`, `sectionInterval`, `sectionTimeout`, `pollVisible` (ver «Ciclo de las secciones» en `CLAUDE.md`). |
| `05-datos-base.js` | Fechas base y cuenta de meses. |
| `05-fotos-y-estado-local.js` | Compresión de fotos y estado guardado en el aparato. |
| `06-datos-compartidos.js` | `GG`: gists privados y cifrados, con reintentos. |
| `07-juegos-y-avisos.js` | `SHARED` (listas compartidas con mezcla por `id`/`u`), `NTFY`, juegos de una sola vez (rasca, ruleta), `AV_CATALOGO` y cálculo de cumpleaños. |
| `08-transiciones.js` | Geometría y transiciones de los visores de galería y publicaciones. Comparte la condición de movimiento con la portada y las pestañas. |
| `08`–`27` | Una o dos secciones por archivo; el nombre dice cuáles (galería, candado, ábrela, mensaje del día, razones, rasca, vales, buzón, insignias, botella, deseos, cumpleaños…). |
| `28-cartas-biblioteca.js` | Textos de las cartas (biblioteca). |
| `28-duo.js` | Secciones DUO: «Para ti» / «Para el otro», `parajon.bin`. |
| `29-avisos-y-presencia.js`, `30-pendientes.js` | Preferencias de avisos, presencia, actividad y campana de pendientes. |
| `31-historial.js` | Historial del botón Atrás para hojas y diálogos. |
| `31-recorrido-y-fechas.js` | Recorrido de bienvenida y fechas. |
| `32-pestanas.js` | Pestañas, subpestañas y animaciones de selección y entrada. Llama a `initVisibleSection` y `updateSectionEffects`. |
| `32-publicaciones.js`, `32-perfil.js` | Perfil, publicaciones y comentarios. |
| `33`–`40` | Más secciones (carta del mes, comida, eventos, cielo, tablero, álbumes, foto del día, juntos, cuentas, libro del año…). |
| `42-portada.js` | Elige la foto del día con fecha de Ciudad de México e IDs ordenados. Mide el recorte de la foto para ajustar el velo detrás de los textos. `portada-foto` conserva la elección por persona y los 60 encuadres más recientes, identificados por foto y persona. Los cambios de vista previa quedan en memoria. |
| `42-accesos.js` | En Inicio → Hoy muestra hasta cuatro destinos visibles. `accesos-uso` guarda puntaje y fecha por sección y persona, con un registro cada 30 min y vida media de 14 días. Reordena al volver a Hoy. La vista previa y la página bloqueada no registran uso. |
| `41-buscador-y-cierre-boot.js` | Buscador y cierre de `boot`. |

## Después de `boot(C)` (arranque y editor)
| Archivo | Qué hay |
|---|---|
| `42-encabezado-carga.js` | Solo el comentario que abre la parte de carga del contenido. |
| `43-defaults.js` | `DEFAULTS`: la forma de `C`. Al agregar un campo, ponle aquí su valor por defecto. |
| `44-carga-del-contenido.js` | Descifra `data.bin`, `parseLetra` y vencimiento de tokens. |
| `45a-esquema-del-editor.js` | Esquema de campos y secciones, importación de listas y funciones auxiliares de campos y Base64. |
| `45b-sincronizacion-de-letras.js` | Control de reproducción y sincronización de letras con `makeLetraSync`. |
| `45c-revision-de-respaldos.js` | Lectura y revisión de respaldos desde un archivo. |
| `45d-panel-del-editor.js` | `initEditor()`: panel, navegación, vista previa como Ale, edición de contenido, fotos y audio, versiones y publicación. |

## Compatibilidad con versiones anteriores

Los enlaces antiguos al chat y la pestaña guardada `mensajes` llevan a Inicio. Si había un grupo de cartas o mensajes guardado en esa pestaña, se recupera en Recuerdos. Se ignoran los marcadores `gg-pend:chat-AAAA-MM.bin` y los avisos antiguos de chat y zumbidos. Se conservan los archivos y cachés guardados, incluidas las importaciones locales de WhatsApp.
