// Piezas de interfaz reutilizables en todas las pantallas
import { normalizarHora } from '../db/modelo.js';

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
document.addEventListener('input', (e) => {
  const campo = e.target.closest?.('.campo-hora');
  if (!campo) return;
  const limpio = campo.value.replace(/[^\d:]/g, ''); // solo cifras y ":"
  if (limpio !== campo.value) campo.value = limpio;
  campo.classList.remove('hora-mal');
});
document.addEventListener('focusout', (e) => {
  const campo = e.target.closest?.('.campo-hora');
  if (!campo) return;
  const hora = normalizarHora(campo.value);
  if (hora === null) campo.classList.add('hora-mal');
  else campo.value = hora;
});
