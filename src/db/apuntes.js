// Apuntes: lo que aprendes o te explican, ligado opcionalmente a una sesión y/o una rotación.
// Se guardan en la tabla "aprendizajes" (nombre original; en pantalla se llaman Apuntes).
import { db } from './database.js';
import { registroNuevo, ahora } from './modelo.js';

const texto = (v) => String(v ?? '').trim();

/** Deja solo los campos permitidos. Sesión y rotación son opcionales (null si no hay). */
function limpiar(datos) {
  return {
    titulo: texto(datos.titulo),
    texto: texto(datos.texto),
    fecha: texto(datos.fecha),
    sesionId: texto(datos.sesionId) || null,
    rotacionId: texto(datos.rotacionId) || null,
    etiquetas: [], // reservado para el futuro (no se usa todavía)
  };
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
  const apunte = registroNuevo(limpiar(datos));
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
  const { etiquetas, ...cambios } = limpiar(datos); // no se tocan las etiquetas guardadas
  void etiquetas;
  const actualizados = await db.aprendizajes.update(id, { ...cambios, updatedAt: ahora() });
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
 *   texto:  palabras a buscar en título y texto (deben aparecer todas)
 *   filtro: '' (todos) · 'sin' (sin sesión ni rotación) · 'rot:<id>' · 'ses:<id>'
 */
export function filtrarApuntes(apuntes, { texto = '', filtro = '' } = {}) {
  const palabras = normalizarBusqueda(texto).split(/\s+/).filter(Boolean);
  return apuntes.filter((a) => {
    if (filtro === 'sin' && (a.sesionId || a.rotacionId)) return false;
    if (filtro.startsWith('rot:') && a.rotacionId !== filtro.slice(4)) return false;
    if (filtro.startsWith('ses:') && a.sesionId !== filtro.slice(4)) return false;
    if (!palabras.length) return true;
    const donde = normalizarBusqueda(`${a.titulo} ${a.texto}`);
    return palabras.every((p) => donde.includes(p));
  });
}
