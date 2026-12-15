import { decodificar } from './sorteo.js';

const $ = (id) => document.getElementById(id);
const datos = decodificar(location.hash.slice(1));

// Si se pega otro link en la misma pestaña solo cambia el #, y hay que volver a empezar.
addEventListener('hashchange', () => location.reload());

if (!datos) {
  $('pie').textContent = 'Este link está incompleto. Copialo entero del mensaje que recibiste, o pedile a quien organizó que te lo mande de nuevo.';
} else {
  $('para').textContent = datos.quienRegala;
  $('pie').textContent = `Tocá el papelito para abrirlo. Si no sos ${datos.quienRegala}, no espíes.`;
  $('papel').hidden = false;

  $('solapa').addEventListener('click', () => {
    $('nombre').textContent = datos.quienRecibe;
    $('papel').classList.add('abierto');
    $('solapa').disabled = true;
    $('anuncio').textContent = `Te tocó regalarle a ${datos.quienRecibe}.`;
    $('pie').textContent = 'No se lo cuentes a nadie. Podés volver a este link cuando quieras.';
  }, { once: true });
}
