// Punto de arranque de la app
import { iniciarActualizaciones } from './ui/actualizacion.js';
import './styles.css';
import './ui/instalacion.js'; // empieza a escuchar el aviso de instalación de Android cuanto antes
import { iniciarRouter } from './router.js';
import { recogerCompartido } from './ui/compartido.js';
import { crearBarraInferior, marcarActivo, ponerContador } from './ui/barra-inferior.js';
import { listarTareas, contarAvisos } from './db/tareas.js';
import { hoyISO } from './export/compartir.js';
import { vistaRotaciones } from './views/rotaciones.js';
import { vistaTareas } from './views/tareas.js';
import { vistaApuntes } from './views/apuntes.js';
import { vistaAjustes } from './views/ajustes.js';
import { vistaFestivos } from './views/festivos.js';
import { vistaInicio } from './views/inicio.js';
import { vistaSesiones } from './views/sesiones.js';
import { protegerAlAbrir } from './ui/proteger-datos.js';
import { vistaImportarCompartido } from './views/importar-compartido.js';
import { vistaExportarClaude } from './views/exportar-claude.js';

const app = document.querySelector('#app');
const contenido = document.createElement('div');
const barra = crearBarraInferior();
app.append(contenido, barra);

const rutas = {
  inicio: vistaInicio,
  rotaciones: vistaRotaciones,
  tareas: vistaTareas,
  apuntes: vistaApuntes,
  ajustes: vistaAjustes,
  festivos: vistaFestivos,
  sesiones: vistaSesiones,
  'exportar-claude': vistaExportarClaude,
  importar: vistaImportarCompartido,
};

recogerCompartido(); // si se abrió desde «Compartir» (Android), va a un apunte nuevo con ese texto
// Contador de la pestaña Tareas: tareas vencidas, de hoy o que avisan pronto según su prioridad
async function actualizarContadorTareas() {
  ponerContador(barra, 'tareas', contarAvisos(await listarTareas(), hoyISO()));
}
window.addEventListener('tareas-cambiadas', actualizarContadorTareas);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') actualizarContadorTareas(); // p. ej. al volver al día siguiente
});

iniciarRouter(contenido, rutas, (modulo) => {
  marcarActivo(barra, modulo);
  actualizarContadorTareas();
});

// Pide al navegador que no borre los datos (en silencio; si no lo concede, el Inicio ofrece un botón)
protegerAlAbrir();

// Service worker: la app funciona sin conexión tras la primera carga, y avisa cuando hay versión nueva
iniciarActualizaciones();
