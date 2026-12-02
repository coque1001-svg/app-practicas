// Base de datos local del móvil (IndexedDB) gestionada con Dexie.
// Todo se guarda solo en este dispositivo: no hay servidor.
import Dexie from 'dexie';

export const db = new Dexie('mis-practicas');

// Esquema versión 1. Solo se indexan los campos por los que se busca u ordena.
// Campos de cada tabla (todas llevan además id, createdAt y updatedAt):
//   rotaciones:   nombre, servicio, fechaInicio, fechaFin, tutor, notas, archivada
//   horas:        fecha, horaInicio, horaFin, rotacionId, comentario
//   tareas:       titulo, rotacionId (o null), fechaLimite (o null), estado ('pendiente'|'hecha'), notas
//   aprendizajes: fecha, rotacionId, texto, etiquetas (lista de textos)
db.version(1).stores({
  rotaciones: 'id, fechaInicio',
  horas: 'id, fecha, rotacionId',
  tareas: 'id, rotacionId, estado',
  aprendizajes: 'id, fecha, rotacionId',
});
