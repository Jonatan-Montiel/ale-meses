import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import puppeteer from 'puppeteer-core';

const html = await readFile(new URL('../sorteo.html', import.meta.url), 'utf8');
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)[1];
const hash = tag => createHash('sha256').update(html.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))[1]).digest('base64');
assert.equal(csp, `default-src 'none'; script-src 'sha256-${hash('script')}'; style-src 'sha256-${hash('style')}'; base-uri 'none'; form-action 'none'`);
const chrome = process.env.CHROME || [
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
assert.ok(chrome, 'No se encontró Chrome. Define CHROME con la ruta al ejecutable.');
const server = createServer((request, response) => {
  if (request.url !== '/sorteo.html') return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
});
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
const url = `http://127.0.0.1:${server.address().port}/sorteo.html`;
const enlace = x => Buffer.from(JSON.stringify(x)).toString('base64url');
const regalo = { v: 1, i: '1'.repeat(32), s: 'Fiesta 🎁', p: '<b>Persona</b> 🙂', o: ['Prueba uno', '<img src=x> 🦊', 'Prueba tres'], r: 1 };
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: chrome, headless: true,
    args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:1'],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  await page.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/Content Security Policy/.test(message.text())) errors.push(message.text()); });
  await page.goto(url + '#' + enlace(regalo));
  assert.equal(await page.$eval('#saludo', el => el.textContent), 'Hola, ' + regalo.p);
  assert.equal(await page.$eval('#nombre', el => el.textContent), regalo.s);
  assert.equal(await page.$eval('#resultado', el => el.textContent), '');
  assert.equal(await page.$('h1 b, img'), null);
  await page.click('#girar');
  await page.waitForSelector('#secreto:not([hidden])');
  assert.equal(await page.$eval('#resultado[role=status]', el => el.textContent), 'Te tocó regalarle a ' + regalo.o[regalo.r]);
  assert.equal(await page.$('img'), null);
  // Comprueba el ángulo bajo la flecha además del texto anunciado.
  const ángulo = await page.$eval('canvas', el => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return (Math.atan2(m.b, m.a) * 180 / Math.PI + 360) % 360;
  });
  assert.ok(Math.abs(ángulo - (360 - (regalo.r + .5) * 360 / regalo.o.length)) < .01);
  await page.reload();
  assert.equal(await page.$eval('#girar', el => el.hidden), true);
  assert.equal(await page.$eval('#giraste:not([hidden])', el => el.textContent), 'Ya giraste');
  assert.equal(await page.$eval('#resultado', el => el.textContent), '');
  await page.click('#ver');
  assert.equal(await page.$eval('#resultado', el => el.textContent), 'Te tocó regalarle a ' + regalo.o[regalo.r]);
  for (const hash of ['%%%', enlace({ ...regalo, r: 3 }), enlace({ ...regalo, o: ['Uno'] })]) {
    await page.evaluate(hash => { location.hash = hash; }, hash);
    await page.waitForSelector('#error:not([hidden])');
    assert.equal(await page.$eval('#resultado', el => el.textContent), '');
    await page.evaluate(hash => { location.hash = hash; }, enlace(regalo));
    await page.waitForSelector('#giraste:not([hidden])');
  }
  await page.evaluate(hash => { location.hash = hash; }, enlace({ ...regalo, i: '2'.repeat(32), r: 0 }));
  await page.waitForSelector('#girar:not([hidden])');
  assert.equal(await page.$eval('#resultado', el => el.textContent), '');
  assert.deepEqual(errors, []);
  console.log('Sorteos: CSP, giro, recarga y enlaces correctos.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
