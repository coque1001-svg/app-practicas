// Horas escritas con el teclado numérico: se convierten a HH:MM
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { normalizarHora } from '../src/db/modelo.js';
import { crearRotacion } from '../src/db/rotaciones.js';
import { crearSesion } from '../src/db/sesiones.js';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Horas con teclado', () => {
  it('acepta las formas habituales de escribir una hora', () => {
    const casos = { '830': '08:30', '0830': '08:30', '8:30': '08:30', '08:30': '08:30', '1130': '11:30', '15': '15:00', '8': '08:00', '8.30': '08:30', '8h30': '08:30', '0': '00:00', '2359': '23:59', '': '', '  ': '' };
    for (const [entrada, salida] of Object.entries(casos)) expect(normalizarHora(entrada), entrada).toBe(salida);
  });

  it('rechaza horas imposibles o texto', () => {
    for (const mala of ['2400', '25:00', '8:60', '12345', 'abc', '8:30:00']) expect(normalizarHora(mala), mala).toBeNull();
  });

  it('las rotaciones y sesiones guardan las horas como HH:MM', async () => {
    const r = await crearRotacion({
      nombre: 'Troncal', fechaInicio: '2026-10-01', fechaFin: '2026-10-31',
      horarios: [{ desde: '2026-10-01', hasta: '2026-10-31', horaInicio: '830', horaFin: '1130' }],
    });
    expect(r.horarios[0]).toMatchObject({ horaInicio: '08:30', horaFin: '11:30' });
    const s = await crearSesion({ titulo: 'Sesión', fecha: '2026-10-15', horaInicio: '13', horaFin: '1400' });
    expect(s).toMatchObject({ horaInicio: '13:00', horaFin: '14:00' });
  });

  it('una hora mal escrita da un aviso claro', async () => {
    await expect(crearSesion({ titulo: 'x', fecha: '2026-10-15', horaInicio: '25:00' })).rejects.toThrow('08:30');
    await expect(
      crearRotacion({ nombre: 'x', horarios: [{ desde: '2026-10-01', hasta: '2026-10-02', horaInicio: '8:30', horaFin: 'abc' }] }),
    ).rejects.toThrow('08:30');
  });
});
