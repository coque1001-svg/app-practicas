// Pantallas de Apuntes: lista, ficha y formulario (nuevo / editar).
// Direcciones:
//   #/apuntes                       lista
//   #/apuntes/nuevo                 nuevo apunte
//   #/apuntes/nuevo/sesion/<id>     nuevo apunte ya ligado a una sesión (y su rotación)
//   #/apuntes/nuevo/rotacion/<id>   nuevo apunte ya ligado a una rotación
//   #/apuntes/<id>                  ficha
//   #/apuntes/<id>/editar           editar
import { cabecera, esc, toast, AVISO_PACIENTES } from '../ui/comun.js';
import { fechaLegible } from '../db/modelo.js';
import { hoyISO } from '../export/compartir.js';
import { ir } from '../router.js';
import { exportarApuntesElegidos } from './exportar-claude.js';
import { tomarCompartido } from '../ui/compartido.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarSesiones } from '../db/sesiones.js';
import { listarApuntes, obtenerApunte, crearApunte, editarApunte, borrarApunte, validarApunte, filtrarApuntes } from '../db/apuntes.js';

export async function vistaApuntes(contenedor, partes) {
  const [id, accion, valor] = partes;
  if (!id) return lista(contenedor);
  if (id === 'nuevo' && accion === 'compartido') return formulario(contenedor, null, { compartido: tomarCompartido() });
  if (id === 'nuevo') return formulario(contenedor, null, { [accion === 'sesion' ? 'sesionId' : 'rotacionId']: valor });
  const apunte = await obtenerApunte(id);
  if (!apunte) {
    contenedor.innerHTML = `${cabecera('Apunte', { atras: '#/apuntes' })}
      <main><div class="vacio"><p>Este apunte ya no existe.</p></div></main>`;
    return;
  }
  if (accion === 'editar') return formulario(contenedor, apunte);
  return ficha(contenedor, apunte);
}

/** Nombres de sesiones y rotaciones por id, para mostrar a qué pertenece cada apunte. */
async function nombres() {
  const [rotaciones, sesiones] = await Promise.all([listarRotaciones(), listarSesiones()]);
  return {
    rotaciones,
    sesiones,
    rotacion: new Map(rotaciones.map((r) => [r.id, r])),
    sesion: new Map(sesiones.map((s) => [s.id, s])),
  };
}

/** Etiquetas pequeñas "🎓 sesión" y "🏥 rotación" de un apunte. */
function origen(a, n) {
  const s = a.sesionId && n.sesion.get(a.sesionId);
  const r = a.rotacionId && n.rotacion.get(a.rotacionId);
  const partes = [];
  if (s) partes.push(`🎓 ${esc(s.titulo)}`);
  if (r) partes.push(`🏥 ${esc(r.nombre)}`);
  return partes.length ? partes.join(' · ') : 'Sin clasificar';
}

/** Primeras palabras del texto, para la lista. */
function resumen(textoLargo, max = 110) {
  const t = String(textoLargo || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

/**
 * Lista corta de apuntes para las fichas de sesión y de rotación.
 *   n:        muestra la sesión y la rotación de cada apunte (n = nombres()).
 *   sesiones: Map id → sesión; muestra solo la sesión de cada apunte (ficha de rotación).
 */
export function listaApuntesHTML(apuntes, { n = null, sesiones = null, vacio = 'Aún no hay apuntes.' } = {}) {
  if (!apuntes.length) return `<p class="ayuda">${esc(vacio)}</p>`;
  const extra = (a) => {
    if (n) return ` · ${origen(a, n)}`;
    const s = sesiones && a.sesionId && sesiones.get(a.sesionId);
    return s ? ` · 🎓 ${esc(s.titulo)}` : '';
  };
  const elementos = apuntes
    .map(
      (a) => `<li><a href="#/apuntes/${encodeURIComponent(a.id)}">
        <div class="titulo">${esc(a.titulo || 'Sin título')}</div>
        <div class="detalle">${fechaLegible(a.fecha)}${extra(a)}</div>
        ${a.texto ? `<div class="detalle resumen">${esc(resumen(a.texto))}</div>` : ''}
      </a></li>`,
    )
    .join('');
  return `<ul class="lista">${elementos}</ul>`;
}

// Búsqueda y filtro de la lista: se recuerdan mientras la app está abierta
const busqueda = { texto: '', filtro: '' };

async function lista(contenedor) {
  const [apuntes, n] = await Promise.all([listarApuntes(), nombres()]);

  if (!apuntes.length) {
    contenedor.innerHTML = `
      ${cabecera('Apuntes')}
      <main>
        <a class="btn btn-primario" href="#/apuntes/nuevo">+ Nuevo apunte</a>
        <div class="vacio"><div class="grande">📝</div><p>Aún no tienes apuntes.<br>Guarda aquí lo que aprendes en cada sesión y rotación.</p></div>
      </main>`;
    return;
  }

  // Opciones del filtro: solo rotaciones y sesiones que tienen algún apunte
  const conApuntes = (campo) => new Set(apuntes.map((a) => a[campo]).filter(Boolean));
  const rotUsadas = conApuntes('rotacionId');
  const sesUsadas = conApuntes('sesionId');
  const opcionesRot = n.rotaciones
    .filter((r) => rotUsadas.has(r.id))
    .map((r) => `<option value="rot:${esc(r.id)}">🏥 ${esc(r.nombre)}</option>`)
    .join('');
  const opcionesSes = [...n.sesiones]
    .filter((s) => sesUsadas.has(s.id))
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map((s) => `<option value="ses:${esc(s.id)}">${fechaLegible(s.fecha)} · ${esc(s.titulo)}</option>`)
    .join('');
  const haySinClasificar = apuntes.some((a) => !a.sesionId && !a.rotacionId);
  // Si el filtro guardado ya no existe (p. ej. se borró la sesión), se vuelve a "Todos"
  const valoresValidos = ['', ...(haySinClasificar ? ['sin'] : []), ...[...rotUsadas].map((id) => `rot:${id}`), ...[...sesUsadas].map((id) => `ses:${id}`)];
  if (!valoresValidos.includes(busqueda.filtro)) busqueda.filtro = '';

  contenedor.innerHTML = `
    ${cabecera('Apuntes')}
    <main>
      <a class="btn btn-primario" href="#/apuntes/nuevo">+ Nuevo apunte</a>
      <div class="buscador">
        <input id="buscar" type="search" placeholder="🔍 Buscar en los apuntes" value="${esc(busqueda.texto)}" autocomplete="off" aria-label="Buscar en los apuntes">
        <select id="filtro" aria-label="Filtrar apuntes">
          <option value="">Todos los apuntes</option>
          ${haySinClasificar ? '<option value="sin">Sin clasificar</option>' : ''}
          ${opcionesRot ? `<optgroup label="Rotación">${opcionesRot}</optgroup>` : ''}
          ${opcionesSes ? `<optgroup label="Sesión de formación">${opcionesSes}</optgroup>` : ''}
        </select>
      </div>
      <p class="ayuda" id="cuenta"></p>
      <div id="resultados"></div>
      <button class="btn" id="exportar" type="button">📝 Exportar estos apuntes para Claude</button>
    </main>`;

  const campoBuscar = contenedor.querySelector('#buscar');
  const selFiltro = contenedor.querySelector('#filtro');
  selFiltro.value = busqueda.filtro;

  let elegidos = apuntes;
  const pintar = () => {
    busqueda.texto = campoBuscar.value;
    busqueda.filtro = selFiltro.value;
    elegidos = filtrarApuntes(apuntes, busqueda);
    const filtrando = busqueda.texto.trim() || busqueda.filtro;
    contenedor.querySelector('#cuenta').textContent = filtrando
      ? `${elegidos.length} de ${apuntes.length} apuntes`
      : `${apuntes.length} apuntes`;
    contenedor.querySelector('#resultados').innerHTML = listaApuntesHTML(elegidos, {
      n,
      vacio: 'Ningún apunte coincide con la búsqueda.',
    });
    contenedor.querySelector('#exportar').hidden = !elegidos.length;
  };
  // Exporta exactamente los apuntes que se ven ahora (con la búsqueda y el filtro aplicados)
  contenedor.querySelector('#exportar').addEventListener('click', () => {
    const partes = [];
    if (busqueda.filtro) partes.push(selFiltro.selectedOptions[0].textContent.trim());
    if (busqueda.texto.trim()) partes.push(`búsqueda «${busqueda.texto.trim()}»`);
    exportarApuntesElegidos(elegidos.map((a) => a.id), partes.join(', '));
    ir('#/exportar-claude/apuntes');
  });
  campoBuscar.addEventListener('input', pintar);
  selFiltro.addEventListener('change', pintar);
  pintar();
}

async function ficha(contenedor, a) {
  const n = await nombres();
  const s = a.sesionId && n.sesion.get(a.sesionId);
  const r = a.rotacionId && n.rotacion.get(a.rotacionId);
  contenedor.innerHTML = `
    ${cabecera(a.titulo || 'Apunte', { atras: '#/apuntes' })}
    <main>
      <div class="tarjeta">
        <dl class="datos">
          <dt>Fecha</dt><dd>${fechaLegible(a.fecha)}</dd>
          ${s ? `<dt>Sesión</dt><dd><a href="#/sesiones/${encodeURIComponent(s.id)}">🎓 ${esc(s.titulo)}</a> · ${fechaLegible(s.fecha)}</dd>` : ''}
          ${r ? `<dt>Rotación</dt><dd><a href="#/rotaciones/${encodeURIComponent(r.id)}">🏥 ${esc(r.nombre)}</a></dd>` : ''}
          ${!s && !r ? '<dt>Clasificación</dt><dd>Sin clasificar</dd>' : ''}
        </dl>
      </div>
      <div class="tarjeta texto-apunte">${a.texto ? esc(a.texto) : '<span class="ayuda">Sin texto</span>'}</div>
      <a class="btn btn-primario" href="#/apuntes/${encodeURIComponent(a.id)}/editar">Editar</a>
      <button class="btn btn-peligro" id="borrar" type="button">Borrar</button>
    </main>`;

  contenedor.querySelector('#borrar').addEventListener('click', async () => {
    if (!confirm(`¿Borrar el apunte «${a.titulo}»? No se puede deshacer.`)) return;
    await borrarApunte(a.id);
    toast('Apunte borrado');
    ir('#/apuntes');
  });
}

async function formulario(contenedor, a, inicial = {}) {
  const editando = Boolean(a);
  const n = await nombres();
  // Valores de partida: los del apunte, o los que vienen de la sesión/rotación desde la que se crea
  const sesionInicial = n.sesion.get(a?.sesionId ?? inicial.sesionId);
  const valores = {
    titulo: a?.titulo ?? inicial.compartido?.titulo ?? '',
    texto: a?.texto ?? inicial.compartido?.texto ?? '',
    fecha: a?.fecha ?? sesionInicial?.fecha ?? hoyISO(),
    sesionId: sesionInicial?.id ?? '',
    rotacionId: a ? a.rotacionId ?? '' : inicial.rotacionId ?? sesionInicial?.rotacionId ?? '',
  };
  // Si se crea desde una sesión o rotación, se vuelve a ella (al cancelar y al guardar)
  const desde = !editando && inicial.sesionId && n.sesion.has(inicial.sesionId)
    ? `#/sesiones/${encodeURIComponent(inicial.sesionId)}`
    : !editando && inicial.rotacionId && n.rotacion.has(inicial.rotacionId)
      ? `#/rotaciones/${encodeURIComponent(inicial.rotacionId)}`
      : null;
  const volver = editando ? `#/apuntes/${encodeURIComponent(a.id)}` : desde ?? '#/apuntes';

  const sesionesOrdenadas = [...n.sesiones].sort((x, y) => y.fecha.localeCompare(x.fecha));
  const opcionesSesion = sesionesOrdenadas
    .map((s) => `<option value="${esc(s.id)}"${s.id === valores.sesionId ? ' selected' : ''}>${fechaLegible(s.fecha)} · ${esc(s.titulo)}</option>`)
    .join('');
  const opcionesRotacion = n.rotaciones
    .filter((r) => !r.archivada || r.id === valores.rotacionId)
    .map((r) => `<option value="${esc(r.id)}"${r.id === valores.rotacionId ? ' selected' : ''}>${esc(r.nombre)}</option>`)
    .join('');

  contenedor.innerHTML = `
    ${cabecera(editando ? 'Editar apunte' : 'Nuevo apunte', { atras: volver })}
    <main>
      <form id="form" novalidate>
        <label for="titulo">Título <span class="obligatorio">*</span></label>
        <input id="titulo" name="titulo" required maxlength="160" value="${esc(valores.titulo)}" placeholder="Ej.: Cálculo de osmolaridad" autocomplete="off">

        <label for="texto">Apunte</label>
        <textarea id="texto" name="texto" class="texto-largo" maxlength="200000" placeholder="Lo que quieras guardar…">${esc(valores.texto)}</textarea>
        <div class="herramientas-texto">
          <button class="btn" id="btn-pegar" type="button">📋 Pegar</button>
          <button class="btn" id="btn-pdf" type="button">📄 Texto desde un PDF</button>
          <input type="file" id="archivo-pdf" accept="application/pdf,.pdf" hidden>
        </div>
        <p class="ayuda" id="estado-pdf" role="status">${
          inicial.compartido ? '✅ Texto recibido desde otra app. Revísalo, ponle título y elige su sesión o rotación.' : ''
        }</p>
        <details class="guia-lens">
          <summary>📷 ¿Apuntes a mano, una foto o una pizarra? Pásalos a texto</summary>
          <p class="ayuda">Tu móvil ya sabe leer el texto de las fotos (también la letra a mano). Copia el texto y pégalo aquí con «📋 Pegar».</p>
          <p><strong>Android (Google Lens)</strong></p>
          <ol class="pasos">
            <li>Haz la foto o ábrela en <strong>Google Fotos</strong>.</li>
            <li>Pulsa <strong>Lens</strong> (o el icono de la cámara con lupa) y elige <strong>Texto</strong>.</li>
            <li>Pulsa <strong>Seleccionar todo</strong> y después <strong>Copiar</strong>.</li>
            <li>Vuelve aquí y pulsa <strong>📋 Pegar</strong>.</li>
          </ol>
          <p class="ayuda">⚡ Más rápido, si tienes la app instalada: en Lens pulsa <strong>Compartir</strong> (en vez de Copiar)
            y elige <strong>Mis Prácticas</strong>. Se abre un apunte nuevo con el texto ya puesto.</p>
          <p><strong>iPhone (Texto en vivo)</strong></p>
          <ol class="pasos">
            <li>Abre la foto en <strong>Fotos</strong> y pulsa el icono de <strong>Texto en vivo</strong> (abajo a la derecha).</li>
            <li>Mantén pulsado el texto, elige <strong>Seleccionar todo</strong> y <strong>Copiar</strong>.</li>
            <li>Vuelve aquí y pulsa <strong>📋 Pegar</strong>.</li>
          </ol>
          <p class="ayuda">Revisa el texto: con letra a mano puede haber errores. La foto no se guarda en la app.</p>
        </details>
        <p class="aviso aviso-mini">⚠️ ${AVISO_PACIENTES} Tampoco importes documentos que los contengan.</p>

        <label for="fecha">Fecha <span class="obligatorio">*</span></label>
        <input id="fecha" name="fecha" type="date" value="${esc(valores.fecha)}">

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
        <p class="ayuda">Al elegir una sesión, su fecha y su rotación se rellenan solas.</p>

        <p class="aviso" id="error" hidden></p>
        <button class="btn btn-primario" type="submit">Guardar</button>
        <a class="btn" href="${volver}">Cancelar</a>
      </form>
    </main>`;

  const form = contenedor.querySelector('#form');
  const cajaError = contenedor.querySelector('#error');
  const selSesion = form.querySelector('#sesionId');
  const selRotacion = form.querySelector('#rotacionId');
  prepararImportarPDF(form);
  prepararPegar(form);

  // Al elegir una sesión se propone su rotación y, si es un apunte nuevo, su fecha (se pueden cambiar)
  selSesion.addEventListener('change', () => {
    const s = n.sesion.get(selSesion.value);
    if (s?.rotacionId && n.rotacion.has(s.rotacionId)) selRotacion.value = s.rotacionId;
    if (s && !editando) form.querySelector('#fecha').value = s.fecha;
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    const error = validarApunte(datos);
    if (error) {
      cajaError.textContent = error;
      cajaError.hidden = false;
      return;
    }
    try {
      if (editando) {
        await editarApunte(a.id, datos);
        toast('Cambios guardados');
        ir(`#/apuntes/${encodeURIComponent(a.id)}`);
      } else {
        const nuevo = await crearApunte(datos);
        toast('Apunte guardado');
        ir(desde ?? `#/apuntes/${encodeURIComponent(nuevo.id)}`);
      }
    } catch (e) {
      cajaError.textContent = e.message || 'No se ha podido guardar.';
      cajaError.hidden = false;
    }
  });
}

/**
 * Botón "Texto desde un PDF": saca el texto del PDF (en el móvil) y lo añade al apunte para revisarlo.
 * El archivo no se guarda: solo el texto que quede en el cuadro al pulsar Guardar.
 */
function prepararImportarPDF(form) {
  const boton = form.querySelector('#btn-pdf');
  const input = form.querySelector('#archivo-pdf');
  const estado = form.querySelector('#estado-pdf');
  const cajaTexto = form.querySelector('#texto');
  const cajaTitulo = form.querySelector('#titulo');

  boton.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    boton.disabled = true;
    estado.textContent = 'Preparando el lector de PDF… (la primera vez tarda un poco)';
    try {
      const { extraerTextoPDF } = await import('../export/importar-pdf.js');
      const { texto, paginas, escaneado } = await extraerTextoPDF(archivo, (n, total) => {
        estado.textContent = `Leyendo página ${n} de ${total}…`;
      });
      if (escaneado) {
        estado.textContent =
          'Este PDF no tiene texto que se pueda leer (parece escaneado o una foto). Prueba a sacar el texto con Google Lens y pégalo aquí.';
        return;
      }
      cajaTexto.value = cajaTexto.value.trim() ? `${cajaTexto.value.trim()}\n\n${texto}` : texto;
      if (!cajaTitulo.value.trim()) cajaTitulo.value = archivo.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 160);
      estado.textContent = `✅ Texto de ${paginas} página(s) añadido (${texto.length.toLocaleString('es-ES')} caracteres). Revísalo y quita lo que no necesites antes de guardar.`;
      cajaTexto.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (e) {
      estado.textContent = `⚠️ ${e.message || 'No se ha podido leer el PDF.'}`;
    } finally {
      boton.disabled = false;
    }
  });
}

/** Botón "Pegar": añade lo copiado (p. ej. desde Google Lens) donde esté el cursor, o al final. */
function prepararPegar(form) {
  const cajaTexto = form.querySelector('#texto');
  // Recuerda dónde estaba el cursor antes de pulsar el botón (al pulsarlo, el cuadro pierde el foco)
  let posicion = null;
  cajaTexto.addEventListener('blur', () => {
    posicion = [cajaTexto.selectionStart, cajaTexto.selectionEnd];
  });
  form.querySelector('#btn-pegar').addEventListener('click', async () => {
    let pegado = '';
    try {
      pegado = await navigator.clipboard.readText();
    } catch {
      toast('El móvil no deja pegar con el botón: mantén pulsado el cuadro de texto y elige «Pegar».');
      cajaTexto.focus();
      return;
    }
    pegado = pegado.replace(/\r\n?/g, '\n').trim();
    if (!pegado) {
      toast('No hay nada copiado todavía.');
      return;
    }
    const actual = cajaTexto.value;
    const [ini, fin] = posicion && document.activeElement !== cajaTexto && actual ? posicion : [actual.length, actual.length];
    const antes = actual.slice(0, ini);
    const despues = actual.slice(fin);
    // Lo pegado va en su propia línea, sin pegarse a las palabras de antes o de después
    const separador = antes && !antes.endsWith('\n') ? '\n' : '';
    const separadorFinal = despues && !despues.startsWith('\n') ? '\n' : '';
    cajaTexto.value = antes + separador + pegado + separadorFinal + despues;
    const cursor = (antes + separador + pegado).length;
    cajaTexto.focus();
    cajaTexto.setSelectionRange(cursor, cursor);
    posicion = [cursor, cursor];
    toast('Texto pegado. Revísalo antes de guardar.');
  });
}
