// Pantallas de Festivos: lista y formulario (nuevo / editar).
import { cabecera, esc, toast } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { fechaLegible } from '../db/modelo.js';
import { ir } from '../router.js';
import { listarFestivos, obtenerFestivo, crearFestivo, editarFestivo, borrarFestivo, validarFestivo } from '../db/festivos.js';

// Pantalla a la que se vuelve desde Festivos
const VOLVER = '#/inicio';

export async function vistaFestivos(contenedor, partes) {
  const [id] = partes;
  if (!id) return lista(contenedor);
  if (id === 'nuevo') return formulario(contenedor, null);
  const festivo = await obtenerFestivo(id);
  if (!festivo) {
    contenedor.innerHTML = `${cabecera('Festivo', { atras: '#/festivos' })}
      <main><div class="vacio"><p>Este festivo ya no existe.</p></div></main>`;
    return;
  }
  return formulario(contenedor, festivo);
}

/** "24/12/2026" o "24/12/2026 – 06/01/2027" */
export function textoFechasFestivo(f) {
  return f.desde === f.hasta ? fechaLegible(f.desde) : `${fechaLegible(f.desde)} – ${fechaLegible(f.hasta)}`;
}

async function lista(contenedor) {
  const festivos = await listarFestivos();
  const elementos = festivos
    .map(
      (f) => `<li><a href="#/festivos/${encodeURIComponent(f.id)}">
        <div class="titulo">${esc(f.nombre || 'Sin prácticas')}</div>
        <div class="detalle">${textoFechasFestivo(f)}</div>
      </a></li>`,
    )
    .join('');

  contenedor.innerHTML = `
    ${cabecera('Festivos', { atras: VOLVER })}
    <main>
      <p class="ayuda">Días sin prácticas: en el calendario salen en gris y sin horarios. Los sábados y domingos ya se tienen en cuenta solos.</p>
      <a class="btn btn-primario" href="#/festivos/nuevo">+ Añadir festivo</a>
      ${
        festivos.length
          ? `<ul class="lista">${elementos}</ul>`
          : `<div class="vacio"><div class="grande i-festivo">${icono('festivo')}</div><p>No hay festivos.<br>Añade días sueltos o periodos como las vacaciones de Navidad.</p></div>`
      }
    </main>`;
}

function formulario(contenedor, f) {
  const editando = Boolean(f);
  const v = (campo) => esc(f?.[campo] ?? '');
  const hasta = f && f.hasta !== f.desde ? v('hasta') : '';

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar festivo' : 'Nuevo festivo', { atras: '#/festivos' })}
    <main>
      <form id="form" novalidate>
        <label for="nombre">Nombre</label>
        <input id="nombre" name="nombre" maxlength="80" value="${v('nombre')}" placeholder="Ej.: Navidad" autocomplete="off">

        <label for="desde">Fecha <span class="obligatorio">*</span></label>
        <input id="desde" name="desde" type="date" value="${v('desde')}">

        <label for="hasta">Hasta (solo si es un periodo)</label>
        <input id="hasta" name="hasta" type="date" value="${hasta}">
        <p class="ayuda">Déjalo vacío para un día suelto.</p>

        <p class="aviso" id="error" hidden></p>
        <button class="btn btn-primario" type="submit">Guardar</button>
        ${editando ? '<button class="btn btn-peligro" id="borrar" type="button">Borrar</button>' : ''}
        <a class="btn" href="#/festivos">Cancelar</a>
      </form>
    </main>`;

  const form = contenedor.querySelector('#form');
  const cajaError = contenedor.querySelector('#error');

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    const error = validarFestivo(datos);
    if (error) {
      cajaError.textContent = error;
      cajaError.hidden = false;
      return;
    }
    try {
      if (editando) await editarFestivo(f.id, datos);
      else await crearFestivo(datos);
      toast(editando ? 'Cambios guardados' : 'Festivo añadido');
      ir('#/festivos');
    } catch (e) {
      cajaError.textContent = e.message || 'No se ha podido guardar.';
      cajaError.hidden = false;
    }
  });

  contenedor.querySelector('#borrar')?.addEventListener('click', async () => {
    if (!confirm(`¿Borrar «${f.nombre || 'Sin prácticas'}» (${textoFechasFestivo(f)})?`)) return;
    await borrarFestivo(f.id);
    toast('Festivo borrado');
    ir('#/festivos');
  });
}
