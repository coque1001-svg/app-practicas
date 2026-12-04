// Reglas comunes a todos los registros de la app.

/**
 * Versión del FORMATO de datos (no de la app). Si algún día cambia la forma
 * de guardar algo, se sube este número y el importador convierte lo antiguo.
 */
export const FORMAT_VERSION = 5;

/** Tipos de rotación. */
export const TIPOS_ROTACION = { troncal: 'Troncal', rotacion: 'Rotación' };

/**
 * Lleva una rotación guardada con el formato 1 al formato 2 (modifica el objeto).
 * La usan la migración de la base de datos y la importación de copias antiguas,
 * para que las dos conviertan exactamente igual.
 */
export function rotacionAFormato2(r) {
  if (r.tipo !== 'troncal' && r.tipo !== 'rotacion') r.tipo = 'rotacion';
  if (!Array.isArray(r.horarios)) r.horarios = [];
  return r;
}

/**
 * Lleva un apunte (tabla aprendizajes) al formato 3 (modifica el objeto):
 * gana título y sesión; rotación y sesión vacías quedan en null.
 * La usan la migración de la base de datos y la importación de copias antiguas.
 */
export function apunteAFormato3(a) {
  if (typeof a.titulo !== 'string') a.titulo = '';
  if (!a.sesionId) a.sesionId = null;
  if (!a.rotacionId) a.rotacionId = null;
  if (!Array.isArray(a.etiquetas)) a.etiquetas = [];
  return a;
}

/**
 * Lleva un apunte al formato 5 (modifica el objeto): gana repasar (la ⭐, false por defecto).
 * Las etiquetas ya existían desde el formato 1 (lista de textos); se asegura que sea una lista.
 */
export function apunteAFormato5(a) {
  if (typeof a.repasar !== 'boolean') a.repasar = false;
  if (!Array.isArray(a.etiquetas)) a.etiquetas = [];
  return a;
}

/** Prioridades de las tareas y con cuántos días de antelación avisan. */
export const PRIORIDADES = { alta: 'Alta', normal: 'Normal', baja: 'Baja' };
export const DIAS_AVISO = { alta: 7, normal: 3, baja: 0 };

/**
 * Lleva una tarea al formato 4 (modifica el objeto): gana sesión y prioridad;
 * fecha límite, rotación y sesión vacías quedan en null.
 * La usan la migración de la base de datos y la importación de copias antiguas.
 */
export function tareaAFormato4(t) {
  if (!t.sesionId) t.sesionId = null;
  if (!t.rotacionId) t.rotacionId = null;
  if (!t.fechaLimite) t.fechaLimite = null;
  if (!(t.prioridad in PRIORIDADES)) t.prioridad = 'normal';
  if (t.estado !== 'hecha') t.estado = 'pendiente';
  if (typeof t.notas !== 'string') t.notas = '';
  return t;
}

/** Módulos con datos. Cada uno es una tabla y se puede exportar por separado. */
export const MODULOS = ['rotaciones', 'horas', 'tareas', 'aprendizajes', 'festivos', 'eventos'];

export const NOMBRES_MODULOS = {
  rotaciones: 'Rotaciones',
  horas: 'Horas',
  tareas: 'Tareas',
  aprendizajes: 'Apuntes', // la tabla conserva su nombre original
  festivos: 'Festivos',
  eventos: 'Sesiones de formación',
};

/**
 * Identificador único (UUID v4). Usa el del navegador si existe; si no
 * (p. ej. probando por la red local sin HTTPS), lo genera con números aleatorios seguros.
 */
export function nuevoId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Fecha y hora actual en formato ISO (p. ej. "2026-12-01T09:30:00.000Z"). */
export function ahora() {
  return new Date().toISOString();
}

/** Añade id, createdAt y updatedAt a un registro nuevo. */
export function registroNuevo(campos) {
  const t = ahora();
  return { id: nuevoId(), ...campos, createdAt: t, updatedAt: t };
}

/**
 * Convierte lo que se escribe en un campo de hora en "HH:MM".
 * Acepta "8:30", "08:30", "830", "0830", "8" (→ 08:00), "8.30" o "8h30".
 * Devuelve '' si está vacío y null si no es una hora válida.
 */
export function normalizarHora(valor) {
  const t = String(valor ?? '').trim();
  if (!t) return '';
  let h;
  let m;
  const partes = t.match(/^(\d{1,2})\s*[:.h]\s*(\d{1,2})$/i);
  if (partes) {
    h = partes[1];
    m = partes[2].padStart(2, '0');
  } else if (/^\d{1,4}$/.test(t)) {
    if (t.length <= 2) [h, m] = [t, '00'];
    else [h, m] = [t.slice(0, -2), t.slice(-2)];
  } else {
    return null;
  }
  if (Number(h) > 23 || Number(m) > 59) return null;
  return `${h.padStart(2, '0')}:${m}`;
}

/**
 * Formatea una hora MIENTRAS se escribe con el teclado numérico (que no tiene ":").
 *   "0" → "0" · "08" → "08:" · "083" → "08:3" · "0830" → "08:30"
 *   Si empieza por 3-9 se entiende la hora de una cifra: "8" → "08:" · "830" → "08:30"
 * borrando = true cuando se pulsa la tecla de borrar: no se vuelve a añadir el ":" final
 * (si no, "08:" no se podría borrar nunca).
 */
export function mascaraHora(valor, borrando = false) {
  let cifras = String(valor ?? '').replace(/\D/g, '');
  if (/^[3-9]/.test(cifras)) cifras = `0${cifras}`;
  cifras = cifras.slice(0, 4);
  if (cifras.length < 2) return cifras;
  if (cifras.length === 2) return borrando ? cifras : `${cifras}:`;
  return `${cifras.slice(0, 2)}:${cifras.slice(2)}`;
}

/** Suma (o resta) días a una fecha "AAAA-MM-DD" y devuelve otra en el mismo formato. */
export function sumarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias));
  return f.toISOString().slice(0, 10);
}

/** Convierte "2026-12-01" en "01/12/2026" para mostrarlo. */
export function fechaLegible(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}
