// Recordatorio de copia de seguridad
import { describe, it, expect } from 'vitest';
import { recordatorioCopia } from '../src/export/recordatorio.js';

const dia = (iso) => new Date(iso + 'T10:00:00');

describe('Recordatorio de copia', () => {
  it('no avisa si no hay datos que perder', () => {
    expect(recordatorioCopia(null, dia('2026-12-10'), false)).toBeNull();
  });

  it('avisa si hay datos y nunca se hizo copia', () => {
    expect(recordatorioCopia(null, dia('2026-12-10'), true)).toEqual({ dias: null });
  });

  it('no avisa antes de 7 días; avisa a partir del 7.º', () => {
    expect(recordatorioCopia(dia('2026-12-03'), dia('2026-12-09'), true)).toBeNull();
    expect(recordatorioCopia(dia('2026-12-03'), dia('2026-12-10'), true)).toEqual({ dias: 7 });
    expect(recordatorioCopia(dia('2026-12-03'), dia('2026-12-23'), true)).toEqual({ dias: 20 });
  });
});
