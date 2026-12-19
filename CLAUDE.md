# Nuestro lugar (ale-meses): reglas para agentes

Responde siempre en **español de México**. El dueño es Jon (Jonatan); la app es para Ale.

## Qué es
- PWA publicada como un solo `index.html` con CSS y JS en línea, más `sw.js`. Edita `src/` y genera `index.html` con `python3 tools/build.py`. Nunca edites el `index.html` de la raíz a mano.
- Se publica en GitHub Pages (https://jonatan-montiel.github.io/ale-meses/) y en Vercel (https://ale-meses.vercel.app). Pages tarda hasta ~10 min en servir cambios.
- Dos apps Android (WebView) en `android/`: Ale `com.jon.nuestrolugar` y Jon `com.jon.nuestrolugar.jon` (abre `?editar`). Nombre «Nuestro lugar».
- Todo el contenido va cifrado (AES-GCM). La llave viaja en el link `#k=…` y **nunca** va en el repo.
- `data.bin` lo escribe el editor de Jon (commits «Actualizar contenido»): no lo toques.

## Reparto de trabajo (Claude Code + Codex) — para cuidar el límite de Claude
Lo pesado va primero a **Codex** (no gasta el límite de Claude); los subagentes de Claude quedan de respaldo. Cada agente empieza sin contexto y vuelve a leer todo, así que delegar solo conviene en tareas grandes.
- **Opus es el líder y cuida la calidad:** entiende el pedido, planea, revisa cada diff, corre la verificación y decide qué se sube.
- **Cambios pequeños** (arreglos de pocas líneas, un ajuste de texto o estilo, algo en un archivo que Opus ya tiene en contexto): **Opus los hace directo**.
- **Cambios grandes** (cientos de líneas, varias partes del código, una función nueva completa): **Codex** con `codex-companion.mjs task --write`, con archivos, alcance y cómo verificar, sin commit ni push. Respaldo: el subagente `programador` (Sonnet). Si se quedan dando vueltas (dos intentos sin avanzar), Opus lo termina.
- **Lecturas grandes** (revisar todo el repo, buscar en muchos archivos, auditorías): **Codex** con `task` sin `--write`, pidiendo un resumen corto con rutas y líneas. Respaldo: el subagente `lector` (Haiku). Una búsqueda puntual con grep la hace Opus directo.
- **Revisión:** todo cambio de lógica pasa por `codex-companion.mjs review` antes de subir (`adversarial-review` si toca cifrado, tokens, ntfy o el puente Android). No hace falta en cambios de texto, estilo o documentación.
- **Si eres Codex leyendo esto:** no hagas commit ni push, no toques `data.bin` y sigue el checklist de abajo.

## Reglas de trabajo
1. **Antes de subir:** muestra una vista previa (captura o descripción clara del cambio) y **espera a que Jon diga «Súbelo»**, salvo que él diga explícitamente que lo subas sin esperar.
2. No borres secciones ni cambies el diseño si no se pidió. Diseño claro y limpio.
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
Commits en español, descriptivos.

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
- Avisos: `NTFY(o)` cifra `nl1:` si el otro tiene app ≥ v26; si no, solo manda un texto genérico (nunca contenido en claro).
- Envío por ntfy: ntfy.sh rechaza lo que publica una página web, así que todo POST sale por `AVISO_ENVIO` → `api/aviso.js` (función de Vercel, solo acepta nuestros dos orígenes; sin tokens). Leer de ntfy sigue directo. La app nativa publica sola.
- Secciones DUO (vales, abrela): «Para ti» / «Para el otro», datos en `parajon.bin` (`para:'yo'|'ella'`), con ✏️ Editar en «Lo que le dejaste…».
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
- Corre `cd tests && npm ci && node smoke.mjs` con Chrome instalado (`CHROME` permite indicar su ruta).
- La prueba recorre la página como Ale, como Jon, en `?editar` y en vista previa, con datos sintéticos cifrados y gists/ntfy simulados. Guarda capturas en `tests/out/`. Recuerda la regla 6.
