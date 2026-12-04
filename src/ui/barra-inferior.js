// Barra de navegación inferior con 5 botones (Ajustes está arriba a la derecha del Inicio)

import { icono } from './iconos.js';

const ENLACES = [
  { ruta: 'inicio', texto: 'Inicio', icono: icono('inicio') },
  { ruta: 'rotaciones', texto: 'Rotaciones', icono: icono('rotacion') },
  // Horas: oculta por ahora (se repensará); la pantalla sigue en #/horas. Su hueco es para Sesiones.
  { ruta: 'sesiones', texto: 'Sesiones', icono: icono('sesion') },
  { ruta: 'tareas', texto: 'Tareas', icono: icono('tarea') },
  { ruta: 'apuntes', texto: 'Apuntes', icono: icono('apunte') },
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
