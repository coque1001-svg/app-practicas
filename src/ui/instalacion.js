// Detección de instalación ("Añadir a pantalla de inicio")

let eventoInstalar = null;

// Android/Chrome avisa cuando la app se puede instalar; guardamos el aviso
// para ofrecer un botón "Instalar ahora". (iPhone no tiene esto.)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
});
window.addEventListener('appinstalled', () => {
  eventoInstalar = null;
});

export function estaInstalada() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

export function esIOS() {
  const ua = navigator.userAgent;
  // Los iPad modernos se presentan como Mac, pero con pantalla táctil
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function puedeInstalarDirecto() {
  return eventoInstalar !== null;
}

/** Muestra el diálogo de instalación de Android. Devuelve true si se instaló. */
export async function instalarDirecto() {
  if (!eventoInstalar) return false;
  eventoInstalar.prompt();
  const { outcome } = await eventoInstalar.userChoice;
  eventoInstalar = null;
  return outcome === 'accepted';
}
