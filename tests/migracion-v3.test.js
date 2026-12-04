// Prueba con datos antiguos: una base de datos de la versión 2 (la que tienen hoy
// los móviles con la 0.3.0) se actualiza a la versión 3 sin perder nada.
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';

describe('Migración de la base de datos v2 → v3', () => {
  it('conserva todos los datos y añade título y sesión a los apuntes', async () => {
    // 1) Base de datos tal como era en la versión 2, con datos
    const viejo = new Dexie('mis-practicas');
    viejo.version(1).stores({
      rotaciones: 'id, fechaInicio',
      horas: 'id, fecha, rotacionId',
      tareas: 'id, rotacionId, estado',
      aprendizajes: 'id, fecha, rotacionId',
    });
    viejo.version(2).stores({ festivos: 'id, desde', eventos: 'id, fecha, rotacionId' });
    const rot = { id: 'r1', nombre: 'Rotación A', tipo: 'rotacion', servicio: '', fechaInicio: '2026-10-01', fechaFin: '2026-10-21', horarios: [{ desde: '2026-10-01', hasta: '2026-10-21', horaInicio: '11:30', horaFin: '15:00' }], tutor: '', notas: 'Ñ «» 💊', archivada: false, createdAt: 'a', updatedAt: 'a' };
    const fes = { id: 'f1', nombre: 'Fiesta', desde: '2026-10-12', hasta: '2026-10-12', createdAt: 'a', updatedAt: 'a' };
    const ses = { id: 'e1', titulo: 'Sesión', fecha: '2026-10-15', horaInicio: '13:00', horaFin: '14:00', lugar: '', rotacionId: 'r1', notas: '', createdAt: 'a', updatedAt: 'a' };
    const apr1 = { id: 'a1', fecha: '2026-10-02', rotacionId: 'r1', texto: 'Técnica aséptica\nlínea 2', etiquetas: ['técnica'], createdAt: 'a', updatedAt: 'a' };
    const apr2 = { id: 'a2', fecha: '2026-10-03', rotacionId: null, texto: 'Sin rotación', etiquetas: [], createdAt: 'a', updatedAt: 'a' };
    await viejo.rotaciones.add(rot);
    await viejo.festivos.add(fes);
    await viejo.eventos.add(ses);
    await viejo.aprendizajes.bulkAdd([apr1, apr2]);
    viejo.close();

    // 2) Se abre con el código actual de la app → se ejecuta la migración
    const { db } = await import('../src/db/database.js');
    await db.open();
    expect(db.verno).toBeGreaterThanOrEqual(3);

    // 3) Nada se pierde ni cambia, salvo los campos nuevos de los apuntes
    expect(await db.rotaciones.toArray()).toEqual([rot]);
    expect(await db.festivos.toArray()).toEqual([fes]);
    expect(await db.eventos.toArray()).toEqual([ses]);
    expect(await db.aprendizajes.orderBy('id').toArray()).toEqual([
      { ...apr1, titulo: '', sesionId: null, repasar: false },
      { ...apr2, titulo: '', sesionId: null, repasar: false },
    ]);
    // El índice nuevo funciona
    expect(await db.aprendizajes.where('sesionId').equals('e1').count()).toBe(0);
    db.close();
  });
});
