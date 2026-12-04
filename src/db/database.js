// Base de datos local del móvil (IndexedDB) gestionada con Dexie.
// Todo se guarda solo en este dispositivo: no hay servidor.
//
// REGLA: nunca modificar una versión ya publicada. Para cambiar algo,
// añadir una versión nueva con su migración (.upgrade) y su test.
import Dexie from 'dexie';
import { rotacionAFormato2, apunteAFormato3, tareaAFormato4, apunteAFormato5 } from './modelo.js';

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

// Versión 2:
//   rotaciones: + tipo ('troncal'|'rotacion'), + horarios (lista de tramos
//               { desde, hasta, horaInicio, horaFin }; siempre de lunes a viernes)
//   festivos:   tabla nueva: desde, hasta, nombre (un día suelto tiene desde = hasta)
//   eventos:    tabla nueva (sesiones de formación): titulo, fecha, horaInicio, horaFin,
//               lugar, rotacionId (o null), notas
// Las rotaciones que ya existían pasan a tipo 'rotacion' sin horario; nada más cambia.
db.version(2)
  .stores({
    festivos: 'id, desde',
    eventos: 'id, fecha, rotacionId',
  })
  .upgrade((tx) =>
    tx.table('rotaciones').toCollection().modify((r) => {
      rotacionAFormato2(r);
    }),
  );

// Versión 3: "Apuntes" (en pantalla; la tabla sigue llamándose aprendizajes para no mover datos).
//   aprendizajes: + titulo, + sesionId (o null; índice nuevo para ver los apuntes de una sesión).
//                 rotacionId pasa a ser opcional (null = sin rotación).
// Los registros que ya existían ganan titulo '' y sesionId null; nada más cambia.
db.version(3)
  .stores({
    aprendizajes: 'id, fecha, rotacionId, sesionId',
  })
  .upgrade((tx) =>
    tx.table('aprendizajes').toCollection().modify((a) => {
      apunteAFormato3(a);
    }),
  );

// Versión 4: Tareas.
//   tareas: + sesionId (o null; índice nuevo para ver las tareas de una sesión),
//           + prioridad ('alta'|'normal'|'baja'). rotacionId y fechaLimite siguen siendo opcionales.
// Las tareas que ya existían ganan sesionId null y prioridad 'normal'; nada más cambia.
db.version(4)
  .stores({
    tareas: 'id, rotacionId, estado, sesionId',
  })
  .upgrade((tx) =>
    tx.table('tareas').toCollection().modify((t) => {
      tareaAFormato4(t);
    }),
  );

// Versión 5: etiquetas y ⭐ en los apuntes.
//   aprendizajes: + repasar (true/false, la ⭐). etiquetas (lista de textos) ya existía.
// Sin índices nuevos: se filtra en memoria (son pocos apuntes).
// Los apuntes que ya existían ganan repasar false; nada más cambia.
db.version(5)
  .stores({})
  .upgrade((tx) =>
    tx.table('aprendizajes').toCollection().modify((a) => {
      apunteAFormato5(a);
    }),
  );

// Versión 6: se elimina la tabla «horas». El módulo Horas nunca llegó a usarse (solo era
// una pantalla «Próximamente») y se ha quitado de la app: la asistencia es diaria y obligatoria,
// así que no hay horas que contar. El resto de tablas no cambia.
db.version(6).stores({
  horas: null,
});
