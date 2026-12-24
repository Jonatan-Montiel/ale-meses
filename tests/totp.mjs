import { createHmac } from 'node:crypto';

// Implementación aparte, como la de una app autenticadora.
export function codigo(secreto, t = Date.now()) {
  let bits = '';
  for (const c of secreto) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0');
  const clave = Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2)));
  const m = Buffer.alloc(8);
  m.writeUInt32BE(Math.floor(t / 30000), 4);
  const h = createHmac('sha1', clave).update(m).digest(), i = h[19] & 15;
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1e6).padStart(6, '0');
}
