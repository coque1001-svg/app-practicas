// Operaciones con rotaciones: crear, listar, obtener, editar y borrar.
import { db } from './database.js';
import { registroNuevo, ahora } from './modelo.js';

const texto = (v) => String(v ?? '').trim();

/** Un tramo de horario: fechas desde/hasta y horas (siempre de lunes a viernes). */
function limpiarTramo(t) {
  return {
    desde: texto(t?.desde),
    hasta: texto(t?.hasta),
    horaInicio: texto(t?.horaInicio),
    horaFin: texto(t?.horaFin),
  };
}

/** Deja solo los campos permitidos, con espacios sobrantes quitados. */
function limpiar(datos) {
  const horarios = Array.isArray(datos.horarios) ? datos.horarios.map(limpiarTramo) : [];
  return {
    nombre: texto(datos.nombre),
    tipo: datos.tipo === 'troncal' ? 'troncal' : 'rotacion',
    servicio: texto(datos.servicio),
    fechaInicio: texto(datos.fechaInicio),
    fechaFin: texto(datos.fechaFin),
    horarios: horarios.sort((a, b) => a.desde.localeCompare(b.desde)),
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
  for (const [i, t] of r.horarios.entries()) {
    const n = `Horario ${i + 1}`;
    if (!t.desde || !t.hasta || !t.horaInicio || !t.horaFin) return `${n}: rellena las fechas y las horas.`;
    if (t.hasta < t.desde) return `${n}: la fecha «hasta» es anterior a «desde».`;
    if (t.horaFin <= t.horaInicio) return `${n}: la hora de fin debe ser posterior a la de inicio.`;
    if ((r.fechaInicio && t.desde < r.fechaInicio) || (r.fechaFin && t.hasta > r.fechaFin)) {
      return `${n}: sus fechas quedan fuera del periodo de la rotación.`;
    }
    const anterior = r.horarios[i - 1];
    if (anterior && t.desde <= anterior.hasta) return `${n}: se solapa con el horario ${i}.`;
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

/**
 * Borra la rotación y lo que dependa de ella, todo o nada.
 * Las sesiones de formación no se borran: solo dejan de estar ligadas a la rotación.
 */
export function borrarRotacion(id) {
  return db.transaction('rw', [db.rotaciones, db.horas, db.tareas, db.aprendizajes, db.eventos], async () => {
    await db.horas.where('rotacionId').equals(id).delete();
    await db.tareas.where('rotacionId').equals(id).delete();
    await db.aprendizajes.where('rotacionId').equals(id).delete();
    await db.eventos.where('rotacionId').equals(id).modify({ rotacionId: null });
    await db.rotaciones.delete(id);
  });
}
