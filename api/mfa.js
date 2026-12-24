/* Segundo factor para entrar en un celular nuevo (códigos de 6 números de una app autenticadora, RFC 6238).
   No guarda nada: todo sale de MFA_SECRETO, que vive solo en las variables de Vercel, y de una clave al azar por persona.
   «alta» siempre crea una clave nueva, así que nadie puede volver a pedir el secreto de una que ya existe.
   «ver» entrega la parte del servidor solo con un código correcto, y es distinta para cada PIN («pv» sale de él):
   quien vea un código no puede llevarse nada con qué probar los PIN por su cuenta.
   Si MFA_SECRETO cambia, nadie podrá entrar en un celular nuevo con lo que ya tenía. */
const crypto = require('node:crypto');

const PAGINAS = new Set(['https://jonatan-montiel.github.io', 'https://ale-meses.vercel.app', 'https://nuestrolugar.vercel.app']);
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const MAX = 5, ESPERA = 5 * 60e3;
const intentos = new Map();

const deriva = (uso, kid) => crypto.createHmac('sha256', process.env.MFA_SECRETO).update(uso + ':' + kid).digest();
const semilla = kid => deriva('totp', kid).subarray(0, 20);
function base32(bytes) {
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  return bits.match(/.{5}/g).map(x => ALFABETO[parseInt(x, 2)]).join('');
}
function totp(clave, paso) {
  const cuenta = Buffer.alloc(8);
  cuenta.writeBigUInt64BE(BigInt(paso));
  const h = crypto.createHmac('sha1', clave).update(cuenta).digest(), i = h[19] & 15;
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1e6).padStart(6, '0');
}
function correcto(kid, codigo) {
  const clave = semilla(kid), paso = Math.floor(Date.now() / 30000);
  let ok = false;
  for (const d of [-1, 0, 1]) if (crypto.timingSafeEqual(Buffer.from(totp(clave, paso + d)), Buffer.from(codigo))) ok = true;
  return ok;
}

module.exports = async (req, res) => {
  const origen = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (!PAGINAS.has(origen)) return res.status(403).json({ error: 'origen' });
  res.setHeader('Access-Control-Allow-Origin', origen);
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'método' });
  if (!/^[0-9a-f]{64}$/.test(process.env.MFA_SECRETO || '')) return res.status(503).json({ error: 'configurar' });
  let b = null;
  try { b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch {}
  if (b?.a === 'alta') {
    const kid = crypto.randomBytes(16).toString('hex');
    return res.status(200).json({ kid, secreto: base32(semilla(kid)) });
  }
  if (b?.a !== 'ver' || !/^[0-9a-f]{32}$/.test(b.kid) || !/^\d{6}$/.test(b.codigo) || !/^[A-Za-z0-9+/]{43}=$/.test(b.pv)) return res.status(400).json({ error: 'datos' });
  // Freno por clave mientras esta copia de la función siga viva. También cuentan los códigos correctos: el PIN pudo no serlo.
  const f = intentos.get(b.kid), sigue = f && Date.now() < f.hasta;
  if (sigue && f.n >= MAX) return res.status(429).json({ error: 'espera' });
  if (intentos.size > 1000) intentos.clear();
  intentos.set(b.kid, { n: (sigue ? f.n : 0) + 1, hasta: Date.now() + ESPERA });
  if (!correcto(b.kid, b.codigo)) {
    await new Promise(r => setTimeout(r, 1000));
    return res.status(401).json({ error: 'código' });
  }
  return res.status(200).json({ parte: deriva('parte', b.kid + ':' + b.pv).toString('base64') });
};
