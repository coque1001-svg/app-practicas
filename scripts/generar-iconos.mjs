// Genera los iconos PNG de la app en public/ sin usar librerías externas.
// Dibujo: fondo verde azulado con una cruz blanca redondeada.
// Uso: npm run iconos
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const COLOR_FONDO = [15, 118, 110]; // #0f766e (verde azulado)
const COLOR_CRUZ = [255, 255, 255];

// Tabla CRC32 que exige el formato PNG
const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloque(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

/**
 * @param {number} tam tamaño en píxeles
 * @param {number} escalaCruz proporción del icono que ocupa la cruz (más pequeña en "maskable")
 */
function crearPng(tam, escalaCruz) {
  const brazoLargo = tam * escalaCruz;
  const brazoAncho = brazoLargo / 3;
  const centro = tam / 2;
  const radio = brazoAncho * 0.18;

  // ¿Está el punto (x,y) dentro de un rectángulo redondeado centrado?
  const dentroRect = (x, y, ancho, alto) => {
    const dx = Math.abs(x - centro) - (ancho / 2 - radio);
    const dy = Math.abs(y - centro) - (alto / 2 - radio);
    if (dx <= 0 && dy <= 0) return true;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) <= radio;
  };

  const filas = [];
  for (let y = 0; y < tam; y++) {
    const fila = Buffer.alloc(1 + tam * 3); // primer byte: filtro 0
    for (let x = 0; x < tam; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const enCruz = dentroRect(px, py, brazoLargo, brazoAncho) || dentroRect(px, py, brazoAncho, brazoLargo);
      const color = enCruz ? COLOR_CRUZ : COLOR_FONDO;
      fila.set(color, 1 + x * 3);
    }
    filas.push(fila);
  }

  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(tam, 0);
  cabecera.writeUInt32BE(tam, 4);
  cabecera[8] = 8; // bits por canal
  cabecera[9] = 2; // color RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque('IHDR', cabecera),
    bloque('IDAT', deflateSync(Buffer.concat(filas), { level: 9 })),
    bloque('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
const iconos = [
  ['public/icon-192-v2.png', 192, 0.6],
  ['public/icon-512-v2.png', 512, 0.6],
  ['public/maskable-512-v2.png', 512, 0.45], // Android recorta los bordes: cruz más pequeña
  ['public/apple-touch-icon-v2.png', 180, 0.6],
];
for (const [ruta, tam, escala] of iconos) {
  writeFileSync(ruta, crearPng(tam, escala));
  console.log('Creado', ruta);
}
