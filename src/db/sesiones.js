// Sesiones de formación (tabla "eventos"): título, fecha, horas, lugar, rotación y notas.
import { db } from './database.js';
import { registroNuevo, ahora, normalizarHora } from './modelo.js';

const texto = (v) => String(v ?? '').trim();
// Hora en formato HH:MM; si no es válida se deja tal cual para que la validación avise
const hora = (v) => normalizarHora(v) ?? texto(v);
// Válida = ya está en HH:MM y es una hora posible (no vale "25:00")
const esHora = (v) => Boolean(v) && normalizarHora(v) === v;

/** Deja solo los campos permitidos. La rotación es opcional (null si no hay). */
function limpiar(datos) {
  return {
    titulo: texto(datos.titulo),
    fecha: texto(datos.fecha),
    horaInicio: hora(datos.horaInicio),
    horaFin: hora(datos.horaFin),
    lugar: texto(datos.lugar),
    rotacionId: texto(datos.rotacionId) || null,
    notas: texto(datos.notas),
  };
}

/** Devuelve un texto de error o null si los datos son válidos. */
export function validarSesion(datos) {
  const s = limpiar(datos);
  if (!s.titulo) return 'El título es obligatorio.';
  if (!s.fecha) return 'La fecha es obligatoria.';
  if ((s.horaInicio && !esHora(s.horaInicio)) || (s.horaFin && !esHora(s.horaFin))) {
    return 'Escribe las horas como 08:30 (o 830).';
  }
  if (s.horaFin && !s.horaInicio) return 'Si pones hora de fin, pon también la de inicio.';
  if (s.horaInicio && s.horaFin && s.horaFin <= s.horaInicio) return 'La hora de fin debe ser posterior a la de inicio.';
  return null;
}

export async function crearSesion(datos) {
  const error = validarSesion(datos);
  if (error) throw new Error(error);
  const sesion = registroNuevo(limpiar(datos));
  await db.eventos.add(sesion);
  return sesion;
}

export function obtenerSesion(id) {
  return db.eventos.get(id);
}

/** Todas las sesiones, por fecha (son pocas: se cargan de una vez para el calendario). */
export function listarSesiones() {
  return db.eventos.orderBy('fecha').toArray();
}

export async function editarSesion(id, datos) {
  const error = validarSesion(datos);
  if (error) throw new Error(error);
  const actualizados = await db.eventos.update(id, { ...limpiar(datos), updatedAt: ahora() });
  if (!actualizados) throw new Error('La sesión ya no existe.');
}

/** Borra la sesión. Sus apuntes y tareas NO se borran: solo dejan de estar ligados a ella. */
export function borrarSesion(id) {
  return db.transaction('rw', db.eventos, db.aprendizajes, db.tareas, async () => {
    await db.aprendizajes.where('sesionId').equals(id).modify({ sesionId: null });
    await db.tareas.where('sesionId').equals(id).modify({ sesionId: null });
    await db.eventos.delete(id);
  });
}

/** Cuántos apuntes tiene una sesión (para avisar antes de borrarla). */
export function contarApuntesDeSesion(id) {
  return db.aprendizajes.where('sesionId').equals(id).count();
}

/** Cuántas tareas tiene una sesión (para avisar antes de borrarla). */
export function contarTareasDeSesion(id) {
  return db.tareas.where('sesionId').equals(id).count();
}

/** Clave para ordenar por fecha y hora (sin hora cuenta como el principio del día). */
const claveOrden = (s) => `${s.fecha}T${s.horaInicio || '00:00'}`;

/**
 * Reparte las sesiones para la pestaña Sesiones:
 *   proximas: de hoy en adelante, la más cercana primero
 *   pasadas:  anteriores a hoy, la más reciente primero
 */
export function repartirSesiones(sesiones, hoy) {
  const proximas = sesiones.filter((s) => s.fecha >= hoy).sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));
  const pasadas = sesiones.filter((s) => s.fecha < hoy).sort((a, b) => claveOrden(b).localeCompare(claveOrden(a)));
  return { proximas, pasadas };
}

const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Sesiones cuyo título, lugar o notas contienen todas las palabras buscadas (sin distinguir tildes). */
export function filtrarSesiones(sesiones, texto) {
  const palabras = sinTildes(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return sesiones;
  return sesiones.filter((s) => {
    const donde = sinTildes(`${s.titulo} ${s.lugar} ${s.notas}`);
    return palabras.every((p) => donde.includes(p));
  });
}
