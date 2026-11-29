# Nuestro lugar (ale-meses): reglas para agentes

Responde siempre en **español de México**. El dueño es Jon (Jonatan); la app es para Ale.

## Qué es
- PWA en un solo archivo `index.html` (~7,000 líneas, un solo `<script>` en línea) + `sw.js`.
- Se publica en GitHub Pages (https://jonatan-montiel.github.io/ale-meses/) y en Vercel (https://ale-meses.vercel.app). Pages tarda hasta ~10 min en servir cambios.
- Dos apps Android (WebView) en `android/`: Ale `com.jon.nuestrolugar` y Jon `com.jon.nuestrolugar.jon` (abre `?editar`). Nombre «Nuestro lugar».
- Todo el contenido va cifrado (AES-GCM). La llave viaja en el link `#k=…` y **nunca** va en el repo.
- `data.bin` lo escribe el editor de Jon (commits «Actualizar contenido»): no lo toques.

## Reparto de modelos (Claude Code)
Aplica siempre este reparto:
- **Opus es el líder y cuida la calidad:** entiende el pedido, planea, revisa cada diff, corre la verificación y decide qué se sube.
- **Sonnet escribe el código:** todo cambio de código se le encarga al subagente `programador` (`.claude/agents/programador.md`), con archivos, alcance y cómo verificar.
- **Haiku lee:** la exploración y lectura de archivos se le encarga al subagente `lector` (`.claude/agents/lector.md`).
- **Opus solo escribe código directamente si Sonnet se queda dando vueltas** (por ejemplo, dos intentos sin avanzar en lo mismo).

## Reglas de trabajo
1. **Antes de subir:** muestra una vista previa (captura o descripción clara del cambio) y **espera a que Jon diga «Súbelo»**, salvo que él diga explícitamente que lo subas sin esperar.
2. No borres secciones ni cambies el diseño si no se pidió. Diseño claro y limpio.
3. **Repo público:** nunca pongas tokens, llaves, ids de gist, topics de ntfy ni datos personales en el código, commits o archivos.
4. Prefiere cambios solo en la página. Si algo necesita **APK nueva** (cualquier cambio en `android/`), dilo claramente.
5. Mantén compatibles los datos existentes (localStorage, `data.bin`, gists): nada debe romper lo que ya está guardado.
6. **No des por buena una integración con GitHub o ntfy solo porque pasa con mocks.** Un `If-Match` en los PATCH a gists pasó las pruebas simuladas y rompió toda la sincronización en producción. Cualquier cambio en cómo se habla con `api.github.com` debe ser conservador y, si se puede, probarse en real.

## Checklist después de cada cambio a `index.html`
```bash
python3 tools/csp.py                      # recalcula el hash de la CSP (sin esto la página no corre)
awk '/<script>/{f=1;next}/<\/script>/{f=0}f' index.html > /tmp/s.js && node --check /tmp/s.js
node --check sw.js
```
`worker-src 'self'` en la CSP se puso a mano; `csp.py` solo toca `script-src`.

## Subir
```bash
git pull --rebase origin main
python3 tools/csp.py --check
git push origin main
```
Commits en español, descriptivos.

## CI (`.github/workflows`)
- `csp.yml`: revisa el hash de la CSP.
- `apk.yml` (al tocar `android/` o el workflow): compila y firma las dos apps (secreto `NL_SIGN`), las prueba en emulador (`android/test-emulador.sh`, con aserciones) y **solo si pasa** publica la release `apk` y `dl/` (APK + `.sha256` + `dl/version.json` = `{"vc":N,"sha":{...}}`). La versión es el `run_number`.
- Actions fijadas por SHA. No publiques logs del emulador en ramas públicas.

## Arquitectura (index.html)
- `C`: contenido descifrado de `data.bin`. `DEFAULTS` define la forma.
- **GG** (gists compartidos, token en `C.kanban.token`): `GG.update(archivo, fn)` = GET fresco → `fn(remoto)` → PATCH **sin If-Match**. `GG.retry` con backoff (15 s → 5 min); solo 401 / 403 de credenciales detienen los reintentos. Marcadores `gg-pend:<archivo>` reintentan al arrancar.
- `SHARED(file, field, cache, max, onChange)`: listas compartidas con merge por `id` y `u` (gana el más reciente).
- Caché de fotos `lruBlobs()` **sin expulsión** (revocar URLs en uso deja fotos en blanco).
- Quién mira: `VIEWER()` (por `?editar` o `localStorage['yo-soy']`). La racha usa una detección mejor (`ME`). Pendiente: unificar.
- Avisos: `NTFY(o)` cifra `nl1:` si el otro tiene app ≥ v26; si no, solo manda un texto genérico (nunca contenido en claro).
- Secciones DUO (vales, rasca, carta, cartames, abrela, razones, galleta, sorpresas, cápsula, mensaje del día): «Para ti» / «Para el otro», datos en `parajon.bin` (`para:'yo'|'ella'`), con ✏️ Editar en «Lo que le dejaste…».
- Ocultar secciones: `C.ocultas[id]` = `'ella'` | `'dos'`; fechas: `C.fechasVer[id]` = `'auto'` | `'siempre'`. Cada sección se edita dentro de sí misma solo cuando está visible; las vacías aparecen en el panel ✏️ Editar → «Secciones vacías».
- Vista previa (`PV_MODE`, `?ver=ella&pv=1`) nunca debe escribir ni avisar.

## Android
- Puente JS solo responde a nuestro origen (`fromOurPage()`); llave con Keystore (`SecureKey.java`).
- Candado: BiometricPrompt (huella o bloqueo del celular); la página solo abre con `AndroidApp.bioOk()`.
- Actualizador (`Updater.java`, `UpdRx.java`): descarga, verifica SHA-256/paquete/versión/firma e instala con PackageInstaller. El Bloqueador automático de Samsung impide instalar (hay aviso).
- No cambies `versionCode`/`versionName` (los pone el CI). minSdk 24, targetSdk 34.

## Pruebas
No hay pruebas de la página en el repo. Para cambios grandes, prueba con Playwright sirviendo el repo (`python3 -m http.server`), con un `data.bin` de prueba cifrado con una llave de prueba y gists/ntfy simulados (sin tocar los datos reales), como Ale, como Jon (`localStorage yo-soy=yo`), en `?editar` y en vista previa, y revisa que no haya errores en consola. Recuerda la regla 6.
