// Recordatorio de copia de seguridad: solo cuando hay cambios sin copiar
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { registroNuevo } from '../src/db/modelo.js';
import { recordatorioCopia, cambiosDesde, DIAS_RECORDATORIO, CAMBIOS_RECORDATORIO } from '../src/export/recordatorio.js';

const dia = (iso) => new Date(iso + 'T10:00:00');

describe('Recordatorio de copia', () => {
  it('no avisa si no hay datos que perder', () => {
    expect(recordatorioCopia(null, dia('2026-12-10'), { hayDatos: false, cambios: 0 })).toBeNull();
  });

  it('avisa si hay datos y nunca se hizo copia', () => {
    expect(recordatorioCopia(null, dia('2026-12-10'), { hayDatos: true, cambios: 3 })).toEqual({ dias: null, cambios: 3 });
  });

  it('no avisa si no ha cambiado nada desde la última copia, pasen los días que pasen', () => {
    expect(recordatorioCopia(dia('2026-11-01'), dia('2026-12-10'), { hayDatos: true, cambios: 0 })).toBeNull();
  });

  it(`con cambios: avisa a partir de ${DIAS_RECORDATORIO} días o de ${CAMBIOS_RECORDATORIO} cambios`, () => {
    const ultima = dia('2026-12-01');
    expect(recordatorioCopia(ultima, dia('2026-12-05'), { hayDatos: true, cambios: 2 })).toBeNull();
    expect(recordatorioCopia(ultima, dia('2026-12-06'), { hayDatos: true, cambios: 2 })).toEqual({ dias: 5, cambios: 2 });
    expect(recordatorioCopia(ultima, dia('2026-12-02'), { hayDatos: true, cambios: 9 })).toBeNull();
    expect(recordatorioCopia(ultima, dia('2026-12-02'), { hayDatos: true, cambios: 10 })).toEqual({ dias: 1, cambios: 10 });
  });
});

describe('Cambios desde la última copia', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });

  it('cuenta lo creado o modificado después de la copia, en todos los módulos', async () => {
    const viejo = { createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z' };
    await db.rotaciones.add({ ...registroNuevo({ nombre: 'R' }), ...viejo });
    await db.aprendizajes.add({ ...registroNuevo({ titulo: 'A' }), ...viejo, updatedAt: '2026-12-08T10:00:00.000Z' }); // editado después
    await db.eventos.add(registroNuevo({ titulo: 'S', fecha: '2026-12-08' })); // creado ahora
    expect(await cambiosDesde(new Date('2026-12-01T00:00:00Z'))).toBe(2);
    expect(await cambiosDesde(null)).toBe(3);
  });
});
