// Pruebas de las sesiones de formación (base de datos simulada en memoria)
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { crearSesion, obtenerSesion, editarSesion, borrarSesion, listarSesiones, repartirSesiones, filtrarSesiones } from '../src/db/sesiones.js';
import { crearRotacion, borrarRotacion } from '../src/db/rotaciones.js';
import { agendaDelDia } from '../src/db/calendario.js';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Sesiones de formación', () => {
  it('crea con campos limpios; sin rotación queda en null', async () => {
    const s = await crearSesion({ titulo: '  Nutrición parenteral ', fecha: '2026-10-15', horaInicio: '13:00', lugar: 'Aula 2' });
    expect(s).toMatchObject({ titulo: 'Nutrición parenteral', fecha: '2026-10-15', horaInicio: '13:00', horaFin: '', lugar: 'Aula 2', rotacionId: null, notas: '' });
    expect(await obtenerSesion(s.id)).toEqual(s);
  });

  it('rechaza sin título, sin fecha u horas al revés', async () => {
    await expect(crearSesion({ fecha: '2026-10-15' })).rejects.toThrow('título');
    await expect(crearSesion({ titulo: 'x' })).rejects.toThrow('fecha');
    await expect(crearSesion({ titulo: 'x', fecha: '2026-10-15', horaFin: '10:00' })).rejects.toThrow('inicio');
    await expect(crearSesion({ titulo: 'x', fecha: '2026-10-15', horaInicio: '10:00', horaFin: '09:00' })).rejects.toThrow('posterior');
  });

  it('edita, lista por fecha y borra', async () => {
    const a = await crearSesion({ titulo: 'B', fecha: '2026-11-02' });
    await crearSesion({ titulo: 'A', fecha: '2026-10-20' });
    await editarSesion(a.id, { titulo: 'B2', fecha: '2026-11-03' });
    expect((await listarSesiones()).map((s) => s.titulo)).toEqual(['A', 'B2']);
    await borrarSesion(a.id);
    expect(await db.eventos.count()).toBe(1);
  });

  it('al borrar una rotación, sus sesiones se conservan sin rotación', async () => {
    const r = await crearRotacion({ nombre: 'Rotación A' });
    const s = await crearSesion({ titulo: 'Sesión', fecha: '2026-10-15', rotacionId: r.id });
    await borrarRotacion(r.id);
    expect((await obtenerSesion(s.id)).rotacionId).toBeNull();
  });

  it('el calendario muestra las sesiones del día ordenadas por hora, también en festivos', async () => {
    const sesiones = [
      { id: '1', titulo: 'Tarde', fecha: '2026-10-12', horaInicio: '16:00' },
      { id: '2', titulo: 'Sin hora', fecha: '2026-10-12', horaInicio: '' },
      { id: '3', titulo: 'Mañana', fecha: '2026-10-12', horaInicio: '09:00' },
      { id: '4', titulo: 'Otro día', fecha: '2026-10-13', horaInicio: '09:00' },
    ];
    const festivos = [{ id: 'f', desde: '2026-10-12', hasta: '2026-10-12', nombre: 'Fiesta' }];
    const dia = agendaDelDia('2026-10-12', [], festivos, sesiones);
    expect(dia.sesiones.map((s) => s.titulo)).toEqual(['Mañana', 'Tarde', 'Sin hora']);
  });
});

describe('Pestaña Sesiones: orden y búsqueda', () => {
  const s = (titulo, fecha, horaInicio = '', extra = {}) => ({ titulo, fecha, horaInicio, lugar: '', notas: '', ...extra });

  it('próximas (desde hoy, la más cercana primero) y pasadas (la más reciente primero)', () => {
    const lista = [
      s('Pasada antigua', '2026-11-01'),
      s('Hoy tarde', '2026-12-04', '16:00'),
      s('Futura', '2026-12-20'),
      s('Hoy mañana', '2026-12-04', '09:00'),
      s('Ayer', '2026-12-03', '13:00'),
      s('Ayer pronto', '2026-12-03', '08:00'),
    ];
    const { proximas, pasadas } = repartirSesiones(lista, '2026-12-04');
    expect(proximas.map((x) => x.titulo)).toEqual(['Hoy mañana', 'Hoy tarde', 'Futura']);
    expect(pasadas.map((x) => x.titulo)).toEqual(['Ayer', 'Ayer pronto', 'Pasada antigua']);
  });

  it('busca en título, lugar y notas sin distinguir tildes ni mayúsculas', () => {
    const lista = [s('Nutrición parenteral', '2026-12-01'), s('Oncología', '2026-12-02', '', { lugar: 'Aula 2' })];
    expect(filtrarSesiones(lista, 'NUTRICION').map((x) => x.titulo)).toEqual(['Nutrición parenteral']);
    expect(filtrarSesiones(lista, 'aula onco').map((x) => x.titulo)).toEqual(['Oncología']);
    expect(filtrarSesiones(lista, '  ')).toHaveLength(2);
    expect(filtrarSesiones(lista, 'nada')).toHaveLength(0);
  });
});
