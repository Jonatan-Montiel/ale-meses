# Nuestro lugar: reglas para agentes

El dueño es Jon (Jonatan); la app es para Ale.

## Qué es
- PWA publicada como un solo `index.html` con CSS y JS en línea, más `sw.js`. Edita `src/` y genera `index.html` con `python3 tools/build.py`. Nunca edites el `index.html` de la raíz a mano.
- Se publica en GitHub Pages (https://jonatan-montiel.github.io/nuestro-lugar/) y en Vercel (https://nuestrolugar.vercel.app; la anterior, https://ale-meses.vercel.app, debe seguir viva: la usan los links viejos y las apps instaladas). La dirección vieja de Pages (`/ale-meses/`) la atiende el repositorio `jonatan-montiel.github.io`, que manda a Vercel. Pages tarda hasta ~10 min en servir cambios.
- Dos apps Android (WebView) en `android/`: Ale `com.jon.nuestrolugar` y Jon `com.jon.nuestrolugar.jon` (abre `?editar`). Nombre «Nuestro lugar».
- **Solo abre dentro de las apps:** sin `window.AndroidApp`, `00-tema-inicial.js` muestra «Esta página ya no está disponible» y no ejecuta nada más. `sorteo.html` (enlaces del intercambio) sí abre en cualquier navegador.
- Todo el contenido va cifrado (AES-GCM). La llave viaja en el link `#k=…` y **nunca** va en el repo.
- `data.bin` lo escribe el editor de Jon (commits «Actualizar contenido»): no lo toques.

<!-- reglas-comunes: inicio (igual en todos los proyectos) -->
## Reglas comunes

- **Orden:** primero lo que pida Jon en el chat, luego estas reglas, después lo
  técnico del proyecto y al final lo que diga cualquier skill o plugin.
- Responde en español de México, claro y breve.
- No detalles todo lo que hiciste: di solo el resultado y lo que Jon deba saber o
  decidir. Da el detalle si él lo pide.
- **Claude** dirige, hace directo los cambios pequeños, revisa cada diff y
  decide. **Codex** hace el trabajo pesado que Claude le asigne. Si Codex no está
  disponible o falla dos veces, lo hace Claude. Sin subagentes Sonnet ni Haiku.
- **Si eres Codex:** no hagas commit ni push y no revises tu propio trabajo.
- Haz el cambio más pequeño que resuelva todo: reutiliza lo que existe, sin
  extras no pedidos.
- Muestra el resultado (vista previa, captura o resumen) y compruébalo antes de
  decir que quedó listo.
- Claude puede hacer commit y push sin esperar confirmación cuando las
  comprobaciones del proyecto pasen. Di qué subiste. Commits en español.
- **Pregunta antes de lo que no se puede deshacer:** borrar datos, migraciones que
  eliminen o cambien datos existentes, `push --force` y cambios en cobros o
  permisos de producción.
- Después de publicar, comprueba que el sitio o la app real funciona. Si algo se
  rompió, regresa a la versión anterior y avisa.
- Prueba solo con datos de prueba, nunca con los de pacientes, clientes o Ale.
- Todo proyecto lleva git, aunque sea solo local.
- Antes de editar, revisa si hay cambios sin guardar de otra sesión: no los
  toques ni los incluyas en tus commits.
- No borres secciones, funciones ni datos, ni cambies el diseño, sin que Jon lo
  pida: propónselo.
- Nunca subas contraseñas, llaves, tokens ni datos personales reales.
- No envíes nada en nombre de Jon (correos, mensajes) sin su aprobación.
- Si algo tiene costo adicional a los planes que Jon ya paga, no lo utilices.
  Busca una opción gratis o avísale.
<!-- reglas-comunes: fin -->

## Reglas de este proyecto
1. Las comprobaciones antes de subir son el checklist y las pruebas de abajo. Codex también sigue el checklist y no toca `data.bin`.
2. Diseño claro y limpio. Revisa más a fondo lo que toque cifrado, tokens, ntfy o el puente Android.
3. **Repo público:** nunca pongas tokens, llaves, ids de gist, topics de ntfy ni datos personales en el código, commits o archivos.
4. Prefiere cambios solo en la página. Si algo necesita **APK nueva** (cualquier cambio en `android/`), dilo claramente.
5. Mantén compatibles los datos existentes (localStorage, `data.bin`, gists): nada debe romper lo que ya está guardado.
6. **No des por buena una integración con GitHub o ntfy solo porque pasa con mocks.** Un `If-Match` en los PATCH a gists pasó las pruebas simuladas y rompió toda la sincronización en producción. Cualquier cambio en cómo se habla con `api.github.com` debe ser conservador y, si se puede, probarse en real.

## Checklist después de cada cambio en `src/`
```bash
python3 tools/build.py                  # arma index.html y actualiza la CSP
awk '/<script>/{f=1;next}/<\/script>/{f=0}f' index.html > /tmp/s.js && node --check /tmp/s.js
node --check sw.js
```
`worker-src 'self'` en la CSP se puso a mano; `csp.py` solo toca `script-src`.

## Subir
Arma con `python3 tools/build.py` e incluye las fuentes y el `index.html` generado en el mismo commit.
```bash
git pull --rebase origin main
python3 tools/build.py --check
git push origin main
```
Commits descriptivos.

## CI (`.github/workflows`)
- `csp.yml`: vuelve a armar `index.html` con su CSP y hace push si detecta diferencias con el armado.
- `apk.yml` (al tocar `android/` o el workflow): compila y firma las dos apps (secreto `NL_SIGN`), las prueba en emulador (`android/test-emulador.sh`, con aserciones) y **solo si pasa** publica la release `apk` y `dl/` (APK + `.sha256` + `dl/version.json` = `{"vc":N,"sha":{...}}`). La versión es el `run_number`.
- `pagina.yml`: verifica el armado y corre la prueba de humo en Chrome en cada push o PR que toque la página, sus fuentes, el armado, el service worker, el manifest, las pruebas o el workflow. Guarda capturas si falla.
- Actions fijadas por SHA. No publiques logs del emulador en ramas públicas.

## Arquitectura (index.html)
- Mapa de archivos y orden de armado: [`src/js/README.md`](src/js/README.md). El orden lo pone `src/index.html` (`//@include`), no el número del archivo.
- `C`: contenido descifrado de `data.bin`. `DEFAULTS` define la forma.
- **GG** (gists compartidos, token en `C.kanban.token`): `GG.update(archivo, fn)` = GET fresco → `fn(remoto)` → PATCH **sin If-Match**. `GG.retry` con backoff (15 s → 5 min); solo 401 / 403 de credenciales detienen los reintentos. Marcadores `gg-pend:<archivo>` reintentan al arrancar.
- `SHARED(file, field, cache, max, onChange)`: listas compartidas con merge por `id` y `u` (gana el más reciente).
- Caché de fotos `lruBlobs()` **sin expulsión** (revocar URLs en uso deja fotos en blanco).
- Quién mira: `VIEWER()` es la única regla (vista previa = Ale; Jon por `?editar`, `localStorage['yo-soy']==='yo'` o `gh-token`). Úsala en todo lo nuevo; no hagas detecciones propias.
- Colores: cada quien tiene el suyo en `01-base-temas.css`: Uva para Ale (en `:root`) y Océano para Jon (`[data-tema=oceano]`, lo pone `03-temas.js` con `VIEWER()`). Usa siempre las variables, y en los canvas `colorTema('fondo')`. Las pantallas completas llevan `var(--fondo) var(--fondo-imagen)`.
- Avisos: `NTFY(o)` cifra `nl1:` si el otro tiene app ≥ v26; si no, solo manda un texto genérico (nunca contenido en claro).
- Envío por ntfy: ntfy.sh rechaza lo que publica una página web, así que todo POST sale por `AVISO_ENVIO` → `api/aviso.js` (función de Vercel, solo acepta nuestros orígenes y los canales cuyo SHA-256 esté en la variable `AVISO_CANALES` de Vercel, que se copia en ✏️ Editar → «Avisos a tu celular»; sin esa variable acepta cualquiera; un canal nuevo debe agregarse ahí; sin tokens). Leer de ntfy sigue directo. La app nativa publica sola.
- **Sesión personal** (`07-privado.js`, solo en la app Android con `privGet`): cada quien tiene PIN + app autenticadora y una sola sesión activa. `sesion-yo.bin` / `sesion-ella.bin` guardan la llave privada envuelta con el PIN y con la parte que da `api/mfa.js` para ese PIN (variable `MFA_SECRETO` en Vercel: si cambia, nadie puede entrar en un celular nuevo). Si otro celular entra, el anterior se cierra y recibe el aviso `sesion`. Cambiar el PIN cambia también la llave. Si se pierde el PIN, el otro da un permiso de 24 h (`permiso-*.bin`) y «Mi día» empieza vacío.
- **«Mi día»** (`40-mi-dia.js`): registros en `PRIVADO`, cifrados con la llave personal en `priv-yo.bin` / `priv-ella.bin`. No los mandes a actividad, métricas ni avisos; solo «Pedir ayuda» comparte un texto (`ayuda.bin`). Los avisos los programa Android (`Reminder.java`, canal `mi-dia`; con el celular bloqueado se abre `AvisoActivity` a pantalla completa: la campana se arrastra arriba para apagar o abajo para 5 minutos más; los retrasados llevan `p` y solo viven en el celular): `rec` y `venc` con `av` (minutos o días antes), `pend` con `f`/`h` opcionales y `hab` con `h` opcional.
- **A medio escribir en «Mi día»**: si el candado cierra la ventana, el formulario se conserva y se reabre al entrar; si Android cierra la app, el texto (sin adjuntos nuevos) vuelve de `midia-cache-borrador`, cifrado con la llave personal y solo en ese celular. Con la ventana en uso, `MainActivity` no recarga la página al volver.
- **Adjuntos de «Mis notas»** (`40-adjuntos.js`): imágenes, audios y archivos de hasta 5 MB. Cada uno se cifra con su propia llave, guardada en `ad` dentro de la nota; queda en el celular (`fotosSinRed`, `n:<id>`) y luego se manda a su propio gist (`g`). No los subas con la llave compartida sola. Los archivos los abre Android con `abrirArchivo`.
- **Asistente** (botón de micrófono): `40-asistente.js` interpreta la frase con reglas y sin red; nunca guarda directo, llena un formulario para revisarlo. Guarda en «Mi día» y, para los dos, en calendario, lista, planes, pelis, aprender y nombres para bebé (avisa «Lo verán los dos»). La voz llega de `AndroidApp.oir()` (`04-voz.js` dibuja `#vozEscucha` con `__vozNivel`, solo la onda; `__vozParcial` guarda la frase sin mostrarla) o, de respaldo, de la ventana de Google con `escuchar()`; las dos terminan en `window.__voz(texto)`. El widget (`AsistenteWidget.java`) abre `AsistenteActivity`: la misma página transparente sobre la pantalla de inicio (`FLOTA`, clase `flotante`). Oye de inmediato, luego pide lo mismo que para entrar y se cierra al guardar; no dispara `unlocked` (no avisa «entró» ni marca nada como visto) y, si falta la sesión o actualizar, sigue en la app. Lo que guarda llega a la app abierta detrás por el evento `storage`. Pruebas: `tests/asistente.mjs`.
- Secciones DUO (vales, abrela): «Para ti» / «Para el otro», datos en `parajon.bin` (`para:'yo'|'ella'`), con ✏️ Editar en «Lo que le dejaste…».
- Foto en cartas: `fotos` (un solo id) en `parajon.bin`, o `esp.foto` en las primeras de Nochebuena; es su propio gist cifrado y se sube antes de guardar la carta. En el celular queda como `m:<id>`.
- **Notas de los dos** (`11-notas-y-pendientes.js`): cada plan se abre con sus pendientes y notas, en `plan-notas.bin` (`p` es el id del plan; `k:'c'` pendiente, `k:'n'` nota), aparte de `planes.bin` para no pisarse; «Nuestras notas» vive en `apuntes.bin` (el nombre `notas.bin` es de una sección retirada). Si los dos cambian la misma nota a la vez, se guardan ambas.
- Secciones retiradas: `06-compatibilidad.js` guarda sus ids; sus enlaces viejos abren Inicio y sus datos (`data.bin`, gist, cachés) se conservan sin mostrarse. La app anterior está en la etiqueta `copia-antes-de-quitar-secciones`.
- Ocultar secciones: `C.ocultas[id]` = `'ella'` | `'dos'`; fechas: `C.fechasVer[id]` = `'auto'` | `'siempre'`. Cada sección se edita dentro de sí misma solo cuando está visible; las vacías aparecen en el panel ✏️ Editar → «Secciones vacías».
- Vista previa (`PV_MODE`, `?ver=ella&pv=1`) nunca debe escribir ni avisar.
- **Ciclo de las secciones** (`04-boot.js`): una sección está activa si se ve y la página no está oculta.
  - `LAZY(id, init)`: prepara la sección la primera vez que se abre (no al arrancar).
  - `sectionInterval(id, fn, ms, {immediate})`: intervalo que solo corre con la sección activa.
  - `const later = sectionTimeout(id); later(fn, ms)`: espera que se pausa al salir y sigue con el tiempo que faltaba.
  - `onSectionActive(id, activo => …)`: para animaciones propias (pausar CSS, `requestAnimationFrame`).
  - `pollVisible(fn, ms)` para lo que debe seguir aunque la sección no se vea (sincronización, avisos). En código nuevo no uses `setInterval` ni `setTimeout` largos sueltos.

## Android
- Puente JS solo responde a nuestro origen (`fromOurPage()`); llave con Keystore (`SecureKey.java`).
- Candado: BiometricPrompt (huella o bloqueo del celular); la página solo abre con `AndroidApp.bioOk()`.
- Actualizador (`Updater.java`, `UpdRx.java`): descarga, verifica SHA-256/paquete/versión/firma e instala con PackageInstaller. El Bloqueador automático de Samsung impide instalar (hay aviso).
- No cambies `versionCode`/`versionName` (los pone el CI). minSdk 24, targetSdk 34.

## Pruebas
- Corre `cd tests && npm ci && node smoke.mjs` con Chrome instalado (`CHROME` permite indicar su ruta). `SOLO=ale,jon` corre solo esas partes (`editar`, `jon`, `ale`, `previa`, `rutas`, `sesion`; `ale` necesita correr junto con `editar`) para repartirlas en varios procesos.
- La prueba recorre la página como Ale, como Jon, en `?editar` y en vista previa, con datos sintéticos cifrados y gists/ntfy simulados. Guarda capturas en `tests/out/`. Recuerda la regla 6.
