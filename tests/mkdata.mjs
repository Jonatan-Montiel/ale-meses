import { randomBytes, webcrypto } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

export const fotosHumo = ['#3a6ea5', '#a55a3a', '#52845a'].map(color =>
  'data:image/svg+xml;base64,' + Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="600" height="750" fill="' + color + '"/></svg>',
  ).toString('base64'));

// Contenido histórico sintético para comprobar el ciclo completo de publicación.
export const camposRetiradosHumo = {
  carta: 'Carta anterior de prueba.',
  razones: ['Una razón anterior'],
  fortunas: ['Una fortuna anterior'],
  diario: { entrada: 'Entrada anterior', fotos: [] },
  capsula: { texto: 'Cápsula anterior' },
  rasca: { titulo: 'Premio anterior' },
  whatsapp: { mensajes: [] },
  mensajesDia: ['Mensaje de humo en formato original'],
  programados: [
    { id: 'mensaje-archivado', campo: 'mensajesDia', t: 'Mensaje archivado', desde: '2099-01-01',
      voz: { g: '1'.repeat(32), mt: 'audio/webm', d: 12 } },
  ],
  ocultas: { cartames: 'ella', capsula: 'dos', bingo: 'dos', parajon: 'ella', 'pj-rasca': 'dos', 'p-vernos': 'dos' },
  fechasVer: { luna: 'siempre' },
};

export async function makeData(html, destination) {
  const defaults = html.match(/^const DEFAULTS = (.+);\s*$/m);
  if (!defaults) throw new Error('Falta la línea JSON de DEFAULTS en index.html');

  const data = JSON.parse(defaults[1]);
  Object.assign(data, {
    ella: 'Ale',
    yo: 'Jon',
    pin: '0000',
    inicio: '2025-03-14',
    cumple: '2027-05-02',
    cumpleYo: '2027-08-20',
    fotos: fotosHumo,
    nombreCompleto: { yo: 'Jon Sintético Prueba', ella: '' },
    ...camposRetiradosHumo,
    kanban: { ...data.kanban, gist: 'gmain', token: 'tok-prueba' },
    // Canal sintético: ntfy está simulado y la prueba cuenta los avisos que salen.
    avisos: { ...(data.avisos || {}), ntfyElla: 'aviso-sintetico' },
  });

  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = await webcrypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const encrypted = await webcrypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, cipher, Buffer.from(JSON.stringify(data)),
  );
  await writeFile(destination, Buffer.concat([iv, Buffer.from(encrypted)]));
  return key.toString('base64url');
}
