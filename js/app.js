import {
  MINIMO_PERSONAS, sortear, validar, leerLista, codificar, linkWhatsapp,
} from './sorteo.js';

const $ = (id) => document.getElementById(id);
const CLAVE_ESTADO = 'amigo-invisible:estado';
const CLAVE_CONEXION = 'amigo-invisible:conexion';
const URL_SCRIPT = /^https:\/\/script\.google\.com\/(a\/)?macros\/.+\/exec$/;

const leer = (clave) => {
  try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; }
};
const guardar = (clave, valor) => {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento, sigue en memoria */ }
};

const personaVacia = () => ({ id: crypto.randomUUID(), nombre: '', email: '', telefono: '' });
const estadoInicial = () => ({
  personas: Array.from({ length: MINIMO_PERSONAS }, personaVacia),
  mensaje: '',
  // sorteo: { destinos: { idQuienRegala: idQuienRecibe }, envios: { id: { mail, whatsapp } } }
  sorteo: null,
});

let estado = leer(CLAVE_ESTADO) ?? estadoInicial();
let conexion = leer(CLAVE_CONEXION) ?? { url: '', clave: '' };
let enviando = false;

const guardarEstado = () => guardar(CLAVE_ESTADO, estado);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ---------- Lista ---------- */

function filaPersona(persona) {
  const li = $('tpl-persona').content.cloneNode(true).querySelector('li');
  li.dataset.id = persona.id;
  const quitar = li.querySelector('.quitar');
  const nombrarQuitar = () => quitar.setAttribute('aria-label', `Quitar a ${persona.nombre || 'esta persona'}`);
  nombrarQuitar();

  for (const input of li.querySelectorAll('input')) {
    input.value = persona[input.dataset.campo];
    input.addEventListener('input', () => {
      persona[input.dataset.campo] = input.value;
      input.removeAttribute('aria-invalid');
      li.querySelector('.error').textContent = '';
      $('error-lista').textContent = '';
      nombrarQuitar();
      guardarEstado();
    });
  }

  quitar.addEventListener('click', () => {
    const vecina = li.nextElementSibling ?? li.previousElementSibling;
    estado.personas = estado.personas.filter((p) => p !== persona);
    li.remove();
    guardarEstado();
    (vecina?.querySelector('input') ?? $('agregar')).focus();
  });
  return li;
}

function mostrarLista() {
  $('paso-envio').hidden = true;
  $('paso-lista').hidden = false;
  $('personas').replaceChildren(...estado.personas.map(filaPersona));
  $('mensaje').value = estado.mensaje;
  $('error-lista').textContent = '';
}

const estaVacia = (p) => !p.nombre.trim() && !p.email.trim() && !p.telefono.trim();

$('agregar').addEventListener('click', () => {
  const persona = personaVacia();
  estado.personas.push(persona);
  const fila = filaPersona(persona);
  $('personas').append(fila);
  guardarEstado();
  fila.querySelector('input').focus();
});

$('mostrar-pegar').addEventListener('click', () => {
  const abrir = $('pegar').hidden;
  $('pegar').hidden = !abrir;
  $('mostrar-pegar').setAttribute('aria-expanded', abrir);
  if (abrir) $('texto-pegar').focus();
});

$('sumar-lista').addEventListener('click', () => {
  const nuevas = leerLista($('texto-pegar').value);
  if (!nuevas.length) return $('texto-pegar').focus();
  estado.personas = [
    ...estado.personas.filter((p) => !estaVacia(p)),
    ...nuevas.map((p) => ({ ...personaVacia(), ...p })),
  ];
  guardarEstado();
  $('texto-pegar').value = '';
  $('pegar').hidden = true;
  $('mostrar-pegar').setAttribute('aria-expanded', 'false');
  mostrarLista();
  $('mostrar-pegar').focus();
});

$('mensaje').addEventListener('input', () => {
  estado.mensaje = $('mensaje').value;
  guardarEstado();
});

$('form-lista').addEventListener('submit', (e) => {
  e.preventDefault();
  for (const li of $('personas').children) {
    li.querySelector('.error').textContent = '';
    li.querySelectorAll('input').forEach((i) => i.removeAttribute('aria-invalid'));
  }

  const personas = estado.personas.filter((p) => !estaVacia(p));
  const { errores } = validar(personas);
  for (const { id, campo, texto } of errores) {
    const li = $('personas').querySelector(`[data-id="${id}"]`);
    const error = li.querySelector('.error');
    error.textContent = `${error.textContent} ${texto}`.trim();
    li.querySelector(`[data-campo="${campo}"]`).setAttribute('aria-invalid', 'true');
  }
  if (errores.length) {
    $('error-lista').textContent = 'Revisá los papelitos marcados.';
    return $('personas').querySelector('[aria-invalid]').focus();
  }
  if (personas.length < MINIMO_PERSONAS) {
    $('error-lista').textContent = `Hacen falta al menos ${MINIMO_PERSONAS} personas para sortear.`;
    return;
  }

  estado.personas = personas;
  hacerSorteo();
});

/* ---------- Sorteo y envío ---------- */

function hacerSorteo() {
  const ids = estado.personas.map((p) => p.id);
  const destinos = sortear(ids.length);
  estado.sorteo = {
    destinos: Object.fromEntries(ids.map((id, i) => [id, ids[destinos[i]]])),
    envios: Object.fromEntries(ids.map((id) => [id, {}])),
  };
  guardarEstado();
  mostrarEnvio();
  $('titulo-envio').focus();
}

function linkDe(persona) {
  const destino = estado.personas.find((p) => p.id === estado.sorteo.destinos[persona.id]);
  const url = new URL('ver.html', location.href);
  url.hash = codificar(persona.nombre.trim(), destino.nombre.trim());
  return url.href;
}

const conMail = () => estado.personas.filter((p) => p.email.trim());
const mailsPendientes = () => conMail().filter((p) => estado.sorteo.envios[p.id].mail !== 'enviado');
const algoEnviado = () => Object.values(estado.sorteo.envios)
  .some((e) => e.whatsapp || (e.mail && e.mail !== 'rechazado'));

function canal(contacto, textoEstado, tipo, textoBoton, alTocar) {
  const fila = document.createElement('div');
  fila.className = 'canal';
  const dato = document.createElement('span');
  dato.className = 'contacto';
  dato.textContent = contacto;
  const situacion = document.createElement('span');
  situacion.className = `situacion ${tipo}`;
  situacion.textContent = textoEstado;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'secundario';
  boton.textContent = textoBoton;
  boton.disabled = enviando;
  boton.addEventListener('click', alTocar);
  fila.append(dato, situacion, boton);
  return fila;
}

const ESTADOS_MAIL = {
  enviando: ['Enviando…', ''],
  enviado: ['Enviado', 'bien'],
  rechazado: ['No se envió', 'mal'],
  dudoso: ['Sin confirmar', 'mal'],
};

function papelitoDoblado(persona, avisos) {
  const li = $('tpl-doblado').content.cloneNode(true).querySelector('li');
  li.dataset.id = persona.id;
  li.querySelector('.para').textContent = persona.nombre.trim();
  li.querySelector('.aviso').textContent = avisos.filter((a) => a.id === persona.id).map((a) => a.texto).join(' ');
  const envio = estado.sorteo.envios[persona.id];
  const canales = li.querySelector('.canales');

  if (persona.email.trim()) {
    const [texto, tipo] = ESTADOS_MAIL[envio.mail] ?? ['', ''];
    const boton = canal(persona.email.trim(), texto, tipo, envio.mail ? 'Reenviar mail' : 'Enviar mail', () => enviarMails([persona]));
    canales.append(boton);
  }
  if (persona.telefono.trim()) {
    canales.append(canal(persona.telefono.trim(), envio.whatsapp ? 'Chat abierto' : '', 'bien', 'Abrir WhatsApp', () => {
      // Es un botón y no un link para que la dirección no aparezca al pasar el mouse.
      open(linkWhatsapp(persona.telefono, persona.nombre.trim(), linkDe(persona), estado.mensaje.trim()), '_blank', 'noopener');
      envio.whatsapp = 'abierto';
      guardarEstado();
      mostrarEnvio();
      $('doblados').querySelector(`[data-id="${persona.id}"] .canal:last-child button`).focus();
    }));
  }
  return li;
}

function mostrarEnvio() {
  $('paso-lista').hidden = true;
  $('paso-envio').hidden = false;

  const hayWhatsapp = estado.personas.some((p) => p.telefono.trim());
  $('resumen').textContent = [
    `Hay ${estado.personas.length} papelitos doblados y nadie se tocó a sí mismo.`,
    hayWhatsapp && 'Para WhatsApp, abrí cada chat y tocá enviar: el mensaje ya está escrito.',
  ].filter(Boolean).join(' ');

  const pendientes = mailsPendientes().length;
  $('panel-mail').hidden = !conMail().length;
  $('enviar-mails').hidden = !pendientes;
  $('enviar-mails').textContent = enviando ? 'Enviando…' : `Enviar ${plural(pendientes, 'mail', 'mails')}`;
  for (const id of ['enviar-mails', 'volver', 'resortear', 'borrar']) $(id).disabled = enviando;
  $('form-conexion').querySelector('button').disabled = enviando;

  const { avisos } = validar(estado.personas);
  $('doblados').replaceChildren(...estado.personas.map((p) => papelitoDoblado(p, avisos)));
}

/* ---------- Gmail, a través de Apps Script ---------- */

const conexionCompleta = () => URL_SCRIPT.test(conexion.url) && conexion.clave;

function avisarMail(texto, tipo = '') {
  $('estado-mail').textContent = texto;
  $('estado-mail').className = tipo;
}

/** Error con `dudoso` cuando el pedido salió pero no sabemos si el script lo procesó. */
async function llamarScript(datos) {
  let respuesta;
  try {
    // Como texto plano el navegador no hace un preflight, que Apps Script no responde.
    const r = await fetch(conexion.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...datos, clave: conexion.clave }),
    });
    respuesta = await r.json();
  } catch {
    throw Object.assign(
      new Error('El script no respondió como se esperaba. Revisá tu conexión, la URL y que el acceso sea para "Cualquier persona".'),
      { dudoso: true },
    );
  }
  if (!respuesta.ok) throw new Error(respuesta.error);
  return respuesta;
}

async function enviarMails(personas) {
  if (enviando) return;
  if (!conexionCompleta()) {
    $('conexion').open = true;
    avisarMail('Para mandar mails, primero conectá tu Gmail.', 'mal');
    return (URL_SCRIPT.test(conexion.url) ? $('clave-script') : $('url-script')).focus();
  }

  enviando = true;
  let enviados = 0;
  let falla = null;
  for (const [i, persona] of personas.entries()) {
    const envio = estado.sorteo.envios[persona.id];
    avisarMail(`Enviando ${i + 1} de ${personas.length}…`);
    // Se guarda como dudoso antes de mandar, por si se cierra la página en el medio.
    envio.mail = 'dudoso';
    guardarEstado();
    envio.mail = 'enviando';
    mostrarEnvio();
    try {
      await llamarScript({
        accion: 'enviar',
        para: persona.email.trim(),
        nombre: persona.nombre.trim(),
        link: linkDe(persona),
        mensaje: estado.mensaje.trim(),
      });
      envio.mail = 'enviado';
      enviados++;
    } catch (error) {
      envio.mail = error.dudoso ? 'dudoso' : 'rechazado';
      falla = error;
    }
    guardarEstado();
    // Si falla uno por la conexión, la clave o el límite, los demás fallarían igual.
    if (falla) break;
  }
  enviando = false;
  mostrarEnvio();

  if (falla) avisarMail(`${enviados ? `Enviados: ${enviados} de ${personas.length}. ` : ''}${falla.message}`, 'mal');
  else avisarMail(personas.length === 1 ? `Mail enviado a ${personas[0].nombre.trim()}.` : `Se enviaron los ${enviados} mails.`, 'bien');
}

$('enviar-mails').addEventListener('click', () => enviarMails(mailsPendientes()));

$('form-conexion').addEventListener('submit', async (e) => {
  e.preventDefault();
  conexion = { url: $('url-script').value.trim(), clave: $('clave-script').value.trim() };
  guardar(CLAVE_CONEXION, conexion);
  if (!URL_SCRIPT.test(conexion.url)) {
    avisarMail('La URL tiene que empezar con https://script.google.com/macros/ y terminar en /exec.', 'mal');
    return $('url-script').focus();
  }
  if (!conexion.clave) {
    avisarMail('Falta la clave que muestra el script al configurarlo.', 'mal');
    return $('clave-script').focus();
  }
  avisarMail('Probando la conexión…');
  try {
    const { disponibles } = await llamarScript({ accion: 'probar' });
    avisarMail(`Gmail conectado. Hoy podés mandar ${plural(disponibles, 'mail', 'mails')}.`, 'bien');
    $('conexion').open = false;
  } catch (error) {
    avisarMail(error.message, 'mal');
  }
});

/* ---------- Volver atrás ---------- */

function confirmar(titulo, texto, boton) {
  $('dialogo-titulo').textContent = titulo;
  $('dialogo-texto').textContent = texto;
  $('dialogo-si').textContent = boton;
  $('dialogo').returnValue = 'no';
  $('dialogo').showModal();
  return new Promise((listo) => {
    $('dialogo').addEventListener('close', () => listo($('dialogo').returnValue === 'si'), { once: true });
  });
}

const AVISO_ENVIADOS = 'Ya mandaste papelitos de este sorteo. Esos links van a seguir mostrando el resultado anterior, así que vas a tener que mandarles el nuevo a todos.';

$('resortear').addEventListener('click', async () => {
  if (algoEnviado() && !(await confirmar('¿Volver a sortear?', AVISO_ENVIADOS, 'Volver a sortear'))) return;
  avisarMail('');
  hacerSorteo();
  $('resumen').textContent = `Nuevo sorteo hecho. ${$('resumen').textContent}`;
});

$('volver').addEventListener('click', async () => {
  if (algoEnviado() && !(await confirmar('¿Cambiar la lista?', `Se descarta este sorteo. ${AVISO_ENVIADOS}`, 'Cambiar la lista'))) return;
  avisarMail('');
  estado.sorteo = null;
  guardarEstado();
  mostrarLista();
  $('titulo-lista').focus();
});

$('borrar').addEventListener('click', async () => {
  const texto = 'Se borran de este navegador la lista y el sorteo. No vas a poder reenviar ningún papelito. La conexión con Gmail queda guardada.';
  if (!(await confirmar('¿Borrar todo?', texto, 'Borrar todo'))) return;
  avisarMail('');
  estado = estadoInicial();
  guardarEstado();
  mostrarLista();
  $('titulo-lista').focus();
});

/* ---------- Inicio ---------- */

$('url-script').value = conexion.url;
$('clave-script').value = conexion.clave;
$('conexion').open = !conexionCompleta();
if (estado.sorteo) mostrarEnvio();
else mostrarLista();
