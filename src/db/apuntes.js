// Apuntes: lo que aprendes o te explican, ligado opcionalmente a una sesión y/o una rotación.
// Se guardan en la tabla "aprendizajes" (nombre original; en pantalla se llaman Apuntes).
import { db } from './database.js';
import { registroNuevo, ahora } from './modelo.js';

const texto = (v) => String(v ?? '').trim();

export const MAX_ETIQUETAS = 20;
export const MAX_LARGO_ETIQUETA = 40;

/**
 * Limpia una lista de etiquetas (o un texto separado por comas): las pasa a MAYÚSCULAS y
 * quita espacios de más, vacías y repetidas (sin distinguir tildes: "NUTRICION" = "NUTRICIÓN").
 * Si se pasan las etiquetas ya usadas en otros apuntes y solo cambian las tildes,
 * se escribe como ya estaba (así no salen "NUTRICION" y "NUTRICIÓN" como dos distintas).
 */
export function limpiarEtiquetas(valor, existentes = []) {
  const lista = Array.isArray(valor) ? valor : String(valor ?? '').split(',');
  const conocidas = new Map(existentes.map((e) => [normalizarBusqueda(e), e]));
  const vistas = new Set();
  const resultado = [];
  for (const bruta of lista) {
    // Siempre en MAYÚSCULAS (más uniforme: "ecoe" → "ECOE"); se conservan las tildes
    const e = String(bruta ?? '').replace(/\s+/g, ' ').trim().replace(/^#+/, '').slice(0, MAX_LARGO_ETIQUETA).trim().toLocaleUpperCase('es-ES');
    const clave = normalizarBusqueda(e);
    if (!clave || vistas.has(clave)) continue;
    vistas.add(clave);
    resultado.push(conocidas.get(clave) ?? e);
    if (resultado.length >= MAX_ETIQUETAS) break;
  }
  return resultado;
}

/**
 * Deja solo los campos permitidos. Sesión y rotación son opcionales (null si no hay).
 * La ⭐ (repasar) solo se incluye si viene en los datos (al editar, si no, se conserva).
 */
function limpiar(datos, existentes = []) {
  const a = {
    titulo: texto(datos.titulo),
    texto: texto(datos.texto),
    fecha: texto(datos.fecha),
    sesionId: texto(datos.sesionId) || null,
    rotacionId: texto(datos.rotacionId) || null,
    etiquetas: limpiarEtiquetas(datos.etiquetas, existentes),
  };
  if ('repasar' in datos) a.repasar = Boolean(datos.repasar);
  return a;
}

/** Todas las etiquetas ya usadas, sin repetir. */
async function etiquetasGuardadas() {
  return todasLasEtiquetas(await db.aprendizajes.toArray()).map((e) => e.nombre);
}

/**
 * Etiquetas usadas en una lista de apuntes, con cuántos apuntes tiene cada una:
 * [{ nombre, n }], de la más usada a la menos (a igual uso, por orden alfabético).
 */
export function todasLasEtiquetas(apuntes) {
  const mapa = new Map(); // clave sin mayúsculas ni tildes → { nombre, n }
  for (const a of apuntes) {
    for (const e of a.etiquetas ?? []) {
      const clave = normalizarBusqueda(e);
      if (!clave) continue;
      const actual = mapa.get(clave);
      if (actual) actual.n++;
      else mapa.set(clave, { nombre: e, n: 1 });
    }
  }
  return [...mapa.values()].sort((x, y) => y.n - x.n || x.nombre.localeCompare(y.nombre, 'es'));
}

/** Devuelve un texto de error o null si los datos son válidos. */
export function validarApunte(datos) {
  const a = limpiar(datos);
  if (!a.titulo) return 'El título es obligatorio.';
  if (!a.fecha) return 'La fecha es obligatoria.';
  return null;
}

export async function crearApunte(datos) {
  const error = validarApunte(datos);
  if (error) throw new Error(error);
  const apunte = registroNuevo({ repasar: false, ...limpiar(datos, await etiquetasGuardadas()) });
  await db.aprendizajes.add(apunte);
  return apunte;
}

export function obtenerApunte(id) {
  return db.aprendizajes.get(id);
}

/** Todos los apuntes, el más reciente primero. */
export async function listarApuntes() {
  const todos = await db.aprendizajes.toArray();
  return todos.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt.localeCompare(a.createdAt));
}

/** Apuntes de una sesión o de una rotación, el más reciente primero. */
export async function apuntesDe(campo, id) {
  const lista = await db.aprendizajes.where(campo).equals(id).toArray();
  return lista.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt.localeCompare(a.createdAt));
}

export async function editarApunte(id, datos) {
  const error = validarApunte(datos);
  if (error) throw new Error(error);
  const cambios = limpiar(datos, await etiquetasGuardadas());
  const actualizados = await db.aprendizajes.update(id, { ...cambios, updatedAt: ahora() });
  if (!actualizados) throw new Error('El apunte ya no existe.');
}

/** Marca (true) o quita (false) la ⭐ de un apunte. */
export async function marcarRepasar(id, valor) {
  const actualizados = await db.aprendizajes.update(id, { repasar: Boolean(valor), updatedAt: ahora() });
  if (!actualizados) throw new Error('El apunte ya no existe.');
}

export function borrarApunte(id) {
  return db.aprendizajes.delete(id);
}

/** Texto en minúsculas y sin tildes, para buscar "osmolaridad" y encontrar "Osmolaridad". */
export function normalizarBusqueda(t) {
  return String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/**
 * Filtra apuntes (sin tocar la base de datos).
 *   texto:    palabras a buscar en título, texto y etiquetas (deben aparecer todas)
 *   filtro:   '' (todos) · 'sin' (sin sesión ni rotación) · 'rot:<id>' · 'ses:<id>'
 *   etiqueta: '' (todas) o el nombre de una etiqueta (sin distinguir mayúsculas ni tildes)
 *   repasar:  true = solo los que tienen ⭐
 */
export function filtrarApuntes(apuntes, { texto = '', filtro = '', etiqueta = '', repasar = false } = {}) {
  const palabras = normalizarBusqueda(texto).split(/\s+/).filter(Boolean);
  const claveEtiqueta = normalizarBusqueda(etiqueta);
  return apuntes.filter((a) => {
    if (repasar && !a.repasar) return false;
    if (claveEtiqueta && !(a.etiquetas ?? []).some((e) => normalizarBusqueda(e) === claveEtiqueta)) return false;
    if (filtro === 'sin' && (a.sesionId || a.rotacionId)) return false;
    if (filtro.startsWith('rot:') && a.rotacionId !== filtro.slice(4)) return false;
    if (filtro.startsWith('ses:') && a.sesionId !== filtro.slice(4)) return false;
    if (!palabras.length) return true;
    const donde = normalizarBusqueda(`${a.titulo} ${a.texto} ${(a.etiquetas ?? []).join(' ')}`);
    return palabras.every((p) => donde.includes(p));
  });
}
