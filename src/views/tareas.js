// Pantallas de Tareas: lista (pendientes / hechas) y formulario (nueva / editar).
// Direcciones:
//   #/tareas                        lista
//   #/tareas/nueva                  nueva tarea
//   #/tareas/nueva/sesion/<id>      nueva tarea ligada a una sesión (y su rotación)
//   #/tareas/nueva/rotacion/<id>    nueva tarea ligada a una rotación
//   #/tareas/nueva/fecha/<AAAA-MM-DD>  nueva tarea con esa fecha límite (desde el Inicio)
//   #/tareas/<id>                   editar
import { cabecera, esc, toast, notaPacientes, botonFlotante } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { fechaLegible, PRIORIDADES, DIAS_AVISO } from '../db/modelo.js';
import { hoyISO } from '../export/compartir.js';
import { ir } from '../router.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarSesiones } from '../db/sesiones.js';
import {
  listarTareas, obtenerTarea, crearTarea, editarTarea, marcarTarea, borrarTarea, validarTarea,
  avisoTarea, ordenarPendientes,
} from '../db/tareas.js';

export async function vistaTareas(contenedor, partes) {
  const [id, campo, valor] = partes;
  if (!id) return lista(contenedor);
  if (id === 'nueva' && campo === 'fecha') return formulario(contenedor, null, { fechaLimite: valor, desde: '#/inicio' });
  if (id === 'nueva') return formulario(contenedor, null, { [campo === 'sesion' ? 'sesionId' : 'rotacionId']: valor });
  const tarea = await obtenerTarea(id);
  if (!tarea) {
    contenedor.innerHTML = `${cabecera('Tarea', { atras: '#/tareas' })}
      <main><div class="vacio"><p>Esta tarea ya no existe.</p></div></main>`;
    return;
  }
  return formulario(contenedor, tarea);
}

async function nombres() {
  const [rotaciones, sesiones] = await Promise.all([listarRotaciones(), listarSesiones()]);
  return {
    rotaciones,
    sesiones,
    rotacion: new Map(rotaciones.map((r) => [r.id, r])),
    sesion: new Map(sesiones.map((s) => [s.id, s])),
  };
}

const TEXTO_AVISO = { vencida: 'Vencida', hoy: 'Hoy', pronto: 'Pronto' };

/** "vence hoy", "venció hace 2 días", "vence en 3 días", "vence el 20/12/2026". */
function textoFecha(t, hoy) {
  if (!t.fechaLimite) return '';
  const dias = Math.round((Date.parse(t.fechaLimite) - Date.parse(hoy)) / 86400000);
  if (t.estado === 'hecha') return `límite ${fechaLegible(t.fechaLimite)}`;
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  if (dias < 0) return `venció hace ${-dias} día${dias === -1 ? '' : 's'}`;
  if (dias <= 7) return `vence en ${dias} días`;
  return `vence el ${fechaLegible(t.fechaLimite)}`;
}

/**
 * Lista de tareas con casilla para marcarlas (se usa también en las fichas de sesión y rotación).
 * n: nombres() para mostrar sesión y rotación de cada tarea (opcional).
 */
export function listaTareasHTML(tareas, { hoy = hoyISO(), n = null, vacio = 'No hay tareas.' } = {}) {
  if (!tareas.length) return `<p class="ayuda">${esc(vacio)}</p>`;
  const filas = tareas.map((t) => {
    const aviso = avisoTarea(t, hoy);
    const origen = [];
    const s = n && t.sesionId && n.sesion.get(t.sesionId);
    const r = n && t.rotacionId && n.rotacion.get(t.rotacionId);
    if (s) origen.push(`${icono('sesion', 'i-sesion')} ${esc(s.titulo)}`);
    if (r) origen.push(`${icono('rotacion', 'i-rotacion')} ${esc(r.nombre)}`);
    const detalle = [
      t.prioridad !== 'normal' ? `<span class="prioridad p-${t.prioridad}">${PRIORIDADES[t.prioridad]}</span>` : '',
      aviso ? `<span class="aviso-tarea a-${aviso}">${TEXTO_AVISO[aviso]}</span>` : '',
      esc(textoFecha(t, hoy)),
      ...origen,
    ].filter(Boolean).join(' · ');
    return `<li class="tarea${t.estado === 'hecha' ? ' hecha' : ''}${aviso ? ` con-aviso-${aviso}` : ''}">
      <label class="check-tarea" title="Marcar como hecha">
        <input type="checkbox" data-tarea="${esc(t.id)}"${t.estado === 'hecha' ? ' checked' : ''} aria-label="Hecha: ${esc(t.titulo)}">
      </label>
      <a href="#/tareas/${encodeURIComponent(t.id)}">
        <div class="titulo">${esc(t.titulo)}</div>
        ${detalle ? `<div class="detalle">${detalle}</div>` : ''}
      </a>
    </li>`;
  });
  return `<ul class="lista lista-tareas">${filas.join('')}</ul>`;
}

/**
 * Bloque "Tareas" para las fichas de sesión y de rotación: pendientes (por urgencia),
 * botón para añadir y las hechas plegadas. Va dentro de <div class="bloque-tareas">.
 */
export function seccionTareasHTML(tareas, { titulo, nuevaHref, hoy = hoyISO() }) {
  const pendientes = ordenarPendientes(tareas.filter((t) => t.estado !== 'hecha'), hoy);
  const hechas = tareas.filter((t) => t.estado === 'hecha');
  return `
    <div class="bloque-tareas">
      <div class="cabecera-seccion">
        <h2 class="seccion">${icono('tarea', 'i-tarea')} ${esc(titulo)}${pendientes.length ? ` (${pendientes.length} pendiente${pendientes.length === 1 ? '' : 's'})` : ''}</h2>
        <a class="btn btn-mini btn-anadir btn-anadir-tarea" href="${nuevaHref}" aria-label="Añadir tarea">${icono('mas')} Añadir</a>
      </div>
      ${listaTareasHTML(pendientes, { hoy, vacio: 'No hay tareas pendientes.' })}
      ${hechas.length ? `<details class="hechas"><summary>Hechas (${hechas.length})</summary>${listaTareasHTML(hechas, { hoy })}</details>` : ''}
    </div>`;
}

/** Hace que las casillas de una lista marquen la tarea; después llama a alCambiar(). */
export function activarCasillas(contenedor, alCambiar) {
  contenedor.addEventListener('change', async (e) => {
    const casilla = e.target.closest?.('input[data-tarea]');
    if (!casilla) return;
    await marcarTarea(casilla.dataset.tarea, casilla.checked);
    toast(casilla.checked ? '✅ Tarea hecha' : 'Tarea pendiente de nuevo');
    window.dispatchEvent(new Event('tareas-cambiadas')); // actualiza el contador de la pestaña
    alCambiar?.();
  });
}

async function lista(contenedor) {
  const [tareas, n] = await Promise.all([listarTareas(), nombres()]);
  const hoy = hoyISO();
  const pendientes = ordenarPendientes(tareas.filter((t) => t.estado !== 'hecha'), hoy);
  const hechas = tareas
    .filter((t) => t.estado === 'hecha')
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  contenedor.innerHTML = `
    ${cabecera('Tareas')}
    <main>
      ${botonFlotante('#/tareas/nueva', 'Nueva tarea', 'tareas')}
      ${
        tareas.length
          ? `<h2 class="seccion">Pendientes (${pendientes.length})</h2>
             ${listaTareasHTML(pendientes, { hoy, n, vacio: '¡Nada pendiente!' })}
             ${
               hechas.length
                 ? `<details class="hechas"><summary>Hechas (${hechas.length})</summary>${listaTareasHTML(hechas, { hoy, n })}</details>`
                 : ''
             }`
          : `<div class="vacio"><div class="grande i-tarea">${icono('tarea')}</div><p>Aún no tienes tareas.<br>Apunta aquí dudas para el tutor, trabajos o lecturas pendientes.</p></div>`
      }
    </main>`;

  // Al marcar, se vuelve a pintar (la tarea pasa a Hechas o vuelve a Pendientes)
  activarCasillas(contenedor.querySelector('main'), () => setTimeout(() => lista(contenedor), 350));
}

async function formulario(contenedor, t, inicial = {}) {
  const editando = Boolean(t);
  const n = await nombres();
  const sesionInicial = n.sesion.get(t?.sesionId ?? inicial.sesionId);
  const valores = {
    titulo: t?.titulo ?? '',
    notas: t?.notas ?? '',
    fechaLimite: t?.fechaLimite ?? inicial.fechaLimite ?? '',
    prioridad: t?.prioridad ?? 'normal',
    sesionId: sesionInicial?.id ?? '',
    rotacionId: t ? t.rotacionId ?? '' : inicial.rotacionId ?? sesionInicial?.rotacionId ?? '',
  };
  // Si se crea desde una sesión o rotación, se vuelve a ella (al cancelar y al guardar)
  const desde = !editando && inicial.sesionId && n.sesion.has(inicial.sesionId)
    ? `#/sesiones/${encodeURIComponent(inicial.sesionId)}`
    : !editando && inicial.rotacionId && n.rotacion.has(inicial.rotacionId)
      ? `#/rotaciones/${encodeURIComponent(inicial.rotacionId)}`
      : null;
  const volver = desde ?? inicial.desde ?? '#/tareas';

  const opcionesSesion = [...n.sesiones]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map((s) => `<option value="${esc(s.id)}"${s.id === valores.sesionId ? ' selected' : ''}>${fechaLegible(s.fecha)} · ${esc(s.titulo)}</option>`)
    .join('');
  const opcionesRotacion = n.rotaciones
    .filter((r) => !r.archivada || r.id === valores.rotacionId)
    .map((r) => `<option value="${esc(r.id)}"${r.id === valores.rotacionId ? ' selected' : ''}>${esc(r.nombre)}</option>`)
    .join('');
  const botonesPrioridad = Object.entries(PRIORIDADES)
    .map(
      ([valor, texto]) => `<label class="opcion-prioridad p-${valor}">
        <input type="radio" name="prioridad" value="${valor}"${valor === valores.prioridad ? ' checked' : ''}>
        <span>${texto}</span>
      </label>`,
    )
    .join('');

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar tarea' : 'Nueva tarea', { atras: volver })}
    <main>
      <form id="form" novalidate>
        ${editando ? `<label class="casilla"><input type="checkbox" name="hecha"${t.estado === 'hecha' ? ' checked' : ''}> Hecha</label>` : ''}

        <label for="titulo">Título <span class="obligatorio">*</span></label>
        <input id="titulo" name="titulo" required maxlength="160" value="${esc(valores.titulo)}" placeholder="Ej.: Preguntar al tutor por la dosis de carga" autocomplete="off">

        <label for="fechaLimite">Fecha límite</label>
        <input id="fechaLimite" name="fechaLimite" type="date" value="${esc(valores.fechaLimite)}">

        <fieldset class="prioridades">
          <legend>Prioridad</legend>
          <div class="grupo-prioridad">${botonesPrioridad}</div>
          <p class="ayuda">Aviso en el Inicio: alta, ${DIAS_AVISO.alta} días antes · normal, ${DIAS_AVISO.normal} días antes · baja, el mismo día.</p>
        </fieldset>

        <label for="sesionId">Sesión de formación</label>
        <select id="sesionId" name="sesionId">
          <option value="">Ninguna</option>
          ${opcionesSesion}
        </select>

        <label for="rotacionId">Rotación</label>
        <select id="rotacionId" name="rotacionId">
          <option value="">Ninguna</option>
          ${opcionesRotacion}
        </select>

        <label for="notas">Notas</label>
        <textarea id="notas" name="notas" maxlength="5000">${esc(valores.notas)}</textarea>
        <p class="aviso" id="error" hidden></p>
        ${notaPacientes()}
        <button class="btn btn-primario" type="submit">Guardar</button>
        ${editando ? '<button class="btn btn-peligro" id="borrar" type="button">Borrar tarea</button>' : ''}
        <a class="btn" href="${volver}">Cancelar</a>
      </form>
    </main>`;

  const form = contenedor.querySelector('#form');
  const cajaError = contenedor.querySelector('#error');
  const selSesion = form.querySelector('#sesionId');
  const selRotacion = form.querySelector('#rotacionId');

  // Al elegir una sesión ligada a una rotación, se propone esa rotación (se puede cambiar)
  selSesion.addEventListener('change', () => {
    const s = n.sesion.get(selSesion.value);
    if (s?.rotacionId && n.rotacion.has(s.rotacionId)) selRotacion.value = s.rotacionId;
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    const error = validarTarea(datos);
    if (error) {
      cajaError.textContent = error;
      cajaError.hidden = false;
      return;
    }
    try {
      if (editando) {
        await editarTarea(t.id, datos);
        const hecha = datos.hecha === 'on';
        if (hecha !== (t.estado === 'hecha')) await marcarTarea(t.id, hecha);
        toast('Cambios guardados');
        ir(volver);
      } else {
        await crearTarea(datos);
        toast('Tarea guardada');
        ir(volver);
      }
    } catch (e) {
      cajaError.textContent = e.message || 'No se ha podido guardar.';
      cajaError.hidden = false;
    }
  });

  contenedor.querySelector('#borrar')?.addEventListener('click', async () => {
    if (!confirm(`¿Borrar la tarea «${t.titulo}»? No se puede deshacer.`)) return;
    await borrarTarea(t.id);
    toast('Tarea borrada');
    ir('#/tareas');
  });
}
