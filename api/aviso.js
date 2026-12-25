/* Envía a ntfy.sh los avisos de la página. Desde el 16 de diciembre de 2026 ntfy rechaza lo que
   publica directamente un sitio web y pide hacerlo desde un servidor propio:
   https://blog.ntfy.sh/2026/12/16/abuse-cross-site-publishing/
   Solo atiende a nuestras páginas (Origin frena a otros sitios, no a un programa: aquí no pongas tokens) y a los canales de
   AVISO_CANALES: sus SHA-256 separados por comas, que copia el editor. Sin esa variable acepta cualquiera, como antes. No guarda ni registra nada; los textos llegan cifrados (nl1:…). */
const crypto = require('node:crypto');

const PAGINAS = new Set(['https://jonatan-montiel.github.io', 'https://ale-meses.vercel.app', 'https://nuestrolugar.vercel.app']);
const MAX = 4096;

function permitido(topic) {
  const canales = (process.env.AVISO_CANALES || '').trim();
  return !canales || canales.split(/[\s,]+/).includes(crypto.createHash('sha256').update(topic).digest('hex'));
}
const texto = (v, max) => typeof v === 'string' && v.length <= max;
function limpiar(b) {
  if (!b || typeof b !== 'object' || !/^[A-Za-z0-9_-]{1,64}$/.test(b.topic) || !texto(b.message, MAX) || !b.message) return null;
  const r = { topic: b.topic, message: b.message };
  if (texto(b.title, 200)) r.title = b.title;
  if (Number.isInteger(b.priority) && b.priority >= 1 && b.priority <= 5) r.priority = b.priority;
  if (Array.isArray(b.tags) && b.tags.length <= 5 && b.tags.every(t => texto(t, 40))) r.tags = b.tags;
  if (texto(String(b.delay ?? ''), 20) && b.delay) r.delay = String(b.delay);
  // Otro aviso programado con la misma clave reemplaza al anterior.
  if (/^[A-Za-z0-9_-]{1,64}$/.test(b.sequence_id ?? '')) r.sequence_id = b.sequence_id;
  // Un aviso solo puede abrir nuestras páginas.
  try { if (b.click && PAGINAS.has(new URL(b.click).origin)) r.click = b.click; } catch {}
  return r;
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
  let aviso = null;
  try { aviso = limpiar(typeof req.body === 'string' ? JSON.parse(req.body) : req.body); } catch {}
  if (!aviso) return res.status(400).json({ error: 'aviso' });
  if (!permitido(aviso.topic)) return res.status(403).json({ error: 'canal' });
  try {
    const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(aviso), signal: AbortSignal.timeout(8000) });
    const j = await r.json().catch(() => ({}));
    return res.status(r.status).json(r.ok ? { id: j.id, time: j.time } : { error: 'ntfy', code: j.code });
  } catch {
    return res.status(502).json({ error: 'ntfy' });
  }
};
