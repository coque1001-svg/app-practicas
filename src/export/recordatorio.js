// Recordatorio de copia de seguridad.
// La fecha de la última copia COMPLETA se guarda en el propio móvil (localStorage),
// fuera de la base de datos: es un dato del aparato, no de tus prácticas, y no va en la copia.
import { db } from '../db/database.js';
import { MODULOS } from '../db/modelo.js';

export const DIAS_RECORDATORIO = 7;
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
 * Devuelve null (no avisar) o { dias } (días desde la última copia; null si nunca se hizo).
 * Solo avisa si hay datos que perder.
 */
export function recordatorioCopia(ultima, ahora, hayDatos, dias = DIAS_RECORDATORIO) {
  if (!hayDatos) return null;
  if (!ultima) return { dias: null };
  const pasados = Math.floor((ahora - ultima) / UN_DIA);
  return pasados >= dias ? { dias: pasados } : null;
}

/** ¿Hay algo guardado en la app? */
export async function hayDatos() {
  const cuentas = await Promise.all(MODULOS.map((m) => db.table(m).count()));
  return cuentas.some((n) => n > 0);
}
