// Pantallas del módulo Rotaciones: lista, detalle y formulario (nueva / editar).
import { cabecera, esc, toast, campoHora, AVISO_PACIENTES } from '../ui/comun.js';
import { fechaLegible, sumarDias, TIPOS_ROTACION } from '../db/modelo.js';
import { ir } from '../router.js';
import { apuntesDe } from '../db/apuntes.js';
import { listarSesiones } from '../db/sesiones.js';
import { listaApuntesHTML, activarEstrellas } from './apuntes.js';
import { tareasDe } from '../db/tareas.js';
import { seccionTareasHTML, activarCasillas } from './tareas.js';
import {
  listarRotaciones,
  obtenerRotacion,
  crearRotacion,
  editarRotacion,
  borrarRotacion,
  contarRelacionados,
  validarRotacion,
} from '../db/rotaciones.js';

/** Decide qué pantalla mostrar según la dirección. */
export async function vistaRotaciones(contenedor, partes) {
  const [id, accion] = partes;
  if (!id) return lista(contenedor);
  if (id === 'nueva') return formulario(contenedor, null);
  const rotacion = await obtenerRotacion(id);
  if (!rotacion) {
    contenedor.innerHTML = `${cabecera('Rotación', { atras: '#/rotaciones' })}
      <main><div class="vacio"><p>Esta rotación ya no existe.</p></div></main>`;
    return;
  }
  if (accion === 'editar') return formulario(contenedor, rotacion);
  return detalle(contenedor, rotacion);
}

function periodo(r) {
  if (r.fechaInicio && r.fechaFin) return `${fechaLegible(r.fechaInicio)} – ${fechaLegible(r.fechaFin)}`;
  if (r.fechaInicio) return `Desde ${fechaLegible(r.fechaInicio)}`;
  if (r.fechaFin) return `Hasta ${fechaLegible(r.fechaFin)}`;
  return 'Sin fechas';
}

/** Un horario en dos líneas: fechas y horas. */
function textoTramo(t) {
  return `<span class="tramo-texto">${esc(fechaLegible(t.desde))} – ${esc(fechaLegible(t.hasta))}<br><strong>${esc(t.horaInicio)}–${esc(t.horaFin)}</strong> · lunes a viernes</span>`;
}

const etiquetaTipo = (r) => (r.tipo === 'troncal' ? '<span class="etiqueta">Troncal</span> ' : '');

async function lista(contenedor) {
  const rotaciones = await listarRotaciones();
  const elementos = rotaciones
    .map(
      (r) => `<li><a href="#/rotaciones/${encodeURIComponent(r.id)}">
        <div class="titulo">${etiquetaTipo(r)}${esc(r.nombre)}</div>
        <div class="detalle">${r.servicio ? esc(r.servicio) + ' · ' : ''}${periodo(r)}</div>
      </a></li>`,
    )
    .join('');

  contenedor.innerHTML = `
    ${cabecera('Rotaciones')}
    <main>
      <a class="btn btn-primario" href="#/rotaciones/nueva">+ Nueva rotación</a>
      ${
        rotaciones.length
          ? `<ul class="lista">${elementos}</ul>`
          : `<div class="vacio"><div class="grande">🏥</div><p>Aún no tienes rotaciones.<br>Pulsa «Nueva rotación» para crear la primera.</p></div>`
      }
    </main>`;
}

async function detalle(contenedor, r) {
  const fila = (etiqueta, valor) => (valor ? `<dt>${etiqueta}</dt><dd>${esc(valor)}</dd>` : '');
  const [apuntes, sesiones, tareas] = await Promise.all([
    apuntesDe('rotacionId', r.id),
    listarSesiones(),
    tareasDe('rotacionId', r.id),
  ]);
  const mapaSesiones = new Map(sesiones.map((s) => [s.id, s]));
  contenedor.innerHTML = `
    ${cabecera(r.nombre, { atras: '#/rotaciones' })}
    <main>
      <div class="tarjeta">
        <dl class="datos">
          <dt>Tipo</dt><dd>${TIPOS_ROTACION[r.tipo] ?? TIPOS_ROTACION.rotacion}</dd>
          ${fila('Servicio', r.servicio)}
          <dt>Periodo</dt><dd>${periodo(r)}</dd>
          <dt>Horario</dt><dd>${
            r.horarios?.length ? r.horarios.map(textoTramo).join('') : 'Sin horario'
          }</dd>
          ${fila('Tutor/a', r.tutor)}
          ${fila('Notas', r.notas)}
        </dl>
        <a class="btn" href="#/rotaciones/${encodeURIComponent(r.id)}/editar">Editar rotación</a>
      </div>

      <h2 class="seccion">Apuntes de esta rotación${apuntes.length ? ` (${apuntes.length})` : ''}</h2>
      <a class="btn btn-primario" href="#/apuntes/nuevo/rotacion/${encodeURIComponent(r.id)}">+ Añadir apunte</a>
      ${listaApuntesHTML(apuntes, { sesiones: mapaSesiones, vacio: 'Todavía no hay apuntes de esta rotación.' })}

      ${seccionTareasHTML(tareas, { titulo: 'Tareas de esta rotación', nuevaHref: `#/tareas/nueva/rotacion/${encodeURIComponent(r.id)}` })}

      <button class="btn btn-peligro boton-final" id="borrar" type="button">Borrar rotación</button>
    </main>`;

  // Al marcar una tarea, se vuelve a pintar la ficha (pasa a Hechas o vuelve a Pendientes)
  activarCasillas(contenedor.querySelector('.bloque-tareas'), () => setTimeout(() => detalle(contenedor, r), 350));
  activarEstrellas(contenedor.querySelector('main')); // ⭐ de los apuntes

  contenedor.querySelector('#borrar').addEventListener('click', async () => {
    const rel = await contarRelacionados(r.id);
    let mensaje = `¿Borrar la rotación «${r.nombre}»? No se puede deshacer.`;
    if (rel.seBorran) {
      mensaje += `\n\nTambién se borrarán ${rel.horas} registros de horas asociados.`;
    }
    if (rel.apuntes || rel.sesiones || rel.tareas) {
      mensaje += `\n\nSe conservan ${rel.apuntes} apuntes, ${rel.tareas} tareas y ${rel.sesiones} sesiones, que quedarán sin rotación.`;
    }
    if (!confirm(mensaje)) return;
    await borrarRotacion(r.id);
    toast('Rotación borrada');
    ir('#/rotaciones');
  });
}


/** Una fila del editor de horarios. */
function filaTramo(t = {}) {
  const v = (c) => esc(t[c] ?? '');
  return `<fieldset class="tramo">
      <div class="dos-columnas">
        <div><label>Desde</label><input type="date" name="tDesde" value="${v('desde')}"></div>
        <div><label>Hasta</label><input type="date" name="tHasta" value="${v('hasta')}"></div>
        <div><label>Entrada</label>${campoHora({ name: 'tInicio', value: t.horaInicio })}</div>
        <div><label>Salida</label>${campoHora({ name: 'tFin', value: t.horaFin })}</div>
      </div>
      <button type="button" class="btn btn-peligro btn-quitar">Quitar este horario</button>
    </fieldset>`;
}

/** Horas del último horario de otra rotación del mismo tipo (para rellenar más rápido). */
function horasSugeridas(otras, tipo) {
  for (const o of otras) {
    if (o.tipo === tipo && o.horarios?.length) {
      const t = o.horarios[o.horarios.length - 1];
      return { horaInicio: t.horaInicio, horaFin: t.horaFin };
    }
  }
  return { horaInicio: '', horaFin: '' };
}

async function formulario(contenedor, r) {
  const editando = Boolean(r);
  const v = (campo) => esc(r?.[campo] ?? '');
  const volver = editando ? `#/rotaciones/${encodeURIComponent(r.id)}` : '#/rotaciones';
  const otras = (await listarRotaciones()).filter((o) => o.id !== r?.id);
  const tipo = r?.tipo === 'troncal' ? 'troncal' : 'rotacion';

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar rotación' : 'Nueva rotación', { atras: volver })}
    <main>
      <form id="form" novalidate>
        <label for="nombre">Nombre <span class="obligatorio">*</span></label>
        <input id="nombre" name="nombre" required maxlength="120" value="${v('nombre')}" placeholder="Ej.: Farmacotecnia" autocomplete="off">

        <label for="tipo">Tipo</label>
        <select id="tipo" name="tipo">
          <option value="rotacion"${tipo === 'rotacion' ? ' selected' : ''}>Rotación (las que van cambiando)</option>
          <option value="troncal"${tipo === 'troncal' ? ' selected' : ''}>Troncal (todo el periodo)</option>
        </select>

        <label for="servicio">Servicio</label>
        <input id="servicio" name="servicio" maxlength="120" value="${v('servicio')}" placeholder="Ej.: Farmacia hospitalaria" autocomplete="off">

        <label for="fechaInicio">Fecha de inicio</label>
        <input id="fechaInicio" name="fechaInicio" type="date" value="${v('fechaInicio')}">

        <label for="fechaFin">Fecha de fin</label>
        <input id="fechaFin" name="fechaFin" type="date" value="${v('fechaFin')}">

        <label>Horario</label>
        <p class="ayuda">Siempre de lunes a viernes. Si el horario cambia (p. ej. una primera semana intensiva), añade un horario por cada tramo de fechas.</p>
        <div id="tramos">${(r?.horarios ?? []).map(filaTramo).join('')}</div>
        <button type="button" class="btn" id="anadirTramo">+ Añadir horario</button>

        <label for="tutor">Tutor/a</label>
        <input id="tutor" name="tutor" maxlength="120" value="${v('tutor')}" autocomplete="off">

        <label for="notas">Notas</label>
        <textarea id="notas" name="notas" maxlength="5000">${v('notas')}</textarea>
        <p class="aviso aviso-mini">⚠️ ${AVISO_PACIENTES}</p>

        <p class="aviso" id="error" hidden></p>
        <button class="btn btn-primario" type="submit">Guardar</button>
        <a class="btn" href="${volver}">Cancelar</a>
      </form>
    </main>`;

  const form = contenedor.querySelector('#form');
  const cajaError = contenedor.querySelector('#error');
  const tramos = contenedor.querySelector('#tramos');

  // Quitar un horario
  tramos.addEventListener('click', (e) => {
    if (e.target.closest('.btn-quitar')) e.target.closest('.tramo').remove();
  });

  // Añadir un horario, ya rellenado con lo más probable
  contenedor.querySelector('#anadirTramo').addEventListener('click', () => {
    const datos = leerFormulario(form);
    const ultimo = datos.horarios[datos.horarios.length - 1];
    const nuevo = {
      desde: ultimo?.hasta ? sumarDias(ultimo.hasta, 1) : datos.fechaInicio,
      hasta: datos.fechaFin,
      ...(ultimo ? { horaInicio: ultimo.horaInicio, horaFin: ultimo.horaFin } : horasSugeridas(otras, datos.tipo)),
    };
    tramos.insertAdjacentHTML('beforeend', filaTramo(nuevo));
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = leerFormulario(form);
    const error = validarRotacion(datos);
    if (error) {
      cajaError.textContent = error;
      cajaError.hidden = false;
      return;
    }
    try {
      if (editando) {
        await editarRotacion(r.id, datos);
        toast('Cambios guardados');
        ir(`#/rotaciones/${encodeURIComponent(r.id)}`);
      } else {
        const nueva = await crearRotacion(datos);
        toast('Rotación creada');
        ir(`#/rotaciones/${encodeURIComponent(nueva.id)}`);
      }
    } catch (e) {
      cajaError.textContent = e.message || 'No se ha podido guardar.';
      cajaError.hidden = false;
    }
  });
}

/** Recoge los campos del formulario, con los horarios como lista. */
function leerFormulario(form) {
  const fd = new FormData(form);
  const campos = ['tDesde', 'tHasta', 'tInicio', 'tFin'];
  const [desde, hasta, inicio, fin] = campos.map((n) => fd.getAll(n));
  const datos = Object.fromEntries(fd);
  for (const c of campos) delete datos[c];
  datos.horarios = desde.map((_, i) => ({ desde: desde[i], hasta: hasta[i], horaInicio: inicio[i], horaFin: fin[i] }));
  return datos;
}
