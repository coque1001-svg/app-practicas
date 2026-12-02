// Pantallas de los módulos que llegarán en próximos hitos.
// La base de datos ya tiene sus tablas preparadas.
import { pantallaProximamente } from '../ui/comun.js';

export function vistaHoras(contenedor) {
  contenedor.innerHTML = pantallaProximamente('Horas', '⏱️', 'Aquí registrarás tus jornadas: fecha, hora de entrada y salida, y rotación.');
}

export function vistaTareas(contenedor) {
  contenedor.innerHTML = pantallaProximamente('Tareas', '✅', 'Aquí apuntarás tareas y dudas pendientes, con fecha límite opcional.');
}

export function vistaAprendizajes(contenedor) {
  contenedor.innerHTML = pantallaProximamente('Aprendizajes', '📘', 'Aquí guardarás lo que aprendes cada día, ligado a su rotación y con etiquetas.');
}
