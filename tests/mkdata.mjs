import { randomBytes, webcrypto } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

export const fotosHumo = ['#3a6ea5', '#a55a3a', '#52845a'].map(color =>
  'data:image/svg+xml;base64,' + Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="600" height="750" fill="' + color + '"/></svg>',
  ).toString('base64'));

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
    pantallaDia: { ella: true, yo: true },
    // Fotos sintéticas (rectángulos de color) para el perfil y sus «Publicaciones».
    fotos: fotosHumo,
    // Secciones DUO ocultas: no deben aparecer en «Para…» de Configuración.
    // Nombre completo solo para Jon: Ale usa su nombre corto junto a la foto.
    nombreCompleto: { yo: 'Jon Sintético Prueba', ella: '' },
    ocultas: { ...(data.ocultas || {}), cartames: 'ella', capsula: 'dos', bingo: 'dos', 'p-vernos': 'dos', 'p-secreto': 'dos' },
    // Sin modo noche: entre 11 pm y 5 am cambiaría el tema y la prueba dependería de la hora.
    modoNoche: { ...(data.modoNoche || {}), on: false },
    mensajesDia: ['Mensaje de humo en formato original'],
    programados: [
      { id: 'mensaje-publicado', campo: 'mensajesDia', t: 'Mensaje de humo publicado', desde: '2000-01-01' },
      { id: 'mensaje-futuro', campo: 'mensajesDia', t: 'Mensaje de humo futuro', desde: '2099-01-01' },
    ],
    cartaSola: 'Una carta de humo con un zafiro.',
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
