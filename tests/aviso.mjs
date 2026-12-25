// Prueba la función api/aviso.js sin red.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import aviso from '../api/aviso.js';

const enviados = [];
let estado = 200;
globalThis.fetch = async (url, o) => {
  enviados.push({ url, body: JSON.parse(o.body) });
  return new Response(JSON.stringify(estado === 200 ? { id: 'abc', time: 1, topic: 'secreto' } : { code: 42908 }), { status: estado });
};
async function pedir({ origin = 'https://ale-meses.vercel.app', method = 'POST', body } = {}) {
  const r = { headers: {} };
  const res = {
    setHeader(k, v) { r.headers[k] = v; }, status(s) { r.status = s; return res; },
    json(j) { r.json = j; }, end() {},
  };
  await aviso({ headers: { origin }, method, body }, res);
  return r;
}
const bueno = { topic: 'prueba-1', title: 'Nuestro lugar', message: 'nl1:AAAA', priority: 4 };

for (const origin of ['https://jonatan-montiel.github.io', 'https://ale-meses.vercel.app', 'https://nuestrolugar.vercel.app']) {
  const r = await pedir({ origin, body: JSON.stringify(bueno) });
  assert.deepEqual([r.status, r.json, r.headers['Access-Control-Allow-Origin']], [200, { id: 'abc', time: 1 }, origin]);
  assert.deepEqual(enviados.pop(), { url: 'https://ntfy.sh/', body: bueno });
}
for (const origin of [undefined, 'null', 'https://malo.example', 'https://ale-meses.vercel.app.malo.example']) {
  const r = await pedir({ origin: origin ?? '', body: bueno });
  assert.equal(r.status, 403);
  assert.equal(r.headers['Access-Control-Allow-Origin'], undefined);
}
for (const body of [undefined, '{', {}, { ...bueno, topic: '../otro' }, { ...bueno, message: '' }, { ...bueno, message: 'x'.repeat(4097) }]) {
  assert.equal((await pedir({ body })).status, 400);
}
assert.equal((await pedir({ method: 'OPTIONS' })).status, 204);
assert.equal((await pedir({ method: 'GET' })).status, 405);
assert.equal(enviados.length, 0);
await pedir({ body: { ...bueno, click: 'https://malo.example/', actions: [{}], attach: 'https://malo.example/x' } });
assert.deepEqual(enviados.pop().body, bueno);
const click = 'https://ale-meses.vercel.app/?ir=actualizar';
await pedir({ body: { ...bueno, click } });
assert.equal(enviados.pop().body.click, click);
const programado = { ...bueno, delay: '1900000000', sequence_id: 'carta-abc' };
await pedir({ body: programado });
assert.deepEqual(enviados.pop().body, programado);
await pedir({ body: { ...bueno, sequence_id: '../otro' } });
assert.deepEqual(enviados.pop().body, bueno);
const sha = t => createHash('sha256').update(t).digest('hex');
process.env.AVISO_CANALES = [sha('otro'), sha('prueba-1')].join(',');
assert.equal((await pedir({ body: bueno })).status, 200);
enviados.pop();
const ajeno = await pedir({ body: { ...bueno, topic: 'canal-ajeno' } });
assert.deepEqual([ajeno.status, ajeno.json, enviados.length], [403, { error: 'canal' }, 0]);
delete process.env.AVISO_CANALES;
estado = 429;
assert.equal((await pedir({ body: bueno })).status, 429);
console.log('✓ envío de avisos');
