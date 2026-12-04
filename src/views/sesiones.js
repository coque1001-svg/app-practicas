// Sesiones de formación: ficha (con sus apuntes) y formulario (nueva / editar).
// Direcciones:
//   #/sesiones/nueva/AAAA-MM-DD   nueva sesión ese día
//   #/sesiones/<id>               ficha de la sesión con sus apuntes
//   #/sesiones/<id>/editar        editar
import { cabecera, esc, toast, campoHora, notaPacientes, botonEditar } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { fechaLegible } from '../db/modelo.js';
import { ir } from '../router.js';
import { listarRotaciones, obtenerRotacion } from '../db/rotaciones.js';
import { apuntesDe } from '../db/apuntes.js';
import { elegirDia } from './inicio.js';
import { listaApuntesHTML, activarEstrellas } from './apuntes.js';
import { tareasDe } from '../db/tareas.js';
import { seccionTareasHTML, activarCasillas } from './tareas.js';
import {
  obtenerSesion, crearSesion, editarSesion, borrarSesion, validarSesion, contarApuntesDeSesion, contarTareasDeSesion,
} from '../db/sesiones.js';

const INICIO = '#/inicio';
const fichaDe = (id) => `#/sesiones/${encodeURIComponent(id)}`;

export async function vistaSesiones(contenedor, partes) {
  const [id, extra] = partes;
  if (id === 'nueva') return formulario(contenedor, null, extra);
  const sesion = id && (await obtenerSesion(id));
  if (!sesion) {
    contenedor.innerHTML = `${cabecera('Sesión', { atras: INICIO })}
      <main><div class="vacio"><p>Esta sesión ya no existe.</p></div></main>`;
    return;
  }
  if (extra === 'editar') return formulario(contenedor, sesion);
  return ficha(contenedor, sesion);
}

/** "13:00–14:00", "desde las 13:00" o '' si no tiene hora. */
function textoHoras(s) {
  if (s.horaInicio && s.horaFin) return `${s.horaInicio}–${s.horaFin}`;
  if (s.horaInicio) return `desde las ${s.horaInicio}`;
  return '';
}

async function ficha(contenedor, s) {
  const [apuntes, rotacion, tareas] = await Promise.all([
    apuntesDe('sesionId', s.id),
    s.rotacionId ? obtenerRotacion(s.rotacionId) : null,
    tareasDe('sesionId', s.id),
  ]);
  elegirDia(s.fecha); // al volver al Inicio, se ve el día de la sesión
  const horas = textoHoras(s);

  contenedor.innerHTML = `
    ${cabecera('Sesión de formación', { atras: INICIO, derecha: botonEditar(`${fichaDe(s.id)}/editar`, 'Editar sesión') })}
    <main>
      <div class="tarjeta ficha-sesion">
        <h2 class="titulo-ficha">${icono('sesion', 'i-sesion')} ${esc(s.titulo)}</h2>
        <dl class="datos">
          <dt>Fecha</dt><dd>${fechaLegible(s.fecha)}${horas ? ` · ${horas}` : ''}</dd>
          ${s.lugar ? `<dt>Lugar</dt><dd>${esc(s.lugar)}</dd>` : ''}
          <dt>Rotación</dt><dd>${
            rotacion ? `<a href="#/rotaciones/${encodeURIComponent(rotacion.id)}">${icono('rotacion', 'i-rotacion')} ${esc(rotacion.nombre)}</a>` : 'Ninguna (sesión general)'
          }</dd>
          ${s.notas ? `<dt>Notas</dt><dd>${esc(s.notas)}</dd>` : ''}
        </dl>
      </div>

      <div class="cabecera-seccion">
        <h2 class="seccion">${icono('apunte', 'i-apunte')} Apuntes${apuntes.length ? ` (${apuntes.length})` : ''}</h2>
        <a class="btn btn-mini btn-anadir btn-anadir-apunte" href="#/apuntes/nuevo/sesion/${encodeURIComponent(s.id)}" aria-label="Añadir apunte a esta sesión">${icono('mas')} Añadir</a>
      </div>
      ${listaApuntesHTML(apuntes, { vacio: 'Todavía no hay apuntes de esta sesión.' })}

      ${seccionTareasHTML(tareas, { titulo: 'Tareas', nuevaHref: `#/tareas/nueva/sesion/${encodeURIComponent(s.id)}` })}
    </main>`;

  // Al marcar una tarea, se vuelve a pintar la ficha (pasa a Hechas o vuelve a Pendientes)
  activarCasillas(contenedor.querySelector('.bloque-tareas'), () => setTimeout(() => ficha(contenedor, s), 350));
  activarEstrellas(contenedor.querySelector('main')); // ⭐ de los apuntes
}

async function formulario(contenedor, s, fechaInicial = '') {
  const editando = Boolean(s);
  const volver = editando ? fichaDe(s.id) : INICIO;
  const v = (campo) => esc(s?.[campo] ?? '');
  const rotaciones = (await listarRotaciones()).filter((r) => !r.archivada || r.id === s?.rotacionId);
  const opciones = rotaciones
    .map((r) => `<option value="${esc(r.id)}"${r.id === s?.rotacionId ? ' selected' : ''}>${esc(r.nombre)}</option>`)
    .join('');

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar sesión' : 'Nueva sesión', { atras: volver })}
    <main>
      <form id="form" novalidate>
        <label for="titulo">Título <span class="obligatorio">*</span></label>
        <input id="titulo" name="titulo" required maxlength="160" value="${v('titulo')}" placeholder="Ej.: Sesión de nutrición parenteral" autocomplete="off">

        <label for="fecha">Fecha <span class="obligatorio">*</span></label>
        <input id="fecha" name="fecha" type="date" value="${editando ? v('fecha') : esc(fechaInicial)}">

        <div class="dos-columnas">
          <div><label for="horaInicio">Hora de inicio</label>${campoHora({ name: 'horaInicio', id: 'horaInicio', value: s?.horaInicio })}</div>
          <div><label for="horaFin">Hora de fin</label>${campoHora({ name: 'horaFin', id: 'horaFin', value: s?.horaFin })}</div>
        </div>

        <label for="lugar">Lugar</label>
        <input id="lugar" name="lugar" maxlength="120" value="${v('lugar')}" placeholder="Ej.: Aula 2" autocomplete="off">

        <label for="rotacionId">Rotación</label>
        <select id="rotacionId" name="rotacionId">
          <option value="">Ninguna (sesión general)</option>
          ${opciones}
        </select>

        <label for="notas">Notas</label>
        <textarea id="notas" name="notas" maxlength="5000">${v('notas')}</textarea>
        <p class="aviso" id="error" hidden></p>
        ${notaPacientes()}
        <button class="btn btn-primario" type="submit">Guardar</button>
        ${editando ? '<button class="btn btn-peligro" id="borrar" type="button">Borrar sesión</button>' : ''}
        <a class="btn" href="${volver}">Cancelar</a>
      </form>
    </main>`;

  const form = contenedor.querySelector('#form');
  const cajaError = contenedor.querySelector('#error');

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    const error = validarSesion(datos);
    if (error) {
      cajaError.textContent = error;
      cajaError.hidden = false;
      return;
    }
    try {
      if (editando) {
        await editarSesion(s.id, datos);
        toast('Cambios guardados');
        ir(fichaDe(s.id));
      } else {
        await crearSesion(datos);
        toast('Sesión añadida');
        elegirDia(datos.fecha); // al volver, el Inicio muestra el día de la sesión
        ir(INICIO);
      }
    } catch (e) {
      cajaError.textContent = e.message || 'No se ha podido guardar.';
      cajaError.hidden = false;
    }
  });

  contenedor.querySelector('#borrar')?.addEventListener('click', async () => {
    const [nApuntes, nTareas] = await Promise.all([contarApuntesDeSesion(s.id), contarTareasDeSesion(s.id)]);
    let mensaje = `¿Borrar la sesión «${s.titulo}»? No se puede deshacer.`;
    if (nApuntes || nTareas) mensaje += `\n\nSus ${nApuntes} apuntes y ${nTareas} tareas se conservan y quedarán sin sesión.`;
    if (!confirm(mensaje)) return;
    await borrarSesion(s.id);
    toast('Sesión borrada');
    elegirDia(s.fecha);
    ir(INICIO);
  });
}
