import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
  { name: 'ale', viewer: 'ella', theme: 'vino', query: '' },
  { name: 'jon', viewer: 'yo', theme: 'noche', query: '', identifyJon: true },
  { name: 'editar', viewer: 'yo', theme: 'noche', query: '?editar' },
  { name: 'previa', viewer: 'ella', theme: 'vino', query: '?ver=ella&pv=1', identifyJon: true, preview: true },
];
const tabs = ['inicio', 'nosotros', 'cartas', 'juegos', 'planes'];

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

async function runScenario(browser, origin, key, scenario) {
  const context = await browser.createBrowserContext();
  const errors = new Set();
  let page;
  let step = 'arranque';
  try {
    page = await context.newPage();
    page.setDefaultTimeout(8000);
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
    await installMocks(page, origin, scenario.preview, errors);
    await page.evaluateOnNewDocument(({ theme, identifyJon }) => {
      localStorage.setItem('tema', theme);
      if (identifyJon) localStorage.setItem('yo-soy', 'yo');
    }, scenario);
    await page.goto(`${origin}/index.html${scenario.query}#k=${key}`, { waitUntil: 'domcontentloaded' });
    await checkCsp(page);

    step = 'desbloqueo';
    await page.waitForSelector('nav.tabbar button[data-k="inicio"]');
    if (!scenario.preview) {
      const zero = await page.waitForSelector('#lock .pad button::-p-text(0)', { visible: true });
      for (let digit = 0; digit < 4; digit++) await zero.click();
    }
    await page.waitForSelector('#lock', { hidden: true });
    const state = await page.evaluate(() => ({ theme: document.body.dataset.t || 'vino' }));
    assert.deepEqual(state, { theme: scenario.theme });

    step = 'bienvenida';
    await page.waitForSelector('#hoyOv.open #hoyBtn', { visible: true });
    await page.$eval('#hoyBtn', button => button.click());
    assert.equal(await page.$('#novedades[open]'), null, 'Novedades no debe tapar la bienvenida');
    await page.waitForFunction(() => !document.querySelector('#hoyOv.open'));
    if (scenario.name === 'ale' || scenario.name === 'jon') {
      const novedades = await page.waitForSelector('#novedades[open]');
      const info = await novedades.evaluate(dialog => ({
        foco: dialog.contains(document.activeElement),
        respaldo: dialog.textContent.includes('respaldo cada semana'),
        visto: localStorage.getItem('novedades-v'),
      }));
      assert.deepEqual(info, { foco: true, respaldo: scenario.viewer === 'yo', visto: '1' });
      if (scenario.name === 'jon') await page.evaluate(() => history.back());
      else await page.keyboard.press('Escape');
      await page.waitForSelector('#novedades', { hidden: true });
    } else {
      assert.equal(await page.evaluate(() => localStorage.getItem('novedades-v')), null);
    }
    const arranques = await page.evaluate(() => JSON.parse(localStorage.getItem('arranque-ms') || '[]'));
    assert.equal(arranques.length, scenario.preview ? 0 : 1);
    if (arranques.length) {
      const [{ t, carga, boot, listo, lite }] = arranques;
      assert.ok(t > 0 && carga >= 0 && boot >= carga && listo >= 0 && typeof lite === 'boolean');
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
        await page.waitForNetworkIdle({ idleTime: 100, timeout: 8000 });
        await checkStructure(page, step);
      }
    }

    step = 'temas';
    const temaAnterior = await page.evaluate(() => ({
      guardado: localStorage.getItem('tema'), efectivo: document.body.dataset.t,
    }));
    await page.evaluate(() => TEMA_OPEN());
    await page.waitForSelector('.th-sheet.open', { visible: true });
    await page.click('.th-op[aria-label="Océano claro"]');
    assert.equal(await page.$eval('body', body => body.dataset.t), 'oceano-claro');
    await page.goBack();
    await page.waitForSelector('.th-sheet.open', { hidden: true });
    assert.equal(await page.$eval('body', body => body.dataset.t), temaAnterior.efectivo);
    assert.equal(await page.evaluate(() => localStorage.getItem('tema')), temaAnterior.guardado);
    await page.evaluate(() => TEMA_OPEN());
    await page.waitForSelector('.th-sheet.open', { visible: true });
    for (const [theme, label] of [['bosque', 'Bosque'], ['galaxia', 'Galaxia']]) {
      await page.$$eval('.th-grid button', (buttons, name) => {
        buttons.find(button => button.getAttribute('aria-label') === name).click();
      }, label);
      assert.equal(await page.$eval('body', body => body.dataset.t), theme);
      await checkStructure(page, label);
    }
    await page.screenshot({ path: join(output, `${scenario.name}-temas.png`) });
    assert.equal(await page.evaluate(() => localStorage.getItem('tema')), temaAnterior.guardado);
    await page.click('.th-sheet.open .th-listo button');
    assert.equal(await page.evaluate(() => localStorage.getItem('tema')),
      scenario.preview ? temaAnterior.guardado : 'galaxia');
    await page.$eval('nav.tabbar button[data-k="inicio"]', button => button.click());
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 });
    await page.screenshot({ path: join(output, `${scenario.name}-inicio.png`) });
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
  for (const scenario of scenarios) {
    const errors = await runScenario(browser, origin, key, scenario);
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
