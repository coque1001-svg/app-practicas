// Pantalla de Inicio: calendario mensual con rotaciones y festivos, y la lista del día elegido.
import { cabecera, esc } from '../ui/comun.js';
import { hoyISO } from '../export/compartir.js';
import { listarRotaciones } from '../db/rotaciones.js';
import { listarFestivos } from '../db/festivos.js';
import { semanasDelMes, agendaDelDia, coloresRotaciones } from '../db/calendario.js';

const NUM_COLORES = 6; // colores para las rotaciones (ver styles.css: .c0 … .c5)
// Engranaje dibujado (mismo estilo que los iconos de la barra inferior)
const BOTON_AJUSTES = `<a class="btn-icono" href="#/ajustes" aria-label="Ajustes"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></a>`;
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Mes visto y día elegido: se recuerdan al ir a otra pantalla y volver
let estado = null;

const mesDe = (fecha) => ({ anio: Number(fecha.slice(0, 4)), mes: Number(fecha.slice(5, 7)) });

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

  const [rotaciones, festivos] = await Promise.all([listarRotaciones(), listarFestivos()]);
  const colores = coloresRotaciones(rotaciones, NUM_COLORES);
  const claseColor = (r) => (r.tipo === 'troncal' ? 'troncal' : `c${colores.get(r.id) ?? 0}`);

  function pintar() {
    const semanas = semanasDelMes(estado.anio, estado.mes);
    const enElMes = new Map(); // rotaciones que salen este mes (para la leyenda)

    const filas = semanas
      .map((semana) => {
        const celdas = semana
          .map((fecha) => {
            if (!fecha) return '<div class="cal-vacio"></div>';
            const dia = agendaDelDia(fecha, rotaciones, festivos);
            for (const b of dia.bloques) enElMes.set(b.rotacion.id, b.rotacion);
            const franja = (bloques) => (bloques.length ? `<span class="franja ${claseColor(bloques[0].rotacion)}"></span>` : '<span class="franja"></span>');
            const clases = ['cal-dia'];
            if (fecha === hoy) clases.push('hoy');
            if (fecha === estado.seleccion) clases.push('elegido');
            if (dia.festivo) clases.push('festivo');
            if (dia.finDeSemana) clases.push('finde');
            return `<button type="button" class="${clases.join(' ')}" data-fecha="${fecha}" aria-label="${esc(nombreDia(fecha))}">
              <span class="num">${Number(fecha.slice(8))}</span>${franja(dia.troncal)}${franja(dia.rotacion)}
            </button>`;
          })
          .join('');
        return `<div class="cal-semana">${celdas}</div>`;
      })
      .join('');

    const leyenda = [...enElMes.values()]
      .sort((a, b) => (a.tipo === 'troncal' ? -1 : b.tipo === 'troncal' ? 1 : (a.fechaInicio || '').localeCompare(b.fechaInicio || '')))
      .map((r) => `<span class="leyenda-item"><span class="muestra ${claseColor(r)}"></span>${esc(r.nombre)}</span>`)
      .join('');

    contenedor.innerHTML = `
      ${cabecera('Inicio', { derecha: BOTON_AJUSTES })}
      <main>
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
        ${panelDia(agendaDelDia(estado.seleccion, rotaciones, festivos), hoy, claseColor)}
        <a class="btn" href="#/festivos">🎉 Festivos y días sin prácticas</a>
      </main>`;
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

/** Lista de lo que hay el día elegido. */
function panelDia(dia, hoy, claseColor) {
  const elementos = [];
  if (dia.festivo) {
    elementos.push(`<li><a href="#/festivos/${encodeURIComponent(dia.festivo.id)}">
      <span class="hora">Todo el día</span><span>🎉 ${esc(dia.festivo.nombre || 'Sin prácticas')}</span></a></li>`);
  } else if (dia.finDeSemana) {
    elementos.push('<li class="nada">Fin de semana: sin prácticas</li>');
  }
  for (const b of dia.bloques) {
    const horas = b.horaInicio ? `${b.horaInicio}–${b.horaFin}` : 'Sin horario';
    const icono = b.rotacion.tipo === 'troncal' ? '🏛️' : '🏥';
    elementos.push(`<li><a href="#/rotaciones/${encodeURIComponent(b.rotacion.id)}">
      <span class="hora">${horas}</span><span class="muestra ${claseColor(b.rotacion)}"></span><span>${icono} ${esc(b.rotacion.nombre)}</span></a></li>`);
  }
  if (!elementos.length) elementos.push('<li class="nada">Nada este día</li>');

  return `<section class="panel-dia tarjeta">
      <div class="panel-titulo">
        <h2>${esc(nombreDia(dia.fecha))}</h2>
        ${dia.fecha !== hoy ? '<button type="button" class="btn-hoy" data-hoy>Hoy</button>' : ''}
      </div>
      <ul class="agenda">${elementos.join('')}</ul>
    </section>`;
}
