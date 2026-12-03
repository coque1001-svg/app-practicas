// Importar PDF: cómo se une y limpia el texto que da pdf.js
import { describe, it, expect } from 'vitest';
import { textoDePagina, limpiarTexto, pareceEscaneado } from '../src/export/importar-pdf.js';

describe('Importar PDF', () => {
  it('une los trozos de una página respetando los saltos de línea', () => {
    const items = [
      { str: 'Nutrición', hasEOL: false }, { str: ' parenteral', hasEOL: true },
      { str: 'Osmolaridad:   900   mOsm/L', hasEOL: true },
      { str: '', hasEOL: true }, { str: '', hasEOL: true }, { str: '', hasEOL: true },
      { str: 'Fin', hasEOL: false },
      { type: 'beginMarkedContent' }, // elementos sin texto: se ignoran
    ];
    expect(textoDePagina(items)).toBe('Nutrición parenteral\nOsmolaridad: 900 mOsm/L\n\nFin');
  });

  it('limpia espacios y líneas en blanco de más', () => {
    expect(limpiarTexto('  a  \r\n\r\n\r\n\r\n b\u00a0\u00a0c  ')).toBe('a\n\nb c');
  });

  it('detecta PDF escaneados (sin texto)', () => {
    expect(pareceEscaneado('', 3)).toBe(true);
    expect(pareceEscaneado('12 3 4', 1)).toBe(true);
    expect(pareceEscaneado('Este es un protocolo de nutrición parenteral con texto real.', 1)).toBe(false);
  });
});
