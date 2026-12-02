// Navegación sencilla por la parte "#/..." de la dirección.
// Ejemplo: #/rotaciones/abc-123/editar → módulo "rotaciones", partes ["abc-123", "editar"]

/**
 * @param {Record<string, (contenedor: HTMLElement, partes: string[]) => (void|Promise<void>)>} rutas
 * @param {(modulo: string) => void} alCambiar se avisa del módulo activo (para la barra inferior)
 */
export function iniciarRouter(contenedor, rutas, alCambiar, rutaPorDefecto = 'rotaciones') {
  async function mostrar() {
    const [modulo, ...partes] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const vista = rutas[modulo];
    if (!vista) {
      location.replace(`#/${rutaPorDefecto}`);
      return;
    }
    alCambiar(modulo);
    window.scrollTo(0, 0);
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

/** Ir a otra pantalla desde el código. */
export function ir(ruta) {
  location.hash = ruta;
}
