// Punto de arranque de la app
import { iniciarActualizaciones } from './ui/actualizacion.js';
import './styles.css';
import './ui/instalacion.js'; // empieza a escuchar el aviso de instalación de Android cuanto antes
import { iniciarRouter } from './router.js';
import { recogerCompartido } from './ui/compartido.js';
import { crearBarraInferior, marcarActivo } from './ui/barra-inferior.js';
import { vistaRotaciones } from './views/rotaciones.js';
import { vistaHoras } from './views/proximamente.js';
import { vistaTareas } from './views/tareas.js';
import { vistaApuntes } from './views/apuntes.js';
import { vistaAjustes } from './views/ajustes.js';
import { vistaFestivos } from './views/festivos.js';
import { vistaInicio } from './views/inicio.js';
import { vistaSesiones } from './views/sesiones.js';
import { vistaExportarClaude } from './views/exportar-claude.js';

const app = document.querySelector('#app');
const contenido = document.createElement('div');
const barra = crearBarraInferior();
app.append(contenido, barra);

const rutas = {
  inicio: vistaInicio,
  rotaciones: vistaRotaciones,
  horas: vistaHoras,
  tareas: vistaTareas,
  apuntes: vistaApuntes,
  ajustes: vistaAjustes,
  festivos: vistaFestivos,
  sesiones: vistaSesiones,
  'exportar-claude': vistaExportarClaude,
};

recogerCompartido(); // si se abrió desde «Compartir» (Android), va a un apunte nuevo con ese texto
iniciarRouter(contenido, rutas, (modulo) => marcarActivo(barra, modulo));

// Service worker: la app funciona sin conexión tras la primera carga, y avisa cuando hay versión nueva
iniciarActualizaciones();
