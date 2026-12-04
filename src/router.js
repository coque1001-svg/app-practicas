// Navegación sencilla por la parte "#/..." de la dirección.
// Ejemplo: #/rotaciones/abc-123/editar → módulo "rotaciones", partes ["abc-123", "editar"]

/**
 * @param {Record<string, (contenedor: HTMLElement, partes: string[]) => (void|Promise<void>)>} rutas
 * @param {(modulo: string) => void} alCambiar se avisa del módulo activo (para la barra inferior)
 */
export function iniciarRouter(contenedor, rutas, alCambiar, rutaPorDefecto = 'inicio') {
  async function mostrar() {
    anterior = actual;
    actual = location.hash;
    const [modulo, ...partes] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const vista = rutas[modulo];
    if (!vista) {
      location.replace(`#/${rutaPorDefecto}`);
      return;
    }
    alCambiar(modulo);
    window.scrollTo(0, 0);
    contenedor.onclick = null; // quita los clics de la pantalla anterior (el Inicio los usa)
    try {
      await vista(contenedor, partes.map(decodeURIComponent));
    } catch (error) {
      console.error(error);
      contenedor.innerHTML = `<main><div class="aviso">Ha ocurrido un error al mostrar esta pantalla.</div></main>`;
    }
  }
  window.addEventListener('hashchange', mostrar);
  mostrar();
}

// Pantalla anterior y actual (p. ej. para que «←» vuelva a la lista de sesiones o al Inicio)
let anterior = '';
let actual = '';

/** Dirección de la pantalla anterior ('' al abrir la app). */
export function rutaAnterior() {
  return anterior;
}

/** Ir a otra pantalla desde el código. */
export function ir(ruta) {
  location.hash = ruta;
}
