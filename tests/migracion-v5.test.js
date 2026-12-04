// Prueba con datos antiguos: una base de datos de la versión 4 (la que tienen hoy
// los móviles con la 0.7.0) se actualiza a la versión 5 sin perder nada.
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';

describe('Migración de la base de datos v4 → v5', () => {
  it('conserva todos los datos y añade la ⭐ (repasar) a los apuntes', async () => {
    // 1) Base de datos tal como era en la versión 4, con datos
    const viejo = new Dexie('mis-practicas');
    viejo.version(1).stores({
      rotaciones: 'id, fechaInicio',
      horas: 'id, fecha, rotacionId',
      tareas: 'id, rotacionId, estado',
      aprendizajes: 'id, fecha, rotacionId',
    });
    viejo.version(2).stores({ festivos: 'id, desde', eventos: 'id, fecha, rotacionId' });
    viejo.version(3).stores({ aprendizajes: 'id, fecha, rotacionId, sesionId' });
    viejo.version(4).stores({ tareas: 'id, rotacionId, estado, sesionId' });
    const rot = { id: 'r1', nombre: 'Rotación A', tipo: 'rotacion', servicio: '', fechaInicio: '2026-10-01', fechaFin: '2026-10-21', horarios: [], tutor: '', notas: '', archivada: false, createdAt: 'a', updatedAt: 'a' };
    const ses = { id: 'e1', titulo: 'Sesión', fecha: '2026-10-15', horaInicio: '13:00', horaFin: '14:00', lugar: '', rotacionId: 'r1', notas: '', createdAt: 'a', updatedAt: 'a' };
    const a1 = { id: 'a1', titulo: 'Apunte', texto: 'Ñ «» 💊\nlínea 2', fecha: '2026-10-15', sesionId: 'e1', rotacionId: 'r1', etiquetas: [], createdAt: 'a', updatedAt: 'a' };
    const a2 = { id: 'a2', titulo: 'Con etiquetas', texto: 'x', fecha: '2026-10-16', sesionId: null, rotacionId: null, etiquetas: ['ECOE'], createdAt: 'a', updatedAt: 'a' };
    const tar = { id: 't1', titulo: 'Repasar', rotacionId: 'r1', sesionId: 'e1', fechaLimite: '2026-10-20', prioridad: 'alta', estado: 'pendiente', notas: '', createdAt: 'a', updatedAt: 'a' };
    await viejo.rotaciones.add(rot);
    await viejo.eventos.add(ses);
    await viejo.aprendizajes.bulkAdd([a1, a2]);
    await viejo.tareas.add(tar);
    viejo.close();

    // 2) Se abre con el código actual de la app → se ejecuta la migración
    const { db } = await import('../src/db/database.js');
    await db.open();
    expect(db.verno).toBeGreaterThanOrEqual(5);

    // 3) Nada se pierde ni cambia, salvo la ⭐ nueva de los apuntes
    expect(await db.rotaciones.toArray()).toEqual([rot]);
    expect(await db.eventos.toArray()).toEqual([ses]);
    expect(await db.tareas.toArray()).toEqual([tar]);
    expect(await db.aprendizajes.orderBy('id').toArray()).toEqual([
      { ...a1, repasar: false },
      { ...a2, repasar: false },
    ]);
    expect(await db.aprendizajes.where('sesionId').equals('e1').count()).toBe(1); // los índices siguen funcionando
    db.close();
  });
});
