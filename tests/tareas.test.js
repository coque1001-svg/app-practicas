// Tareas: crear, editar, marcar, borrar, avisos según prioridad y orden
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { crearTarea, obtenerTarea, editarTarea, marcarTarea, borrarTarea, tareasDe, avisoTarea, ordenarPendientes, contarAvisos } from '../src/db/tareas.js';
import { crearRotacion, borrarRotacion } from '../src/db/rotaciones.js';
import { crearSesion, borrarSesion } from '../src/db/sesiones.js';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Tareas', () => {
  it('crea, edita, marca y borra', async () => {
    const t = await crearTarea({ titulo: '  Preguntar dosis ', fechaLimite: '2026-12-10', prioridad: 'alta' });
    expect(t).toMatchObject({ titulo: 'Preguntar dosis', estado: 'pendiente', prioridad: 'alta', sesionId: null, rotacionId: null, notas: '' });
    await editarTarea(t.id, { titulo: 'Preguntar dosis de carga', fechaLimite: '', prioridad: 'rara' });
    expect(await obtenerTarea(t.id)).toMatchObject({ titulo: 'Preguntar dosis de carga', fechaLimite: null, prioridad: 'normal', estado: 'pendiente' });
    await marcarTarea(t.id, true);
    expect((await obtenerTarea(t.id)).estado).toBe('hecha');
    await marcarTarea(t.id, false);
    expect((await obtenerTarea(t.id)).estado).toBe('pendiente');
    await borrarTarea(t.id);
    expect(await obtenerTarea(t.id)).toBeUndefined();
  });

  it('pide título', async () => {
    await expect(crearTarea({ titulo: ' ' })).rejects.toThrow('título');
  });

  it('al borrar la sesión o la rotación, la tarea se conserva sin clasificar', async () => {
    const r = await crearRotacion({ nombre: 'Rotación A' });
    const s = await crearSesion({ titulo: 'Sesión', fecha: '2026-12-03', rotacionId: r.id });
    const t = await crearTarea({ titulo: 'Leer protocolo', sesionId: s.id, rotacionId: r.id });
    expect(await tareasDe('sesionId', s.id)).toHaveLength(1);
    await borrarSesion(s.id);
    expect(await obtenerTarea(t.id)).toMatchObject({ sesionId: null, rotacionId: r.id });
    await borrarRotacion(r.id);
    expect(await obtenerTarea(t.id)).toMatchObject({ titulo: 'Leer protocolo', sesionId: null, rotacionId: null });
  });
});

describe('Avisos según prioridad', () => {
  const hoy = '2026-12-03';
  const t = (fechaLimite, prioridad = 'normal', estado = 'pendiente') => ({ fechaLimite, prioridad, estado });

  it('alta avisa 7 días antes, normal 3 y baja solo el día', () => {
    expect(avisoTarea(t('2026-12-10', 'alta'), hoy)).toBe('pronto'); // a 7 días
    expect(avisoTarea(t('2026-12-11', 'alta'), hoy)).toBeNull(); // a 8 días
    expect(avisoTarea(t('2026-12-06', 'normal'), hoy)).toBe('pronto'); // a 3 días
    expect(avisoTarea(t('2026-12-07', 'normal'), hoy)).toBeNull(); // a 4 días
    expect(avisoTarea(t('2026-12-04', 'baja'), hoy)).toBeNull(); // mañana, baja: aún no
    expect(avisoTarea(t('2026-12-03', 'baja'), hoy)).toBe('hoy');
  });

  it('vencidas siempre avisan; hechas y sin fecha nunca', () => {
    expect(avisoTarea(t('2026-12-01', 'baja'), hoy)).toBe('vencida');
    expect(avisoTarea(t('2026-12-01', 'alta', 'hecha'), hoy)).toBeNull();
    expect(avisoTarea(t(null, 'alta'), hoy)).toBeNull();
  });

  it('ordena: vencidas, hoy, pronto, y luego por fecha y prioridad', () => {
    const lista = [
      { id: 'sin-fecha', fechaLimite: null, prioridad: 'alta', estado: 'pendiente' },
      { id: 'lejos', fechaLimite: '2026-12-30', prioridad: 'normal', estado: 'pendiente' },
      { id: 'pronto', fechaLimite: '2026-12-05', prioridad: 'normal', estado: 'pendiente' },
      { id: 'hoy', fechaLimite: '2026-12-03', prioridad: 'baja', estado: 'pendiente' },
      { id: 'vencida', fechaLimite: '2026-11-30', prioridad: 'baja', estado: 'pendiente' },
      { id: 'lejos-alta', fechaLimite: '2026-12-30', prioridad: 'alta', estado: 'pendiente' },
    ];
    expect(ordenarPendientes(lista, hoy).map((x) => x.id)).toEqual(['vencida', 'hoy', 'pronto', 'lejos-alta', 'lejos', 'sin-fecha']);
    expect(contarAvisos(lista, hoy)).toBe(3);
  });
});
