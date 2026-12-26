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
import { camposRetiradosHumo, fotosHumo, makeData } from './mkdata.mjs';
import { installMocks } from './mocks.mjs';
import { codigo } from './totp.mjs';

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
const tabs = ['inicio', 'recuerdos', 'juntos', 'perfil'];
const romanticSections = {
  promesa: 'juntos', profunda: 'inicio', cuentas: 'juntos', bebes: 'juntos',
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
  id: 'c'.repeat(32),
  t: 'Recuerdo sintético de la galería',
  f: memoryYear + today.slice(4),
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
    // Ocultar y mostrar las fotos se guarda para los dos.
    for (const ocultas of [true, false]) {
      await page.$eval('#perfilOcultar', b => b.click());
      assert.deepEqual(await page.evaluate(() => ['perfilFotos', 'perfilFotosOcultas'].map(id => document.getElementById(id).checkVisibility())), [!ocultas, ocultas]);
      if (ocultas) await page.screenshot({ path: join(output, 'jon-perfil-oculto.png') });
      for (let i = 0, listo = false; !listo; i++) {
        const prefs = gist.get('prefs.bin');
        listo = !!prefs && JSON.parse(await decrypt(key, prefs)).p.find(x => x.id === 'jon-fotos')?.ocultas === ocultas;
        assert.ok(listo || i < 80, 'No se compartió la decisión de ocultar las fotos');
        if (!listo) await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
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
    await page.$eval('#menuAgregar .carta-x', button => button.click());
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

async function elegirPortada(page) {
  const foto = '#inicio .portada-foto img';
  await page.waitForSelector(foto, { visible: true });
  const antes = await page.$eval(foto, img => img.src);
  await page.click('#inicio button[aria-label="Elegir foto de portada"]');
  const otra = await page.waitForSelector('#portadaFotos[open] .portada-fotos button[aria-pressed="false"]', { visible: true });
  await page.waitForFunction(() => !document.querySelector('#portadaFotos .portada-fotos span'));
  assert.equal(await page.$$eval('#portadaFotos button[aria-pressed="true"]', fotos => fotos.length), 1);
  await page.screenshot({ path: join(output, 'portada-elegir.png') });
  await otra.evaluate(boton => boton.click());
  await page.waitForFunction(() => !document.querySelector('#portadaFotos') && !history.state?.hojaLocal);
  await page.waitForFunction((selector, src) => {
    const img = document.querySelector(selector);
    return img?.naturalWidth && img.src !== src;
  }, {}, foto, antes);
  return page.$eval(foto, img => img.src);
}

async function openConfig(page) {
  await page.evaluate(() => window.GOTO('perfil'));
  const boton = await page.waitForSelector('#perfilConfig', { visible: true });
  await boton.evaluate(el => el.click());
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

async function checkPromesasYPregunta(page, key, gist) {
  // Semana ISO de hoy en México.
  const d = new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' }) + 'T00:00Z');
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const semana = d.getUTCFullYear() + '-W' + String(Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0');
  const u = Date.now(), larga = 'Respuesta sintética larga. '.repeat(20).trim();
  gist.set('promesas.bin', await encryptFixture(key, { p: [
    ...['Escuchar antes de contestar', 'Planear una salida al mes', 'Promesa ya cumplida'].map((t, i) => ({ id: 'mia' + i, de: 'yo', t, a: u + i, u: u + i })),
    ...['Pensar antes de hablar', 'Avisar si llego tarde y contar con calma cómo estuvo todo el día'].map((t, i) => ({ id: 'suya' + i, de: 'ella', t, a: u + i, u: u + i })),
    { id: 'cumplida:mia2', ref: 'mia2', hecha: true, fh: u, a: u, u }] }));
  gist.set('profunda.bin', await encryptFixture(key, { r: [[semana, 'yo'], [semana, 'ella'], ['2025-W10', 'yo'], ['2025-W10', 'ella']]
    .map(([sem, w]) => ({ id: sem + ':' + w, w, sem, t: larga, a: u, u })) }));
  await page.evaluate(() => GOTO('promesa'));
  await page.waitForFunction(() => document.querySelectorAll('#promesa .romance-list h3').length === 2, { timeout: 40000 });
  assert.deepEqual(await page.$$eval('#promesa .romance-list h3', L => L.map(x => x.textContent.replace(/ (?:para|de) .*(?= \()/, ''))), ['Tus promesas (2)', 'Promesas (2)']);
  assert.equal(await page.$$eval('#promesa details[open]', L => L.length), 0);
  await new Promise(resolve => setTimeout(resolve, 500));
  await page.screenshot({ path: join(output, 'promesas.png') });
  const fila = '#promesa .romance-filas .romance-plegable';
  await page.$eval(fila + '>summary', el => el.click());
  assert.deepEqual(await page.$$eval(fila + '[open] button', L => L.map(b => b.textContent)), ['Cumplida', 'Editar', 'Borrar']);
  await page.$eval('#promesa', el => el.scrollIntoView());
  await new Promise(resolve => setTimeout(resolve, 700));
  await page.screenshot({ path: join(output, 'promesas-abierta.png') });
  await page.$$eval(fila + '[open] button', L => L[1].click());
  assert.equal(await page.$eval('#promesa form textarea', el => el.closest('details').open && el === document.activeElement && !!el.value), true);
  await page.$eval('#promesa form', form => { form.elements[0].value = 'Promesa corregida'; form.requestSubmit(); });
  await page.waitForFunction(() => /Promesa corregida/.test(document.querySelector('#promesa .romance-list').textContent));
  assert.equal(await page.$eval('#promesa form', form => form.closest('details').open), false);
  assert.ok(await page.$(fila + '[open]'), 'La promesa abierta sigue abierta al redibujar');
  await page.evaluate(() => GOTO('profunda'));
  await page.waitForFunction(() => document.querySelectorAll('#profunda .romance-previa').length === 4, { timeout: 40000 });
  const alto = () => page.$eval('#profundaBox', el => el.offsetHeight), cerrada = await alto();
  await new Promise(resolve => setTimeout(resolve, 500));
  await page.$eval('#profunda', el => el.scrollIntoView());
  await new Promise(resolve => setTimeout(resolve, 900));
  await page.screenshot({ path: join(output, 'pregunta-semanal.png') });
  await page.$eval('#profunda .romance-plegable>summary', el => el.click());
  assert.ok(await alto() > cerrada + 100);
  assert.equal(await page.$$eval('#profunda details[open]', L => L.length), 1);
  await page.screenshot({ path: join(output, 'pregunta-semanal-abierta.png') });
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

const envioAvisos = 'https://nuestrolugar.vercel.app/api/aviso';

const enDiciembre = () => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', month: 'numeric' }).format() === '12';

// Cambia solo la fecha que usa la página para sus temporadas; los relojes siguen normales.
async function fechaMexico(page, mes, dia, masAnios = 0) {
  await page.evaluate((mes, dia, masAnios) => {
    const proto = Intl.DateTimeFormat.prototype;
    window.partesReales ||= proto.formatToParts;
    proto.formatToParts = function (...args) {
      return window.partesReales.apply(this, args).map(p => p.type === 'month' ? { ...p, value: String(mes) }
        : p.type === 'day' ? { ...p, value: String(dia) }
        : p.type === 'year' ? { ...p, value: String(+p.value + masAnios) } : p);
    };
    // El recuerdo de ese día se abriría en una hoja encima de lo que se prueba.
    localStorage.setItem('recuerdo-dia', new Date().toLocaleDateString('sv-SE').replace(/^\d+/, y => +y + masAnios).slice(0, 5) + [mes, dia].map(n => String(n).padStart(2, '0')).join('-'));
    document.dispatchEvent(new Event('visibilitychange'));
  }, mes, dia, masAnios);
}

async function checkSorteos(page, key) {
  const titulo = 'Intercambio sintético de humo';
  const nombres = ['Participante Ámbar', 'Participante Cobre', 'Participante Jade', 'Participante Plata'];
  const peticiones = [];
  const vigilar = request => {
    const url = new URL(request.url());
    if (url.hostname === 'ntfy.sh' || url.href === envioAvisos ||
      (url.hostname === 'api.github.com' && url.pathname.startsWith('/gists')) ||
      url.hostname === 'gist.githubusercontent.com') {
      peticiones.push([request.url(), request.fetchPostData()]);
    }
  };
  page.on('request', vigilar);
  try {
    for (const [mes, dia, visible] of [[11, 30, false], [12, 1, true], [12, 31, true], [1, 1, false], [12, 15, true]]) {
      await fechaMexico(page, mes, dia);
      await page.evaluate(() => { GOTO('inicio'); GOTO('sorteos'); });
      assert.equal(await page.evaluate(() => TABNAV.cur()), visible ? 'juntos' : 'inicio', 'Temporada ' + mes + '/' + dia);
      assert.equal(await page.$eval('#sorteos', el => el.checkVisibility()), visible, 'Temporada ' + mes + '/' + dia);
    }
    await page.evaluate(() => { GOTO('sorteos'); localStorage.setItem('sorteos-privados', '{'); });
    await page.click('#sorteoPanel>summary');
    await page.waitForSelector('#sorteos form', { visible: true });
    await page.$eval('#sorteos form', (form, titulo, nombres) => {
      form.querySelector('#sorteoNombre').value = titulo;
      const input = form.querySelector('#sorteoPersona');
      const data = new DataTransfer();
      data.setData('text/plain', nombres.join(',\n'));
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
      input.value = ' participanteambar ';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      input.value = '';
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'sorteos-privados') throw new DOMException('Cuota sintética', 'QuotaExceededError');
        return set.call(this, k, v);
      };
      try { form.requestSubmit(); } finally { Storage.prototype.setItem = set; }
    }, titulo, nombres);
    assert.equal(await page.$('#sorteoNuevo [data-envio]'), null);
    assert.equal(await page.$eval('#sorteoNombre', input => input.value), titulo);
    assert.deepEqual(await page.$$eval('.sorteos-nombres li span', items => items.map(el => el.textContent)), nombres);
    await page.$eval('#sorteos form', form => form.requestSubmit());
    assert.equal(await page.$$eval('#sorteoNuevo [data-envio]', bs => bs.length), 4);
    const mensajes = await page.evaluate(() => {
      const anterior = window.AndroidApp, mensajes = [];
      window.AndroidApp = { shareText(text) { mensajes.push(text); return true; } };
      try { document.querySelectorAll('#sorteoNuevo [data-envio]').forEach(b => b.click()); }
      finally { window.AndroidApp = anterior; }
      return mensajes;
    });
    assert.equal(mensajes.length, 4);
    const resultados = mensajes.map((mensaje, i) => {
      assert.ok(mensaje.startsWith('Hola, ' + nombres[i] + '. Gira la ruleta para saber a quién le regalas en ' + titulo + '.'));
      const url = new URL(mensaje.split(' ').at(-1));
      assert.equal(url.origin + url.pathname + url.search, 'https://nuestrolugar.vercel.app/sorteo.html');
      const x = JSON.parse(Buffer.from(url.hash.slice(1), 'base64url').toString());
      assert.deepEqual(Object.keys(x), ['v', 'i', 's', 'p', 'o', 'r']);
      assert.equal(x.v, 1); assert.equal(x.s, titulo); assert.equal(x.p, nombres[i]);
      assert.deepEqual([...x.o].sort(), nombres.filter(p => p !== x.p).sort());
      assert.notEqual(x.o[x.r], x.p);
      return { id: x.i, destino: x.o[x.r] };
    });
    assert.equal(new Set(resultados.map(x => x.id)).size, 4);
    assert.deepEqual(resultados.map(x => x.destino).sort(), [...nombres].sort());
    assert.deepEqual(await page.$$eval('#sorteoNuevo [data-envio]', bs => bs.map(b => b.textContent)), Array(4).fill('Enviado'));
    await page.$eval('#sorteoHistorial summary', el => el.click());
    const ver = await page.waitForSelector('#sorteoHistorial button::-p-text(Ver quién le tocó a quién)');
    assert.match(await page.$eval('#sorteoHistorial', el => el.textContent), /Aquí verás también a quién le tocaste/);
    assert.doesNotMatch(await page.$eval('#sorteos', el => el.textContent), /→/);
    await ver.evaluate(el => el.click());
    assert.match(await page.$eval('#sorteoHistorial', el => el.textContent), /Participante Ámbar → Participante/);
    await page.evaluate(() => document.body.classList.add('locked'));
    await page.waitForSelector('#sorteoHistorial details', { hidden: true });
    assert.doesNotMatch(await page.$eval('#sorteos', el => el.textContent), /→|Participante/);
    await page.evaluate(() => document.body.classList.remove('locked'));
    await page.waitForSelector('#sorteoHistorial details:not([open])');
    const respaldo = await page.evaluate(async () => (await makeBackup(CUR.kanban)).out);
    const antes = await page.evaluate(() => localStorage.getItem('sorteos-privados'));
    assert.equal(JSON.parse(antes).length, 1);
    await page.evaluate(() => {
      const keys = ['yo-soy', 'gh-token'];
      window.previoSorteos = keys.map(k => [k, localStorage.getItem(k)]);
      keys.forEach(k => localStorage.removeItem(k));
      window.dispatchEvent(new Event('viewerchange'));
      GOTO('sorteos');
    });
    assert.equal(await page.$('#sorteos'), null);
    assert.equal(await page.evaluate(() => TABNAV.cur()), 'inicio');
    await page.evaluate(() => {
      for (const [k, v] of window.previoSorteos) if (v !== null) localStorage.setItem(k, v);
      window.dispatchEvent(new Event('viewerchange'));
      GOTO('sorteos');
    });
    await page.waitForSelector('#sorteoHistorial details:not([open])');
    assert.equal(await page.evaluate(() => localStorage.getItem('sorteos-privados')), antes);
    await page.$eval('#sorteoHistorial summary', el => el.click());
    const copia = await page.evaluate(async () => {
      const anterior = window.AndroidApp;
      let lista;
      const guardada = new Promise(resolve => { lista = resolve; });
      window.AndroidApp = { saveFile(nombre, texto) { lista({ nombre, texto }); return 'Descargas'; } };
      try {
        [...document.querySelectorAll('.sorteos-copia button')].find(b => b.textContent === 'Guardar copia').click();
        return await guardada;
      } finally { window.AndroidApp = anterior; }
    });
    assert.match(copia.nombre, /^intercambio-\d{4}-12-15\.json$/);
    for (const valor of [titulo, ...nombres]) assert.ok(!copia.texto.includes(valor), 'La copia lleva datos sin cifrar');
    assert.deepEqual(JSON.parse(await decrypt(key, JSON.parse(copia.texto).datos)), JSON.parse(antes));
    const borrar = await page.waitForSelector('#sorteoHistorial button::-p-text(Borrar)');
    await borrar.evaluate(el => el.click());
    assert.match(await page.$eval('dialog.confirm-action[open]', el => el.textContent), /Puedes recuperarlo si guardaste una copia/);
    await page.$eval('dialog.confirm-action[open] .btn:not(.alt)', el => el.click());
    await page.waitForSelector('#sorteoHistorial details', { hidden: true });
    assert.equal(await page.evaluate(() => localStorage.getItem('sorteos-privados')), '[]');
    const recuperar = texto => page.$eval('.sorteos-copia input[type=file]', (input, texto) => {
      const data = new DataTransfer();
      data.items.add(new File([texto], 'copia.json', { type: 'application/json' }));
      input.files = data.files;
      input.dispatchEvent(new Event('change'));
    }, texto);
    const ajena = JSON.parse(copia.texto);
    ajena.datos = ajena.datos.slice(0, 40) + (ajena.datos[40] === 'A' ? 'B' : 'A') + ajena.datos.slice(41);
    await recuperar(JSON.stringify(ajena));
    await page.waitForFunction(() => /No se pudo abrir la copia/.test(document.body.textContent));
    assert.equal(await page.evaluate(() => localStorage.getItem('sorteos-privados')), '[]');
    await recuperar(copia.texto);
    await page.waitForSelector('#sorteoHistorial details');
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('sorteos-privados'))), JSON.parse(antes));
    await recuperar(copia.texto);
    await page.waitForFunction(() => /Se recuperaron 0 sorteos/.test(document.body.textContent));
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('sorteos-privados'))).length, 1);
    const carga = [respaldo];
    for (const [url, post] of peticiones) {
      carga.push(url, new URL(url).searchParams.toString());
      const body = await post;
      if (!body) continue;
      carga.push(body);
      let json;
      try { json = JSON.parse(body); } catch { continue; }
      const cifrados = Object.values(json.files || {}).map(f => f?.content);
      if (json.message?.startsWith('nl1:')) cifrados.push(json.message.slice(4));
      for (const cifrado of cifrados.filter(Boolean)) {
        carga.push(await decrypt(key, cifrado).catch(() => ''));
      }
    }
    for (const valor of [titulo, ...nombres, 'sorteos-privados']) {
      assert.ok(carga.every(s => !s.includes(valor)), 'Salieron datos del sorteo en red o en el respaldo');
    }
  } finally {
    page.off('request', vigilar);
  }
}

// Una carta cualquiera puede ser especial: se elige color y animación al escribirla o al editarla.
async function checkCartaEspecial(page) {
  const zona = '#configDuo [data-duo-editor="abrela"]';
  const guardada = () => page.evaluate(() => JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.w === 'sea especial de prueba'));
  const abierta = si => page.waitForFunction(si => document.getElementById('cartaFiesta').open === si, {}, si);
  await page.evaluate(() => DUO_GO('abrela', 'b'));
  const nueva = '#cartaNueva form';
  const escribir = () => page.$eval(zona, el => [...el.querySelectorAll('.pj-open')].find(b => b.textContent === 'Escribir una carta').click());
  const ventana = si => page.waitForFunction(si => document.getElementById('cartaNueva').open === si && (history.state?.nuestroLugar?.route.overlay === 'cartaNueva') === si, {}, si);
  await page.waitForSelector(zona + ' .pj-open');
  await escribir();
  await ventana(true);
  await new Promise(resolve => setTimeout(resolve, 400));
  await page.screenshot({ path: join(output, 'carta-nueva-ventana.png') });
  const pie = () => page.$eval('#cartaNueva', d => { const r = d.querySelector('.ventana-pie .btn').getBoundingClientRect(), v = d.getBoundingClientRect(); return r.top >= v.top && r.bottom <= v.bottom; });
  assert.equal(await page.$eval('#cartaNueva .carta-opciones', el => el.open), false);
  assert.equal(await pie(), true, 'Guardar se ve con las opciones cerradas');
  await page.$eval('#cartaNueva .carta-opciones summary', el => el.click());
  assert.equal(await pie(), true, 'Guardar se ve con las opciones abiertas');
  await page.$eval(nueva, form => { form.elements.w.value = 'borrador'; form.requestSubmit(); });
  assert.equal(await page.$eval('#cartaNueva', el => el.open), true, 'Sin texto no se guarda ni se cierra');
  await page.evaluate(() => history.back());
  await ventana(false);
  await escribir();
  await ventana(true);
  assert.equal(await page.$eval(nueva + ' [name=w]', el => el.value), 'borrador', 'Lo escrito se conserva');
  assert.equal(await page.$eval(nueva + ' [name=anim]', el => el.hidden), true);
  await page.$eval(nueva, form => { form.elements.w.value = 'sea especial de prueba'; form.elements.t.value = 'Texto sintético especial.'; });
  await page.select(nueva + ' [name=color]', 'verde');
  await page.select(nueva + ' [name=anim]', 'corazones');
  await new Promise(resolve => setTimeout(resolve, 300));
  await page.$eval(nueva + ' .carta-esp', el => el.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: join(output, 'carta-especial-formulario.png') });
  await page.$eval(nueva + ' .when.fc-verde', el => el.click());
  await abierta(true);
  await new Promise(resolve => setTimeout(resolve, 900));
  await page.screenshot({ path: join(output, 'carta-especial-corazones.png') });
  await page.$eval('.fiesta-abrir', el => el.click());
  await page.waitForFunction(() => /Texto sintético especial/.test(document.querySelector('.fiesta-carta')?.textContent));
  assert.match(await page.$eval('.fiesta-carta .sign', el => el.textContent), /Jon/);
  await page.$eval('.fiesta-x', el => el.click());
  await abierta(false);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(await guardada(), undefined, 'La muestra no guarda nada');
  assert.equal(await page.$eval(nueva + ' [name=w]', el => el.value), 'sea especial de prueba');
  await page.$eval(nueva, form => form.requestSubmit());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('parajon-cache')).some(x => x.w === 'sea especial de prueba'));
  await ventana(false);
  assert.deepEqual((await guardada()).esp, { c: 'verde', a: 'corazones' });
  await page.evaluate(zona => [...document.querySelectorAll(zona + ' .pj-l .ds-i')].find(r => /especial de prueba/.test(r.textContent)).querySelector('.ed').click(), zona);
  const ed = '#cartaEditar[open] form.pj-ed';
  await page.waitForSelector(ed);
  assert.equal(await page.$(zona + ' form'), null, 'Nada se edita dentro de la página');
  await new Promise(resolve => setTimeout(resolve, 400));
  await page.screenshot({ path: join(output, 'carta-editar-ventana.png') });
  await page.$eval(ed, form => { form.elements.t.value = 'Texto sin guardar.'; });
  const editar = () => page.evaluate(zona => [...document.querySelectorAll(zona + ' .pj-l .ds-i')].find(r => /especial de prueba/.test(r.textContent)).querySelector('.ed').click(), zona);
  const editando = si => page.waitForFunction(si => document.getElementById('cartaEditar').open === si && (history.state?.nuestroLugar?.route.overlay === 'cartaEditar') === si, {}, si);
  await page.evaluate(() => history.back());
  await editando(false);
  await editar();
  await editando(true);
  assert.equal(await page.$eval(ed + ' [name=t]', el => el.value), 'Texto sin guardar.');
  await page.$eval(ed + ' .pj-ed-c', el => el.click());
  await editando(false);
  await editar();
  await editando(true);
  assert.equal(await page.$eval(ed + ' [name=t]', el => el.value), 'Texto sintético especial.', 'Cancelar descarta');
  assert.equal(await page.$eval(ed + ' [name=color]', el => el.value), 'verde');
  await page.select(ed + ' [name=color]', 'morado');
  await page.select(ed + ' [name=anim]', 'fuegos');
  await page.$eval(ed + ' .when.fc-morado.con-luces', el => el.click());
  await page.$eval('.fiesta-abrir', el => el.click());
  await new Promise(resolve => setTimeout(resolve, 3700));
  await page.screenshot({ path: join(output, 'carta-especial-fuegos.png') });
  await page.$eval('.fiesta-x', el => el.click());
  await abierta(false);
  await page.$eval(ed, form => form.requestSubmit());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.w === 'sea especial de prueba').esp?.a === 'fuegos');
  await editando(false);
  assert.equal((await guardada()).esp.c, 'morado');
}

// Las fotos de una carta se suben cifradas antes de guardarla y quien la recibe las ve al abrirla.
async function checkNotas(page, key, gist) {
  const remoto = async archivo => JSON.parse(await decrypt(key, gist.get(archivo)));
  const espera = async (archivo, campo, listo) => {
    for (let i = 0; i < 60; i++) {
      if (gist.has(archivo)) { const L = (await remoto(archivo))[campo]; if (listo(L)) return L; }
      await new Promise(r => setTimeout(r, 150));
    }
    assert.fail('No llegó a ' + archivo);
  };
  const escribir = (selector, valor) => page.$eval(selector, (el, v) => {
    el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.form.requestSubmit();
  }, valor);
  const llega = async (archivo, datos) => {
    gist.set(archivo, await encryptFixture(key, datos));
    await page.evaluate(async archivo => { await window.__GG.pull(archivo, true); document.dispatchEvent(new Event('visibilitychange')); }, archivo);
  };
  await page.evaluate(() => {
    GOTO('planes');
    const i = document.getElementById('kbIn'); i.value = 'Valle sintético'; i.form.requestSubmit();
  });
  const abrir = () => page.evaluate(() => [...document.querySelectorAll('#kbP .kb-card')].find(c => /Valle sintético/.test(c.textContent)).querySelector('.kb-abrir').click());
  await abrir();
  const hoja = '#planDetalle[open]';
  await page.waitForSelector(hoja);
  for (const t of ['Carbón', 'Juegos de mesa', 'Bocina']) await escribir(hoja + ' .kb-add input', t);
  await page.evaluate(s => document.querySelector(s).click(), hoja + ' .li-i input');
  const nueva = hoja + ' section:last-child > .nota-form textarea';
  for (const t of ['Ya aparté la cabaña.\nHay que llegar antes de las 3.', 'La carretera se pone pesada el viernes, así que mejor salimos temprano y desayunamos en el camino.']) await escribir(nueva, t);
  let L = await espera('plan-notas.bin', 'd', d => d.length === 5 && d.some(x => x.ok));
  // Lo que agrega el otro aparece con la ventana abierta y no borra lo que se está escribiendo.
  await page.$eval(nueva, el => { el.value = 'A medio escribir'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const plan = L[0].p, ahora = Date.now();
  await llega('plan-notas.bin', { d: [...L, { id: 'nota-otro', p: plan, k: 'n', t: 'Yo llevo las cobijas.', w: 'ella', a: ahora + 1, u: ahora + 1 }] });
  await page.waitForFunction(s => /cobijas/.test(document.querySelector(s).textContent), {}, hoja + ' .plan-notas');
  assert.equal(await page.$eval(nueva, el => el.value), 'A medio escribir');
  assert.match(await page.$eval(hoja + ' .plan-nota', n => n.textContent), /cobijas/, 'La nota más nueva va primero');
  assert.equal(await page.$eval(hoja, d => d.scrollWidth <= d.clientWidth), true);
  await page.screenshot({ path: join(output, 'plan-detalle.png') });
  await page.$eval(hoja, d => { d.scrollTop = d.scrollHeight; });
  await page.screenshot({ path: join(output, 'plan-detalle-notas.png') });
  // Si el otro cambia la misma nota mientras se corrige, quedan las dos.
  await page.$eval(hoja + ' .plan-nota footer button', b => b.click());
  L = (await remoto('plan-notas.bin')).d;
  await llega('plan-notas.bin', { d: L.map(x => x.id === 'nota-otro' ? { ...x, t: 'Yo llevo cobijas y almohadas.', u: Date.now() + 5 } : x) });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('plan-notas-cache')).some(x => /almohadas/.test(x.t)));
  await escribir(hoja + ' .plan-nota textarea', 'Yo llevo las cobijas y el café.');
  L = await espera('plan-notas.bin', 'd', d => d.some(x => /café/.test(x.t)));
  assert.ok(L.some(x => x.id === 'nota-otro' && /almohadas/.test(x.t)));
  await page.$eval(hoja + ' > .carta-x', b => b.click());
  await page.waitForFunction(() => !document.getElementById('planDetalle'));
  assert.match(await page.$eval('#kbP', p => p.textContent), /1 de 3 listos · 4 notas/);
  // El borrador sigue ahí al volver a abrir.
  await abrir();
  await page.waitForSelector(hoja);
  assert.equal(await page.$eval(nueva, el => el.value), 'A medio escribir');
  await page.$eval(hoja + ' > .carta-x', b => b.click());
  await page.waitForFunction(() => !document.getElementById('planDetalle'));
  await page.screenshot({ path: join(output, 'plan-tarjeta.png') });

  await page.evaluate(() => GOTO('apuntes'));
  for (const [ti, t] of [['Canciones para el camino', 'Hacer una lista larga'], ['', 'Me encantó la cena de hoy.'], ['Películas', 'La de terror\nLa de Pixar\nLa que vimos en el avión']]) {
    await page.$eval('#apunteNuevo', b => b.click());
    await page.waitForSelector('#apunteEditor[open]');
    await page.$eval('#apunteEditor input', (el, v) => { el.value = v; }, ti);
    if (ti === 'Películas') {
      await page.$eval('#apunteEditor textarea', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, t);
      await page.screenshot({ path: join(output, 'apunte-editor.png') });
    }
    await escribir('#apunteEditor textarea', t);
    await page.waitForFunction(() => !document.getElementById('apunteEditor'));
  }
  await espera('apuntes.bin', 'n', n => n.length === 3);
  await page.waitForFunction(() => document.querySelectorAll('.apunte').length === 3 && localStorage.getItem('apuntes-cache')?.startsWith('nl1:'));
  await page.screenshot({ path: join(output, 'apuntes.png') });
  // Tocar una nota la abre para corregirla o borrarla para los dos.
  await page.$eval('.apunte', b => b.click());
  await page.waitForSelector('#apunteEditor[open]');
  await page.$eval('#apunteEditor .btn.alt', b => b.click());
  await page.$eval('.confirm-action[open] .btn:not(.alt)', b => b.click());
  await espera('apuntes.bin', 'n', n => n.filter(x => x.x).length === 1);
  await page.waitForFunction(() => document.querySelectorAll('.apunte').length === 2 && !document.getElementById('apunteEditor'));
}
async function checkFotosCarta(page, key, gist) {
  const zona = '#configDuo [data-duo-editor="abrela"]', nueva = '#cartaNueva form', w = 'quieras ver fotos';
  const rutas = await Promise.all([['#5b7fb0', 1200, 800], ['#a0567a', 700, 1000]].map(async ([color, an, al], i) => {
    const ruta = join(output, `foto-carta-${i}.png`);
    await writeFile(ruta, Buffer.from(await page.evaluate((color, an, al) => {
      const c = document.createElement('canvas'); c.width = an; c.height = al;
      const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, an, al);
      return c.toDataURL('image/png').split(',')[1];
    }, color, an, al), 'base64'));
    return ruta;
  }));
  const carta = () => page.evaluate(w => JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.w === w), w);
  const boton = texto => page.evaluate((zona, texto) => [...document.querySelectorAll(zona + ' button')].find(b => b.textContent.startsWith(texto)).click(), zona, texto);
  const minis = (form, n) => page.waitForFunction((form, n) => {
    const fotos = [...document.querySelectorAll(form + ' .carta-fotos-tira img')];
    return fotos.length === n && fotos.every(i => i.naturalWidth);
  }, {}, form, n);
  await page.evaluate(() => DUO_GO('abrela', 'b'));
  await page.waitForSelector(zona + ' .pj-open');
  await boton('Escribir una carta');
  await page.waitForSelector('#cartaNueva[open]');
  await (await page.$(nueva + ' .carta-fotos-archivo')).uploadFile(rutas[1]);
  await minis(nueva, 1);
  // Solo cabe una: elegir otra la cambia.
  await (await page.$(nueva + ' .carta-fotos-archivo')).uploadFile(rutas[0]);
  await page.waitForFunction(s => document.querySelector(s)?.naturalWidth > document.querySelector(s)?.naturalHeight, {}, nueva + ' .carta-fotos-tira img');
  await minis(nueva, 1);
  await page.$eval(nueva, (form, w) => { form.elements.w.value = w; form.elements.t.value = 'Texto sintético con fotos.'; }, w);
  await page.$eval(nueva + ' .carta-fotos', el => el.scrollIntoView({ block: 'center' }));
  await new Promise(resolve => setTimeout(resolve, 400));
  await page.screenshot({ path: join(output, 'carta-fotos-escribir.png') });
  // Sin conexión no se guarda a medias ni se pierde lo escrito.
  await page.evaluate(() => {
    const real = window.fetch;
    window.fetch = (url, o) => o?.method === 'POST' && String(url).endsWith('/gists') ? (window.fetch = real, Promise.reject(new TypeError('sin red'))) : real(url, o);
  });
  await page.$eval(nueva, form => form.requestSubmit());
  await page.waitForFunction(() => /No se pudo subir la foto/.test(document.body.textContent));
  assert.equal(await carta(), undefined);
  assert.equal(await page.$eval(nueva + ' [name=t]', el => el.value), 'Texto sintético con fotos.');
  await page.$eval(nueva, form => form.requestSubmit());
  await page.waitForFunction(w => JSON.parse(localStorage.getItem('parajon-cache')).some(x => x.w === w), {}, w);
  await page.waitForFunction(() => !document.getElementById('cartaNueva').open);
  const guardada = await carta();
  assert.equal(guardada.fotos.length, 1);
  assert.equal(await page.$$eval(nueva + ' .carta-fotos-tira img', x => x.length), 0, 'La siguiente carta empieza sin fotos');
  for (let i = 0, listo = false; !listo; i++) {
    const { p } = JSON.parse(await decrypt(key, gist.get('parajon.bin')));
    listo = p.find(x => x.w === w)?.fotos?.length === 1;
    assert.ok(listo || i < 80, 'La carta con fotos no se compartió');
    if (!listo) await new Promise(resolve => setTimeout(resolve, 100));
  }
  // Como la ve quien la recibe.
  await boton('Ver como lo ve');
  await page.waitForSelector(zona + ' .when');
  await page.evaluate((zona) => [...document.querySelectorAll(zona + ' .when')].find(b => /ver fotos/.test(b.textContent)).click(), zona);
  await page.waitForFunction(() => { const f = [...document.querySelectorAll('#cartaVentana[open] .carta-foto img')]; return f.length === 1 && f[0].naturalWidth; });
  assert.ok(await page.$eval('#cartaVentana .paper', p => p.children[1].matches('.carta-foto')), 'La foto va arriba del texto');
  await new Promise(resolve => setTimeout(resolve, 400));
  await page.screenshot({ path: join(output, 'carta-fotos-abierta.png') });
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => !document.getElementById('cartaVentana').open);
  await boton('Editar');
  // Al editar se puede quitar.
  await page.evaluate(zona => [...document.querySelectorAll(zona + ' .pj-l .ds-i')].find(r => /ver fotos/.test(r.textContent)).querySelector('.ed').click(), zona);
  const ed = '#cartaEditar[open] form.pj-ed';
  await page.waitForSelector(ed);
  await minis(ed, 1);
  await page.$eval(ed + ' .carta-foto-quitar', b => b.click());
  await minis(ed, 0);
  await page.$eval(ed, form => form.requestSubmit());
  await page.waitForFunction(w => JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.w === w).fotos.length === 0, {}, w);
}

async function checkBoletoPeli(page) {
  await page.evaluate(() => GOTO('pelis'));
  for (const t of ['Función uno', 'Función dos']) {
    await page.evaluate(t => { document.getElementById('plIn').value = t; document.getElementById('plForm').requestSubmit(); }, t);
  }
  await page.waitForSelector('.peli-al-azar', { visible: true });
  await page.$eval('.peli-al-azar', el => el.click()); // sin depender del desplazamiento suave
  const salio = () => page.waitForFunction(() => document.querySelector('#boleto-peli .boleto-resultado')?.textContent).then(x => x.jsonValue());
  const primera = await salio();
  await new Promise(resolve => setTimeout(resolve, 300));
  await page.screenshot({ path: join(output, 'jon-boleto.png') });
  await page.click('#boleto-peli button::-p-text(Otra)');
  await page.waitForFunction(p => { const t = document.querySelector('.boleto-resultado').textContent; return t && t !== p; }, {}, primera);
  await page.click('#boleto-peli .carta-x');
  await page.waitForSelector('#boleto-peli', { hidden: true });
}

async function checkSharedPlans(page, key, gist, pareja) {
  const notices = [];
  const onRequest = request => {
    if (request.method() === 'POST' && request.url() === envioAvisos) {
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
    response.url() === envioAvisos && response.request().method() === 'POST'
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
    // Identificarse como Jon sin la app de Jon ni su token no puede exportar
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
    const pick = (group, value) => page.$eval(`#${group} [data-v="${value}"]`, opcion => {
      if (opcion.tagName === 'BUTTON') return opcion.click();
      opcion.parentElement.value = opcion.value; opcion.parentElement.dispatchEvent(new Event('change'));
    });
    const formula = '=HIPERVINCULO("https://ejemplo.invalid","Abrir")';
    await page.evaluate(() => {
      window.cobrosHumo = [];
      new MutationObserver(mutations => {
        for (const mutation of mutations) for (const node of mutation.addedNodes) {
          if (node.classList?.contains('zb-toast') && / se cobra /.test(node.textContent)) {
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
    const monthlyNotice = `${monthlyService} se cobra en 2 días: $219.50 · le toca a ${pareja.yo}`;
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
    const pruebaAntes = `La prueba de ${trialService} termina en 2 días: cancélala o se cobra $40.00`;
    const pruebaHoy = `La prueba de ${trialService} termina hoy: cancélala o se cobra $40.00`;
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
    assert.deepEqual(await page.$$eval('#bebe-apellidos option', botones => botones.map(b => b.textContent)),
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
    assert.match(await page.$eval('#bebes .bebe-nm', node => node.textContent), /♥ A los dos/);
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
    if (request.method() === 'POST' && url.href === envioAvisos) notices.push(request);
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
    await page.waitForSelector('#cartasImportar[open]');
    await new Promise(resolve => setTimeout(resolve, 400));
    await page.screenshot({ path: join(output, 'cartas-importar-ventana.png') });
    const input = '#cartasImportar .pj-import textarea';
    const review = '#cartasImportar .pj-import button[type="submit"]';
    const confirm = 'dialog.confirm-action[aria-label="Importar"][open]';
    const paste = value => page.$eval(input, (textarea, text) => { textarea.value = text; }, value);

    await paste('[abrela prueba]\n' + 'x'.repeat(15001));
    await page.$eval(review, button => button.click());
    assert.match(await page.$eval('.pj-import [role="status"]', status => status.textContent), /15000 caracteres/);
    await paste('[abrela necesites una pausa]\nUna carta\n[abrela NECESITES UNA PAUSA]\nOtra');
    await page.$eval(review, button => button.click());
    assert.match(await page.$eval('.pj-import [role="status"]', status => status.textContent), /ya incluiste/);
    assert.equal(await page.$(confirm), null);

    await paste([
      '[abrela 💧ESTÉS SIN ENERGÍA]\nTexto que ya existía.\n  ---  \nVersión agregada.',
      '[abrela necesites una pausa]\nTexto de pausa.\n---\nPrimera variante.\n---\nSegunda variante.',
      '[vales]\n☕ Bebida de prueba | Detalle de prueba\nPase de prueba',
    ].join('\r\n\r\n'));
    await page.$eval(review, button => button.click());
    const dialog = await page.waitForSelector(confirm, { visible: true });
    assert.deepEqual(await dialog.$$eval('p', lines => lines.map(line => line.textContent)), [
      'Ábrela cuando… · 1 nuevas, 1 actualizadas',
      'Vales · 2 nuevos',
    ]);
    await dialog.$eval('button::-p-text(Cancelar)', button => button.click());
    await page.waitForSelector(confirm, { hidden: true });
    assert.equal(gist.get('parajon.bin'), initial);
    assert.equal(notices.length, 0);

    await page.$eval(review, button => button.click());
    const again = await page.waitForSelector(confirm, { visible: true });
    await again.$eval('button.btn:not(.alt)', button => button.click());
    await page.waitForFunction(() => !document.getElementById('cartasImportar').open);
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 });
    const letterWrites = (await Promise.all(writes))
      .filter(body => Object.hasOwn(JSON.parse(body).files, 'parajon.bin'));
    assert.equal(letterWrites.length, 1, 'La importación debe guardar parajon.bin una sola vez');
    assert.equal(notices.length, 1, 'El lote debe mandar un solo aviso cuando está habilitado');

    const { p } = JSON.parse(await decrypt(key, gist.get('parajon.bin')));
    const fields = records => records.map(({ k, m, h, w, t, v, o }) => ({ k, m, h, w, t, v, o }));
    const { p: antes } = JSON.parse(await decrypt(key, initial));
    const opened = antes.find(x => x.id === 'cuando-existente').o;
    assert.deepEqual(fields(p.filter(x => x.para === 'ella' && !x.x && x.k === 'carta')), fields([
      { k: 'carta', w: 'estés sin energía', t: 'Texto que ya existía.', v: ['Versión agregada.'], o: opened },
      { k: 'carta', w: 'necesites una pausa', t: 'Texto de pausa.', v: ['Primera variante.', 'Segunda variante.'] },
    ]));
    assert.equal(p.find(x => x.id === 'para-jon')?.t, 'Texto de otro destinatario.');
    assert.deepEqual(p.filter(x => !['carta', 'vale'].includes(x.k)), antes.filter(x => x.k !== 'carta'));
    const paraAle = k => p.filter(x => x.para === 'ella' && !x.x && x.k === k);
    assert.deepEqual(paraAle('vale').map(({ id, a, u, para, ...vale }) => vale), [
      { k: 'vale', t: 'Bebida de prueba', d: 'Detalle de prueba', e: '☕' },
      { k: 'vale', t: 'Pase de prueba', d: '', e: '🎟️' },
    ]);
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

  // El dato para Vercel lleva la huella de los cuatro canales, nunca sus nombres.
  const canal = await page.evaluate(async () => {
    const boton = [...document.querySelectorAll('button')].find(b => b.textContent === 'Copiar dato para Vercel');
    const jon = document.querySelector('input[placeholder="Toca «Generar nombre secreto»"]'), antes = jon.value;
    const poner = v => { jon.value = v; jon.dispatchEvent(new Event('input')); };
    poner('canal-de-prueba'); boton.click();
    const campo = document.querySelector('[aria-label="Dato para AVISO_CANALES"]');
    for (let i = 0; i < 40 && !campo.value; i++) await new Promise(r => setTimeout(r, 50));
    poner(antes);
    return campo.value;
  });
  assert.match(canal, /^([0-9a-f]{64},){3}[0-9a-f]{64}$/);
  assert.equal(canal.split(',')[0], createHash('sha256').update('canal-de-prueba').digest('hex'));
  return { preguntas, comida };
}

// Sesión única con PIN y MFA, y «Mi día» privado: dos celulares de Ale y uno de Jon con el mismo gist.
async function checkSesion(browser, origin, key) {
  process.env.MFA_SECRETO = randomBytes(32).toString('hex');
  const gists = new Map([['gmain', new Map()]]), files = gists.get('gmain'), errors = new Set(), contexts = [], avisos = [];
  const celular = async (modelo, jon = false, nuevo = true, abierto = null) => {
    const context = abierto || await browser.createBrowserContext();
    if (!abierto) contexts.push(context);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.add(modelo + ': ' + e.message));
    page.on('request', r => { if (r.url() === envioAvisos && r.method() === 'POST') avisos.push(JSON.parse(r.postData())); });
    await page.emulateTimezone(timeZone);
    await page.setBypassServiceWorker(true);
    await page.setUserAgent(`Mozilla/5.0 (Linux; Android 14; ${modelo} Build/UP1A; wv) Chrome/130 Mobile`);
    await page.setViewport({ width: 360, height: 760, isMobile: true, hasTouch: true });
    await installMocks(page, origin, false, errors, gists);
    await page.evaluateOnNewDocument((esJon, falta) => {
      localStorage.setItem('novedades-v', '4');
      if (esJon) localStorage.setItem('yo-soy', 'yo');
      const nativo = () => JSON.parse(localStorage.getItem('nativo-prueba') || JSON.stringify({ falta }));
      window.AndroidApp = {
        appVersion: () => 90, setTopic() {}, setEdge() {}, statusInset: () => 0,
        privGet: () => JSON.stringify(nativo()),
        privSet(j) { localStorage.setItem('nativo-prueba', JSON.stringify({ ...JSON.parse(j), falta: false })); return true; },
        privClear() { localStorage.setItem('nativo-prueba', '{"falta":true}'); },
        hasBio: () => !!localStorage.getItem('modo-prueba'), bioOk: () => true, pedirEntrada: () => true,
        entrada: () => localStorage.getItem('modo-prueba'), bio() { window.pidioHuella = true; },
        setRecordatorios(j) { window.recordatorios = JSON.parse(j); return true; },
        ejemploRecordatorio() { window.ejemplo = true; return true; },
        escuchar() { window.microfono = (window.microfono || 0) + 1; return true; },
      };
    }, jon, nuevo);
    // La ventana del widget comparte los datos del celular con la app abierta.
    if (abierto) await page.evaluateOnNewDocument(() => {
      window.flota = [];
      Object.assign(AndroidApp, {
        flotante: () => true, flotaFin(t) { flota.push('fin:' + t); }, flotaApp() { flota.push('app'); },
        oir() { flota.push('oir'); return true; }, oirFin() {},
      });
    });
    await page.goto(origin + '/index.html#k=' + key, { waitUntil: 'domcontentloaded' });
    return page;
  };
  const escribir = async (page, valores) => {
    for (const [id, v] of Object.entries(valores)) {
      await page.waitForSelector('#' + id, { visible: true });
      await page.$eval('#' + id, e => { e.value = ''; });
      await page.type('#' + id, v);
    }
    // El último campo envía solo al completar los 6 números.
  };
  const mensaje = (page, re) => page.waitForFunction(s => new RegExp(s).test(document.querySelector('#lock .ses-msg')?.textContent), {}, re.source);
  const titulo = (page, t) => page.waitForFunction(x => document.querySelector('#lock .ses h2')?.textContent === x, {}, t);
  const configurar = async (page, pin, recargar) => {
    await titulo(page, 'Configura tu PIN');
    await escribir(page, { sesNuevo: '123456', sesRepite: '123456' });
    await mensaje(page, /fácil de adivinar/);
    await escribir(page, { sesNuevo: pin, sesRepite: pin });
    await titulo(page, 'Conecta tu app autenticadora');
    const secreto = (await page.$eval('.ses-clave', e => e.textContent)).replace(/ /g, '');
    await page.screenshot({ path: join(output, 'sesion-mfa.png') });
    if (recargar) {
      // Volver después de instalar la app autenticadora recarga la página: la clave debe ser la misma.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await titulo(page, 'Configura tu PIN');
      await escribir(page, { sesNuevo: pin, sesRepite: pin });
      await titulo(page, 'Conecta tu app autenticadora');
      assert.equal((await page.$eval('.ses-clave', e => e.textContent)).replace(/ /g, ''), secreto);
    }
    await escribir(page, { sesMfa: codigo(secreto) });
    await unlock(page, false);
    assert.equal(await page.evaluate(() => localStorage.getItem('mfa-alta')), null);
    return secreto;
  };
  const compartido = async nombre => JSON.parse(await decrypt(key, files.get(nombre)));
  const esperar = async f => { for (let i = 0; i < 80; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error('No llegó: ' + f); };
  try {
    // Si el servidor no responde, quien ya usaba la app entra igual y lo configura después.
    const secretoServidor = process.env.MFA_SECRETO;
    delete process.env.MFA_SECRETO;
    const antes = await celular('Celular Cero', false, false);
    await titulo(antes, 'Configura tu PIN');
    await escribir(antes, { sesNuevo: '482913', sesRepite: '482913' });
    await unlock(antes, false);
    assert.equal(await antes.evaluate(() => PRIVADO.disponible()), false);
    process.env.MFA_SECRETO = secretoServidor;
    const uno = await celular('Celular Uno');
    await titulo(uno, 'Configura tu PIN');
    await uno.screenshot({ path: join(output, 'sesion-pin.png') });
    assert.equal(await uno.evaluate(() => document.body.classList.contains('locked') && PRIVADO.disponible()), false);
    const secreto = await configurar(uno, '482913', true);
    const privado = 'Texto privado sintético';
    await uno.evaluate(t => {
      PRIVADO.put({ k: 'nota', t, b: t });
      const f = new Date(Date.now() + 864e5);
      PRIVADO.put({ k: 'rec', t: 'Recordatorio sintético', f: f.toLocaleDateString('sv-SE'), h: '08:00', rep: 'dia' });
    }, privado);
    await esperar(async () => files.has('priv-ella.bin') && !(await uno.evaluate(() => PRIVADO.pendiente())));
    // Lo que se guarda mientras se está combinando con lo remoto no se pierde.
    const enMedio = await uno.evaluate(async () => {
      const update = __GG.update;
      let hecho;
      const listo = new Promise(r => { hecho = r; });
      __GG.update = (file, fn, ...mas) => update(file, async r => {
        const p = fn(r);
        __GG.update = update;
        PRIVADO.put({ k: 'nota', t: 'En medio', b: 'x' });
        const v = await p; hecho(); return v;
      }, ...mas);
      const a = PRIVADO.put({ k: 'nota', t: 'Primera', b: 'x' }), lejos = new Date(); lejos.setDate(lejos.getDate() + 200);
      const b = PRIVADO.put({ k: 'rec', t: 'Lejano', f: lejos.toLocaleDateString('sv-SE'), h: '08:00', rep: '' });
      await listo;
      const quedan = PRIVADO.all().filter(x => x.t === 'En medio' || x.t === 'Primera').map(x => x.t).sort();
      const avisos = window.recordatorios.filter(x => x.x === 'Lejano').length;
      for (const x of PRIVADO.all()) if (['En medio', 'Primera', 'Lejano'].includes(x.t)) PRIVADO.del(x.id);
      return [quedan, avisos];
    });
    assert.deepEqual(enMedio, [['En medio', 'Primera'], 1]);
    await esperar(async () => !(await uno.evaluate(() => PRIVADO.pendiente())));
    // Con la llave de los dos solo se ve un bloque cifrado; ni el PIN ni la llave privada quedan a la vista.
    assert.deepEqual(Object.keys(await compartido('priv-ella.bin')).sort(), ['d', 'kt', 'lid']);
    const guardado = JSON.stringify([await compartido('priv-ella.bin'), await compartido('sesion-ella.bin')]);
    const llave = await uno.evaluate(() => JSON.parse(localStorage.getItem('nativo-prueba')));
    for (const oculto of [privado, '482913', secreto, llave.m, llave.p]) assert.ok(!guardado.includes(oculto));
    assert.ok(!(await uno.evaluate(() => localStorage.getItem('midia-cache'))).includes(privado));
    // Empieza mañana a las 8: antes de esa hora caben 89 días en la ventana de 90.
    assert.ok([89, 90].includes(await uno.evaluate(() => recordatorios.length)));
    assert.deepEqual(await uno.evaluate(() => {
      const dia = t => new Date(t).toLocaleDateString('sv-SE');
      return PRIVADO.veces({ f: '2027-01-31', h: '09:00', rep: 'mes' }, Date.parse('2027-01-01T12:00Z'), Date.parse('2027-04-30T23:00Z')).map(dia);
    }), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);

    // En el mismo celular se entra como cada quien eligió, sin volver a pedir PIN ni autenticador.
    for (const modo of ['', 'huella', 'directo']) {
      await uno.evaluate(m => localStorage.setItem('modo-prueba', m), modo);
      await uno.reload({ waitUntil: 'domcontentloaded' });
      if (modo === 'huella') {
        await uno.waitForFunction(() => window.pidioHuella);
        await uno.evaluate(() => window.__bioOk());
      }
      await unlock(uno, modo !== '');
      assert.deepEqual(await uno.evaluate(() => [!!document.querySelector('#lock .ses'), PRIVADO.disponible()]), [false, true]);
    }
    await uno.waitForFunction(() => PRIVADO.all().length === 2);
    // Uso normal de «Mi día» desde las pantallas.
    const pestana = async (grupo, archivo) => {
      await uno.evaluate(g => { TABNAV.setGrp('midia', g); }, grupo);
      await uno.screenshot({ path: join(output, archivo) });
    };
    await uno.click('nav.tabbar button[data-k="midia"]');
    await uno.type('#mipendNuevo', 'Pagar la luz');
    await uno.keyboard.press('Enter');
    await uno.waitForFunction(() => /Pagar la luz/.test(document.querySelector('#mipend .mi-dia-lista')?.textContent));
    await uno.click('#mipend .mi-dia-casilla input');
    assert.equal(await uno.evaluate(() => !!PRIVADO.all().find(x => x.k === 'pend').ok), true);
    await uno.evaluate(() => {
      const f = new Date().toLocaleDateString('sv-SE'), dias = n => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE');
      PRIVADO.put({ k: 'pend', t: 'Llamar al dentista', ok: 0 });
      const hab = PRIVADO.put({ k: 'hab', t: 'Tomar agua' });
      PRIVADO.put({ id: hab.id + ':' + f, k: 'marca', h: hab.id, d: f, on: true });
      PRIVADO.put({ k: 'venc', t: 'Licencia', f: dias(12) });
    });
    await pestana('hoy', 'midia-hoy.png');
    await pestana('avisos', 'midia-avisos.png');
    await pestana('gastos', 'midia-gastos-vacio.png');
    await uno.click('#migastos .mi-dia-agregar');
    await uno.waitForSelector('#miDiaEditor[open]');
    await uno.type('#miDiaEditor [name=n]', '120.50');
    await uno.type('#miDiaEditor [name=t]', 'Súper');
    await uno.screenshot({ path: join(output, 'midia-formulario.png') });
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    await uno.waitForFunction(() => /120\.50/.test(document.querySelector('.mi-dia-total')?.textContent));
    await pestana('gastos', 'midia-gastos.png');
    await pestana('notas', 'midia-notas.png');
    // Una nota lleva imagen, audio y archivo: nada se sube con nombre ni contenido a la vista, y se puede volver a abrir.
    const adjuntos = await mkdtemp(join(tmpdir(), 'nl-notas-'));
    await writeFile(join(adjuntos, 'receta.txt'), 'contenido sintético');
    await writeFile(join(adjuntos, 'pesado.bin'), Buffer.alloc(5 * 1024 * 1024 + 1));
    await uno.screenshot({ path: join(adjuntos, 'foto.png') });
    const elegir = async (texto, archivo) => {
      const [selector] = await Promise.all([uno.waitForFileChooser(), uno.evaluate(t => [...document.querySelectorAll('.mi-dia-adjuntar button')].find(b => b.textContent === t).click(), texto)]);
      await selector.accept([join(adjuntos, archivo)]);
    };
    const gistsAntes = new Set(gists.keys());
    await uno.click('#minotas .mi-dia-agregar');
    await uno.type('#miDiaEditor [name=t]', 'Con adjuntos');
    await elegir('Imagen', 'foto.png');
    await uno.waitForFunction(() => document.querySelector('.mi-dia-adjuntos img')?.naturalWidth > 0);
    // Si el candado se cierra a media nota, al entrar sigue ahí con lo adjunto y con el archivo que se estaba eligiendo.
    const tardar = () => uno.evaluate(() => {
      const ahora = Date.now, oculta = v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
      oculta(true);
      Date.now = () => ahora() + 3 * 60e3;
      oculta(false);
      Date.now = ahora; delete document.hidden;
    });
    await uno.evaluate(() => localStorage.setItem('modo-prueba', 'huella'));
    await tardar();
    await uno.waitForFunction(() => document.body.classList.contains('locked') && !document.querySelector('#miDiaEditor[open]'));
    await elegir('Archivo', 'receta.txt');
    await uno.waitForFunction(() => window.pidioHuella);
    await uno.evaluate(() => window.__bioOk());
    await unlock(uno, true);
    await uno.evaluate(() => localStorage.setItem('modo-prueba', 'directo'));
    await uno.waitForSelector('#miDiaEditor[open] .mi-dia-adjunto-doc');
    assert.equal(await uno.$eval('#miDiaEditor [name=t]', c => c.value), 'Con adjuntos');
    assert.equal(await uno.$$eval('.mi-dia-adjuntos li', l => l.length), 2);
    await elegir('Archivo', 'pesado.bin');
    await uno.waitForFunction(() => /pesa más de 5 MB/.test(document.querySelector('#miDiaEditor [role=status]').textContent));
    await uno.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() { window.microfonoSuelto = true; } }] });
      window.MediaRecorder = class {
        static isTypeSupported() { return true; }
        state = 'inactive'; mimeType = 'audio/mp4';
        start() { this.state = 'recording'; }
        stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['audio sintético']) }); this.onstop(); }
      };
    });
    const grabadora = () => uno.evaluate(() => document.querySelectorAll('.mi-dia-adjuntar button')[1].click());
    await grabadora();
    await uno.waitForFunction(() => /Detener \(0:01/.test(document.querySelector('.mi-dia-adjuntar').textContent));
    assert.equal(await uno.$eval('#miDiaEditor [type=submit]', b => b.disabled), true);
    await grabadora();
    await uno.waitForSelector('.mi-dia-adjuntos audio');
    assert.equal(await uno.evaluate(() => microfonoSuelto), true);
    await uno.screenshot({ path: join(output, 'midia-nota-adjuntos.png') });
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    const conAdjuntos = () => uno.evaluate(() => PRIVADO.all().find(x => x.t === 'Con adjuntos')?.ad || []);
    await esperar(async () => { const ad = await conAdjuntos(); return ad.length === 3 && ad.every(a => a.g); });
    const subidos = (await conAdjuntos()).map(a => a.g);
    assert.deepEqual([...gists.keys()].filter(id => !gistsAntes.has(id)).sort(), [...subidos].sort());
    // Con la llave que comparten los dos solo se llega a otro texto cifrado.
    const paraElOtro = await decrypt(key, gists.get(subidos[1]).get('f.bin'));
    assert.ok(paraElOtro && !/contenido|receta/.test(paraElOtro));
    await uno.waitForFunction(() => /1 imagen, 1 audio, 1 archivo/.test(document.querySelector('#minotas .mi-dia-lista').textContent));
    await uno.screenshot({ path: join(output, 'midia-notas-adjuntos.png') });
    const abrirNota = () => uno.evaluate(() => [...document.querySelectorAll('.mi-dia-nota')].find(b => /Con adjuntos/.test(b.textContent)).click());
    // Sin la copia del celular se baja de internet.
    await uno.evaluate(async () => { for (const a of PRIVADO.all().find(x => x.t === 'Con adjuntos').ad) await fotosSinRed.quitar('n:' + a.id); });
    await uno.evaluate(() => { AndroidApp.abrirArchivo = (b, n, m) => { window.abierto = [atob(b).length, n, m]; return true; }; });
    await abrirNota();
    await uno.waitForFunction(() => document.querySelector('.mi-dia-adjuntos img')?.naturalWidth > 0 && document.querySelector('.mi-dia-adjuntos audio') && document.querySelector('.mi-dia-adjunto-doc'));
    await uno.click('.mi-dia-adjunto-doc');
    await uno.waitForFunction(() => window.abierto);
    assert.deepEqual(await uno.evaluate(() => abierto), [Buffer.byteLength('contenido sintético'), 'receta.txt', 'text/plain']);
    // Quitar uno lo borra también de internet; borrar la nota, todos.
    await uno.click('.mi-dia-adjuntos li:nth-child(2) .mi-dia-icono');
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    await esperar(async () => !gists.has(subidos[1]) && (await conAdjuntos()).length === 2);
    await uno.evaluate(() => [...document.querySelectorAll('#minotas .mi-dia-fila')].find(b => /Con adjuntos/.test(b.textContent)).querySelector('.mi-dia-icono').click());
    await uno.waitForSelector('#menuTarjeta[open]');
    await uno.evaluate(() => [...document.querySelectorAll('#menuTarjeta button')].find(b => b.textContent.trim() === 'Borrar').click());
    await uno.waitForSelector('.confirm-action[open]');
    await uno.$eval('.confirm-action[open] .btn:not(.alt)', b => b.click());
    await esperar(async () => subidos.every(id => !gists.has(id)));
    await rm(adjuntos, { recursive: true, force: true });
    // Si Android cierra la app a media nota, el texto vuelve al entrar; está cifrado y se borra al cerrar la ventana.
    const guardadoBorrador = () => uno.evaluate(() => localStorage.getItem('midia-cache-borrador'));
    await uno.click('#minotas .mi-dia-agregar');
    await uno.type('#miDiaEditor [name=t]', 'A medias');
    await uno.type('#miDiaEditor [name=b]', 'texto sin guardar');
    await esperar(guardadoBorrador);
    await new Promise(r => setTimeout(r, 200));
    assert.ok(!/medias|guardar/.test(await guardadoBorrador()));
    await uno.reload({ waitUntil: 'domcontentloaded' });
    await unlock(uno, true);
    await uno.waitForSelector('#miDiaEditor[open] [name=b]');
    assert.deepEqual(await uno.$$eval('#miDiaEditor :is([name=t],[name=b])', c => c.map(x => x.value)), ['A medias', 'texto sin guardar']);
    await uno.screenshot({ path: join(output, 'midia-nota-recuperada.png') });
    // Con algo escrito, ni la X, ni tocar fuera, ni el botón de atrás lo descartan sin preguntar.
    const pregunta = '.confirm-action[open]', responder = async n => {
      await uno.waitForSelector(pregunta, { visible: true });
      await uno.$$eval(pregunta + ' button', (b, i) => b[i].click(), n);
      await uno.waitForSelector(pregunta, { hidden: true });
    };
    for (const salir of [() => uno.click('#miDiaEditor .carta-x'), () => uno.mouse.click(5, 40), () => uno.evaluate(() => history.back())]) {
      await salir();
      await responder(1);
      assert.equal(await uno.$eval('#miDiaEditor[open] [name=b]', c => c.value), 'texto sin guardar');
    }
    await uno.click('#miDiaEditor .carta-x');
    await uno.waitForSelector(pregunta, { visible: true });
    await uno.screenshot({ path: join(output, 'midia-descartar.png') });
    await responder(0);
    await uno.waitForFunction(() => !document.querySelector('#miDiaEditor[open]'));
    await esperar(async () => !await guardadoBorrador());
    await uno.evaluate(() => GOTO('minotas'));
    // El buscador encuentra sin acentos, abre el registro y no pregunta al cerrar si no se cambió nada.
    await uno.click('#minotas .mi-dia-buscar');
    await uno.type('#miDiaEditor [type=search]', 'super');
    await uno.waitForFunction(() => /Súper: \$120\.50/.test(document.querySelector('#miDiaEditor .mi-dia-lista')?.textContent));
    await uno.screenshot({ path: join(output, 'midia-buscar.png') });
    await uno.$eval('#miDiaEditor .mi-dia-nota', b => b.click());
    await uno.waitForFunction(() => document.querySelector('#miDiaEditor [name=n]')?.value === '120.50');
    await uno.click('#miDiaEditor .carta-x');
    await uno.waitForFunction(() => !document.querySelector('#miDiaEditor[open]') && !document.querySelector('.confirm-action[open]'));
    // Solo queda a la vista el mensaje más reciente.
    assert.deepEqual(await uno.evaluate(() => { appToast('uno'); appToast('dos'); return [...document.querySelectorAll('.zb-toast')].map(n => n.textContent); }), ['dos']);
    // Asistente: la voz llena el formulario y solo se guarda al confirmar.
    const total = () => uno.evaluate(() => PRIVADO.all().length);
    const previos = await total();
    await uno.click('#navAsistente');
    assert.equal(await uno.evaluate(() => microfono), 1);
    await uno.evaluate(() => window.__voz('Recuérdame regar las plantas mañana a las 5'));
    await uno.waitForSelector('#miDiaEditor[open] [name=h]');
    await uno.screenshot({ path: join(output, 'asistente-confirmar.png') });
    assert.deepEqual(await uno.$$eval('#miDiaEditor :is([name=k],[name=t],[name=h])', c => c.map(x => x.value)), ['rec', 'Regar las plantas', '17:00']);
    assert.equal(await total(), previos);
    await uno.select('#miDiaEditor [name=k]', 'pend');
    assert.equal(await uno.$eval('#miDiaEditor [name=t]', c => c.value), 'Regar las plantas mañana a las 5');
    await uno.select('#miDiaEditor [name=k]', 'rec');
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    await uno.waitForFunction(n => PRIVADO.all().length === n + 1 && !document.querySelector('#miDiaEditor[open]'), {}, previos);
    assert.deepEqual(await uno.evaluate(() => { const { t, h, rep, k } = PRIVADO.all().at(-1); return { t, h, rep, k }; }), { t: 'Regar las plantas', h: '17:00', rep: '', k: 'rec' });
    // Sin servicio de voz se puede escribir; lo que no es para guardar se explica.
    await uno.evaluate(() => window.__voz(null));
    await uno.waitForSelector('#miDiaEditor[open] [name=frase]');
    await uno.type('#miDiaEditor [name=frase]', '¿Cuánto gasté?');
    await uno.keyboard.press('Enter');
    await uno.waitForFunction(() => /solo puedo agregar/.test(document.querySelector('#miDiaEditor [role=status]')?.textContent));
    await uno.$eval('#miDiaEditor [name=frase]', c => { c.value = ''; });
    await uno.screenshot({ path: join(output, 'asistente-escribir.png') });
    await uno.type('#miDiaEditor [name=frase]', 'Gasté 80 en tacos');
    await uno.keyboard.press('Enter');
    await uno.waitForFunction(() => document.querySelector('#miDiaEditor [name=c]')?.value === 'Comida');
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    await uno.waitForFunction(() => PRIVADO.all().some(x => x.k === 'gasto' && x.n === 8000));
    await uno.evaluate(() => { TABNAV.setGrp('midia', 'hoy'); });
    await uno.screenshot({ path: join(output, 'asistente-boton.png') });
    // Cada cosa avisa cuando se eligió; lo ya hecho no avisa.
    const cuandoAvisa = await uno.evaluate(async () => {
      const f = n => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE');
      const de = t => recordatorios.filter(x => x.x.includes(t)).map(x => x.k + ' ' + x.x + ' ' + new Date(x.t).toLocaleString('sv-SE').slice(0, 16));
      const rec = PRIVADO.put({ k: 'rec', t: 'Junta', f: f(3), h: '09:00', rep: '', av: '60' });
      const venc = PRIVADO.put({ k: 'venc', t: 'Seguro', f: f(20), h: '18:30', av: '1' });
      const pend = PRIVADO.put({ k: 'pend', t: 'Banco', ok: 0, f: f(2), h: '12:15' });
      const hab = PRIVADO.put({ k: 'hab', t: 'Leer', h: '21:00' });
      PRIVADO.put({ id: hab.id + ':' + f(1), k: 'marca', h: hab.id, d: f(1), on: true });
      const r = { rec: de('Junta'), venc: de('Seguro'), pend: de('Banco'), hab: de('Leer').some(x => x.includes(f(1))), habitos: de('Leer').length };
      PRIVADO.put({ ...pend, ok: Date.now() });
      r.hecho = de('Banco').length;
      for (const x of [rec, venc, pend, hab]) PRIVADO.del(x.id);
      PRIVADO.del(hab.id + ':' + f(1));
      return [r, { rec: [`rec En 1 hora: Junta ${f(3)} 08:00`, `rec Junta ${f(3)} 09:00`], venc: [`venc Seguro vence mañana ${f(19)} 18:30`, `venc Seguro vence hoy ${f(20)} 18:30`],
        pend: [`pend Banco ${f(2)} 12:15`], hab: false, habitos: r.habitos, hecho: 0 }];
    });
    assert.deepEqual(cuandoAvisa[0], cuandoAvisa[1]);
    assert.ok(cuandoAvisa[0].habitos > 80);
    await uno.evaluate(() => { TABNAV.setGrp('midia', 'avisos'); });
    await uno.click('#mirec button::-p-text(Ver cómo llega un aviso)');
    assert.ok(await uno.evaluate(() => ejemplo));
    await uno.click('#mirec .mi-dia-agregar');
    await uno.waitForSelector('#miDiaEditor[open] [name=av]');
    await uno.screenshot({ path: join(output, 'midia-aviso-recordatorio.png') });
    await uno.keyboard.press('Escape');
    await uno.waitForSelector('#miDiaEditor[open]', { hidden: true });
    // Lo compartido avisa que lo verán los dos y se guarda en su sección, sin tocar lo privado.
    const privados = await total();
    const decir = async (frase, k, captura) => {
      await uno.evaluate(t => window.__voz(t), frase);
      await uno.waitForFunction(x => document.querySelector('#miDiaEditor[open] [name=k]')?.value === x, {}, k);
      assert.match(await uno.$eval('#miDiaEditor .mi-dia-aviso', e => e.textContent), /Lo verán los dos/);
      if (captura) await uno.screenshot({ path: join(output, captura) });
    };
    const guardar = async () => {
      await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
      await uno.waitForFunction(() => !document.querySelector('#miDiaEditor[open]'));
    };
    await decir('Agrega leche, huevos y pan a la lista de la casa', 'lista', 'asistente-lista.png');
    await guardar();
    assert.deepEqual(await uno.evaluate(() => JSON.parse(localStorage.getItem('lista-cache')).filter(x => x.c === 'casa').map(x => x.t).slice(-3)), ['Leche', 'Huevos', 'Pan']);
    await decir('Queremos ir a Tlaxcala', 'plan');
    await guardar();
    await decir('Agrega la peli Interestelar', 'peli');
    await guardar();
    await decir('Queremos aprender a hacer pan', 'apr');
    await guardar();
    await decir('nuevo bebé Diego', 'bebe', 'asistente-bebe.png');
    await uno.select('#miDiaEditor [name=g]', 'nino');
    await guardar();
    assert.deepEqual(await uno.evaluate(() => JSON.parse(localStorage.getItem('bebes-cache')).filter(x => x.nm === 'Diego').map(x => x.g)), ['nino']);
    await decir('nuevo bebé diego', 'bebe');
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    assert.match(await uno.$eval('#miDiaEditor[open] [name=t]', c => c.validationMessage), /ya está en la lista/);
    await uno.evaluate(() => { document.querySelector('#miDiaEditor .carta-x').click(); });
    await new Promise(r => setTimeout(r, 300));
    for (const [cache, t] of [['planes-cache', 'Ir a Tlaxcala'], ['pelis-cache', 'Interestelar'], ['aprender-cache', 'Aprender a hacer pan']])
      assert.ok(await uno.evaluate((c, x) => JSON.parse(localStorage.getItem(c)).some(y => y.t === x), cache, t), cache);
    await decir('Agrega al calendario viaje a Oaxaca del 10 al 14 de enero', 'ev', 'asistente-evento.png');
    const fin = await uno.$eval('#miDiaEditor [name=ff]', c => c.value);
    await uno.$eval('#miDiaEditor [name=ff]', c => { c.value = '2020-01-01'; });
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    assert.ok(await uno.$eval('#miDiaEditor[open] [name=ff]', c => c.validity.customError));
    await uno.$eval('#miDiaEditor [name=ff]', (c, v) => { c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); }, fin);
    await guardar();
    assert.ok(await uno.evaluate(v => EVS.all().some(e => e.t === 'Viaje a Oaxaca' && e.ff === v && e.r === ''), fin));
    assert.equal(await total(), privados);
    // Con la app nueva se escucha en la pantalla propia, que enseña lo que se va diciendo.
    await uno.evaluate(() => {
      AndroidApp.oir = () => { window.oyendo = true; return true; };
      AndroidApp.oirFin = enviar => { (window.oirFin ||= []).push(enviar); };
    });
    await uno.click('#navAsistente');
    await uno.waitForSelector('#vozEscucha[open]');
    await uno.screenshot({ path: join(output, 'asistente-silencio.png') });
    await uno.evaluate(() => { __vozParcial('Recuérdame pagar la luz mañana a las'); __vozNivel(0.8); });
    assert.equal(await uno.$eval('#vozEscucha', e => e.innerText.trim()), '');
    await new Promise(r => setTimeout(r, 200));
    await uno.screenshot({ path: join(output, 'asistente-voz.png') });
    await uno.click('#vozEscucha [aria-label="Listo"]');
    assert.deepEqual(await uno.evaluate(() => oirFin), [true]);
    await uno.evaluate(() => window.__voz('Recuérdame pagar la luz mañana a las 5'));
    await uno.waitForSelector('#miDiaEditor[open] [name=h]');
    assert.equal(await uno.$('#vozEscucha[open]'), null);
    await uno.keyboard.press('Escape');
    await uno.waitForFunction(() => !document.querySelector('#miDiaEditor[open]'));
    // Si Android enseñó la frase pero al final contesta vacío, se usa la que se vio, y se guarda.
    const antesVoz = await total();
    await uno.click('#navAsistente');
    await uno.evaluate(() => { __vozParcial('Recuérdame lavar el coche mañana a las 5'); window.__voz(''); });
    await new Promise(r => setTimeout(r, 500));
    assert.deepEqual(await uno.$$eval('#miDiaEditor[open] :is([name=k],[name=t],[name=h])', c => c.map(x => x.value)), ['rec', 'Lavar el coche', '17:00']);
    await uno.$eval('#miDiaEditor form', f => f.requestSubmit());
    await uno.waitForFunction(n => PRIVADO.all().length === n + 1 && !document.querySelector('dialog[open]'), {}, antesVoz);
    // La frase anterior no se queda para la siguiente vez.
    await uno.click('#navAsistente');
    await uno.evaluate(() => window.__voz(''));
    await uno.waitForSelector('#miDiaEditor[open] [name=frase]');
    assert.equal(await uno.$eval('#miDiaEditor [name=frase]', e => e.value), '');
    await uno.keyboard.press('Escape');
    await uno.waitForFunction(() => !document.querySelector('#miDiaEditor[open]'));
    // Sin respuesta de Android se usa lo último que se oyó; cancelar no abre nada y apaga el micrófono.
    await uno.click('#navAsistente');
    await uno.evaluate(() => __vozParcial('Comprar focos'));
    await uno.click('#vozEscucha [aria-label="Listo"]');
    await uno.waitForSelector('#miDiaEditor[open] [name=k]');
    await uno.keyboard.press('Escape');
    await uno.waitForFunction(() => !document.querySelector('#miDiaEditor[open]'));
    await uno.click('#navAsistente');
    await uno.click('#vozEscucha [aria-label="Cancelar"]');
    await uno.waitForFunction(() => !document.querySelector('#vozEscucha[open]') && oirFin.at(-1) === false);
    assert.equal(await uno.$('#miDiaEditor[open]'), null);
    await uno.evaluate(() => { delete AndroidApp.oir; });
    // Widget: ventana flotante que oye de inmediato, pide lo mismo para entrar, guarda y se cierra sin abrir la app.
    await uno.evaluate(() => localStorage.setItem('modo-prueba', 'huella'));
    const antesFlota = await total(), flota = await celular('Celular Uno', false, false, uno.browserContext());
    await flota.waitForSelector('#vozEscucha[open]');
    assert.deepEqual(await flota.evaluate(() => window.flota), ['oir']);
    await flota.evaluate(() => { __vozNivel(0.6); document.documentElement.style.setProperty('background', '#c85a3a', 'important'); });
    await flota.waitForFunction(() => window.ASISTENTE_ABRIR);
    await flota.screenshot({ path: join(output, 'asistente-flotante.png') });
    assert.equal(await flota.evaluate(() => !!window.pidioHuella), false);
    await flota.evaluate(() => window.__voz('Recuérdame regar las plantas mañana a las 7 de la noche'));
    await flota.waitForFunction(() => window.pidioHuella);
    assert.equal(await flota.$('dialog[open]'), null); // sin la huella no se enseña nada
    await flota.evaluate(() => window.__bioOk());
    await flota.waitForSelector('#miDiaEditor[open] [name=h]');
    await flota.screenshot({ path: join(output, 'asistente-flotante-guardar.png') });
    assert.deepEqual(await flota.$$eval('body > *', x => x.filter(e => e.checkVisibility()).map(e => e.id)), ['miDiaEditor']);
    await flota.$eval('#miDiaEditor form', f => f.requestSubmit());
    await flota.waitForFunction(() => window.flota.at(-1) === 'fin:Guardado en «Mis recordatorios».');
    // La app que estaba abierta detrás lo recibe al momento.
    await uno.waitForFunction(n => PRIVADO.all().length === n + 1 && PRIVADO.all().some(x => x.t === 'Regar las plantas'), {}, antesFlota);
    // Tocar la barra no la cierra; tocar fuera sí. Sin sesión personal se sigue en la app.
    await flota.reload({ waitUntil: 'domcontentloaded' });
    await flota.waitForSelector('#vozEscucha[open]');
    await flota.click('#vozEscucha .voz-onda');
    assert.ok(await flota.$('#vozEscucha[open]'));
    await flota.mouse.click(195, 200);
    await flota.waitForFunction(() => window.flota.at(-1) === 'fin:');
    // La ventana de Google de respaldo no cierra la flotante, y sin huella se pide el código antes de enseñar nada.
    await uno.evaluate(() => localStorage.removeItem('modo-prueba'));
    await flota.reload({ waitUntil: 'domcontentloaded' });
    await flota.waitForSelector('#vozEscucha[open]');
    await flota.evaluate(() => { __vozCerrar(); window.__voz('Comprar focos'); });
    await flota.waitForSelector('#lock.flota-ver #pad button', { visible: true });
    assert.deepEqual(await flota.evaluate(() => [window.flota, !!document.querySelector('dialog[open]')]), [['oir'], false]);
    // Cada tanda de cinco fallos espera más, y entrar la reinicia.
    for (const minutos of [5, 30, 120, 120]) {
      await flota.evaluate(() => localStorage.setItem('pin-fails', '4'));
      const uno1 = await flota.waitForSelector('#lock .pad button:not(:disabled)::-p-text(1)', { visible: true });
      for (let i = 0; i < 4; i++) await uno1.click();
      await flota.waitForFunction(() => +localStorage.getItem('pin-until') > Date.now());
      const falta = await flota.evaluate(() => (+localStorage.getItem('pin-until') - Date.now()) / 60e3);
      assert.ok(falta > minutos - 0.2 && falta <= minutos, `espera de ${minutos} min: ${falta}`);
      assert.match(await flota.$eval('#pinMsg', m => m.textContent), minutos < 120 ? /Espera \d+:\d\d$/ : /Espera [12]:\d\d:\d\d$/);
      await flota.evaluate(() => localStorage.setItem('pin-until', '0'));
      await flota.waitForFunction(() => !document.querySelector('#lock .pad button:disabled'));
    }
    await unlock(flota, false);
    await flota.waitForSelector('#miDiaEditor[open] [name=k]');
    assert.equal(await flota.evaluate(() => localStorage.getItem('pin-tandas')), '0');
    await flota.close();
    await uno.evaluate(() => localStorage.removeItem('modo-prueba'));
    // El widget de Android entra por GO_ANY; con el candado puesto no se abre nada.
    const abiertos = await uno.evaluate(() => microfono);
    await uno.evaluate(() => GO_ANY('asistente'));
    assert.equal(await uno.evaluate(() => microfono), abiertos + 1);
    assert.ok(await uno.evaluate(() => {
      document.body.classList.add('locked');
      window.__voz('Queremos ir a Puebla');
      document.body.classList.remove('locked');
      return !document.querySelector('#miDiaEditor[open]');
    }));
    assert.ok(await uno.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // Otro celular: pide PIN y MFA; al entrar trae lo privado y cierra el primero.
    const dos = await celular('Celular Dos');
    await titulo(dos, 'La app de ' + await uno.evaluate(() => document.getElementById('perfilUsuario').textContent));
    await dos.screenshot({ path: join(output, 'sesion-entrar.png') });
    const malo = String((+codigo(secreto) + 1) % 1e6).padStart(6, '0');
    await escribir(dos, { sesPin: '482913', sesCodigo: malo });
    await mensaje(dos, /autenticadora no es correcto/);
    await escribir(dos, { sesPin: '482914', sesCodigo: codigo(secreto) });
    await mensaje(dos, /no es tu PIN/);
    await escribir(dos, { sesPin: '482913', sesCodigo: codigo(secreto) });
    await unlock(dos, false);
    await dos.waitForFunction(t => PRIVADO.all().some(x => x.t === t), {}, privado);
    await esperar(() => avisos.length);
    await uno.waitForFunction(() => { SESION.revisar(); return SESION.bloqueada() && document.querySelector('#lock.ses .ses'); }, { polling: 1000, timeout: 15000 });
    assert.match(await uno.$eval('#lock .ses', e => e.textContent), /Celular Dos/);
    assert.deepEqual(await uno.evaluate(() => [PRIVADO.all().length, document.body.classList.contains('locked')]), [0, true]);

    // Cambiar el PIN cambia la llave, y lo guardado se conserva.
    const lidAntes = (await compartido('priv-ella.bin')).lid, cuantos = await dos.evaluate(() => PRIVADO.all().length);
    await dos.evaluate(() => SESION.abrirAjustes());
    await escribir(dos, { sesActual: '482913', sesCambia: '917352', sesCambia2: '917352', sesCambiaMfa: codigo(secreto) });
    await esperar(async () => ![lidAntes, undefined].includes((await compartido('priv-ella.bin')).lid) && !(await dos.evaluate(() => PRIVADO.pendiente())));
    assert.notEqual(await dos.evaluate(() => JSON.parse(localStorage.getItem('nativo-prueba')).m), llave.m);
    await dos.reload({ waitUntil: 'domcontentloaded' });
    await unlock(dos, false);
    await dos.waitForFunction(n => PRIVADO.all().length === n, {}, cuantos);

    // Jon: su propia sesión, sin lo de Ale; solo él puede permitir que Ale configure de nuevo.
    const jon = await celular('Celular Jon', true);
    await configurar(jon, '739164');
    assert.equal(await jon.evaluate(() => PRIVADO.all().length), 0);
    // El recordatorio de una fecha sale una vez: al volver a entrar ya no aparece, ni arriba ni en la campana.
    const recordada = () => jon.evaluate(() => [PEND.all().some(v => v.t === 'Mañana es Fecha sintética'), /Fecha sintética/.test(document.querySelector('.fechas-warn')?.textContent)]);
    await jon.evaluate(() => EVS.save({ t: 'Fecha sintética', f: new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }), h: '', r: '', c: 'rosa', importante: 1 }));
    await esperar(async () => (await recordada()).every(Boolean));
    await jon.reload({ waitUntil: 'domcontentloaded' });
    await unlock(jon, false);
    await new Promise(r => setTimeout(r, 2500));
    assert.ok(await jon.evaluate(() => EVS.all().some(e => e.t === 'Fecha sintética')));
    assert.deepEqual(await recordada(), [false, false]);
    await jon.evaluate(() => SESION.abrirAjustes());
    await jon.waitForSelector('.ses-permiso .btn.alt', { visible: true });
    await jon.screenshot({ path: join(output, 'sesion-ajustes.png') });
    await jon.$eval('.ses-permiso .btn.alt', b => b.click());
    await jon.waitForSelector('.confirm-action[open]');
    await jon.screenshot({ path: join(output, 'sesion-permiso.png') });
    await jon.$eval('.confirm-action[open] .btn:not(.alt)', b => b.click());
    await esperar(async () => files.has('permiso-ella.bin'));
    const tres = await celular('Celular Tres');
    // Primero se ofrece entrar con el PIN; configurar de nuevo avisa que se pierde lo anterior.
    await titulo(tres, 'La app de Ale');
    await tres.screenshot({ path: join(output, 'sesion-de-nuevo.png') });
    await tres.$eval('#lock .ses .btn.alt', b => b.click());
    await tres.waitForSelector('.confirm-action:not([id])[open]');
    await tres.$eval('.confirm-action:not([id])[open] .btn:not(.alt)', b => b.click());
    await configurar(tres, '605182');
    assert.equal(await tres.evaluate(() => PRIVADO.all().length), 0);
    // El permiso ya no sirve otra vez.
    assert.ok((await compartido('sesion-ella.bin')).kt > (await compartido('permiso-ella.bin')).t);
    assert.deepEqual([...errors], []);
  } catch (error) {
    for (const [i, c] of contexts.entries()) await (await c.pages())[0].screenshot({ path: join(output, `sesion-fallo-${i + 1}.png`) }).catch(() => {});
    throw new Error(`sesión: ${error.stack} ${[...errors].join(' | ')}`);
  } finally {
    await Promise.all(contexts.map(c => c.close()));
  }
}

async function checkLegacyRoutes(browser, origin, key) {
  const context = await browser.createBrowserContext();
  const errors = new Set();
  const inicio = 'nav.tabbar button[data-k="inicio"][aria-current="page"]';
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.add(error.message));
    await page.setBypassServiceWorker(true);
    await installMocks(page, origin, false, errors);
    await page.evaluateOnNewDocument((fixtureKey, day) => {
      localStorage.setItem('app-key', fixtureKey);
      localStorage.setItem('recuerdo-dia', day);
      localStorage.setItem('novedades-v', '4');
      const url = new URL(location.href);
      const antigua = url.searchParams.has('sesion');
      const premio = url.searchParams.has('premios');
      sessionStorage.setItem('tab', antigua ? 'mensajes' : premio ? 'juegos' : 'perfil');
      if (antigua || premio) sessionStorage.setItem('grp', JSON.stringify(antigua ? { mensajes: 'msj' } : { juegos: 'prem' }));
    }, key, today);

    await page.goto(origin + '/index.html?sesion', { waitUntil: 'domcontentloaded' });
    await unlock(page, false);
    await page.waitForSelector('nav.tabbar button[data-k="recuerdos"][aria-current="page"]');
    assert.equal(await page.evaluate(() => TABNAV.gOf('recuerdos')), 'cartas');
    const destinos = ['chat', 'hoy', 'diario', 'rasca', 'p-vernos', 'juntos', 'n:chat\nAviso antiguo',
      'n:zumbido\nAviso antiguo', 'n:parajon\nTe dejó una sorpresa', 'n:detalle\nAviso antiguo', 'voz', 'n:voz\nAviso antiguo'];
    assert.deepEqual(await page.evaluate(ids => ids.map(id => {
      GOTO('perfil');
      GO_ANY(id);
      return TABNAV.cur();
    }), destinos), destinos.map(() => 'inicio'));
    assert.deepEqual(await page.evaluate(() => [
      () => DUO_GO('capsula', 'b'), () => PJ_GO('rasca'), () => DT_GO('reto'),
    ].map(go => { GOTO('perfil'); go(); return TABNAV.cur(); })), ['inicio', 'inicio', 'inicio']);
    await page.evaluate(() => {
      GOTO('perfil');
      const state = history.state;
      history.replaceState({
        ...state, nuestroLugar: { ...state.nuestroLugar, route: { tab: 'diario' } },
      }, '');
      GOTO('planes');
      history.back();
    });
    await page.waitForSelector(inicio);

    for (const url of ['/index.html?ir=chat', '/index.html#chat', '/index.html?ir=cartames',
      '/index.html#pizarra', '/index.html?ir=vernos', '/index.html#desconocido']) {
      await page.goto(origin + url, { waitUntil: 'domcontentloaded' });
      await unlock(page, false);
      await page.waitForSelector(inicio);
    }
    await page.goto(origin + '/index.html?premios', { waitUntil: 'domcontentloaded' });
    await unlock(page, false);
    assert.equal(await page.$eval('.subtabs .cur', button => button.textContent), 'Vales');

    await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('nav.tabbar button[data-k="inicio"]');
    await page.evaluate(() => { window.__goAfterUnlock = 'pizarra'; });
    await unlock(page, false);
    await page.waitForSelector(inicio);

    await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('nav.tabbar button[data-k="inicio"]');
    await page.evaluate(() => {
      window.__goAfterUnlock = 'diario';
      window.__pendingShare = ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='];
    });
    await unlock(page, false);
    const compartir = await page.waitForSelector('.sh-ask', { visible: true });
    assert.match(await compartir.$eval('b', texto => texto.textContent), /1 foto compartida/);
    assert.equal(await page.evaluate(() => TABNAV.cur()), 'recuerdos');
    assert.deepEqual(await page.evaluate(() => [window.__pendingShare, window.__goAfterUnlock]), [null, null]);
    await compartir.$eval('.no', boton => boton.click());

    // Una copia local dañada no impide abrir la app ni sus secciones.
    for (const roto of ['{"a":', 'null', '{}', '[null,5,"x",{"id":1},{}]']) {
      await page.evaluate(v => {
        for (const k of ['eventos-cache', 'planes-cache', 'pelis-cache', 'aprender-cache', 'lista-cache', 'voz-cache', 'probable-cache']) localStorage.setItem(k, v);
      }, roto);
      await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
      await unlock(page, false);
      await page.evaluate(() => { for (const id of ['calendario', 'planes', 'pelis', 'lista', 'probable']) GOTO(id); });
    }
    // Lo que se está escribiendo en la lista sigue ahí cuando llega algo del otro celular.
    assert.equal(await page.evaluate(() => {
      GOTO('lista');
      const input = document.querySelector('.li-add input');
      input.value = 'A medio escribir'; input.focus();
      document.querySelector('#liBox .cm-chips .cur').onclick(); // vuelve a pintar la lista
      return document.activeElement.matches('.li-add input') && document.activeElement.value;
    }), 'A medio escribir');
    // En un navegador, sin la app, solo se ve el aviso y no se pide ni se ejecuta nada más, ni con el link completo.
    const navegador = await context.newPage(), pedidos = [];
    navegador.on('pageerror', error => errors.add(error.message));
    navegador.on('request', request => pedidos.push(new URL(request.url()).pathname));
    await navegador.setBypassServiceWorker(true);
    for (const query of ['', '?editar', '?ver=ella&pv=1']) {
      await navegador.goto(origin + '/index.html' + query + '#k=' + key, { waitUntil: 'domcontentloaded' });
      await new Promise(resolve => setTimeout(resolve, 300));
      assert.deepEqual(await navegador.evaluate(() => [document.body.innerText.trim(), document.body.children.length, typeof GOTO, typeof VIEWER]),
        ['Esta página ya no está disponible', 1, 'undefined', 'undefined']);
    }
    assert.ok(!pedidos.some(ruta => ruta.endsWith('data.bin')));
    await navegador.screenshot({ path: join(output, 'sin-app.png') });
    assert.deepEqual([...errors], []);
  } finally {
    await context.close();
  }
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
      if (scenario.preview && url.href === envioAvisos && request.method() === 'POST') previewNotices.push(request);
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
      const detalle = message.args().map(arg => arg.remoteObject().description).filter(Boolean).join(' ');
      errors.add(`console.error: ${detalle || message.text()}`);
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
    if (scenario.name === 'ale') {
      const a = Date.now(), anio = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', year: 'numeric' }).format();
      gists.get('gmain').set('parajon.bin', await encryptFixture(key, { p: [
        { id: 'carta-navidad', k: 'carta', para: 'ella', a, u: a, w: 'sea Navidad', t: 'Texto sintético de Navidad.', f: anio + '-12-25' },
        { id: 'carta-anio', k: 'carta', para: 'ella', a: a + 1, u: a, w: 'empiece el año nuevo', t: 'Texto sintético de Año Nuevo.', f: (+anio + 1) + '-01-01' },
        { id: 'carta-sin-fecha', k: 'carta', para: 'ella', a: a + 2, u: a, w: 'Sea navidad 🎄', t: 'Texto sintético sin fecha.' },
        { id: 'carta-normal', k: 'carta', para: 'ella', a: a + 3, u: a, w: 'llueva mucho', t: 'Texto sintético en ventana. ' + 'Una línea más de prueba. '.repeat(12) },
        { id: 'carta-especial', k: 'carta', para: 'ella', a: a + 4, u: a, w: 'quieras un abrazo', t: 'Texto sintético con color.', esp: { c: 'rosa', a: 'corazones' } },
      ] }));
    }
    if (scenario.name === 'ale' && sharedPrefs.ciphertext) {
      gists.get('gmain').set('prefs.bin', sharedPrefs.ciphertext);
    }
    await page.evaluateOnNewDocument(({ savedTheme, identifyJon, name }) => {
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
      }
    }, scenario);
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
    // Ale (y la vista previa) en Uva; Jon en Océano.
    const deJon = ['editar', 'jon'].includes(scenario.name);
    assert.deepEqual(state, { theme: 'negro', background: deJon ? 'rgb(4, 9, 12)' : 'rgb(10, 6, 16)', image: 'none', meta: '#0a0610' });
    assert.match(await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage), deJon ? /rgb\(7, 70, 90\)/ : /rgb\(61, 26, 107\)/);
    if (scenario.name === 'ale') {
      assert.deepEqual(await page.evaluate(() => window.testEdge), ['#3d1a6b', false, false]);
    }

    step = 'arranque después del candado';
    assert.equal(await page.$('#hoyOv, #hoyBtn'), null);
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      const novedades = await page.waitForSelector('#novedades[open]');
      const info = await novedades.evaluate(dialog => ({
        foco: dialog.contains(document.activeElement),
        respaldo: dialog.textContent.includes('pregunta profunda'),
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
      assert.equal(await page.$eval('.subtabs .cur', button => button.textContent), 'Cartas');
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
    step = 'cada aviso abre su sección';
    // Lo mismo que manda Android al tocar una notificación: «n:tipo» y el mensaje.
    const fallas = [];
    for (const [tipo, seccion, texto = 'Aviso de prueba'] of [
      ['cancion', 'cancion'], ['vale', 'vales'], ['ruleta', 'ruleta'], ['abrela', 'abrela'], ['plan', 'planes'],
      ['aprender', 'aprender'], ['evento', 'calendario'], ['foto', 'momentos'], ['recuerdo', 'planes'], ['probable', 'probable'],
      ['fotocom', 'momentos'], ['comida', 'comida'], ['pregunta', 'pregunta'], ['extrano', 'extrano'], ['peli', 'pelis'],
      ['tregua', 'tregua'], ['lista', 'lista'], ['apunte', 'apuntes'], ['promesa', 'promesa'], ['profunda', 'profunda'], ['cuentas', 'cuentas'], ['bebes', 'bebes'],
      ['parajon', 'vales', 'Jon te regaló un vale: prueba'], ['parajon', 'abrela', 'Jon te dejó una carta: «Ábrela cuando pruebes»']]) {
      const falla = await page.evaluate(async (aviso, seccion) => {
        GOTO('perfil'); await new Promise(r => setTimeout(r, 60));
        GO_ANY(aviso);
        const s = document.getElementById(seccion), fin = Date.now() + 4000;
        let r;
        do {
          await new Promise(r => setTimeout(r, 100));
          r = s.getBoundingClientRect();
          if (r.height && r.top > -40 && r.top < innerHeight * .6) return null;
          // Lo último de la página no puede subir más.
          if (r.height && r.top >= 0 && r.top < innerHeight && Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight) return null;
        } while (Date.now() < fin);
        return [aviso.split('\n')[0], seccion, TABNAV.cur(), Math.round(r.top), Math.round(r.height)].join(' ');
      }, 'n:' + tipo + '\n' + texto, seccion);
      if (falla) fallas.push(falla);
    }
    assert.deepEqual(fallas, []);
    await page.evaluate(() => { GOTO('inicio'); GO_ANY('pendientes'); });
    await page.waitForSelector('.pend-ov.open');
    await page.$eval('.pend-ov .pend-x', boton => boton.click());
    await page.waitForSelector('.pend-ov.open', { hidden: true });
    await page.evaluate(() => GOTO('inicio'));
    if (scenario.name === 'ale') {
      step = 'publicaciones del perfil como Instagram';
      // El recuerdo del día saldría encima de las publicaciones. Se vuelve a pedir al terminar este bloque.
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
      step = 'Jon oculta las fotos del perfil y Ale no lo puede cambiar';
      const verFotos = () => page.evaluate(() => ['perfilFotos', 'perfilFotosOcultas', 'perfilOcultar'].map(id => document.getElementById(id).checkVisibility()));
      const decideJon = async (ocultas, u) => {
        const guardado = gists.get('gmain').get('prefs.bin');
        const { p = [] } = guardado ? JSON.parse(await decrypt(key, guardado)) : {};
        gists.get('gmain').set('prefs.bin', await encryptFixture(key, { p: [...p.filter(x => x.id !== 'jon-fotos'), { id: 'jon-fotos', a: u, u, ocultas }] }));
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await page.waitForFunction(v => document.getElementById('perfilFotosOcultas').checkVisibility() === v, {}, ocultas);
      };
      const ahora = Date.now();
      assert.deepEqual(await verFotos(), [true, false, false]);
      await decideJon(true, ahora);
      assert.deepEqual(await verFotos(), [false, true, false]);
      await page.screenshot({ path: join(output, 'ale-perfil-oculto.png') });
      // Lo que llegue nuevo no las vuelve a enseñar, tampoco en «Guardadas», y Ale no puede cambiarlo.
      await page.evaluate(() => {
        document.getElementById('perfilOcultar').click();
        window.dispatchEvent(new Event('publicaciones-cambio')); PERFIL_GO('guardadas');
      });
      assert.deepEqual(await verFotos(), [false, true, false]);
      await page.evaluate(() => PERFIL_GO('fotos'));
      await decideJon(false, ahora + 1);
      assert.deepEqual(await verFotos(), [true, false, false]);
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

      // Vuelve a pedir el recuerdo del día después de revisar las publicaciones.
      const foto = { id: memory.id, a: Date.parse(memory.f + 'T12:00:00-06:00'), pie: memory.t, u: Date.now() };
      const gist = gists.get('gmain');
      const fotos = gist.has('fotos.bin') ? JSON.parse(await decrypt(key, gist.get('fotos.bin'))).fotos : [];
      gist.set('fotos.bin', await encryptFixture(key, { fotos: [...fotos, foto] }));
      // La página reutiliza su última lectura del gist durante 5 segundos.
      await new Promise(resolve => setTimeout(resolve, 5100));
      await page.evaluate(() => { localStorage.removeItem('recuerdo-dia'); document.dispatchEvent(new Event('visibilitychange')); });
    }
    assert.equal(await page.evaluate(() => { GO_ANY('cartas'); return [document.querySelector('nav.tabbar [aria-current="page"]').dataset.k, document.querySelector('.subtabs .cur')?.textContent].join(); }), 'recuerdos,Cartas');
    step = 'cuatro pestañas y destinos anteriores';
    assert.equal(await page.$('#chat, .zb-b, nav.tabbar [data-k="mensajes"]'), null);
    assert.deepEqual(await page.evaluate(() => AV_TIPOS.filter(([tipo]) => ['chat', 'zumbido'].includes(tipo))), []);
    assert.deepEqual(await page.$$eval('nav.tabbar button:not([hidden])', buttons => buttons.map(button => button.dataset.k)), tabs);
    assert.equal(await page.$$eval('nav.tabbar button[aria-current="page"]', buttons => buttons.length), 1);
    assert.equal(await page.$('.tab-ed'), null);
    assert.deepEqual(await page.evaluate(() => ['juegos', 'avisos', 'cartas', 'nosotros', 'planes'].map(key => {
      GO_ANY(key);
      return document.querySelector('nav.tabbar [aria-current="page"]').dataset.k;
    })), ['juntos', 'perfil', 'recuerdos', 'recuerdos', 'juntos']);
    await page.evaluate(() => GO_ANY('n:juegos\nAviso de prueba'));
    assert.equal(await page.$eval('.subtabs .cur', button => button.textContent), 'Decidir');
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
      const notaRetirada = camposRetiradosHumo.programados[0].voz.g;
      gists.set(notaRetirada, new Map([['f.bin', await encryptFixture(key, Buffer.from('audio histórico'))]]));
      githubRepo.raw = await encryptFixture(key, { programados: camposRetiradosHumo.programados });
      const backup = await page.evaluate(async () => {
        const antes = localStorage.getItem('gh-repo');
        localStorage.setItem('gh-repo', JSON.stringify({ owner: 'mock', repo: 'humo', branch: 'main' }));
        try { return JSON.parse((await makeBackup(CUR.kanban)).out); }
        finally { antes === null ? localStorage.removeItem('gh-repo') : localStorage.setItem('gh-repo', antes); }
      });
      githubRepo.raw = null;
      assert.equal(await decrypt(key, backup.media[notaRetirada]['f.bin']), 'audio histórico');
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
        'Subir foto o video', 'Plan', 'Nota para los dos', 'Evento al calendario', 'Cuenta', 'Nombre de bebé',
        ...(scenario.viewer === 'yo' && enDiciembre() ? ['Intercambio de regalos'] : []),
      ]);
      await page.click('#menuAgregar button::-p-text(Evento al calendario)');
      await page.waitForSelector('#calEditor[open]');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#calEditor[open]', { hidden: true });

      step = 'una sección oculta aparece en su subpestaña al volverse visible';
      await page.evaluate(() => GOTO('cuentas'));
      const compartido = 'document.querySelector(\'.subtabs button[data-grp="cuentas"]\')';
      await page.waitForFunction(compartido + '?.disabled === false');
      await page.evaluate(() => document.getElementById('cuentas').classList.add('oculta'));
      await page.waitForFunction('!' + compartido);
      await page.evaluate(() => document.getElementById('cuentas').classList.remove('oculta'));
      await page.waitForFunction(compartido + '?.disabled === false');
      await page.evaluate(() => GOTO('cuentas'));
      assert.equal(await page.evaluate(() => document.querySelector('nav.tabbar button.cur')?.dataset.k), 'juntos');
      step = 'los submenús reúnen solo secciones relacionadas';
      const agrupadas = await page.evaluate(async () => {
        const dejar = ['cancion', 'abrela', 'planes', 'apuntes', 'calendario', 'aprender', 'pelis', 'bebes', 'cuentas', 'vales', 'elige', 'ruleta', 'comida', 'sorteos'];
        const quitadas = [...document.querySelectorAll('main section')]
          .filter(s => ['recuerdos', 'juntos'].includes(s.dataset.tab) && !dejar.includes(s.id) && !s.classList.contains('oculta'));
        const enPagina = id => !document.getElementById(id).matches('.tab-off, .oculta, [hidden]');
        const cambio = () => new Promise(resolve => setTimeout(resolve, 50));
        const barra = () => [...document.querySelectorAll('.subtabs > button')].map(b => b.textContent);
        quitadas.forEach(s => s.classList.add('oculta')); await cambio();
        GOTO('abrela'); await cambio();
        TABNAV.setGrp('juntos', 'prem');
        const guardado = TABNAV.gOf('juntos');
        const recuerdos = [barra(), document.querySelector('.subtabs .cur').textContent, enPagina('abrela') && !enPagina('cancion')];
        GOTO('vales'); await cambio();
        const juntos = [barra(), document.querySelector('.subtabs .cur').textContent, enPagina('vales') && !enPagina('cuentas') && !enPagina('planes')];
        GO_ANY('cartas'); await cambio();
        const cartas = document.querySelector('nav.tabbar .cur').dataset.k;
        quitadas.forEach(s => s.classList.remove('oculta')); await cambio();
        GOTO('planes'); await cambio();
        return { guardado, recuerdos, juntos, cartas, despues: barra() };
      });
      assert.deepEqual(agrupadas, {
        guardado: 'vales',
        recuerdos: [['Cartas', 'Canciones'], 'Cartas', true],
        juntos: [['Planes', 'Listas', 'Notas', 'Decidir', 'Vales', 'Bebé', 'Cuentas'], 'Vales', true], cartas: 'recuerdos',
        despues: ['Planes', 'Listas', 'Notas', 'Decidir', 'Vales', 'Bebé', 'Cuentas'],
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
      });
      await page.click('#navAgregar');
      assert.deepEqual(await page.$$eval('#menuAgregar[open] .nav-menu-list button',
        buttons => buttons.map(button => button.textContent)), [
        'Nota para los dos', 'Evento al calendario', 'Cuenta', 'Nombre de bebé',
        ...(scenario.viewer === 'yo' && enDiciembre() ? ['Intercambio de regalos'] : []),
      ]);
      await page.evaluate(() => {
        document.getElementById('carAdd').hidden = false;
        document.getElementById('kbIn').disabled = false;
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
        if (!section?.querySelector('h2')?.textContent
          || !section.matches(':not(.fuera,.tab-off,.oculta,[hidden])')) return [id, null];
        return [id, section.dataset.tab];
      }));
    }, Object.keys(romanticSections));
    assert.deepEqual(sections, romanticSections);
    if (scenario.name === 'jon') {
      step = 'cuentas cifradas y nombres compartidos';
      await checkSharedPlans(page, key, gists.get('gmain'), pareja);
      step = 'secciones nuevas de pareja';
    }
    if (scenario.name === 'ale') {
      step = 'secciones de pareja con letra más grande a 320 px';
      await page.setViewport({ ...page.viewport(), width: 320 });
      const overflow = await page.evaluate(ids => {
        aplicarTamanoLetra('1.3');
        const spills = element => element.scrollWidth > element.clientWidth + 1
          || element.getBoundingClientRect().right > innerWidth + 1;
        const issues = [];
        for (const id of ids) {
          window.GOTO(id);
          const section = document.getElementById(id);
          if (!section.checkVisibility() || spills(section)) issues.push(id);
        }
        window.GOTO('inicio');
        const accesos = document.querySelector('#accesos');
        if (!accesos.checkVisibility() || spills(accesos) || [...accesos.querySelectorAll('button')].some(button =>
          button.getBoundingClientRect().height < 44 || spills(button))) issues.push('accesos');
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

      step = 'recuerdo de hace un año';
      const sheet = await page.waitForSelector('#recuerdo-hoja[open]', { visible: true });
      assert.equal(await sheet.$eval('h3', title => title.textContent),
        memoryYears === 1 ? 'Hace 1 año' : `Hace ${memoryYears} años`);
      assert.equal(await sheet.$eval('.recuerdo-contenido p', caption => caption.textContent), memory.t);
      const img = await sheet.waitForSelector('img[alt="Foto del recuerdo"]', { visible: true });
      assert.ok(await img.evaluate(photo => photo.complete && photo.naturalWidth > 0));
      await sheet.$eval('.carta-x', button => button.click());
      await page.waitForFunction(() => !document.querySelector('#recuerdo-hoja') && !history.state?.hojaLocal);
      assert.equal(await page.evaluate(() => localStorage.getItem('recuerdo-dia')), today);

    if (scenario.name === 'ale') {
      step = 'los tableros muestran una lista a la vez y guardan sus opciones en un menú';
      await page.evaluate(() => GOTO('pelis'));
      const ruta = () => page.evaluate(() => history.state.nuestroLugar.depth);
      const profundidad = await ruta();
      const tablero = () => page.evaluate(() => ({
        vista: document.querySelector('#pelis .kb-ver .cur').dataset.c,
        p: document.getElementById('plP').checkVisibility(), d: document.getElementById('plD').checkVisibility(),
        titulos: [...document.querySelectorAll('#pelis .kb-t')].map(t => t.textContent),
      }));
      await page.type('#plIn', 'Peli sintética');
      await page.$eval('#plForm button', button => button.click());
      assert.deepEqual(await tablero(), { vista: 'p', p: true, d: false, titulos: ['Peli sintética'] });
      const opcionTarjeta = async texto => {
        await page.$eval('#pelis .kb-b button:last-child', button => button.click());
        await page.waitForSelector('#menuTarjeta[open]', { visible: true });
        assert.equal(await page.$eval('#tituloTarjeta', node => node.textContent), (await tablero()).titulos[0]);
        await page.$$eval('#menuTarjeta .nav-menu-list button', (buttons, name) => buttons.find(b => b.textContent === name).click(), texto);
        await page.waitForSelector('#menuTarjeta[open]', { hidden: true });
      };
      await opcionTarjeta('Editar');
      await page.waitForFunction(() => document.activeElement.matches('#pelis .kb-t[contenteditable="true"]'));
      await page.keyboard.type(' dos');
      await page.keyboard.press('Enter');
      assert.deepEqual((await tablero()).titulos, ['Peli sintética dos']);
      await page.$eval('#pelis .kb-b button', button => button.click());
      assert.equal(await page.$eval('#plNd', node => node.textContent), '1');
      assert.equal((await tablero()).vista, 'p');
      await page.$eval('#pelis .kb-ver button:last-child', button => button.click());
      assert.deepEqual(await tablero(), { vista: 'd', p: false, d: true, titulos: ['Peli sintética dos'] });
      await opcionTarjeta('Borrar');
      await page.waitForSelector('.confirm-action[open]', { visible: true });
      await page.$eval('.confirm-action[open] .btn:not(.alt)', button => button.click());
      await page.waitForFunction(() => !document.querySelector('#pelis .kb-card'));
      assert.equal(await ruta(), profundidad);

      step = 'deslizar para eliminar en las listas';
      const confirmar = async () => {
        await page.waitForSelector('.confirm-action[open]', { visible: true });
        await page.$eval('.confirm-action[open] .btn:not(.alt)', button => button.click());
      };
      const deslizar = async fila => {
        await page.waitForSelector(fila);
        assert.equal(await page.$eval(fila, f => f.scrollLeft), 0);
        await page.$eval(fila, f => { f.scrollLeft = 76; });
        await page.waitForFunction(s => document.querySelector(s).scrollLeft === 76, {}, fila);
      };
      await page.type('#plIn', 'Peli deslizada');
      await page.$eval('#plForm button', button => button.click());
      await deslizar('#plP .desliza');
      await page.$eval('#plP .desliza-borrar', boton => boton.click());
      await confirmar();
      await page.waitForFunction(() => !document.querySelector('#pelis .kb-card'));
      await page.evaluate(() => { document.querySelector('#liBox .cm-chips button').click(); const i = document.querySelector('#liBox .li-add input'); i.value = 'Pan sintético'; i.form.dispatchEvent(new Event('submit', { cancelable: true })); GOTO('lista'); });
      await deslizar('#liBox .desliza');
      // Con la fila abierta, tocarla la cierra sin palomear.
      await page.$eval('#liBox .li-i', fila => fila.click());
      await page.waitForFunction(() => document.querySelector('#liBox .desliza').scrollLeft === 0);
      assert.equal(await page.$eval('#liBox .li-i input', c => c.checked), false);
      await deslizar('#liBox .desliza');
      await page.$eval('#liBox .desliza-borrar', boton => boton.click());
      await confirmar();
      await page.waitForFunction(() => !/Pan sintético/.test(document.querySelector('#liBox').textContent));

      step = 'una ruleta a la vez';
      const ruletas = () => page.evaluate(() => ['ruleta', 'comida'].map(id => document.getElementById(id).checkVisibility()));
      await page.evaluate(() => GOTO('comida'));
      assert.deepEqual(await ruletas(), [false, true]);
      await page.$$eval('#comida .ruletas-ver button', botones => botones[0].click());
      assert.deepEqual(await ruletas(), [true, false]);
      await page.evaluate(() => { document.getElementById('ruleta').classList.add('oculta'); TABNAV.rebuild(); });
      assert.deepEqual(await ruletas(), [false, true]);
      assert.equal(await page.$eval('#comida .ruletas-ver', b => b.checkVisibility()), false);
      await page.evaluate(() => { document.getElementById('ruleta').classList.remove('oculta'); TABNAV.rebuild(); });

      step = 'foto de portada y visor de galería';
      await page.evaluate(() => GOTO('inicio'));
      const heroPhoto = '#inicio .portada-foto img';
      await page.waitForFunction(selector => document.querySelector(selector)?.naturalWidth > 0, {}, heroPhoto);
      assert.equal(await page.$eval(heroPhoto, img => img.getAttribute('alt')), '');
      await new Promise(resolve => setTimeout(resolve, 400));
      await page.screenshot({ path: join(output, 'ale-portada.png') });
      await elegirPortada(page);
      const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('portada-foto')));
      assert.deepEqual(Object.keys(guardado), ['ella']);

      step = 'compartir el tiempo juntos con la foto de portada y sin ella';
      const tiempo = [];
      for (const [archivo, conFoto] of [['tiempo-foto', true], ['tiempo-aros', false]]) {
        const datos = await page.evaluate(async conFoto => {
          const img = document.querySelector('#inicio .portada-foto img'), padre = img.parentNode;
          if (!conFoto) img.remove();
          try {
            return await new Promise(resolve => {
              AndroidApp.shareImage = resolve;
              document.querySelector('#contador .sh-btn').click();
            });
          } finally { padre.append(img); delete AndroidApp.shareImage; }
        }, conFoto);
        assert.match(datos, /^data:image\/jpeg;base64,/);
        tiempo.push(datos);
        await writeFile(join(output, archivo + '.jpg'), Buffer.from(datos.split(',')[1], 'base64'));
        await page.waitForFunction(() => !document.querySelector('#contador .sh-btn').disabled);
      }
      assert.notEqual(tiempo[0], tiempo[1]);
      // Las ruletas dibujan íconos de la app: por emoji, por palabras y, si nada coincide, el del centro.
      // Las preguntas de pacientes se detectan sin acentos y las de pareja se quedan como están.
      const deUno = new Function((await readFile(new URL('../src/js/25-pregunta-y-ajustes.js', import.meta.url), 'utf8')).match(/const PREGUNTAS_DE_UNO=.*/)[0] + ';return PREGUNTAS_DE_UNO')();
      assert.deepEqual(['¿que paciente te ha hecho reir mas?', '¿como te fue en tu guardia de guardia?', '¿cuando bajaste la guardia conmigo?', '¿que cancion te recuerda a mi?'].map(q => deUno.test(q)), [true, true, false, false]);
      const fuenteRuedas = (await readFile(new URL('../src/js/11-ruleta.js', import.meta.url), 'utf8')).split('/* ====== Ruleta de citas')[0];
      const { ICONOS_RUEDA, RUEDA, iconoRueda } = new Function(fuenteRuedas + ';return {ICONOS_RUEDA,RUEDA,iconoRueda}')();
      {
        const de = t => ICONOS_RUEDA.findIndex(([, d]) => d === iconoRueda(t, RUEDA.corazon));
        assert.deepEqual([de('🍕 Lo de siempre') === de('Pizza'), de('Ir al café') === de('☕'), de('Pizza') !== de('Tacos'), iconoRueda('Lo que quieras', RUEDA.corazon) === RUEDA.corazon], [true, true, true, true]);
      }
      for (const [archivo, ancho, alto] of [['foto-horizontal', 1600, 1000], ['foto-vertical', 900, 1600]]) {
        const datos = await page.evaluate(async (ancho, alto) => {
          const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = ancho; cv.height = alto;
          const g = x.createLinearGradient(0, 0, 0, alto); g.addColorStop(0, '#5b7f9b'); g.addColorStop(1, '#e2a27c'); x.fillStyle = g; x.fillRect(0, 0, ancho, alto);
          const f = new FileReader(), blob = await SHARE.foto({ src: cv.toDataURL('image/jpeg'), fecha: '2026-02-14' });
          return new Promise(ok => { f.onload = () => ok(f.result); f.readAsDataURL(blob); });
        }, ancho, alto);
        await writeFile(join(output, archivo + '.jpg'), Buffer.from(datos.split(',')[1], 'base64'));
      }
      for (const [archivo, r] of [['probable-igual', { q: 'se quede dormido viendo una película', ella: 'Jon', yo: 'Jon' }],
        ['probable-distinto', { q: 'olvide las llaves de la casa y tenga que regresar corriendo por ellas antes de salir de viaje', ella: 'Ale', yo: 'Jon' }]]) {
        const datos = await page.evaluate(async r => {
          const f = new FileReader(), blob = await SHARE.probable(r);
          return new Promise(ok => { f.onload = () => ok(f.result); f.readAsDataURL(blob); });
        }, r);
        await writeFile(join(output, archivo + '.jpg'), Buffer.from(datos.split(',')[1], 'base64'));
      }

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
      await page.type('#configBuscarSecciones input[type="search"]', 'abrela');
      await page.waitForFunction(() => document.querySelector('#configBuscarSecciones .idx-l button mark')?.textContent.toLowerCase() === 'ábrela');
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

      step = 'historial de notificaciones';
      await page.evaluate(() => {
        const dia = 864e5, ahora = Date.now();
        [['hoy', 'plan', '✅ Aviso sintético de hoy', 0], ['a1', 'extrano', '💗 Te extraña sintético', dia], ['a2', 'extrano', '💗 Te extraña sintético', dia + 1000],
          ['sem', 'foto', '📸 Aviso sintético de la semana', 4 * dia], ['mes', 'cancion', '🎵 Aviso sintético del mes', 20 * dia],
          ['viejo', 'lista', '📝 Aviso sintético viejo', 60 * dia], ['mio', 'lista', 'Aviso que mandó Jon', 0]
        ].forEach(([id, k, t, hace]) => ACT.add({ id: 'smoke-' + id, k, t, w: id === 'mio' ? 'yo' : 'ella', a: ahora - hace + (hace ? 0 : 5), u: ahora - hace }));
        PEND.set('smoke-pend', { n: 1, t: '📬 Pendiente sintético' });
        PEND.set('fecha-smoke', { n: 1, t: 'Mañana es sintético', fecha: 'calendario', del() { PEND.set('fecha-smoke', null); } });
      });
      const filasDe = () => page.$$eval('.notif-lista section', secs => Object.fromEntries(secs.map(s =>
        [s.querySelector('h3').textContent, [...s.querySelectorAll('.notif-t')].map(x => x.textContent)])));
      const abrirAvisos = async () => { await page.click('#navAvisos'); await page.waitForSelector('.pend-ov.open'); };
      const contador = () => page.$eval('#navAvisos b', b => Number(b.textContent));
      await page.waitForFunction(() => /Pendiente sintético/.test(JSON.stringify(PEND.all())));
      const antesDeAbrir = await contador();
      await abrirAvisos();
      let filas = await filasDe();
      assert.ok(filas.Pendientes.some(t => /^Pendiente sintético/.test(t)));
      assert.ok(filas.Hoy.some(t => /^Aviso sintético de hoy/.test(t)) && filas.Hoy.some(t => /^Mañana es sintético/.test(t)));
      assert.ok(filas.Ayer.some(t => /^Te extraña sintético2 veces/.test(t)));
      assert.ok(filas['Últimos 7 días'].some(t => /de la semana/.test(t)));
      assert.ok(filas['Últimos 30 días'].some(t => /del mes/.test(t)));
      assert.ok(filas.Anteriores.some(t => /viejo/.test(t)));
      assert.doesNotMatch(JSON.stringify(filas), /mandó Jon/);
      assert.ok(await page.$('.pend-ov .desliza .notif-punto'));
      await page.waitForFunction(n => Number(document.querySelector('#navAvisos b').textContent) < n, {}, antesDeAbrir);
      await new Promise(resolve => setTimeout(resolve, 400));
      await page.screenshot({ path: join(output, 'notificaciones.png') });
      const deHoy = '.pend-ov .desliza:has(.desliza-borrar[aria-label*="sintético de hoy"])';
      assert.ok(await page.$eval(deHoy + ' .desliza-borrar', b => b.getBoundingClientRect().left >= innerWidth));
      await page.$eval(deHoy, f => { f.scrollLeft = 76; });
      await page.waitForFunction(s => document.querySelector(s).getBoundingClientRect().right <= innerWidth, {}, deHoy + ' .desliza-borrar');
      await new Promise(resolve => setTimeout(resolve, 400));
      await page.screenshot({ path: join(output, 'notificaciones-eliminar.png') });
      // Con la fila abierta, tocar el texto solo la cierra.
      await page.$eval(deHoy + ' .notif-abrir', b => b.click());
      await page.waitForFunction(s => document.querySelector(s).scrollLeft === 0, {}, deHoy);
      assert.ok(await page.$('.pend-ov.open'));
      for (const texto of ['sintético de hoy', 'Te extraña sintético', 'Mañana es sintético', 'Pendiente sintético']) {
        await page.click(`.pend-ov .desliza-borrar[aria-label*="${texto}"]`);
        assert.equal(await page.$(`.pend-ov .desliza-borrar[aria-label*="${texto}"]`), null);
      }
      await page.click('.pend-x');
      await page.waitForSelector('.pend-ov.open', { hidden: true });
      await page.evaluate(() => PEND.set('smoke-pend', null));
      await abrirAvisos();
      filas = JSON.stringify(await filasDe());
      assert.doesNotMatch(filas, /de hoy|Te extraña sintético|Mañana es sintético/);
      assert.match(filas, /sintético del mes/);
      // Abrir una lleva a su sección y «atrás» regresa a la lista.
      await page.$eval('.pend-ov .desliza:has(.desliza-borrar[aria-label*="del mes"]) .notif-abrir', b => b.click());
      await page.waitForFunction(() => !document.querySelector('.pend-ov.open') && TABNAV.cur() !== 'inicio');
      await page.evaluate(() => history.back());
      await page.waitForSelector('.pend-ov.open');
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
      await page.$eval('.uxa[open] .carta-x', button => button.click());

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

      step = 'editor enfocado de Pregunta del día';
      await openEditorFromConfig(page, 'Pregunta del día');
      const focused = await page.waitForSelector('.ed-panel.open.ed-enfocado');
      assert.ok(await focused.evaluate(panel => panel.getBoundingClientRect().width === document.documentElement.clientWidth));
      assert.equal(await focused.$eval('.ed-save', button => button.disabled), true);
      assert.deepEqual(await focused.$$eval('.ed-intro, .ed-sec-h', nodes => nodes.filter(node => node.checkVisibility()).map(node => node.textContent)), []);
      assert.ok(await focused.$eval('[data-ed-path="preguntas"]', field => field.checkVisibility()));
      await page.screenshot({ path: join(output, 'jon-config-pregunta.png') });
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

      step = 'cancelar publicación de una pregunta';
      await openEditorFromConfig(page, 'Pregunta del día');
      await page.$eval('.ed-sec[data-editor-title="Pregunta del día"] .ed-list textarea', input => {
        input.value += ' Editado en la prueba de humo.';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.waitForSelector(save, { visible: true });
      await page.$eval(save, button => button.click()); // el panel todavía se desliza
      const dialog = await page.waitForSelector('.ed-publish[open]', { visible: true });
      assert.match(await dialog.$eval('ul', list => list.textContent), /Pregunta del día · .*elemento/);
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
      const submenus = {
        recuerdos: ['Cartas', 'Canciones', 'Fotos'],
        juntos: ['Planes', 'Listas', 'Notas', 'Decidir', 'Vales', 'Bebé', 'Cuentas'],
      };
      assert.deepEqual(subtabs, submenus[tab] || []);
      if (!submenus[tab]) await checkStructure(page, step);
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
    // Con el equipo lento se nota si el navegador restaura tarde su posición.
    await page.emulateCPUThrottling(6);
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
    await page.emulateCPUThrottling(null);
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
      assert.deepEqual(await page.$$eval('#verBox', boxes => boxes.map(box => box.closest('section').id)), ['configuracion']);
      await page.$eval('#configGrupos button::-p-text(Versión de la app)', button => button.click());
      await page.waitForSelector('#configAcerca:not([hidden]) #verBox .ver-h', { visible: true });
      const [pedido] = await Promise.all([
        page.waitForRequest(request => request.url() === envioAvisos && request.method() === 'POST'),
        page.$eval('#verBox .ver-ask', button => button.click()),
      ]);
      assert.ok(JSON.parse(await pedido.fetchPostData()).topic);
      await page.waitForFunction(() => /^Aviso enviado a /.test(document.querySelector('#verBox .ver-ask-msg').textContent));
      assert.equal(await page.$eval('#configTitulo', title => title.textContent), 'Acerca de');
      await page.screenshot({ path: join(output, `${scenario.name}-acerca.png`) });
      step = 'hoja Estado';
      const button = await page.waitForSelector('#verBox .ver-estado', { visible: true });
      assert.equal(await button.evaluate(element => element.textContent), 'Estado');
      const pendientesRetirados = ['gg-pend:chat-2026-01.bin', 'gg-pend:racha.bin', 'diario-cache-pend'];
      await page.evaluate(keys => keys.forEach(key => localStorage.setItem(key, '1')), pendientesRetirados);
      await button.click();
      const sheet = await page.waitForSelector('#estado-app[open]', { visible: true });
      assert.doesNotMatch(await sheet.$eval('.estado-filas', rows => rows.textContent), /chat-2026-01\.bin|racha\.bin|diario-cache-pend/);
      assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), pendientesRetirados), ['1', '1', '1']);
      const rows = await sheet.$$eval('dt', labels => labels.map(label => label.textContent));
      for (const label of ['Último respaldo semanal', 'Pendientes de GitHub', 'Última vez que abrió Ale',
        'App de Ale', 'Avisos a Ale', 'Conexión']) {
        assert.ok(rows.includes(label), `Falta la fila «${label}»`);
      }
      await sheet.$eval('.carta-x', close => close.click());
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
    assert.equal(await page.$('#vernos, #secret'), null);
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
      await openEditorFromConfig(page, 'Planes, fotos, vales y eventos de Ale');
      await page.waitForSelector('.ed-destino button::-p-text(Mostrar de nuevo las fotos ocultas)', { visible: true }).then(boton => boton.evaluate(el => el.click()));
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

      step = 'publicar cambios y conservar el contenido retirado';
      const ocultas = await page.waitForSelector('.ed-sec[data-editor-title="Ocultar secciones"]');
      assert.deepEqual(await ocultas.$$eval('select[aria-label="Visibilidad de Intercambio de regalos"] option',
        os => os.map(o => [o.value, o.textContent])), [['', 'En diciembre'], ['dos', 'Ocultar']]);
      assert.match(await ocultas.$$eval('.ed-note.ed-ocultar', ns => ns.map(n => n.textContent).join(' ')),
        /Todas las secciones están visibles/);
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
      for (const [campo, valor] of Object.entries(camposRetiradosHumo)) {
        assert.deepEqual(content[campo], valor, `El editor cambió el campo retirado ${campo}`);
      }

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
      await elegirPortada(page);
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
      assert.deepEqual(para, ['Vales de amor', 'Ábrela cuando…']);
      await page.evaluate(() => {
        [...document.querySelectorAll('#configGrupos button')]
          .find(button => button.closest('.config-grupo').firstElementChild.textContent.startsWith('Para ')
            && button.children[1].textContent === 'Ábrela cuando…').click();
      });
      await page.waitForSelector('#configDuo [data-duo-editor="abrela"]:not([hidden])');
      await page.$$eval('#configDuo [data-duo-editor="abrela"] .pj-open', buttons =>
        buttons.find(button => button.textContent === 'Escribir una carta').click());
      await page.waitForSelector('#cartaNueva[open]');
      await page.$eval('#cartaNueva form', form => {
        form.elements.w.value = 'quieras leer';
        form.elements.t.value = 'Esto no se guarda en vista previa';
        form.requestSubmit();
      });
      await page.$eval('#cartaNueva .carta-x', button => button.click());
      await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay !== 'cartaNueva');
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
        .some(toast => / se cobra /.test(toast.textContent))), false);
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
        return {
          forms: document.querySelectorAll('#promesa form, #profunda form').length,
          cache: Object.keys(localStorage).filter(k => /^(?:gg-pend:)?(?:promesas|profunda)(?:-cache|\.bin)/.test(k)),
        };
      }), { forms: 0, cache: [] });
      assert.deepEqual(githubWrites, [], 'Vista previa intentó escribir en GitHub');
    }
    if (scenario.name === 'jon') {
      step = 'una peli de Ale llega con la lista abierta';
      await page.evaluate(() => GOTO('pelis'));
      // Deja terminar la consulta que se hace al abrir la sección.
      await new Promise(resolve => setTimeout(resolve, 3000));
      assert.doesNotMatch(await page.$eval('#plP', list => list.textContent), /Peli de Ale/);
      const a = Date.now(), gist = gists.get('gmain');
      gist.set('pelis.bin', await encryptFixture(key, { cards: [{ id: 'peli-de-ale', t: 'Peli de Ale', c: 'p', a, u: a }] }));
      await page.waitForFunction(() => [...document.querySelectorAll('#plP .kb-t')].some(t => t.textContent === 'Peli de Ale'),
        { timeout: 30000 });
      assert.ok(await page.$eval('#plP .kb-t', t => t.checkVisibility()));
      step = 'se envía la peli que se quedó solo en este celular';
      const enGist = async () => JSON.parse(await decrypt(key, gist.get('pelis.bin'))).cards.map(x => x.t).sort();
      await page.evaluate(() => {
        // Agregar y cerrar antes de enviar: queda marcada como pendiente desde el primer momento.
        document.getElementById('plIn').value = 'Peli pendiente';
        document.getElementById('plForm').requestSubmit();
        if (localStorage.getItem('gg-pend:pelis.bin') !== '1') throw new Error('La peli no quedó marcada como pendiente');
        // Así quedaban las de antes: en la caché, pero sin marca.
        const cards = JSON.parse(localStorage.getItem('pelis-cache'));
        cards.push({ id: 'peli-atorada', t: 'Peli atorada', c: 'p', a: Date.now(), u: Date.now() });
        localStorage.setItem('pelis-cache', JSON.stringify(cards));
        localStorage.removeItem('gg-pend:pelis.bin');
      });
      assert.deepEqual(await enGist(), ['Peli de Ale']);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await unlock(page, scenario.preview);
      for (let i = 0; i < 100 && (await enGist()).length < 3; i++) await new Promise(resolve => setTimeout(resolve, 100));
      assert.deepEqual(await enGist(), ['Peli atorada', 'Peli de Ale', 'Peli pendiente']);
      step = 'al salir de la app se envía de inmediato';
      const ocultar = si => page.evaluate(si => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
        document.dispatchEvent(new Event('visibilitychange'));
        if (!si) delete document.hidden;
      }, si);
      await page.evaluate(() => {
        GOTO('pelis');
        // Sin el temporizador de 700 ms: solo puede salir por haber ocultado la app.
        const espera = window.setTimeout;
        window.setTimeout = (fn, ms, ...x) => ms === 700 ? 987654 : espera(fn, ms, ...x);
        document.getElementById('plIn').value = 'Peli al salir';
        document.getElementById('plForm').requestSubmit();
        window.setTimeout = espera;
      });
      await ocultar(true);
      for (let i = 0; i < 80 && !(await enGist()).includes('Peli al salir'); i++) await new Promise(resolve => setTimeout(resolve, 100));
      assert.ok((await enGist()).includes('Peli al salir'));
      await ocultar(false);

      step = 'aviso de lo que falta por enviar';
      await page.evaluate(() => {
        localStorage.setItem('gg-pend:pelis.bin', '1');
        localStorage.setItem('gg-pend:uso.bin', '1');
        const ahora = Date.now, t = ahora();
        // El aviso aparece después de 30 s: se adelanta el reloj una vez detectado.
        setTimeout(() => { Date.now = () => ahora() + 31000; setTimeout(() => { Date.now = ahora; }, 3500); }, 3500);
      });
      await page.waitForFunction(() => document.querySelector('.sync-pill:not([hidden])')?.textContent === '1 cosa por enviar', { timeout: 12000 });
      await page.screenshot({ path: join(output, 'jon-por-enviar.png') });
      await page.evaluate(() => document.querySelector('.sync-pill').click());
      await page.waitForSelector('#envioPendiente[open]', { visible: true });
      assert.deepEqual(await page.$$eval('#envioPendiente li', li => li.map(x => x.textContent)), ['Pelis y series']);
      await new Promise(resolve => setTimeout(resolve, 500));
      await page.screenshot({ path: join(output, 'jon-por-enviar-hoja.png') });
      await page.click('#envioPendiente button::-p-text(Enviar ahora)');
      await page.waitForFunction(() => /Todo está enviado/.test(document.getElementById('envioPendiente').textContent));
      await page.click('#envioPendiente .carta-x');
      await page.waitForSelector('#envioPendiente', { hidden: true });
      await page.evaluate(() => localStorage.removeItem('gg-pend:uso.bin'));

      step = 'una canción de Ale llega con la sección abierta';
      await page.evaluate(() => GOTO('cancion'));
      await new Promise(resolve => setTimeout(resolve, 3000));
      const previas = gist.has('canciones.bin') ? JSON.parse(await decrypt(key, gist.get('canciones.bin'))).s : [];
      gist.set('canciones.bin', await encryptFixture(key, { s: [...previas,
        { id: 'cancion-de-ale', t: 'Canción de Ale', ar: 'Prueba', l: 'https://example.com/', w: 'ella', a: Date.now(), u: Date.now() }] }));
      await page.waitForFunction(() => document.getElementById('cancion').textContent.includes('Canción de Ale'), { timeout: 45000 });
      step = 'las canciones se guardan en el celular';
      const wav = Buffer.alloc(44 + 32000, 128);
      wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
      for (const [en, n, bytes] of [[16, 16, 4], [20, 1, 2], [22, 1, 2], [24, 8000, 4], [28, 8000, 4], [32, 1, 2], [34, 8, 2]]) wav.writeUIntLE(n, en, bytes);
      wav.write('data', 36); wav.writeUInt32LE(32000, 40);
      const subirCancion = async id => gists.set(id, new Map([
        ['f.bin', await encryptFixture(key, wav.subarray(0, 15000))],
        ['f-2.bin', await encryptFixture(key, wav.subarray(15000, 30000))],
        ['f-3.bin', await encryptFixture(key, wav.subarray(30000))],
      ]));
      await subirCancion('ab01'); await subirCancion('ab02');
      gist.set('canciones.bin', await encryptFixture(key, { s: ['ab01', 'ab02'].map((g, i) =>
        ({ id: 'audio-' + g, t: 'Audio ' + g, ar: 'Prueba', l: '', g, m: 'audio/wav', de: 'ella', a: Date.now() + i, u: Date.now() + i })) }));
      const bajadas = [];
      page.on('request', r => { const g = /\/gists\/(ab0\d)/.exec(r.url()); if (g && r.method() === 'GET') bajadas.push(g[1]); });
      const abrirCanciones = async () => {
        await page.evaluate(() => GOTO('cancion'));
        await page.waitForSelector('[aria-label="Más opciones de Audio ab01"]', { timeout: 45000 });
      };
      const escuchar = g => page.evaluate(async g => {
        const tarjeta = document.querySelector(`[aria-label="Más opciones de Audio ${g}"]`).closest('.song');
        tarjeta.querySelector('.sm-play').click();
        for (let i = 0; i < 80 && !tarjeta.querySelector('.vinyl.playing'); i++) await new Promise(r => setTimeout(r, 50));
        await new Promise(r => setTimeout(r, 300));
        return tarjeta.querySelector('.sm-time').textContent;
      }, g);
      await abrirCanciones();
      await page.$eval('[aria-label="Más opciones de Audio ab01"]', b => b.click());
      await page.waitForSelector('#menuTarjeta[open]');
      assert.deepEqual(await page.$$eval('#menuTarjeta .nav-menu-list button', bs => bs.map(b => b.textContent.trim())), ['Editar', 'Quitar']);
      await page.$$eval('#menuTarjeta .nav-menu-list button', bs => bs[0].click());
      await page.waitForSelector('#songEditor[open]');
      assert.equal(await page.$eval('#songForm', f => f.elements.title.value), 'Audio ab01');
      await page.$eval('#songCancel', b => b.click());
      assert.match(await escuchar('ab01'), /\/ 0:04$/);
      assert.deepEqual(bajadas, ['ab01']); // sin wifi no se adelanta la otra
      // Al volver a abrir la app ya no se baja: suena aunque el gist no responda.
      gists.delete('ab01');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await unlock(page, scenario.preview);
      await abrirCanciones();
      assert.match(await escuchar('ab01'), /\/ 0:04$/);
      assert.deepEqual(bajadas, ['ab01']);
      // Con wifi, la que falta se baja al abrir la sección, antes de tocarla.
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'connection', { configurable: true, value: { type: 'wifi' } });
        GOTO('inicio');
      });
      await new Promise(resolve => setTimeout(resolve, 300));
      await page.evaluate(() => GOTO('cancion'));
      for (let i = 0; i < 80 && bajadas.length < 2; i++) await new Promise(resolve => setTimeout(resolve, 50));
      await new Promise(resolve => setTimeout(resolve, 700));
      gists.delete('ab02');
      assert.match(await escuchar('ab02'), /\/ 0:04$/);
      assert.deepEqual(bajadas, ['ab01', 'ab02']);
      step = 'editar un plan después de una consulta sin cambios';
      await page.evaluate(() => GOTO('planes'));
      await new Promise(resolve => setTimeout(resolve, 6000));
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await new Promise(resolve => setTimeout(resolve, 1500));
      const idPlan = await page.$eval('#planes .kb-card', card => {
        card.editar();
        card.querySelector('.kb-t').textContent = 'Plan editado';
        card.querySelector('.kb-t').blur();
        return card.dataset.id;
      });
      assert.equal(await page.evaluate(id => JSON.parse(localStorage.getItem('planes-cache')).find(x => x.id === id).t, idPlan), 'Plan editado');
    }
    if (scenario.name === 'jon') {
      step = '¿qué vemos hoy?';
      await checkBoletoPeli(page);
      step = 'carta especial';
      await checkCartaEspecial(page);
      step = 'fotos en las cartas';
      await checkFotosCarta(page, key, gists.get('gmain'));
      step = 'notas y pendientes de los dos';
      await checkNotas(page, key, gists.get('gmain'));
      step = 'promesas y pregunta semanal compactas';
      await checkPromesasYPregunta(page, key, gists.get('gmain'));
      step = 'botones de las canciones en un solo renglón';
      const vistaAntes = page.viewport();
      await page.evaluate(() => window.GOTO('cancion'));
      await page.waitForSelector('#sharedSongList .sm-botones', { visible: true });
      await page.evaluate(() => document.querySelectorAll('#sharedSongList .sm-botones').forEach(b => {
        if (!b.querySelector('.sm-open')) b.append(Object.assign(document.createElement('button'), { className: 'btn small alt sm-open de-prueba', textContent: 'Ver letra' }));
      }));
      for (const width of [320, 360, 412]) {
        await page.setViewport({ ...vistaAntes, width });
        const filas = await page.$$eval('#sharedSongList .sm-botones', boxes => boxes.filter(b => b.offsetWidth)
          .map(b => [...b.children].map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)].join(); })));
        assert.ok(filas.length && filas.every(f => f.length === 2 && f[0] === f[1]), `Botones desalineados a ${width}px: ${JSON.stringify(filas)}`);
      }
      await page.setViewport(vistaAntes);
      await page.evaluate(() => document.querySelectorAll('.de-prueba').forEach(b => b.remove()));
      step = 'carta de Nochebuena para editar';
      await fechaMexico(page, 12, 24);
      await page.evaluate(() => { GOTO('inicio'); DUO_GO('abrela', 'b'); });
      await page.waitForFunction(() => [...document.querySelectorAll('#configDuo [data-duo-editor="abrela"] .pj-open')].some(b => /Nochebuena/.test(b.textContent)));
      const actividad = () => page.evaluate(() => localStorage.getItem('actividad-cache'));
      await page.evaluate(() => [...document.querySelectorAll('#configDuo [data-duo-editor="abrela"] .pj-open')].find(b => /Nochebuena/.test(b.textContent)).click());
      const nueva = '#cartaNueva[open] form';
      await page.waitForSelector(nueva);
      const texto = await page.$eval(nueva + ' [name=t]', el => el.value);
      assert.match(texto, /^Mi amor:/);
      assert.doesNotMatch(texto, /undefined|NaN|\{|null/);
      assert.ok(texto.length < 8000 && texto.length > 2500);
      const imagen = join(output, 'foto-sintetica.png');
      await writeFile(imagen, Buffer.from((await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 1800; c.height = 840; const x = c.getContext('2d');
        const g = x.createLinearGradient(0, 0, 1800, 840); g.addColorStop(0, '#5b7fb0'); g.addColorStop(1, '#f0b489'); x.fillStyle = g; x.fillRect(0, 0, 1800, 840);
        return c.toDataURL('image/png').split(',')[1];
      })), 'base64'));
      await (await page.$(nueva + ' .carta-fotos-archivo')).uploadFile(imagen);
      await page.waitForSelector(nueva + ' .carta-fotos-tira img');
      await writeFile(join(output, 'nochebuena.txt'), texto);
      await new Promise(resolve => setTimeout(resolve, 500));
      await page.screenshot({ path: join(output, 'nochebuena-editar.png') });
      await page.$eval(nueva, form => { form.elements.t.value += '\n\nLínea editada.'; form.requestSubmit(); });
      const carta = await (await page.waitForFunction(() => JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.w === 'sea Nochebuena'))).jsonValue();
      assert.match(carta.t, /Línea editada\.$/);
      assert.match(carta.f, /-12-24$/);
      assert.equal(carta.fotos.length, 1);
      assert.match(await actividad(), /tienes un regalo de Nochebuena/);
      assert.doesNotMatch(await actividad(), /Ábrela cuando sea Nochebuena/);
    }
    if (scenario.name === 'ale') {
      step = 'sorpresa de Nochebuena';
      await page.evaluate(() => GOTO('inicio'));
      await fechaMexico(page, 12, 24);
      const foto = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 180; c.height = 84; return c.toDataURL('image/jpeg'); });
      const gist = gists.get('gmain'), previo = JSON.parse(await decrypt(key, gist.get('parajon.bin'))).p, u = Date.now() + 1000;
      gist.set('parajon.bin', await encryptFixture(key, { p: [...previo, { id: 'carta-nochebuena', k: 'carta', para: 'ella', a: u, u,
        w: 'sea Nochebuena', esp: { foto }, t: 'Mi amor:\n\nTexto sintético de Nochebuena.\n\nOtro párrafo.', f: new Date().getFullYear() + '-12-24' }] }));
      const sinVentana = () => page.waitForFunction(() => !document.querySelector('dialog[open]') && history.state?.nuestroLugar?.route.overlay !== 'cartaFiesta');
      const vista = () => page.evaluate(() => !!JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.id === 'carta-nochebuena').o);
      // Llega con la app ya abierta y sale sola.
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForSelector('#cartaFiesta[open].de-nochebuena .fiesta-abrir', { timeout: 60000 });
      assert.match(await page.$eval('#cartaFiesta h2', el => el.textContent), /^Feliz Nochebuena, /);
      assert.doesNotMatch(await page.evaluate(() => document.getElementById('abrela').textContent), /Nochebuena/);
      await new Promise(resolve => setTimeout(resolve, 900));
      await page.screenshot({ path: join(output, 'nochebuena-regalo.png') });
      // Cerrarla sin abrir el regalo no la da por vista: sale otra vez al volver a entrar.
      await page.$eval('.fiesta-x', el => el.click());
      await sinVentana();
      assert.equal(await vista(), false);
      await page.evaluate(() => window.dispatchEvent(new Event('hoyClosed')));
      await (await page.waitForSelector('#cartaFiesta[open] .fiesta-abrir')).evaluate(el => el.click());
      await page.waitForSelector('.carta-nochebuena .sign');
      assert.match(await page.$eval('.carta-nochebuena', el => el.textContent), /Texto sintético de Nochebuena/);
      assert.match(await page.$eval('.carta-nochebuena figure img', el => el.src), new RegExp('^' + foto.slice(0, 200).replace(/[+/]/g, '\\$&')));
      assert.equal(await vista(), true);
      await page.$eval('.fiesta-x', el => el.click());
      await sinVentana();
      await page.evaluate(() => window.dispatchEvent(new Event('hoyClosed')));
      await new Promise(resolve => setTimeout(resolve, 1200));
      assert.equal(await page.$('#cartaFiesta[open]'), null, 'Ya vista, no vuelve a salir sola');
      step = 'carta con fecha';
      await fechaMexico(page, 12, 24);
      await page.evaluate(() => GOTO('abrela'));
      const sellada = await page.waitForSelector('#abrela .when.sellada', { visible: true });
      assert.match(await sellada.evaluate(el => el.textContent), /Se abre el 25 de diciembre.*Falta 1 día/);
      await new Promise(resolve => setTimeout(resolve, 400));
      await page.screenshot({ path: join(output, 'ale-carta-sellada.png') });
      await sellada.evaluate(el => el.click());
      assert.doesNotMatch(await page.$eval('#abrela', el => el.textContent), /Texto sintético de Navidad/);
      await fechaMexico(page, 12, 25);
      await page.waitForFunction(() => !document.querySelector('#abrela .de-navidad').matches('.sellada'));
      const abierta = id => page.evaluate(id => !!JSON.parse(localStorage.getItem('parajon-cache')).find(x => x.id === id).o, id);
      await page.$eval('#abrela .de-navidad', el => el.click());
      await page.waitForSelector('#cartaFiesta[open] .fiesta-abrir');
      // Cerrar sin tocar el regalo no la da por abierta.
      await page.$eval('.fiesta-x', el => el.click());
      assert.equal(await abierta('carta-navidad'), false);
      await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay !== 'cartaFiesta');
      await page.$eval('#abrela .de-navidad', el => el.click());
      await page.$eval('.fiesta-abrir', el => el.click());
      await page.waitForFunction(() => /Texto sintético de Navidad/.test(document.querySelector('.fiesta-carta')?.textContent));
      await page.$eval('.fiesta-x', el => el.click());
      assert.equal(await abierta('carta-navidad'), true);
      // Queda igual que antes de abrirla, y volver a leerla avisa otra vez al otro.
      assert.doesNotMatch(await page.$eval('#abrela .whens', el => el.textContent), /Sin abrir|✓/);
      assert.equal(await page.$('#abrela .when.read'), null);
      await page.evaluate(() => {
        const poner = Storage.prototype.setItem;
        window.avisosCarta = 0;
        Storage.prototype.setItem = function (k, v) { if (k.startsWith('carta-aviso:')) window.avisosCarta++; return poner.call(this, k, v); };
        Object.keys(localStorage).filter(k => k.startsWith('carta-aviso:')).forEach(k => localStorage.removeItem(k));
      });
      await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay !== 'cartaFiesta');
      await page.$eval('.cartas-archivo .de-navidad', el => el.click());
      await page.$eval('.fiesta-abrir', el => el.click());
      await page.waitForFunction(() => window.avisosCarta === 1);
      await page.$eval('.fiesta-x', el => el.click());
      // Sin fecha, el título basta para la apertura especial.
      assert.equal(await page.$$eval('#abrela .de-navidad', els => els.length), 2);
      // La de Navidad ya se abrió: queda archivada y se puede releer. La que no tiene fecha no se archiva.
      await page.waitForFunction(() => document.querySelectorAll('.cartas-archivo .de-navidad').length === 1);
      assert.equal(await page.$$eval('#abrela .de-navidad', els => els.length), 2);
      await page.$eval('.cartas-archivo summary', el => el.click());
      assert.match(await page.$eval('.cartas-archivo .de-navidad small', el => el.textContent), /^Se abrió el \d+ de [a-z]+ de \d{4}$/);
      assert.equal(await page.$('#abrela .when:not(.sellada, .cartas-archivo *) small'), null);
      await page.waitForFunction(() => document.querySelector('.cartas-archivo').open);
      await new Promise(resolve => setTimeout(resolve, 300));
      await page.screenshot({ path: join(output, 'ale-cartas-archivadas.png') });
      await page.$eval('.cartas-archivo .de-navidad', el => el.click());
      await page.$eval('.fiesta-abrir', el => el.click());
      await page.waitForSelector('.fiesta-carta .paper');
      await page.$eval('.fiesta-x', el => el.click());
      await page.waitForFunction(() => document.querySelector('.cartas-archivo').open && history.state?.nuestroLugar?.route.overlay !== 'cartaFiesta');
      await fechaMexico(page, 1, 1, 1);
      await page.waitForSelector('#abrela .de-anio:not(.sellada)');
      await page.$eval('#abrela .de-anio', el => el.click());
      await page.$eval('.fiesta-abrir', el => el.click());
      await page.waitForFunction(() => /Texto sintético de Año Nuevo/.test(document.querySelector('.fiesta-carta')?.textContent));
      await page.$eval('.fiesta-x', el => el.click());
      assert.equal(await abierta('carta-anio'), true);
      await page.evaluate(() => {
        Intl.DateTimeFormat.prototype.formatToParts = window.partesReales;
        localStorage.setItem('recuerdo-dia', new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' }));
      });
      step = 'la carta se abre en una ventana';
      const normal = async () => page.evaluate(() => [...document.querySelectorAll('#abrela .when')].find(b => /llueva/i.test(b.textContent)).click());
      const cerrada = () => page.waitForFunction(() => !document.getElementById('cartaVentana').open && history.state?.nuestroLugar?.route.overlay !== 'cartaVentana');
      await normal();
      await page.waitForSelector('#cartaVentana[open] .paper', { visible: true });
      assert.match(await page.$eval('#cartaVentana', el => el.textContent), /Ábrela cuando llueva mucho.*Texto sintético en ventana.*— Jon/s);
      assert.equal(await page.$('#abrela .paper'), null, 'La carta ya no aparece debajo de la lista');
      await new Promise(resolve => setTimeout(resolve, 500));
      await page.screenshot({ path: join(output, 'ale-carta-ventana.png') });
      await page.evaluate(() => history.back());
      await cerrada();
      await normal();
      await page.waitForSelector('#cartaVentana[open]');
      await page.$eval('#cartaVentana .carta-x', el => el.click());
      await cerrada();
      await page.$eval('#abrela .when.fc-rosa', el => el.click());
      await page.waitForSelector('#cartaFiesta[open].fc-rosa .fiesta-abrir');
      await page.$eval('.fiesta-abrir', el => el.click());
      await page.waitForFunction(() => /Texto sintético con color/.test(document.querySelector('.fiesta-carta')?.textContent));
      await new Promise(resolve => setTimeout(resolve, 1000));
      await page.screenshot({ path: join(output, 'carta-especial-abierta.png') });
      await page.$eval('.fiesta-x', el => el.click());
      await page.waitForFunction(() => history.state?.nuestroLugar?.route.overlay !== 'cartaFiesta');
      await page.screenshot({ path: join(output, 'cartas-lista.png') });
      step = 'recordatorio de la carta a las 3 de la tarde';
      const letras = gists.get('gmain');
      const manana = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(Date.now() + 864e5);
      const guardar = async cambios => {
        const { p } = JSON.parse(await decrypt(key, letras.get('parajon.bin')));
        const u = Date.now() + 1000;
        letras.set('parajon.bin', await encryptFixture(key, { p: [...p.filter(x => x.id !== 'carta-manana'),
          { id: 'carta-manana', k: 'carta', para: 'ella', a: u, u, w: 'sea mañana', t: 'Texto sintético de mañana.', f: manana, ...cambios }] }));
        const espera = page.waitForRequest(r => r.url() === envioAvisos && r.method() === 'POST'
          && JSON.parse(r.postData()).sequence_id === 'carta-carta-manana', { timeout: 45000 });
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        const aviso = JSON.parse((await espera).postData());
        assert.equal(aviso.topic, 'aviso-sintetico');
        assert.equal(+aviso.delay, Date.parse(manana + 'T15:00:00-06:00') / 1000);
        return JSON.parse(await decrypt(key, aviso.message.slice(4)));
      };
      const recordatorio = await guardar({});
      assert.match(recordatorio.m, /Ábrela cuando sea mañana/);
      assert.equal(recordatorio.ir, 'parajon');
      await page.waitForFunction(f => JSON.parse(localStorage.getItem('cartas-recordadas') || '{}')['carta-manana'] === f, {}, manana);
      // Ya abierta: el recordatorio se reemplaza por uno que la app no muestra.
      assert.equal((await guardar({ o: Date.now() })).ir, 'chat');
      await page.waitForFunction(() => !('carta-manana' in JSON.parse(localStorage.getItem('cartas-recordadas') || '{}')));
    }

    step = 'intercambio privado';
    if (scenario.name === 'jon') {
      await checkSorteos(page, key);
    } else if (scenario.viewer === 'ella') {
      assert.equal(await page.$('#sorteos, #sorteosPlantilla, [data-acceso="sorteos"], #sorteoHistorial'), null);
      assert.equal(await page.evaluate(() => TABNAV.GRP.juntos.flatMap(g => g[2]).includes('sorteos')), false);
      await page.evaluate(() => IDX_OPEN());
      await page.type('.idx-p input', 'intercambio de regalos');
      await page.waitForFunction(() => document.querySelector('.idx-p input').value === 'intercambio de regalos'
        && /No encontré nada/.test(document.querySelector('.idx-p .idx-l').textContent));
      await page.keyboard.press('Escape');
      const query = new URLSearchParams(scenario.query);
      query.set('ir', 'sorteos');
      await page.goto(origin + '/index.html?' + query + '#k=' + key, { waitUntil: 'domcontentloaded' });
      await unlock(page, scenario.preview);
      await page.waitForFunction(() => TABNAV.cur() === 'inicio');
      assert.equal(await page.$('#sorteos, #sorteoHistorial'), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('sorteos-privados')), null);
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
  for (const file of ['index.html', 'sw.js', 'manifest.webmanifest', 'favicon.ico', 'icons']) {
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
  // SOLO=ale,jon o SOLO=sesion corre una parte, para repartir las pruebas en varios procesos.
  const solo = process.env.SOLO?.split(',');
  const elegidos = scenarios.filter(x => !solo || solo.includes(x.name));
  for (const scenario of elegidos) {
    await writeFile(fixture, scenario.name === 'jon' ? conApellidos : original);
    const errors = await runScenario(browser, origin, key, scenario, sharedPrefs, contenido);
    if (errors.size) {
      for (const error of errors) console.error(`✗ ${scenario.name} — ${error.replaceAll(key, '[llave temporal]')}`);
    } else {
      console.log(`✓ ${scenario.name}`);
      passed++;
    }
  }
  console.log(`${passed}/${elegidos.length} escenarios correctos. Capturas en tests/out/.`);
  if (passed !== elegidos.length) process.exitCode = 1;
  if (!solo || solo.includes('rutas')) {
    await checkLegacyRoutes(browser, origin, key);
    console.log('✓ Compatibilidad de las rutas retiradas');
  }
  if (!solo || solo.includes('sesion')) {
    await checkSesion(browser, origin, key);
    console.log('✓ Sesión única, MFA y datos privados');
  }
} catch (error) {
  console.error(`Prueba de humo: ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (directory) await rm(directory, { recursive: true, force: true });
}
// Puppeteer puede dejar temporizadores vivos varios minutos después de cerrar.
process.exit();
