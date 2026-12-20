import assert from 'node:assert/strict';
import { randomUUID, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';

const token = process.env.GIST_TEST_TOKEN?.trim();
const gist = process.env.GIST_TEST_ID?.trim();
if (!token || !gist) {
  console.log('Sin gist de prueba: se omite');
  process.exit(0);
}

let phase = 'preparar la prueba';
let status;
const stop = new AbortController();
const file = 'nl-prueba-' + randomUUID() + '.bin';
const read = path => readFile(new URL('../src/js/' + path, import.meta.url), 'utf8');
let cleanup;
try {
  assert.match(gist, /^[0-9a-f]+$/i);
  const endpoint = 'https://api.github.com/gists/' + gist;
  const key = await webcrypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const [gg, shared, cryptoSource, utils] = await Promise.all([
    read('06-datos-compartidos.js'), read('07-ruleta-y-avisos.js'),
    read('44-carga-del-contenido.js'), read('01-utilidades.js'),
  ]);
  const store = shared.slice(shared.indexOf('function SHARED('), shared.indexOf('const PEND='));
  const cryptoLines = cryptoSource.split('\n').filter(line => /^async function (encBuf|decBuf)\(/.test(line));
  const b64 = utils.split('\n').find(line => line.startsWith('const b64='));
  let race;
  let headers;
  let patches = 0;

  async function request(device, url, options = {}) {
    const target = new URL(url);
    assert.equal(target.origin + target.pathname, endpoint);
    const patch = options.method === 'PATCH';
    const collision = race;
    if (patch) {
      headers = options.headers;
      assert.deepEqual(Object.keys(JSON.parse(options.body).files), [file]);
      const first = collision && !collision.started.has(device);
      if (first) {
        collision.started.add(device);
        // Ambos ya leyeron el mismo estado. Ordena los PATCH reales y deja que
        // los dos clientes verifiquen hasta después de la segunda escritura.
        await collision.ready.promise;
        if (device === 1) {
          await collision.firstPatch.promise;
          await delay(1000, undefined, { signal: stop.signal });
        }
      }
      if (!cleanup) cleanup = async () => {
        const response = await fetch(endpoint, {
          method: 'PATCH', headers, body: JSON.stringify({ files: { [file]: null } }),
          signal: AbortSignal.timeout(10000), redirect: 'error',
        });
        if (!response.ok) status = response.status;
        return response.ok;
      };
      patches++;
      const response = await send(url, options);
      if (first) (device === 0 ? collision.firstPatch : collision.secondPatch).resolve();
      return response;
    }
    if (collision?.started.has(device)) await collision.secondPatch.promise;
    return send(url, options);
  }
  async function send(url, options) {
    const response = await fetch(url, {
      ...options, redirect: 'error', signal: AbortSignal.any([stop.signal, AbortSignal.timeout(15000)]),
    });
    if (!response.ok) status = response.status;
    return response;
  }
  const devices = [0, 1].map(device => {
    const storage = new Map();
    const context = createContext({
      C: { kanban: { token, gist } }, PV_MODE: false, window: new EventTarget(), document: new EventTarget(),
      AbortSignal, Event, TextEncoder, TextDecoder, atob, btoa, crypto: webcrypto, getKey: () => key,
      lruBlobs: () => new Map(), fetch: (url, options) => request(device, url, options),
      localStorage: {
        getItem: name => storage.get(name),
        setItem: (name, value) => storage.set(name, value),
        removeItem: name => storage.delete(name),
      },
      datosLocales: name => JSON.parse(storage.get(name) || '[]'),
      // Controla el arranque: la prueba solicita todas las lecturas frescas.
      setTimeout: (fn, ms) => ms === 400 ? undefined : setTimeout(fn, ms).unref(),
      clearTimeout, file,
      // La actualización automática depende de la pantalla; aquí solo se prueban escrituras y lecturas.
      alLlegarDatos: () => {},
    });
    return runInContext([b64, ...cryptoLines, gg, store,
      "({ GG, list: SHARED(file, 'p', 'prueba-cache', 20, () => {}) })",
    ].join('\n'), context);
  });
  const add = (device, id, u) => new Promise(resolve => devices[device].list.add({ id, a: u, u }, resolve));
  const pull = () => devices[0].GG.pull(file, true);
  phase = 'guardar y leer en fresco';
  const deadline = setTimeout(() => stop.abort(), 55000);
  try {
    const exercise = async () => {
      await add(0, 'base', 1);
      assert.equal((await pull()).p.find(x => x.id === 'base')?.u, 1);

      phase = 'provocar y reparar la carrera';
      race = { started: new Set(), ready: Promise.withResolvers(),
        firstPatch: Promise.withResolvers(), secondPatch: Promise.withResolvers() };
      const before = patches;
      const writes = [add(0, 'a', 2), add(1, 'b', 3)];
      while (race.started.size < 2) await delay(25, undefined, { signal: stop.signal });
      race.ready.resolve();
      await Promise.all(writes);
      assert.ok(patches - before >= 3 && patches - before <= 6);
      assert.ok(devices[0].GG.contains([{ id: 'base', u: 1 }, { id: 'a', u: 2 }, { id: 'b', u: 3 }], (await pull()).p));
    };
    await Promise.race([exercise(), new Promise((_, reject) => {
      stop.signal.addEventListener('abort', () => reject(new Error()), { once: true });
    })]);
  } finally {
    clearTimeout(deadline);
  }
  console.log('Gist de prueba: escritura, lectura fresca y reparación de la carrera verificadas');
} catch {
  console.error('Gist de prueba: falló ' + phase + (status ? ' (HTTP ' + status + ')' : ''));
  process.exitCode = 1;
} finally {
  stop.abort();
  if (cleanup) {
    try {
      if (!await cleanup()) throw new Error();
    } catch {
      console.error('Gist de prueba: no se pudo retirar el archivo temporal');
      process.exitCode = 1;
    }
  }
}
