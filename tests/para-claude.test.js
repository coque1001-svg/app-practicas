// Exportar para Claude: texto Markdown ordenado por rotación → sesión → apunte
import { describe, it, expect } from 'vitest';
import { generarMarkdown, seleccionar } from '../src/export/para-claude.js';

const t = 'x';
const datos = {
  rotaciones: [
    { id: 'r2', nombre: 'Rotación B', tipo: 'rotacion', servicio: '', fechaInicio: '2026-12-21', fechaFin: '2027-01-10', horarios: [], tutor: 'Tutor B', notas: '', createdAt: t },
    { id: 'r1', nombre: 'Rotación A', tipo: 'rotacion', servicio: 'Farmacia hospitalaria', fechaInicio: '2026-12-01', fechaFin: '2026-12-20', horarios: [{ desde: '2026-12-01', hasta: '2026-12-20', horaInicio: '11:30', horaFin: '15:00' }], tutor: 'Tutor A', notas: 'Traer bata', createdAt: t },
  ],
  sesiones: [
    { id: 's1', titulo: 'Nutrición parenteral', fecha: '2026-12-03', horaInicio: '13:00', horaFin: '14:00', lugar: 'Aula 2', rotacionId: 'r1', notas: '' },
    { id: 's2', titulo: 'Sesión general', fecha: '2026-12-04', horaInicio: '', horaFin: '', lugar: '', rotacionId: null, notas: '' },
    { id: 's3', titulo: 'Sesión vacía', fecha: '2026-12-05', horaInicio: '', horaFin: '', lugar: '', rotacionId: 'r1', notas: '' },
  ],
  apuntes: [
    { id: 'a1', titulo: 'Osmolaridad', texto: 'Vía periférica: máx. ~900 mOsm/L.\n# no es un título', fecha: '2026-12-03', sesionId: 's1', rotacionId: 'r1', createdAt: t },
    { id: 'a2', titulo: 'Circuito', texto: 'Validación', fecha: '2026-12-02', sesionId: null, rotacionId: 'r1', createdAt: t },
    { id: 'a3', titulo: 'Dudas', texto: '', fecha: '2026-12-05', sesionId: null, rotacionId: null, createdAt: t },
    { id: 'a4', titulo: 'De la general', texto: 'Algo', fecha: '2026-12-04', sesionId: 's2', rotacionId: null, createdAt: t },
    { id: 'a5', titulo: 'De B', texto: 'Algo de B', fecha: '2026-12-22', sesionId: null, rotacionId: 'r2', createdAt: t },
  ],
};
const fecha = new Date(2026, 11, 3);
const posicion = (md, texto) => {
  const i = md.indexOf(texto);
  expect(i, `falta: ${texto}`).toBeGreaterThanOrEqual(0);
  return i;
};

describe('Exportar para Claude', () => {
  it('ordena rotación → sesiones → apuntes, con relaciones explícitas', () => {
    const md = generarMarkdown(datos, { fecha });
    expect(md.startsWith('# Mis prácticas — exportado el 03/12/2026')).toBe(true);
    expect(md).toContain('Resumen: 2 rotaciones · 3 sesiones de formación · 5 apuntes.');
    // Orden: Rotación A (empieza antes) → su sesión → su apunte → apuntes sin sesión → Rotación B → generales → sin clasificar
    const orden = [
      '## Rotación: Rotación A',
      'Horario (lunes a viernes): 01/12/2026–20/12/2026 de 11:30 a 15:00',
      '### Sesión de formación: Nutrición parenteral',
      '#### Apunte: Osmolaridad',
      'Fecha: 03/12/2026 · Sesión: Nutrición parenteral · Rotación: Rotación A',
      '### Apuntes de la rotación (sin sesión concreta)',
      '#### Apunte: Circuito',
      '## Rotación: Rotación B',
      '## Sesiones de formación generales (sin rotación)',
      '#### Apunte: De la general',
      '## Apuntes sin clasificar',
      '### Apunte: Dudas',
    ].map((txt) => posicion(md, txt));
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    expect(md).toContain('Fecha: 05/12/2026 · Sin clasificar');
  });

  it('no incluye el tutor/a salvo que se pida', () => {
    expect(generarMarkdown(datos, { fecha })).not.toContain('Tutor A');
    expect(generarMarkdown(datos, { fecha, incluirTutor: true })).toContain('Tutor/a: Tutor A');
  });

  it('un "#" al principio de una línea del usuario no se convierte en título', () => {
    const md = generarMarkdown(datos, { fecha });
    expect(md).toContain('\\# no es un título');
    expect(md).not.toMatch(/^# no es un título/m);
  });

  it('soloConApuntes omite sesiones y rotaciones sin apuntes', () => {
    const conVacia = generarMarkdown(datos, { fecha });
    expect(conVacia).toContain('Sesión vacía');
    const md = generarMarkdown({ ...datos, apuntes: [datos.apuntes[0]] }, { fecha, soloConApuntes: true });
    expect(md).not.toContain('Sesión vacía');
    expect(md).not.toContain('Rotación B');
    expect(md).not.toContain('Sesión general');
    expect(md).toContain('#### Apunte: Osmolaridad');
    expect(md).toContain('Resumen: 1 rotaciones · 1 sesiones de formación · 1 apuntes.');
  });

  it('seleccionar: solo las rotaciones elegidas, con o sin lo general', () => {
    const soloA = seleccionar(datos, { rotacionIds: ['r1'], incluirGenerales: false });
    expect(soloA.rotaciones.map((r) => r.id)).toEqual(['r1']);
    expect(soloA.sesiones.map((s) => s.id)).toEqual(['s1', 's3']);
    expect(soloA.apuntes.map((a) => a.id)).toEqual(['a1', 'a2']);

    const conGenerales = seleccionar(datos, { rotacionIds: ['r1'], incluirGenerales: true });
    expect(conGenerales.sesiones.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
    expect(conGenerales.apuntes.map((a) => a.id)).toEqual(['a1', 'a2', 'a3', 'a4']);

    expect(seleccionar(datos).apuntes).toHaveLength(5);
  });

  it('sin datos genera un texto válido', () => {
    const md = generarMarkdown({ rotaciones: [], sesiones: [], apuntes: [] }, { fecha });
    expect(md).toContain('Resumen: 0 rotaciones · 0 sesiones de formación · 0 apuntes.');
  });
});

describe('Tareas pendientes en el texto para Claude', () => {
  const rot = { id: 'r1', nombre: 'Rotación A', tipo: 'rotacion', fechaInicio: '2026-11-01', fechaFin: '2026-12-31', horarios: [] };
  const ses = { id: 's1', titulo: 'Nutrición parenteral', fecha: '2026-12-03', rotacionId: 'r1' };
  const tareas = [
    { id: 't1', titulo: 'Preparar presentación', fechaLimite: '2026-12-10', prioridad: 'alta', estado: 'pendiente', sesionId: null, rotacionId: 'r1', notas: '' },
    { id: 't2', titulo: 'Preguntar dosis', fechaLimite: '2026-12-04', prioridad: 'normal', estado: 'pendiente', sesionId: 's1', rotacionId: 'r1', notas: 'Al tutor' },
    { id: 't3', titulo: 'Ordenar apuntes', fechaLimite: null, prioridad: 'baja', estado: 'pendiente', sesionId: null, rotacionId: null, notas: '' },
    { id: 't4', titulo: 'Ya hecha', fechaLimite: '2026-12-01', prioridad: 'normal', estado: 'hecha', sesionId: null, rotacionId: 'r1', notas: '' },
  ];
  const datos = { rotaciones: [rot], sesiones: [ses], apuntes: [], tareas };

  it('sin tareas no aparece la sección', () => {
    const md = generarMarkdown({ ...datos, tareas: [] }, { fecha: new Date(2026, 11, 3) });
    expect(md).not.toContain('Tareas pendientes');
  });

  it('lista solo las pendientes, por fecha límite, con prioridad, sesión y rotación', () => {
    const md = generarMarkdown(datos, { fecha: new Date(2026, 11, 3) });
    const seccion = md.slice(md.indexOf('## Tareas pendientes'));
    expect(seccion).not.toContain('Ya hecha');
    expect(seccion.indexOf('Preguntar dosis')).toBeLessThan(seccion.indexOf('Preparar presentación'));
    expect(seccion.indexOf('Preparar presentación')).toBeLessThan(seccion.indexOf('Ordenar apuntes'));
    expect(seccion).toContain('- [ ] **Preguntar dosis** — Prioridad: Normal · Fecha límite: 04/12/2026 · Sesión: Nutrición parenteral · Rotación: Rotación A');
    expect(seccion).toContain('Notas: Al tutor');
    expect(md).toMatch(/^Resumen: .* · 3 tareas pendientes\.$/m);
  });

  it('seleccionar filtra las tareas como los apuntes', () => {
    const sinGenerales = seleccionar(datos, { rotacionIds: ['r1'], incluirGenerales: false });
    expect(sinGenerales.tareas.map((t) => t.id).sort()).toEqual(['t1', 't2']);
    const soloGenerales = seleccionar(datos, { rotacionIds: [], incluirGenerales: true });
    expect(soloGenerales.tareas.map((t) => t.id)).toEqual(['t3']);
  });
});

describe('Etiquetas y ⭐ en el texto para Claude', () => {
  const apuntes = [
    { id: 'a1', titulo: 'Osmolaridad', texto: 'x', fecha: '2026-12-03', sesionId: null, rotacionId: null, etiquetas: ['ECOE', 'Nutrición'], repasar: true, createdAt: '1' },
    { id: 'a2', titulo: 'Circuito', texto: 'y', fecha: '2026-12-02', sesionId: null, rotacionId: null, etiquetas: [], repasar: false, createdAt: '2' },
  ];

  it('marca con ⭐ los apuntes para repasar, explica la ⭐ y lista las etiquetas', () => {
    const md = generarMarkdown({ apuntes }, { fecha: new Date(2026, 11, 4) });
    expect(md).toContain('### Apunte: Osmolaridad ⭐\nFecha: 03/12/2026 · Sin clasificar · Etiquetas: ECOE, Nutrición\n');
    expect(md).toContain('### Apunte: Circuito\nFecha: 02/12/2026 · Sin clasificar\n');
    expect(md).toContain('> ⭐ junto al título = apunte marcado como importante para repasar.');
  });

  it('sin ninguna ⭐ no añade la explicación', () => {
    const md = generarMarkdown({ apuntes: [apuntes[1]] }, { fecha: new Date(2026, 11, 4) });
    expect(md).not.toContain('⭐');
  });
});
