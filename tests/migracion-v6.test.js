// Prueba con datos antiguos: una base de datos de la versión 5 (la que tienen hoy
// los móviles con la 0.10.0) se actualiza a la versión 6, que quita la tabla «horas»,
// sin perder ni cambiar nada del resto.
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';

describe('Migración de la base de datos v5 → v6', () => {
  it('elimina la tabla de horas y conserva todo lo demás tal cual', async () => {
    // 1) Base de datos tal como era en la versión 5, con datos (también alguna hora)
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
    viejo.version(5).stores({});
    const rot = { id: 'r1', nombre: 'Rotación A', tipo: 'troncal', servicio: '', fechaInicio: '2026-10-01', fechaFin: '2026-10-21', horarios: [{ desde: '2026-10-01', hasta: '2026-10-21', horaInicio: '08:30', horaFin: '15:00' }], tutor: '', notas: 'Ñ «» 💊', archivada: false, createdAt: 'a', updatedAt: 'a' };
    const ses = { id: 'e1', titulo: 'Sesión', fecha: '2026-10-15', horaInicio: '13:00', horaFin: '14:00', lugar: '', rotacionId: 'r1', notas: '', createdAt: 'a', updatedAt: 'a' };
    const apu = { id: 'a1', titulo: 'Apunte', texto: 'línea 1\nlínea 2', fecha: '2026-10-15', sesionId: 'e1', rotacionId: 'r1', etiquetas: ['ECOE'], repasar: true, createdAt: 'a', updatedAt: 'a' };
    const tar = { id: 't1', titulo: 'Repasar', rotacionId: 'r1', sesionId: 'e1', fechaLimite: '2026-10-20', prioridad: 'alta', estado: 'pendiente', notas: '', createdAt: 'a', updatedAt: 'a' };
    const fes = { id: 'f1', desde: '2026-10-12', hasta: '2026-10-12', nombre: 'Pilar', createdAt: 'a', updatedAt: 'a' };
    await viejo.rotaciones.add(rot);
    await viejo.eventos.add(ses);
    await viejo.aprendizajes.add(apu);
    await viejo.tareas.add(tar);
    await viejo.festivos.add(fes);
    await viejo.horas.add({ id: 'h1', fecha: '2026-10-01', horaInicio: '08:30', horaFin: '15:00', rotacionId: 'r1', comentario: '', createdAt: 'a', updatedAt: 'a' });
    viejo.close();

    // 2) Se abre con el código actual de la app → se ejecuta la migración
    const { db } = await import('../src/db/database.js');
    await db.open();
    expect(db.verno).toBeGreaterThanOrEqual(6);

    // 3) La tabla de horas ya no existe (ni para la app ni dentro del navegador)
    expect(db.tables.map((t) => t.name).sort()).toEqual(['aprendizajes', 'eventos', 'festivos', 'rotaciones', 'tareas']);
    expect([...db.backendDB().objectStoreNames]).not.toContain('horas');

    // 4) Todo lo demás, idéntico
    expect(await db.rotaciones.toArray()).toEqual([rot]);
    expect(await db.eventos.toArray()).toEqual([ses]);
    expect(await db.aprendizajes.toArray()).toEqual([apu]);
    expect(await db.tareas.toArray()).toEqual([tar]);
    expect(await db.festivos.toArray()).toEqual([fes]);
    expect(await db.aprendizajes.where('sesionId').equals('e1').count()).toBe(1); // los índices siguen funcionando
    db.close();
  });
});
