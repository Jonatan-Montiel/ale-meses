import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const fuente = ruta => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const motor = runInNewContext(fuente('../src/js/00-tema-inicial.js') + '\ntemaMotor', {
  matchMedia: () => ({ matches: false }),
  localStorage: { getItem: () => null },
  document: { body: { dataset: {}, toggleAttribute() {}, classList: { toggle() {} } } },
});
const css = fuente('../src/css/01-base-temas.css');

function rgb(color) {
  if (color.startsWith('#')) {
    return color.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
  }
  const hsl = color.match(/^hsl\((\S+) (\S+)% (\S+)%\)$/);
  assert.ok(hsl, `Color inválido: ${color}`);
  const [h, s, l] = hsl.slice(1).map(Number);
  const a = s / 100 * Math.min(l / 100, 1 - l / 100);
  return [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
}

function luminancia(color) {
  return rgb(color).reduce((total, v, i) =>
    total + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
}
function contraste(a, b) {
  const x = luminancia(a), y = luminancia(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const filas = [];
function revisar(tema, vars) {
  const pares = [
    ['Texto/fondo', 'texto', 'fondo', 4.5],
    ['Texto/superficie', 'texto', 'superficie', 4.5],
    ['Texto suave/mín.', 'texto-suave', ['fondo', 'superficie', 'superficie-2'], 4.5],
    ['Acento/botón', 'acento-texto', 'acento-fondo', 4.5],
    ['Superficie/fondo', 'superficie', 'fondo', 1.13],
  ];
  const fila = { Tema: tema };
  for (const [nombre, a, fondos, minimo] of pares) {
    const valor = Math.min(...[fondos].flat().map(b => contraste(vars['--' + a], vars['--' + b])));
    assert.ok(valor >= minimo, `${tema}, ${nombre}: ${valor.toFixed(2)} < ${minimo}`);
    fila[nombre] = valor.toFixed(2);
  }
  filas.push(fila);
}

for (const t of ['oceano-claro', 'bosque-claro']) {
  const bloque = css.split(`[data-t=${t}] {`)[1].split('}')[0];
  revisar(t, Object.fromEntries([...bloque.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m => m.slice(1))));
}
for (const c of ['#e85d84', '#1e88e5', '#2e7d32', '#ffeb3b', '#000000', '#ffffff']) {
  for (const claro of [false, true]) {
    revisar(`${c} ${claro ? 'claro' : 'oscuro'}`, motor.paleta(c, claro).vars);
  }
}
console.table(filas);
