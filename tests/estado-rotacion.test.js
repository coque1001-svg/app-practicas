import { describe, it, expect } from 'vitest';
import { estadoRotacion, progresoRotacion, ordenarRotaciones } from '../src/db/calendario.js';

const r = (id, fechaInicio, fechaFin, extra = {}) => ({ id, nombre: id, tipo: 'rotacion', fechaInicio, fechaFin, ...extra });

describe('Estado y progreso de una rotación', () => {
  it('sabe si está en curso, es próxima, terminó o no tiene fechas', () => {
    const rot = r('a', '2026-12-01', '2026-12-18');
    expect(estadoRotacion(rot, '2026-11-30')).toBe('proxima');
    expect(estadoRotacion(rot, '2026-12-01')).toBe('en-curso');
    expect(estadoRotacion(rot, '2026-12-18')).toBe('en-curso');
    expect(estadoRotacion(rot, '2026-12-19')).toBe('terminada');
    expect(estadoRotacion(r('b', '', ''), '2026-12-04')).toBe('sin-fechas');
    expect(estadoRotacion(r('c', '2026-12-01', ''), '2027-06-01')).toBe('en-curso');
  });

  it('cuenta el día actual, el total y los que quedan (días naturales)', () => {
    const rot = r('a', '2026-11-30', '2026-12-18'); // 19 días
    expect(progresoRotacion(rot, '2026-12-04')).toEqual({ dia: 5, total: 19, quedan: 14, faltan: 0 });
    expect(progresoRotacion(rot, '2026-11-30')).toEqual({ dia: 1, total: 19, quedan: 18, faltan: 0 });
    expect(progresoRotacion(rot, '2026-11-27')).toEqual({ dia: 0, total: 19, quedan: 19, faltan: 3 });
    expect(progresoRotacion(rot, '2027-01-10')).toEqual({ dia: 19, total: 19, quedan: 0, faltan: 0 });
    expect(progresoRotacion(r('b', '2026-12-01', ''), '2026-12-04')).toBeNull();
  });

  it('ordena: en curso, próximas, sin fechas y terminadas', () => {
    const hoy = '2026-12-04';
    const lista = [
      r('terminada-antigua', '2026-09-01', '2026-09-30'),
      r('proxima-lejana', '2027-02-01', '2027-02-28'),
      r('sin-fechas', '', ''),
      r('troncal', '2026-09-01', '2027-05-31', { tipo: 'troncal' }),
      r('terminada-reciente', '2026-10-01', '2026-11-29'),
      r('en-curso', '2026-11-30', '2026-12-18'),
      r('proxima-cercana', '2026-12-21', '2027-01-29'),
    ];
    expect(ordenarRotaciones(lista, hoy).map((x) => x.id)).toEqual([
      'en-curso', 'troncal', 'proxima-cercana', 'proxima-lejana', 'sin-fechas', 'terminada-reciente', 'terminada-antigua',
    ]);
  });
});
