// Formulario de sesiones de formación (nueva / editar). Se abre desde el día elegido en el Inicio.
// Direcciones: #/sesiones/nueva/AAAA-MM-DD  y  #/sesiones/<id>
import { cabecera, esc, toast, campoHora, AVISO_PACIENTES } from '../ui/comun.js';
import { ir } from '../router.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { elegirDia } from './inicio.js';
import { obtenerSesion, crearSesion, editarSesion, borrarSesion, validarSesion } from '../db/sesiones.js';

const VOLVER = '#/inicio';

export async function vistaSesiones(contenedor, partes) {
  const [id, fecha] = partes;
  if (id === 'nueva') return formulario(contenedor, null, fecha);
  const sesion = id && (await obtenerSesion(id));
  if (!sesion) {
    contenedor.innerHTML = `${cabecera('Sesión', { atras: VOLVER })}
      <main><div class="vacio"><p>Esta sesión ya no existe.</p></div></main>`;
    return;
  }
  return formulario(contenedor, sesion);
}

async function formulario(contenedor, s, fechaInicial = '') {
  const editando = Boolean(s);
  const v = (campo) => esc(s?.[campo] ?? '');
  const rotaciones = (await listarRotaciones()).filter((r) => !r.archivada || r.id === s?.rotacionId);
  const opciones = rotaciones
    .map((r) => `<option value="${esc(r.id)}"${r.id === s?.rotacionId ? ' selected' : ''}>${esc(r.nombre)}</option>`)
    .join('');

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Sesión de formación' : 'Nueva sesión', { atras: VOLVER })}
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
        <p class="aviso aviso-mini">⚠️ ${AVISO_PACIENTES}</p>

        <p class="aviso" id="error" hidden></p>
        <button class="btn btn-primario" type="submit">Guardar</button>
        ${editando ? '<button class="btn btn-peligro" id="borrar" type="button">Borrar</button>' : ''}
        <a class="btn" href="${VOLVER}">Cancelar</a>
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
      if (editando) await editarSesion(s.id, datos);
      else await crearSesion(datos);
      toast(editando ? 'Cambios guardados' : 'Sesión añadida');
      elegirDia(datos.fecha); // al volver, el Inicio muestra el día de la sesión
      ir(VOLVER);
    } catch (e) {
      cajaError.textContent = e.message || 'No se ha podido guardar.';
      cajaError.hidden = false;
    }
  });

  contenedor.querySelector('#borrar')?.addEventListener('click', async () => {
    if (!confirm(`¿Borrar la sesión «${s.titulo}»? No se puede deshacer.`)) return;
    await borrarSesion(s.id);
    toast('Sesión borrada');
    ir(VOLVER);
  });
}
