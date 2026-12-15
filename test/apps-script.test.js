import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const codigo = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');
const LINK = 'https://tapicer.github.io/amigo-invisible/ver.html#abc';

function montar({ clave = 'secreta', cupo = 100 } = {}) {
  const enviados = [];
  const contexto = vm.createContext({
    console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => clave }) },
    MailApp: {
      getRemainingDailyQuota: () => cupo - enviados.length,
      sendEmail: (para, asunto, texto, opciones) => enviados.push({ para, asunto, texto, ...opciones }),
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (texto) => ({ setMimeType: () => texto }),
    },
  });
  vm.runInContext(codigo, contexto);
  const post = (datos) => JSON.parse(contexto.doPost({ postData: { contents: JSON.stringify(datos) } }));
  return { enviados, post };
}

test('manda el mail y escapa el HTML', () => {
  const { enviados, post } = montar();
  const r = post({ clave: 'secreta', accion: 'enviar', para: 'a@b.com', nombre: '<b>Ana</b>', link: LINK, mensaje: '<i>x</i>' });
  assert.deepEqual(r, { ok: true, disponibles: 99 });
  assert.equal(enviados[0].para, 'a@b.com');
  assert.ok(enviados[0].texto.includes(LINK));
  assert.ok(enviados[0].htmlBody.includes('&lt;b&gt;Ana') && !enviados[0].htmlBody.includes('<i>'));
});

test('probar no manda nada', () => {
  const { enviados, post } = montar();
  assert.equal(post({ clave: 'secreta', accion: 'probar' }).ok, true);
  assert.equal(enviados.length, 0);
});

test('rechaza pedidos no válidos', () => {
  const bueno = { clave: 'secreta', accion: 'enviar', para: 'a@b.com', nombre: 'Ana', link: LINK };
  const casos = [
    [{}, { ...bueno, clave: 'otra' }, /clave/],
    [{ clave: null }, { ...bueno, clave: null }, /configurar/],
    [{}, { ...bueno, para: 'a@b.com,c@d.com' }, /mail no es válido/],
    [{}, { ...bueno, link: 'https://otro.test/' }, /link/],
    [{ cupo: 0 }, bueno, /límite diario/],
    [{}, { ...bueno, accion: 'otra' }, /desconocida/],
  ];
  for (const [opciones, pedido, error] of casos) {
    const { enviados, post } = montar(opciones);
    const r = post(pedido);
    assert.equal(r.ok, false);
    assert.match(r.error, error);
    assert.equal(enviados.length, 0);
  }
});
