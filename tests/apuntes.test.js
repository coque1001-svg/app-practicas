// Apuntes: crear, editar, borrar y clasificar por sesión y rotación
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { crearApunte, obtenerApunte, editarApunte, borrarApunte, listarApuntes, apuntesDe, filtrarApuntes, limpiarEtiquetas, todasLasEtiquetas, marcarRepasar } from '../src/db/apuntes.js';
import { crearRotacion, borrarRotacion, contarRelacionados } from '../src/db/rotaciones.js';
import { crearSesion, borrarSesion, contarApuntesDeSesion } from '../src/db/sesiones.js';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Apuntes', () => {
  it('crea, edita y borra un apunte', async () => {
    const a = await crearApunte({ titulo: '  Osmolaridad ', texto: 'Fórmula…\nlínea 2', fecha: '2026-10-15' });
    expect(a).toMatchObject({ titulo: 'Osmolaridad', texto: 'Fórmula…\nlínea 2', sesionId: null, rotacionId: null, etiquetas: [] });
    await editarApunte(a.id, { titulo: 'Osmolaridad NP', texto: 'nuevo', fecha: '2026-10-16' });
    expect(await obtenerApunte(a.id)).toMatchObject({ titulo: 'Osmolaridad NP', texto: 'nuevo', fecha: '2026-10-16' });
    await borrarApunte(a.id);
    expect(await obtenerApunte(a.id)).toBeUndefined();
  });

  it('pide título y fecha', async () => {
    await expect(crearApunte({ titulo: '', fecha: '2026-10-15' })).rejects.toThrow('título');
    await expect(crearApunte({ titulo: 'x', fecha: '' })).rejects.toThrow('fecha');
  });

  it('se clasifican por sesión y por rotación; la lista sale del más reciente al más antiguo', async () => {
    const r = await crearRotacion({ nombre: 'Rotación A' });
    const s = await crearSesion({ titulo: 'Nutrición', fecha: '2026-10-15', rotacionId: r.id });
    await crearApunte({ titulo: 'De la sesión', fecha: '2026-10-15', sesionId: s.id, rotacionId: r.id });
    await crearApunte({ titulo: 'Solo rotación', fecha: '2026-10-20', rotacionId: r.id });
    await crearApunte({ titulo: 'Suelto', fecha: '2026-10-01' });
    expect((await listarApuntes()).map((a) => a.titulo)).toEqual(['Solo rotación', 'De la sesión', 'Suelto']);
    expect((await apuntesDe('sesionId', s.id)).map((a) => a.titulo)).toEqual(['De la sesión']);
    expect((await apuntesDe('rotacionId', r.id)).map((a) => a.titulo)).toEqual(['Solo rotación', 'De la sesión']);
  });

  it('al borrar la sesión o la rotación, los apuntes se conservan sin clasificar', async () => {
    const r = await crearRotacion({ nombre: 'Rotación A' });
    const s = await crearSesion({ titulo: 'Nutrición', fecha: '2026-10-15', rotacionId: r.id });
    const a = await crearApunte({ titulo: 'Importante', fecha: '2026-10-15', sesionId: s.id, rotacionId: r.id });
    expect(await contarApuntesDeSesion(s.id)).toBe(1);
    expect(await contarRelacionados(r.id)).toMatchObject({ apuntes: 1, sesiones: 1, seBorran: 0 });

    await borrarSesion(s.id);
    expect(await obtenerApunte(a.id)).toMatchObject({ titulo: 'Importante', sesionId: null, rotacionId: r.id });
    await borrarRotacion(r.id);
    expect(await obtenerApunte(a.id)).toMatchObject({ titulo: 'Importante', sesionId: null, rotacionId: null });
  });
});

describe('Buscar y filtrar apuntes', () => {
  const lista = [
    { id: '1', titulo: 'Cálculo de osmolaridad', texto: 'Vía periférica', sesionId: 's1', rotacionId: 'r1' },
    { id: '2', titulo: 'Circuito', texto: 'Validación farmacéutica', sesionId: null, rotacionId: 'r1' },
    { id: '3', titulo: 'Dudas', texto: 'Preguntar osmolaridad al tutor', sesionId: null, rotacionId: null },
  ];
  const ids = (r) => r.map((a) => a.id);

  it('busca en título y texto, sin importar tildes ni mayúsculas', () => {
    expect(ids(filtrarApuntes(lista, { texto: 'OSMOLARIDAD' }))).toEqual(['1', '3']);
    expect(ids(filtrarApuntes(lista, { texto: 'calculo' }))).toEqual(['1']);
    expect(ids(filtrarApuntes(lista, { texto: 'validacion farmaceutica' }))).toEqual(['2']);
    expect(ids(filtrarApuntes(lista, { texto: 'osmolaridad tutor' }))).toEqual(['3']);
    expect(ids(filtrarApuntes(lista, { texto: '   ' }))).toEqual(['1', '2', '3']);
  });

  it('filtra por rotación, sesión o sin clasificar, y combina con la búsqueda', () => {
    expect(ids(filtrarApuntes(lista, { filtro: 'rot:r1' }))).toEqual(['1', '2']);
    expect(ids(filtrarApuntes(lista, { filtro: 'ses:s1' }))).toEqual(['1']);
    expect(ids(filtrarApuntes(lista, { filtro: 'sin' }))).toEqual(['3']);
    expect(ids(filtrarApuntes(lista, { filtro: 'rot:r1', texto: 'osmolaridad' }))).toEqual(['1']);
  });
});

describe('Etiquetas y ⭐', () => {
  it('limpia las etiquetas: MAYÚSCULAS, espacios, vacías, # y repetidas (sin mirar tildes)', () => {
    expect(limpiarEtiquetas(['  ecoe ', 'ECOE', '', '#Nutrición', 'nutricion', 'Antibióticos   iv'])).toEqual(['ECOE', 'NUTRICIÓN', 'ANTIBIÓTICOS IV']);
    expect(limpiarEtiquetas('ECOE, Nutrición ,,')).toEqual(['ECOE', 'NUTRICIÓN']);
    expect(limpiarEtiquetas(undefined)).toEqual([]);
    expect(limpiarEtiquetas(['x'.repeat(60)])[0]).toHaveLength(40);
    expect(limpiarEtiquetas(Array.from({ length: 30 }, (_, i) => `e${i}`))).toHaveLength(20);
  });

  it('si solo cambian las tildes, usa la forma ya existente de una etiqueta', () => {
    expect(limpiarEtiquetas(['nutricion', 'nueva'], ['ECOE', 'NUTRICIÓN'])).toEqual(['NUTRICIÓN', 'NUEVA']);
  });

  it('guarda etiquetas y ⭐; al editar sin indicar la ⭐ se conserva', async () => {
    const a1 = await crearApunte({ titulo: 'Uno', fecha: '2026-10-15', etiquetas: ['ECOE'] });
    expect(a1).toMatchObject({ etiquetas: ['ECOE'], repasar: false });
    const a2 = await crearApunte({ titulo: 'Dos', fecha: '2026-10-16', etiquetas: ['ecoe', 'Nutrición'], repasar: true });
    expect(a2).toMatchObject({ etiquetas: ['ECOE', 'NUTRICIÓN'], repasar: true }); // en mayúsculas

    await marcarRepasar(a1.id, true);
    expect((await obtenerApunte(a1.id)).repasar).toBe(true);
    await editarApunte(a1.id, { titulo: 'Uno bis', fecha: '2026-10-15', etiquetas: [] });
    expect(await obtenerApunte(a1.id)).toMatchObject({ titulo: 'Uno bis', etiquetas: [], repasar: true });
    await editarApunte(a1.id, { titulo: 'Uno bis', fecha: '2026-10-15', etiquetas: [], repasar: false });
    expect((await obtenerApunte(a1.id)).repasar).toBe(false);
  });

  it('cuenta las etiquetas usadas, de la más usada a la menos', () => {
    const lista = [{ etiquetas: ['ECOE', 'Nutrición'] }, { etiquetas: ['ecoe'] }, { etiquetas: ['Antibióticos'] }, {}];
    expect(todasLasEtiquetas(lista)).toEqual([
      { nombre: 'ECOE', n: 2 },
      { nombre: 'Antibióticos', n: 1 },
      { nombre: 'Nutrición', n: 1 },
    ]);
  });

  it('filtra por etiqueta y por ⭐, y la búsqueda encuentra las etiquetas', () => {
    const lista = [
      { id: '1', titulo: 'A', texto: '', etiquetas: ['ECOE'], repasar: true },
      { id: '2', titulo: 'B', texto: '', etiquetas: ['Nutrición'], repasar: false },
      { id: '3', titulo: 'C', texto: '', etiquetas: [], repasar: true },
    ];
    const ids = (r) => r.map((a) => a.id);
    expect(ids(filtrarApuntes(lista, { etiqueta: 'ecoe' }))).toEqual(['1']);
    expect(ids(filtrarApuntes(lista, { repasar: true }))).toEqual(['1', '3']);
    expect(ids(filtrarApuntes(lista, { repasar: true, etiqueta: 'Nutrición' }))).toEqual([]);
    expect(ids(filtrarApuntes(lista, { texto: 'nutricion' }))).toEqual(['2']);
  });
});
