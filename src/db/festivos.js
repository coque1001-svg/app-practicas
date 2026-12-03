// Festivos y días sin prácticas: un día suelto (desde = hasta) o un periodo.
import { db } from './database.js';
import { registroNuevo, ahora } from './modelo.js';

const texto = (v) => String(v ?? '').trim();

/** Deja solo los campos permitidos. Si no hay "hasta", es un día suelto. */
function limpiar(datos) {
  const desde = texto(datos.desde);
  return { desde, hasta: texto(datos.hasta) || desde, nombre: texto(datos.nombre) };
}

/** Devuelve un texto de error o null si los datos son válidos. */
export function validarFestivo(datos) {
  const f = limpiar(datos);
  if (!f.desde) return 'Indica la fecha (o la fecha de inicio del periodo).';
  if (f.hasta < f.desde) return 'La fecha final no puede ser anterior a la inicial.';
  return null;
}

export async function crearFestivo(datos) {
  const error = validarFestivo(datos);
  if (error) throw new Error(error);
  const festivo = registroNuevo(limpiar(datos));
  await db.festivos.add(festivo);
  return festivo;
}

/** Todos los festivos, por fecha de inicio. */
export function listarFestivos() {
  return db.festivos.orderBy('desde').toArray();
}

export function obtenerFestivo(id) {
  return db.festivos.get(id);
}

export async function editarFestivo(id, datos) {
  const error = validarFestivo(datos);
  if (error) throw new Error(error);
  const actualizados = await db.festivos.update(id, { ...limpiar(datos), updatedAt: ahora() });
  if (!actualizados) throw new Error('El festivo ya no existe.');
}

export function borrarFestivo(id) {
  return db.festivos.delete(id);
}

/** El festivo que cae en una fecha "AAAA-MM-DD", o undefined si es día normal. */
export function festivoDe(fecha, festivos) {
  return festivos.find((f) => f.desde <= fecha && fecha <= f.hasta);
}
