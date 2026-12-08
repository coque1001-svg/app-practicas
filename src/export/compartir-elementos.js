// Compartir apuntes, sesiones y rotaciones con otra persona.
//
// Un solo archivo .md sirve para todo:
//   1) arriba, el texto legible (el mismo de «Exportar para Claude»): para Claude o para leerlo;
//   2) al final, un bloque de datos oculto (comentario HTML) que la app de otra persona importa.
//
// Al importar no se sustituye nada: solo se AÑADE. Cada rotación y sesión que llega se puede
// juntar con una que ya tengas, crear o dejar sin asociar; los apuntes que ya tienes se saltan.
// Funciones puras (sin base de datos) salvo guardarImportacion, al final.
import { db } from '../db/database.js';
import { FORMAT_VERSION, nuevoId, ahora } from '../db/modelo.js';
import { migrar } from './backup.js';
import { generarMarkdown } from './para-claude.js';

const ID_APP = 'mis-practicas';
const INICIO_BLOQUE = '<!-- mis-practicas:datos';
const FIN_BLOQUE = '-->';

/** Datos que viajan de cada tipo (lo privado se queda en tu móvil: tutor, notas de la rotación, ⭐). */
function rotacionParaCompartir(r) {
  return { ...r, tutor: '', notas: '', archivada: false };
}
function apunteParaCompartir(a) {
  return { ...a, repasar: false };
}

/**
 * Crea el texto del archivo compartido: Markdown legible + bloque de datos para la app.
 *   datos: { rotaciones, sesiones, apuntes } (registros tal como están en la base de datos)
 *   texto: Markdown ya hecho (p. ej. el de «Exportar para Claude» con sus opciones); si no, se genera
 */
export function crearArchivoCompartido({ rotaciones = [], sesiones = [], apuntes = [] }, { descripcion = '', fecha = new Date(), texto: textoHecho = '' } = {}) {
  const limpio = {
    rotaciones: rotaciones.map(rotacionParaCompartir),
    eventos: sesiones.map((s) => ({ ...s })),
    aprendizajes: apuntes.map(apunteParaCompartir),
  };
  const texto = textoHecho || generarMarkdown(
    { rotaciones: limpio.rotaciones, sesiones: limpio.eventos, apuntes: limpio.aprendizajes },
    { descripcion, fecha },
  );
  const paquete = { app: ID_APP, tipo: 'compartido', formatVersion: FORMAT_VERSION, exportedAt: fecha.toISOString(), descripcion, datos: limpio };
  // Dentro de un comentario HTML no puede aparecer «--»: se escribe «--» (en JSON es el mismo texto)
  const json = JSON.stringify(paquete).replace(/--/g, '-\\u002d');
  return `${texto}\n${INICIO_BLOQUE} (datos para importar en la app Mis Prácticas; no forman parte del texto)\n${json}\n${FIN_BLOQUE}\n`;
}

/** Nombre de archivo sencillo: "sesion-nutricion-parenteral.md". */
export function nombreArchivo(prefijo, titulo) {
  const base = String(titulo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${prefijo}${base ? `-${base}` : ''}.md`;
}

const esLista = (x) => Array.isArray(x);

/**
 * Lee un archivo compartido. Devuelve { descripcion, exportedAt, rotaciones, sesiones, apuntes }
 * o lanza un error con un mensaje claro (también si es una copia de seguridad).
 */
export function leerArchivoCompartido(texto) {
  const t = String(texto ?? '');
  const inicio = t.lastIndexOf(INICIO_BLOQUE);
  if (inicio === -1) {
    // ¿Es una copia de seguridad (JSON)?
    try {
      const j = JSON.parse(t);
      if (j?.app === ID_APP && j.modulos) {
        throw new Error('copia');
      }
    } catch (e) {
      if (e.message === 'copia') throw new Error('Este archivo es una copia de seguridad. Para recuperarla, ve a Ajustes → Copia de seguridad → Importar copia.');
    }
    throw new Error('Este archivo no trae datos para importar. Tiene que ser un archivo .md compartido desde la app Mis Prácticas (versión 0.11.0 o posterior).');
  }
  const desde = t.indexOf('\n', inicio);
  const hasta = t.indexOf(FIN_BLOQUE, desde);
  let paquete;
  try {
    paquete = JSON.parse(t.slice(desde, hasta === -1 ? undefined : hasta));
  } catch {
    throw new Error('Los datos del archivo están dañados (quizá se editó a mano). Pide que te lo vuelvan a enviar.');
  }
  if (!paquete || paquete.app !== ID_APP || paquete.tipo !== 'compartido' || !Number.isInteger(paquete.formatVersion)) {
    throw new Error('Los datos del archivo no son de la app Mis Prácticas.');
  }
  if (paquete.formatVersion > FORMAT_VERSION) {
    throw new Error('Este archivo se hizo con una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
  }
  migrar(paquete); // convierte formatos antiguos al actual (los mismos pasos que las copias de seguridad)
  const d = paquete.datos ?? {};
  const listas = [d.rotaciones ?? [], d.eventos ?? [], d.aprendizajes ?? []];
  for (const lista of listas) {
    if (!esLista(lista) || lista.some((r) => !r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id)) {
      throw new Error('Los datos del archivo están incompletos. Pide que te lo vuelvan a enviar.');
    }
  }
  const [rotaciones, sesiones, apuntes] = listas;
  if (!rotaciones.length && !sesiones.length && !apuntes.length) throw new Error('El archivo no trae nada para importar.');
  return { descripcion: String(paquete.descripcion ?? ''), exportedAt: paquete.exportedAt ?? '', rotaciones, sesiones, apuntes };
}

const normal = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const mismoApunte = (a, b) => a.id === b.id || (normal(a.titulo) === normal(b.titulo) && a.fecha === b.fecha && normal(a.texto) === normal(b.texto));

/**
 * Propone qué hacer con cada cosa que llega (la pantalla lo muestra y se puede cambiar).
 * Para rotaciones y sesiones, cada decisión es: 'nueva' (crearla), 'ninguna' (no asociar) o el id de una tuya.
 *   - Rotación: la tuya con el mismo id o el mismo nombre; si no, crearla.
 *   - Sesión: la tuya con el mismo id; si no, la del mismo día con el mismo título;
 *             si no, la única que tengas ese día; si no, crearla.
 *   - Apuntes que ya tienes (mismo id, o mismo título, fecha y texto): se saltan.
 */
export function proponerImportacion(compartido, actuales) {
  const rotaciones = compartido.rotaciones.map((r) => {
    const igual = actuales.rotaciones.find((x) => x.id === r.id) ?? actuales.rotaciones.find((x) => normal(x.nombre) === normal(r.nombre));
    return { entrante: r, decision: igual ? igual.id : 'nueva' };
  });
  const sesiones = compartido.sesiones.map((s) => {
    const mismoDia = actuales.sesiones.filter((x) => x.fecha === s.fecha);
    const igual =
      actuales.sesiones.find((x) => x.id === s.id) ??
      mismoDia.find((x) => normal(x.titulo) === normal(s.titulo)) ??
      (mismoDia.length === 1 ? mismoDia[0] : null);
    return { entrante: s, decision: igual ? igual.id : 'nueva' };
  });
  const apuntes = compartido.apuntes.map((a) => ({ entrante: a, yaLoTienes: actuales.apuntes.some((x) => mismoApunte(x, a)) }));
  return { rotaciones, sesiones, apuntes };
}

/**
 * Convierte las decisiones en los registros que hay que añadir (sin tocar la base de datos).
 *   decisiones: { rotaciones: Map idEntrante → decisión, sesiones: Map idEntrante → decisión }
 *   actuales:   { rotaciones, sesiones, apuntes } de tu móvil
 * Devuelve { rotaciones, sesiones, apuntes, saltados } con los registros nuevos.
 */
export function prepararImportacion(compartido, decisiones, actuales) {
  const t = ahora();
  const idsOcupados = new Set([...actuales.rotaciones, ...actuales.sesiones, ...actuales.apuntes].map((x) => x.id));
  // Se conserva el id original si está libre: así, si el mismo archivo se importa dos veces, se reconoce
  const idLibre = (id) => {
    const libre = idsOcupados.has(id) ? nuevoId() : id;
    idsOcupados.add(libre);
    return libre;
  };

  // Rotaciones: id entrante → id final (o null si no se asocia)
  const destinoRot = new Map();
  const rotacionesNuevas = [];
  for (const r of compartido.rotaciones) {
    const d = decisiones.rotaciones.get(r.id) ?? 'nueva';
    if (d === 'ninguna') destinoRot.set(r.id, null);
    else if (d === 'nueva') {
      const nueva = { ...r, id: idLibre(r.id), createdAt: t, updatedAt: t };
      rotacionesNuevas.push(nueva);
      destinoRot.set(r.id, nueva.id);
    } else destinoRot.set(r.id, d);
  }
  const rotFinal = (id) => (id && destinoRot.has(id) ? destinoRot.get(id) : null);

  // Sesiones: id entrante → sesión final (o null)
  const destinoSes = new Map();
  const sesionesNuevas = [];
  const sesionLocal = new Map(actuales.sesiones.map((s) => [s.id, s]));
  for (const s of compartido.sesiones) {
    const d = decisiones.sesiones.get(s.id) ?? 'nueva';
    if (d === 'ninguna') destinoSes.set(s.id, null);
    else if (d === 'nueva') {
      const nueva = { ...s, id: idLibre(s.id), rotacionId: rotFinal(s.rotacionId), createdAt: t, updatedAt: t };
      sesionesNuevas.push(nueva);
      destinoSes.set(s.id, nueva);
    } else destinoSes.set(s.id, sesionLocal.get(d) ?? null);
  }

  // Apuntes: los que ya tienes se saltan; el resto se coloca en su sesión y rotación finales.
  // Si el apunte queda en una sesión, su rotación es la de esa sesión (como al crearlo en la app).
  const apuntesNuevos = [];
  let saltados = 0;
  for (const a of compartido.apuntes) {
    if (actuales.apuntes.some((x) => mismoApunte(x, a))) {
      saltados += 1;
      continue;
    }
    const ses = a.sesionId && destinoSes.has(a.sesionId) ? destinoSes.get(a.sesionId) : null;
    apuntesNuevos.push({
      ...a,
      id: idLibre(a.id),
      sesionId: ses ? ses.id : null,
      rotacionId: ses ? (ses.rotacionId ?? null) : rotFinal(a.rotacionId),
      repasar: false,
      createdAt: t,
      updatedAt: t,
    });
  }
  return { rotaciones: rotacionesNuevas, sesiones: sesionesNuevas, apuntes: apuntesNuevos, saltados };
}

/** Añade a la base de datos lo preparado. Todo o nada: si algo falla, no se añade nada. */
export async function guardarImportacion({ rotaciones, sesiones, apuntes }) {
  await db.transaction('rw', db.rotaciones, db.eventos, db.aprendizajes, async () => {
    await db.rotaciones.bulkAdd(rotaciones);
    await db.eventos.bulkAdd(sesiones);
    await db.aprendizajes.bulkAdd(apuntes);
  });
}
