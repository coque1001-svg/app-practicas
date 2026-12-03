// Recibir texto desde el menú «Compartir» de Android (Google Lens, etc.)
import { describe, it, expect } from 'vitest';
import { textoCompartido } from '../src/ui/compartido.js';

const p = (o) => new URLSearchParams(o);

describe('Texto compartido desde otra app', () => {
  it('Google Lens: llega el texto', () => {
    expect(textoCompartido(p({ text: 'Dosis de carga\r\nvancomicina 25 mg/kg' }))).toEqual({ titulo: '', texto: 'Dosis de carga\nvancomicina 25 mg/kg' });
  });

  it('con título y enlace', () => {
    expect(textoCompartido(p({ title: 'Protocolo', text: 'Resumen', url: 'https://ejemplo.org/x' }))).toEqual({
      titulo: 'Protocolo',
      texto: 'Resumen\n\nhttps://ejemplo.org/x',
    });
  });

  it('no repite el título ni el enlace si ya están en el texto', () => {
    expect(textoCompartido(p({ title: 'Hola', text: 'Hola' }))).toEqual({ titulo: '', texto: 'Hola' });
    expect(textoCompartido(p({ text: 'Mira https://ejemplo.org', url: 'https://ejemplo.org' }))).toEqual({ titulo: '', texto: 'Mira https://ejemplo.org' });
  });

  it('si solo llega un título, se usa como texto', () => {
    expect(textoCompartido(p({ title: 'Solo esto' }))).toEqual({ titulo: '', texto: 'Solo esto' });
  });

  it('sin nada compartido (o con otros parámetros) no hace nada', () => {
    expect(textoCompartido(p({}))).toBeNull();
    expect(textoCompartido(p({ utm_source: 'x' }))).toBeNull();
    expect(textoCompartido(p({ text: '   ' }))).toBeNull();
  });
});
