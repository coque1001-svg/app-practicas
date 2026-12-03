// Importar PDF: saca el texto de un PDF DENTRO del móvil (pdf.js), sin enviarlo a ningún sitio.
// pdf.js (~1,8 MB) se descarga solo la primera vez que se importa un PDF, no al abrir la app;
// después queda guardado para usarlo sin conexión (ver vite.config.js).
// Se usa la versión "legacy", que funciona también en móviles algo antiguos.

const MAX_PAGINAS = 300;
const MAX_MB = 40;

let pdfjs = null;
async function cargarPdfjs() {
  if (!pdfjs) {
    const [lib, worker] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.min.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    pdfjs = lib;
  }
  return pdfjs;
}

/**
 * Une los trozos de texto de una página tal como los da pdf.js.
 * items: [{ str, hasEOL }] → texto con saltos de línea, sin espacios sobrantes.
 */
export function textoDePagina(items) {
  let texto = '';
  for (const it of items) {
    if (typeof it.str !== 'string') continue;
    texto += it.str;
    if (it.hasEOL) texto += '\n';
  }
  return limpiarTexto(texto);
}

/** Quita espacios repetidos y líneas en blanco de más. */
export function limpiarTexto(texto) {
  return String(texto ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t ]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** ¿Parece un PDF escaneado (casi sin texto)? */
export function pareceEscaneado(texto, paginas) {
  const letras = (texto.match(/\p{L}/gu) || []).length;
  return letras < Math.max(20, paginas * 15);
}

/**
 * Extrae el texto de un archivo PDF.
 * @param {File} archivo
 * @param {(pagina: number, total: number) => void} [progreso]
 * @returns {Promise<{ texto: string, paginas: number, escaneado: boolean }>}
 */
export async function extraerTextoPDF(archivo, progreso = () => {}) {
  if (archivo.size > MAX_MB * 1024 * 1024) throw new Error(`El PDF es demasiado grande (máx. ${MAX_MB} MB).`);
  const lib = await cargarPdfjs();
  // La "tarea de carga" es la que cierra el documento y libera memoria al terminar (loadingTask.destroy)
  const carga = lib.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), isEvalSupported: false });
  let doc;
  try {
    doc = await carga.promise;
  } catch (e) {
    carga.destroy();
    if (e?.name === 'PasswordException') throw new Error('El PDF tiene contraseña. Ábrelo, guárdalo sin contraseña y vuelve a intentarlo.');
    throw new Error('No se ha podido leer el archivo. ¿Es un PDF válido?');
  }
  try {
    const total = Math.min(doc.numPages, MAX_PAGINAS);
    const paginas = [];
    for (let n = 1; n <= total; n++) {
      progreso(n, total);
      const pagina = await doc.getPage(n);
      const contenido = await pagina.getTextContent();
      paginas.push(textoDePagina(contenido.items));
      pagina.cleanup();
    }
    let texto = paginas.filter(Boolean).join('\n\n');
    if (doc.numPages > MAX_PAGINAS) texto += `\n\n[Solo se han leído las primeras ${MAX_PAGINAS} páginas de ${doc.numPages}.]`;
    return { texto, paginas: total, escaneado: pareceEscaneado(texto, total) };
  } finally {
    carga.destroy();
  }
}
