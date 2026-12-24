// Prueba las reglas del asistente de «Mi día» sin navegador.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { interpretar } = new Function(await readFile(new URL('../src/js/40-asistente.js', import.meta.url), 'utf8') + ';return ASISTENTE')();
const ahora = new Date(2026, 11, 24, 10, 30); // jueves
const casos = [
  ['Recuérdame pagar la luz el viernes a las 5', { k: 'rec', t: 'Pagar la luz', f: '2026-12-25', h: '17:00', rep: '' }],
  ['Recuérdame mañana a las 8 de la mañana llamar al doctor', { k: 'rec', t: 'Llamar al doctor', f: '2026-12-25', h: '08:00', rep: '' }],
  ['recuérdame mañana en la mañana sacar la basura', { k: 'rec', t: 'Sacar la basura', f: '2026-12-25', h: '09:00', rep: '' }],
  ['Recuérdame comprar leche mañana', { k: 'rec', t: 'Comprar leche', f: '2026-12-25', h: '', rep: '' }],
  ['Recuérdame en 20 minutos apagar el horno', { k: 'rec', t: 'Apagar el horno', f: '2026-12-24', h: '10:50', rep: '' }],
  ['Avísame en una hora y media que salga', { k: 'rec', t: 'Salga', f: '2026-12-24', h: '12:00', rep: '' }],
  ['Recuérdame tomar la pastilla todos los días a las 9 p. m.', { k: 'rec', t: 'Tomar la pastilla', f: '2026-12-24', h: '21:00', rep: 'dia' }],
  ['Recuérdame sacar la basura los martes a las 7:30 de la noche', { k: 'rec', t: 'Sacar la basura', f: '2026-12-29', h: '19:30', rep: 'semana' }],
  ['Recuérdame pagar la renta el 5 de cada mes a las 10', { k: 'rec', t: 'Pagar la renta', f: '2027-01-05', h: '10:00', rep: 'mes' }],
  ['Recuérdame felicitar a Luis cada 8 de marzo a las 9 am', { k: 'rec', t: 'Felicitar a Luis', f: '2027-03-08', h: '09:00', rep: 'anio' }],
  ['Pon un recordatorio para ir al banco pasado mañana al mediodía', { k: 'rec', t: 'Ir al banco', f: '2026-12-26', h: '12:00', rep: '' }],
  ['Cita con el dentista el 15 de enero a las cuatro y media', { k: 'rec', t: 'Cita con el dentista', f: '2027-01-15', h: '16:30', rep: '' }],
  ['Recuérdame a las 8 cenar', { k: 'rec', t: 'Cenar', f: '2026-12-24', h: '20:00', rep: '' }],
  ['Recuérdame a las 11 la junta', { k: 'rec', t: 'La junta', f: '2026-12-24', h: '11:00', rep: '' }],
  ['Recuérdame a la una y cuarto comer', { k: 'rec', t: 'Comer', f: '2026-12-24', h: '13:15', rep: '' }],
  ['Recuérdame esta noche cerrar el gas', { k: 'rec', t: 'Cerrar el gas', f: '2026-12-24', h: '20:00', rep: '' }],
  ['Recuérdame brindar hoy a las 12 de la noche', { k: 'rec', t: 'Brindar', f: '2026-12-25', h: '00:00', rep: '' }],
  ['Recuérdame la vacuna en dos semanas a las 17:45', { k: 'rec', t: 'La vacuna', f: '2027-01-07', h: '17:45', rep: '' }],
  ['Gasté 250 en el súper', { k: 'gasto', t: 'Súper', n: '250.00', f: '2026-12-24', c: 'Comida' }],
  ['Gasté $1,250.50 de gasolina ayer', { k: 'gasto', t: 'Gasolina', n: '1250.50', f: '2026-12-23', c: 'Transporte' }],
  ['Pagué 800 pesos de la luz el lunes', { k: 'gasto', t: 'Luz', n: '800.00', f: '2026-12-21', c: 'Casa' }],
  ['Pagué el 15 de diciembre 2 mil 300 de renta', { k: 'gasto', t: 'Renta', n: '2300.00', f: '2026-12-15', c: 'Casa' }],
  ['Compré pan por 40', { k: 'gasto', t: 'Pan', n: '40.00', f: '2026-12-24', c: 'Comida' }],
  ['Agrega un gasto de 99 pesos con 90 centavos de Spotify', { k: 'gasto', t: 'Spotify', n: '99.90', f: '2026-12-24', c: 'Gustos' }],
  ['120 pesos de tacos', { k: 'gasto', t: 'Tacos', n: '120.00', f: '2026-12-24', c: 'Comida' }],
  ['Mi licencia vence el 12 de marzo', { k: 'venc', t: 'Licencia', f: '2027-03-12' }],
  ['El seguro del coche vence el 3 de mayo de 2028', { k: 'venc', t: 'Seguro del coche', f: '2028-05-03' }],
  ['La garantía de la lavadora vence pronto', { k: 'venc', t: 'Garantía de la lavadora pronto', f: '' }],
  ['Anota que el doctor cambió la cita', { k: 'nota', t: 'El doctor cambió la cita', b: 'El doctor cambió la cita' }],
  ['Agrega comprar croquetas', { k: 'pend', t: 'Comprar croquetas' }],
  ['Tengo que lavar el coche', { k: 'pend', t: 'Lavar el coche' }],
  ['Agrega el pendiente de llevar la ropa el sábado', { k: 'pend', t: 'Llevar la ropa el sábado' }],
  ['Nuevo hábito: tomar agua', { k: 'hab', t: 'Tomar agua' }],
  ['Comprar pañales', { k: 'pend', t: 'Comprar pañales' }],
  ['Agrega leche, huevos y pan a la lista del súper', { k: 'lista', t: 'Leche\nHuevos\nPan', c: 'super' }],
  ['Pon focos en la lista de la casa', { k: 'lista', t: 'Focos', c: 'casa' }],
  ['A la lista del viaje agrega bloqueador y sombreros', { k: 'lista', t: 'Bloqueador\nSombreros', c: 'viaje' }],
  ['Lista del súper: jabón, arroz', { k: 'lista', t: 'Jabón\nArroz', c: 'super' }],
  ['Agrega a la lista tortillas', { k: 'lista', t: 'Tortillas', c: 'super' }],
  ['Agrega la peli Interestelar', { k: 'peli', t: 'Interestelar' }],
  ['Agrega Interestelar a las pelis', { k: 'peli', t: 'Interestelar' }],
  ['Queremos ver la serie Dark', { k: 'peli', t: 'Dark' }],
  ['Queremos aprender a hacer pan', { k: 'apr', t: 'Aprender a hacer pan' }],
  ['Aprender a bailar salsa juntos', { k: 'apr', t: 'Aprender a bailar salsa' }],
  ['Nuevo plan: ir a ver las luciérnagas', { k: 'plan', t: 'Ir a ver las luciérnagas' }],
  ['Queremos ir a Tlaxcala', { k: 'plan', t: 'Ir a Tlaxcala' }],
  ['Agrega ir al museo a nuestros planes', { k: 'plan', t: 'Ir al museo' }],
  ['Agrega al calendario cena con mis papás el sábado a las 8', { k: 'ev', t: 'Cena con mis papás', f: '2026-12-26', h: '20:00', rep: '', ff: '' }],
  ['Pon en el calendario el viaje a Oaxaca del 10 al 14 de enero', { k: 'ev', t: 'El viaje a Oaxaca', f: '2027-01-10', h: '', rep: '', ff: '2027-01-14' }],
  ['Evento: vacaciones del 28 de diciembre al 3 de enero', { k: 'ev', t: 'Vacaciones', f: '2026-12-28', h: '', rep: '', ff: '2027-01-03' }],
  ['Tenemos cita con el banco el lunes a las 10', { k: 'ev', t: 'Cita con el banco', f: '2026-12-28', h: '10:00', rep: '', ff: '' }],
  ['Queremos ir al cine el sábado a las 7', { k: 'ev', t: 'Ir al cine', f: '2026-12-26', h: '19:00', rep: '', ff: '' }],
  ['Agrega al calendario el aniversario de mis papás cada 8 de marzo', { k: 'ev', t: 'El aniversario de mis papás', f: '2027-03-08', h: '', rep: 'anio', ff: '' }],
  ['Tenemos que comprar un sillón', { k: 'pend', t: 'Comprar un sillón' }],
  ['Recuérdame agregar leche a la lista del súper mañana', { k: 'rec', t: 'Agregar leche a la lista del súper', f: '2026-12-25', h: '', rep: '' }],
  ['Quiero aprender inglés', { k: 'pend', t: 'Quiero aprender inglés' }],
  // Formas indirectas de pedirlo: el título es solo lo que hay que hacer.
  ['crea un recordatorio que sea Llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '', h: '', rep: '' }],
  ['Créame un recordatorio que se llame llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '', h: '', rep: '' }],
  ['crea un recordatorio que me recuerde llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '', h: '', rep: '' }],
  ['quiero que me pongas un recordatorio para llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '', h: '', rep: '' }],
  ['¿Puedes crear un recordatorio para llamar a Ale?', { k: 'rec', t: 'Llamar a Ale', f: '', h: '', rep: '' }],
  ['hola puedes por favor crear un recordatorio para llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '', h: '', rep: '' }],
  ['quiero que me recuerdes llamar a Ale mañana a las 5', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['me puedes recordar llamar a Ale mañana a las 5', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['crea un recordatorio para mañana a las 5 que sea llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['crea un recordatorio con el nombre de llamar a Ale para mañana a las 5', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['recuérdame que mañana a las 5 tengo que llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['no me dejes olvidar llamar a Ale mañana a las 5', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['mañana a las 5 ponme un recordatorio para llamar a Ale', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-25', h: '17:00', rep: '' }],
  ['agenda una cita con el dentista el martes a las 4', { k: 'rec', t: 'Cita con el dentista', f: '2026-12-29', h: '16:00', rep: '' }],
  ['crea un recordatorio llamada con el banco mañana a las 10', { k: 'rec', t: 'Llamada con el banco', f: '2026-12-25', h: '10:00', rep: '' }],
  ['recuérdame llamar a Ale al rato', { k: 'rec', t: 'Llamar a Ale', f: '2026-12-24', h: '', rep: '' }],
  ['recuérdame ver qué sea mejor para la casa', { k: 'rec', t: 'Ver qué sea mejor para la casa', f: '', h: '', rep: '' }],
  ['quiero agregar un pendiente que sea comprar focos', { k: 'pend', t: 'Comprar focos' }],
  ['recuérdame mañana a las 12 del día ir al banco', { k: 'rec', t: 'Ir al banco', f: '2026-12-25', h: '12:00', rep: '' }],
  ['anota queso crema y pan en la lista del súper', { k: 'lista', t: 'Queso crema\nPan', c: 'super' }],
  ['necesito hacer la tarea', { k: 'pend', t: 'Hacer la tarea' }],
  ['agrega un hábito que sea tomar agua', { k: 'hab', t: 'Tomar agua' }],
  ['crea un plan que se llame ir a la playa', { k: 'plan', t: 'Ir a la playa' }],
  ['quiero agregar una película que sea Dune', { k: 'peli', t: 'Dune' }],
  ['crea una lista del súper que sea leche y pan', { k: 'lista', t: 'Leche\nPan', c: 'super' }],
  ['crea un gasto de 150 pesos que sea café', { k: 'gasto', t: 'Café', n: '150.00', f: '2026-12-24', c: 'Comida' }],
  ['toma nota de que el coche hace ruido', { k: 'nota', t: 'El coche hace ruido', b: 'El coche hace ruido' }],
  ['¿Cuánto gasté este mes?', null],
  ['Borra el pendiente de la luz', null],
  ['   ', null],
  ['Ver película mañana en la noche', { k: 'rec', t: 'Ver película', f: '2026-12-25', h: '20:00', rep: '' }],
  ['El viernes recuérdame pagar el agua a las 3', { k: 'rec', t: 'Pagar el agua', f: '2026-12-25', h: '15:00', rep: '' }],
  ['Gasté mil doscientos cincuenta pesos en ropa', { k: 'gasto', t: 'Ropa', n: '1250.00', f: '2026-12-24', c: 'Gustos' }],
  ['Gasté doscientos en 2 cafés', { k: 'gasto', t: '2 cafés', n: '200.00', f: '2026-12-24', c: 'Comida' }],
  ['Compré 2 cafés por 90', { k: 'gasto', t: '2 cafés', n: '90.00', f: '2026-12-24', c: 'Comida' }],
  ['Compré unos zapatos en 899.99', { k: 'gasto', t: 'Zapatos', n: '899.99', f: '2026-12-24', c: 'Gustos' }],
];
const fallas = [];
for (const [frase, espera] of casos) {
  try { assert.deepEqual(interpretar(frase, ahora), espera); } catch { fallas.push([frase, interpretar(frase, ahora), espera]); }
}
for (const [f, da, espera] of fallas) console.error('✗ ' + f, '\n  da    ', da, '\n  espera', espera);
assert.equal(fallas.length, 0);
for (const f of ['tomar agua cada 8 horas', 'despertar de lunes a viernes a las 7', 'regar cada lunes y jueves a las 8']) {
  const r = interpretar('Recuérdame ' + f, ahora);
  assert.ok(r.aviso && !r.rep, f);
  assert.doesNotMatch(r.t, /cada|viernes|jueves/);
}
// La persona puede cambiar el tipo sin volver a decirlo.
assert.deepEqual(interpretar('Comprar leche mañana a las 6', ahora, 'pend'), { k: 'pend', t: 'Comprar leche mañana a las 6' });
assert.equal(interpretar('Gasté 250 en el súper', ahora, 'nota').k, 'nota');
console.log('✓ asistente');
