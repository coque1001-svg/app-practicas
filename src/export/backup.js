// Copia de seguridad: exportar a JSON (todo o por módulos) e importar.
import { db } from '../db/database.js';
import { FORMAT_VERSION, MODULOS, rotacionAFormato2, apunteAFormato3, tareaAFormato4, apunteAFormato5 } from '../db/modelo.js';

const ID_APP = 'mis-practicas';

/** Reúne los datos de los módulos pedidos en un objeto con versión. */
export async function exportarDatos(modulos = MODULOS) {
  const elegidos = MODULOS.filter((m) => modulos.includes(m));
  if (!elegidos.length) throw new Error('Elige al menos un módulo para exportar.');
  const datos = {};
  await db.transaction('r', elegidos.map((m) => db.table(m)), async () => {
    for (const m of elegidos) datos[m] = await db.table(m).toArray();
  });
  return {
    app: ID_APP,
    formatVersion: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    modulos: elegidos,
    datos,
  };
}

/** Igual que exportarDatos, pero como texto JSON compacto (sin sangrías). */
export async function exportarJSON(modulos = MODULOS) {
  return JSON.stringify(await exportarDatos(modulos));
}

/**
 * Convierte copias de versiones antiguas al formato actual, paso a paso
 * (1 → 2 → 3…). Cada paso debe tener su test con un archivo de ejemplo.
 */
export function migrar(copia) {
  if (copia.formatVersion === 1) {
    // 1 → 2: las rotaciones ganan tipo y horarios
    const rotaciones = copia.datos?.rotaciones;
    if (Array.isArray(rotaciones)) {
      for (const r of rotaciones) if (r && typeof r === 'object') rotacionAFormato2(r);
    }
    copia.formatVersion = 2;
  }
  if (copia.formatVersion === 2) {
    // 2 → 3: los apuntes (tabla aprendizajes) ganan título y sesión
    const apuntes = copia.datos?.aprendizajes;
    if (Array.isArray(apuntes)) {
      for (const a of apuntes) if (a && typeof a === 'object') apunteAFormato3(a);
    }
    copia.formatVersion = 3;
  }
  if (copia.formatVersion === 3) {
    // 3 → 4: las tareas ganan sesión y prioridad
    const tareas = copia.datos?.tareas;
    if (Array.isArray(tareas)) {
      for (const t of tareas) if (t && typeof t === 'object') tareaAFormato4(t);
    }
    copia.formatVersion = 4;
  }
  if (copia.formatVersion === 4) {
    // 4 → 5: los apuntes ganan la ⭐ (repasar)
    const apuntes = copia.datos?.aprendizajes;
    if (Array.isArray(apuntes)) {
      for (const a of apuntes) if (a && typeof a === 'object') apunteAFormato5(a);
    }
    copia.formatVersion = 5;
  }
  return copia;
}

/**
 * Lee y comprueba un archivo de copia. No toca la base de datos.
 * Devuelve la copia lista para importar, o lanza un error con un mensaje claro.
 */
export function leerCopia(texto) {
  let copia;
  try {
    copia = JSON.parse(texto);
  } catch {
    if (String(texto).includes('<!-- mis-practicas:datos')) {
      throw new Error('Este archivo es un archivo compartido (apuntes, sesiones o rotaciones), no una copia de seguridad. Impórtalo desde la pestaña Apuntes → Importar compartido.');
    }
    throw new Error('El archivo no es una copia válida (no es JSON).');
  }
  if (!copia || typeof copia !== 'object' || copia.app !== ID_APP) {
    throw new Error('Este archivo no es una copia de seguridad de Mis Prácticas.');
  }
  if (!Number.isInteger(copia.formatVersion) || copia.formatVersion < 1) {
    throw new Error('La copia no indica una versión de formato válida.');
  }
  if (copia.formatVersion > FORMAT_VERSION) {
    throw new Error('Esta copia se hizo con una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
  }
  copia = migrar(copia);

  const modulos = Array.isArray(copia.modulos) ? copia.modulos.filter((m) => MODULOS.includes(m)) : [];
  if (!modulos.length) throw new Error('La copia no contiene ningún módulo reconocido.');
  for (const m of modulos) {
    const registros = copia.datos?.[m];
    if (!Array.isArray(registros)) throw new Error(`Faltan los datos del módulo «${m}».`);
    const ids = new Set();
    for (const r of registros) {
      if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id) {
        throw new Error(`Hay un registro sin identificador en «${m}».`);
      }
      if (ids.has(r.id)) throw new Error(`Hay registros repetidos en «${m}».`);
      ids.add(r.id);
    }
  }
  return { ...copia, modulos };
}

/** Cuántos registros trae cada módulo (para el aviso antes de importar). */
export function resumenCopia(copia) {
  return Object.fromEntries(copia.modulos.map((m) => [m, copia.datos[m].length]));
}

/**
 * Sustituye los datos de los módulos que vienen en la copia (los demás no se tocan).
 * Todo o nada: si algo falla, la base de datos queda como estaba.
 */
export async function importarCopia(copia) {
  const tablas = copia.modulos.map((m) => db.table(m));
  await db.transaction('rw', tablas, async () => {
    for (const m of copia.modulos) {
      await db.table(m).clear();
      await db.table(m).bulkAdd(copia.datos[m]);
    }
  });
}
