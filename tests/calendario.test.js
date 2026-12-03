// Pruebas de la lógica del calendario (sin base de datos)
import { describe, it, expect } from 'vitest';
import { diaSemana, semanasDelMes, agendaDelDia, coloresRotaciones } from '../src/db/calendario.js';

// Caso real: troncal con semana intensiva + rotaciones de 2-3 semanas
const troncal = {
  id: 't', nombre: 'Troncal', tipo: 'troncal', fechaInicio: '2026-10-01', fechaFin: '2026-12-18',
  horarios: [
    { desde: '2026-10-01', hasta: '2026-10-07', horaInicio: '08:30', horaFin: '15:00' },
    { desde: '2026-10-08', hasta: '2026-12-18', horaInicio: '08:30', horaFin: '11:30' },
  ],
};
const rotA = { id: 'a', nombre: 'Rotación A', tipo: 'rotacion', fechaInicio: '2026-10-08', fechaFin: '2026-10-23', horarios: [{ desde: '2026-10-08', hasta: '2026-10-23', horaInicio: '11:30', horaFin: '15:00' }] };
const rotB = { id: 'b', nombre: 'Rotación B', tipo: 'rotacion', fechaInicio: '2026-10-26', fechaFin: '2026-11-13', horarios: [] }; // sin horario
const rotaciones = [rotB, troncal, rotA];
const festivos = [{ id: 'f', desde: '2026-10-12', hasta: '2026-10-12', nombre: 'Fiesta' }];

describe('Calendario', () => {
  it('día de la semana con lunes = 1 y domingo = 7', () => {
    expect(diaSemana('2026-12-07')).toBe(1);
    expect(diaSemana('2026-12-13')).toBe(7);
  });

  it('el mes empieza en lunes: diciembre de 2026 empieza en martes', () => {
    const s = semanasDelMes(2026, 12);
    expect(s[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(s.flat().filter(Boolean)).toHaveLength(31);
    expect(s.every((sem) => sem.length === 7)).toBe(true);
    expect(semanasDelMes(2028, 2).flat().filter(Boolean)).toHaveLength(29); // bisiesto
  });

  it('semana intensiva: solo la troncal, de 8:30 a 15:00', () => {
    const d = agendaDelDia('2026-10-05', rotaciones, festivos);
    expect(d.bloques.map((b) => [b.rotacion.id, b.horaInicio, b.horaFin])).toEqual([['t', '08:30', '15:00']]);
    expect(d.rotacion).toEqual([]);
  });

  it('desde la segunda semana: troncal y luego rotación, ordenadas por hora', () => {
    const d = agendaDelDia('2026-10-08', rotaciones, festivos);
    expect(d.bloques.map((b) => [b.rotacion.id, b.horaInicio])).toEqual([['t', '08:30'], ['a', '11:30']]);
    expect(d.troncal[0].rotacion.id).toBe('t');
    expect(d.rotacion[0].rotacion.id).toBe('a');
  });

  it('fines de semana y festivos sin bloques', () => {
    const sabado = agendaDelDia('2026-10-10', rotaciones, festivos);
    expect(sabado.finDeSemana).toBe(true);
    expect(sabado.bloques).toEqual([]);
    const fiesta = agendaDelDia('2026-10-12', rotaciones, festivos);
    expect(fiesta.festivo.nombre).toBe('Fiesta');
    expect(fiesta.bloques).toEqual([]);
  });

  it('una rotación sin horario aparece por sus fechas, sin horas, después de las que tienen hora', () => {
    const d = agendaDelDia('2026-10-27', rotaciones, festivos);
    expect(d.bloques.map((b) => [b.rotacion.id, b.horaInicio])).toEqual([['t', '08:30'], ['b', '']]);
  });

  it('las rotaciones archivadas no salen', () => {
    const d = agendaDelDia('2026-10-08', [troncal, { ...rotA, archivada: true }], []);
    expect(d.bloques.map((b) => b.rotacion.id)).toEqual(['t']);
  });

  it('colores distintos para rotaciones seguidas; la troncal no gasta color', () => {
    const c = coloresRotaciones(rotaciones, 6);
    expect(c.has('t')).toBe(false);
    expect(c.get('a')).toBe(0);
    expect(c.get('b')).toBe(1);
  });
});
