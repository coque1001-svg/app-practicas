// Sesiones de formación (tabla "eventos"): título, fecha, horas, lugar, rotación y notas.
import { db } from './database.js';
import { registroNuevo, ahora } from './modelo.js';

const texto = (v) => String(v ?? '').trim();

/** Deja solo los campos permitidos. La rotación es opcional (null si no hay). */
function limpiar(datos) {
  return {
    titulo: texto(datos.titulo),
    fecha: texto(datos.fecha),
    horaInicio: texto(datos.horaInicio),
    horaFin: texto(datos.horaFin),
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

export function borrarSesion(id) {
  return db.eventos.delete(id);
}
