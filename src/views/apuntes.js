// Pantallas de Apuntes: lista, ficha y formulario (nuevo / editar).
// Direcciones:
//   #/apuntes                       lista
//   #/apuntes/nuevo                 nuevo apunte
//   #/apuntes/nuevo/sesion/<id>     nuevo apunte ya ligado a una sesión (y su rotación)
//   #/apuntes/nuevo/rotacion/<id>   nuevo apunte ya ligado a una rotación
//   #/apuntes/<id>                  ficha
//   #/apuntes/<id>/editar           editar
import { cabecera, esc, toast, notaPacientes, botonFlotante, botonEditar } from '../ui/comun.js';
import { icono, estrellaSVG } from '../ui/iconos.js';
import { fechaLegible } from '../db/modelo.js';
import { hoyISO } from '../export/compartir.js';
import { ir } from '../router.js';
import { exportarApuntesElegidos } from './exportar-claude.js';
import { tomarCompartido } from '../ui/compartido.js';
import { botonCompartir, activarCompartir } from '../ui/compartir-elemento.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarSesiones } from '../db/sesiones.js';
import {
  listarApuntes, obtenerApunte, crearApunte, editarApunte, borrarApunte, validarApunte, filtrarApuntes,
  marcarRepasar, todasLasEtiquetas, limpiarEtiquetas, normalizarBusqueda, MAX_ETIQUETAS, MAX_LARGO_ETIQUETA,
} from '../db/apuntes.js';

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

/** Sesión y rotación de un apunte, con sus iconos. */
function origen(a, n) {
  const s = a.sesionId && n.sesion.get(a.sesionId);
  const r = a.rotacionId && n.rotacion.get(a.rotacionId);
  const partes = [];
  if (s) partes.push(`${icono('sesion', 'i-sesion')} ${esc(s.titulo)}`);
  if (r) partes.push(`${icono('rotacion', 'i-rotacion')} ${esc(r.nombre)}`);
  return partes.length ? partes.join(' · ') : 'Sin clasificar';
}

/** Primeras palabras del texto, para la lista. */
function resumen(textoLargo, max = 110) {
  const t = String(textoLargo || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

/** Etiquetas de un apunte como "pastillas" pequeñas. */
function chipsHTML(etiquetas) {
  if (!etiquetas?.length) return '';
  return `<div class="chips">${etiquetas.map((e) => `<span class="chip">${esc(e)}</span>`).join('')}</div>`;
}

/** Botón ⭐ de un apunte (encendida = para repasar). */
function botonEstrella(a) {
  const on = Boolean(a.repasar);
  return `<button type="button" class="estrella${on ? ' activa' : ''}" data-estrella="${esc(a.id)}"
    aria-pressed="${on}" aria-label="Estrella" title="Estrella">${estrellaSVG(on)}</button>`;
}

/**
 * Hace que las ⭐ de dentro de "zona" se marquen o quiten con un toque.
 * "zona" debe ser un elemento nuevo en cada pintado (p. ej. el <main>), para no acumular escuchas.
 * alCambiar(id, valor) es opcional (p. ej. para volver a filtrar la lista).
 */
export function activarEstrellas(zona, alCambiar) {
  if (!zona) return;
  zona.addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-estrella]');
    if (!boton) return;
    e.preventDefault();
    const valor = boton.getAttribute('aria-pressed') !== 'true';
    try {
      await marcarRepasar(boton.dataset.estrella, valor);
    } catch (err) {
      toast(err.message || 'No se ha podido guardar.');
      return;
    }
    boton.setAttribute('aria-pressed', String(valor));
    boton.classList.toggle('activa', valor);
    boton.innerHTML = estrellaSVG(valor);
    toast(valor ? '⭐ Marcado' : 'Estrella quitada');
    alCambiar?.(boton.dataset.estrella, valor);
  });
}

/**
 * Lista corta de apuntes para las fichas de sesión y de rotación.
 *   n:        muestra la sesión y la rotación de cada apunte (n = nombres()).
 *   sesiones: Map id → sesión; muestra solo la sesión de cada apunte (ficha de rotación).
 * Cada apunte lleva su ⭐ (actívalas con activarEstrellas) y sus etiquetas.
 */
export function listaApuntesHTML(apuntes, { n = null, sesiones = null, vacio = 'Aún no hay apuntes.' } = {}) {
  if (!apuntes.length) return `<p class="ayuda">${esc(vacio)}</p>`;
  const extra = (a) => {
    if (n) return ` · ${origen(a, n)}`;
    const s = sesiones && a.sesionId && sesiones.get(a.sesionId);
    return s ? ` · ${icono('sesion', 'i-sesion')} ${esc(s.titulo)}` : '';
  };
  const elementos = apuntes
    .map(
      (a) => `<li><a href="#/apuntes/${encodeURIComponent(a.id)}">
        <div class="titulo">${esc(a.titulo || 'Sin título')}</div>
        <div class="detalle">${fechaLegible(a.fecha)}${extra(a)}</div>
        ${chipsHTML(a.etiquetas)}
        ${a.texto ? `<div class="detalle resumen">${esc(resumen(a.texto))}</div>` : ''}
      </a>${botonEstrella(a)}</li>`,
    )
    .join('');
  return `<ul class="lista lista-apuntes">${elementos}</ul>`;
}

// Búsqueda y filtros de la lista: se recuerdan mientras la app está abierta
const busqueda = { texto: '', filtro: '', etiqueta: '', repasar: false };

/** Abre la lista de apuntes filtrada por una etiqueta (desde la ficha de un apunte). */
function verEtiqueta(nombre) {
  Object.assign(busqueda, { texto: '', filtro: '', etiqueta: nombre, repasar: false });
  ir('#/apuntes');
}

async function lista(contenedor) {
  const [apuntes, n] = await Promise.all([listarApuntes(), nombres()]);

  if (!apuntes.length) {
    contenedor.innerHTML = `
      ${cabecera('Apuntes')}
      <main>
        ${botonFlotante('#/apuntes/nuevo', 'Nuevo apunte', 'apuntes')}
        <div class="vacio"><div class="grande i-apunte">${icono('apunte')}</div><p>Aún no tienes apuntes.<br>Guarda aquí lo que aprendes en cada sesión y rotación.</p></div>
        <a class="btn" href="#/importar">${icono('importar')} Importar compartido…</a>
      </main>`;
    return;
  }

  // Opciones del filtro: solo rotaciones y sesiones que tienen algún apunte
  const conApuntes = (campo) => new Set(apuntes.map((a) => a[campo]).filter(Boolean));
  const rotUsadas = conApuntes('rotacionId');
  const sesUsadas = conApuntes('sesionId');
  const opcionesRot = n.rotaciones
    .filter((r) => rotUsadas.has(r.id))
    .map((r) => `<option value="rot:${esc(r.id)}">${esc(r.nombre)}</option>`)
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

  // Filtros rápidos: ⭐ y una etiqueta (se toca para elegirla y otra vez para quitarla)
  const etiquetas = todasLasEtiquetas(apuntes);
  if (busqueda.etiqueta && !etiquetas.some((e) => normalizarBusqueda(e.nombre) === normalizarBusqueda(busqueda.etiqueta))) busqueda.etiqueta = '';
  const nEstrellas = apuntes.filter((a) => a.repasar).length;
  const chipsFiltro = `
    <div class="filtro-chips" role="group" aria-label="Filtrar por estrella o etiqueta">
      <button type="button" class="chip chip-filtro" data-repasar aria-label="Solo con estrella">${estrellaSVG(true)} <small>${nEstrellas}</small></button>
      ${etiquetas
        .map((e) => `<button type="button" class="chip chip-filtro" data-etiqueta="${esc(e.nombre)}">${esc(e.nombre)} <small>${e.n}</small></button>`)
        .join('')}
    </div>`;

  contenedor.innerHTML = `
    ${cabecera('Apuntes')}
    <main>
      ${botonFlotante('#/apuntes/nuevo', 'Nuevo apunte', 'apuntes')}
      <div class="buscador">
        <input id="buscar" type="search" placeholder="Buscar en los apuntes" value="${esc(busqueda.texto)}" autocomplete="off" aria-label="Buscar en los apuntes">
        <select id="filtro" aria-label="Filtrar apuntes">
          <option value="">Todos los apuntes</option>
          ${haySinClasificar ? '<option value="sin">Sin clasificar</option>' : ''}
          ${opcionesRot ? `<optgroup label="Rotación">${opcionesRot}</optgroup>` : ''}
          ${opcionesSes ? `<optgroup label="Sesión de formación">${opcionesSes}</optgroup>` : ''}
        </select>
      </div>
      ${chipsFiltro}
      <p class="ayuda" id="cuenta"></p>
      <div id="resultados"></div>
      <button class="btn" id="exportar" type="button">${icono('compartir')} Compartir o exportar estos apuntes</button>
      <a class="btn" href="#/importar">${icono('importar')} Importar compartido…</a>
    </main>`;

  const campoBuscar = contenedor.querySelector('#buscar');
  const selFiltro = contenedor.querySelector('#filtro');
  selFiltro.value = busqueda.filtro;

  const zonaChips = contenedor.querySelector('.filtro-chips');
  let elegidos = apuntes;
  const pintar = () => {
    busqueda.texto = campoBuscar.value;
    busqueda.filtro = selFiltro.value;
    // Chips encendidos según el filtro actual
    zonaChips.querySelector('[data-repasar]').setAttribute('aria-pressed', String(busqueda.repasar));
    for (const b of zonaChips.querySelectorAll('[data-etiqueta]')) {
      b.setAttribute('aria-pressed', String(normalizarBusqueda(b.dataset.etiqueta) === normalizarBusqueda(busqueda.etiqueta)));
    }
    elegidos = filtrarApuntes(apuntes, busqueda);
    const filtrando = busqueda.texto.trim() || busqueda.filtro || busqueda.etiqueta || busqueda.repasar;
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
    if (busqueda.repasar) partes.push('con ⭐');
    if (busqueda.etiqueta) partes.push(`etiqueta «${busqueda.etiqueta}»`);
    if (busqueda.filtro) partes.push(selFiltro.selectedOptions[0].textContent.trim());
    if (busqueda.texto.trim()) partes.push(`búsqueda «${busqueda.texto.trim()}»`);
    exportarApuntesElegidos(elegidos.map((a) => a.id), partes.join(', '));
    ir('#/exportar-claude/apuntes');
  });
  campoBuscar.addEventListener('input', pintar);
  selFiltro.addEventListener('change', pintar);
  zonaChips.addEventListener('click', (e) => {
    const chip = e.target.closest('button');
    if (!chip) return;
    if (chip.hasAttribute('data-repasar')) busqueda.repasar = !busqueda.repasar;
    else busqueda.etiqueta = chip.getAttribute('aria-pressed') === 'true' ? '' : chip.dataset.etiqueta;
    pintar();
  });
  // Al tocar una ⭐: se actualiza el número del chip y, si se filtra por ⭐, la lista
  activarEstrellas(contenedor.querySelector('main'), (id, valor) => {
    const a = apuntes.find((x) => x.id === id);
    if (a) a.repasar = valor;
    zonaChips.querySelector('[data-repasar] small').textContent = String(apuntes.filter((x) => x.repasar).length);
    if (busqueda.repasar) pintar();
  });
  pintar();
}

async function ficha(contenedor, a) {
  const n = await nombres();
  const s = a.sesionId && n.sesion.get(a.sesionId);
  const r = a.rotacionId && n.rotacion.get(a.rotacionId);
  contenedor.innerHTML = `
    ${cabecera(a.titulo || 'Apunte', { atras: '#/apuntes', derecha: botonEditar(`#/apuntes/${encodeURIComponent(a.id)}/editar`) })}
    <main>
      <div class="tarjeta">
        <div class="ficha-apunte-arriba">
          ${
            a.etiquetas?.length
              ? `<div class="chips">${a.etiquetas
                  .map((e) => `<button type="button" class="chip chip-enlace" data-ver-etiqueta="${esc(e)}" aria-label="Ver los apuntes con la etiqueta ${esc(e)}">${esc(e)}</button>`)
                  .join('')}</div>`
              : '<span></span>'
          }
          ${botonEstrella(a)}
        </div>
        <dl class="datos">
          <dt>Fecha</dt><dd>${fechaLegible(a.fecha)}</dd>
          ${s ? `<dt>Sesión</dt><dd><a href="#/sesiones/${encodeURIComponent(s.id)}">${icono('sesion', 'i-sesion')} ${esc(s.titulo)}</a> · ${fechaLegible(s.fecha)}</dd>` : ''}
          ${r ? `<dt>Rotación</dt><dd><a href="#/rotaciones/${encodeURIComponent(r.id)}">${icono('rotacion', 'i-rotacion')} ${esc(r.nombre)}</a></dd>` : ''}
          ${!s && !r ? '<dt>Clasificación</dt><dd>Sin clasificar</dd>' : ''}
        </dl>
      </div>
      <div class="tarjeta texto-apunte">${a.texto ? esc(a.texto) : '<span class="ayuda">Sin texto</span>'}</div>
      ${botonCompartir('Compartir apunte')}
      <button class="btn btn-peligro boton-final" id="borrar" type="button">Borrar apunte</button>
    </main>`;

  const main = contenedor.querySelector('main');
  activarEstrellas(main);
  activarCompartir(main, 'apunte', a);
  // Tocar una etiqueta abre la lista con los apuntes que la llevan
  main.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-ver-etiqueta]');
    if (chip) verEtiqueta(chip.dataset.verEtiqueta);
  });

  contenedor.querySelector('#borrar').addEventListener('click', async () => {
    if (!confirm(`¿Borrar el apunte «${a.titulo}»? No se puede deshacer.`)) return;
    await borrarApunte(a.id);
    toast('Apunte borrado');
    ir('#/apuntes');
  });
}

async function formulario(contenedor, a, inicial = {}) {
  const editando = Boolean(a);
  const [n, todos] = await Promise.all([nombres(), listarApuntes()]);
  const usadas = todasLasEtiquetas(todos).map((e) => e.nombre); // para proponerlas
  let elegidas = [...(a?.etiquetas ?? [])];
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
        <div class="fila-titulo">
          <input id="titulo" name="titulo" required maxlength="160" value="${esc(valores.titulo)}" placeholder="Ej.: Cálculo de osmolaridad" autocomplete="off">
          <label class="estrella-form" title="Estrella">
            <input type="checkbox" name="repasar" ${a?.repasar ? 'checked' : ''} aria-label="Estrella">
            <span aria-hidden="true">${estrellaSVG(false)}</span>
          </label>
        </div>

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

        <label for="texto">Apunte</label>
        <textarea id="texto" name="texto" class="texto-largo" maxlength="200000" placeholder="Lo que quieras guardar…">${esc(valores.texto)}</textarea>
        <details class="importar-texto">
          <summary class="btn">${icono('importar')} Importar texto…</summary>
          <div class="herramientas-texto">
            <button class="btn" id="btn-pegar" type="button">${icono('pegar')} Pegar</button>
            <button class="btn" id="btn-pdf" type="button">${icono('pdf')} Desde un PDF</button>
            <input type="file" id="archivo-pdf" accept="application/pdf,.pdf" hidden>
          </div>
          <details class="guia-lens">
            <summary>${icono('foto')} ¿Apuntes a mano, una foto o una pizarra?</summary>
            <p class="ayuda">Tu móvil ya sabe leer el texto de las fotos (también la letra a mano). Copia el texto y pégalo aquí con «Pegar».</p>
            <p><strong>Android (Google Lens)</strong></p>
            <ol class="pasos">
              <li>Haz la foto o ábrela en <strong>Google Fotos</strong>.</li>
              <li>Pulsa <strong>Lens</strong> (o el icono de la cámara con lupa) y elige <strong>Texto</strong>.</li>
              <li>Pulsa <strong>Seleccionar todo</strong> y después <strong>Copiar</strong>.</li>
              <li>Vuelve aquí y pulsa <strong>Pegar</strong>.</li>
            </ol>
            <p class="ayuda"><strong>Más rápido</strong>, si tienes la app instalada: en Lens pulsa <strong>Compartir</strong> (en vez de Copiar)
              y elige <strong>Mis Prácticas</strong>. Se abre un apunte nuevo con el texto ya puesto.</p>
            <p><strong>iPhone (Texto en vivo)</strong></p>
            <ol class="pasos">
              <li>Abre la foto en <strong>Fotos</strong> y pulsa el icono de <strong>Texto en vivo</strong> (abajo a la derecha).</li>
              <li>Mantén pulsado el texto, elige <strong>Seleccionar todo</strong> y <strong>Copiar</strong>.</li>
              <li>Vuelve aquí y pulsa <strong>Pegar</strong>.</li>
            </ol>
            <p class="ayuda">Revisa el texto: con letra a mano puede haber errores. La foto no se guarda en la app.</p>
          </details>
        </details>
        <p class="ayuda" id="estado-pdf" role="status">${
          inicial.compartido ? '✔ Texto recibido desde otra app. Revísalo, ponle título y elige su sesión o rotación.' : ''
        }</p>

        <label for="nueva-etiqueta">Etiquetas</label>
        <div class="editor-etiquetas">
          <div class="chips" id="etiquetas-elegidas"></div>
          <div class="fila-etiqueta">
            <input id="nueva-etiqueta" maxlength="${MAX_LARGO_ETIQUETA}" placeholder="Ej.: ECOE, ANTIBIÓTICOS…" autocomplete="off" enterkeyhint="done">
            <button class="btn btn-mini" id="anadir-etiqueta" type="button">Añadir</button>
          </div>
          <div class="chips sugerencias" id="sugerencias"></div>
        </div>

        <p class="aviso" id="error" hidden></p>
        ${notaPacientes('Tampoco importes documentos que los contengan.')}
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

  // Etiquetas: se añaden escribiendo (Añadir, Intro o coma) o tocando una ya usada; × las quita
  const cajaEtiqueta = form.querySelector('#nueva-etiqueta');
  const zonaElegidas = form.querySelector('#etiquetas-elegidas');
  const zonaSugerencias = form.querySelector('#sugerencias');
  const pintarEtiquetas = () => {
    zonaElegidas.innerHTML = elegidas
      .map((e, i) => `<span class="chip chip-elegida">${esc(e)}<button type="button" data-quitar="${i}" aria-label="Quitar ${esc(e)}">×</button></span>`)
      .join('');
    const escrito = normalizarBusqueda(cajaEtiqueta.value);
    const yaElegidas = new Set(elegidas.map(normalizarBusqueda));
    const propuestas = usadas
      .filter((e) => !yaElegidas.has(normalizarBusqueda(e)) && (!escrito || normalizarBusqueda(e).includes(escrito)))
      .slice(0, 12);
    zonaSugerencias.innerHTML = propuestas.length
      ? `<span class="ayuda">Usadas:</span>${propuestas.map((e) => `<button type="button" class="chip chip-filtro" data-poner="${esc(e)}">+ ${esc(e)}</button>`).join('')}`
      : '';
  };
  const anadir = (texto) => {
    elegidas = limpiarEtiquetas([...elegidas, ...String(texto).split(',')], usadas);
    if (elegidas.length >= MAX_ETIQUETAS) toast(`Máximo ${MAX_ETIQUETAS} etiquetas por apunte`);
    pintarEtiquetas();
  };
  form.querySelector('#anadir-etiqueta').addEventListener('click', () => {
    anadir(cajaEtiqueta.value);
    cajaEtiqueta.value = '';
    pintarEtiquetas();
    cajaEtiqueta.focus();
  });
  cajaEtiqueta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault(); // Intro añade la etiqueta, no guarda el apunte
      anadir(cajaEtiqueta.value);
      cajaEtiqueta.value = '';
      pintarEtiquetas();
    }
  });
  cajaEtiqueta.addEventListener('input', () => {
    if (cajaEtiqueta.value.includes(',')) {
      const partes = cajaEtiqueta.value.split(',');
      cajaEtiqueta.value = partes.pop(); // lo que va detrás de la última coma se queda escrito
      anadir(partes.join(','));
    } else pintarEtiquetas();
  });
  form.querySelector('.editor-etiquetas').addEventListener('click', (e) => {
    const quitar = e.target.closest('[data-quitar]');
    if (quitar) {
      elegidas.splice(Number(quitar.dataset.quitar), 1);
      pintarEtiquetas();
    }
    const poner = e.target.closest('[data-poner]');
    if (poner) {
      anadir(poner.dataset.poner);
      cajaEtiqueta.value = '';
      pintarEtiquetas();
    }
  });
  pintarEtiquetas();

  // Al elegir una sesión se propone su rotación y, si es un apunte nuevo, su fecha (se pueden cambiar)
  selSesion.addEventListener('change', () => {
    const s = n.sesion.get(selSesion.value);
    if (s?.rotacionId && n.rotacion.has(s.rotacionId)) selRotacion.value = s.rotacionId;
    if (s && !editando) form.querySelector('#fecha').value = s.fecha;
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    // Lo escrito en "Etiquetas" sin pulsar Añadir también se guarda
    if (cajaEtiqueta.value.trim()) {
      anadir(cajaEtiqueta.value);
      cajaEtiqueta.value = '';
    }
    datos.etiquetas = elegidas;
    datos.repasar = form.querySelector('[name=repasar]').checked;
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
      estado.textContent = `✔ Texto de ${paginas} página(s) añadido (${texto.length.toLocaleString('es-ES')} caracteres). Revísalo y quita lo que no necesites antes de guardar.`;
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
