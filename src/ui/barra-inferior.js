// Barra de navegación inferior con los 5 módulos

// Iconos dibujados con SVG (líneas sencillas, sin librerías)
const svg = (trazos) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazos}</svg>`;

const ENLACES = [
  { ruta: 'rotaciones', texto: 'Rotaciones', icono: svg('<path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16"/><path d="M12 7v6M9 10h6"/><path d="M2 21h20"/>') },
  { ruta: 'horas', texto: 'Horas', icono: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') },
  { ruta: 'tareas', texto: 'Tareas', icono: svg('<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="2"/>') },
  { ruta: 'aprendizajes', texto: 'Aprendizajes', icono: svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 8h6"/>') },
  { ruta: 'ajustes', texto: 'Ajustes', icono: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>') },
];

/** Crea la barra una sola vez. */
export function crearBarraInferior() {
  const nav = document.createElement('nav');
  nav.className = 'barra-inferior';
  nav.setAttribute('aria-label', 'Módulos');
  nav.innerHTML = ENLACES.map(
    (e) => `<a href="#/${e.ruta}" data-modulo="${e.ruta}">${e.icono}<span>${e.texto}</span></a>`,
  ).join('');
  return nav;
}

/** Marca como activo el módulo de la pantalla actual. */
export function marcarActivo(nav, modulo) {
  for (const a of nav.querySelectorAll('a')) {
    const activo = a.dataset.modulo === modulo;
    a.classList.toggle('activo', activo);
    if (activo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
