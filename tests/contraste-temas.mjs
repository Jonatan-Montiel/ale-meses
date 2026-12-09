import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/css/01-base-temas.css', import.meta.url), 'utf8');
const bloque = css.split(':root {')[1].split('}')[0];
const vars = Object.fromEntries([...bloque.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => m.slice(1)));

function rgb(color) {
  assert.match(color, /^#[0-9a-f]{6}$/i);
  return color.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
}

function luminancia(color) {
  return rgb(color).reduce((total, v, i) =>
    total + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
}
function contraste(a, b) {
  const x = luminancia(a), y = luminancia(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

assert.equal(vars.fondo, '#000000');
assert.equal(vars['fondo-imagen'], 'none');

const superficies = ['fondo', 'superficie', 'superficie-2'];
const pares = [
  ['texto', superficies],
  ['texto-suave', superficies],
  ['acento', superficies],
  ['dorado', superficies],
  ['exito-texto', superficies],
  ['peligro-texto', superficies],
  ['acento-texto', ['acento-fondo']],
  ['texto', ['acento-fondo']],
];
const fila = { Tema: 'negro' };
for (const [texto, fondos] of pares) {
  const valor = Math.min(...fondos.map(fondo => contraste(vars[texto], vars[fondo])));
  const nombre = `${texto} / ${fondos.length === 1 ? fondos[0] : 'superficies'}`;
  assert.ok(valor >= 4.5, `Negro, ${nombre}: ${valor.toFixed(2)} < 4.5`);
  fila[nombre] = valor.toFixed(2);
}
console.table([fila]);
