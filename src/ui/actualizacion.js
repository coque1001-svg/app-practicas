// Actualizaciones de la app (regla 4 de CLAUDE.md):
// la versión nueva se descarga sola, pero NO se activa hasta que el usuario lo decide,
// para no perder nunca lo que se esté escribiendo.
import { registerSW } from 'virtual:pwa-register';

const CADA_HORA = 60 * 60 * 1000;

/** Registra el service worker (modo sin conexión) y avisa cuando hay versión nueva. */
export function iniciarActualizaciones() {
  const actualizar = registerSW({
    immediate: true,
    onNeedRefresh() {
      mostrarAviso(() => actualizar(true)); // true = activar la versión nueva y recargar
    },
    onRegisteredSW(_url, registro) {
      if (!registro) return;
      // Comprobar si hay versión nueva al volver a la app y cada hora
      // (en iPhone, si no se pide, casi nunca lo comprueba).
      const comprobar = () => {
        if (navigator.onLine) registro.update().catch(() => {});
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') comprobar();
      });
      setInterval(comprobar, CADA_HORA);
    },
  });
}

/** Franja fija encima de la barra inferior con "Reiniciar ahora" y "Más tarde". */
export function mostrarAviso(alReiniciar) {
  if (document.querySelector('.aviso-version')) return;
  const caja = document.createElement('div');
  caja.className = 'aviso-version';
  caja.setAttribute('role', 'alert');
  caja.innerHTML = `
    <p><strong>Hay una versión nueva, reinicia la app.</strong><br>
    <span>Si estás escribiendo algo, guárdalo antes.</span></p>
    <div class="aviso-version-botones">
      <button type="button" class="btn" data-mas-tarde>Más tarde</button>
      <button type="button" class="btn btn-primario" data-reiniciar>Reiniciar ahora</button>
    </div>`;
  caja.querySelector('[data-mas-tarde]').addEventListener('click', () => caja.remove());
  caja.querySelector('[data-reiniciar]').addEventListener('click', () => {
    caja.querySelector('[data-reiniciar]').disabled = true;
    alReiniciar();
  });
  document.body.append(caja);
}
