// Pruebas del módulo Rotaciones (usa una base de datos simulada en memoria)
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import {
  crearRotacion,
  listarRotaciones,
  obtenerRotacion,
  editarRotacion,
  borrarRotacion,
} from '../src/db/rotaciones.js';
import { registroNuevo } from '../src/db/modelo.js';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Rotaciones', () => {
  it('crea una rotación con id, fechas de control y archivada=false', async () => {
    const r = await crearRotacion({ nombre: '  Rotación B ', servicio: 'Farmacia', fechaInicio: '2026-11-03' });
    expect(r.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.nombre).toBe('Rotación B');
    expect(r.archivada).toBe(false);
    expect(r.createdAt).toBe(r.updatedAt);
    expect(await obtenerRotacion(r.id)).toEqual(r);
  });

  it('rechaza nombre vacío y fechas al revés', async () => {
    await expect(crearRotacion({ nombre: '  ' })).rejects.toThrow('obligatorio');
    await expect(crearRotacion({ nombre: 'X', fechaInicio: '2026-12-10', fechaFin: '2026-12-01' })).rejects.toThrow('anterior');
  });

  it('lista con la más reciente primero', async () => {
    await crearRotacion({ nombre: 'A', fechaInicio: '2026-01-01' });
    await crearRotacion({ nombre: 'B', fechaInicio: '2026-06-01' });
    await crearRotacion({ nombre: 'C' });
    expect((await listarRotaciones()).map((r) => r.nombre)).toEqual(['B', 'A', 'C']);
  });

  it('edita y actualiza updatedAt sin tocar createdAt', async () => {
    const r = await crearRotacion({ nombre: 'Viejo' });
    await new Promise((ok) => setTimeout(ok, 5));
    await editarRotacion(r.id, { nombre: 'Nuevo', tutor: 'Tutor de prueba 2' });
    const e = await obtenerRotacion(r.id);
    expect(e.nombre).toBe('Nuevo');
    expect(e.tutor).toBe('Tutor de prueba 2');
    expect(e.createdAt).toBe(r.createdAt);
    expect(e.updatedAt > r.updatedAt).toBe(true);
  });

  it('al borrar, elimina también lo que apunta a esa rotación', async () => {
    const r = await crearRotacion({ nombre: 'Borrable' });
    const otra = await crearRotacion({ nombre: 'Otra' });
    await db.aprendizajes.add(registroNuevo({ fecha: '2026-12-01', rotacionId: r.id, texto: 'x', etiquetas: [] }));
    await db.aprendizajes.add(registroNuevo({ fecha: '2026-12-01', rotacionId: otra.id, texto: 'y', etiquetas: [] }));
    await borrarRotacion(r.id);
    expect(await obtenerRotacion(r.id)).toBeUndefined();
    expect(await db.aprendizajes.count()).toBe(1);
  });
});
