// Barra de navegación inferior con 5 botones (Ajustes está arriba a la derecha del Inicio)

// Iconos dibujados con SVG (líneas sencillas, sin librerías)
const svg = (trazos) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazos}</svg>`;

const ENLACES = [
  { ruta: 'inicio', texto: 'Inicio', icono: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v12h14V9"/><path d="M10 21v-6h4v6"/>') },
  { ruta: 'rotaciones', texto: 'Rotaciones', icono: svg('<path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16"/><path d="M12 7v6M9 10h6"/><path d="M2 21h20"/>') },
  { ruta: 'horas', texto: 'Horas', icono: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') },
  { ruta: 'tareas', texto: 'Tareas', icono: svg('<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="2"/>') },
  { ruta: 'apuntes', texto: 'Apuntes', icono: svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 8h6"/>') },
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

/** Número (en rojo) sobre la pestaña de un módulo; 0 lo quita. */
export function ponerContador(nav, modulo, n) {
  const enlace = nav.querySelector(`a[data-modulo="${modulo}"]`);
  if (!enlace) return;
  let globo = enlace.querySelector('.contador');
  if (!n) {
    globo?.remove();
    enlace.removeAttribute('aria-description');
    return;
  }
  if (!globo) {
    globo = document.createElement('span');
    globo.className = 'contador';
    globo.setAttribute('aria-hidden', 'true');
    enlace.append(globo);
  }
  globo.textContent = n > 9 ? '9+' : String(n);
  enlace.setAttribute('aria-description', `${n} con aviso`);
}
