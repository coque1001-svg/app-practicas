// Prueba con datos antiguos: una base de datos de la versión 1 (como la que ya
// tienen los móviles) se actualiza a la versión 2 sin perder nada.
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';

describe('Migración de la base de datos v1 → v2', () => {
  it('conserva todos los datos y añade tipo y horarios a las rotaciones', async () => {
    // 1) Base de datos tal como era en la versión 1, con datos
    const viejo = new Dexie('mis-practicas');
    viejo.version(1).stores({
      rotaciones: 'id, fechaInicio',
      horas: 'id, fecha, rotacionId',
      tareas: 'id, rotacionId, estado',
      aprendizajes: 'id, fecha, rotacionId',
    });
    const rot = { id: 'r1', nombre: 'Farmacotecnia', servicio: 'Farmacia hospitalaria', fechaInicio: '2026-10-01', fechaFin: '2026-10-21', tutor: '', notas: 'Ñ «» 💊\nlínea 2', archivada: false, createdAt: '2026-10-01T08:00:00.000Z', updatedAt: '2026-10-02T08:00:00.000Z' };
    const hora = { id: 'h1', fecha: '2026-10-01', horaInicio: '08:30', horaFin: '15:00', rotacionId: 'r1', comentario: 'x', createdAt: 'a', updatedAt: 'a' };
    const tarea = { id: 't1', titulo: 'Repasar', rotacionId: null, fechaLimite: null, estado: 'pendiente', notas: '', createdAt: 'a', updatedAt: 'a' };
    const apr = { id: 'a1', fecha: '2026-10-02', rotacionId: 'r1', texto: 'Técnica aséptica', etiquetas: ['técnica'], createdAt: 'a', updatedAt: 'a' };
    await viejo.rotaciones.add(rot);
    await viejo.horas.add(hora);
    await viejo.tareas.add(tarea);
    await viejo.aprendizajes.add(apr);
    viejo.close();

    // 2) Se abre con el código actual de la app (versión 2) → se ejecuta la migración
    const { db } = await import('../src/db/database.js');
    await db.open();
    expect(db.verno).toBeGreaterThanOrEqual(2);

    // 3) Nada se pierde ni cambia, salvo los campos nuevos de la rotación
    expect(await db.rotaciones.get('r1')).toEqual({ ...rot, tipo: 'rotacion', horarios: [] });
    // (desde la versión 6 la tabla de horas ya no existe: el módulo se quitó de la app)
    expect(db.tables.map((t) => t.name)).not.toContain('horas');
    // (desde la versión 4 las tareas ganan además sesión y prioridad)
    expect(await db.tareas.toArray()).toEqual([{ ...tarea, sesionId: null, prioridad: 'normal' }]);
    // (desde la versión 3 los apuntes ganan además título y sesión)
    expect(await db.aprendizajes.toArray()).toEqual([{ ...apr, titulo: '', sesionId: null, repasar: false }]);
    // Tablas nuevas, vacías
    expect(await db.festivos.count()).toBe(0);
    expect(await db.eventos.count()).toBe(0);
    db.close();
  });
});
