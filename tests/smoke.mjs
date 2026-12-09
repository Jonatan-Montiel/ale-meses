import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, webcrypto } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { makeData } from './mkdata.mjs';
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
const tabs = ['inicio', 'nosotros', 'cartas', 'juegos', 'planes'];
const romanticSections = {
  juntos: 'cartas', luna: 'nosotros', promesa: 'planes',
  pense: 'inicio', libro: 'nosotros', profunda: 'inicio', cuentas: 'planes', bebes: 'planes',
};
const testService = 'Servicio de prueba';
const testPassword = 'clave-inventada-123';
const timeZone = 'America/Mexico_City';
const today = new Intl.DateTimeFormat('sv-SE', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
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

async function unlock(page, preview) {
  await page.waitForSelector('nav.tabbar button[data-k="inicio"]');
  if (!preview) {
    const zero = await page.waitForSelector('#lock .pad button::-p-text(0)', { visible: true });
    for (let digit = 0; digit < 4; digit++) await zero.click();
  }
  await page.waitForSelector('#lock', { hidden: true });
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
    { name: 'AES-GCM', iv }, cipher, Buffer.from(JSON.stringify(data)),
  );
  return Buffer.concat([iv, Buffer.from(encrypted)]).toString('base64');
}

async function checkSharedPlans(page, key, gist) {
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

    await page.evaluate(() => window.GOTO('bebes'));
    const babyNotice = notice('bebes');
    for (const [name, gender] of [['Álex', 'ambos'], ['Lía', 'nina']]) {
      await open('bebes', '＋ Proponer nombre', 'bebe-dialogo');
      await page.type('#bebe-nombre', name);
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
    await page.waitForFunction(() => {
      document.querySelector('#bebes button[aria-label="Editar Álex"]')?.click();
      return document.querySelector('#bebe-dialogo[open]');
    }, {polling: 200});
    assert.equal(await page.$eval('#bebe-dialogo[open] h3', title => title.textContent), 'Editar nombre');
    assert.equal(await page.$eval('#bebe-nombre', input => input.value), 'Álex');
    assert.equal(await page.$eval('#bebe-genero', select => select.value), 'ambos');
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
    const pick = (group, value) => page.$eval(`#${group} button[data-v="${value}"]`, button => button.click());
    await page.waitForFunction(() => !document.querySelector('#bebe-dialogo[open]'));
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
    await page.evaluate(() => {
      GOTO('abrela');
    });
    await page.$eval('#abrela .dp-chips [data-p="b"]', button => button.click());
    await page.$eval('#abrela button::-p-text(Importar cartas)', button => button.click());
    const input = '#abrela .pj-import textarea';
    const review = '#abrela .pj-import button[type="submit"]';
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
  const values = sel => page.$$eval(`${sel} .sec-ed .ed-list textarea`, fields => fields.map(f => f.value));
  const preguntas = ['¿Cuál es la opción A?', '¿Cuál es la opción B?'];
  const comida = ['Sopa de prueba', 'Ensalada de prueba'];
  const previo = { preguntas: await values('#pregunta'), comida: await values('#comida'), ruleta: await values('#ruleta') };

  await paste('[comida]\n' + Array.from({ length: 13 }, (_, i) => `Opción ${i + 1}`).join('\n'));
  await page.$eval(review, button => button.click());
  assert.match(await page.$eval(status, el => el.textContent), /Línea 14: .*Comida.*hasta 12/);
  assert.equal(await page.$(confirm), null);
  assert.deepEqual(await values('#comida'), previo.comida);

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
  assert.deepEqual(await values('#pregunta'), previo.preguntas);
  await dialog.$eval('button.btn:not(.alt)', button => button.click());
  await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('en el borrador'), {}, status);
  assert.deepEqual(await values('#pregunta'), preguntas);
  assert.deepEqual(await values('#comida'), comida);
  assert.deepEqual(await values('#ruleta'), previo.ruleta);
  assert.match(await page.$eval('.ed-save', button => button.textContent), /Publicar cambios •/);
  return { preguntas, comida };
}

async function runScenario(browser, origin, key, scenario, sharedPrefs) {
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
    page.on('request', request => {
      const url = new URL(request.url());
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
    const oldSharedTheme = await encryptFixture(key, { t: [{
      id: 'tema', a, u: a, on: true, t: 'lavanda', par: true, w: scenario.viewer === 'yo' ? 'ella' : 'yo',
    }] });
    gists.get('gmain').set('tema.bin', oldSharedTheme);
    if (scenario.preview) {
      const gist = gists.get('gmain');
      gist.set('cuentas.bin', await encryptFixture(key, { c: [{
        id: 'cuenta-previa', a, u: a, de: 'yo', s: testService, us: 'persona@ejemplo.invalid', pw: testPassword,
      }] }));
      gist.set('bebes.bin', await encryptFixture(key, { b: [{
        id: 'nombre-previa', a, u: a, de: 'yo', nm: 'Álex', g: 'ambos', l: { yo: 1, ella: 1 },
      }] }));
    }
    let originalLetters;
    if (scenario.name === 'editar') {
      const a = Date.now() - 10000;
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
    assert.deepEqual(state, { theme: 'negro', background: 'rgb(0, 0, 0)', image: 'none', meta: '#000000' });
    if (scenario.name === 'ale') {
      assert.deepEqual(await page.evaluate(() => window.testEdge), ['#000000', false, false]);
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
      await checkSharedPlans(page, key, gists.get('gmain'));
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
      await page.click('button[aria-label="Todas las secciones"]');
      await page.type('.idx-ov input[type="search"]', 'záfiro');
      await page.waitForFunction(() => document.querySelector('.idx-l button mark')?.textContent === 'zafiro');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.idx-ov', { hidden: true });
    }
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      step = 'franja sin internet';
      await checkOffline(page);
    }

    if (scenario.name === 'editar') {
      step = 'importar cartas DUO';
      await checkLetterImport(page, key, gists.get('gmain'), originalLetters);

      step = 'candado de avisos desde la campana';
      await page.$eval('button.bell', button => button.click());
      await page.$eval('.mute-e button::-p-text(uno por uno)', button => button.click());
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

      step = 'publicar sin cambios';
      const writeCount = githubWrites.length;
      const requestCount = editorRequests.length;
      const save = '.ed-panel.open .ed-save';
      await page.$eval('nav.tabbar .tab-ed', button => button.click());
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
      await page.$eval('#hoy .sec-ed-h', button => button.click());
      await page.$eval('#hoy .sec-ed .ed-list textarea', input => {
        input.value += ' Editado en la prueba de humo.';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.$eval('nav.tabbar .tab-ed', button => button.click());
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
      assert.equal(await page.$eval('nav.tabbar button.cur', button => button.dataset.k), tab);
      const subtabs = await page.$$eval('.subtabs > button', buttons => buttons.map(b => b.textContent));
      assert.ok(subtabs.length, `Faltan subpestañas en ${tab}`);
      for (const subtab of subtabs) {
        step = `${tab} / ${subtab}`;
        await page.$$eval('.subtabs > button', (buttons, name) => {
          buttons.find(button => button.textContent === name).click();
        }, subtab);
        assert.equal(await page.$eval('.subtabs > .cur', button => button.textContent), subtab);
        await page.waitForNetworkIdle({ idleTime: 100, timeout: 8000, concurrency: idleSlack });
        await checkStructure(page, step);
      }
    }

    step = 'ajustes';
    const openSettings = '.top-actions button[aria-label="Ajustes"]';
    await page.$eval(openSettings, button => button.click());
    const settings = await page.waitForSelector('.th-sheet.open [role="dialog"][aria-label="Ajustes"]', { visible: true });
    assert.equal(await settings.$eval('h3', heading => heading.textContent), 'Ajustes');
    assert.equal(await settings.$('.th-grid, .th-op, .th-color, .th-par, .th-hora, .th-compartir, input[type=color]'), null);
    const settingsText = await settings.evaluate(panel => panel.textContent);
    assert.doesNotMatch(settingsText, /Elige un tema|Automático|Tu color|Según la hora|Usar el mismo tema/);
    for (const label of ['Modo ligero', 'Tamaño de letra', 'Entrar a la app', 'Listo']) {
      assert.ok(settingsText.includes(label), `Falta «${label}» en Ajustes`);
    }
    if (scenario.name === 'jon') {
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
      step = 'ajustes';
    }
    await page.goBack();
    await page.waitForSelector('.th-sheet.open', { hidden: true });
    await page.$eval(openSettings, button => button.click());
    await page.waitForSelector('.th-sheet.open', { visible: true });
    await page.screenshot({ path: join(output, `${scenario.name}-ajustes.png`) });
    await page.click('.th-sheet.open .th-listo button');
    await page.waitForSelector('.th-sheet.open', { hidden: true });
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
    if (scenario.name === 'editar') {
      step = 'importar listas en el borrador';
      const save = '.ed-panel.open .ed-save';
      await page.$eval('nav.tabbar .tab-ed', button => button.click());
      const imported = await checkListImport(page);
      assert.equal(githubRepo.published, null);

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
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'load' }),
        page.$eval('.ed-panel.open .ed-x', button => button.click()),
      ]);
      assert.equal(await page.evaluate(() => window.smokeSinRecarga), undefined, 'No se recargó al cerrar el editor');
    }
    if (scenario.viewer === 'ella') assert.equal(await page.$('#ed-importar-listas'), null);
    if (scenario.viewer === 'ella') assert.equal(await page.$$eval('#cuentas button', bs => bs.some(b => b.textContent === 'Exportar contraseñas' && !b.closest('[hidden]'))), false);
    if (scenario.preview) {
      step = 'hojas de solo lectura en vista previa';
      await page.evaluate(() => window.GOTO('cuentas'));
      await page.waitForSelector('#cuentas button.cuenta-fila', {visible: true});
      await page.$eval('#cuentas button.cuenta-fila', row => row.click());
      await page.waitForSelector('#cuenta-ver[open]', {visible: true});
      const account = await page.$eval('#cuenta-ver', d => d.innerText);
      assert.ok(!/Editar|Borrar|Copiar/.test(account));
      await page.keyboard.press('Escape');
      assert.ok(account.includes(testService) && account.includes('••••••') && !account.includes(testPassword));
      await page.evaluate(() => window.GOTO('bebes'));
      const vote = await page.waitForSelector('#bebes .bebe-fila button[aria-pressed]', {visible: true});
      assert.ok(await vote.evaluate(button => button.disabled));
      await vote.evaluate(button => button.click());
      assert.match(await page.$eval('#bebes .bebe-fila', article => article.innerText), /A los dos/);
      assert.equal(await page.$('#cuentas form, #bebes form, dialog.planes-dialogo:not(#cuenta-ver)'), null);
      assert.equal(await page.$$eval('#cuentas button, #bebes button', buttons => buttons.some(button =>
        /Agregar cuenta|Proponer nombre|Editar/.test(button.textContent))), false);
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)
        .filter(key => /^(cuentas|bebes)-cache|^gg-pend:(cuentas|bebes)\.bin/.test(key))), []);
      assert.equal(await page.$('.pj-import, button::-p-text(Importar cartas)'), null);
      assert.equal(await page.$('.ver-estado, #estado-app, #recuerdo-hoja, .ed-save, .ed-publish'), null);
      assert.equal(await page.$('.th-sheet label::-p-text(Recuerdos de hace un año)'), null);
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
  const key = await makeData(html, join(directory, 'data.bin'));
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
    const errors = await runScenario(browser, origin, key, scenario, sharedPrefs);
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
