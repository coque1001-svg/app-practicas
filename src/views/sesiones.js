// Sesiones de formación: lista (pestaña Sesiones), ficha (con sus apuntes) y formulario (nueva / editar).
// Direcciones:
//   #/sesiones                    lista: próximas arriba y pasadas debajo, cada una con sus apuntes
//   #/sesiones/nueva              nueva sesión (con la fecha de hoy)
//   #/sesiones/nueva/AAAA-MM-DD   nueva sesión ese día
//   #/sesiones/<id>               ficha de la sesión con sus apuntes
//   #/sesiones/<id>/editar        editar
import { cabecera, esc, toast, campoHora, notaPacientes, botonEditar, botonFlotante } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { fechaLegible } from '../db/modelo.js';
import { ir, rutaAnterior } from '../router.js';
import { hoyISO } from '../export/compartir.js';
import { listarRotaciones, obtenerRotacion } from '../db/rotaciones.js';
import { apuntesDe, listarApuntes } from '../db/apuntes.js';
import { coloresRotaciones, claseColorRotacion, NUM_COLORES } from '../db/calendario.js';
import { elegirDia } from './inicio.js';
import { listaApuntesHTML, activarEstrellas } from './apuntes.js';
import { tareasDe } from '../db/tareas.js';
import { botonCompartir, activarCompartir } from '../ui/compartir-elemento.js';
import { seccionTareasHTML, activarCasillas } from './tareas.js';
import {
  obtenerSesion, crearSesion, editarSesion, borrarSesion, validarSesion, contarApuntesDeSesion, contarTareasDeSesion,
  listarSesiones, repartirSesiones, filtrarSesiones,
} from '../db/sesiones.js';

const INICIO = '#/inicio';
const LISTA = '#/sesiones';
const fichaDe = (id) => `#/sesiones/${encodeURIComponent(id)}`;

// A dónde vuelve «←» desde una sesión: a la lista si se entró desde la pestaña Sesiones,
// al Inicio si se entró desde el calendario (desde otras pantallas se mantiene lo último)
let volver = INICIO;
function decidirVolver() {
  const antes = rutaAnterior();
  if (/^#\/?sesiones\/?$/.test(antes)) volver = LISTA;
  else if (!antes || /^#\/?inicio/.test(antes)) volver = INICIO;
}

export async function vistaSesiones(contenedor, partes) {
  const [id, extra] = partes;
  if (!id) return lista(contenedor);
  decidirVolver();
  if (id === 'nueva') return formulario(contenedor, null, extra || hoyISO());
  const sesion = await obtenerSesion(id);
  if (!sesion) {
    contenedor.innerHTML = `${cabecera('Sesión', { atras: volver })}
      <main><div class="vacio"><p>Esta sesión ya no existe.</p></div></main>`;
    return;
  }
  if (extra === 'editar') return formulario(contenedor, sesion);
  return ficha(contenedor, sesion);
}

// Búsqueda de la lista: se recuerda mientras la app está abierta
const busqueda = { texto: '' };
const MAX_APUNTES_LISTA = 4;

/** "jue, 4 dic" (con el año si no es el actual). */
function fechaCorta(iso, hoy) {
  const opciones = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };
  if (iso.slice(0, 4) !== hoy.slice(0, 4)) opciones.year = 'numeric';
  return new Intl.DateTimeFormat('es-ES', opciones).format(new Date(`${iso}T00:00:00Z`)).replace(/\.(?=[\s,]|$)/g, '');
}

async function lista(contenedor) {
  const hoy = hoyISO();
  const [sesiones, rotaciones, apuntes] = await Promise.all([listarSesiones(), listarRotaciones(), listarApuntes()]);

  if (!sesiones.length) {
    contenedor.innerHTML = `
      ${cabecera('Sesiones')}
      <main>
        ${botonFlotante('#/sesiones/nueva', 'Nueva sesión', 'sesiones')}
        <div class="vacio"><div class="grande i-sesion">${icono('sesion')}</div><p>Aún no tienes sesiones de formación.<br>Pulsa el botón <strong>+</strong> o añádelas desde el calendario del Inicio.</p></div>
      </main>`;
    return;
  }

  const colores = coloresRotaciones(rotaciones, NUM_COLORES);
  const rotacion = new Map(rotaciones.map((r) => [r.id, r]));
  // Apuntes de cada sesión, del más antiguo al más reciente (en el orden en que se tomaron)
  const apuntesDeSesion = new Map();
  for (const a of [...apuntes].reverse()) {
    if (!a.sesionId) continue;
    if (!apuntesDeSesion.has(a.sesionId)) apuntesDeSesion.set(a.sesionId, []);
    apuntesDeSesion.get(a.sesionId).push(a);
  }

  const tarjeta = (s) => {
    const r = s.rotacionId && rotacion.get(s.rotacionId);
    const aps = apuntesDeSesion.get(s.id) ?? [];
    const horas = textoHoras(s);
    const detalle = [fechaCorta(s.fecha, hoy), horas, s.lugar && esc(s.lugar)].filter(Boolean).join(' · ');
    const titulosApuntes = aps
      .slice(0, MAX_APUNTES_LISTA)
      .map((a) => `<li><a href="#/apuntes/${encodeURIComponent(a.id)}">${icono('apunte', 'i-apunte')}<span>${esc(a.titulo || 'Sin título')}</span></a></li>`)
      .join('');
    const mas = aps.length > MAX_APUNTES_LISTA
      ? `<li class="mas"><a href="${fichaDe(s.id)}">Ver los ${aps.length} apuntes</a></li>`
      : '';
    return `<li class="${r ? claseColorRotacion(r, colores) : 'sesion'}${s.fecha < hoy ? ' pasada' : ''}">
        <a class="cab-sesion" href="${fichaDe(s.id)}">
          <div class="titulo">${esc(s.titulo)}${s.fecha === hoy ? ' <span class="estado-rot en-curso">Hoy</span>' : ''}</div>
          <div class="detalle">${detalle}</div>
          ${r ? `<div class="detalle rot-sesion">${icono(r.tipo === 'troncal' ? 'troncal' : 'rotacion')} ${esc(r.nombre)}</div>` : ''}
        </a>
        ${titulosApuntes ? `<ul class="apuntes-sesion">${titulosApuntes}${mas}</ul>` : ''}
        <div class="pie-sesion">
          <span class="ayuda">${aps.length ? `${aps.length} ${aps.length === 1 ? 'apunte' : 'apuntes'}` : 'Sin apuntes'}</span>
          <a class="btn btn-mini btn-anadir btn-anadir-apunte" href="#/apuntes/nuevo/sesion/${encodeURIComponent(s.id)}" aria-label="Añadir apunte a «${esc(s.titulo)}»">${icono('mas')} Apunte</a>
        </div>
      </li>`;
  };

  contenedor.innerHTML = `
    ${cabecera('Sesiones')}
    <main>
      ${botonFlotante('#/sesiones/nueva', 'Nueva sesión', 'sesiones')}
      <div class="buscador">
        <input id="buscar" type="search" placeholder="Buscar sesiones" value="${esc(busqueda.texto)}" autocomplete="off" aria-label="Buscar sesiones">
      </div>
      <div id="resultados"></div>
    </main>`;

  const campo = contenedor.querySelector('#buscar');
  const pintar = () => {
    busqueda.texto = campo.value;
    const buscando = Boolean(busqueda.texto.trim());
    const { proximas, pasadas } = repartirSesiones(filtrarSesiones(sesiones, busqueda.texto), hoy);
    const bloque = (titulo, elegidas, vacio) =>
      elegidas.length
        ? `<h2 class="seccion">${titulo}</h2><ul class="lista lista-sesiones">${elegidas.map(tarjeta).join('')}</ul>`
        : vacio ? `<h2 class="seccion">${titulo}</h2><p class="ayuda">${vacio}</p>` : '';
    contenedor.querySelector('#resultados').innerHTML = buscando && !proximas.length && !pasadas.length
      ? '<p class="ayuda">Ninguna sesión coincide con la búsqueda.</p>'
      : bloque('Próximas', proximas, buscando ? '' : 'No tienes sesiones próximas.') + bloque('Pasadas', pasadas, '');
  };
  campo.addEventListener('input', pintar);
  pintar();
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
    ${cabecera('Sesión de formación', { atras: volver, derecha: botonEditar(`${fichaDe(s.id)}/editar`, 'Editar sesión') })}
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

      <div class="zona-compartir">${botonCompartir(apuntes.length ? 'Compartir sesión y apuntes' : 'Compartir sesión')}</div>
    </main>`;

  // Al marcar una tarea, se vuelve a pintar la ficha (pasa a Hechas o vuelve a Pendientes)
  activarCasillas(contenedor.querySelector('.bloque-tareas'), () => setTimeout(() => ficha(contenedor, s), 350));
  activarEstrellas(contenedor.querySelector('main')); // ⭐ de los apuntes
  activarCompartir(contenedor.querySelector('main'), 'sesion', s);
}

async function formulario(contenedor, s, fechaInicial = '') {
  const editando = Boolean(s);
  const salir = editando ? fichaDe(s.id) : volver;
  const v = (campo) => esc(s?.[campo] ?? '');
  const rotaciones = (await listarRotaciones()).filter((r) => !r.archivada || r.id === s?.rotacionId);
  const opciones = rotaciones
    .map((r) => `<option value="${esc(r.id)}"${r.id === s?.rotacionId ? ' selected' : ''}>${esc(r.nombre)}</option>`)
    .join('');

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar sesión' : 'Nueva sesión', { atras: salir })}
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
        <a class="btn" href="${salir}">Cancelar</a>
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
        elegirDia(datos.fecha); // si se vuelve al Inicio, muestra el día de la sesión
        ir(volver);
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
    ir(volver);
  });
}
