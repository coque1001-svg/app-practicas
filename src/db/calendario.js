// Lógica del calendario: qué hay cada día (sin pantallas, para poder probarla).
// Las fechas son textos "AAAA-MM-DD" en hora local.
import { festivoDe } from './festivos.js';

/** Día de la semana de una fecha: 1 = lunes … 7 = domingo. */
export function diaSemana(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay() || 7;
}

export const esFinDeSemana = (fecha) => diaSemana(fecha) >= 6;

const dos = (n) => String(n).padStart(2, '0');

/**
 * Las casillas de un mes en semanas de lunes a domingo.
 * Devuelve una lista de semanas; cada semana, 7 fechas (o null si son de otro mes).
 */
export function semanasDelMes(anio, mes) {
  const total = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const huecosInicio = diaSemana(`${anio}-${dos(mes)}-01`) - 1;
  const casillas = Array(huecosInicio).fill(null);
  for (let d = 1; d <= total; d++) casillas.push(`${anio}-${dos(mes)}-${dos(d)}`);
  while (casillas.length % 7) casillas.push(null);
  const semanas = [];
  for (let i = 0; i < casillas.length; i += 7) semanas.push(casillas.slice(i, i + 7));
  return semanas;
}

/**
 * Qué parte de una rotación cae en una fecha (día laborable):
 * - si tiene horarios, el tramo que incluye ese día (con sus horas);
 * - si no tiene horarios, basta con que el día esté dentro de sus fechas (sin horas).
 * Devuelve { horaInicio, horaFin } o null.
 */
export function horarioEnFecha(rotacion, fecha) {
  if (rotacion.archivada) return null;
  if (rotacion.horarios?.length) {
    const t = rotacion.horarios.find((h) => h.desde <= fecha && fecha <= h.hasta);
    return t ? { horaInicio: t.horaInicio, horaFin: t.horaFin } : null;
  }
  const { fechaInicio: ini, fechaFin: fin } = rotacion;
  if (!ini && !fin) return null;
  if ((ini && fecha < ini) || (fin && fecha > fin)) return null;
  return { horaInicio: '', horaFin: '' };
}

/**
 * Todo lo de un día:
 * { fecha, finDeSemana, festivo, troncal: [...], rotacion: [...], bloques: [...ordenados por hora], sesiones: [...] }
 * Los fines de semana y los festivos no tienen bloques de rotación (las sesiones sí se muestran).
 */
export function agendaDelDia(fecha, rotaciones, festivos, sesiones = []) {
  const finDeSemana = esFinDeSemana(fecha);
  const festivo = festivoDe(fecha, festivos);
  const bloques = [];
  if (!finDeSemana && !festivo) {
    for (const r of rotaciones) {
      const h = horarioEnFecha(r, fecha);
      if (h) bloques.push({ rotacion: r, ...h });
    }
    bloques.sort((a, b) => (a.horaInicio || '99').localeCompare(b.horaInicio || '99') || a.rotacion.nombre.localeCompare(b.rotacion.nombre));
  }
  return {
    fecha,
    finDeSemana,
    festivo,
    bloques,
    troncal: bloques.filter((b) => b.rotacion.tipo === 'troncal'),
    rotacion: bloques.filter((b) => b.rotacion.tipo !== 'troncal'),
    sesiones: sesiones
      .filter((s) => s.fecha === fecha)
      .sort((a, b) => (a.horaInicio || '99').localeCompare(b.horaInicio || '99') || a.titulo.localeCompare(b.titulo)),
  };
}

/**
 * Asigna un color a cada rotación (no troncal), por orden de fecha de inicio,
 * para que rotaciones seguidas siempre tengan colores distintos.
 * Devuelve un Map id → número de color (0…n-1).
 */
export function coloresRotaciones(rotaciones, numColores) {
  const ordenadas = rotaciones
    .filter((r) => r.tipo !== 'troncal')
    .sort((a, b) => (a.fechaInicio || '').localeCompare(b.fechaInicio || '') || a.id.localeCompare(b.id));
  return new Map(ordenadas.map((r, i) => [r.id, i % numColores]));
}

/** Número de colores para las rotaciones (ver styles.css: .c0 … .c5). */
export const NUM_COLORES = 6;

/** Clase CSS del color de una rotación (el mismo que en el calendario). */
export function claseColorRotacion(r, colores) {
  return r.tipo === 'troncal' ? 'troncal' : `c${colores.get(r.id) ?? 0}`;
}

const diasEntre = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/**
 * En qué momento está una rotación respecto a hoy:
 *   'en-curso' · 'proxima' · 'terminada' · 'sin-fechas'
 * Con solo fecha de inicio, está en curso desde ese día; con solo fecha de fin, hasta ese día.
 */
export function estadoRotacion(r, hoy) {
  const { fechaInicio: ini, fechaFin: fin } = r;
  if (!ini && !fin) return 'sin-fechas';
  if (ini && hoy < ini) return 'proxima';
  if (fin && hoy > fin) return 'terminada';
  return 'en-curso';
}

/**
 * Progreso de una rotación en días naturales (incluye el primer y el último día).
 * Devuelve { dia, total, quedan, faltan } o null si no tiene las dos fechas:
 *   dia/total: día actual de la rotación (0 si no ha empezado; total si ya terminó)
 *   quedan: días que faltan para terminar (desde mañana) · faltan: días hasta que empiece
 */
export function progresoRotacion(r, hoy) {
  const { fechaInicio: ini, fechaFin: fin } = r;
  if (!ini || !fin || fin < ini) return null;
  const total = diasEntre(ini, fin) + 1;
  if (hoy < ini) return { dia: 0, total, quedan: total, faltan: diasEntre(hoy, ini) };
  if (hoy > fin) return { dia: total, total, quedan: 0, faltan: 0 };
  const dia = diasEntre(ini, hoy) + 1;
  return { dia, total, quedan: total - dia, faltan: 0 };
}

/**
 * Orden de la lista de rotaciones: en curso (la que acaba antes, primero), próximas (la más cercana
 * primero), sin fechas y terminadas (la más reciente primero).
 */
export function ordenarRotaciones(rotaciones, hoy) {
  const peso = { 'en-curso': 0, proxima: 1, 'sin-fechas': 2, terminada: 3 };
  return [...rotaciones].sort((a, b) => {
    const ea = estadoRotacion(a, hoy), eb = estadoRotacion(b, hoy);
    if (ea !== eb) return peso[ea] - peso[eb];
    if (ea === 'en-curso') return (a.fechaFin || '9999').localeCompare(b.fechaFin || '9999') || a.nombre.localeCompare(b.nombre);
    if (ea === 'proxima') return (a.fechaInicio || '').localeCompare(b.fechaInicio || '') || a.nombre.localeCompare(b.nombre);
    if (ea === 'terminada') return (b.fechaFin || '').localeCompare(a.fechaFin || '') || a.nombre.localeCompare(b.nombre);
    return a.nombre.localeCompare(b.nombre);
  });
}
