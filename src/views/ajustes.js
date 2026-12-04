// Pantalla de Ajustes: privacidad, copia de seguridad, espacio, protección de datos e instalación.
import { cabecera, esc, toast, AVISO_PACIENTES } from '../ui/comun.js';
import { icono } from '../ui/iconos.js';
import { MODULOS, NOMBRES_MODULOS } from '../db/modelo.js';
import { db } from '../db/database.js';
import { exportarJSON, leerCopia, importarCopia, resumenCopia } from '../export/backup.js';
import { compartirArchivo, hoyISO } from '../export/compartir.js';
import { estaInstalada, esIOS, puedeInstalarDirecto, instalarDirecto } from '../ui/instalacion.js';
import { leerNovedades } from '../novedades.js';
import { apuntarCopia, ultimaCopia } from '../export/recordatorio.js';
import textoCambios from '../../CAMBIOS.md?raw';

function textoUltimaCopia() {
  const u = ultimaCopia();
  return u
    ? `Última copia completa: ${u.toLocaleDateString('es-ES')} en este móvil.`
    : 'Aún no has hecho ninguna copia completa (con todos los módulos marcados) en este móvil.';
}

/** Novedades de las 3 últimas versiones (la actual, abierta). */
function htmlNovedades() {
  return leerNovedades(textoCambios)
    .slice(0, 3)
    .map(
      (v, i) => `<details class="novedades"${i === 0 ? ' open' : ''}>
        <summary>Versión ${esc(v.version)} · ${esc(v.fecha.split('-').reverse().join('/'))}</summary>
        <ul>${v.cambios.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      </details>`,
    )
    .join('');
}

export async function vistaAjustes(contenedor) {
  const casillas = MODULOS.map(
    (m) => `<label class="casilla"><input type="checkbox" name="modulo" value="${m}" checked> ${NOMBRES_MODULOS[m]}</label>`,
  ).join('');

  contenedor.innerHTML = `
    ${cabecera('Ajustes', { atras: '#/inicio' })}
    <main>
      <div class="aviso" role="note"><strong>⚠️ Privacidad.</strong> ${AVISO_PACIENTES}
        Esta app guarda tus datos solo en este móvil; no se envían a ningún sitio.</div>

      <section class="tarjeta">
        <h2>Copia de seguridad</h2>
        <p class="ayuda">Guarda un archivo con tus datos (por ejemplo en Drive o enviándotelo por correo). Hazlo a menudo: si borras la app o cambias de móvil, es la única forma de recuperarlos.</p>
        <form id="form-exportar">
          ${casillas}
          <button class="btn btn-primario" type="submit">Exportar copia</button>
          <p class="ayuda">${textoUltimaCopia()}</p>
        </form>
        <button class="btn" id="btn-importar" type="button">Importar copia…</button>
        <input type="file" id="archivo" accept=".json,application/json" hidden>
        <p class="ayuda">Al importar se sustituyen los datos de los módulos incluidos en el archivo. Se pide confirmación antes.</p>
      </section>

      <section class="tarjeta">
        <h2>Exportar para Claude</h2>
        <p class="ayuda">Un texto ordenado con tus rotaciones, sesiones y apuntes para pegarlo en un chat con Claude
          junto con la guía de prácticas. No sirve como copia de seguridad.</p>
        <a class="btn btn-primario" href="#/exportar-claude">${icono('claude')} Exportar para Claude</a>
      </section>

      <section class="tarjeta">
        <h2>Espacio y protección de datos</h2>
        <div id="espacio"><p class="ayuda">Calculando…</p></div>
        <div id="persistencia"></div>
      </section>

      <section class="tarjeta" id="instalar"></section>

      <section class="tarjeta">
        <h2>Acerca de</h2>
        <p class="ayuda">Mis Prácticas · versión ${esc(__APP_VERSION__)}<br>Sin cuentas, sin anuncios, sin analíticas.</p>
      </section>

      <section class="tarjeta">
        <h2>Novedades</h2>
        ${htmlNovedades()}
      </section>
    </main>`;

  prepararExportar(contenedor);
  prepararImportar(contenedor);
  mostrarEspacio(contenedor.querySelector('#espacio'));
  mostrarPersistencia(contenedor.querySelector('#persistencia'));
  mostrarGuiaInstalacion(contenedor.querySelector('#instalar'));
}

function prepararExportar(contenedor) {
  const form = contenedor.querySelector('#form-exportar');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const modulos = [...form.querySelectorAll('input[name=modulo]:checked')].map((i) => i.value);
    if (!modulos.length) return toast('Marca al menos un módulo');
    try {
      const json = await exportarJSON(modulos);
      const sufijo = modulos.length === MODULOS.length ? 'completa' : modulos.join('-');
      const resultado = await compartirArchivo(`mis-practicas-${sufijo}-${hoyISO()}.json`, json);
      // Solo cuenta como copia de seguridad si incluye todos los módulos y no se canceló
      if (resultado !== 'cancelado' && modulos.length === MODULOS.length) apuntarCopia();
      if (resultado === 'descargado') toast('Copia descargada');
      if (resultado === 'compartido') toast('Copia lista');
    } catch (error) {
      toast(error.message || 'No se ha podido exportar');
    }
  });
}

function prepararImportar(contenedor) {
  const input = contenedor.querySelector('#archivo');
  contenedor.querySelector('#btn-importar').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    try {
      const copia = leerCopia(await archivo.text());
      const resumen = resumenCopia(copia);
      const lineas = Object.entries(resumen)
        .map(([m, n]) => `• ${NOMBRES_MODULOS[m]}: ${n} registro(s)`)
        .join('\n');
      const fecha = copia.exportedAt ? new Date(copia.exportedAt).toLocaleString('es-ES') : 'desconocida';
      const ok = confirm(
        `Copia del ${fecha}.\n\n${lineas}\n\n⚠️ Se SUSTITUIRÁN tus datos actuales de estos módulos. Lo que tengas ahora en ellos se perderá.\n\n¿Continuar?`,
      );
      if (!ok) return;
      await importarCopia(copia);
      toast('Copia importada');
      vistaAjustes(contenedor); // refresca el espacio usado
    } catch (error) {
      alert(error.message || 'No se ha podido importar el archivo.');
    }
  });
}

function formatoBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

async function mostrarEspacio(caja) {
  const cuentas = await Promise.all(MODULOS.map((m) => db.table(m).count()));
  const lista = MODULOS.map((m, i) => `${NOMBRES_MODULOS[m]}: ${cuentas[i]}`).join(' · ');

  let uso = '<p class="ayuda">Tu navegador no informa del espacio usado.</p>';
  if (navigator.storage?.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    const pct = quota ? Math.max((usage / quota) * 100, 0.5) : 0;
    uso = `
      <p><strong>${formatoBytes(usage)}</strong> usados${quota ? ` de ${formatoBytes(quota)} disponibles` : ''}.</p>
      ${quota ? `<div class="barra-uso" aria-hidden="true"><div style="width:${Math.min(pct, 100)}%"></div></div>` : ''}
      <p class="ayuda">Incluye la propia app guardada para usarla sin conexión.</p>`;
  }
  caja.innerHTML = `${uso}<p class="ayuda">Registros: ${lista}</p>`;
}

async function mostrarPersistencia(caja) {
  if (!navigator.storage?.persist) {
    caja.innerHTML = '<p class="ayuda">Este navegador no permite pedir almacenamiento persistente. Haz copias de seguridad a menudo.</p>';
    return;
  }
  const protegido = await navigator.storage.persisted();
  if (protegido) {
    caja.innerHTML = '<p><strong>✔ Datos protegidos.</strong> El navegador no los borrará para liberar espacio.</p>';
    return;
  }
  caja.innerHTML = `
    <p>Tus datos aún no están protegidos: el navegador podría borrarlos si le falta espacio.</p>
    <button class="btn btn-primario" id="btn-persistir" type="button">Proteger mis datos</button>
    <p class="ayuda" id="nota-persistir"></p>`;
  caja.querySelector('#btn-persistir').addEventListener('click', async () => {
    const concedido = await navigator.storage.persist();
    if (concedido) {
      toast('Datos protegidos');
      mostrarPersistencia(caja);
    } else {
      caja.querySelector('#nota-persistir').textContent =
        'El navegador no lo ha concedido todavía. Suele concederlo cuando la app está instalada en la pantalla de inicio y la usas a menudo. Mientras, haz copias de seguridad.';
    }
  });
}

function mostrarGuiaInstalacion(caja) {
  if (estaInstalada()) {
    caja.innerHTML = '<h2>Instalación</h2><p>✔ La app está instalada en tu pantalla de inicio.</p>';
    return;
  }
  const ios = `
    <details ${esIOS() ? 'open' : ''}>
      <summary><strong>iPhone / iPad (Safari)</strong></summary>
      <ol class="pasos">
        <li>Abre esta página en <strong>Safari</strong>.</li>
        <li>Pulsa el botón <strong>Compartir</strong> (cuadrado con flecha hacia arriba).</li>
        <li>Elige <strong>«Añadir a pantalla de inicio»</strong> y pulsa <strong>Añadir</strong>.</li>
        <li>Abre la app siempre desde el icono nuevo.</li>
      </ol>
      <p class="aviso aviso-mini">Importante en iPhone: si no la instalas, Safari puede borrar tus datos tras 7 días sin abrirla.</p>
    </details>`;
  const android = `
    <details ${esIOS() ? '' : 'open'}>
      <summary><strong>Android (Chrome)</strong></summary>
      <ol class="pasos">
        <li>Abre esta página en <strong>Chrome</strong>.</li>
        <li>Pulsa el menú <strong>⋮</strong> (arriba a la derecha).</li>
        <li>Elige <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.</li>
      </ol>
    </details>`;
  caja.innerHTML = `
    <h2>Añadir a pantalla de inicio</h2>
    <p class="ayuda">Instálala para abrirla como una app, usarla sin conexión y proteger mejor tus datos.</p>
    ${puedeInstalarDirecto() ? '<button class="btn btn-primario" id="btn-instalar" type="button">Instalar ahora</button>' : ''}
    ${esIOS() ? ios + android : android + ios}`;
  caja.querySelector('#btn-instalar')?.addEventListener('click', async () => {
    if (await instalarDirecto()) mostrarGuiaInstalacion(caja);
  });
}
