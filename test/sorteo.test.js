import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sortear, normalizarTelefono, leerLista, validar, codificar, decodificar, linkWhatsapp,
} from '../js/sorteo.js';

test('nadie se toca a sí mismo y todos reciben exactamente un regalo', () => {
  for (let n = 2; n <= 30; n++) {
    for (let vez = 0; vez < 200; vez++) {
      const r = sortear(n);
      assert.ok(r.every((destino, i) => destino !== i));
      assert.deepEqual([...r].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i));
    }
  }
});

test('los 9 sorteos posibles entre 4 personas salen con la misma frecuencia', () => {
  const total = 45000;
  const veces = new Map();
  for (let i = 0; i < total; i++) {
    const k = sortear(4).join();
    veces.set(k, (veces.get(k) ?? 0) + 1);
  }
  assert.equal(veces.size, 9);
  for (const v of veces.values()) assert.ok(Math.abs(v - total / 9) < 500, `${v}`);
});

test('no sortea con menos de 2 personas', () => {
  assert.throws(() => sortear(1));
});

test('normaliza teléfonos', () => {
  const casos = {
    '+54 9 11 2345-6789': '5491123456789',
    '+54 11 2345 6789': '5491123456789',
    '5491123456789': '5491123456789',
    '11 2345 6789': '5491123456789',
    '011 15 2345-6789': '5491123456789',
    '(0351) 234-5678': '5493512345678',
    '+598 99 123 456': '59899123456',
    '0034 612 345 678': '34612345678',
    '+1 415 555 2671': '14155552671',
    '15 2345 6789': null,
    '2345 6789': null,
    '+54 9 11 2345': null,
    'hola': null,
  };
  for (const [entrada, esperado] of Object.entries(casos))
    assert.equal(normalizarTelefono(entrada), esperado, entrada);
});

test('lee listas pegadas con distintos formatos', () => {
  assert.deepEqual(
    leerLista('Ana, ana@mail.com, +54 9 11 2345-6789\n\nJuan Pérez <juan@mail.com>\nSofi\t11 2345 6789\r\nmaria@mail.com; María\nLeo, leo@'),
    [
      { nombre: 'Ana', email: 'ana@mail.com', telefono: '+54 9 11 2345-6789' },
      { nombre: 'Juan Pérez', email: 'juan@mail.com', telefono: '' },
      { nombre: 'Sofi', email: '', telefono: '11 2345 6789' },
      { nombre: 'María', email: 'maria@mail.com', telefono: '' },
      { nombre: 'Leo', email: 'leo@', telefono: '' },
    ],
  );
});

test('valida nombres, contactos y repetidos', () => {
  const p = (id, nombre, email = '', telefono = '') => ({ id, nombre, email, telefono });
  const { errores, avisos } = validar([
    p(1, 'José', 'a@b.com'),
    p(2, ' jose ', 'c@d.com'),
    p(3, '', 'e@f.com'),
    p(4, 'Sin contacto'),
    p(5, 'Mail mal', 'nada'),
    p(6, 'Tel mal', '', '123'),
    p(7, 'Comparte', 'A@b.com'),
  ]);
  assert.deepEqual(errores.map((e) => [e.id, e.campo]), [
    [2, 'nombre'], [3, 'nombre'], [4, 'email'], [5, 'email'], [6, 'telefono'],
  ]);
  assert.deepEqual(avisos.map((a) => a.id), [7]);
});

test('el link codifica y decodifica nombres con acentos y emojis, sin mostrarlos', () => {
  const codigo = codificar('Begoña', 'Iñaki 🎁');
  assert.match(codigo, /^[\w-]+$/);
  assert.deepEqual(decodificar(codigo), { quienRegala: 'Begoña', quienRecibe: 'Iñaki 🎁' });
  for (const roto of ['', 'abc', '***', codigo.slice(0, -6)]) assert.equal(decodificar(roto), null);
});

test('arma el link de WhatsApp sin el nombre de quien recibe', () => {
  const url = new URL(linkWhatsapp('11 2345 6789', 'Ana', `https://x.test/ver.html#${codificar('Ana', 'Beto')}`, 'Hasta $20.000 & algo'));
  assert.equal(url.pathname, '/5491123456789');
  assert.match(url.searchParams.get('text'), /Ana[\s\S]*ver\.html#[\s\S]*Hasta \$20\.000 & algo/);
  assert.doesNotMatch(url.searchParams.get('text'), /Beto/);
});
