// Prueba la función api/mfa.js sin red, con un secreto sintético.
import assert from 'node:assert/strict';
import mfa from '../api/mfa.js';
import { codigo } from './totp.mjs';

const origin = 'https://ale-meses.vercel.app';
async function pedir(body, { de = origin, method = 'POST' } = {}) {
  const r = {};
  const res = { setHeader() {}, status(s) { r.status = s; return res; }, json(j) { r.json = j; }, end() {} };
  await mfa({ headers: { origin: de }, method, body }, res);
  return r;
}
// Vector del RFC 6238 (59 s, SHA-1).
assert.equal(codigo('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59000), '287082');

assert.equal((await pedir({ a: 'alta' })).status, 503);
process.env.MFA_SECRETO = 'ab'.repeat(32);
assert.equal((await pedir({ a: 'alta' }, { de: 'https://malo.example' })).status, 403);
assert.equal((await pedir({ a: 'alta' }, { method: 'GET' })).status, 405);
const { json: uno } = await pedir({ a: 'alta' }), { json: dos } = await pedir({ a: 'alta', kid: uno.kid });
assert.notEqual(uno.kid, dos.kid);
assert.notEqual(uno.secreto, dos.secreto);
const pv = 'A'.repeat(43) + '=';
for (const mala of [{}, { a: 'ver' }, { a: 'ver', kid: uno.kid, codigo: '12345', pv }, { a: 'ver', kid: uno.kid, codigo: '123456' }, { a: 'ver', kid: 'x', codigo: '123456', pv }])
  assert.equal((await pedir(mala)).status, 400);
const bien = await pedir({ a: 'ver', kid: uno.kid, codigo: codigo(uno.secreto), pv });
assert.equal(bien.status, 200);
assert.equal(Buffer.from(bien.json.parte, 'base64').length, 32);
assert.deepEqual(await pedir({ a: 'ver', kid: uno.kid, codigo: codigo(uno.secreto, Date.now() - 30000), pv }), bien);
assert.equal((await pedir({ a: 'ver', kid: uno.kid, codigo: codigo(uno.secreto, Date.now() - 300000), pv })).status, 401);
// Con otro PIN la parte es otra, y el freno cuenta también los códigos correctos.
assert.notEqual((await pedir({ a: 'ver', kid: uno.kid, codigo: codigo(uno.secreto), pv: 'B' + pv.slice(1) })).json.parte, bien.json.parte);
assert.equal((await pedir({ a: 'ver', kid: uno.kid, codigo: codigo(uno.secreto), pv })).status, 200);
assert.equal((await pedir({ a: 'ver', kid: uno.kid, codigo: codigo(uno.secreto), pv })).status, 429);
const viejo = codigo(dos.secreto, Date.now() - 600000);
const varios = [];
for (let i = 0; i < 5; i++) varios.push((await pedir({ a: 'ver', kid: dos.kid, codigo: viejo, pv })).status);
assert.deepEqual(varios, [401, 401, 401, 401, 401]);
assert.equal((await pedir({ a: 'ver', kid: dos.kid, codigo: codigo(dos.secreto), pv })).status, 429);
console.log('✓ segundo factor');
