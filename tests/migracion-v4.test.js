// Prueba con datos antiguos: una base de datos de la versión 3 (la que tienen hoy
// los móviles con la 0.4.0–0.6.0) se actualiza a la versión 4 sin perder nada.
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';

describe('Migración de la base de datos v3 → v4', () => {
  it('conserva todos los datos y añade sesión y prioridad a las tareas', async () => {
    // 1) Base de datos tal como era en la versión 3, con datos
    const viejo = new Dexie('mis-practicas');
    viejo.version(1).stores({
      rotaciones: 'id, fechaInicio',
      horas: 'id, fecha, rotacionId',
      tareas: 'id, rotacionId, estado',
      aprendizajes: 'id, fecha, rotacionId',
    });
    viejo.version(2).stores({ festivos: 'id, desde', eventos: 'id, fecha, rotacionId' });
    viejo.version(3).stores({ aprendizajes: 'id, fecha, rotacionId, sesionId' });
    const rot = { id: 'r1', nombre: 'Rotación A', tipo: 'rotacion', servicio: '', fechaInicio: '2026-10-01', fechaFin: '2026-10-21', horarios: [], tutor: '', notas: '', archivada: false, createdAt: 'a', updatedAt: 'a' };
    const ses = { id: 'e1', titulo: 'Sesión', fecha: '2026-10-15', horaInicio: '13:00', horaFin: '14:00', lugar: '', rotacionId: 'r1', notas: '', createdAt: 'a', updatedAt: 'a' };
    const apu = { id: 'a1', titulo: 'Apunte', texto: 'Ñ «» 💊\nlínea 2', fecha: '2026-10-15', sesionId: 'e1', rotacionId: 'r1', etiquetas: [], createdAt: 'a', updatedAt: 'a' };
    const t1 = { id: 't1', titulo: 'Repasar', rotacionId: 'r1', fechaLimite: '2026-10-20', estado: 'pendiente', notas: 'x', createdAt: 'a', updatedAt: 'a' };
    const t2 = { id: 't2', titulo: 'Hecha', rotacionId: null, fechaLimite: null, estado: 'hecha', notas: '', createdAt: 'a', updatedAt: 'a' };
    await viejo.rotaciones.add(rot);
    await viejo.eventos.add(ses);
    await viejo.aprendizajes.add(apu);
    await viejo.tareas.bulkAdd([t1, t2]);
    viejo.close();

    // 2) Se abre con el código actual de la app → se ejecuta la migración
    const { db } = await import('../src/db/database.js');
    await db.open();
    expect(db.verno).toBeGreaterThanOrEqual(4);

    // 3) Nada se pierde ni cambia, salvo los campos nuevos de las tareas
    expect(await db.rotaciones.toArray()).toEqual([rot]);
    expect(await db.eventos.toArray()).toEqual([ses]);
    expect(await db.aprendizajes.toArray()).toEqual([{ ...apu, repasar: false }]); // v5: + ⭐
    expect(await db.tareas.orderBy('id').toArray()).toEqual([
      { ...t1, sesionId: null, prioridad: 'normal' },
      { ...t2, sesionId: null, prioridad: 'normal' },
    ]);
    expect(await db.tareas.where('sesionId').equals('e1').count()).toBe(0); // el índice nuevo funciona
    db.close();
  });
});
