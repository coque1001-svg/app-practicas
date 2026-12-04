// Piezas de interfaz reutilizables en todas las pantallas
import { normalizarHora, mascaraHora } from '../db/modelo.js';
import { icono } from './iconos.js';

/**
 * Convierte texto en HTML seguro (evita que un texto con < o > rompa la página
 * o ejecute código, p. ej. al importar un archivo de otra persona).
 */
export function esc(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Cabecera superior con título y, opcionalmente, botón "atrás"
 * y un botón a la derecha (HTML ya preparado, p. ej. el de Ajustes).
 */
export function cabecera(titulo, { atras, derecha = '' } = {}) {
  const botonAtras = atras
    ? `<a class="btn-icono" href="${esc(atras)}" aria-label="Volver">←</a>`
    : '';
  return `<header class="cabecera">${botonAtras}<h1>${esc(titulo)}</h1>${derecha}</header>`;
}

export const AVISO_PACIENTES =
  'No introduzcas datos identificables de pacientes (nombre, historia clínica, fecha de nacimiento, habitación…).';

/**
 * Aviso de pacientes discreto, para poner justo encima del botón Guardar
 * (texto completo, sin recuadro: visible pero sin resultar agresivo).
 */
export function notaPacientes(extra = '') {
  return `<p class="nota-pacientes">${icono('aviso', 'i-aviso')}<span>${AVISO_PACIENTES}${extra ? ` ${extra}` : ''}</span></p>`;
}

/**
 * Botón redondo «+» flotante (abajo a la derecha, encima de la barra) para crear algo nuevo.
 * modulo: rotaciones | tareas | apuntes (toma el color de acento de ese módulo).
 */
export function botonFlotante(href, texto, modulo) {
  return `<a class="fab fab-${esc(modulo)}" href="${esc(href)}" aria-label="${esc(texto)}" title="${esc(texto)}">${icono('mas')}</a>`;
}

/** Botón ✏️ para la cabecera de una ficha (sustituye al botón grande «Editar»). */
export function botonEditar(href, texto = 'Editar') {
  return `<a class="btn-icono btn-editar" href="${esc(href)}" aria-label="${esc(texto)}" title="${esc(texto)}">${icono('editar')}</a>`;
}

/** Muestra un mensaje breve que desaparece solo. */
export function toast(mensaje) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = mensaje;
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

/** Pantalla "próximamente" para módulos aún no hechos. */
export function pantallaProximamente(titulo, icono, descripcion) {
  return `
    ${cabecera(titulo)}
    <main>
      <div class="vacio">
        <div class="grande">${icono}</div>
        <h2>Próximamente</h2>
        <p>${esc(descripcion)}</p>
      </div>
    </main>`;
}

/**
 * Campo de hora que abre el teclado numérico (en vez del reloj de agujas de Android).
 * Se escribe "830" o "8:30" y, al salir del campo, queda "08:30".
 */
export function campoHora({ name, id = '', value = '' }) {
  return `<input class="campo-hora" type="text" inputmode="numeric" maxlength="5" placeholder="hh:mm" autocomplete="off"
    name="${esc(name)}"${id ? ` id="${esc(id)}"` : ''} value="${esc(value)}">`;
}

// Comportamiento de todos los campos de hora de la app (se activa una sola vez)
// Mientras se escribe: los ":" se ponen solos ("0830" → "08:30", "8" → "08:")
document.addEventListener('input', (e) => {
  const campo = e.target.closest?.('.campo-hora');
  if (!campo) return;
  const borrando = String(e.inputType || '').startsWith('delete');
  const nuevo = mascaraHora(campo.value, borrando);
  if (nuevo !== campo.value) campo.value = nuevo;
  campo.classList.remove('hora-mal');
});
// Al salir del campo: se completa ("08:" → "08:00") o se marca en rojo si no es una hora
document.addEventListener('focusout', (e) => {
  const campo = e.target.closest?.('.campo-hora');
  if (!campo) return;
  const valor = campo.value.replace(/:$/, ''); // "08:" cuenta como "08" → 08:00
  const incompleta = /^\d\d:\d$/.test(valor); // "08:3": falta una cifra de los minutos
  const hora = incompleta ? null : normalizarHora(valor);
  if (hora === null) campo.classList.add('hora-mal');
  else campo.value = hora;
});
