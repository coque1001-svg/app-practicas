// Las novedades de CAMBIOS.md se leen bien y la versión de arriba es la de package.json
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { leerNovedades } from '../src/novedades.js';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

describe('Novedades', () => {
  it('lee versiones, fechas y cambios (la más nueva primero)', () => {
    const v = leerNovedades('# Título\ntexto\n\n## 0.2.0 — 2026-12-03\n- Uno\n- Dos\n\n## 0.1.0 - 2026-12-01\n- Primera\n');
    expect(v).toEqual([
      { version: '0.2.0', fecha: '2026-12-03', cambios: ['Uno', 'Dos'] },
      { version: '0.1.0', fecha: '2026-12-01', cambios: ['Primera'] },
    ]);
  });

  it('CAMBIOS.md empieza por la versión actual de la app y no hay versiones sin cambios', () => {
    const { version } = JSON.parse(leer('../package.json'));
    const novedades = leerNovedades(leer('../CAMBIOS.md'));
    expect(novedades[0].version).toBe(version);
    expect(novedades.every((n) => n.cambios.length > 0)).toBe(true);
  });
});
