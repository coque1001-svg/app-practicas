// Pantallas del módulo Rotaciones: lista, detalle y formulario (nueva / editar).
import { cabecera, esc, toast, AVISO_PACIENTES } from '../ui/comun.js';
import { fechaLegible } from '../db/modelo.js';
import { ir } from '../router.js';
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

async function lista(contenedor) {
  const rotaciones = await listarRotaciones();
  const elementos = rotaciones
    .map(
      (r) => `<li><a href="#/rotaciones/${encodeURIComponent(r.id)}">
        <div class="titulo">${esc(r.nombre)}</div>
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

function detalle(contenedor, r) {
  const fila = (etiqueta, valor) => (valor ? `<dt>${etiqueta}</dt><dd>${esc(valor)}</dd>` : '');
  contenedor.innerHTML = `
    ${cabecera(r.nombre, { atras: '#/rotaciones' })}
    <main>
      <div class="tarjeta">
        <dl class="datos">
          ${fila('Servicio', r.servicio)}
          <dt>Periodo</dt><dd>${periodo(r)}</dd>
          ${fila('Tutor/a', r.tutor)}
          ${fila('Notas', r.notas)}
        </dl>
      </div>
      <a class="btn btn-primario" href="#/rotaciones/${encodeURIComponent(r.id)}/editar">Editar</a>
      <button class="btn btn-peligro" id="borrar" type="button">Borrar</button>
    </main>`;

  contenedor.querySelector('#borrar').addEventListener('click', async () => {
    const rel = await contarRelacionados(r.id);
    let mensaje = `¿Borrar la rotación «${r.nombre}»? No se puede deshacer.`;
    if (rel.total) {
      mensaje += `\n\nTambién se borrarán ${rel.horas} registros de horas, ${rel.tareas} tareas y ${rel.aprendizajes} aprendizajes asociados.`;
    }
    if (!confirm(mensaje)) return;
    await borrarRotacion(r.id);
    toast('Rotación borrada');
    ir('#/rotaciones');
  });
}

function formulario(contenedor, r) {
  const editando = Boolean(r);
  const v = (campo) => esc(r?.[campo] ?? '');
  const volver = editando ? `#/rotaciones/${encodeURIComponent(r.id)}` : '#/rotaciones';

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar rotación' : 'Nueva rotación', { atras: volver })}
    <main>
      <form id="form" novalidate>
        <label for="nombre">Nombre <span class="obligatorio">*</span></label>
        <input id="nombre" name="nombre" required maxlength="120" value="${v('nombre')}" placeholder="Ej.: Farmacotecnia" autocomplete="off">

        <label for="servicio">Servicio</label>
        <input id="servicio" name="servicio" maxlength="120" value="${v('servicio')}" placeholder="Ej.: Farmacia hospitalaria" autocomplete="off">

        <label for="fechaInicio">Fecha de inicio</label>
        <input id="fechaInicio" name="fechaInicio" type="date" value="${v('fechaInicio')}">

        <label for="fechaFin">Fecha de fin</label>
        <input id="fechaFin" name="fechaFin" type="date" value="${v('fechaFin')}">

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

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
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
