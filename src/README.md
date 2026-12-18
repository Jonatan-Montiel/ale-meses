# Fuentes de Nuestro lugar

Edita `src/index.html`, `src/css/` o `src/js/` y corre `python3 tools/build.py` desde la raíz.
La plantilla conserva el script corto del tema. Los marcadores insertan el CSS y el JS en orden y el armado actualiza la CSP.
`index.html` en la raíz es el archivo que se publica. Genéralo siempre con el script.
`python3 tools/build.py --check` verifica que el archivo publicado corresponda a las fuentes.

## Alcance de `boot(C)`

La función abre en `js/04-boot.js` y cierra en `js/41-buscador-y-cierre-boot.js`.
Los archivos `05` a `40` están por completo dentro de la función.
Las declaraciones locales de `boot(C)` solo están disponibles dentro de esa función.
`js/43-defaults.js` contiene únicamente la declaración global de `DEFAULTS`.

## Rangos del index.html original

| Fuente | Líneas originales |
| --- | --- |
| `index.html` | 1–21, 1800–2685, 9527–9529 |
| `css/01-base-temas.css` | 22–305 |
| `css/02-portada-juegos.css` | 306–515 |
| `css/03-editor.css` | 516–655 |
| `css/04-kanban-y-carrusel.css` | 656–718 |
| `css/05-buzon-y-chat.css` | 719–927 |
| `css/06-actividad-y-pestanas.css` | 928–1168 |
| `css/07-voz-y-calendario.css` | 1169–1251 |
| `css/08-recuerdos-y-musica.css` | 1252–1415 |
| `css/09-chat-y-temas.css` | 1416–1477 |
| `css/10-navegacion-y-tablero.css` | 1478–1656 |
| `css/11-reacciones-y-accesibilidad.css` | 1657–1799 |
| `js/01-utilidades.js` | 2686–2767 |
| `js/02-accesibilidad.js` | 2768–2846 |
| `js/03-temas.js` | 2847–2880 |
| `js/04-boot.js` | 2881–2895 |
| `js/05-datos-base.js` | 2896–2929 |
| `js/06-datos-compartidos.js` | 2930–3041 |
| `js/07-juegos-y-avisos.js` | 3042–3194 |
| `js/08-galeria.js` | 3195–3371 |
| `js/09-candado.js` | 3372–3462 |
| `js/10-abrela-y-capsula.js` | 3463–3512 |
| `js/11-mensaje-y-ruleta.js` | 3513–3619 |
| `js/12-recuerdos-y-kanban.js` | 3620–3731 |
| `js/13-sorpresas-y-polaroid.js` | 3732–3824 |
| `js/14-galleta-y-juegos.js` | 3825–3916 |
| `js/15-carta-y-constelacion.js` | 3917–3993 |
| `js/16-cancion.js` | 3994–4227 |
| `js/17-razones-rasca-y-vales.js` | 4228–4351 |
| `js/18-buzon-y-racha.js` | 4352–4498 |
| `js/19-compartir-y-resumen.js` | 4499–4599 |
| `js/20-insignias-y-noche.js` | 4600–4716 |
| `js/21-detalles-y-comentarios.js` | 4717–4880 |
| `js/22-sello-retos-y-pizarra.js` | 4881–5021 |
| `js/23-botella-y-eleccion.js` | 5022–5139 |
| `js/24-versiones.js` | 5140–5275 |
| `js/25-animo-y-pregunta.js` | 5276–5379 |
| `js/26-deseos-y-diario.js` | 5380–5491 |
| `js/27-cumpleanos-y-recetario.js` | 5492–5616 |
| `js/28-duo.js` | 5617–6018 |
| `js/29-avisos-y-presencia.js` | 6019–6165 |
| `js/30-zumbidos-y-pendientes.js` | 6166–6294 |
| `js/31-recorrido-y-fechas.js` | 6295–6419 |
| `js/32-pestanas.js` | 6420–6630 |
| `js/33-carta-del-mes-y-voz.js` | 6631–6734 |
| `js/34-chat.js` | 6735–7426 |
| `js/35-comida-y-arbol.js` | 7427–7475 |
| `js/36-eventos-y-calendario.js` | 7476–7807 |
| `js/37-cielo-y-contador.js` | 7808–7914 |
| `js/38-cartas-y-mensajes.js` | 7915–7940 |
| `js/39-tablero-y-temporadas.js` | 7941–8131 |
| `js/40-albumes-y-listas.js` | 8132–8335 |
| `js/41-buscador-y-cierre-boot.js` | 8336–8427 |
| `js/42-encabezado-carga.js` | 8428–8431 |
| `js/43-defaults.js` | 8432 |
| `js/44-carga-del-contenido.js` | 8433–8725 |
| `js/45a-esquema-del-editor.js`, `js/45b-sincronizacion-de-letras.js`, `js/45c-revision-de-respaldos.js`, `js/45d-panel-del-editor.js` (editor, rango histórico conjunto) | 8726–9526 |
