// Piezas de interfaz reutilizables en todas las pantallas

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
