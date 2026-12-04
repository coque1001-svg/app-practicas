// Pantalla de Inicio: calendario mensual con rotaciones, festivos y sesiones, y la lista del día elegido.
import { cabecera, esc } from '../ui/comun.js';
import { hoyISO } from '../export/compartir.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarFestivos } from '../db/festivos.js';
import { listarSesiones } from '../db/sesiones.js';
import { semanasDelMes, agendaDelDia, coloresRotaciones } from '../db/calendario.js';
import { recordatorioCopia, ultimaCopia, hayDatos } from '../export/recordatorio.js';
import { listarTareas, avisoTarea, ordenarPendientes } from '../db/tareas.js';
import { listaTareasHTML, activarCasillas } from './tareas.js';

/** Aviso discreto en el Inicio si toca hacer copia de seguridad. */
function avisoCopia(recordatorio) {
  if (!recordatorio) return '';
  const cuando = recordatorio.dias === null ? 'Aún no has hecho ninguna copia de seguridad.' : `Hace ${recordatorio.dias} días de tu última copia de seguridad.`;
  return `<a class="aviso aviso-copia" href="#/ajustes">💾 ${cuando} <strong>Hacer copia ahora →</strong></a>`;
}

/** Aviso en el Inicio con las tareas que necesitan atención (según su prioridad y fecha límite). */
function avisoTareas(tareas, hoy) {
  const cuenta = { vencida: 0, hoy: 0, pronto: 0 };
  for (const t of tareas) {
    const a = avisoTarea(t, hoy);
    if (a) cuenta[a]++;
  }
  const total = cuenta.vencida + cuenta.hoy + cuenta.pronto;
  if (!total) return '';
  const partes = [
    cuenta.vencida && `<strong>${cuenta.vencida} vencida${cuenta.vencida === 1 ? '' : 's'}</strong>`,
    cuenta.hoy && `${cuenta.hoy} para hoy`,
    cuenta.pronto && `${cuenta.pronto} para los próximos días`,
  ].filter(Boolean);
  return `<a class="aviso aviso-tareas${cuenta.vencida ? ' urgente' : ''}" href="#/tareas">⏰ ${total === 1 ? 'Tienes 1 tarea' : `Tienes ${total} tareas`} que necesitan atención: ${partes.join(' · ')}. <strong>Ver tareas →</strong></a>`;
}

const NUM_COLORES = 6; // colores para las rotaciones (ver styles.css: .c0 … .c5)
// Engranaje dibujado (mismo estilo que los iconos de la barra inferior)
const BOTON_AJUSTES = `<a class="btn-icono" href="#/ajustes" aria-label="Ajustes"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></a>`;
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Mes visto y día elegido: se recuerdan al ir a otra pantalla y volver
let estado = null;

const mesDe = (fecha) => ({ anio: Number(fecha.slice(0, 4)), mes: Number(fecha.slice(5, 7)) });

/** Deja elegido un día (p. ej. al guardar una sesión, para volver a él). */
export function elegirDia(fecha) {
  if (fecha) estado = { ...mesDe(fecha), seleccion: fecha };
}

function nombreMes({ anio, mes }) {
  const t = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(anio, mes - 1, 1)));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function nombreDia(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  const t = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d)));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export async function vistaInicio(contenedor) {
  const hoy = hoyISO();
  if (!estado) estado = { ...mesDe(hoy), seleccion: hoy };

  const [rotaciones, festivos, sesiones, conDatos, tareas] = await Promise.all([
    listarRotaciones(), listarFestivos(), listarSesiones(), hayDatos(), listarTareas(),
  ]);
  // Tareas por fecha límite (para la marca del calendario y la lista del día)
  const tareasPorDia = new Map();
  for (const t of tareas) {
    if (!t.fechaLimite) continue;
    if (!tareasPorDia.has(t.fechaLimite)) tareasPorDia.set(t.fechaLimite, []);
    tareasPorDia.get(t.fechaLimite).push(t);
  }
  const recordatorio = recordatorioCopia(ultimaCopia(), new Date(), conDatos);
  const colores = coloresRotaciones(rotaciones, NUM_COLORES);
  const claseColor = (r) => (r.tipo === 'troncal' ? 'troncal' : `c${colores.get(r.id) ?? 0}`);
  // Una franja por fila (troncal / rotaciones). Si ese día coinciden varias rotaciones
  // (p. ej. una optativa a la vez que otra rotación), la franja se reparte: un trozo de color por cada una.
  const franja = (bloques) => {
    const unicas = [...new Map(bloques.map((b) => [b.rotacion.id, b.rotacion])).values()];
    return `<span class="franja">${unicas.map((r) => `<i class="${claseColor(r)}"></i>`).join('')}</span>`;
  };

  function casilla(fecha, enElMes) {
    if (!fecha) return '<div class="cal-vacio"></div>';
    const dia = agendaDelDia(fecha, rotaciones, festivos, sesiones);
    for (const b of dia.bloques) enElMes.set(b.rotacion.id, b.rotacion);
    const clases = ['cal-dia'];
    if (fecha === hoy) clases.push('hoy');
    if (fecha === estado.seleccion) clases.push('elegido');
    if (dia.festivo) clases.push('festivo');
    if (dia.finDeSemana) clases.push('finde');
    const n = dia.sesiones.length;
    const marca = n ? `<span class="marca-sesion" aria-hidden="true">${n}</span>` : '';
    const nt = (tareasPorDia.get(fecha) ?? []).filter((t) => t.estado !== 'hecha').length;
    const marcaTarea = nt ? '<span class="marca-tarea" aria-hidden="true"></span>' : '';
    const etiqueta = nombreDia(fecha) + (n ? `, ${n} ${n === 1 ? 'sesión' : 'sesiones'} de formación` : '') + (nt ? `, ${nt} ${nt === 1 ? 'tarea' : 'tareas'} con fecha límite` : '');
    return `<button type="button" class="${clases.join(' ')}" data-fecha="${fecha}" aria-label="${esc(etiqueta)}">
        <span class="num">${Number(fecha.slice(8))}</span>${marcaTarea}${marca}${franja(dia.troncal)}${franja(dia.rotacion)}
      </button>`;
  }

  function pintar() {
    const enElMes = new Map(); // rotaciones que salen este mes (para la leyenda)
    const filas = semanasDelMes(estado.anio, estado.mes)
      .map((semana) => `<div class="cal-semana">${semana.map((f) => casilla(f, enElMes)).join('')}</div>`)
      .join('');

    const leyenda = [...enElMes.values()]
      .sort((a, b) => (a.tipo === 'troncal' ? -1 : b.tipo === 'troncal' ? 1 : (a.fechaInicio || '').localeCompare(b.fechaInicio || '')))
      .map((r) => `<span class="leyenda-item"><span class="muestra ${claseColor(r)}"></span>${esc(r.nombre)}</span>`)
      .join('');

    contenedor.innerHTML = `
      ${cabecera('Inicio', { derecha: BOTON_AJUSTES })}
      <main>
        ${avisoTareas(tareas, hoy)}
        ${avisoCopia(recordatorio)}
        <section class="calendario">
          <div class="cal-nav">
            <button type="button" class="btn-icono" data-mover="-1" aria-label="Mes anterior">‹</button>
            <h2>${nombreMes(estado)}</h2>
            <button type="button" class="btn-icono" data-mover="1" aria-label="Mes siguiente">›</button>
          </div>
          <div class="cal-semana cal-cabecera">${DIAS.map((d) => `<span>${d}</span>`).join('')}</div>
          ${filas}
          ${leyenda ? `<div class="leyenda">${leyenda}</div>` : ''}
        </section>
        ${panelDia(agendaDelDia(estado.seleccion, rotaciones, festivos, sesiones), hoy, claseColor, rotaciones, tareasPorDia.get(estado.seleccion) ?? [])}
        <a class="btn" href="#/festivos">🎉 Festivos y días sin prácticas</a>
      </main>`;
    // Al marcar una tarea en la lista del día, se recarga el Inicio (cambian la marca y el aviso).
    // Se engancha al panel del día, que es nuevo cada vez que se pinta (no se acumulan escuchas).
    activarCasillas(contenedor.querySelector('.panel-dia'), () => setTimeout(() => vistaInicio(contenedor), 350));
  }

  contenedor.onclick = (e) => {
    const dia = e.target.closest('[data-fecha]');
    if (dia) {
      estado.seleccion = dia.dataset.fecha;
      pintar();
      contenedor.querySelector('.panel-dia')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    const mover = e.target.closest('[data-mover]');
    if (mover) {
      const f = new Date(Date.UTC(estado.anio, estado.mes - 1 + Number(mover.dataset.mover), 1));
      estado.anio = f.getUTCFullYear();
      estado.mes = f.getUTCMonth() + 1;
      pintar();
      return;
    }
    if (e.target.closest('[data-hoy]')) {
      estado = { ...mesDe(hoy), seleccion: hoy };
      pintar();
    }
  };

  pintar();
}

/** Lista de lo que hay el día elegido: rotaciones y sesiones, ordenadas por hora. */
function panelDia(dia, hoy, claseColor, rotaciones, tareasDelDia) {
  const elementos = []; // { orden: hora para ordenar, html }
  if (dia.festivo) {
    elementos.push({
      orden: '',
      html: `<li><a href="#/festivos/${encodeURIComponent(dia.festivo.id)}">
        <span class="hora">Todo el día</span><span>🎉 ${esc(dia.festivo.nombre || 'Sin prácticas')}</span></a></li>`,
    });
  } else if (dia.finDeSemana) {
    elementos.push({ orden: '', html: '<li class="nada">Fin de semana: sin prácticas</li>' });
  }

  for (const b of dia.bloques) {
    const horas = b.horaInicio ? `${b.horaInicio}–${b.horaFin}` : 'Sin horario';
    const icono = b.rotacion.tipo === 'troncal' ? '🏛️' : '🏥';
    elementos.push({
      orden: b.horaInicio || '99',
      html: `<li><a href="#/rotaciones/${encodeURIComponent(b.rotacion.id)}">
        <span class="hora">${horas}</span><span class="muestra ${claseColor(b.rotacion)}"></span>
        <span>${icono} ${esc(b.rotacion.nombre)}</span></a></li>`,
    });
  }

  const nombreRotacion = (id) => rotaciones.find((r) => r.id === id)?.nombre;
  for (const s of dia.sesiones) {
    const horas = s.horaInicio ? (s.horaFin ? `${s.horaInicio}–${s.horaFin}` : s.horaInicio) : 'Sin hora';
    const detalle = [s.lugar, nombreRotacion(s.rotacionId)].filter(Boolean).map(esc).join(' · ');
    elementos.push({
      orden: s.horaInicio || '99',
      html: `<li class="es-sesion"><a href="#/sesiones/${encodeURIComponent(s.id)}">
        <span class="hora">${horas}</span><span class="muestra sesion"></span>
        <span>🎓 <strong>${esc(s.titulo)}</strong>${detalle ? `<br><small>${detalle}</small>` : ''}</span></a></li>`,
    });
  }

  // Por hora; lo que no tiene hora, al final; a igual hora, se respeta el orden de arriba
  const lista = elementos.map((e, i) => ({ ...e, i })).sort((a, b) => a.orden.localeCompare(b.orden) || a.i - b.i);
  const html = lista.length ? lista.map((e) => e.html).join('') : '<li class="nada">Nada este día</li>';

  return `<section class="panel-dia tarjeta">
      <div class="panel-titulo">
        <h2>${esc(nombreDia(dia.fecha))}</h2>
        ${dia.fecha !== hoy ? '<button type="button" class="btn-hoy" data-hoy>Hoy</button>' : ''}
      </div>
      <ul class="agenda">${html}</ul>
      ${
        tareasDelDia.length
          ? `<h3 class="tareas-dia">✅ Tareas con fecha límite este día</h3>
             ${listaTareasHTML([...ordenarPendientes(tareasDelDia.filter((t) => t.estado !== 'hecha'), hoy), ...tareasDelDia.filter((t) => t.estado === 'hecha')], { hoy })}`
          : ''
      }
      <a class="btn btn-sesion" href="#/sesiones/nueva/${dia.fecha}">🎓 Añadir sesión de formación</a>
      <a class="btn btn-tarea" href="#/tareas/nueva/fecha/${dia.fecha}">✅ Añadir tarea para este día</a>
    </section>`;
}
