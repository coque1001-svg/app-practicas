// Compartir apuntes, sesiones y rotaciones: el archivo .md sirve para Claude y para importarlo en otra app.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db/database.js';
import { FORMAT_VERSION } from '../src/db/modelo.js';
import { exportarJSON, leerCopia } from '../src/export/backup.js';
import {
  crearArchivoCompartido, leerArchivoCompartido, proponerImportacion, prepararImportacion, guardarImportacion, nombreArchivo,
} from '../src/export/compartir-elementos.js';

const t = '2026-12-01T10:00:00.000Z';
const rot = { id: 'r1', nombre: 'Farmacotecnia', tipo: 'troncal', servicio: 'Farmacia', fechaInicio: '2026-09-01', fechaFin: '2027-05-31', horarios: [{ desde: '2026-09-01', hasta: '2027-05-31', horaInicio: '08:30', horaFin: '11:30' }], tutor: 'Tutora Privada', notas: 'nota privada', archivada: false, createdAt: t, updatedAt: t };
const ses = { id: 'e1', titulo: 'Nutrición parenteral', fecha: '2026-12-04', horaInicio: '13:00', horaFin: '14:00', lugar: 'Aula 2', rotacionId: 'r1', notas: 'Traer calculadora', createdAt: t, updatedAt: t };
const ap1 = { id: 'a1', titulo: 'Osmolaridad', texto: 'Máx. 900 mOsm/L --> vía periférica\n# no es un título\n<!-- comentario -->', fecha: '2026-12-04', sesionId: 'e1', rotacionId: 'r1', etiquetas: ['ECOE', 'NUTRICIÓN'], repasar: true, createdAt: t, updatedAt: t };
const ap2 = { id: 'a2', titulo: 'Electrolitos', texto: 'Ñ «» 💊', fecha: '2026-12-04', sesionId: 'e1', rotacionId: 'r1', etiquetas: [], repasar: false, createdAt: t, updatedAt: t };
const vacio = { rotaciones: [], sesiones: [], apuntes: [] };

beforeEach(async () => {
  await Promise.all(db.tables.map((tb) => tb.clear()));
});

describe('Archivo compartido', () => {
  it('tiene el texto legible para Claude y los datos para la app, que se leen igual', () => {
    const md = crearArchivoCompartido({ rotaciones: [rot], sesiones: [ses], apuntes: [ap1, ap2] }, { descripcion: 'sesión Nutrición parenteral', fecha: new Date(t) });
    // Texto legible (lo que lee Claude)
    expect(md).toContain('## Rotación: Farmacotecnia');
    expect(md).toContain('#### Apunte: Osmolaridad');
    expect(md).not.toContain('Tutora Privada');
    // Un solo bloque de datos, al final, y el texto del usuario no lo rompe
    expect(md.match(/<!-- mis-practicas:datos/g)).toHaveLength(1);
    const bloque = md.slice(md.indexOf('<!-- mis-practicas:datos'));
    expect(bloque.slice(4, -4)).not.toContain('--'); // el comentario no se cierra antes de tiempo

    const leido = leerArchivoCompartido(md);
    expect(leido.descripcion).toBe('sesión Nutrición parenteral');
    expect(leido.sesiones).toEqual([ses]);
    expect(leido.apuntes).toEqual([{ ...ap1, repasar: false }, ap2]); // la ⭐ no viaja
    expect(leido.rotaciones).toEqual([{ ...rot, tutor: '', notas: '' }]); // tutor y notas privadas tampoco
    expect(leido.apuntes[0].texto).toBe(ap1.texto); // textos con «-->», «#», tildes y emojis, intactos
  });

  it('avisa si el archivo es una copia de seguridad, no trae datos o está dañado', async () => {
    await db.rotaciones.add(rot);
    const copia = await exportarJSON();
    expect(() => leerArchivoCompartido(copia)).toThrow('copia de seguridad');
    expect(() => leerArchivoCompartido('# Un texto cualquiera')).toThrow('no trae datos');
    // Y al revés: un archivo compartido elegido en «Importar copia» de Ajustes
    expect(() => leerCopia(crearArchivoCompartido({ ...vacio, apuntes: [ap2] }))).toThrow('Importar compartido');
    const md = crearArchivoCompartido({ ...vacio, apuntes: [ap2] });
    expect(() => leerArchivoCompartido(md.replace('"app":"mis-practicas"', '"app":"mis-practicas'))).toThrow('dañados');
    expect(() => leerArchivoCompartido(md.replace(`"formatVersion":${FORMAT_VERSION}`, '"formatVersion":99'))).toThrow('más nueva');
  });

  it('lee archivos de formatos anteriores (los convierte como las copias de seguridad)', () => {
    const md = crearArchivoCompartido({ ...vacio, apuntes: [ap2] }).replace(`"formatVersion":${FORMAT_VERSION}`, '"formatVersion":4').replace(',"repasar":false', '');
    expect(leerArchivoCompartido(md).apuntes[0].repasar).toBe(false);
  });

  it('nombre de archivo sin tildes ni símbolos', () => {
    expect(nombreArchivo('sesion', 'Nutrición parenteral: ¿qué?')).toBe('sesion-nutricion-parenteral-que.md');
    expect(nombreArchivo('apunte', '')).toBe('apunte.md');
  });
});

describe('Importar un archivo compartido', () => {
  const recibido = () => leerArchivoCompartido(crearArchivoCompartido({ rotaciones: [rot], sesiones: [ses], apuntes: [ap1, ap2] }));
  const decisiones = (p) => ({
    rotaciones: new Map(p.rotaciones.map((x) => [x.entrante.id, x.decision])),
    sesiones: new Map(p.sesiones.map((x) => [x.entrante.id, x.decision])),
  });

  it('en un móvil sin nada: crea rotación, sesión y apuntes con las mismas relaciones', async () => {
    const c = recibido();
    const p = proponerImportacion(c, vacio);
    expect(p.rotaciones[0].decision).toBe('nueva');
    expect(p.sesiones[0].decision).toBe('nueva');
    const nuevos = prepararImportacion(c, decisiones(p), vacio);
    await guardarImportacion(nuevos);
    expect(await db.rotaciones.get('r1')).toMatchObject({ nombre: 'Farmacotecnia', tutor: '' });
    expect(await db.eventos.get('e1')).toMatchObject({ titulo: 'Nutrición parenteral', rotacionId: 'r1' });
    expect(await db.aprendizajes.where('sesionId').equals('e1').count()).toBe(2);
    expect(await db.aprendizajes.get('a1')).toMatchObject({ texto: ap1.texto, etiquetas: ['ECOE', 'NUTRICIÓN'], rotacionId: 'r1', repasar: false });
  });

  it('propone juntar con tu rotación (mismo nombre) y con tu sesión del mismo día', async () => {
    const miRot = { ...rot, id: 'mia', nombre: 'farmacotécnia ' };
    const miSes = { ...ses, id: 'mi-sesion', titulo: 'NP (otro título)', rotacionId: 'mia' };
    const actuales = { rotaciones: [miRot], sesiones: [miSes], apuntes: [] };
    const c = recibido();
    const p = proponerImportacion(c, actuales);
    expect(p.rotaciones[0].decision).toBe('mia');
    expect(p.sesiones[0].decision).toBe('mi-sesion'); // la única de ese día
    const nuevos = prepararImportacion(c, decisiones(p), actuales);
    expect(nuevos.rotaciones).toEqual([]);
    expect(nuevos.sesiones).toEqual([]);
    expect(nuevos.apuntes.map((a) => [a.sesionId, a.rotacionId])).toEqual([['mi-sesion', 'mia'], ['mi-sesion', 'mia']]);
  });

  it('si hay varias sesiones ese día elige la del mismo título; si no, propone crearla', () => {
    const otra = { ...ses, id: 'x1', titulo: 'Otra cosa' };
    const misma = { ...ses, id: 'x2', titulo: 'NUTRICION parenteral' };
    expect(proponerImportacion(recibido(), { ...vacio, sesiones: [otra, misma] }).sesiones[0].decision).toBe('x2');
    expect(proponerImportacion(recibido(), { ...vacio, sesiones: [otra, { ...otra, id: 'x3' }] }).sesiones[0].decision).toBe('nueva');
  });

  it('«no asociar» deja los apuntes sin sesión ni rotación', () => {
    const c = recibido();
    const nuevos = prepararImportacion(c, { rotaciones: new Map([['r1', 'ninguna']]), sesiones: new Map([['e1', 'ninguna']]) }, vacio);
    expect(nuevos.rotaciones).toEqual([]);
    expect(nuevos.sesiones).toEqual([]);
    expect(nuevos.apuntes.every((a) => a.sesionId === null && a.rotacionId === null)).toBe(true);
  });

  it('importar dos veces el mismo archivo no duplica nada', async () => {
    const c = recibido();
    await guardarImportacion(prepararImportacion(c, decisiones(proponerImportacion(c, vacio)), vacio));
    const actuales = { rotaciones: await db.rotaciones.toArray(), sesiones: await db.eventos.toArray(), apuntes: await db.aprendizajes.toArray() };
    const p = proponerImportacion(c, actuales);
    expect(p.apuntes.every((a) => a.yaLoTienes)).toBe(true);
    expect(p.rotaciones[0].decision).toBe('r1');
    expect(p.sesiones[0].decision).toBe('e1');
    const otraVez = prepararImportacion(c, decisiones(p), actuales);
    expect(otraVez).toMatchObject({ rotaciones: [], sesiones: [], apuntes: [], saltados: 2 });
    await guardarImportacion(otraVez);
    expect(await db.aprendizajes.count()).toBe(2);
  });

  it('si eliges «crear» algo cuyo id ya existe, se crea con un id nuevo (no pisa lo tuyo)', async () => {
    const c = recibido();
    const actuales = { rotaciones: [rot], sesiones: [], apuntes: [] };
    const nuevos = prepararImportacion(c, { rotaciones: new Map([['r1', 'nueva']]), sesiones: new Map([['e1', 'nueva']]) }, actuales);
    expect(nuevos.rotaciones[0].id).not.toBe('r1');
    expect(nuevos.sesiones[0].rotacionId).toBe(nuevos.rotaciones[0].id);
    expect(nuevos.apuntes[0].rotacionId).toBe(nuevos.rotaciones[0].id);
  });
});
