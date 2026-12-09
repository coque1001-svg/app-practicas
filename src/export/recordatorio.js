// Recordatorio de copia de seguridad.
// La fecha de la última copia COMPLETA se guarda en el propio móvil (localStorage),
// fuera de la base de datos: es un dato del aparato, no de tus prácticas, y no va en la copia.
import { db } from '../db/database.js';
import { MODULOS } from '../db/modelo.js';

// Cuándo recordar la copia (sin agobiar): solo si hay cambios sin copiar, y
//   - nunca se ha hecho ninguna copia, o
//   - han pasado DIAS_RECORDATORIO días desde la última, o
//   - se han acumulado CAMBIOS_RECORDATORIO cambios aunque no hayan pasado esos días.
export const DIAS_RECORDATORIO = 5;
export const CAMBIOS_RECORDATORIO = 10;
const CLAVE = 'mis-practicas:ultima-copia';
const UN_DIA = 24 * 60 * 60 * 1000;

/** Apunta que se acaba de hacer una copia completa. */
export function apuntarCopia(fecha = new Date()) {
  try {
    localStorage.setItem(CLAVE, fecha.toISOString());
  } catch {
    // Sin localStorage (modo privado muy restrictivo): solo se pierde el recordatorio
  }
}

/** Fecha de la última copia completa, o null si nunca se hizo. */
export function ultimaCopia() {
  try {
    const t = localStorage.getItem(CLAVE);
    return t ? new Date(t) : null;
  } catch {
    return null;
  }
}

/**
 * Decide si hay que recordar la copia.
 *   ultima:   fecha de la última copia completa (o null)
 *   cambios:  registros creados o modificados desde entonces (todos, si nunca hubo copia)
 * Devuelve null (no avisar) o { dias, cambios } (dias = null si nunca se hizo copia).
 */
export function recordatorioCopia(ultima, ahora, { hayDatos, cambios }) {
  if (!hayDatos) return null;
  if (!ultima) return { dias: null, cambios };
  if (!cambios) return null; // todo lo que tienes ya está en la última copia
  const dias = Math.floor((ahora - ultima) / UN_DIA);
  return dias >= DIAS_RECORDATORIO || cambios >= CAMBIOS_RECORDATORIO ? { dias, cambios } : null;
}

/**
 * Cuántos registros se han creado o modificado después de "desde" (Date), en todos los módulos.
 * Sin fecha, cuenta todos. (Los borrados no se pueden contar: ya no están.)
 */
export async function cambiosDesde(desde) {
  const limite = desde ? desde.toISOString() : '';
  const cuentas = await Promise.all(
    MODULOS.map((m) => db.table(m).filter((r) => String(r.updatedAt || r.createdAt || '') > limite).count()),
  );
  return cuentas.reduce((a, b) => a + b, 0);
}

/** ¿Hay algo guardado en la app? */
export async function hayDatos() {
  const cuentas = await Promise.all(MODULOS.map((m) => db.table(m).count()));
  return cuentas.some((n) => n > 0);
}
