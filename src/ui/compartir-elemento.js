// Botones «Compartir» de las fichas de apunte, sesión y rotación.
// Crean el archivo .md (texto para Claude + datos para la app) y abren el menú Compartir del móvil.
import { toast, notaPacientes } from './comun.js';
import { icono } from './iconos.js';
import { db } from '../db/database.js';
import { seleccionar } from '../export/para-claude.js';
import { crearArchivoCompartido, nombreArchivo } from '../export/compartir-elementos.js';
import { compartirArchivo } from '../export/compartir.js';

/** Botón (con el aviso de pacientes encima). Actívalo con activarCompartir. */
export function botonCompartir(texto) {
  return `${notaPacientes('Revísalo antes de compartir.')}
    <button class="btn btn-compartir" id="compartir" type="button">${icono('compartir')} ${texto}</button>`;
}

/**
 * Conecta el botón #compartir de "zona".
 *   tipo: 'apunte' | 'sesion' | 'rotacion';  elemento: el registro de la ficha
 */
export function activarCompartir(zona, tipo, elemento) {
  zona.querySelector('#compartir')?.addEventListener('click', async () => {
    try {
      const { datos, descripcion, nombre } = await reunir(tipo, elemento);
      const md = crearArchivoCompartido(datos, { descripcion });
      const resultado = await compartirArchivo(nombre, md, 'text/plain');
      if (resultado === 'descargado') toast('Archivo descargado');
      if (resultado === 'compartido') toast('Archivo listo');
    } catch (error) {
      toast(error.message || 'No se ha podido compartir');
    }
  });
}

/** Qué viaja con cada cosa: un apunte con su sesión y rotación; una sesión con sus apuntes; una rotación con todo lo suyo. */
async function reunir(tipo, x) {
  const rotacionDe = async (id) => (id ? [await db.rotaciones.get(id)].filter(Boolean) : []);
  if (tipo === 'apunte') {
    const sesiones = x.sesionId ? [await db.eventos.get(x.sesionId)].filter(Boolean) : [];
    const rotaciones = await rotacionDe(x.rotacionId || sesiones[0]?.rotacionId);
    return { datos: { rotaciones, sesiones, apuntes: [x] }, descripcion: `apunte «${x.titulo || 'Sin título'}»`, nombre: nombreArchivo('apunte', x.titulo) };
  }
  if (tipo === 'sesion') {
    const apuntes = await db.aprendizajes.where('sesionId').equals(x.id).toArray();
    const rotaciones = await rotacionDe(x.rotacionId);
    return { datos: { rotaciones, sesiones: [x], apuntes }, descripcion: `sesión «${x.titulo}» y sus apuntes`, nombre: nombreArchivo('sesion', x.titulo) };
  }
  const todo = { rotaciones: await db.rotaciones.toArray(), sesiones: await db.eventos.toArray(), apuntes: await db.aprendizajes.toArray() };
  const { rotaciones, sesiones, apuntes } = seleccionar(todo, { rotacionIds: [x.id], incluirGenerales: false });
  return { datos: { rotaciones, sesiones, apuntes }, descripcion: `rotación «${x.nombre}» con sus sesiones y apuntes`, nombre: nombreArchivo('rotacion', x.nombre) };
}
