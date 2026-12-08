// Pantalla "Exportar para Claude": elige qué incluir, revisa el texto y cópialo o compártelo.
// Direcciones:
//   #/exportar-claude           todo, eligiendo rotaciones (se abre desde Ajustes)
//   #/exportar-claude/apuntes   solo los apuntes buscados/filtrados en la pestaña Apuntes
import { cabecera, esc, toast, notaPacientes } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarSesiones } from '../db/sesiones.js';
import { listarApuntes } from '../db/apuntes.js';
import { listarTareas } from '../db/tareas.js';
import { generarMarkdown, seleccionar } from '../export/para-claude.js';
import { compartirArchivo, hoyISO } from '../export/compartir.js';
import { crearArchivoCompartido } from '../export/compartir-elementos.js';

// Apuntes elegidos desde la pestaña Apuntes (se pierden al recargar: entonces se exporta todo)
let encargo = null;

/** La pestaña Apuntes llama a esto antes de abrir #/exportar-claude/apuntes. */
export function exportarApuntesElegidos(ids, descripcion) {
  encargo = { ids: new Set(ids), descripcion };
}

export async function vistaExportarClaude(contenedor, partes) {
  const [rotaciones, sesiones, apuntes, tareas] = await Promise.all([listarRotaciones(), listarSesiones(), listarApuntes(), listarTareas()]);
  const todo = { rotaciones, sesiones, apuntes, tareas };
  const modoApuntes = partes[0] === 'apuntes' && encargo;
  const volver = modoApuntes ? '#/apuntes' : '#/ajustes';

  // Mismo orden que en el texto: por fecha de inicio
  const casillasRot = [...rotaciones]
    .sort((x, y) => (x.fechaInicio || '9').localeCompare(y.fechaInicio || '9'))
    .map((r) => `<label class="casilla"><input type="checkbox" name="rot" value="${esc(r.id)}" checked> ${esc(r.nombre)}</label>`)
    .join('');

  contenedor.innerHTML = `
    ${cabecera('Exportar para Claude', { atras: volver })}
    <main>
      <p class="ayuda">Crea un texto ordenado (rotación → sesiones → apuntes) para pegarlo en un chat con Claude
        junto con la guía de prácticas, y que te ayude a encajar cada cosa en su apartado.</p>
      <p class="ayuda">El archivo .md también sirve para pasar tus apuntes a otra persona: lo importa en su app
        desde <strong>Apuntes → Importar compartido</strong>.</p>
      <form id="opciones">
        ${
          modoApuntes
            ? `<div class="tarjeta"><p><strong>${encargo.ids.size} apuntes elegidos</strong> en la pestaña Apuntes${
                encargo.descripcion ? ` (${esc(encargo.descripcion)})` : ''
              }.</p><p class="ayuda">Se incluyen con su sesión y su rotación.</p></div>`
            : `<h2 class="seccion">Qué incluir</h2>
               ${casillasRot || '<p class="ayuda">No tienes rotaciones.</p>'}
               <label class="casilla"><input type="checkbox" name="generales" checked> Sesiones sin rotación y apuntes sin clasificar</label>
               <label class="casilla"><input type="checkbox" name="soloConApuntes"> Omitir las sesiones que no tienen apuntes</label>`
        }
        ${modoApuntes ? '' : '<label class="casilla"><input type="checkbox" name="tareas"> Incluir las tareas pendientes</label>'}
        <label class="casilla"><input type="checkbox" name="tutor"> Incluir el nombre del tutor/a</label>
      </form>

      <p class="ayuda" id="resumen"></p>
      ${notaPacientes('Revisa el texto antes de compartirlo.')}
      <button class="btn btn-primario" id="copiar" type="button">${icono('copiar')} Copiar texto</button>
      <button class="btn" id="compartir" type="button">${icono('compartir')} Compartir o descargar (.md)</button>

      <details class="vista-previa">
        <summary>Ver el texto</summary>
        <textarea id="texto" readonly rows="16" aria-label="Texto para Claude"></textarea>
      </details>
    </main>`;

  const form = contenedor.querySelector('#opciones');
  const cajaTexto = contenedor.querySelector('#texto');
  let markdown = '';
  let datosArchivo = null; // lo que viaja en el bloque de datos del .md (sin tareas)

  const generar = () => {
    const marcado = (n) => form.querySelector(`[name=${n}]`)?.checked ?? false;
    let datos;
    let descripcion = '';
    if (modoApuntes) {
      datos = { rotaciones, sesiones, apuntes: apuntes.filter((a) => encargo.ids.has(a.id)) };
      descripcion = `apuntes elegidos${encargo.descripcion ? `: ${encargo.descripcion}` : ''}`;
    } else {
      const rotacionIds = [...form.querySelectorAll('[name=rot]:checked')].map((i) => i.value);
      datos = seleccionar(todo, { rotacionIds, incluirGenerales: marcado('generales') });
      if (!marcado('tareas')) datos.tareas = []; // por defecto, sin tareas
      if (rotacionIds.length < rotaciones.length) descripcion = `rotaciones elegidas: ${datos.rotaciones.map((r) => r.nombre).join(', ') || 'ninguna'}`;
    }
    datosArchivo = recortar(datos, modoApuntes);
    markdown = generarMarkdown(datos, {
      incluirTutor: marcado('tutor'),
      soloConApuntes: modoApuntes || marcado('soloConApuntes'),
      descripcion,
    });
    cajaTexto.value = markdown;
    const resumen = markdown.match(/^Resumen: (.*)$/m)?.[1] ?? '';
    contenedor.querySelector('#resumen').textContent = `Se exportará: ${resumen} (${Math.ceil(markdown.length / 1024)} KB de texto)`;
  };
  form.addEventListener('change', generar);
  generar();

  contenedor.querySelector('#copiar').addEventListener('click', async () => {
    if (await copiar(markdown, cajaTexto)) toast('Texto copiado: pégalo en el chat con Claude');
    else toast('No se ha podido copiar; abre «Ver el texto» y cópialo a mano');
  });

  contenedor.querySelector('#compartir').addEventListener('click', async () => {
    const archivo = crearArchivoCompartido(datosArchivo, { texto: markdown, descripcion: modoApuntes ? 'apuntes elegidos' : 'exportación para Claude' });
    const resultado = await compartirArchivo(`mis-practicas-${hoyISO()}.md`, archivo, 'text/plain');
    if (resultado === 'descargado') toast('Archivo descargado');
    if (resultado === 'compartido') toast('Archivo listo');
  });
}

/**
 * Rotaciones, sesiones y apuntes que van en los datos del archivo (las tareas no viajan).
 * Con apuntes elegidos, solo las sesiones y rotaciones a las que pertenecen.
 */
function recortar({ rotaciones, sesiones, apuntes }, soloLosDeLosApuntes) {
  if (!soloLosDeLosApuntes) return { rotaciones, sesiones, apuntes };
  const idsSes = new Set(apuntes.map((a) => a.sesionId).filter(Boolean));
  const ses = sesiones.filter((s) => idsSes.has(s.id));
  const idsRot = new Set([...apuntes.map((a) => a.rotacionId), ...ses.map((s) => s.rotacionId)].filter(Boolean));
  return { rotaciones: rotaciones.filter((r) => idsRot.has(r.id)), sesiones: ses, apuntes };
}

/** Copia al portapapeles; si el navegador no deja, prueba seleccionando el texto. */
async function copiar(texto, caja) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    try {
      caja.closest('details').open = true;
      caja.select();
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}
