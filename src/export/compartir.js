// Entregar un archivo al usuario: menú "Compartir" del móvil si existe; si no, descarga.

/**
 * @returns {Promise<'compartido'|'descargado'|'cancelado'>}
 */
export async function compartirArchivo(nombre, contenido, tipo = 'application/json') {
  const archivo = new File([contenido], nombre, { type: tipo });

  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return 'compartido';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelado'; // el usuario cerró el menú
      // Otro fallo: seguimos con la descarga normal
    }
  }

  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'descargado';
}

/** Fecha de hoy como AAAA-MM-DD (hora local) para el nombre del archivo. */
export function hoyISO() {
  const d = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}
