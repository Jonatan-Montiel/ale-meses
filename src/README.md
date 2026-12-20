# Fuentes de Nuestro lugar

Edita `src/index.html`, `src/css/` y `src/js/`. Desde la raíz, ejecuta `python3 tools/build.py` para generar `index.html` y actualizar la CSP. Comprueba el resultado con `python3 tools/build.py --check`.

El orden de los estilos y scripts está en los marcadores de inclusión de `src/index.html`. El [mapa de JavaScript](js/README.md) describe el arranque, la navegación y el editor.

## Navegación

| Pestaña | Secciones |
| --- | --- |
| Inicio | Portada, accesos, resumen de temporada, contador, cumpleaños, aniversario, San Valentín, Te extraño, preguntas y versión de la app. |
| Recuerdos | Canciones, Ábrela cuando…, voz, momentos y tregua. |
| Juntos › Planes | Planes, calendario, promesa, lista, aprender y pelis. |
| Juntos › Decidir | Elige, ruleta, comida, intercambio de regalos (solo Jon, en diciembre) y probable. |
| Juntos › Nuestro | Vales, nombres para bebé y cuentas. |
| Perfil | Fotos, publicaciones y configuración, con presencia en «Cómo vamos». |

Los accesos rápidos de Inicio mantienen su lista base y se ordenan con el uso local. Los submenús de Recuerdos y Juntos se definen en `GRP` (`32-pestanas.js`): cada uno reúne solo secciones relacionadas, y las claves viejas (`compartido`, `prem`, `msj`…) llevan a su equivalente.

«Nuestro año» aparece del 26 de diciembre al 6 de enero en la vista de Ale y desde el 1 de diciembre en la de Jon. Cuenta los registros disponibles del año. Las fotos necesitan una fecha registrada. En Pelis y series, «¿Qué vemos hoy?» aparece en «Por ver» cuando hay al menos dos pendientes. El historial del intercambio permite guardar y recuperar una copia cifrada con la llave de la app, de hasta 2 MB.

## Pruebas

`tests/smoke.mjs` usa Chrome y datos sintéticos para recorrer la página como Ale, Jon y desde el editor y su vista previa. Comprueba la navegación antigua, el guardado y la conservación de registros históricos. Consulta `CLAUDE.md` para el checklist de armado y publicación.
