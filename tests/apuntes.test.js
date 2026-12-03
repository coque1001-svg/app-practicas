// Apuntes: crear, editar, borrar y clasificar por sesión y rotación
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { crearApunte, obtenerApunte, editarApunte, borrarApunte, listarApuntes, apuntesDe } from '../src/db/apuntes.js';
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
