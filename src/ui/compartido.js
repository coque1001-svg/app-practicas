// Recibir texto desde el menú «Compartir» de Android (p. ej. Google Lens → Compartir → Mis Prácticas).
// El manifiesto (vite.config.js, share_target) hace que Android abra la app con
// ?title=…&text=…&url=… ; aquí se lee eso, se limpia la dirección y se abre un apunte nuevo.
// Solo Android con la app instalada; iPhone no lo permite a las web-apps.

let recibido = null;

/** Convierte los parámetros compartidos en { titulo, texto }, o null si no hay nada. */
export function textoCompartido(params) {
  const limpio = (k) => String(params.get(k) ?? '').replace(/\r\n?/g, '\n').trim();
  const titulo = limpio('title');
  const texto = limpio('text');
  const url = limpio('url');
  if (!titulo && !texto && !url) return null;
  const cuerpo = [texto, url && !texto.includes(url) ? url : ''].filter(Boolean).join('\n\n');
  // Si solo llega un título (algunas apps lo hacen así), se usa como texto
  if (!cuerpo) return { titulo: '', texto: titulo };
  return { titulo: titulo && titulo !== texto ? titulo.slice(0, 160) : '', texto: cuerpo };
}

/**
 * Se llama al arrancar, antes del router. Si la app se abrió desde «Compartir»,
 * guarda el texto y cambia la dirección a #/apuntes/nuevo/compartido (sin el texto en la URL).
 */
export function recogerCompartido() {
  if (!location.search) return;
  const datos = textoCompartido(new URLSearchParams(location.search));
  if (!datos) return;
  recibido = datos;
  history.replaceState(null, '', `${location.pathname}#/apuntes/nuevo/compartido`);
}

/** Entrega (una sola vez) el texto recibido. */
export function tomarCompartido() {
  const datos = recibido;
  recibido = null;
  return datos;
}
