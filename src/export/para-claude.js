// "Exportar para Claude": convierte rotaciones, sesiones y apuntes en un texto Markdown
// ordenado (rotación → sesiones → apuntes) para pegarlo en un chat junto con la guía de prácticas.
// Se genera al momento; no se guarda nada. Funciones puras (sin base de datos), probadas con tests.
import { fechaLegible, TIPOS_ROTACION, PRIORIDADES } from '../db/modelo.js';

const porFechaHora = (a, b) =>
  (a.fecha || '').localeCompare(b.fecha || '') || (a.horaInicio || '').localeCompare(b.horaInicio || '');
const porFechaCreacion = (a, b) =>
  (a.fecha || '').localeCompare(b.fecha || '') || (a.createdAt || '').localeCompare(b.createdAt || '');

/** Evita que un texto del usuario rompa la estructura (una línea que empieza por "#" sería un título). */
function textoSeguro(t) {
  return String(t ?? '')
    .trim()
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((linea) => linea.replace(/^(\s*)#/, '$1\\#'))
    .join('\n');
}
const cuenta = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
const enLinea = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

function horasDe(s) {
  if (s.horaInicio && s.horaFin) return `${s.horaInicio}–${s.horaFin}`;
  return s.horaInicio || '';
}

function periodoDe(r) {
  if (r.fechaInicio && r.fechaFin) return `${fechaLegible(r.fechaInicio)} – ${fechaLegible(r.fechaFin)}`;
  if (r.fechaInicio) return `desde ${fechaLegible(r.fechaInicio)}`;
  if (r.fechaFin) return `hasta ${fechaLegible(r.fechaFin)}`;
  return '';
}

/**
 * Elige qué entra en la exportación.
 *   rotacionIds:      rotaciones elegidas (null = todas)
 *   incluirGenerales: sesiones sin rotación y apuntes sin clasificar
 * Un apunte entra si es de una rotación elegida, de una sesión que entra, o (si incluirGenerales) no tiene ninguna.
 */
export function seleccionar({ rotaciones, sesiones, apuntes, tareas = [] }, { rotacionIds = null, incluirGenerales = true } = {}) {
  const rotElegidas = rotaciones.filter((r) => !rotacionIds || rotacionIds.includes(r.id));
  const idsRot = new Set(rotElegidas.map((r) => r.id));
  const sesElegidas = sesiones.filter((s) => (s.rotacionId && idsRot.has(s.rotacionId)) || (!s.rotacionId && incluirGenerales));
  const idsSes = new Set(sesElegidas.map((s) => s.id));
  const apElegidos = apuntes.filter(
    (a) =>
      (a.rotacionId && idsRot.has(a.rotacionId)) ||
      (a.sesionId && idsSes.has(a.sesionId)) ||
      (!a.rotacionId && !a.sesionId && incluirGenerales),
  );
  // Tareas: solo pendientes, con el mismo criterio que los apuntes
  const taElegidas = tareas.filter(
    (t) =>
      t.estado !== 'hecha' &&
      ((t.rotacionId && idsRot.has(t.rotacionId)) ||
        (t.sesionId && idsSes.has(t.sesionId)) ||
        (!t.rotacionId && !t.sesionId && incluirGenerales)),
  );
  return { rotaciones: rotElegidas, sesiones: sesElegidas, apuntes: apElegidos, tareas: taElegidas };
}

/**
 * Genera el Markdown.
 *   incluirTutor:   añade el nombre del tutor/a (por defecto no: es un dato personal de otra persona)
 *   soloConApuntes: omite sesiones y rotaciones sin ningún apunte (para "Exportar estos apuntes")
 *   fecha:          fecha de la exportación (Date)
 */
export function generarMarkdown(
  { rotaciones = [], sesiones = [], apuntes = [], tareas = [] },
  { incluirTutor = false, soloConApuntes = false, fecha = new Date(), descripcion = '' } = {},
) {
  const rotPorId = new Map(rotaciones.map((r) => [r.id, r]));
  const sesPorId = new Map(sesiones.map((s) => [s.id, s]));

  // Dónde va cada apunte: bajo su sesión (si está en la exportación), si no bajo su rotación, si no "sin clasificar"
  const deSesion = new Map();
  const deRotacion = new Map();
  const sueltos = [];
  for (const a of [...apuntes].sort(porFechaCreacion)) {
    if (a.sesionId && sesPorId.has(a.sesionId)) {
      if (!deSesion.has(a.sesionId)) deSesion.set(a.sesionId, []);
      deSesion.get(a.sesionId).push(a);
    } else if (a.rotacionId && rotPorId.has(a.rotacionId)) {
      if (!deRotacion.has(a.rotacionId)) deRotacion.set(a.rotacionId, []);
      deRotacion.get(a.rotacionId).push(a);
    } else {
      sueltos.push(a);
    }
  }

  // Relaciones explícitas en cada apunte (por si el texto se lee por partes)
  const lineaApunte = (a) => {
    const partes = [`Fecha: ${fechaLegible(a.fecha)}`];
    const s = a.sesionId && sesPorId.get(a.sesionId);
    const r = a.rotacionId && rotPorId.get(a.rotacionId);
    if (s) partes.push(`Sesión: ${enLinea(s.titulo)}`);
    if (r) partes.push(`Rotación: ${enLinea(r.nombre)}`);
    if (!s && !r) partes.push('Sin clasificar');
    if (a.etiquetas?.length) partes.push(`Etiquetas: ${a.etiquetas.map(enLinea).join(', ')}`);
    return partes.join(' · ');
  };
  const bloqueApunte = (a, nivel) =>
    [`${'#'.repeat(nivel)} Apunte: ${enLinea(a.titulo) || 'Sin título'}${a.repasar ? ' ⭐' : ''}`, lineaApunte(a), '', a.texto ? textoSeguro(a.texto) : '_(sin texto)_', ''].join('\n');

  const bloqueSesion = (s, nivel) => {
    const lista = deSesion.get(s.id) ?? [];
    if (soloConApuntes && !lista.length) return '';
    const datos = [`Fecha: ${fechaLegible(s.fecha)}${horasDe(s) ? `, ${horasDe(s)}` : ''}`];
    if (s.lugar) datos.push(`Lugar: ${enLinea(s.lugar)}`);
    const r = s.rotacionId && rotPorId.get(s.rotacionId);
    if (r) datos.push(`Rotación: ${enLinea(r.nombre)}`);
    const out = [`${'#'.repeat(nivel)} Sesión de formación: ${enLinea(s.titulo)}`, datos.join(' · ')];
    if (s.notas) out.push('', `Notas de la sesión: ${textoSeguro(s.notas)}`);
    out.push('');
    for (const a of lista) out.push(bloqueApunte(a, nivel + 1));
    return out.join('\n');
  };

  const secciones = [];
  let nSesiones = 0;

  // 1) Rotaciones, por fecha de inicio
  const rotOrdenadas = [...rotaciones].sort((a, b) => (a.fechaInicio || '9').localeCompare(b.fechaInicio || '9'));
  for (const r of rotOrdenadas) {
    const sesDeRot = sesiones.filter((s) => s.rotacionId === r.id).sort(porFechaHora);
    const bloquesSes = sesDeRot.map((s) => bloqueSesion(s, 3)).filter(Boolean);
    const apDeRot = deRotacion.get(r.id) ?? [];
    if (soloConApuntes && !bloquesSes.length && !apDeRot.length) continue;
    nSesiones += bloquesSes.length;

    const out = [`## Rotación: ${enLinea(r.nombre)}`];
    const datos = [`Tipo: ${TIPOS_ROTACION[r.tipo] ?? TIPOS_ROTACION.rotacion}`];
    if (r.servicio) datos.push(`Servicio: ${enLinea(r.servicio)}`);
    if (periodoDe(r)) datos.push(`Periodo: ${periodoDe(r)}`);
    out.push(datos.join(' · '));
    if (r.horarios?.length) {
      out.push(`Horario (lunes a viernes): ${r.horarios.map((t) => `${fechaLegible(t.desde)}–${fechaLegible(t.hasta)} de ${t.horaInicio} a ${t.horaFin}`).join('; ')}`);
    }
    if (incluirTutor && r.tutor) out.push(`Tutor/a: ${enLinea(r.tutor)}`);
    if (r.notas) out.push('', `Notas de la rotación: ${textoSeguro(r.notas)}`);
    out.push('');
    out.push(...bloquesSes);
    if (apDeRot.length) {
      out.push('### Apuntes de la rotación (sin sesión concreta)', '');
      for (const a of apDeRot) out.push(bloqueApunte(a, 4));
    }
    secciones.push(out.join('\n'));
  }

  // 2) Sesiones sin rotación (o cuya rotación no está en la exportación)
  const generales = sesiones.filter((s) => !s.rotacionId || !rotPorId.has(s.rotacionId)).sort(porFechaHora);
  const bloquesGen = generales.map((s) => bloqueSesion(s, 3)).filter(Boolean);
  if (bloquesGen.length) {
    nSesiones += bloquesGen.length;
    secciones.push(['## Sesiones de formación generales (sin rotación)', '', ...bloquesGen].join('\n'));
  }

  // 3) Apuntes sin clasificar
  if (sueltos.length) {
    secciones.push(['## Apuntes sin clasificar', '', ...sueltos.map((a) => bloqueApunte(a, 3))].join('\n'));
  }

  // 4) Tareas pendientes (solo si se pasan): por fecha límite, sin fecha al final
  const pendientes = tareas
    .filter((t) => t.estado !== 'hecha')
    .sort((a, b) => (a.fechaLimite || '9999').localeCompare(b.fechaLimite || '9999'));
  if (pendientes.length) {
    const lineas = pendientes.map((t) => {
      const datos = [`Prioridad: ${PRIORIDADES[t.prioridad] ?? PRIORIDADES.normal}`];
      if (t.fechaLimite) datos.push(`Fecha límite: ${fechaLegible(t.fechaLimite)}`);
      const s = t.sesionId && sesPorId.get(t.sesionId);
      const r = t.rotacionId && rotPorId.get(t.rotacionId);
      if (s) datos.push(`Sesión: ${enLinea(s.titulo)}`);
      if (r) datos.push(`Rotación: ${enLinea(r.nombre)}`);
      const notas = t.notas ? `\n  Notas: ${enLinea(t.notas)}` : '';
      return `- [ ] **${enLinea(t.titulo)}** — ${datos.join(' · ')}${notas}`;
    });
    secciones.push(['## Tareas pendientes', '', ...lineas, ''].join('\n'));
  }

  const nRot = secciones.filter((s) => s.startsWith('## Rotación:')).length;
  const cabecera = [
    `# Mis prácticas — exportado el ${fechaLegible(isoLocal(fecha))}`,
    '',
    '> Texto generado por la app «Mis Prácticas». Está organizado por rotación → sesiones de formación → apuntes.',
    '> Cada apunte indica su fecha y a qué sesión y rotación pertenece (y sus etiquetas, si tiene).',
    ...(apuntes.some((a) => a.repasar) ? ['> ⭐ junto al título = apunte marcado como importante para repasar.'] : []),
    ...(descripcion ? [`> Contenido: ${enLinea(descripcion)}.`] : []),
    '',
    `Resumen: ${cuenta(nRot, 'rotación', 'rotaciones')} · ${cuenta(nSesiones, 'sesión de formación', 'sesiones de formación')} · ${cuenta(apuntes.length, 'apunte', 'apuntes')}${pendientes.length ? ` · ${pendientes.length} ${pendientes.length === 1 ? 'tarea pendiente' : 'tareas pendientes'}` : ''}.`,
    '',
  ].join('\n');

  return `${[cabecera, ...secciones].join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Date → "AAAA-MM-DD" con la hora local. */
function isoLocal(d) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}
