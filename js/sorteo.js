// Lógica pura: sorteo, validación, contactos y links. Sin DOM, para poder testearla con Node.

export const MINIMO_PERSONAS = 3;

/** Entero al azar en [0, max), sin sesgo de módulo. */
function enteroAlAzar(max) {
  const limite = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limite);
  return buffer[0] % max;
}

/**
 * Devuelve un array donde resultado[i] es a quién le regala i, con resultado[i] !== i.
 * Mezcla y descarta hasta que nadie se toque a sí mismo: así todos los sorteos
 * válidos son igual de probables (en promedio alcanza con unos 3 intentos).
 */
export function sortear(cantidad) {
  if (cantidad < 2) throw new Error('Hacen falta al menos 2 personas para sortear.');
  const orden = Array.from({ length: cantidad }, (_, i) => i);
  do {
    for (let i = cantidad - 1; i > 0; i--) {
      const j = enteroAlAzar(i + 1);
      [orden[i], orden[j]] = [orden[j], orden[i]];
    }
  } while (orden.some((destino, i) => destino === i));
  return orden;
}

const FORMATO_EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export const emailValido = (email) => FORMATO_EMAIL.test(email);

/**
 * Pasa un número a formato internacional solo con dígitos (el que usa wa.me).
 * Sin código de país se toma como celular argentino. Devuelve null si no es válido.
 */
export function normalizarTelefono(texto) {
  const limpio = texto.trim();
  if (!/^\+?[\d\s().-]+$/.test(limpio)) return null;
  let digitos = limpio.replace(/\D/g, '');
  let internacional = limpio.startsWith('+');
  if (digitos.startsWith('00')) {
    digitos = digitos.slice(2);
    internacional = true;
  }

  if (!internacional) {
    digitos = digitos.replace(/^0/, '');
    if (/^1115\d{8}$/.test(digitos)) digitos = `11${digitos.slice(4)}`;
    if (digitos.length === 10) return /^(11|2|3)/.test(digitos) ? `549${digitos}` : null;
    if (digitos.length < 11) return null;
  }

  // WhatsApp necesita el 9 después del 54 en los celulares argentinos.
  if (/^54[^9]\d{9}$/.test(digitos)) digitos = `549${digitos.slice(2)}`;
  if (digitos.startsWith('54') && !/^549\d{10}$/.test(digitos)) return null;
  return /^[1-9]\d{7,14}$/.test(digitos) ? digitos : null;
}

/** Interpreta una lista pegada: una persona por línea, con los datos en cualquier orden. */
export function leerLista(texto) {
  return texto
    .split(/\r?\n/)
    .map((linea) => {
      let resto = linea;
      const extraer = (patron) => {
        const valor = resto.match(patron)?.[0] ?? '';
        if (valor) resto = resto.replace(valor, ' ; ');
        return valor.trim();
      };
      const email = extraer(/[^\s@<>,;]*@[^\s@<>,;]*/);
      const telefono = extraer(/\+?\(?\d[\d\s().-]{6,}\d/);
      const nombre = resto.replace(/[<>,;\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      return { nombre, email, telefono };
    })
    .filter((p) => p.nombre || p.email || p.telefono);
}

const claveNombre = (nombre) =>
  nombre.trim().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').toLowerCase();

/** Devuelve los errores que impiden sortear y los avisos que no. Cada uno apunta a una persona. */
export function validar(personas) {
  const errores = [];
  const avisos = [];
  const nombres = new Set();
  const contactos = new Map();

  for (const { id, nombre, email, telefono } of personas) {
    const error = (campo, texto) => errores.push({ id, campo, texto });

    if (!nombre.trim()) error('nombre', 'Falta el nombre.');
    else if (nombres.has(claveNombre(nombre)))
      error('nombre', 'Este nombre está repetido. Agregá un apellido o apodo.');
    nombres.add(claveNombre(nombre));

    if (!email.trim() && !telefono.trim()) error('email', 'Cargá un mail o un WhatsApp.');
    if (email.trim() && !emailValido(email.trim())) error('email', 'Este mail no es válido.');
    const numero = telefono.trim() && normalizarTelefono(telefono);
    if (numero === null)
      error('telefono', 'Este número no es válido. Escribilo con código de país, como +54 9 11 2345 6789.');

    for (const contacto of [email.trim().toLowerCase(), numero].filter(Boolean)) {
      if (contactos.has(contacto))
        avisos.push({ id, texto: `Tiene el mismo contacto que ${contactos.get(contacto)}.` });
      else contactos.set(contacto, nombre.trim());
    }
  }
  return { errores, avisos };
}

/**
 * Los nombres viajan codificados en el fragmento (#) del link, que el navegador no manda
 * a ningún servidor. Es para no leerlos de casualidad, no es cifrado.
 */
export function codificar(quienRegala, quienRecibe) {
  const bytes = new TextEncoder().encode(JSON.stringify([quienRegala, quienRecibe]));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export function decodificar(codigo) {
  try {
    const binario = atob(codigo.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
    const datos = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!Array.isArray(datos) || datos.length !== 2) return null;
    if (!datos.every((d) => typeof d === 'string' && d)) return null;
    return { quienRegala: datos[0], quienRecibe: datos[1] };
  } catch {
    return null;
  }
}

export function linkWhatsapp(telefono, nombre, link, mensaje) {
  const texto = [
    `¡Hola, ${nombre}! Ya se hizo el sorteo del amigo invisible.`,
    `Abrí tu papelito para ver a quién le regalás: ${link}`,
    mensaje,
    'No se lo cuentes a nadie.',
  ]
    .filter(Boolean)
    .join('\n\n');
  return `https://wa.me/${normalizarTelefono(telefono)}?text=${encodeURIComponent(texto)}`;
}
