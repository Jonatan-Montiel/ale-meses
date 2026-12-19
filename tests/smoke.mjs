import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, webcrypto } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import puppeteer from 'puppeteer-core';
import { fotosHumo, makeData } from './mkdata.mjs';
import { installMocks } from './mocks.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const output = join(repo, 'tests/out');
const chrome = process.env.CHROME || [
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);

const scenarios = [
  { name: 'editar', viewer: 'yo', savedTheme: 'noche', query: '?editar' },
  { name: 'ale', viewer: 'ella', savedTheme: 'pastel', query: '' },
  { name: 'jon', viewer: 'yo', savedTheme: 'propio', query: '', identifyJon: true },
  { name: 'previa', viewer: 'ella', savedTheme: 'vino', query: '?ver=ella&pv=1', identifyJon: true, preview: true },
];
const tabs = ['inicio', 'recuerdos', 'mensajes', 'juntos', 'perfil'];
const romanticSections = {
  juntos: 'recuerdos', luna: 'recuerdos', promesa: 'juntos',
  pense: 'inicio', libro: 'recuerdos', profunda: 'inicio', cuentas: 'juntos', bebes: 'juntos',
};
const testService = 'Servicio de prueba';
const testPassword = 'clave-inventada-123';
const timeZone = 'America/Mexico_City';
const today = new Intl.DateTimeFormat('sv-SE', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const chargeInTwoDays = new Date(Date.parse(today) + 2 * 864e5);
const apellidosHumo = { yo: 'Apellidouno', ella: 'Apellidodos' };
const publicacionHumo = 'publicacion-humo';
const carruselHumo = fotosHumo.slice(0, 2).map(src => 'r:' + src);
const descripcionHumo = 'Dos momentos en una publicación de prueba.';
// El 29 de febrero necesita el último año con esa misma fecha.
let memoryYear = Number(today.slice(0, 4)) - 1;
while (today.endsWith('-02-29') && new Date(Date.UTC(memoryYear, 1, 29)).getUTCMonth() !== 1) memoryYear--;
const memoryYears = Number(today.slice(0, 4)) - memoryYear;
const memory = {
  id: 'evento-humo',
  t: 'Recuerdo sintético del calendario',
  f: memoryYear + today.slice(4),
  u: Date.now(),
};

async function startServer(directory) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.webmanifest': 'application/manifest+json',
    '.json': 'application/json',
    '.png': 'image/png',
  };
  const server = createServer(async (request, response) => {
    try {
      const { pathname } = new URL(request.url, 'http://localhost');
      const file = join(directory, pathname === '/' ? 'index.html' : pathname);
      const content = await readFile(file);
      response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
      response.end(content);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}

async function checkStructure(page, step) {
  const issues = await page.evaluate(() => {
    const visible = element => element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const empty = [...document.querySelectorAll('main section:not(.is-empty)')]
      .filter(section => visible(section) && !section.innerText.trim()
        && ![...section.children].some(visible))
      .map(section => section.id || '(sin id)');
    const buttons = [...document.querySelectorAll('button')]
      .filter(button => visible(button) && !button.innerText.trim()
        && !button.getAttribute('aria-label')?.trim())
      .map(button => button.id || button.className || button.outerHTML.slice(0, 100));
    return { empty, buttons };
  });
  if (issues.empty.length || issues.buttons.length) {
    throw new Error(`${step}: secciones vacías [${issues.empty}], botones sin nombre [${issues.buttons}]`);
  }
}

async function checkCsp(page) {
  const { policy, scripts } = await page.evaluate(() => ({
    policy: document.querySelector('meta[http-equiv="Content-Security-Policy" i]')?.content,
    scripts: [...document.querySelectorAll('script:not([src])')].map(script => script.textContent),
  }));
  const sources = policy?.split(';').map(part => part.trim().split(/\s+/))
    .find(([directive]) => directive === 'script-src');
  assert.ok(sources && scripts.length, 'Faltan script-src en la CSP o scripts inline');
  for (const script of scripts) {
    const hash = createHash('sha256').update(script).digest('base64');
    assert.ok(sources.includes(`'sha256-${hash}'`), 'La CSP no incluye el hash de un script inline');
  }
}

async function checkPublicationComposer(page, key, gist) {
  const folder = await mkdtemp(join(tmpdir(), 'publicacion-humo-'));
  const photos = [join(folder, 'vertical.jpg'), join(folder, 'horizontal.jpg')];
  const dialog = '#pubRedactar';
  const next = dialog + ' .pub-nueva-siguiente';
  const preview = dialog + ' .pub-nueva-marco';
  try {
    const images = await page.evaluate(() => [[270, 360], [360, 240]].map(([width, height]) => {
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width, height });
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#b8c4db';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#4a6254';
      ctx.fillRect(width / 5, height / 5, width * 3 / 5, height / 3);
      return canvas.toDataURL('image/jpeg').split(',')[1];
    }));
    await Promise.all(photos.map((path, i) => writeFile(path, Buffer.from(images[i], 'base64'))));
    await (await page.$('#carFile')).uploadFile(photos[0]);
    await page.waitForSelector(dialog + '[open] .pub-nueva-marco img', { visible: true });
    assert.ok(await page.$eval(dialog, node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return x === 0 && y === 0 && Math.abs(width - innerWidth) < 1 && Math.abs(height - innerHeight) < 1;
    }), 'El paso 1 debe ocupar toda la pantalla');
    await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay === 'pubRedactar');
    const [chooser] = await Promise.all([
      page.waitForFileChooser(), page.click(dialog + ' .pub-nueva-agregar'),
    ]);
    await chooser.accept([photos[1]]);
    await page.waitForFunction(() => document.querySelectorAll('#pubRedactar .pub-previa-elegir').length === 2);

    await page.click(dialog + ' .pub-proporcion-abrir');
    await page.click('#pubProporcion label:has(input[value="c"])');
    await page.click('#pubProporcion button[type="submit"]');
    await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay === 'pubRedactar');
    await page.$eval(preview + ' img', img => img.decode());
    await page.focus(preview);
    await page.keyboard.press('ArrowUp');
    const position = await page.$eval(preview + ' img', img => img.style.objectPosition);
    assert.notEqual(position, '50% 30%');
    assert.ok(await page.$eval(preview, node => Math.abs(node.offsetWidth - node.offsetHeight) < 2),
      'El marco del encuadre debe quedar cuadrado');
    await page.screenshot({ path: join(output, 'jon-publicar-paso1.png') });

    await page.click(next);
    const caption = 'Publicación cuadrada de prueba.';
    await page.type(dialog + ' textarea', caption);
    // Atrás (gesto del celular) desde la descripción regresa al encuadre sin cerrar.
    await page.evaluate(() => history.back());
    await page.waitForSelector(preview, { visible: true });
    await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay === 'pubRedactar');
    assert.equal(await page.$eval(dialog, node => node.open), true);
    assert.equal(await page.$eval(preview + ' img', img => img.style.objectPosition), position);
    await page.click(next);
    await page.click(dialog + ' button[aria-label="Volver al encuadre"]');
    assert.equal(await page.$eval(preview + ' img', img => img.style.objectPosition), position);
    await page.click(next);
    assert.equal(await page.$eval(dialog + ' textarea', node => node.value), caption);
    assert.equal(await page.$eval(dialog + ' .pub-nueva-resumen img', img => img.style.objectPosition), position);
    await page.screenshot({ path: join(output, 'jon-publicar-paso2.png') });
    await page.click(dialog + ' button[type="submit"]');
    await page.waitForSelector(dialog + '[open]', { hidden: true });
    await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay !== 'pubRedactar');

    const { p } = JSON.parse(await decrypt(key, gist.get('publicaciones.bin')));
    const post = p.find(item => item.c === caption);
    assert.equal(post?.r, 'c');
    assert.equal(post.f.length, 2);
    assert.deepEqual(post.e?.[post.f[0]], position.split(' ').map(value => Math.round(parseFloat(value))));
    await page.evaluate(() => PERFIL_GO('fotos'));
    const cell = `#perfilFotos [data-publicacion-perfil="${post.id}"]`;
    await page.waitForSelector(cell, { visible: true });
    await page.screenshot({ path: join(output, 'jon-perfil-fotos.png') });
    // Captura de las canciones y las pestañas de vidrio (solo para revisar a ojo).
    await page.evaluate(() => window.GOTO('cancion'));
    await new Promise(resolve => setTimeout(resolve, 600));
    await page.screenshot({ path: join(output, 'jon-canciones.png') });
    await page.evaluate(() => window.GOTO('perfil'));
    await page.waitForSelector(cell, { visible: true });
    // El «+» del perfil abre el mismo menú de agregar.
    await page.click('#perfilAgregar');
    await page.waitForSelector('#menuAgregar[open]', { visible: true });
    await page.screenshot({ path: join(output, 'jon-perfil-agregar.png') });
    await page.$eval('#menuAgregar .nav-menu-cerrar', button => button.click());
    await page.waitForSelector('#menuAgregar[open]', { hidden: true });
    // La cuadrícula se vuelve a pintar al sincronizar; se toca el botón vigente.
    await page.$eval(cell, button => button.click());
    const frame = `#publicaciones[open] [data-id="${post.id}"] .pub-foto`;
    await page.waitForSelector(frame + ' .pub-slide:first-child.pub-foto-cargada');
    assert.ok(await page.$eval(frame, node => Math.abs(node.offsetWidth / node.offsetHeight - 1) < .02),
      'La publicación cuadrada debe conservar su proporción en el feed');
    await page.click('#publicaciones .pub-back');
    await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay !== 'publicaciones');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

async function unlock(page, preview) {
  await page.waitForSelector('nav.tabbar button[data-k="inicio"]');
  if (!preview) {
    const zero = await page.waitForSelector('#lock .pad button::-p-text(0)', { visible: true });
    for (let digit = 0; digit < 4; digit++) await zero.click();
  }
  await page.waitForSelector('#lock', { hidden: true });
}

async function moverEncuadre(page) {
  const foto = '#inicio .portada-foto img';
  await page.waitForSelector(foto, { visible: true });
  await page.click('#inicio button[aria-label="Cambiar foto"]');
  await page.click('#portada-opciones button::-p-text(Mover encuadre)');
  const { posicion, flecha } = await page.$eval(foto, img => {
    const { width, height } = img.getBoundingClientRect();
    return { posicion: img.style.objectPosition,
      flecha: img.naturalWidth / img.naturalHeight > width / height ? 'ArrowLeft' : 'ArrowUp' };
  });
  await page.keyboard.press(flecha);
  await page.waitForFunction((selector, antes) => document.querySelector(selector).style.objectPosition !== antes, {}, foto, posicion);
  const nuevo = await page.$eval(foto, img => img.style.objectPosition);
  await page.click('.portada-acciones button::-p-text(Listo)');
  return nuevo;
}

async function openConfig(page) {
  await page.evaluate(() => window.GOTO('perfil'));
  await page.click('#perfilConfig');
  await page.waitForSelector('#configBuscar', { visible: true });
}

async function openEditorFromConfig(page, title = 'Publicar cambios') {
  await openConfig(page);
  await page.waitForFunction(label => [...document.querySelectorAll('#configGrupos button')].some(button => button.children[1]?.textContent === label), {}, title);
  await page.$$eval('#configGrupos button', (buttons, label) => {
    buttons.find(button => button.children[1].textContent === label).click();
  }, title);
  const panel = await page.waitForSelector('.ed-panel.open');
  if (title === 'Publicar cambios') return;
  const heading = await panel.waitForSelector('.config-barra h2', { visible: true });
  assert.equal(await heading.evaluate(node => node.textContent), title);
  assert.equal(await panel.$eval('.config-barra .ed-x', button => button.getAttribute('aria-label')), 'Atrás');
  assert.equal(await panel.$eval('.ed-save', button => button.textContent), 'Guardar');
}

async function checkOffline(page) {
  const setOnline = online => page.evaluate(value => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value });
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  }, online);
  try {
    await setOnline(false);
    await page.waitForFunction(() => {
      const banner = document.querySelector('.offline[role="status"]');
      return banner?.checkVisibility() && banner.textContent.includes('Sin internet');
    });
  } finally {
    await setOnline(true);
  }
  await page.waitForFunction(() => !document.querySelector('.offline')?.checkVisibility());
  await page.evaluate(() => { delete navigator.onLine; });
}

async function decrypt(key, encoded) {
  const cipher = await webcrypto.subtle.importKey(
    'raw', Buffer.from(key, 'base64url'), 'AES-GCM', false, ['decrypt'],
  );
  const bytes = Buffer.from(encoded, 'base64');
  const decoded = await webcrypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12) }, cipher, bytes.subarray(12),
  );
  return Buffer.from(decoded).toString();
}

async function encryptFixture(key, data) {
  const cipher = await webcrypto.subtle.importKey(
    'raw', Buffer.from(key, 'base64url'), 'AES-GCM', false, ['encrypt'],
  );
  const iv = randomBytes(12);
  const encrypted = await webcrypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, cipher, Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data)),
  );
  return Buffer.concat([iv, Buffer.from(encrypted)]).toString('base64');
}

async function checkSharedPlans(page, key, gist, pareja) {
  const notices = [];
  const onRequest = request => {
    if (request.method() === 'POST' && new URL(request.url()).hostname === 'ntfy.sh') {
      notices.push(request.fetchPostData());
    }
  };
  const patch = file => page.waitForResponse(async response => response.request().method() === 'PATCH'
    && response.url().endsWith('/gists/gmain') && response.ok()
    && Object.hasOwn(JSON.parse(await response.request().fetchPostData()).files, file));
  const decodeNotice = async body => {
    const { message } = JSON.parse(body);
    return message?.startsWith('nl1:') ? JSON.parse(await decrypt(key, message.slice(4))) : null;
  };
  const notice = id => page.waitForResponse(async response =>
    response.url() === 'https://ntfy.sh/' && response.request().method() === 'POST'
    && (await decodeNotice(await response.request().fetchPostData()))?.ir === id);
  const open = async (section, text, dialog) => {
    await page.$eval(`#${section}`, (root, text) => {
      [...root.querySelectorAll('button')].find(button => button.textContent === text).click();
    }, text);
    await page.waitForSelector(`#${dialog}[open]`, {visible: true});
  };
  const submit = id => page.$eval(`#${{cuentas: 'cuenta', bebes: 'bebe'}[id]}-dialogo[open] form`, form => form.requestSubmit());
  page.on('request', onRequest);
  try {
    await page.evaluate(() => window.GOTO('cuentas'));
    await open('cuentas', '＋ Agregar cuenta', 'cuenta-dialogo');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cuenta-servicio');
    await page.type('#cuenta-servicio', testService);
    await page.type('#cuenta-usuario', 'persona@ejemplo.invalid');
    await page.type('#cuenta-clave', testPassword);
    const accountSaved = patch('cuentas.bin');
    const accountNotice = notice('cuentas');
    await submit('cuentas');
    await Promise.all([accountSaved, accountNotice]);
    const { c: accounts } = JSON.parse(await decrypt(key, gist.get('cuentas.bin')));
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0].s, testService);
    const verCuenta = async () => {
      await page.$eval('#cuentas button.cuenta-fila', row => row.click());
      await page.waitForSelector('#cuenta-ver[open]', {visible: true});
    };
    await verCuenta();
    assert.equal(await page.$eval('#cuenta-ver-titulo', title => title.textContent), testService);
    await open('cuenta-ver', 'Editar', 'cuenta-dialogo');
    assert.equal(await page.$('#cuenta-ver[open]'), null);
    assert.equal(await page.$eval('#cuenta-dialogo-titulo', title => title.textContent), 'Editar cuenta');
    assert.deepEqual(await page.$eval('#cuenta-clave', input => [input.value, input.placeholder]),
      ['', 'Déjala vacía para no cambiarla']);
    const openGenerator = () => page.$eval('#cuenta-dialogo[open]', dialog => {
      [...dialog.querySelectorAll('button')].find(button => button.textContent === 'Generar').click();
    });
    const generatedPassword = () => page.$eval('#generador-clave[open] #gen-clave', secret => secret.textContent);
    await openGenerator();
    const defaultPassword = await generatedPassword();
    assert.equal(defaultPassword.length, 16);
    assert.match(defaultPassword, /[a-z]/);
    assert.match(defaultPassword, /[A-Z]/);
    assert.match(defaultPassword, /[2-9]/);
    assert.match(defaultPassword, /[!@#$%^&*\-_+=?]/);
    assert.doesNotMatch(defaultPassword, /[lI1O0]/);
    await page.$eval('#gen-longitud', slider => {
      slider.value = '24';
      slider.dispatchEvent(new Event('input'));
    });
    await page.click('#gen-grupo-3');
    const lettersAndDigits = await generatedPassword();
    assert.match(lettersAndDigits, /^[A-Za-z0-9]{24}$/);
    assert.match(lettersAndDigits, /[0-9]/);
    for (let i = 0; i < 4; i++) {
      await page.click('#generador-clave button[aria-label="Aumentar mínimo de números"]');
    }
    const generated = await generatedPassword();
    assert.match(generated, /^[A-Za-z0-9]{24}$/);
    assert.ok((generated.match(/\d/g) || []).length >= 5);
    await page.$eval('#generador-clave[open]', dialog => {
      [...dialog.querySelectorAll('button')].find(button => button.textContent === 'Usar esta contraseña').click();
    });
    assert.equal(await page.$('#generador-clave[open]'), null);
    assert.equal(await page.$eval('#gen-clave', secret => secret.textContent), '');
    assert.equal(await page.$eval('#cuenta-clave', input => input.value), generated);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#cuenta-dialogo[open]', {hidden: true});
    assert.equal(await page.$eval('#cuenta-clave', input => input.value), '');
    await open('cuentas', '＋ Agregar cuenta', 'cuenta-dialogo');
    await openGenerator();
    assert.equal(await page.$eval('#gen-longitud', slider => slider.value), '24');
    assert.equal(await page.$eval('#gen-grupo-3', input => input.checked), false);
    const reopened = await generatedPassword();
    assert.match(reopened, /^[A-Za-z0-9]{24}$/);
    assert.ok((reopened.match(/\d/g) || []).length >= 5);
    await page.evaluate(() => {
      document.querySelector('#cuenta-clave').value = 'clave-temporal-de-prueba';
      Object.defineProperty(document, 'hidden', {configurable: true, value: true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    assert.equal(await page.$('dialog.planes-dialogo[open]'), null);
    assert.deepEqual(await page.$$eval('#cuenta-clave, #gen-clave', nodes =>
      nodes.map(node => node.value ?? node.textContent)), ['', '']);
    const tryExport = token => page.evaluate(async token => {
      window.__exp = null;
      if (token) localStorage.setItem('gh-token', 'tok-sintetico');
      window.AndroidApp = { saveFile: (n, t) => { window.__exp = { n, t }; return 'Descargas/' + n; } };
      const button = [...document.querySelectorAll('#cuentas button')].find(b => b.textContent === 'Exportar contraseñas');
      const hidden = !!button.closest('[hidden]');
      button.click();
      await new Promise(r => setTimeout(r, 100));
      document.querySelector('dialog.confirm-action[aria-label="Exportar"][open] button.btn:not(.alt)').click();
      await new Promise(r => setTimeout(r, 100));
      delete window.AndroidApp;
      localStorage.removeItem('gh-token');
      return { hidden, exp: window.__exp };
    }, token);
    // «Soy Jon» del buzón (sin la app de Jon ni su token) no puede exportar
    const blocked = await tryExport(false);
    assert.equal(blocked.hidden, true);
    assert.equal(blocked.exp, null);
    const exported = (await tryExport(true)).exp;
    assert.match(exported.n, /^cuentas-\d{4}-\d{2}-\d{2}\.json$/);
    assert.deepEqual(JSON.parse(exported.t), [{ servicio: testService, usuario: 'persona@ejemplo.invalid', contrasena: testPassword, nota: '' }]);
    assert.equal(accounts[0].pw, testPassword);
    assert.equal(accounts[0].de, 'yo');
    await page.waitForFunction(() => localStorage.getItem('cuentas-cache')?.startsWith('nl1:')
      && !localStorage.getItem('cuentas-cache-pend'));
    const { text, cached, plain } = await page.evaluate(secrets => ({
      text: document.querySelector('#cuentas').innerText,
      cached: localStorage.getItem('cuentas-cache'),
      plain: [localStorage, sessionStorage].some(store => secrets.some(secret => JSON.stringify(store).includes(secret))),
    }), [testPassword, defaultPassword, lettersAndDigits, generated, reopened]);
    assert.ok(text.includes(testService) && !text.includes(testPassword));
    assert.equal(plain, false);
    assert.equal(JSON.parse(await decrypt(key, cached.slice(4)))[0].pw, testPassword);
    await verCuenta();
    const detalle = await page.$eval('#cuenta-ver', d => d.innerText);
    assert.ok(detalle.includes('persona@ejemplo.invalid') && detalle.includes('••••••') && !detalle.includes(testPassword));
    assert.ok(/Editar/.test(detalle) && /Borrar/.test(detalle));
    await page.$eval('#cuenta-ver button[aria-pressed]', button => button.click());
    assert.ok((await page.$eval('#cuenta-ver', d => d.innerText)).includes(testPassword));
    await page.screenshot({path: join(output, 'v-cuenta-ver.png')});
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    assert.ok(!(await page.$eval('#cuentas', section => section.innerText)).includes(testPassword));
    assert.equal(await page.$('#cuenta-ver[open]'), null);
    assert.equal((await page.$eval('#cuenta-ver', d => d.innerText)).includes(testPassword), false);
    const search = await page.evaluate(queries => {
      window.IDX_OPEN();
      const input = document.querySelector('.idx-p input');
      const results = queries.map(query => {
        input.value = query;
        input.dispatchEvent(new Event('input'));
        return document.querySelector('.idx-l').innerText;
      });
      input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
      return results;
    }, [testService, testPassword, 'Nuestras cuentas']);
    assert.match(search[0], /No encontré/);
    assert.match(search[1], /No encontré/);
    assert.match(search[2], /Nuestras cuentas/i);

    const clickIn = (sel, text) => page.$eval(sel, (root, text) =>
      [...root.querySelectorAll('button')].find(button => button.textContent === text).click(), text);
    await page.evaluate(() => window.GOTO('cuentas'));
    await verCuenta();
    await clickIn('#cuenta-ver', 'Borrar');
    assert.match(await page.$eval('#cuenta-ver', d => d.innerText), /para los dos\?/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#cuenta-ver[open]', {hidden: true});
    await verCuenta();
    assert.doesNotMatch(await page.$eval('#cuenta-ver', d => d.innerText), /para los dos\?/);
    await clickIn('#cuenta-ver', 'Borrar');
    const deleted = patch('cuentas.bin');
    await clickIn('#cuenta-ver', 'Sí, borrar');
    await deleted;
    assert.equal(await page.$('#cuenta-ver[open]'), null);
    const { c: afterDelete } = JSON.parse(await decrypt(key, gist.get('cuentas.bin')));
    assert.deepEqual([afterDelete[0].x, afterDelete[0].pw], [1, '']);
    assert.equal(await page.$('#cuentas button.cuenta-fila'), null);

    const refresh = file => page.evaluate(async name => {
      await window.__GG.pull(name, true);
      document.dispatchEvent(new Event('visibilitychange'));
    }, file);
    const legacy = {id: 'cuenta-anterior', a: Date.now(), u: Date.now(), de: 'ella',
      s: 'Correo antiguo', us: 'ejemplo@ejemplo.invalid', pw: 'clave-legacy-inventada'};
    gist.set('cuentas.bin', await encryptFixture(key, {c: [...afterDelete, legacy]}));
    await refresh('cuentas.bin');
    await page.waitForSelector('#cuentas button[data-id="cuenta-anterior"]', {visible: true});
    const pick = (group, value) => page.$eval(`#${group} button[data-v="${value}"]`, button => button.click());
    const formula = '=HIPERVINCULO("https://ejemplo.invalid","Abrir")';
    await page.evaluate(() => {
      window.cobrosHumo = [];
      new MutationObserver(mutations => {
        for (const mutation of mutations) for (const node of mutation.addedNodes) {
          if (node.classList?.contains('zb-toast') && /^(💳|⏰ La prueba)/u.test(node.textContent)) {
            window.cobrosHumo.push(node.textContent);
          }
        }
      }).observe(document.body, {childList: true, subtree: true});
    });
    const monthlyService = 'Música de prueba';
    for (const [service, cost, period, day, month, payer] of [
      [monthlyService, '219.5', 'm', chargeInTwoDays.getUTCDate(), null, 'yo'],
      [formula, '1200', 'a', 31, 2, 'mitad'],
    ]) {
      await open('cuentas', '＋ Agregar cuenta', 'cuenta-dialogo');
      await pick('cuenta-tipos', 'sub');
      await page.type('#cuenta-servicio', service);
      await page.type('#cuenta-usuario', 'demo@ejemplo.invalid');
      await page.type('#cuenta-clave', 'clave-busqueda-inventada');
      await page.type('#cuenta-nota', 'Nota Sintética');
      await page.type('#cuenta-costo', cost);
      await page.select('#cuenta-periodo', period);
      await page.select('#cuenta-paga', payer);
      if (period === 'a') await page.type('#cuenta-mes', String(month));
      await page.type('#cuenta-dia', '32');
      assert.equal(await page.$eval('#cuenta-dialogo form', form => form.checkValidity()), false);
      await page.$eval('#cuenta-dia', input => { input.value = ''; });
      await page.type('#cuenta-dia', String(day));
      const saved = patch('cuentas.bin');
      await submit('cuentas');
      await saved;
    }
    const readAccounts = async () => JSON.parse(await decrypt(key, gist.get('cuentas.bin'))).c;
    const subscriptions = await readAccounts();
    const monthly = subscriptions.find(x => x.s === monthlyService);
    const annual = subscriptions.find(x => x.s === formula);
    assert.deepEqual([monthly.k, monthly.c, monthly.p, monthly.dc, monthly.mc],
      ['sub', 219.5, 'm', chargeInTwoDays.getUTCDate(), undefined]);
    assert.deepEqual([annual.k, annual.c, annual.p, annual.dc, annual.mc], ['sub', 1200, 'a', 31, 2]);
    assert.deepEqual([monthly.pg, annual.pg], ['yo', 'mitad']);
    const resumen = () => page.$eval('#cuentas .cuenta-resumen', node => node.innerText);
    const fila = id => `#cuentas button[data-id="${id}"]`;
    const textoFila = id => page.$eval(fila(id), node => node.innerText);
    const reparto = (yo, ella) => `${pareja.yo} paga $${yo} · ${pareja.ella} paga $${ella} al mes`;
    assert.match(await resumen(), /Pagan \$319\.50 al mes/);
    assert.ok((await resumen()).includes(reparto('269.50', '50.00')));
    assert.match(await textoFila(monthly.id), /en 2 días/);
    assert.ok((await textoFila(monthly.id)).includes('Paga ' + pareja.yo));
    assert.equal(await page.$('#cuentas button[data-id="cuenta-anterior"]'), null);
    const monthlyNotice = `💳 ${monthlyService} se cobra en 2 días: $219.50 · le toca a ${pareja.yo}`;
    await page.waitForFunction(text => window.cobrosHumo.includes(text), {}, monthlyNotice);
    assert.deepEqual(await page.evaluate(id => Object.entries(localStorage)
      .filter(([key]) => key.startsWith('cuenta-cobro:' + id + ':')), monthly.id),
      [[`cuenta-cobro:${monthly.id}:${chargeInTwoDays.toISOString().slice(0, 10)}`, '1']]);
    await page.waitForFunction(text => ![...document.querySelectorAll('.cuenta-aviso')]
      .some(toast => toast.textContent === text), {}, monthlyNotice);
    await refresh('cuentas.bin');
    await page.evaluate(() => window.dispatchEvent(new Event('unlocked')));

    const searchAccount = value => page.$eval('#cuenta-buscar', (input, text) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
    }, value);
    const visibleAccounts = () => page.$$eval('#cuentas .cuenta-s', nodes => nodes.map(node => node.textContent));
    await searchAccount('MUSICA');
    assert.deepEqual(await visibleAccounts(), [monthlyService]);
    await searchAccount('demo@ejemplo');
    assert.equal((await visibleAccounts()).length, 2);
    await searchAccount('nota sintetica');
    assert.equal((await visibleAccounts()).length, 2);
    await searchAccount('clave-busqueda-inventada');
    assert.deepEqual(await visibleAccounts(), []);
    await page.evaluate(() => window.GOTO('inicio'));
    await page.waitForFunction(() => document.getElementById('cuenta-buscar').value === '');
    await page.evaluate(() => window.GOTO('cuentas'));
    await page.$eval(`#cuentas button[data-id="${annual.id}"]`, button => button.click());
    await page.waitForSelector('#cuenta-ver[open]', {visible: true});
    const annualDetail = await page.$eval('#cuenta-ver', d => d.innerText);
    assert.match(annualDetail, /\$1,200\.00\/año/);
    assert.match(annualDetail, /Próximo cobro: 2[89] feb/);
    assert.match(annualDetail, /A medias/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#cuenta-ver[open]', {hidden: true});
    const exportedSub = JSON.parse((await tryExport(true)).exp.t).find(row => row.servicio === formula);
    assert.deepEqual(exportedSub, {servicio: formula, usuario: 'demo@ejemplo.invalid',
      contrasena: 'clave-busqueda-inventada', nota: 'Nota Sintética', tipo: 'sub', costo: 1200,
      cobro: {cada: 'a', dia: 31, mes: 2}});
    const csv = await page.evaluate(async () => {
      const create = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
      let download;
      try {
        URL.createObjectURL = blob => {
          if (blob.type === 'text/csv') download = blob.text();
          return create.call(URL, blob);
        };
        HTMLAnchorElement.prototype.click = function () {
          if (!this.download.endsWith('.csv')) click.call(this);
        };
        localStorage.setItem('gh-token', 'tok-sintetico');
        [...document.querySelectorAll('#cuentas button')].find(b => b.textContent === 'Exportar contraseñas').click();
        const dialog = document.querySelector('dialog[aria-label="Exportar"][open]');
        const closed = new Promise(resolve => dialog.addEventListener('close', resolve, {once: true}));
        dialog.querySelector('button.btn:not(.alt)').click();
        await closed;
        return await download;
      } finally {
        URL.createObjectURL = create;
        HTMLAnchorElement.prototype.click = click;
        localStorage.removeItem('gh-token');
      }
    });
    assert.ok(csv.split('\r\n').some(line => line.startsWith(`"'${formula.replaceAll('"', '""')}",`)));
    await page.$eval(`#cuentas button[data-id="${annual.id}"]`, button => button.click());
    await open('cuenta-ver', 'Editar', 'cuenta-dialogo');
    await pick('cuenta-tipos', '');
    const converted = patch('cuentas.bin');
    await submit('cuentas');
    await converted;
    const shared = (await readAccounts()).find(x => x.id === annual.id);
    assert.equal(shared.k, 'cta');
    const camposSub = ['c', 'p', 'dc', 'mc', 'pg', 'pt', 'pf0', 'gratis'];
    assert.ok(camposSub.every(field => !Object.hasOwn(shared, field)));
    assert.deepEqual(await visibleAccounts(), [formula, legacy.s]);

    // Una suscripción anterior al selector queda sin asignar.
    const unassigned = {...monthly, id: 'sub-sin-paga', s: 'Servicio sin asignar', c: 9,
      dc: new Date(Date.parse(today) + 9 * 864e5).getUTCDate()};
    delete unassigned.pg;
    gist.set('cuentas.bin', await encryptFixture(key, {c: [...await readAccounts(), unassigned]}));
    await refresh('cuentas.bin');
    const trialService = 'Cine de prueba';
    const finPrueba = chargeInTwoDays.toISOString().slice(0, 10);
    await open('cuentas', '＋ Agregar cuenta', 'cuenta-dialogo');
    await pick('cuenta-tipos', 'sub');
    await page.type('#cuenta-servicio', trialService);
    await page.type('#cuenta-usuario', 'demo@ejemplo.invalid');
    await page.type('#cuenta-clave', 'clave-cine-inventada');
    await page.type('#cuenta-costo', '40');
    await page.type('#cuenta-dia', String(chargeInTwoDays.getUTCDate()));
    await page.select('#cuenta-paga', 'turno');
    await page.click('#cuenta-prueba');
    const valid = () => page.$eval('#cuenta-dialogo form', form => form.checkValidity());
    assert.equal(await valid(), false);
    await page.select('#cuenta-turno', 'ella');
    assert.equal(await valid(), false);
    await page.$eval('#cuenta-fin-prueba', (input, date) => { input.value = date; }, finPrueba);
    assert.equal(await valid(), true);
    const trialSaved = patch('cuentas.bin');
    await submit('cuentas');
    await trialSaved;
    const trial = (await readAccounts()).find(x => x.s === trialService);
    assert.deepEqual([trial.pg, trial.pt, trial.pf0, trial.gratis], ['turno', 'ella', finPrueba, finPrueba]);
    assert.match(await resumen(), /Pagan \$228\.50 al mes/);
    assert.ok((await resumen()).includes(reparto('219.50', '0.00') + ' · $9.00 sin asignar'));
    assert.match(await resumen(), /\+ 1 prueba gratis/);
    assert.match(await textoFila(trial.id), /Prueba gratis hasta/);
    assert.ok((await textoFila(trial.id)).includes(`paga ${pareja.ella} (se turnan)`));
    assert.doesNotMatch(await textoFila(unassigned.id), /[Pp]aga |[Aa] medias|se turnan/);
    const cachedTrial = await page.waitForFunction(() => localStorage.getItem('cuentas-cache')?.startsWith('nl1:')
      && !localStorage.getItem('cuentas-cache-pend') && localStorage.getItem('cuentas-cache'));
    const cachedAccounts = JSON.parse(await decrypt(key, (await cachedTrial.jsonValue()).slice(4)));
    assert.equal(cachedAccounts.find(x => x.id === trial.id).gratis, finPrueba);
    const pruebaAntes = `⏰ La prueba de ${trialService} termina en 2 días: cancélala o se cobra $40.00`;
    const pruebaHoy = `⏰ La prueba de ${trialService} termina hoy: cancélala o se cobra $40.00`;
    const esperaAviso = text => page.waitForFunction(value => window.cobrosHumo.includes(value), {}, text);
    const cuentaAvisos = text => page.evaluate(value => window.cobrosHumo.filter(t => t === value).length, text);
    const simularFecha = date => page.evaluate(value => {
      const RealDate = window.DateRealHumo ??= Date;
      window.Date = value ? class extends RealDate {
        constructor(...args) { super(...(args.length ? args : [value + 'T18:00:00Z'])); }
      } : RealDate;
      window.dispatchEvent(new Event('unlocked'));
    }, date);
    await esperaAviso(pruebaAntes);
    await refresh('cuentas.bin');
    await simularFecha(null);
    await simularFecha(finPrueba);
    await esperaAviso(pruebaHoy);
    await refresh('cuentas.bin');
    await simularFecha(finPrueba);
    const marcasPrueba = id => page.evaluate(trialId => Object.keys(localStorage)
      .filter(key => key.startsWith('cuenta-prueba-') && key.includes(':' + trialId + ':')).sort(), id);
    assert.deepEqual(await marcasPrueba(trial.id), [
      `cuenta-prueba-antes:${trial.id}:${finPrueba}`,
      `cuenta-prueba-hoy:${trial.id}:${finPrueba}`,
    ]);
    const fechaSiguiente = new Date(chargeInTwoDays);
    fechaSiguiente.setUTCDate(fechaSiguiente.getUTCDate() + 1);
    await simularFecha(fechaSiguiente.toISOString().slice(0, 10));
    assert.match(await resumen(), /Pagan \$268\.50 al mes/);
    assert.ok((await resumen()).includes(reparto('239.50', '20.00')));
    assert.doesNotMatch(await textoFila(trial.id), /Prueba gratis/);
    assert.ok((await textoFila(trial.id)).includes(`paga ${pareja.yo} (se turnan)`));
    assert.equal(await cuentaAvisos(pruebaAntes), 1);
    assert.equal(await cuentaAvisos(pruebaHoy), 1);
    await simularFecha(null);
    // el otro celular cambia la prueba gratis mientras esta ventana está abierta; aquí solo se edita la nota
    await page.$eval(`#cuentas button[data-id="${trial.id}"]`, button => button.click());
    await page.waitForSelector('#cuenta-ver[open]', {visible: true});
    await open('cuenta-ver', 'Editar', 'cuenta-dialogo');
    const remotas = await readAccounts();
    const otraFecha = '2031-01-15';
    gist.set('cuentas.bin', await encryptFixture(key, {c: remotas.map(x => x.id === trial.id
      ? {...x, gratis: otraFecha, u: x.u + 5000} : x)}));
    await refresh('cuentas.bin');
    await page.$eval('#cuenta-nota', input => { input.value = 'Nota editada a la vez'; });
    const concurrente = patch('cuentas.bin');
    await submit('cuentas');
    await concurrente;
    const tras = (await readAccounts()).find(x => x.id === trial.id);
    assert.deepEqual([tras.n, tras.gratis], ['Nota editada a la vez', otraFecha]);
    await page.$eval(fila(trial.id), button => button.click());
    await open('cuenta-ver', 'Editar', 'cuenta-dialogo');
    await pick('cuenta-tipos', '');
    const trialConverted = patch('cuentas.bin');
    await submit('cuentas');
    await trialConverted;
    const trialShared = (await readAccounts()).find(x => x.id === trial.id);
    assert.equal(trialShared.k, 'cta');
    assert.ok(camposSub.every(field => !Object.hasOwn(trialShared, field)));
    assert.deepEqual(await marcasPrueba(trial.id), []);

    // una versión anterior de la página edita la nota sin conocer los campos de suscripción
    const current = await readAccounts();
    const viejo = current.find(x => x.id === monthly.id);
    const sinSub = {...viejo, n: 'Nota de versión anterior', u: viejo.u + 5000};
    for (const field of ['k', ...camposSub]) delete sinSub[field];
    gist.set('cuentas.bin', await encryptFixture(key, {c: current.map(x => x.id === monthly.id ? sinSub : x)}));
    await refresh('cuentas.bin');
    await pick('cuenta-grupos', 'sub');
    await page.waitForSelector(`#cuentas button[data-id="${monthly.id}"]`, {visible: true});
    assert.ok((await textoFila(monthly.id)).includes('Paga ' + pareja.yo));
    await page.$eval(`#cuentas button[data-id="${monthly.id}"]`, button => button.click());
    await clickIn('#cuenta-ver', 'Borrar');
    const deletedSub = patch('cuentas.bin');
    await clickIn('#cuenta-ver', 'Sí, borrar');
    await deletedSub;
    const tombstone = (await readAccounts()).find(x => x.id === monthly.id);
    assert.equal(tombstone.x, 1);
    assert.ok(['k', ...camposSub].every(field => !Object.hasOwn(tombstone, field)));
    assert.equal(await page.evaluate(text => window.cobrosHumo.filter(t => t === text).length, monthlyNotice), 1);

    await page.evaluate(() => window.GOTO('bebes'));
    const primero = apellidosHumo.yo + ' ' + apellidosHumo.ella;
    const invertido = apellidosHumo.ella + ' ' + apellidosHumo.yo;
    assert.deepEqual(await page.$$eval('#bebe-apellidos button', botones => botones.map(b => b.textContent)),
      ['Solo nombre', primero, invertido]);
    const babyNotice = notice('bebes');
    for (const [name, gender] of [['Álex', 'ambos'], ['Lía', 'nina']]) {
      await open('bebes', '＋ Proponer nombre', 'bebe-dialogo');
      await page.type('#bebe-nombre', name);
      assert.deepEqual(await page.$$eval('#bebe-dialogo .bebe-previa small', nodes => nodes.map(n => n.textContent)),
        [name + ' ' + primero, name + ' ' + invertido]);
      await page.select('#bebe-genero', gender);
      const nameSaved = patch('bebes.bin');
      await submit('bebes');
      await nameSaved;
    }
    await open('bebes', '＋ Proponer nombre', 'bebe-dialogo');
    await page.type('#bebe-nombre', 'alex');
    await submit('bebes');
    assert.match(await page.$eval('#bebe-dialogo[open] [role="status"]', status => status.textContent), /ya está en la lista/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#bebe-dialogo[open]', {hidden: true});
    const likeSaved = patch('bebes.bin');
    await page.$eval('#bebes .bebe-fila button[aria-pressed="false"]', button => button.click());
    await Promise.all([likeSaved, babyNotice]);
    const { b: names } = JSON.parse(await decrypt(key, gist.get('bebes.bin')));
    assert.deepEqual(names.map(name => [name.nm, name.g, name.de]), [['Álex', 'ambos', 'yo'], ['Lía', 'nina', 'yo']]);
    assert.deepEqual(names[0].l, {yo: 1});
    await pick('bebe-apellidos', 'yo');
    assert.match(await page.$eval('#bebes .bebe-nm', node => node.innerText), new RegExp(primero + '.*♥', 's'));
    await pick('bebe-apellidos', 'ella');
    assert.equal(await page.$eval('#bebes .bebe-nm', node => node.firstChild.textContent), 'Álex ' + invertido);
    assert.equal(await page.evaluate(() => localStorage.getItem('bebe-orden-apellidos')), 'ella');
    await page.waitForFunction(apellidos => {
      document.querySelector(`#bebes button[aria-label="Editar Álex ${apellidos}"]`)?.click();
      return document.querySelector('#bebe-dialogo[open]');
    }, {polling: 200}, invertido);
    assert.equal(await page.$eval('#bebe-dialogo[open] h3', title => title.textContent), 'Editar nombre');
    assert.equal(await page.$eval('#bebe-nombre', input => input.value), 'Álex');
    assert.equal(await page.$eval('#bebe-genero', select => select.value), 'ambos');
    assert.deepEqual(await page.$$eval('#bebe-dialogo .bebe-previa small', nodes => nodes.map(n => n.textContent)),
      ['Álex ' + primero, 'Álex ' + invertido]);
    await page.$eval('#bebe-nombre', input => { input.value = 'lia'; });
    await submit('bebes');
    assert.match(await page.$eval('#bebe-dialogo[open] [role="status"]', status => status.textContent), /ya está en la lista/);
    await page.$eval('#bebe-nombre', input => { input.value = 'Alex'; });
    await page.select('#bebe-genero', 'nino');
    const editSaved = patch('bebes.bin');
    await submit('bebes');
    await editSaved;
    const { b: editedNames } = JSON.parse(await decrypt(key, gist.get('bebes.bin')));
    const editedName = editedNames.find(name => name.id === names[0].id);
    assert.ok(editedName.u > names[0].u);
    assert.equal(editedName.e, editedName.u);
    assert.deepEqual(editedName, {...names[0], nm: 'Alex', g: 'nino', u: editedName.u, e: editedName.e});
    const visibles = () => page.$$eval('#bebes .bebe-nm', nodes => nodes.map(node => node.firstChild.textContent));
    await page.waitForFunction(() => !document.querySelector('#bebe-dialogo[open]'));
    assert.deepEqual(await visibles(), ['Alex ' + invertido]);
    await pick('bebe-apellidos', '');
    assert.deepEqual(await visibles(), ['Alex']);
    await pick('bebe-filtro', 'nina');
    assert.deepEqual(await visibles(), ['Lía']);
    await pick('bebe-filtro', 'nino');
    assert.deepEqual(await visibles(), ['Alex']);
    assert.equal(await page.$eval('#bebe-filtro button[data-v="nino"]', button => button.getAttribute('aria-pressed')), 'true');
    await pick('bebe-propuestas', 'ella');
    assert.deepEqual(await visibles(), []);
    await pick('bebe-propuestas', 'yo');
    assert.deepEqual(await visibles(), ['Alex']);
    await open('bebes', '＋ Proponer nombre', 'bebe-dialogo');
    assert.equal(await page.$eval('#bebe-genero', select => select.value), 'nino');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#bebe-dialogo[open]'));
    await page.$eval('#bebes', section => window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - 110));
    await page.screenshot({path: join(output, 'v-bebe-filtros.png')});
    assert.ok(!(await page.$eval('#bebes .bebe-lista', n => n.innerText)).includes('null'));
    await pick('bebe-propuestas', '');
    await pick('bebe-filtro', 'nina');
    await pick('bebe-propuestas', 'dos');
    assert.match(await page.$eval('#bebes .romance-list', node => node.textContent), /gusten a los dos/);
    const now = Date.now();
    const namesWithFavorites = editedNames.map(x => x.nm === 'Lía'?{...x,u:now,l:{yo:1,ella:1}}:x);
    namesWithFavorites.push(
      {id:'nombre-alma',a:now,u:now,de:'ella',nm:'Alma',g:'nina'},
      {id:'nombre-zoe',a:now,u:now,de:'ella',nm:'Zoe',g:'nina',l:{ella:1}},
    );
    gist.set('bebes.bin', await encryptFixture(key, {b: namesWithFavorites}));
    await refresh('bebes.bin');
    await page.waitForSelector('#bebes .bebe-nm', {visible: true});
    assert.deepEqual(await visibles(), ['Lía']);
    assert.match(await page.$eval('#bebes .bebe-nm', node => node.textContent), /💞/);
    await pick('bebe-propuestas', '');
    assert.deepEqual(await visibles(), ['Lía', 'Zoe', 'Alma']);
    await pick('bebe-filtro', 'nino');
    await pick('bebe-propuestas', 'dos');
    assert.deepEqual(await visibles(), []);

    const novedadesPrivadas = [trialService, ...Object.values(apellidosHumo), '"pg"', '"pt"', '"pf0"', '"gratis"'];
    assert.ok(Object.values(apellidosHumo).every(value => !JSON.stringify(names).includes(value)));
    assert.equal(await page.evaluate(values => [localStorage, sessionStorage].some(store =>
      Object.values(store).some(text => values.some(value => text.includes(value)))), novedadesPrivadas), false);
    const bodies = await Promise.all(notices);
    const sent = [];
    for (const body of bodies) {
      const decoded = await decodeNotice(body);
      if (['cuentas', 'bebes'].includes(decoded?.ir)) sent.push(decoded);
      for (const payload of [body, JSON.stringify(decoded)]) {
        assert.ok(!payload.includes(testPassword));
        assert.ok(!payload.includes(generated));
        assert.ok(!payload.includes(testService));
        assert.ok(!payload.includes('persona@ejemplo.invalid'));
        assert.ok(!payload.includes('219.50'));
        assert.ok(!payload.includes(monthlyService));
        assert.ok(!payload.includes('demo@ejemplo.invalid'));
        assert.ok(novedadesPrivadas.every(value => !payload.includes(value)));
        assert.ok(!payload.includes('le toca a'));
      }
    }
    assert.deepEqual(sent.map(notice => notice.m), [
      '🔑 Jon actualizó «Nuestras cuentas»', '👶 Jon propuso un nombre: Álex',
    ]);
  } finally {
    page.off('request', onRequest);
  }
}

async function checkLetterImport(page, key, gist, initial) {
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('parajon-cache') || '[]')
    .some(item => item.id === 'cuando-existente'));
  await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 });
  const writes = [], notices = [];
  const track = request => {
    const url = new URL(request.url());
    if (request.method() === 'PATCH' && url.hostname === 'api.github.com' && url.pathname === '/gists/gmain') {
      writes.push(request.fetchPostData());
    }
    if (request.method() === 'POST' && url.href === 'https://ntfy.sh/') notices.push(request);
  };
  page.on('request', track);
  try {
    await page.evaluate(() => GOTO('abrela'));
    assert.equal(await page.$('#abrela .dp-chips, #abrela .dp-b'), null);
    await openConfig(page);
    await page.$$eval('#configGrupos button', buttons => {
      const title = document.querySelector('#abrela h2').textContent.trim();
      buttons.find(button => button.children[1].textContent === title).click();
    });
    const outgoing = '#configDuo [data-duo-editor="abrela"]';
    await page.$eval(`${outgoing} button::-p-text(Importar cartas)`, button => button.click());
    const input = `${outgoing} .pj-import textarea`;
    const review = `${outgoing} .pj-import button[type="submit"]`;
    const confirm = 'dialog.confirm-action[aria-label="Importar"][open]';
    const paste = value => page.$eval(input, (textarea, text) => { textarea.value = text; }, value);

    await paste('[mes 121]\nTexto fuera de rango');
    await page.$eval(review, button => button.click());
    assert.match(await page.$eval('.pj-import [role="status"]', status => status.textContent), /entre 1 y 120/);
    await paste('[mensajes]\nUn mensaje\n[sorpresa 2099-1-01 Regalo]\nTexto');
    await page.$eval(review, button => button.click());
    assert.match(await page.$eval('.pj-import [role="status"]', status => status.textContent), /AAAA-MM-DD/);
    assert.equal(await page.$(confirm), null);

    await paste([
      '[carta]\nTexto principal de prueba.\n\nSegundo párrafo.',
      '[mes 3] Título nuevo\nTexto del tercer mes.',
      '[mes 4]\nTexto del cuarto mes.\n[Posdata] Fin de la prueba.',
      '[abrela 💧ESTÉS SIN ENERGÍA]\nTexto que ya existía.\n  ---  \nVersión agregada.',
      '[abrela necesites una pausa]\nTexto de pausa.\n---\nPrimera variante.\n---\nSegunda variante.',
      '[vales]\n☕ Bebida de prueba | Detalle de prueba\nPase de prueba',
      '[razones]\n  RAZÓN    EXISTENTE  \nRazón nueva',
      '[galletas]\nFortuna de prueba\nFORTUNA    DE PRUEBA',
      '[mensajes]\nMensaje DUO de prueba',
      '[sorpresa 2099-01-01 🎁 Prueba]\nTexto de sorpresa.\n\nSegundo párrafo.',
      '[sorpresa 2099-01-01 ⭐  OTRA   PRUEBA]\nTexto actualizado.',
    ].join('\r\n\r\n'));
    await page.$eval(review, button => button.click());
    const dialog = await page.waitForSelector(confirm, { visible: true });
    assert.deepEqual(await dialog.$$eval('p', lines => lines.map(line => line.textContent)), [
      'Carta principal: se reemplaza',
      'Cartas del mes: 1 nuevas, 1 actualizadas (meses 3, 4)',
      'Ábrela cuando: 1 nuevas, 1 actualizadas',
      'Vales: 2 nuevos (0 ya estaban)',
      'Razones: 1 nuevos (1 ya estaban)',
      'Galletas: 1 nuevos (1 ya estaban)',
      'Mensajes: 1 nuevos (0 ya estaban)',
      'Sorpresas: 1 nuevas, 1 actualizadas',
    ]);
    await dialog.$eval('button::-p-text(Cancelar)', button => button.click());
    await page.waitForSelector(confirm, { hidden: true });
    assert.equal(gist.get('parajon.bin'), initial);
    assert.equal(notices.length, 0);

    await page.$eval(review, button => button.click());
    const again = await page.waitForSelector(confirm, { visible: true });
    await again.$eval('button.btn:not(.alt)', button => button.click());
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 });
    const letterWrites = (await Promise.all(writes))
      .filter(body => Object.hasOwn(JSON.parse(body).files, 'parajon.bin'));
    assert.equal(letterWrites.length, 1, 'La importación debe guardar parajon.bin una sola vez');
    assert.equal(notices.length, 1, 'El lote debe mandar un solo aviso cuando está habilitado');

    const { p } = JSON.parse(await decrypt(key, gist.get('parajon.bin')));
    const fields = records => records.map(({ k, m, h, w, t, v, o }) => ({ k, m, h, w, t, v, o }));
    const opened = JSON.parse(await decrypt(key, initial)).p.find(x => x.id === 'cuando-existente').o;
    assert.deepEqual(fields(p.filter(x => x.para === 'ella' && !x.x && ['cartaj', 'mes', 'carta'].includes(x.k))), fields([
      { k: 'cartaj', t: 'Texto principal de prueba.\n\nSegundo párrafo.', o: 0 },
      { k: 'mes', m: 3, h: 'Título nuevo', t: 'Texto del tercer mes.', o: 0 },
      { k: 'carta', w: 'estés sin energía', t: 'Texto que ya existía.', v: ['Versión agregada.'], o: opened },
      { k: 'mes', m: 4, h: '', t: 'Texto del cuarto mes.\n[Posdata] Fin de la prueba.' },
      { k: 'carta', w: 'necesites una pausa', t: 'Texto de pausa.', v: ['Primera variante.', 'Segunda variante.'] },
    ]));
    assert.equal(p.find(x => x.id === 'principal-existente')?.o, 0);
    assert.equal(p.find(x => x.id === 'mes-existente')?.o, 0);
    assert.equal(p.find(x => x.id === 'para-jon')?.t, 'Texto de otro destinatario.');
    const paraAle = k => p.filter(x => x.para === 'ella' && !x.x && x.k === k);
    assert.deepEqual(paraAle('vale').map(({ id, a, u, para, ...vale }) => vale), [
      { k: 'vale', t: 'Bebida de prueba', d: 'Detalle de prueba', e: '☕' },
      { k: 'vale', t: 'Pase de prueba', d: '', e: '🎟️' },
    ]);
    assert.deepEqual(paraAle('razon').map(x => x.t), ['Razón existente', 'Razón nueva']);
    assert.deepEqual(paraAle('fortuna').map(x => x.t), ['Fortuna de prueba']);
    assert.deepEqual(paraAle('msg').map(x => x.t), ['Mensaje DUO de prueba']);
    assert.deepEqual(paraAle('sorpresa').map(({ f, e, n, t, o }) => ({ f, e, n, t, o })), [
      { f: '2099-01-01', e: '⭐', n: 'Otra prueba', t: 'Texto actualizado.', o: 0 },
      { f: '2099-01-01', e: '🎁', n: 'Prueba', t: 'Texto de sorpresa.\n\nSegundo párrafo.', o: undefined },
    ]);
    assert.equal(paraAle('sorpresa')[0].id, 'sorpresa-existente');
    await page.evaluate(() => GOTO('inicio'));
  } finally {
    page.off('request', track);
  }
}

async function checkListImport(page) {
  const section = '#ed-importar-listas';
  await page.$eval(`${section} .ed-sec-h`, button => button.click());
  const input = `${section} textarea`;
  const review = `${section} button[type="submit"]`;
  const status = `${section} [role="status"]`;
  const confirm = 'dialog.confirm-action[aria-label="Reemplazar listas"][open]';
  const paste = value => page.$eval(input, (textarea, text) => { textarea.value = text; }, value);
  const values = title => page.$$eval(`.ed-sec[data-editor-title="${title}"] .ed-list textarea`, fields => fields.map(f => f.value));
  const preguntas = ['¿Cuál es la opción A?', '¿Cuál es la opción B?'];
  const comida = ['Sopa de prueba', 'Ensalada de prueba'];
  const previo = { preguntas: await values('Pregunta del día'), comida: await values('Rueda de la comida'), ruleta: await values('Ruleta de citas') };

  await paste('[comida]\n' + Array.from({ length: 13 }, (_, i) => `Opción ${i + 1}`).join('\n'));
  await page.$eval(review, button => button.click());
  assert.match(await page.$eval(status, el => el.textContent), /Línea 14: .*Comida.*hasta 12/);
  assert.equal(await page.$(confirm), null);
  assert.deepEqual(await values('Rueda de la comida'), previo.comida);

  await paste('[preguntas]\nPregunta de prueba\n[desconocido]\nOpción de prueba');
  await page.$eval(review, button => button.click());
  assert.match(await page.$eval(status, el => el.textContent), /Línea 3: encabezado desconocido/);
  assert.equal(await page.$(confirm), null);

  await paste(['[preguntas]', ...preguntas, '', '[comida]', ...comida].join('\r\n'));
  await page.$eval(review, button => button.click());
  const dialog = await page.waitForSelector(confirm, { visible: true });
  assert.deepEqual(await dialog.$$eval('p', lines => lines.map(line => line.textContent)), [
    `Preguntas: ${previo.preguntas.length} → 2, se reemplazan`,
    `Comida: ${previo.comida.length} → 2, se reemplazan`,
  ]);
  assert.deepEqual(await values('Pregunta del día'), previo.preguntas);
  await dialog.$eval('button.btn:not(.alt)', button => button.click());
  await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('en el borrador'), {}, status);
  assert.deepEqual(await values('Pregunta del día'), preguntas);
  assert.deepEqual(await values('Rueda de la comida'), comida);
  assert.deepEqual(await values('Ruleta de citas'), previo.ruleta);
  assert.match(await page.$eval('.ed-save', button => button.textContent), /Publicar cambios •/);
  return { preguntas, comida };
}

function whatsappZip(entries) {
  const headers = [], directory = [];
  let offset = 0;
  for (const [name, text, method] of entries) {
    const filename = Buffer.from(name), plain = Buffer.from(text);
    const content = method === 8 ? deflateRawSync(plain) : plain;
    let crc = -1;
    for (const byte of plain) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    crc = (crc ^ -1) >>> 0;
    const local = Buffer.alloc(30), central = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(content.length, 18);
    local.writeUInt32LE(plain.length, 22);
    local.writeUInt16LE(filename.length, 26);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 28);
    central.writeUInt32LE(offset, 42);
    headers.push(local, filename, content);
    directory.push(central, filename);
    offset += local.length + filename.length + content.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.reduce((total, part) => total + part.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...headers, ...directory, end]);
}

async function checkWhatsApp(page, key) {
  // El recuerdo del día aparece solo una vez al día y se quedaría con el gesto Atrás a mitad de la prueba.
  await page.evaluate(() => localStorage.setItem('recuerdo-dia',
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date())));
  const secret = 'wa-inventado-no-enviar-S4';
  const record = [];
  const track = request => {
    record.push(Promise.resolve(request.fetchPostData()).catch(() => '').then(body => ({
      url: request.url(), body: body || '',
    })));
  };
  const onInbox = () => page.waitForSelector('#chatBandeja', {visible: true});
  const back = async () => {
    await page.evaluate(() => history.back());
    await onInbox();
  };
  async function choose(bytes, filename, author) {
    await page.$eval('#chatArchivo', (input, base64, filename) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], filename));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    }, bytes.toString('base64'), filename);
    await page.waitForSelector('#waDialog[open]', {visible: true});
    assert.match(await page.$eval('#waDialog', node => node.innerText), /¿Quién eres tú.*[KM]B aproximadamente/s);
    await page.click(`#waOpciones button::-p-text(${author})`);
    await page.waitForSelector('#chatVisor #waMensajes .ch-bubble', {visible: true});
  }
  async function remove(title) {
    await page.click(`#chatImportados button[aria-label="Opciones de ${title}"]`);
    await page.click('#waDialog button::-p-text(Eliminar chat)');
    await page.waitForFunction(title => !document.querySelector('#chatImportados').textContent.includes(title), {}, title);
  }
  page.on('request', track);
  try {
    const txt = [
      'Línea sin asignar',
      '[05/04/26, 17:06:45] Iris de prueba: Ámbar ' + secret,
      '06/04/26, 5:10 p. m. - Bruno de prueba: ámbar <Se editó este mensaje.>',
      '06/04/26, 5:11 p. m. - Bruno de prueba: lamina.pdf (archivo adjunto)',
    ].join('\n');
    await choose(Buffer.from(txt), 'chat-prueba.txt', 'Iris de prueba');
    assert.match(await page.$eval('#waCabecera', node => node.innerText), /Bruno de prueba.*3 mensajes/s);
    assert.match(await page.$eval('#waMensajes .mine', node => node.innerText), new RegExp(secret));
    assert.match(await page.$eval('#waMensajes', node => node.innerText), /Editado.*📎 lamina.pdf/s);
    assert.equal(await page.$('#chatVisor .ch-compose'), null);
    await page.click('#waLupa');
    await page.waitForSelector('#waBuscar', {visible: true});
    await page.type('#waBuscar', 'ambar');
    await page.waitForFunction(() => document.getElementById('waCoincidencias').textContent === '2 de 2');
    await page.click('#waAnterior');
    assert.equal(await page.$eval('#waCoincidencias', node => node.textContent), '1 de 2');

    await page.click('#waFecha');
    await page.$eval('#waDialog input[type="date"]', input => { input.value = '2026-04-05'; });
    await page.click('#waDialog button::-p-text(Ir a la fecha)');
    await page.waitForSelector('#waDialog[open]', {hidden: true});
    await page.waitForFunction(() => history.state?.nuestroLugar?.route?.overlay !== 'waDialog');
    await back();
    await page.type('#chatBuscar', 'ambar');
    await page.waitForSelector('#chatResultados mark', {visible: true});
    await page.click('#chatResultados button');
    await page.waitForSelector('#waMensajes .wa-match-current', {visible: true});
    await back();
    await page.$eval('#chatBuscar', input => { input.value = ''; input.dispatchEvent(new Event('input')); });
    await page.click('#chatImportados .chat-entry-main');
    await page.waitForSelector('#waMensajes .mine', {visible: true});
    await back();

    const storeText='[05/04/26, 17:06:45] Uno sintético: Guardado sin compresión '+secret+
      '\n[05/04/26, 17:07:45] Dos sintético: Otra burbuja';
    await choose(whatsappZip([['media/imagen.jpg','ignorar',0],['_chat.txt',storeText,0]]),'almacenado.zip','Uno sintético');
    assert.match(await page.$eval('#waMensajes .mine', node => node.innerText), new RegExp(secret));
    await back();

    const long=Array.from({length:12000},(_,i)=>`[06/04/26, 18:00:00] ${i%2?'Cuatro':'Tres'} sintético: Línea ${i}`).join('\n');
    await choose(whatsappZip([['_chat.txt',long,8]]),'comprimido.zip','Tres sintético');
    assert.ok(await page.$$eval('#waMensajes > div', rows => rows.length <= 120));
    await page.$eval('#waDesplazar', input => {
      input.value='120';input.dispatchEvent(new Event('input'));input.dispatchEvent(new Event('change'));
    });
    await page.waitForSelector('#waMensajes [data-wa-index="120"]');
    await page.click('#waFinal');
    await page.waitForSelector('#waMensajes [data-wa-index="11999"]');
    await back();

    // Un ZIP con un byte alterado (CRC que ya no coincide) se rechaza sin guardar nada.
    const broken=whatsappZip([['_chat.txt','[05/04/26, 17:06:45] Uno sintético: Hola alterado',0]]);
    broken[broken.indexOf('Hola alterado')]^=1;
    await page.$eval('#chatArchivo', (input, base64) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], 'danado.zip'));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    }, broken.toString('base64'));
    await page.waitForFunction(()=>/dañado/.test(document.getElementById('chatImportarEstado').textContent));
    assert.equal(await page.$('#waDialog[open]'), null);

    const storage=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]));
    assert.doesNotMatch(storage,new RegExp(secret+'|Iris de prueba|chat-prueba'));
    const encrypted=await page.evaluate(async () => {
      const db=await new Promise((resolve,reject)=>{
        const request=indexedDB.open('nl-whatsapp-cifrado-v1');
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      try{
        return await Promise.all(['indice','paginas'].map(store=>new Promise((resolve,reject)=>{
          const request=db.transaction(store).objectStore(store).getAll();
          request.onsuccess=()=>resolve(request.result.map(bytes=>new TextDecoder().decode(bytes)));
          request.onerror=()=>reject(request.error);
        })));
      }finally{db.close()}
    });
    assert.equal(encrypted[0].length,3);
    assert.ok(encrypted[1].length>=3);
    assert.doesNotMatch(encrypted.flat().join(' '),new RegExp(secret+'|Iris de prueba|Línea 11999'));
    await remove('Bruno de prueba');
    await remove('Dos sintético');
    await remove('Cuatro sintético');
    assert.equal(await page.$$('#chatNuestro button').then(nodes=>nodes.length),1);
    for(const {url,body} of await Promise.all(record)){
      assert.doesNotMatch(url+body,new RegExp(secret+'|Iris de prueba|chat-prueba'));
      if(!body)continue;
      let payload;
      try{payload=JSON.parse(body)}catch(e){continue}
      for(const file of Object.values(payload.files||{})){
        if(!file?.content)continue;
        const decoded=await decrypt(key,file.content).catch(()=>null);
        if(decoded)assert.doesNotMatch(decoded,new RegExp(secret+'|Iris de prueba|chat-prueba'));
      }
    }
  }finally{page.off('request', track)}
}

async function runScenario(browser, origin, key, scenario, sharedPrefs, pareja) {
  const context = await browser.createBrowserContext();
  const errors = new Set();
  const githubWrites = [];
  const editorRequests = [];
  const gistWrites = [];
  let idleSlack = 0;
  let page;
  let step = 'arranque';
  try {
    page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.emulateTimezone(timeZone);
    const previewNotices = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (scenario.preview && url.hostname === 'ntfy.sh' && request.method() === 'POST') previewNotices.push(request);
      if (url.hostname !== 'api.github.com') return;
      const method = request.method() === 'OPTIONS'
        ? request.headers()['access-control-request-method'] : request.method();
      if (['PUT', 'PATCH'].includes(method)) githubWrites.push(method + ' ' + url.pathname);
      if (request.method() === 'PATCH' && url.pathname === '/gists/gmain') {
        gistWrites.push(request.fetchPostData());
      }
      if (url.pathname.startsWith('/repos/mock/humo/')) editorRequests.push(method + ' ' + url.pathname);
    });
    page.on('pageerror', error => errors.add(`pageerror: ${error.message}`));
    page.on('console', message => {
      if (message.type() !== 'error' || message.text().includes(
        'Failed to load resource: net::ERR_BLOCKED_BY_CLIENT',
      )) return;
      errors.add(`console.error: ${message.text()}`);
    });
    // Las peticiones de la página deben pasar por la intercepción aunque se registre el worker.
    await page.setBypassServiceWorker(true);
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const { gists, repo: githubRepo } = await installMocks(page, origin, scenario.preview, errors);
    const a = Date.now();
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
      const encryptedPhoto = await encryptFixture(key, pixel);
      const ph = 'c'.repeat(32), phy = 'd'.repeat(32);
      for (const id of [ph, phy]) gists.set(id, new Map([['f.bin', encryptedPhoto]]));
      gists.get('gmain').set('planes.bin', await encryptFixture(key, { cards: [
        { id: 'recuerdo-dos', t: 'Plan sintético con dos fotos', c: 'd', a, d: a, u: a, ph, phy },
        { id: 'recuerdo-uno', t: 'Plan sintético con una foto', c: 'd', a, d: a, u: a, ph },
      ] }));
    }
    const oldSharedTheme = await encryptFixture(key, { t: [{
      id: 'tema', a, u: a, on: true, t: 'lavanda', par: true, w: scenario.viewer === 'yo' ? 'ella' : 'yo',
    }] });
    gists.get('gmain').set('tema.bin', oldSharedTheme);
    gists.get('gmain').set('publicaciones.bin', await encryptFixture(key, { p: [{
      id: publicacionHumo, f: carruselHumo, c: descripcionHumo, w: 'ella', t: a, u: a,
      e: { [carruselHumo[0]]: [68, 22] },
    }] }));
    if (scenario.name === 'jon' || scenario.name === 'editar') {
      gists.get('gmain').set('fotocom.bin', await encryptFixture(key, { c: [{
        id: 'comentario-carrusel-humo', k: 'c', f: publicacionHumo, w: 'ella',
        t: 'Comentario sintético en el carrusel', a, u: a,
      }] }));
    }
    if (scenario.name === 'ale') {
      const month=today.slice(0,7);
      gists.get('gmain').set('chat-'+month+'.bin', await encryptFixture(key, {
        m: [{id:'compartido-sintetico',w:'ella',k:'t',t:'Último mensaje compartido de prueba',a,u:a}],
      }));
    }

    if (scenario.preview) {
      const gist = gists.get('gmain');
      gist.set('cuentas.bin', await encryptFixture(key, { c: [{
        id: 'cuenta-previa', a, u: a, de: 'yo', s: testService, us: 'persona@ejemplo.invalid', pw: testPassword,
      }, {
        id: 'sub-previa', a, u: a, de: 'yo', s: 'Suscripción previa', us: 'demo@ejemplo.invalid',
        pw: testPassword, k: 'sub', c: 219.5, p: 'm', dc: chargeInTwoDays.getUTCDate(),
        pg: 'ella', gratis: chargeInTwoDays.toISOString().slice(0, 10),
      }] }));
      gist.set('bebes.bin', await encryptFixture(key, { b: [{
        id: 'nombre-previa', a, u: a, de: 'yo', nm: 'Álex', g: 'ambos', l: { yo: 1, ella: 1 },
      }] }));
    }
    if (scenario.name === 'ale' && sharedPrefs.profile) {
      const { index, id, media } = sharedPrefs.profile;
      gists.get('gmain').set('perfil-yo.bin', index);
      gists.set(id, new Map([['f.bin', media]]));
    }
    let originalLetters;
    let profileFixture;
    if (scenario.name === 'editar') {
      const a = Date.now() - 10000;
      const aleId = 'a'.repeat(32), legacyId = 'b'.repeat(32);
      const ale = await encryptFixture(key, { ella: { f: aleId, u: a } });
      const legacy = await encryptFixture(key, { yo: { f: legacyId, u: a } });
      profileFixture = { aleId, legacyId, ale, legacy };
      gists.get('gmain').set('perfil-ella.bin', ale);
      gists.get('gmain').set('perfil.bin', legacy);
      for (const id of [aleId, legacyId]) {
        gists.set(id, new Map([['f.bin', await encryptFixture(key, 'adjunto sintético')]]));
      }
      originalLetters = await encryptFixture(key, { p: [
        { id: 'mig-ella-1', k: 'mig', para: 'ella', a, u: a },
        { id: 'principal-existente', k: 'cartaj', para: 'ella', a, u: a, o: a, t: 'Texto principal anterior.' },
        { id: 'mes-existente', k: 'mes', para: 'ella', a, u: a, o: a, m: 3, h: 'Título anterior', t: 'Texto anterior.' },
        { id: 'cuando-existente', k: 'carta', para: 'ella', a, u: a, o: a, w: 'estés sin energía', t: 'Texto que ya existía.' },
        { id: 'para-jon', k: 'carta', a, u: a, w: 'necesites una pausa', t: 'Texto de otro destinatario.' },
        { id: 'razon-existente', k: 'razon', para: 'ella', a, u: a, t: 'Razón existente' },
        { id: 'sorpresa-existente', k: 'sorpresa', para: 'ella', a, u: a, o: a, f: '2099-01-01', e: '🎈', n: 'Otra prueba', t: 'Texto anterior.' },
      ] });
      gists.get('gmain').set('parajon.bin', originalLetters);
    }
    if (scenario.name === 'ale' && sharedPrefs.ciphertext) {
      gists.get('gmain').set('prefs.bin', sharedPrefs.ciphertext);
    }
    await page.evaluateOnNewDocument(({ savedTheme, identifyJon, name }, event) => {
      localStorage.setItem('tema', savedTheme);
      localStorage.setItem('tema-hora', '1');
      localStorage.setItem('tema-par', '1');
      localStorage.setItem('tema-color', '#ff0000');
      if (identifyJon) localStorage.setItem('yo-soy', 'yo');
      if (name === 'previa') {
        sessionStorage.setItem('tab', 'cartas');
        sessionStorage.setItem('grp', JSON.stringify({ cartas: 'msj' }));
      }
      if (name === 'jon') {
        const a = Date.now();
        localStorage.setItem('versiones-cache', JSON.stringify([{id: 'ella', a, u: a, v: '26'}]));
      }
      if (name === 'ale' || name === 'previa') {
        localStorage.setItem('eventos-cache', JSON.stringify([event]));
      }
      if (name === 'ale') {
        window.AndroidApp = {
          appVersion: () => 26,
          setTopic() {},
          setEdge(...args) { window.testEdge = args; },
          statusInset: () => 0,
        };
      }
      if (name === 'editar') {
        localStorage.setItem('gh-repo', JSON.stringify({ owner: 'mock', repo: 'humo', branch: 'main' }));
        localStorage.setItem('gh-token', 'tok-editor-prueba');
        navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() {} }] });
        window.MediaRecorder = class {
          static isTypeSupported(type) { return type === 'audio/webm'; }
          constructor(_stream, { mimeType }) {
            this.mimeType = mimeType;
            this.state = 'inactive';
          }
          start() { this.state = 'recording'; }
          stop() {
            this.state = 'inactive';
            queueMicrotask(() => {
              this.ondataavailable({ data: new Blob(['audio sintético'], { type: this.mimeType }) });
              this.onstop();
            });
          }
        };
      }
    }, scenario, memory);
    await page.goto(`${origin}/index.html${scenario.query}#k=${key}`, { waitUntil: 'domcontentloaded' });
    await checkCsp(page);

    step = 'desbloqueo';
    await unlock(page, scenario.preview);
    const state = await page.evaluate(() => ({
      theme: document.body.dataset.t,
      background: getComputedStyle(document.body).backgroundColor,
      image: getComputedStyle(document.body).backgroundImage,
      meta: document.querySelector('meta[name="theme-color"]').content,
    }));
    assert.deepEqual(state, { theme: 'negro', background: 'rgb(12, 16, 20)', image: 'none', meta: '#0c1014' });
    if (scenario.name === 'ale') {
      assert.deepEqual(await page.evaluate(() => window.testEdge), ['#0c1014', false, false]);
    }

    step = 'bienvenida';
    await page.waitForSelector('#hoyOv.open #hoyBtn', { visible: true });
    await page.$eval('#hoyBtn', button => button.click());
    assert.equal(await page.$('#novedades[open]'), null, 'Novedades no debe tapar la bienvenida');
    await page.waitForFunction(() => !document.querySelector('#hoyOv.open'));
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      const novedades = await page.waitForSelector('#novedades[open]');
      const info = await novedades.evaluate(dialog => ({
        foco: dialog.contains(document.activeElement),
        respaldo: dialog.textContent.includes('carta juntos'),
        visto: localStorage.getItem('novedades-v'),
      }));
      assert.deepEqual(info, { foco: true, respaldo: true, visto: '4' });
      if (scenario.name === 'jon') await page.evaluate(() => history.back());
      else await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#novedades') && !history.state?.hojaNovedades);
    } else {
      assert.equal(await page.evaluate(() => localStorage.getItem('novedades-v')), null);
    }
    const arranques = await page.evaluate(() => JSON.parse(localStorage.getItem('arranque-ms') || '[]'));
    assert.equal(arranques.length, scenario.preview ? 0 : 1);
    if (arranques.length) {
      const [{ t, carga, boot, listo, lite }] = arranques;
      assert.ok(t > 0 && carga >= 0 && boot >= carga && listo >= 0 && typeof lite === 'boolean');
    }

    if (scenario.preview) {
      assert.equal(await page.$eval('nav.tabbar [aria-current="page"]', button => button.dataset.k), 'recuerdos');
      assert.equal(await page.$eval('.subtabs .cur', button => button.textContent), 'Mensajes');
    }
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      step = 'recuerdos de planes con una y dos fotos';
      await page.evaluate(() => GOTO('planes'));
      const pair = '#kbD [data-id="recuerdo-dos"] .kb-mem-pair';
      await page.waitForSelector(pair, { visible: true });
      await page.waitForFunction(selector => {
        const thumbs = [...document.querySelectorAll(selector + ' .kb-mem-photo')];
        return thumbs.length === 2 && thumbs.every(thumb => thumb.style.backgroundImage);
      }, {}, pair);
      await page.$eval('#kbD', col => col.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: join(output, `${scenario.name}-recuerdo-tarjeta.png`) });
      for (const thumb of await page.$$(pair + ' .kb-mem-photo')) {
        await thumb.evaluate(node => node.click());
        await page.waitForFunction(() => {
          const photos = [...document.querySelectorAll('#memoM.open #memoPhotos .memo-img')];
          return photos.length === 2 && photos.every(photo => photo.style.backgroundImage);
        });
        assert.deepEqual(await page.$$eval('#memoPhotos .memo-name', names => names.map(name => name.textContent)),
          [pareja.ella, pareja.yo]);
        await new Promise(r => setTimeout(r, 800));
        await page.screenshot({ path: join(output, `${scenario.name}-recuerdo-dos-fotos.png`) });
        await page.$eval('#memoX', button => button.click());
      }
      const single = '#kbD [data-id="recuerdo-uno"] .kb-mem';
      await page.waitForFunction(selector => document.querySelector(selector)?.style.backgroundImage, {}, single);
      assert.equal(await page.$(single + '.kb-mem-pair'), null);
      await page.$eval(single, thumb => thumb.click());
      await page.waitForSelector('#memoM.open #memoPhotos .memo-img', { visible: true });
      assert.equal(await page.$$eval('#memoPhotos .memo-img', photos => photos.length), 1);
      assert.equal(await page.$('#memoPhotos .memo-name'), null);
      await page.$eval('#memoEditBtn', button => button.click());
      const slots = await page.$$eval('#memoSlots .memo-slot', nodes => nodes.map(node => ({
        label: node.getAttribute('aria-label'),
        editable: !!node.querySelector('button.memo-pick'),
        empty: node.querySelector('.memo-empty')?.textContent || '',
      })));
      assert.deepEqual(slots, [
        { label: 'Foto de ' + pareja.ella, editable: scenario.viewer === 'ella', empty: '' },
        { label: 'Foto de ' + pareja.yo, editable: scenario.viewer === 'yo',
          empty: scenario.viewer === 'ella' ? 'Todavía no sube su foto' : '' },
      ]);
      await new Promise(r => setTimeout(r, 800));
      await page.screenshot({ path: join(output, `${scenario.name}-recuerdo-editar.png`) });
      await page.$eval('#memoX', button => button.click());
    }
    step = 'tarjeta final vacía';
    assert.equal(await page.evaluate(() => {
      const card = document.querySelector('#final .final-actions');
      ['#moreLove', '#crBtn', '#waActions'].forEach(q => (q === '#crBtn' ? card.querySelector(q).parentNode : card.querySelector(q)).classList.add('oculta'));
      window.dispatchEvent(new Event('secciones-visibles'));
      const vacia = card.classList.contains('vacia');
      ['#moreLove', '#crBtn', '#waActions'].forEach(q => (q === '#crBtn' ? card.querySelector(q).parentNode : card.querySelector(q)).classList.remove('oculta'));
      window.dispatchEvent(new Event('secciones-visibles'));
      return vacia && !card.classList.contains('vacia');
    }), true);
    step = 'bandeja de Mensajes y enlace al chat compartido';
    await page.$eval('nav [data-k="mensajes"]', button => button.click());
    await page.waitForSelector('#chatBandeja', { visible: true });
    assert.equal(await page.$$eval('#chatNuestro button', nodes => nodes.length), 1);
    assert.equal(await page.$eval('#chatNuestro strong', node => node.textContent), 'Nuestro chat');
    await page.evaluate(() => {
      GOTO('inicio');
      GO_ANY('chat');
    });
    await page.waitForSelector('#chatConversacion', { visible: true });
    assert.equal(await page.$eval('#chatCabecera strong', node=>node.textContent),
      pareja[scenario.viewer==='yo'?'ella':'yo']);
    await page.evaluate(() => history.back());
    await page.waitForSelector('#chatBandeja', { visible: true });
    if (!scenario.preview) {
      await page.evaluate(() => {
        GOTO('inicio');
        PEND.set('smoke-chat', { n: 1, sid: 'chat', t: 'Chat sintético desde la campana', go: () => GO_ANY('n:chat') });
        document.getElementById('navAvisos').click();
      });
      // En ?editar el panel del editor sigue abierto encima; el clic va directo al aviso.
      await page.$eval('.pend-ov button::-p-text(Chat sintético desde la campana)', button => button.click());
      await page.waitForSelector('#chatConversacion', { visible: true });
      await page.evaluate(() => {
        PEND.set('smoke-chat', null);
        history.back();
      });
      await page.waitForSelector('#chatBandeja', { visible: true });
    }
    if (scenario.preview) {
      assert.equal(await page.$eval('#chatImportar', button => button.checkVisibility()), false);
      assert.equal(await page.$('#chatImportados .chat-entry'), null);
    }
    if (scenario.name === 'ale') {
      await page.waitForFunction(()=>document.getElementById('chatNuestro').textContent.includes('Último mensaje compartido de prueba'));
      step = 'publicaciones del perfil como Instagram';
      // El recuerdo del día saldría encima; la prueba de WhatsApp lo vuelve a pedir al final.
      await page.evaluate(() => localStorage.setItem('recuerdo-dia',
        new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date())));
      await page.evaluate(() => GOTO('perfil'));
      await page.waitForSelector('#perfilFotos .pub-portada-iconos', { visible: true });
      assert.deepEqual(await page.$$eval('#perfilFotos [data-foto-perfil]', cells => cells.map(cell => cell.dataset.fotoPerfil)),
        [carruselHumo[0], 'r:' + fotosHumo[2]]);
      assert.equal(await page.$$eval('#perfilFotos .pub-portada-iconos svg', icons => icons.length), 1);
      await page.click('#perfilFotos [data-foto-perfil]');
      await page.waitForSelector('#publicaciones[open] .pub-post img[src]', { visible: true });
      assert.equal(await page.$eval('#pubTitulo', n => n.textContent), 'Publicaciones');
      assert.equal(await page.$$eval('#publicaciones .pub-post', posts => posts.length), 2);
      assert.equal(await page.$eval('#publicaciones .pub-contador', n => n.textContent), '1/2');
      assert.match(await page.$eval('#publicaciones .pub-caption-text', n => n.textContent), new RegExp(descripcionHumo));
      assert.ok(await page.$eval('#publicaciones .pub-foto', n => Math.abs(n.offsetWidth / n.offsetHeight - 0.8) < 0.02),
        'Las fotos verticales se recortan a 4:5');
      await page.screenshot({ path: join(output, 'ale-publicacion-carrusel.png') });
      const fotoPublicacion = '#publicaciones[open] .pub-post:first-child .pub-slide:first-child > img[role="button"]';
      await page.waitForSelector(fotoPublicacion, { visible: true });
      assert.equal(await page.$eval(fotoPublicacion, img => getComputedStyle(img).objectPosition), '68% 22%');
      const fotoBox = await page.$eval(fotoPublicacion, img => {
        const { left, top, width, height } = img.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      });
      const tocarFoto = () => page.touchscreen.tap(fotoBox.x, fotoBox.y);
      assert.equal(await page.$eval('#publicaciones .pub-lk', button => button.getAttribute('aria-pressed')), 'false');
      await tocarFoto();
      await tocarFoto();
      await page.waitForSelector('#publicaciones .pub-lk[aria-pressed="true"]');
      assert.equal(await page.$('#pubVisor[open]'), null);
      await tocarFoto();
      await page.waitForSelector('#pubVisor[open] .pub-visor-escena img[src]', { visible: true });
      await page.screenshot({ path: join(output, 'ale-publicacion-visor.png') });
      assert.equal(await page.$eval('#pubVisor img', img => img.src), await page.$eval(fotoPublicacion, img => img.src));
      await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay === 'pubVisor');
      await page.evaluate(() => history.back());
      await page.waitForSelector('#pubVisor[open]', { hidden: true });
      await page.waitForFunction(selector => document.activeElement?.matches(selector), {}, fotoPublicacion);
      await tocarFoto();
      await page.waitForSelector('#pubVisor[open]', { visible: true });
      await page.click('#pubVisor .pub-visor-cerrar');
      await page.waitForSelector('#pubVisor[open]', { hidden: true });
      await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay === 'publicaciones');
      await page.$eval('#publicaciones .pub-lk', button => button.click());
      await page.waitForSelector('#publicaciones .pub-lk[aria-pressed="false"]');
      await page.$eval('#publicaciones .pub-carrusel', track => track.focus());
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('.pub-contador')?.textContent === '2/2');
      await page.$eval('#publicaciones .pub-post .pub-talk', button => button.click());
      await page.waitForSelector('#pubComentarios[open] .pub-coms-vacio', { visible: true });
      await page.type('#pubComentarios .pub-coms-in', 'Qué bonita ');
      await page.click('#pubComentarios .pub-coms-emojis button');
      await page.click('#pubComentarios .pub-coms-send');
      await page.waitForFunction(() => document.querySelector('#pubComentarios .pub-coms-texto')?.textContent === 'Qué bonita ❤️');
      assert.equal(await page.evaluate(id => FOTOCOM.of(id).find(item => item.k === 'c')?.t, publicacionHumo), 'Qué bonita ❤️');
      await page.screenshot({ path: join(output, 'ale-comentario-eliminar.png') });
      await page.click('#pubComentarios .pub-coms-item .pub-coms-quitar');
      await page.waitForSelector('dialog.confirm-action[open]', { visible: true });
      await page.click('dialog.confirm-action[open] .btn.small:not(.alt)');
      await page.waitForSelector('#pubComentarios[open] .pub-coms-vacio', { visible: true });
      assert.equal(await page.evaluate(id => FOTOCOM.of(id).filter(item => item.k === 'c').length, publicacionHumo), 0, 'El comentario no se eliminó');
      await page.type('#pubComentarios .pub-coms-in', 'Qué bonita ❤️');
      await page.click('#pubComentarios .pub-coms-send');
      await page.waitForFunction(() => document.querySelector('#pubComentarios .pub-coms-texto')?.textContent === 'Qué bonita ❤️');
      await page.evaluate(() => history.back());
      await page.waitForSelector('#pubComentarios[open]', { hidden: true });
      await page.waitForFunction(() => document.querySelector('#publicaciones .pub-ver:not(.pub-mas)')?.textContent === 'Ver 1 comentario');
      assert.ok(await page.$('#publicaciones .pub-post .pub-share'), 'Falta el botón de compartir');
      await page.$eval('#publicaciones .pub-post .pub-save', button => button.click());
      await page.waitForSelector('#publicaciones .pub-post .pub-save[aria-pressed="true"]');
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('pub-guardadas:ella'))), [publicacionHumo]);
      await page.evaluate(() => history.back());
      await page.waitForSelector('#publicaciones[open]', { hidden: true });
      step = 'guardadas en el perfil';
      await page.evaluate(() => PERFIL_GO('guardadas'));
      await page.waitForFunction(() => document.querySelectorAll('#perfilFotos:not([hidden]) [data-foto-perfil]').length === 1);
      await page.$eval('#perfilFotos [data-foto-perfil]', button => button.click());
      await page.waitForSelector('#publicaciones[open] .pub-post', { visible: true });
      assert.equal(await page.$eval('#pubTitulo', n => n.textContent), 'Guardado');
      assert.equal(await page.$$eval('#publicaciones .pub-post', posts => posts.length), 1);
      await page.$eval('#publicaciones .pub-post .pub-save', button => button.click());
      await page.evaluate(() => history.back());
      await page.waitForSelector('#publicaciones[open]', { hidden: true });
      await page.waitForSelector('#perfilGuardadasVacio', { visible: true });
      await page.evaluate(() => PERFIL_GO('fotos'));

      step = 'opciones de publicación, conteos y archivo';
      const suelta = 'r:' + fotosHumo[2];
      const abrirPublicacion = (grid, id) => page.$eval(grid, (node, id) => {
        [...node.querySelectorAll('[data-foto-perfil]')].find(cell => cell.dataset.fotoPerfil === id).click();
      }, id);
      const abrirOpciones = async id => {
        await page.$eval('#publicaciones[open]', (node, id) => {
          [...node.querySelectorAll('.pub-post')].find(post => post.dataset.id === id).querySelector('.pub-menu').click();
        }, id);
        await page.waitForSelector('#pubOpciones[open]', { visible: true });
        await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay === 'pubOpciones');
      };
      const cerrarHoja = async (id, siguiente) => {
        await page.waitForSelector('#' + id + '[open]', { hidden: true });
        await page.waitForFunction(siguiente => history.state?.nuestroLugar?.route.overlay === siguiente, {}, siguiente);
      };
      const opcion = texto => page.$eval('#pubOpciones[open]', (node, texto) => {
        [...node.querySelectorAll('button')].find(button => button.textContent === texto).click();
      }, texto);
      await abrirPublicacion('#perfilFotos', carruselHumo[0]);
      await abrirOpciones(publicacionHumo);
      assert.deepEqual(await page.$$eval('#pubOpciones button', buttons => buttons.map(button => button.textContent)), [
        'Guardar', 'Compartir', 'Archivar', 'Ocultar recuento de Me gusta', 'Desactivar comentarios',
        'Editar', 'Fijar en la cuadrícula principal', 'Eliminar',
      ]);
      await new Promise(resolve => setTimeout(resolve, 600)); // la hoja termina de subir
      await page.screenshot({ path: join(output, 'ale-opciones-publicacion.png') });
      await page.keyboard.press('Escape');
      await cerrarHoja('pubOpciones', 'publicaciones');
      await abrirOpciones(publicacionHumo);
      await page.evaluate(() => history.back());
      await cerrarHoja('pubOpciones', 'publicaciones');
      await abrirOpciones(publicacionHumo);
      await page.mouse.click(12, 12);
      await cerrarHoja('pubOpciones', 'publicaciones');
      await abrirOpciones(publicacionHumo);
      await opcion('Guardar');
      await cerrarHoja('pubOpciones', 'publicaciones');
      await abrirOpciones(publicacionHumo);
      await opcion('Quitar de guardados');
      await cerrarHoja('pubOpciones', 'publicaciones');
      await abrirOpciones(publicacionHumo);
      await opcion('Editar');
      await page.waitForSelector('#pubRedactar[open] textarea', { visible: true });
      assert.equal(await page.$eval('#pubRedactar textarea', input => input.value), descripcionHumo);
      await page.keyboard.press('Escape');
      await cerrarHoja('pubRedactar', 'publicaciones');
      await abrirOpciones(publicacionHumo);
      await opcion('Eliminar');
      await page.waitForSelector('#pubEliminar[open]', { visible: true });
      assert.equal(await page.$eval('#pubEliminarDetalle', p => p.textContent), 'Se borrarán sus 2 fotos y videos para los dos.');
      await page.$eval('#pubEliminar .alt', button => button.click());
      await cerrarHoja('pubEliminar', 'publicaciones');

      await abrirOpciones(suelta);
      await opcion('Fijar en la cuadrícula principal');
      await cerrarHoja('pubOpciones', 'publicaciones');
      assert.equal(await page.$eval('#publicaciones .pub-post', post => post.dataset.id), suelta);
      assert.equal(await page.$eval('#perfilFotos [data-foto-perfil]', cell => cell.dataset.fotoPerfil), suelta);
      assert.ok(await page.$('#perfilFotos button:first-child .pub-portada-pin'));

      await page.$eval('#publicaciones .pub-post:nth-child(2) .pub-lk', button => button.click());
      await page.waitForSelector('#publicaciones .pub-gusta');
      assert.ok(await page.evaluate(id => FOTOCOM.of(id).some(item => item.k === 'lk' && item.on), publicacionHumo));
      await abrirOpciones(publicacionHumo);
      await opcion('Ocultar recuento de Me gusta');
      await cerrarHoja('pubOpciones', 'publicaciones');
      assert.equal(await page.$('#publicaciones .pub-gusta, #publicaciones .pub-lk + .pub-n'), null);
      assert.ok(await page.$('#publicaciones .pub-lk[aria-pressed="true"]'));
      await abrirOpciones(publicacionHumo);
      await opcion('Desactivar comentarios');
      await cerrarHoja('pubOpciones', 'publicaciones');
      assert.equal(await page.$('#publicaciones .pub-post:nth-child(2) .pub-talk, #publicaciones .pub-post:nth-child(2) .pub-ver:not(.pub-mas)'), null);

      await abrirOpciones(publicacionHumo);
      await opcion('Archivar');
      await cerrarHoja('pubOpciones', 'publicaciones');
      assert.equal(await page.$$eval('#publicaciones .pub-post', posts => posts.length), 1);
      assert.equal(await page.$$eval('#perfilFotos button', buttons => buttons.length), 1);
      await page.evaluate(() => history.back());
      await cerrarHoja('publicaciones', undefined);
      await openConfig(page);
      await page.click('#configGrupos button::-p-text(Archivo)');
      await page.waitForSelector('#archivoFotos button', { visible: true });
      assert.equal(await page.$eval('#configTitulo', title => title.textContent), 'Archivo');
      await abrirPublicacion('#archivoFotos', carruselHumo[0]);
      assert.equal(await page.$eval('#pubTitulo', title => title.textContent), 'Archivo');
      await abrirOpciones(publicacionHumo);
      await opcion('Mostrar en el perfil');
      await cerrarHoja('pubOpciones', 'publicaciones');
      assert.equal(await page.$('#archivoFotos button'), null);
      await page.evaluate(() => history.back());
      await cerrarHoja('publicaciones', undefined);
      await page.waitForSelector('#archivoVacio', { visible: true });
      await page.evaluate(() => PERFIL_GO('fotos'));
      await abrirPublicacion('#perfilFotos', carruselHumo[0]);
      await abrirOpciones(publicacionHumo);
      await opcion('Activar comentarios');
      await cerrarHoja('pubOpciones', 'publicaciones');
      await page.waitForFunction(() => document.querySelector('#publicaciones .pub-ver:not(.pub-mas)')?.textContent === 'Ver 1 comentario');
      await page.evaluate(() => history.back());
      await cerrarHoja('publicaciones', undefined);

      step = 'la barra del perfil se esconde al bajar y vuelve al subir';
      await page.evaluate(() => { document.getElementById('perfilFotos').style.paddingBottom = '2000px'; window.scrollTo(0, 0); });
      await page.mouse.move(195, 500);
      for (let i = 0; i < 6; i++) { await page.mouse.wheel({ deltaY: 200 }); await new Promise(r => setTimeout(r, 80)); }
      await page.waitForFunction(() => document.body.classList.contains('perfil-barra-fuera'));
      await new Promise(r => setTimeout(r, 300));
      await page.screenshot({ path: join(output, 'perfil-bajando.png') });
      await page.mouse.wheel({ deltaY: -60 });
      await page.waitForFunction(() => !document.body.classList.contains('perfil-barra-fuera'));
      await new Promise(r => setTimeout(r, 300));
      await page.screenshot({ path: join(output, 'perfil-subiendo.png') });
      assert.ok(await page.$eval('#perfil .perfil-pestanas', n => n.getBoundingClientRect().top < 140), 'Las pestañas regresan pegadas arriba');
      await page.evaluate(() => { document.getElementById('perfilFotos').style.paddingBottom = ''; window.scrollTo(0, 0); });

      step = 'video en el chat desde la galería';
      await page.evaluate(() => GO_ANY('chat'));
      await page.$eval('#chatConversacion .ch-photo-in', input => {
        const transfer = new DataTransfer();
        transfer.items.add(new File([new Uint8Array(2048)], 'video-sintetico.mp4', { type: 'video/mp4' }));
        input.files = transfer.files;
        input.dispatchEvent(new Event('change'));
      });
      await page.waitForSelector('#chatConversacion .ch-video', { visible: true });
      assert.match(await page.$eval('#chatConversacion .ch-video', b => b.textContent), /Video · 2 KB/);
      await page.evaluate(() => history.back());
      await page.waitForSelector('#chatBandeja', { visible: true });
      step = 'WhatsApp local cifrado, búsquedas, navegación y borrado';
      await checkWhatsApp(page,key);
      // Vuelve a pedir el recuerdo del día, que se saltó mientras corría la prueba de WhatsApp.
      await page.evaluate(() => { localStorage.removeItem('recuerdo-dia'); document.dispatchEvent(new Event('visibilitychange')); });
    }
    step = 'Mensajes es solo el chat';
    assert.equal(await page.evaluate(() => { GOTO('chat'); const bar = document.querySelector('.subtabs'); return !bar.checkVisibility() || ![...bar.children].some(b => b.checkVisibility()); }), true);
    assert.equal(await page.evaluate(() => { GO_ANY('cartas'); return [document.querySelector('nav.tabbar [aria-current="page"]').dataset.k, document.querySelector('.subtabs .cur')?.textContent].join(); }), scenario.preview ? 'recuerdos,Mensajes' : 'recuerdos,Cartas');
    step = 'cinco pestañas y destinos anteriores';
    assert.deepEqual(await page.$$eval('nav.tabbar button', buttons => buttons.map(button => button.dataset.k)), tabs);
    assert.equal(await page.$$eval('nav.tabbar button[aria-current="page"]', buttons => buttons.length), 1);
    assert.equal(await page.$('.tab-ed'), null);
    assert.deepEqual(await page.evaluate(() => ['juegos', 'avisos', 'cartas', 'nosotros', 'planes'].map(key => {
      GO_ANY(key);
      return document.querySelector('nav.tabbar [aria-current="page"]').dataset.k;
    })), ['juntos', 'perfil', 'recuerdos', 'recuerdos', 'juntos']);
    await page.evaluate(() => GO_ANY('n:juegos\nAviso de prueba'));
    assert.equal(await page.$eval('.subtabs .cur', button => button.textContent), 'Juegos');
    await page.evaluate(() => GO_ANY('avisos'));
    await page.waitForSelector('#misavisos', { visible: true });
    await page.evaluate(() => GOTO('perfil'));
    await page.waitForSelector('#perfilEditar', { visible: true });
    assert.equal(await page.$eval('#perfilEditar', button => button.textContent), 'Editar perfil');
    assert.equal(await page.$eval('#perfilNombre', heading => heading.textContent),
      scenario.viewer === 'yo' ? 'Jon Sintético Prueba' : pareja[scenario.viewer]);
    assert.equal(await page.$eval('#perfilUsuario', title => title.textContent), pareja[scenario.viewer]);
    assert.equal(await page.$eval('#navAgregar', button => button.hidden), !!scenario.preview);
    assert.equal(await page.evaluate(() => {
      PEND.set('smoke-punto', { n: 1, sid: 'planes', t: 'Aviso sintético' });
      const dot = document.querySelector('nav.tabbar button[data-k="juntos"]').classList.contains('dot');
      PEND.set('smoke-punto', null);
      return dot;
    }), true);
    if (scenario.name === 'ale' && sharedPrefs.profile) {
      step = 'foto de la otra persona';
      await page.click('#perfilVerRecibidos');
      await page.waitForSelector('#perfilRecibidos .perfil-otro img', { visible: true });
    }
    step = 'historial de pestañas';
    await page.$eval('nav [data-k="inicio"]', button => button.click());
    await page.$eval('nav [data-k="recuerdos"]', button => button.click());
    await page.evaluate(() => history.back());
    await page.waitForSelector('nav [data-k="inicio"][aria-current="page"]');
    assert.equal(await page.$('#zbHome, main section .sec-ed, main section.duo > .dp-chips'), null);
    step = 'menú de Configuración y buscador';
    await openConfig(page);
    await page.type('#configBuscar', 'tamaño de letra');
    assert.deepEqual(await page.$$eval('#configGrupos button', nodes => nodes.map(node => node.children[1].textContent)), ['Tamaño de letra y modo ligero']);
    await page.evaluate(() => history.back());
    await page.waitForSelector('#perfilConfig', { visible: true });

    if (scenario.name === 'editar') {
      step = 'Atrás desde Configuración después de más de 32 cambios';
      await page.evaluate(() => {
        for (let i = 0; i < 40; i++) {
          const tab = i % 2 ? 'inicio' : 'recuerdos';
          document.querySelector('nav [data-k="' + tab + '"]').click();
        }
      });
      await openConfig(page);
      await page.click('#configGrupos button::-p-text(Foto y nombre)');
      await page.waitForSelector('#configFoto', { visible: true });
      await page.evaluate(() => history.back());
      await page.waitForSelector('#configBuscar', { visible: true });
      assert.ok(await page.$eval('#configFoto', node => node.hidden));
      await page.evaluate(() => history.back());
      await page.waitForSelector('#perfilConfig', { visible: true });

      step = 'foto de perfil cifrada';
      await page.click('#perfilEditar');
      await page.waitForSelector('#configCambiarFoto', { visible: true });
      for (const [selector, title, fields] of [
        ['#configCampoNombre', 'Nombre', ['yo', 'nombreCompleto.yo', 'nombreCompleto.ella']],
        ['#configCampoJuntos', 'Juntos desde', ['inicio']],
      ]) {
        await page.click(selector);
        const panel = await page.waitForSelector('.ed-panel.open.ed-enfocado');
        assert.equal(await panel.$eval('.config-barra h2', node => node.textContent), title);
        assert.deepEqual(await panel.$$eval('[data-ed-path]', nodes =>
          nodes.filter(node => node.checkVisibility()).map(node => node.dataset.edPath)), fields);
        await panel.$eval('.ed-x', button => button.click());
        await page.waitForSelector('.ed-panel.open', { hidden: true });
        await page.waitForSelector('#configFoto', { visible: true });
      }
      await page.waitForFunction(id => document.getElementById('configAvatar').dataset.fotoAvatar === id, {}, profileFixture.legacyId);
      const uploaded = page.waitForResponse(response =>
        response.request().method() === 'PATCH' && response.url().endsWith('/gists/gmain')
          && response.ok() && gists.get('gmain').has('perfil-yo.bin'));
      await page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const context = canvas.getContext('2d');
        context.fillStyle = '#202020';
        context.fillRect(0, 0, 32, 32);
        const blob = await new Promise(resolve => canvas.toBlob(resolve));
        const files = new DataTransfer();
        files.items.add(new File([blob], 'perfil-sintetico.png', { type: 'image/png' }));
        const input = document.getElementById('perfilArchivo');
        input.files = files.files;
        input.dispatchEvent(new Event('change'));
      });
      await uploaded;
      const shared = gists.get('gmain');
      const encrypted = shared.get('perfil-yo.bin');
      const profile = JSON.parse(await decrypt(key, encrypted));
      assert.deepEqual(Object.keys(profile), ['yo']);
      assert.equal(shared.get('perfil-ella.bin'), profileFixture.ale);
      assert.equal(shared.get('perfil.bin'), profileFixture.legacy);
      assert.deepEqual(Object.keys(JSON.parse(await decrypt(key, shared.get('perfil-ella.bin')))), ['ella']);
      assert.match(profile.yo.f, /^[a-f0-9]{20,64}$/i);
      assert.ok(profile.yo.u > 0);
      const encryptedPhoto = gists.get(profile.yo.f).get('f.bin');
      assert.notEqual(Buffer.from(encryptedPhoto, 'base64').subarray(0, 2).toString('hex'), 'ffd8');
      sharedPrefs.profile = { index: encrypted, id: profile.yo.f, media: encryptedPhoto };
      await page.waitForSelector('#configAvatar img', { visible: true });
      await page.waitForFunction(() => document.getElementById('perfilEstado').textContent === 'Foto de perfil guardada.');
      const localIndex = await page.evaluate(() => localStorage.getItem('perfil-foto-cache'));
      assert.ok(localIndex.startsWith('nl1:'));
      assert.equal(JSON.parse(await decrypt(key, localIndex.slice(4))).refs.yo.f, profile.yo.f);
      await page.evaluate(() => history.back());
      await page.waitForSelector('#perfilConfig', { visible: true });

      step = 'respaldo y revisión de adjuntos de Perfil';
      const backup = await page.evaluate(async () => JSON.parse((await makeBackup(CUR.kanban)).out));
      for (const id of [profile.yo.f, profileFixture.aleId, profileFixture.legacyId]) {
        assert.equal(backup.media[id]?.['f.bin'], gists.get(id).get('f.bin'));
      }
      await openEditorFromConfig(page, 'Respaldo y tokens');
      const missing = {
        ...backup,
        dataBin: await encryptFixture(key, { programados: [] }),
        gist: Object.fromEntries(['perfil.bin', 'perfil-yo.bin', 'perfil-ella.bin'].map(name => [name, backup.gist[name]])),
        media: {},
      };
      await page.$eval('#ed-respaldo input[type="file"]', (input, contents) => {
        const files = new DataTransfer();
        files.items.add(new File([contents], 'respaldo-sintetico.json', { type: 'application/json' }));
        input.files = files.files;
        input.dispatchEvent(new Event('change'));
      }, JSON.stringify(missing));
      await page.waitForFunction(() => document.querySelector('#ed-respaldo [role="status"]')
        ?.textContent.includes('faltan 3 adjuntos'));
      await page.$eval('.ed-panel.open .ed-x', button => button.click());
      await page.waitForSelector('.ed-panel.open', { hidden: true });

      step = 'menú Agregar';
      await page.evaluate(() => GOTO('inicio'));
      await page.click('#navAgregar');
      assert.deepEqual(await page.$$eval('#menuAgregar[open] .nav-menu-list button',
        buttons => buttons.map(button => button.textContent)), [
        'Subir foto o video', 'Plan', 'Evento al calendario', 'Mensaje en el chat', 'Cuenta', 'Nombre de bebé', 'Cerrar',
      ]);
      await page.click('#menuAgregar button::-p-text(Evento al calendario)');
      await page.waitForSelector('#calEditor[open]');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#calEditor[open]', { hidden: true });

      step = 'una sección oculta aparece en su subpestaña al volverse visible';
      await page.evaluate(() => GOTO('cuentas'));
      const compartido = 'document.querySelector(\'.subtabs button[data-grp="compartido"]\')';
      await page.waitForFunction(compartido + '?.disabled === false');
      await page.evaluate(() => ['bebes', 'cuentas'].forEach(id => document.getElementById(id).classList.add('oculta')));
      await page.waitForFunction('!' + compartido);
      await page.evaluate(() => document.getElementById('cuentas').classList.remove('oculta'));
      await page.waitForFunction(compartido + '?.disabled === false');
      await page.evaluate(() => GOTO('cuentas'));
      assert.equal(await page.evaluate(() => document.querySelector('nav.tabbar button.cur')?.dataset.k), 'juntos');
      await page.evaluate(() => document.getElementById('bebes').classList.remove('oculta'));
      step = 'con pocas secciones las subpestañas se juntan';
      const agrupadas = await page.evaluate(async () => {
        const dejar = ['cancion', 'abrela', 'voz', 'planes', 'calendario', 'aprender', 'pelis', 'bebes', 'cuentas', 'vales', 'elige', 'ruleta', 'comida'];
        const quitadas = [...document.querySelectorAll('main section')]
          .filter(s => ['recuerdos', 'juntos'].includes(s.dataset.tab) && !dejar.includes(s.id) && !s.classList.contains('oculta'));
        const enPagina = id => !document.getElementById(id).matches('.tab-off, .oculta, [hidden]');
        const cambio = () => new Promise(resolve => setTimeout(resolve, 50));
        const barra = () => [...document.querySelectorAll('.subtabs > button')].map(b => b.textContent);
        quitadas.forEach(s => s.classList.add('oculta')); await cambio();
        GOTO('voz'); await cambio();
        TABNAV.setGrp('juntos', 'prem');
        const guardado = TABNAV.gOf('juntos');
        const recuerdos = [barra(), ['cancion', 'abrela', 'voz'].every(enPagina)];
        GOTO('vales'); await cambio();
        const juntos = [barra(), document.querySelector('.subtabs .cur').textContent, enPagina('cuentas') && !enPagina('planes')];
        GO_ANY('cartas'); await cambio();
        const cartas = document.querySelector('nav.tabbar .cur').dataset.k;
        quitadas.forEach(s => s.classList.remove('oculta')); await cambio();
        GOTO('planes'); await cambio();
        return { guardado, recuerdos, juntos, cartas, despues: barra() };
      });
      assert.deepEqual(agrupadas, {
        guardado: 'compartido',
        recuerdos: [['Recuerdos'], true], juntos: [['Planes', 'Decidir', 'Nuestro'], 'Nuestro', true], cartas: 'recuerdos',
        despues: ['Planes', 'Ideas', 'Compartido', 'Juegos', 'Premios'],
      });

      step = 'una petición colgada no detiene la sincronización';
      assert.deepEqual(await page.evaluate(async () => {
        const { fetch } = window, { timeout } = AbortSignal;
        const hasta = async (listo) => {
          for (let i = 0; i < 80 && !listo(); i++) {
            document.dispatchEvent(new Event('visibilitychange')); // como volver a la app
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          return listo();
        };
        const compartido = url => /api\.github\.com\/gists\/[^/]+\?t=/.test(String(url));
        let plazo, error, respondio = false;
        AbortSignal.timeout = ms => { plazo = ms; return timeout.call(AbortSignal, 100); };
        window.fetch = (url, o = {}) => compartido(url)
          ? new Promise((_, reject) => o.signal?.addEventListener('abort', () => { error = o.signal.reason.name; reject(o.signal.reason); }))
          : fetch(url, o);
        const cortada = await hasta(() => error);
        AbortSignal.timeout = timeout;
        window.fetch = async (url, o) => { const r = await fetch(url, o); if (compartido(url) && r.ok) respondio = true; return r; };
        const siguio = await hasta(() => respondio);
        window.fetch = fetch;
        return [cortada, plazo, siguio];
      }), ['TimeoutError', 60000, true]);
      step = 'Agregar omite controles indisponibles en otras pestañas';
      await page.evaluate(() => {
        GOTO('inicio');
        document.getElementById('carAdd').hidden = true;
        document.getElementById('kbIn').disabled = true;
        document.querySelector('#chat .ch-shell').style.display = 'none';
      });
      await page.click('#navAgregar');
      assert.deepEqual(await page.$$eval('#menuAgregar[open] .nav-menu-list button',
        buttons => buttons.map(button => button.textContent)), [
        'Evento al calendario', 'Cuenta', 'Nombre de bebé', 'Cerrar',
      ]);
      await page.evaluate(() => {
        document.getElementById('carAdd').hidden = false;
        document.getElementById('kbIn').disabled = false;
        document.querySelector('#chat .ch-shell').style.removeProperty('display');
      });

      step = 'el candado cierra el menú Agregar';
      await page.evaluate(() => {
        const now = Date.now;
        try {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
          Object.defineProperty(document, 'hidden', { configurable: true, value: false });
          Date.now = () => now() + 121000;
          document.dispatchEvent(new Event('visibilitychange'));
        } finally {
          Date.now = now;
          delete document.hidden;
        }
      });
      await page.waitForSelector('body.locked #lock', { visible: true });
      assert.equal(await page.$('dialog.nav-menu[open]'), null);
      await unlock(page, scenario.preview);
    }

    step = 'secciones nuevas de pareja';
    const sections = await page.evaluate(ids => {
      const hour = Number(new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Mexico_City', hour: 'numeric', hourCycle: 'h23',
      }).formatToParts().find(part => part.type === 'hour').value);
      return Object.fromEntries(ids.map(id => {
        const section = document.getElementById(id);
        window.GOTO(id);
        const daytimeMoon = id === 'luna' && hour >= 6 && hour < 18;
        if (!section?.querySelector('h2')?.textContent
          || !section.matches(daytimeMoon ? '.fuera' : ':not(.fuera,.tab-off,.oculta,[hidden])')) return [id, null];
        return [id, section.dataset.tab];
      }));
    }, Object.keys(romanticSections));
    assert.deepEqual(sections, romanticSections);
    if (scenario.name === 'jon') {
      step = 'cuentas cifradas y nombres compartidos';
      await checkSharedPlans(page, key, gists.get('gmain'), pareja);
      step = 'secciones nuevas de pareja';
    }
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      const synced = page.waitForResponse(response => response.request().method() === 'PATCH'
        && response.url().endsWith('/gists/gmain') && response.ok() && gists.get('gmain').has('pense.bin'));
      await page.evaluate(() => window.GOTO('pense'));
      await page.$eval('#pense button', button => button.click());
      await synced;
      const { p: taps } = JSON.parse(await decrypt(key, gists.get('gmain').get('pense.bin')));
      assert.equal(taps.length, 1);
      assert.equal(taps[0].w, scenario.viewer);
    }
    await page.evaluate(() => window.GOTO('libro'));
    await page.$eval('#libroBox button', button => button.click());
    const book = await page.waitForSelector('.libro-vista', { visible: true });
    assert.equal(await book.$eval('h2', title => title.textContent), 'Nuestro libro del año');
    assert.equal(await book.$eval('.libro-ano', year => year.textContent), today.slice(0, 4));
    if (scenario.name === 'ale') {
      await book.$eval('.libro-controles button:nth-child(2)', button => button.click());
      await page.waitForFunction(() => document.querySelector('.libro-estado')?.textContent
        === 'Ábrelo desde el navegador para guardarlo en PDF');
    }
    await book.$eval('button', button => button.click());
    if (scenario.name === 'ale') {
      step = 'secciones de pareja con letra más grande a 320 px';
      await page.setViewport({ ...page.viewport(), width: 320 });
      const overflow = await page.evaluate(ids => {
        aplicarTamanoLetra('1.3');
        const realNow = Date.now;
        Date.now = () => Date.UTC(2026, 11, 1, 5);
        window.dispatchEvent(new Event('presencia-en-linea'));
        Date.now = realNow;
        const spills = element => element.scrollWidth > element.clientWidth + 1
          || element.getBoundingClientRect().right > innerWidth + 1;
        const issues = [];
        for (const id of ids) {
          window.GOTO(id);
          const section = document.getElementById(id);
          if (!section.checkVisibility() || spills(section)) issues.push(id);
        }
        document.querySelector('#libroBox button').click();
        const book = document.querySelector('.libro-vista');
        if (!book || spills(book)) issues.push('vista del libro');
        book?.querySelector('button').click();
        window.GOTO('inicio');
        const accesos = document.querySelector('#accesos');
        if (!accesos.checkVisibility() || spills(accesos) || [...accesos.querySelectorAll('button')].some(button =>
          button.getBoundingClientRect().height < 44 || spills(button))) issues.push('accesos');
        window.dispatchEvent(new Event('presencia-en-linea'));
        aplicarTamanoLetra('1');
        return issues;
      }, Object.keys(romanticSections));
      await page.setViewport({ ...page.viewport(), width: 390 });
      assert.deepEqual(overflow, []);
    }
    await page.evaluate(() => window.GOTO('inicio'));

    if (scenario.name === 'ale') {
      step = 'candado de Jon en Mis avisos';
      assert.ok(sharedPrefs.ciphertext, 'Faltan las preferencias escritas desde el escenario de Jon');
      await page.waitForFunction(() => [...document.querySelectorAll('#maBox .ma-r.fijo')]
        .some(row => row.textContent.includes('Entra a la app')));
      const fixed = await page.$$eval('#maBox .ma-r.fijo', rows => {
        const input = rows.find(row => row.textContent.includes('Entra a la app'))?.querySelector('input');
        return input && { disabled: input.disabled, checked: input.checked };
      });
      assert.deepEqual(fixed, { disabled: true, checked: false });

      step = 'mensaje del día programado';
      assert.deepEqual(await page.evaluate(() => CUR.mensajesDia), ['Mensaje de humo en formato original']);
      assert.equal(await page.evaluate(() => document.body.textContent.includes('Mensaje de humo futuro')), false);

      step = 'recuerdo de hace un año';
      const sheet = await page.waitForSelector('#recuerdo-hoja[open]', { visible: true });
      assert.equal(await sheet.$eval('h3', title => title.textContent),
        memoryYears === 1 ? 'Hace 1 año' : `Hace ${memoryYears} años`);
      assert.equal(await sheet.$eval('.recuerdo-contenido p', caption => caption.textContent), memory.t);
      await sheet.$eval('button::-p-text(Cerrar)', button => button.click());
      await page.waitForFunction(() => !document.querySelector('#recuerdo-hoja') && !history.state?.hojaLocal);
      assert.equal(await page.evaluate(() => localStorage.getItem('recuerdo-dia')), today);

    if (scenario.name === 'ale') {
      step = 'foto de portada y visor de galería';
      await page.evaluate(() => GOTO('inicio'));
      const heroPhoto = '#inicio .portada-foto img';
      const changePhoto = '#inicio button[aria-label="Cambiar foto"]';
      await page.waitForFunction(selector => document.querySelector(selector)?.naturalWidth > 0, {}, heroPhoto);
      assert.equal(await page.$eval(heroPhoto, img => img.getAttribute('alt')), '');
      await new Promise(resolve => setTimeout(resolve, 400));
      await page.screenshot({ path: join(output, 'ale-portada.png') });
      await page.click(changePhoto);
      await page.screenshot({ path: join(output, 'ale-portada-menu.png') });
      await page.keyboard.press('Escape');
      const encuadre = await moverEncuadre(page);
      const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('portada-foto')));
      assert.equal(`${guardado.encuadres[0].x}% ${guardado.encuadres[0].y}%`, encuadre);
      assert.equal(guardado.encuadres[0].persona, 'ella');
      await page.click(changePhoto);
      await page.click('#portada-opciones button::-p-text(Sin foto)');
      await page.waitForSelector('#inicio.con-foto', { hidden: true });
      assert.equal(await page.$(heroPhoto), null);
      await page.click(changePhoto);
      await page.click('#portada-opciones button::-p-text(Foto del día)');
      await page.waitForSelector(heroPhoto, { visible: true });
      assert.equal(await page.$eval(heroPhoto, img => img.style.objectPosition), encuadre);

      step = 'accesos en Inicio abren su sección';
      const accesos = await page.waitForSelector('#accesos', { visible: true });
      assert.equal(await accesos.$eval('h2', title => title.textContent), 'Accesos rápidos');
      const momentos = '#accesos [data-acceso="momentos"]';
      assert.equal(await page.$eval(momentos, button => button.textContent),
        await page.$eval('#momentos > h2', title => title.textContent));
      await page.click(momentos);
      await page.waitForSelector('#momentos', { visible: true });
      const uso = await page.evaluate(() => JSON.parse(localStorage.getItem('accesos-uso')));
      assert.equal(uso.ella.momentos.p, 1);
      const galleryPhoto = '#car .slide:first-child img';
      await page.waitForFunction(selector => document.querySelector(selector)?.naturalWidth > 0, {}, galleryPhoto);
      await page.click(galleryPhoto);
      await page.waitForSelector('.lb.open .lb-frame img.on', { visible: true });
      await page.click('.lb-close');
      await page.waitForSelector('.lb', { hidden: true });
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('accesos-uso'))), uso);
    }


      step = 'el recuerdo no se repite al recargar';
      // El aviso de presencia con keepalive del documento anterior queda colgado en la intercepción.
      idleSlack = 1;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await unlock(page, scenario.preview);
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('arranque-ms') || '[]').length === 2);
      // Observar el periodo en que normalmente abre la hoja tras el arranque.
      await assert.rejects(page.waitForFunction(
        () => document.querySelector('#recuerdo-hoja[open]'), { timeout: 5000 },
      ), { name: 'TimeoutError' }, 'Volvió a abrir el recuerdo el mismo día');

      step = 'buscador de cartas';
      await openConfig(page);
      await page.click('#configGrupos button::-p-text(Buscar secciones)');
      await page.type('#configBuscarSecciones input[type="search"]', 'záfiro');
      await page.waitForFunction(() => document.querySelector('#configBuscarSecciones .idx-l button mark')?.textContent === 'zafiro');
      await page.click('#configAtras');
      await page.waitForSelector('#configBuscar', { visible: true });
    }
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      step = 'franja sin internet';
      await checkOffline(page);
    }

    if (scenario.name === 'editar') {
      step = 'importar cartas DUO';
      await checkLetterImport(page, key, gists.get('gmain'), originalLetters);

      step = 'campana y preferencias de avisos';
      await page.evaluate(() => GOTO('inicio'));
      await page.click('#navAvisos');
      await page.waitForSelector('.pend-ov.open');
      assert.equal(await page.$('.pend-ov .mute-e, .pend-ov select, .pend-ov input[type="checkbox"]'), null);
      await page.evaluate(() => history.back());
      await page.waitForSelector('.pend-ov.open', { hidden: true });
      await openConfig(page);
      await page.click('#configGrupos button::-p-text(Preferencias de avisos)');
      await page.waitForSelector('#misavisos .ma', { visible: true });
      assert.match(await page.$eval('#misavisos', node => node.innerText), /importante|avisos a/i);
      await page.$eval('#misavisos .mute-e button::-p-text(uno por uno)', button => button.click());
      const selector = '.uxa[open] select[aria-label="Entra a la app"]';
      await page.waitForSelector(selector, { visible: true });
      const written = page.waitForResponse(response =>
        response.request().method() === 'PATCH' && response.url().endsWith('/gists/gmain')
          && response.ok() && gists.get('gmain').has('prefs.bin'));
      await page.select(selector, 'off');
      await written;
      sharedPrefs.ciphertext = gists.get('gmain').get('prefs.bin');
      const prefs = JSON.parse(await decrypt(key, sharedPrefs.ciphertext));
      assert.equal(prefs.p.find(item => item.id === 'jon-control')?.lock?.entrada, 'off');
      await page.$eval('.uxa[open] button::-p-text(Listo)', button => button.click());

      step = 'leer el aviso de comentario de una publicación agrupada';
      await page.evaluate(() => {
        localStorage.removeItem('fc-visto');
        window.dispatchEvent(new Event('viewerchange'));
      });
      await page.waitForFunction(() => PEND.all().some(item => item.k === 'fotocom'));
      await page.evaluate(() => PEND.all().find(item => item.k === 'fotocom').go());
      await page.waitForSelector('#publicaciones[open] .pub-post');
      assert.equal(await page.evaluate(() => PEND.all().some(item => item.k === 'fotocom')), true);
      await page.$eval(`#publicaciones .pub-post[data-id="${publicacionHumo}"] .pub-talk`, button => button.click());
      assert.equal(await page.$eval('#pubComentarios[open] .pub-coms-texto', node => node.textContent), 'Comentario sintético en el carrusel');
      assert.equal(await page.evaluate(() => PEND.all().some(item => item.k === 'fotocom')), false);
      for (const id of ['pubComentarios', 'publicaciones']) {
        await page.evaluate(id => document.getElementById(id).close(), id);
        await page.waitForSelector(`#${id}[open]`, { hidden: true });
        await page.waitForFunction(id => history.state?.nuestroLugar?.route.overlay !== id, {}, id);
      }

      step = 'editor enfocado de Buenas noches';
      await openEditorFromConfig(page, 'Buenas noches (11 pm – 5 am)');
      const focused = await page.waitForSelector('.ed-panel.open.ed-enfocado');
      assert.ok(await focused.evaluate(panel => panel.getBoundingClientRect().width === document.documentElement.clientWidth));
      assert.equal(await focused.$eval('.ed-save', button => button.disabled), true);
      assert.deepEqual(await focused.$$eval('.ed-intro, .ed-sec-h', nodes => nodes.filter(node => node.checkVisibility()).map(node => node.textContent)), []);
      assert.ok(await focused.$eval('[data-ed-path="modoNoche.on"]', field => field.checkVisibility()));
      await page.screenshot({ path: join(output, 'jon-config-buenas-noches.png') });
      await focused.$eval('.config-barra .ed-x', button => button.click());
      await page.waitForSelector('#configBuscar', { visible: true });
      await page.waitForSelector('.ed-panel.open', { hidden: true });

      step = 'publicar sin cambios';
      const writeCount = githubWrites.length;
      const requestCount = editorRequests.length;
      const save = '.ed-panel.open .ed-save';
      await openEditorFromConfig(page);
      await page.waitForSelector(save, { visible: true });
      await page.$eval(save, button => button.click()); // el panel todavía se desliza
      await page.waitForFunction(() => document.querySelector('.ed-panel .ed-status')?.textContent
        === 'No hay cambios por publicar');
      assert.equal(await page.$('.ed-publish[open]'), null);
      await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 });
      // Los gists compartidos (versiones, presencia) se escriben solos; aquí solo importa data.bin.
      assert.deepEqual(githubWrites.slice(writeCount).filter(w => !w.includes('/gists/')), []);
      assert.deepEqual(editorRequests.slice(requestCount), []);
      await page.$eval('.ed-panel.open .ed-x', button => button.click());

      step = 'cancelar publicación de un mensaje';
      await openEditorFromConfig(page, 'Mensaje del día');
      await page.$eval('.ed-sec[data-editor-title="Mensaje del día"] .ed-list textarea', input => {
        input.value += ' Editado en la prueba de humo.';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.waitForSelector(save, { visible: true });
      await page.$eval(save, button => button.click()); // el panel todavía se desliza
      const dialog = await page.waitForSelector('.ed-publish[open]', { visible: true });
      assert.match(await dialog.$eval('ul', list => list.textContent), /Mensaje del día · .*mensaje/);
      await dialog.$eval('button::-p-text(Seguir editando)', button => button.click());
      await page.waitForFunction(() => !document.querySelector('.ed-publish'));
      await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 });
      // Los gists compartidos (versiones, presencia) se escriben solos; aquí solo importa data.bin.
      assert.deepEqual(githubWrites.slice(writeCount).filter(w => !w.includes('/gists/')), []);
      assert.deepEqual(editorRequests.slice(requestCount), []);
      await page.$eval('.ed-panel.open .ed-x', button => button.click());
    }

    for (const tab of tabs) {
      step = tab;
      const selector = `nav.tabbar button[data-k="${tab}"]`;
      await page.$eval(selector, button => button.click());
      assert.equal(await page.$eval('nav.tabbar button[aria-current="page"]', button => button.dataset.k), tab);
      const subtabs = await page.$$eval('.subtabs > button', buttons => buttons.map(b => b.textContent));
      if (tab === 'perfil') {
        assert.deepEqual(subtabs, []);
        await checkStructure(page, step);
      } else assert.ok(subtabs.length, `Faltan subpestañas en ${tab}`);
      if (tab === 'juntos') assert.deepEqual(subtabs, ['Planes', 'Ideas', 'Compartido', 'Juegos', 'Premios']);
      const availableSubtabs = await page.$$eval('.subtabs > button:not(:disabled)', buttons => buttons.map(b => b.textContent));
      for (const subtab of availableSubtabs) {
        step = `${tab} / ${subtab}`;
        await page.$$eval('.subtabs > button', (buttons, name) => {
          buttons.find(button => button.textContent === name).click();
        }, subtab);
        assert.equal(await page.$eval('.subtabs > .cur', button => button.textContent), subtab);
        await page.waitForNetworkIdle({ idleTime: 100, timeout: 8000, concurrency: idleSlack });
        await checkStructure(page, step);
      }
    }

    step = 'Candado y huella';
    const openSettings = '#configGrupos button::-p-text(Tamaño de letra y modo ligero)';
    await openConfig(page);
    await page.click('#configGrupos button::-p-text(Candado y huella)');
    await page.waitForSelector('#configCandado:not([hidden])', { visible: true });
    assert.equal(await page.$eval('#configTitulo', node => node.textContent), 'Candado y huella');
    assert.equal(await page.$eval('#configApariencia', node => node.hidden), true);
    assert.ok(await page.$eval('#configCandado .th-entrar', label => label.innerHTML.includes('Entrar a la app')));
    await page.click('#configAtras');
    await page.waitForSelector('#configBuscar', { visible: true });

    step = 'Tamaño de letra y modo ligero';
    await page.click(openSettings);
    const settings = await page.waitForSelector('#configApariencia:not([hidden])', { visible: true });
    assert.equal(await page.$eval('#configTitulo', node => node.textContent), 'Tamaño de letra y modo ligero');
    assert.deepEqual(await settings.$$eval('label b', labels => labels.map(label => label.textContent)), ['Modo ligero', 'Tamaño de letra']);
    assert.equal(await settings.$eval('.th-ligero', toggle => toggle.disabled), Boolean(scenario.preview));
    assert.equal(await settings.$eval('select', select => select.disabled), Boolean(scenario.preview));
    assert.equal(await page.$eval('#configCandado', node => node.hidden), true);
    assert.equal(await page.$eval('#logoutBtn', button => button.hidden), Boolean(scenario.preview));
    assert.ok(await page.$eval('#configApariencia', node => node.getBoundingClientRect().top >= document.querySelector('.config-barra').getBoundingClientRect().bottom - 1), 'La vista abre desde arriba');
    await page.screenshot({ path: join(output, `${scenario.name}-ajustes.png`) });
    await page.goBack();
    await page.waitForSelector('#configBuscar', { visible: true });
    if (scenario.name === 'jon') {
      step = 'secciones ocultas fuera de Configuración';
      const etiquetas = await page.$$eval('#configGrupos button', buttons => buttons.map(b => b.textContent));
      assert.ok(!etiquetas.some(t => t.includes('Bingo de citas')), 'Una sección oculta sigue en Configuración');
      assert.ok(etiquetas.some(t => t.includes('Ruleta de citas')), 'Las secciones visibles siguen en Configuración');
      step = 'reordenar cuadrícula';
      await page.evaluate(() => CONFIG_GO('foto'));
      await page.waitForSelector('#configReordenar', { visible: true });
      await page.$eval('#configReordenar', button => button.click());
      await page.waitForSelector('#configOrden:not([hidden]) #ordenFotos [data-orden]', { visible: true });
      assert.equal(await page.$eval('#configTitulo', title => title.textContent), 'Reordenar cuadrícula');
      const ordenAntes = await page.$$eval('#ordenFotos [data-orden]', bs => bs.map(b => b.dataset.orden));
      assert.ok(ordenAntes.length >= 2, 'Hacen falta al menos dos publicaciones para reordenar');
      assert.ok(ordenAntes.includes(publicacionHumo) && !ordenAntes.includes(carruselHumo[1]));
      assert.equal(await page.$eval('#ordenGuardar', b => b.disabled), true);
      const celdas = await page.$$('#ordenFotos [data-orden]');
      await celdas[0].click();
      await celdas[ordenAntes.length - 1].click();
      const ordenNuevo = [...ordenAntes.slice(1), ordenAntes[0]];
      assert.deepEqual(await page.$$eval('#ordenFotos [data-orden]', bs => bs.map(b => b.dataset.orden)), ordenNuevo);
      await page.screenshot({ path: join(output, `${scenario.name}-orden.png`) });
      // Mantener presionada y arrastrar regresa la foto a su lugar.
      const centro = async id => page.$eval(`#ordenFotos [data-orden="${id}"]`, b => { b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      const [ax, ay] = await centro(ordenAntes[0]);
      await page.mouse.move(ax, ay);
      await page.mouse.down();
      await new Promise(r => setTimeout(r, 450));
      const [bx, by] = await centro(ordenNuevo[0]);
      await page.mouse.move(bx, by, { steps: 8 });
      await page.mouse.up();
      assert.deepEqual(await page.$$eval('#ordenFotos [data-orden]', bs => bs.map(b => b.dataset.orden)), ordenAntes);
      assert.equal(await page.$eval('#ordenGuardar', b => b.disabled), true);
      await new Promise(r => setTimeout(r, 450));
      const celdas2 = await page.$$('#ordenFotos [data-orden]');
      await celdas2[0].click();
      await celdas2[ordenAntes.length - 1].click();
      assert.deepEqual(await page.$$eval('#ordenFotos [data-orden]', bs => bs.map(b => b.dataset.orden)), ordenNuevo);
      const parcheOrden = page.waitForResponse(async r => r.request().method() === 'PATCH' &&
        r.url().includes('/gists/') && r.ok() && Object.hasOwn(JSON.parse(await r.request().fetchPostData()).files, 'fotos.bin'));
      await page.click('#ordenGuardar');
      await parcheOrden;
      const { fotos: ordenRemoto } = JSON.parse(await decrypt(key, gists.get('gmain').get('fotos.bin')));
      assert.deepEqual(ordenRemoto.toSorted((a, b) => a.o - b.o).map(foto => foto.id),
        ordenNuevo.flatMap(id => id === publicacionHumo ? carruselHumo : [id]));
      await page.waitForSelector('#configFoto:not([hidden])', { visible: true });
      await page.evaluate(() => PERFIL_GO('fotos'));
      await page.waitForFunction(esperado => JSON.stringify([...document.querySelectorAll('#perfilFotos [data-foto-perfil]')].map(b => b.dataset.publicacionPerfil)) === esperado,
        {}, JSON.stringify(ordenNuevo));
      await page.evaluate(() => CONFIG_GO());
      await page.waitForSelector('#configBuscar', { visible: true });
      step = 'acerca de';
      await page.$eval('#configGrupos button::-p-text(Versión de la app)', button => button.click());
      await page.waitForSelector('#configAcerca:not([hidden]) #verBox .ver-h', { visible: true });
      assert.equal(await page.$eval('#configTitulo', title => title.textContent), 'Acerca de');
      await page.screenshot({ path: join(output, `${scenario.name}-acerca.png`) });
      step = 'hoja Estado';
      const button = await page.waitForSelector('#verBox .ver-estado', { visible: true });
      assert.equal(await button.evaluate(element => element.textContent), 'Estado');
      await button.click();
      const sheet = await page.waitForSelector('#estado-app[open]', { visible: true });
      const rows = await sheet.$$eval('dt', labels => labels.map(label => label.textContent));
      for (const label of ['Último respaldo semanal', 'Pendientes de GitHub', 'Última vez que abrió Ale',
        'App de Ale', 'Avisos a Ale', 'Conexión']) {
        assert.ok(rows.includes(label), `Falta la fila «${label}»`);
      }
      await sheet.$eval('button::-p-text(Cerrar)', close => close.click());
      await page.waitForFunction(() => !document.querySelector('#estado-app') && !history.state?.hojaLocal);
      step = 'publicar fotos con encuadre cuadrado';
      await checkPublicationComposer(page, key, gists.get('gmain'));
    }
    assert.equal(await page.$eval('body', body => body.dataset.t), 'negro');
    assert.deepEqual(await page.evaluate(() =>
      ['tema', 'tema-hora', 'tema-par', 'tema-color'].map(key => localStorage.getItem(key))),
    [scenario.savedTheme, '1', '1', '#ff0000']);
    assert.equal(gists.get('gmain').get('tema.bin'), oldSharedTheme);
    const patches = await Promise.all(gistWrites);
    assert.ok(patches.every(payload => !Object.hasOwn(JSON.parse(payload).files, 'tema.bin')));
    await page.$eval('nav.tabbar button[data-k="inicio"]', button => button.click());
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000, concurrency: idleSlack });
    await page.screenshot({ path: join(output, `${scenario.name}-inicio.png`) });
    // «Ganas de vernos» y el mensaje secreto ocultos desde «Ocultar secciones».
    assert.ok(await page.$eval('#vernos', node => node.classList.contains('oculta')), '«Ganas de vernos» sigue visible');
    await page.$eval('#big8', node => { for (let i = 0; i < 40; i++) node.click(); });
    assert.equal(await page.$eval('#secret', node => node.classList.contains('open')), false, 'El mensaje secreto se abrió estando oculto');
    if (scenario.name === 'editar') {
      step = 'restaurar fotos ocultas y sus publicaciones';
      const gist = gists.get('gmain');
      const { fotos } = gist.get('fotos.bin') ? JSON.parse(await decrypt(key, gist.get('fotos.bin')))
        : { fotos: [...carruselHumo, 'r:' + fotosHumo[2]].map(id => ({ id, a: 1, u: 1 })) };
      const ids = fotos.map(foto => foto.id).filter(id => !carruselHumo.includes(id));
      const [suelta, ajena] = ids;
      assert.ok(suelta, 'Falta una foto suelta en el fixture');
      const revision = Date.now() + 1000;
      for (const foto of fotos) {
        if (carruselHumo.includes(foto.id) || foto.id === suelta) Object.assign(foto, { x: 1, u: revision });
      }
      const solo = 'suelta:' + suelta;
      const intacta = { id: 'publicacion-oculta-distinta', f: [ajena || 'foto-sintetica-distinta'], x: 1, t: revision, u: revision };
      gist.set('fotos.bin', await encryptFixture(key, { fotos }));
      gist.set('publicaciones.bin', await encryptFixture(key, { p: [
        { id: publicacionHumo, f: carruselHumo, x: 1, t: revision, u: revision },
        { id: solo, f: [suelta], x: 1, t: revision, u: revision },
        intacta,
      ] }));
      await openEditorFromConfig(page, 'Planes, fotos, vales, notitas y eventos de Ale');
      await page.click('.ed-destino button::-p-text(Mostrar de nuevo las fotos ocultas)');
      await page.waitForFunction(() => [...document.querySelectorAll('.ed-destino .ed-note.ok')]
        .some(note => note.textContent.includes('Se volvieron a mostrar')));
      // El editor solo escribe fotos.bin; la app vuelve a mostrar las publicaciones porque sus fotos son más recientes.
      const restored = JSON.parse(await decrypt(key, gist.get('publicaciones.bin'))).p;
      assert.ok(restored.every(post => post.x === 1 && post.u === revision), 'El editor no debe reescribir publicaciones.bin');
      const restoredPhotos = JSON.parse(await decrypt(key, gist.get('fotos.bin'))).fotos;
      for (const id of [...carruselHumo, suelta]) {
        const foto = restoredPhotos.find(item => item.id === id);
        assert.equal(foto.x, 0);
        assert.ok(foto.u > revision);
      }
      await page.$eval('.ed-panel.open .ed-x', button => button.click());
    }
    if (scenario.name === 'editar') {
      step = 'importar listas en el borrador';
      const save = '.ed-panel.open .ed-save';
      await openEditorFromConfig(page);
      const imported = await checkListImport(page);
      assert.equal(githubRepo.published, null);
      const etiquetasApellidos = await page.$$eval('.ed-sec[data-editor-title="Nombres para bebé"] .ed-lab', (labels, apellidos) => {
        labels.forEach((label, i) => {
          const input = label.querySelector('input');
          input.value = apellidos[i];
          input.dispatchEvent(new Event('input'));
        });
        return labels.map(label => label.textContent);
      }, Object.values(apellidosHumo));
      assert.deepEqual(etiquetasApellidos, ['Tu apellido', 'Apellido de ' + pareja.ella]);

      step = 'grabar y publicar la nota de voz de un mensaje programado';
      const recorder = await page.evaluateHandle(() => {
        const heading = [...document.querySelectorAll('.ed-panel .ed-sec-h')]
          .find(button => button.firstElementChild.textContent === 'Programados');
        heading.click();
        return heading.closest('.ed-sec').querySelector('.ed-card .voice-note-editor');
      });
      const voice = recorder.asElement();
      assert.ok(voice, 'Falta el grabador del mensaje programado');
      await voice.$eval('button::-p-text(Grabar nota de voz)', button => button.click());
      await voice.waitForSelector('button::-p-text(Detener grabación)');
      assert.equal(await page.$eval(save, button => button.disabled), true);
      await voice.$eval('button::-p-text(Detener grabación)', button => button.click());
      const attach = await voice.waitForSelector('button::-p-text(Adjuntar nota)', { visible: true });
      await attach.evaluate(button => button.click());
      await page.waitForFunction(selector => document.querySelector(selector)?.disabled === false, {}, save);
      assert.equal(await voice.$eval(':scope > [role="status"]', status => status.textContent), 'Nota adjunta');

      await page.evaluate(() => { window.smokeSinRecarga = true; });
      await page.$eval(save, button => button.click());
      const dialog = await page.waitForSelector('.ed-publish[open]');
      await dialog.$eval('.confirm-actions .btn:not(.alt)', button => button.click());
      await page.waitForFunction(() => document.querySelector('.ed-panel .ed-status')
        ?.textContent.startsWith('¡Publicado!'));
      assert.ok(githubRepo.published, 'Falta el contenido cifrado publicado');
      const content = JSON.parse(await decrypt(key, githubRepo.published));
      assert.deepEqual(content.preguntas, imported.preguntas);
      assert.deepEqual(content.comida, imported.comida);
      assert.deepEqual(content.apellidos, apellidosHumo);
      const note = content.programados.find(item => item.id === 'mensaje-publicado')?.voz;
      assert.match(note?.g || '', /^[0-9a-f]{32}$/);
      assert.equal(note.mt, 'audio/webm');
      const attachment = gists.get(note.g)?.get('f.bin');
      assert.ok(attachment, 'Falta el adjunto en el gist');
      assert.equal(await decrypt(key, attachment), 'audio sintético');

      step = 'publicar no recarga; cerrar el editor sí';
      await new Promise(resolve => setTimeout(resolve, 1500));
      assert.equal(await page.evaluate(() => window.smokeSinRecarga), true, 'La página se recargó al publicar');
      assert.ok(await page.$('.ed-panel.open'), 'El editor se cerró al publicar');
      await page.$eval('.ed-panel.open .ed-x', button => button.click());
      // Cerrar el editor primero regresa en el historial (misma página) y luego recarga: espera la recarga real.
      let recargo = false;
      for (let i = 0; i < 80 && !recargo; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        recargo = await page.evaluate(() => document.readyState === 'complete' && window.smokeSinRecarga === undefined).catch(() => false);
      }
      assert.ok(recargo, 'No se recargó al cerrar el editor');
    }
    if (scenario.viewer === 'ella') assert.equal(await page.$('#ed-importar-listas'), null);
    if (scenario.viewer === 'ella') assert.equal(await page.$$eval('#cuentas button', bs => bs.some(b => b.textContent === 'Exportar contraseñas' && !b.closest('[hidden]'))), false);
    if (scenario.preview) {
      step = 'portada y accesos en vista previa no escriben';
      await page.evaluate(() => {
        const set = LS.set;
        window.escriturasInicio = [];
        LS.set = (clave, valor) => {
          if (['portada-foto', 'accesos-uso'].includes(clave)) window.escriturasInicio.push(clave);
          return set(clave, valor);
        };
        GOTO('inicio');
      });
      await moverEncuadre(page);
      await page.click('#accesos [data-acceso="momentos"]');
      await page.click('#carNext');
      assert.deepEqual(await page.evaluate(() => [
        localStorage.getItem('portada-foto'), localStorage.getItem('accesos-uso'), window.escriturasInicio,
      ]), [null, null, []]);

      step = 'Perfil y DUO en vista previa';
      const before = await page.evaluate(() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]);
      await page.evaluate(() => GOTO('perfil'));
      await page.click('#perfilEditar');
      await page.waitForSelector('#configFoto', { visible: true });
      assert.equal(await page.$eval('#configCambiarFoto', button => button.hidden), true);
      // Las secciones ocultas para Ale o para los dos no salen en «Para…».
      await openConfig(page);
      const para = await page.$$eval('#configGrupos .config-grupo', groups => {
        const g = groups.find(x => x.firstElementChild.textContent.startsWith('Para '));
        return g ? [...g.querySelectorAll('button')].map(b => b.children[1].textContent) : [];
      });
      assert.ok(para.includes('Mensaje de hoy'));
      assert.ok(!para.includes('Carta del mes') && !para.includes('Cápsula del tiempo'), para.join());
      await page.evaluate(() => {
        [...document.querySelectorAll('#configGrupos button')]
          .find(button => button.closest('.config-grupo').firstElementChild.textContent.startsWith('Para ')
            && button.children[1].textContent === 'Mensaje de hoy').click();
      });
      await page.waitForSelector('#configDuo [data-duo-editor="hoy"]:not([hidden])');
      await page.$eval('#configDuo [data-duo-editor="hoy"] form', form => {
        form.querySelector('textarea').value = 'Esto no se guarda en vista previa';
        form.requestSubmit();
      });
      assert.deepEqual(await page.evaluate(() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]), before);
      assert.deepEqual(previewNotices, [], 'Vista previa intentó mandar un aviso');
      step = 'hojas de solo lectura en vista previa';
      assert.equal(await page.$$eval('button', buttons => buttons.some(button =>
        /Descargar respaldo cifrado|Al calendario/.test(button.textContent))), false);
      await page.evaluate(() => window.GOTO('cuentas'));
      await page.waitForSelector('#cuentas button.cuenta-fila', {visible: true});
      await page.$eval('#cuentas button.cuenta-fila', row => row.click());
      await page.waitForSelector('#cuenta-ver[open]', {visible: true});
      const account = await page.$eval('#cuenta-ver', d => d.innerText);
      assert.ok(!/Editar|Borrar|Copiar/.test(account));
      await page.keyboard.press('Escape');
      assert.ok(account.includes(testService) && account.includes('••••••') && !account.includes(testPassword));
      await page.$eval('#cuenta-grupos button[data-v="sub"]', button => button.click());
      await page.waitForSelector('#cuentas button[data-id="sub-previa"]', {visible: true});
      assert.match(await page.$eval('#cuentas button[data-id="sub-previa"]', row => row.innerText), /Prueba gratis hasta/);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('.zb-toast')]
        .some(toast => /^(💳|⏰ La prueba)/u.test(toast.textContent))), false);
      await page.evaluate(() => window.GOTO('bebes'));
      assert.equal(await page.$eval('#bebe-apellidos', chips => chips.checkVisibility()), false);
      const vote = await page.waitForSelector('#bebes .bebe-fila button[aria-pressed]', {visible: true});
      assert.ok(await vote.evaluate(button => button.disabled));
      await vote.evaluate(button => button.click());
      assert.match(await page.$eval('#bebes .bebe-fila', article => article.innerText), /A los dos/);
      assert.equal(await page.$('#cuentas form, #bebes form, dialog.planes-dialogo:not(#cuenta-ver)'), null);
      assert.equal(await page.$$eval('#cuentas button, #bebes button', buttons => buttons.some(button =>
        /Agregar cuenta|Proponer nombre|Editar/.test(button.textContent))), false);
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)
        .filter(key => /^(cuentas|bebes)-cache|^gg-pend:(cuentas|bebes)\.bin|^cuenta-(cobro|prueba-antes|prueba-hoy):/.test(key))), []);
      assert.equal(await page.$('.pj-import, button::-p-text(Importar cartas)'), null);
      assert.equal(await page.$('.ver-estado, #estado-app, #recuerdo-hoja, .ed-save, .ed-publish'), null);
      assert.equal(await page.$('#configRecuerdos label'), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('recuerdo-dia')), null);
      assert.deepEqual(await page.evaluate(() => {
        const heart = document.querySelector('#pense button');
        heart.click();
        return {
          disabled: heart.disabled,
          forms: document.querySelectorAll('#juntos form, #promesa form, #profunda form').length,
          cache: Object.keys(localStorage).filter(k => /^(?:gg-pend:)?(?:juntos|promesas|pense|profunda)(?:-cache|\.bin)/.test(k)),
        };
      }), { disabled: true, forms: 0, cache: [] });
      assert.deepEqual(githubWrites, [], 'Vista previa intentó escribir en GitHub');
    }
  } catch (error) {
    errors.add(`${step}: ${error.message}`);
  } finally {
    if (page && errors.size) {
      await page.screenshot({ path: join(output, `${scenario.name}-fallo.png`) })
        .catch(error => errors.add(`captura: ${error.message}`));
    }
    await context.close();
  }
  return errors;
}

let directory;
let server;
let browser;
try {
  assert.ok(chrome, 'No se encontró Chrome. Define CHROME con la ruta al ejecutable.');
  await mkdir(output, { recursive: true });
  directory = await mkdtemp(join(tmpdir(), 'pagina-humo-'));
  // La lista explícita de archivos evita incluso abrir el data.bin real.
  for (const file of ['index.html', 'sw.js', 'manifest.webmanifest', 'icons']) {
    await cp(join(repo, file), join(directory, file), { recursive: true });
  }
  // Revisa el mismo archivo que recibirá Chrome, sin ejecutar ni modificar el HTML.
  await mkdir(join(directory, 'tools'));
  const cspTool = join(directory, 'tools/csp.py');
  await cp(join(repo, 'tools/csp.py'), cspTool);
  try {
    execFileSync('python3', [cspTool, '--check']);
  } catch (error) {
    if (error.status === 1) throw new Error('La CSP del index.html servido no coincide con los scripts inline');
    throw error;
  }
  await rm(join(directory, 'tools'), { recursive: true });
  execFileSync(process.execPath, ['--check', join(directory, 'sw.js')]);
  await mkdir(join(directory, 'dl'));
  await writeFile(join(directory, 'dl/version.json'), '{}');
  const html = await readFile(join(directory, 'index.html'), 'utf8');
  const fixture = join(directory, 'data.bin');
  const key = await makeData(html, fixture);
  const original = await readFile(fixture);
  const contenido = JSON.parse(await decrypt(key, original));
  const conApellidos = Buffer.from(await encryptFixture(key, {...contenido, apellidos: apellidosHumo}), 'base64');
  server = await startServer(directory);
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: [
      '--no-sandbox',
      '--autoplay-policy=no-user-gesture-required',
      // Chrome omite el proxy para loopback. El resto de la red queda cerrado incluso fuera de la página.
      '--proxy-server=http://127.0.0.1:1',
    ],
  });

  let passed = 0;
  const sharedPrefs = {};
  for (const scenario of scenarios) {
    await writeFile(fixture, scenario.name === 'jon' ? conApellidos : original);
    const errors = await runScenario(browser, origin, key, scenario, sharedPrefs, contenido);
    if (errors.size) {
      for (const error of errors) console.error(`✗ ${scenario.name} — ${error.replaceAll(key, '[llave temporal]')}`);
    } else {
      console.log(`✓ ${scenario.name}`);
      passed++;
    }
  }
  console.log(`${passed}/${scenarios.length} escenarios correctos. Capturas en tests/out/.`);
  if (passed !== scenarios.length) process.exitCode = 1;
} catch (error) {
  console.error(`Prueba de humo: ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (directory) await rm(directory, { recursive: true, force: true });
}
