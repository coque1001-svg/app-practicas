// Pantalla «Importar compartido» (#/importar): elegir el archivo .md que te han pasado,
// ver qué trae, decidir dónde va cada cosa e importarlo. Solo AÑADE: no sustituye nada tuyo.
import { cabecera, esc, toast } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { fechaLegible, TIPOS_ROTACION } from '../db/modelo.js';
import { ir } from '../router.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarSesiones } from '../db/sesiones.js';
import { listarApuntes } from '../db/apuntes.js';
import { leerArchivoCompartido, proponerImportacion, prepararImportacion, guardarImportacion } from '../export/compartir-elementos.js';

const VOLVER = '#/apuntes';
const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

async function misDatos() {
  const [rotaciones, sesiones, apuntes] = await Promise.all([listarRotaciones(), listarSesiones(), listarApuntes()]);
  return { rotaciones, sesiones, apuntes };
}

export function vistaImportarCompartido(contenedor) {
  contenedor.innerHTML = `
    ${cabecera('Importar compartido', { atras: VOLVER })}
    <main>
      <div class="tarjeta">
        <p>Elige el archivo <strong>.md</strong> que te han pasado (por WhatsApp, correo, Drive…) desde
          <strong>Compartir</strong> en la app Mis Prácticas de otra persona.</p>
        <p class="ayuda">Antes de importar verás qué trae y podrás elegir dónde va cada cosa. Solo se añade:
          no se borra ni se cambia nada de lo que ya tienes.</p>
        <button class="btn btn-primario" id="elegir" type="button">${icono('importar')} Elegir archivo…</button>
        <input type="file" id="archivo" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden>
      </div>
      <div id="paso2"></div>
    </main>`;

  const input = contenedor.querySelector('#archivo');
  contenedor.querySelector('#elegir').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    const caja = contenedor.querySelector('#paso2');
    try {
      const compartido = leerArchivoCompartido(await archivo.text());
      await mostrarPropuesta(caja, compartido);
      caja.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      caja.innerHTML = `<p class="aviso" role="alert">${esc(error.message || 'No se ha podido leer el archivo.')}</p>`;
    }
  });
}

/** Paso 2: qué llega y dónde va. */
async function mostrarPropuesta(caja, compartido) {
  const actuales = await misDatos();
  const propuesta = proponerImportacion(compartido, actuales);
  const nuevosApuntes = propuesta.apuntes.filter((a) => !a.yaLoTienes);

  const resumen = [
    compartido.rotaciones.length && plural(compartido.rotaciones.length, 'rotación', 'rotaciones'),
    compartido.sesiones.length && plural(compartido.sesiones.length, 'sesión', 'sesiones'),
    compartido.apuntes.length && plural(compartido.apuntes.length, 'apunte', 'apuntes'),
  ].filter(Boolean).join(' · ');

  const misRotaciones = [...actuales.rotaciones].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const selectRotacion = ({ entrante: r, decision }) => `
    <div class="destino">
      <label for="rot-${esc(r.id)}">${icono(r.tipo === 'troncal' ? 'troncal' : 'rotacion', 'i-rotacion')} <strong>${esc(r.nombre)}</strong>
        <span class="ayuda">${TIPOS_ROTACION[r.tipo] ?? ''}${r.fechaInicio ? ` · ${fechaLegible(r.fechaInicio)} – ${fechaLegible(r.fechaFin)}` : ''}</span></label>
      <select id="rot-${esc(r.id)}" data-rot="${esc(r.id)}">
        <option value="nueva">Crearla en mi app</option>
        ${misRotaciones.map((m) => `<option value="${esc(m.id)}"${m.id === decision ? ' selected' : ''}>Juntar con mi rotación «${esc(m.nombre)}»</option>`).join('')}
        <option value="ninguna">No asociar a ninguna rotación</option>
      </select>
    </div>`;

  const selectSesion = ({ entrante: s, decision }) => {
    // Mis sesiones: primero las del mismo día, luego el resto de la más reciente a la más antigua
    const mias = [...actuales.sesiones].sort((a, b) => (b.fecha === s.fecha) - (a.fecha === s.fecha) || b.fecha.localeCompare(a.fecha));
    const horas = s.horaInicio ? ` · ${s.horaInicio}${s.horaFin ? `–${s.horaFin}` : ''}` : '';
    return `
    <div class="destino">
      <label for="ses-${esc(s.id)}">${icono('sesion', 'i-sesion')} <strong>${esc(s.titulo)}</strong>
        <span class="ayuda">${fechaLegible(s.fecha)}${horas}</span></label>
      <select id="ses-${esc(s.id)}" data-ses="${esc(s.id)}">
        <option value="nueva">Crearla en mi app</option>
        ${mias.map((m) => `<option value="${esc(m.id)}"${m.id === decision ? ' selected' : ''}>Juntar con mi sesión «${esc(m.titulo)}» (${fechaLegible(m.fecha)})</option>`).join('')}
        <option value="ninguna">Dejar sus apuntes sin sesión</option>
      </select>
    </div>`;
  };

  const listaApuntes = propuesta.apuntes
    .map(({ entrante: a, yaLoTienes }) => `<li class="${yaLoTienes ? 'ya-lo-tienes' : ''}">${icono('apunte', 'i-apunte')}
        <span>${esc(a.titulo || 'Sin título')}${yaLoTienes ? ' <small>· ya lo tienes, no se importa</small>' : ''}</span></li>`)
    .join('');

  caja.innerHTML = `
    <div class="tarjeta resumen-importar">
      <p><strong>Llega:</strong> ${resumen}</p>
      ${compartido.descripcion ? `<p class="ayuda">${esc(compartido.descripcion.charAt(0).toUpperCase() + compartido.descripcion.slice(1))}${
        compartido.exportedAt ? ` · compartido el ${fechaLegible(compartido.exportedAt.slice(0, 10))}` : ''
      }</p>` : ''}
    </div>
    ${propuesta.rotaciones.length ? `<h2 class="seccion">${compartido.rotaciones.length === 1 ? 'Rotación' : 'Rotaciones'}</h2>${propuesta.rotaciones.map(selectRotacion).join('')}` : ''}
    ${propuesta.sesiones.length ? `<h2 class="seccion">${compartido.sesiones.length === 1 ? 'Sesión' : 'Sesiones'}</h2>${propuesta.sesiones.map(selectSesion).join('')}` : ''}
    ${listaApuntes ? `<h2 class="seccion">Apuntes</h2><ul class="apuntes-importar">${listaApuntes}</ul>` : ''}
    ${compartido.apuntes.length && !nuevosApuntes.length ? '<p class="aviso">Ya tienes todos estos apuntes: no se importará ninguno.</p>' : ''}
    <p class="ayuda">La ⭐ no viaja: márcala tú en los que quieras repasar.</p>
    <button class="btn btn-primario" id="importar" type="button">${icono('importar')} ${
      nuevosApuntes.length ? `Importar ${plural(nuevosApuntes.length, 'apunte', 'apuntes')}` : 'Importar'
    }</button>
    <a class="btn" href="${VOLVER}">Cancelar</a>`;

  caja.querySelector('#importar').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const ahoraMismo = await misDatos(); // por si algo cambió mientras se elegía
      const decisiones = {
        rotaciones: new Map([...caja.querySelectorAll('[data-rot]')].map((sel) => [sel.dataset.rot, sel.value])),
        sesiones: new Map([...caja.querySelectorAll('[data-ses]')].map((sel) => [sel.dataset.ses, sel.value])),
      };
      const nuevos = prepararImportacion(compartido, decisiones, ahoraMismo);
      const total = nuevos.rotaciones.length + nuevos.sesiones.length + nuevos.apuntes.length;
      if (!total) {
        toast('Ya lo tenías todo: no se ha añadido nada');
        ir(VOLVER);
        return;
      }
      await guardarImportacion(nuevos);
      const partes = [
        nuevos.rotaciones.length && plural(nuevos.rotaciones.length, 'rotación', 'rotaciones'),
        nuevos.sesiones.length && plural(nuevos.sesiones.length, 'sesión', 'sesiones'),
        nuevos.apuntes.length && plural(nuevos.apuntes.length, 'apunte', 'apuntes'),
      ].filter(Boolean);
      toast(`Importado: ${partes.join(', ')}`);
      ir(destinoFinal(nuevos, decisiones, compartido));
    } catch (error) {
      e.target.disabled = false;
      toast(error.message || 'No se ha podido importar');
    }
  });
}

/** A dónde ir tras importar: a la sesión si era una sola, al apunte si era uno solo; si no, a Apuntes. */
function destinoFinal(nuevos, decisiones, compartido) {
  if (compartido.sesiones.length === 1) {
    const d = decisiones.sesiones.get(compartido.sesiones[0].id);
    const id = d === 'nueva' ? nuevos.sesiones[0]?.id : d !== 'ninguna' ? d : null;
    if (id) return `#/sesiones/${encodeURIComponent(id)}`;
  }
  if (nuevos.apuntes.length === 1) return `#/apuntes/${encodeURIComponent(nuevos.apuntes[0].id)}`;
  if (compartido.rotaciones.length === 1 && nuevos.rotaciones.length === 1 && !compartido.sesiones.length && !nuevos.apuntes.length) {
    return `#/rotaciones/${encodeURIComponent(nuevos.rotaciones[0].id)}`;
  }
  return VOLVER;
}
