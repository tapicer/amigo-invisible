/**
 * Amigo invisible: manda los mails desde tu cuenta de Gmail.
 * Instrucciones de instalación en el README del repo.
 */

// Solo se mandan links a este sitio. Cambialo si publicás la página en otra dirección.
const SITIO = 'https://tapicer.github.io/amigo-invisible/';

const FORMATO_EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

/** Ejecutala una vez desde el editor: pide los permisos y muestra la clave en el registro. */
function configurar() {
  const propiedades = PropertiesService.getScriptProperties();
  let clave = propiedades.getProperty('CLAVE');
  if (!clave) {
    clave = Utilities.getUuid();
    propiedades.setProperty('CLAVE', clave);
  }
  console.log('Tu clave: ' + clave);
  console.log('Mails disponibles hoy: ' + MailApp.getRemainingDailyQuota());
}

function doPost(e) {
  try {
    const datos = JSON.parse(e.postData.contents);
    const clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
    if (!clave) throw new Error('Falta ejecutar la función "configurar" en Apps Script.');
    if (datos.clave !== clave) throw new Error('La clave no es correcta.');

    if (datos.accion === 'enviar') enviarMail(datos);
    else if (datos.accion !== 'probar') throw new Error('Acción desconocida.');

    return responder({ ok: true, disponibles: MailApp.getRemainingDailyQuota() });
  } catch (error) {
    return responder({ ok: false, error: error.message });
  }
}

function enviarMail(datos) {
  const para = String(datos.para || '');
  const nombre = String(datos.nombre || '').slice(0, 100);
  const link = String(datos.link || '');
  const mensaje = String(datos.mensaje || '').slice(0, 500);

  if (!FORMATO_EMAIL.test(para)) throw new Error('El mail no es válido.');
  if (link.indexOf(SITIO) !== 0) throw new Error('El link no es de ' + SITIO);
  if (MailApp.getRemainingDailyQuota() < 1) {
    throw new Error('Llegaste al límite diario de mails de Gmail. Probá de nuevo mañana.');
  }

  const texto = [
    '¡Hola, ' + nombre + '! Ya se hizo el sorteo del amigo invisible.',
    'Abrí tu papelito para ver a quién le regalás: ' + link,
    mensaje,
    'No se lo cuentes a nadie.',
  ].filter(Boolean).join('\n\n');

  const html =
    '<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a2e9e;max-width:480px">' +
    '<p style="font-size:22px;font-weight:bold">¡Hola, ' + escapar(nombre) + '!</p>' +
    '<p>Ya se hizo el sorteo del amigo invisible. Abrí tu papelito para ver a quién le regalás.</p>' +
    '<p style="margin:28px 0"><a href="' + escapar(link) + '" style="background:#1a2e9e;color:#ffffff;' +
    'padding:14px 22px;border-radius:6px;text-decoration:none;font-weight:bold">Abrir mi papelito</a></p>' +
    (mensaje ? '<p style="white-space:pre-line">' + escapar(mensaje) + '</p>' : '') +
    '<p>No se lo cuentes a nadie.</p></div>';

  MailApp.sendEmail(para, 'Tu papelito del amigo invisible', texto, {
    name: 'Amigo invisible',
    htmlBody: html,
  });
}

function escapar(texto) {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function responder(datos) {
  return ContentService.createTextOutput(JSON.stringify(datos)).setMimeType(ContentService.MimeType.JSON);
}
