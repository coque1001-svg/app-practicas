// Pruebas de Festivos (base de datos simulada en memoria)
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { crearFestivo, listarFestivos, editarFestivo, borrarFestivo, obtenerFestivo, festivoDe } from '../src/db/festivos.js';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Festivos', () => {
  it('un día suelto guarda desde = hasta', async () => {
    const f = await crearFestivo({ desde: '2026-12-08', nombre: ' Inmaculada ' });
    expect(f).toMatchObject({ desde: '2026-12-08', hasta: '2026-12-08', nombre: 'Inmaculada' });
  });

  it('un periodo que cruza de año, y la lista ordenada por fecha', async () => {
    await crearFestivo({ desde: '2026-12-22', hasta: '2027-01-03', nombre: 'Navidad' });
    await crearFestivo({ desde: '2026-12-08' });
    expect((await listarFestivos()).map((f) => f.desde)).toEqual(['2026-12-08', '2026-12-22']);
  });

  it('rechaza sin fecha y fechas al revés', async () => {
    await expect(crearFestivo({ nombre: 'x' })).rejects.toThrow('fecha');
    await expect(crearFestivo({ desde: '2026-12-10', hasta: '2026-12-01' })).rejects.toThrow('anterior');
  });

  it('festivoDe encuentra el festivo de cada día (incluidos los extremos)', async () => {
    const navidad = await crearFestivo({ desde: '2026-12-22', hasta: '2027-01-03', nombre: 'Navidad' });
    const lista = await listarFestivos();
    expect(festivoDe('2026-12-21', lista)).toBeUndefined();
    expect(festivoDe('2026-12-22', lista).id).toBe(navidad.id);
    expect(festivoDe('2027-01-01', lista).id).toBe(navidad.id);
    expect(festivoDe('2027-01-03', lista).id).toBe(navidad.id);
    expect(festivoDe('2027-01-04', lista)).toBeUndefined();
  });

  it('edita y borra', async () => {
    const f = await crearFestivo({ desde: '2026-12-08' });
    await editarFestivo(f.id, { desde: '2026-12-07', hasta: '2026-12-08', nombre: 'Puente' });
    expect(await obtenerFestivo(f.id)).toMatchObject({ desde: '2026-12-07', hasta: '2026-12-08', nombre: 'Puente', createdAt: f.createdAt });
    await borrarFestivo(f.id);
    expect(await db.festivos.count()).toBe(0);
  });
});
