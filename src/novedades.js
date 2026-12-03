// Lee las novedades de CAMBIOS.md (texto sencillo) para mostrarlas en Ajustes.

/**
 * Convierte el texto de CAMBIOS.md en una lista:
 * [{ version: '0.3.0', fecha: '2026-12-03', cambios: ['…', '…'] }, …] (la más nueva primero).
 */
export function leerNovedades(texto) {
  const versiones = [];
  for (const linea of String(texto).split(/\r?\n/)) {
    const titulo = linea.match(/^##\s+(\S+)\s*(?:—|-)\s*(\S+)/);
    if (titulo) {
      versiones.push({ version: titulo[1], fecha: titulo[2], cambios: [] });
    } else if (linea.startsWith('- ') && versiones.length) {
      versiones[versiones.length - 1].cambios.push(linea.slice(2).trim());
    }
  }
  return versiones;
}
