// Tareas: cosas pendientes (dudas para el tutor, trabajos, lecturas…), con fecha límite
// y prioridad opcionales, ligadas si se quiere a una sesión y/o una rotación.
import { db } from './database.js';
import { registroNuevo, ahora, sumarDias, PRIORIDADES, DIAS_AVISO } from './modelo.js';

const texto = (v) => String(v ?? '').trim();

/** Deja solo los campos permitidos. */
function limpiar(datos) {
  return {
    titulo: texto(datos.titulo),
    notas: texto(datos.notas),
    fechaLimite: texto(datos.fechaLimite) || null,
    prioridad: datos.prioridad in PRIORIDADES ? datos.prioridad : 'normal',
    sesionId: texto(datos.sesionId) || null,
    rotacionId: texto(datos.rotacionId) || null,
  };
}

/** Devuelve un texto de error o null si los datos son válidos. */
export function validarTarea(datos) {
  const t = limpiar(datos);
  if (!t.titulo) return 'El título es obligatorio.';
  if (t.fechaLimite && !/^\d{4}-\d{2}-\d{2}$/.test(t.fechaLimite)) return 'La fecha límite no es válida.';
  return null;
}

export async function crearTarea(datos) {
  const error = validarTarea(datos);
  if (error) throw new Error(error);
  const tarea = registroNuevo({ ...limpiar(datos), estado: 'pendiente' });
  await db.tareas.add(tarea);
  return tarea;
}

export function obtenerTarea(id) {
  return db.tareas.get(id);
}

/** No cambia el estado (para eso, marcarTarea). */
export async function editarTarea(id, datos) {
  const error = validarTarea(datos);
  if (error) throw new Error(error);
  const actualizados = await db.tareas.update(id, { ...limpiar(datos), updatedAt: ahora() });
  if (!actualizados) throw new Error('La tarea ya no existe.');
}

/** Marca una tarea como hecha (true) o pendiente (false). */
export async function marcarTarea(id, hecha) {
  await db.tareas.update(id, { estado: hecha ? 'hecha' : 'pendiente', updatedAt: ahora() });
}

export function borrarTarea(id) {
  return db.tareas.delete(id);
}

export function listarTareas() {
  return db.tareas.toArray();
}

/** Tareas de una sesión o de una rotación. */
export function tareasDe(campo, id) {
  return db.tareas.where(campo).equals(id).toArray();
}

/**
 * Situación de una tarea pendiente respecto a su fecha límite (hoy = "AAAA-MM-DD"):
 *   'vencida' (ya pasó) · 'hoy' · 'pronto' (dentro de los días de aviso de su prioridad) · null
 * Alta avisa 7 días antes, normal 3 y baja solo el mismo día.
 */
export function avisoTarea(t, hoy) {
  if (t.estado === 'hecha' || !t.fechaLimite) return null;
  if (t.fechaLimite < hoy) return 'vencida';
  if (t.fechaLimite === hoy) return 'hoy';
  const dias = DIAS_AVISO[t.prioridad] ?? DIAS_AVISO.normal;
  return t.fechaLimite <= sumarDias(hoy, dias) ? 'pronto' : null;
}

const PESO_PRIORIDAD = { alta: 0, normal: 1, baja: 2 };

/**
 * Orden de la lista de pendientes: primero las que avisan (vencidas, hoy, pronto),
 * luego por fecha límite (sin fecha al final) y prioridad.
 */
export function ordenarPendientes(tareas, hoy) {
  const pesoAviso = { vencida: 0, hoy: 1, pronto: 2 };
  return [...tareas].sort((a, b) => {
    const pa = pesoAviso[avisoTarea(a, hoy)] ?? 3;
    const pb = pesoAviso[avisoTarea(b, hoy)] ?? 3;
    return (
      pa - pb ||
      (a.fechaLimite || '9999').localeCompare(b.fechaLimite || '9999') ||
      (PESO_PRIORIDAD[a.prioridad] ?? 1) - (PESO_PRIORIDAD[b.prioridad] ?? 1) ||
      (a.createdAt || '').localeCompare(b.createdAt || '')
    );
  });
}

/** Cuántas tareas pendientes avisan hoy (para el Inicio y la pestaña). */
export function contarAvisos(tareas, hoy) {
  return tareas.filter((t) => avisoTarea(t, hoy)).length;
}
