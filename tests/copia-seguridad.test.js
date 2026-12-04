// Prueba de ida y vuelta: exportar → borrar → importar → los datos deben ser idénticos.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { MODULOS, FORMAT_VERSION, registroNuevo } from '../src/db/modelo.js';
import { exportarJSON, leerCopia, importarCopia, resumenCopia } from '../src/export/backup.js';

/** Todos los datos de la base, ordenados por id para comparar. */
async function volcado() {
  const salida = {};
  for (const m of MODULOS) {
    salida[m] = (await db.table(m).toArray()).sort((a, b) => a.id.localeCompare(b.id));
  }
  return salida;
}

async function borrarTodo() {
  await Promise.all(db.tables.map((t) => t.clear()));
}

/** Datos variados: tildes, emojis, saltos de línea, comillas, nulos, listas, campos vacíos. */
async function rellenar() {
  const r1 = registroNuevo({ nombre: 'Farmacotecnia', tipo: 'troncal', servicio: 'Farmacia hospitalaria', fechaInicio: '2026-10-01', fechaFin: '2026-12-31', horarios: [{ desde: '2026-10-01', hasta: '2026-10-07', horaInicio: '08:30', horaFin: '15:00' }, { desde: '2026-10-08', hasta: '2026-12-31', horaInicio: '08:30', horaFin: '11:30' }], tutor: 'Tutor de prueba', notas: 'Línea 1\nLínea 2 "comillas" <etiqueta> & ñ 💊', archivada: false });
  const r2 = registroNuevo({ nombre: 'Rotación B', tipo: 'rotacion', servicio: '', fechaInicio: '', fechaFin: '', horarios: [], tutor: '', notas: '', archivada: true });
  await db.rotaciones.bulkAdd([r1, r2]);
  await db.horas.bulkAdd([
    registroNuevo({ fecha: '2026-11-03', horaInicio: '08:00', horaFin: '15:00', rotacionId: r1.id, comentario: 'Mañana normal' }),
    registroNuevo({ fecha: '2026-11-04', horaInicio: '08:30', horaFin: '14:45', rotacionId: r2.id, comentario: '' }),
  ]);
  await db.tareas.bulkAdd([
    registroNuevo({ titulo: 'Repasar nutrición parenteral', rotacionId: r1.id, fechaLimite: '2026-12-15', estado: 'pendiente', notas: '' }),
    registroNuevo({ titulo: 'Duda general', rotacionId: null, fechaLimite: null, estado: 'hecha', notas: '¿Qué es…?' }),
  ]);
  await db.aprendizajes.bulkAdd([
    registroNuevo({ fecha: '2026-11-05', rotacionId: r1.id, texto: 'Cabina de flujo laminar: técnica aséptica', etiquetas: ['técnica', 'estériles'] }),
    registroNuevo({ fecha: '2026-11-06', rotacionId: r2.id, texto: 'Sin etiquetas', etiquetas: [] }),
  ]);
  await db.festivos.bulkAdd([
    registroNuevo({ desde: '2026-12-22', hasta: '2027-01-03', nombre: 'Navidad' }),
    registroNuevo({ desde: '2026-12-08', hasta: '2026-12-08', nombre: '' }),
  ]);
  await db.eventos.bulkAdd([
    registroNuevo({ titulo: 'Sesión «general» 🎓', fecha: '2026-10-15', horaInicio: '13:00', horaFin: '14:00', lugar: 'Aula 2', rotacionId: null, notas: 'Línea 1\nLínea 2' }),
    registroNuevo({ titulo: 'Sesión de la rotación', fecha: '2026-10-16', horaInicio: '', horaFin: '', lugar: '', rotacionId: r1.id, notas: '' }),
  ]);
}

beforeEach(borrarTodo);

describe('Copia de seguridad', () => {
  it('exportar → borrar → importar devuelve exactamente los mismos datos', async () => {
    await rellenar();
    const antes = await volcado();

    const json = await exportarJSON();
    expect(json).not.toContain('\n  '); // JSON compacto, sin sangrías

    await borrarTodo();
    expect(await db.rotaciones.count()).toBe(0);

    await importarCopia(leerCopia(json));
    const despues = await volcado();

    expect(despues).toEqual(antes);
    // Comparación también como texto, para detectar cualquier diferencia de tipo
    expect(JSON.stringify(despues)).toBe(JSON.stringify(antes));
  });

  it('el archivo lleva app, versión de formato y módulos', async () => {
    await rellenar();
    const copia = JSON.parse(await exportarJSON());
    expect(copia.app).toBe('mis-practicas');
    expect(copia.formatVersion).toBe(FORMAT_VERSION);
    expect(copia.modulos).toEqual(MODULOS);
    expect(resumenCopia(leerCopia(JSON.stringify(copia)))).toEqual({ rotaciones: 2, horas: 2, tareas: 2, aprendizajes: 2, festivos: 2, eventos: 2 });
  });

  it('exportar un solo módulo e importarlo no toca los demás', async () => {
    await rellenar();
    const soloRotaciones = await exportarJSON(['rotaciones']);
    expect(JSON.parse(soloRotaciones).modulos).toEqual(['rotaciones']);

    await db.rotaciones.clear();
    await db.horas.add(registroNuevo({ fecha: '2026-11-10', horaInicio: '08:00', horaFin: '15:00', rotacionId: 'x', comentario: 'nueva' }));
    const horasAntes = await db.horas.toArray();

    await importarCopia(leerCopia(soloRotaciones));
    expect(await db.rotaciones.count()).toBe(2);
    expect(await db.horas.toArray()).toEqual(horasAntes);
  });

  it('un archivo inválido se rechaza sin borrar nada', async () => {
    await rellenar();
    const antes = await volcado();

    expect(() => leerCopia('esto no es json')).toThrow();
    expect(() => leerCopia('{"app":"otra-app","formatVersion":1}')).toThrow('no es una copia');
    expect(() => leerCopia(JSON.stringify({ app: 'mis-practicas', formatVersion: 99, modulos: ['rotaciones'], datos: { rotaciones: [] } }))).toThrow('más nueva');
    expect(() => leerCopia(JSON.stringify({ app: 'mis-practicas', formatVersion: 1, modulos: ['rotaciones'], datos: { rotaciones: [{ nombre: 'sin id' }] } }))).toThrow('identificador');

    expect(await volcado()).toEqual(antes);
  });

  it('importa una copia antigua (formato 1) sin perder nada', async () => {
    const texto = readFileSync(new URL('./ejemplos/copia-formato-1.json', import.meta.url), 'utf8');
    const original = JSON.parse(texto);
    const copia = leerCopia(texto);
    expect(copia.formatVersion).toBe(FORMAT_VERSION);
    await importarCopia(copia);

    // Rotación: todo igual + tipo y horarios por defecto
    expect(await db.rotaciones.toArray()).toEqual([{ ...original.datos.rotaciones[0], tipo: 'rotacion', horarios: [] }]);
    // Apuntes: todo igual + título vacío y sin sesión (formato 3)
    expect(await db.aprendizajes.toArray()).toEqual([{ ...original.datos.aprendizajes[0], titulo: '', sesionId: null, repasar: false }]);
    // El resto de módulos, idénticos
    // Tareas: todo igual + sin sesión y prioridad normal (formato 4)
    expect(await db.tareas.toArray()).toEqual(original.datos.tareas.map((t) => ({ ...t, sesionId: null, prioridad: 'normal' })));
    for (const m of ['horas']) {
      expect(await db.table(m).toArray()).toEqual(original.datos[m]);
    }
  });

  it('importa una copia antigua (formato 2) sin perder nada', async () => {
    const texto = readFileSync(new URL('./ejemplos/copia-formato-2.json', import.meta.url), 'utf8');
    const original = JSON.parse(texto);
    const copia = leerCopia(texto);
    expect(copia.formatVersion).toBe(FORMAT_VERSION);
    await importarCopia(copia);

    // Apuntes: todo igual + título vacío y sin sesión
    expect(await db.aprendizajes.toArray()).toEqual(
      original.datos.aprendizajes.map((a) => ({ ...a, titulo: '', sesionId: null, repasar: false })),
    );
    // El resto de módulos, idénticos
    expect(await db.tareas.toArray()).toEqual(original.datos.tareas.map((t) => ({ ...t, sesionId: null, prioridad: 'normal' })));
    for (const m of ['rotaciones', 'horas', 'festivos', 'eventos']) {
      expect(await db.table(m).toArray()).toEqual(original.datos[m]);
    }
  });

  it('importa una copia antigua (formato 3) sin perder nada', async () => {
    const texto = readFileSync(new URL('./ejemplos/copia-formato-3.json', import.meta.url), 'utf8');
    const original = JSON.parse(texto);
    const copia = leerCopia(texto);
    expect(copia.formatVersion).toBe(FORMAT_VERSION);
    await importarCopia(copia);

    // Tareas: todo igual + sin sesión y prioridad normal
    expect(await db.tareas.toArray()).toEqual(original.datos.tareas.map((t) => ({ ...t, sesionId: null, prioridad: 'normal' })));
    // Apuntes: todo igual + sin ⭐ (formato 5)
    expect(await db.aprendizajes.toArray()).toEqual(original.datos.aprendizajes.map((a) => ({ ...a, repasar: false })));
    // El resto de módulos, idénticos
    for (const m of ['rotaciones', 'horas', 'festivos', 'eventos']) {
      expect(await db.table(m).toArray()).toEqual(original.datos[m]);
    }
  });

  it('importa una copia antigua (formato 4) sin perder nada', async () => {
    const texto = readFileSync(new URL('./ejemplos/copia-formato-4.json', import.meta.url), 'utf8');
    const original = JSON.parse(texto);
    const copia = leerCopia(texto);
    expect(copia.formatVersion).toBe(FORMAT_VERSION);
    await importarCopia(copia);

    // Apuntes: todo igual (también sus etiquetas) + sin ⭐
    expect(await db.aprendizajes.toArray()).toEqual(original.datos.aprendizajes.map((a) => ({ ...a, repasar: false })));
    expect((await db.aprendizajes.get('a1')).etiquetas).toEqual(['ECOE', 'Nutrición']);
    // El resto de módulos, idénticos
    for (const m of ['rotaciones', 'horas', 'tareas', 'festivos', 'eventos']) {
      expect(await db.table(m).toArray()).toEqual(original.datos[m]);
    }
  });

  it('si la importación falla a medias, no se pierde nada', async () => {
    await rellenar();
    const antes = await volcado();
    // Copia válida en rotaciones, pero con un registro de horas que la base rechaza (id no válido como clave)
    const copia = leerCopia(await exportarJSON());
    copia.datos.horas = [{ id: 'ok' }, { id: { no: 'válido' } }];
    await expect(importarCopia(copia)).rejects.toThrow();
    expect(await volcado()).toEqual(antes);
  });
});
