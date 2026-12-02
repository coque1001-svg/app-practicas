// Operaciones con rotaciones: crear, listar, obtener, editar y borrar.
import { db } from './database.js';
import { registroNuevo, ahora } from './modelo.js';

/** Deja solo los campos permitidos, con espacios sobrantes quitados. */
function limpiar(datos) {
  const texto = (v) => String(v ?? '').trim();
  return {
    nombre: texto(datos.nombre),
    servicio: texto(datos.servicio),
    fechaInicio: texto(datos.fechaInicio),
    fechaFin: texto(datos.fechaFin),
    tutor: texto(datos.tutor),
    notas: texto(datos.notas),
  };
}

/** Devuelve un texto de error o null si los datos son válidos. */
export function validarRotacion(datos) {
  const r = limpiar(datos);
  if (!r.nombre) return 'El nombre es obligatorio.';
  if (r.fechaInicio && r.fechaFin && r.fechaFin < r.fechaInicio) {
    return 'La fecha de fin no puede ser anterior a la de inicio.';
  }
  return null;
}

export async function crearRotacion(datos) {
  const error = validarRotacion(datos);
  if (error) throw new Error(error);
  const rotacion = registroNuevo({ ...limpiar(datos), archivada: false });
  await db.rotaciones.add(rotacion);
  return rotacion;
}

/** Lista de rotaciones, la de inicio más reciente primero (las sin fecha, al final). */
export async function listarRotaciones() {
  const todas = await db.rotaciones.toArray();
  return todas.sort((a, b) => (b.fechaInicio || '').localeCompare(a.fechaInicio || '') || a.nombre.localeCompare(b.nombre));
}

export function obtenerRotacion(id) {
  return db.rotaciones.get(id);
}

export async function editarRotacion(id, datos) {
  const error = validarRotacion(datos);
  if (error) throw new Error(error);
  const cambios = { ...limpiar(datos), updatedAt: ahora() };
  const actualizados = await db.rotaciones.update(id, cambios);
  if (!actualizados) throw new Error('La rotación ya no existe.');
}

/** Cuántos registros de otros módulos apuntan a esta rotación. */
export async function contarRelacionados(id) {
  const [horas, tareas, aprendizajes] = await Promise.all([
    db.horas.where('rotacionId').equals(id).count(),
    db.tareas.where('rotacionId').equals(id).count(),
    db.aprendizajes.where('rotacionId').equals(id).count(),
  ]);
  return { horas, tareas, aprendizajes, total: horas + tareas + aprendizajes };
}

/** Borra la rotación y lo que dependa de ella, todo o nada. */
export function borrarRotacion(id) {
  return db.transaction('rw', db.rotaciones, db.horas, db.tareas, db.aprendizajes, async () => {
    await db.horas.where('rotacionId').equals(id).delete();
    await db.tareas.where('rotacionId').equals(id).delete();
    await db.aprendizajes.where('rotacionId').equals(id).delete();
    await db.rotaciones.delete(id);
  });
}
