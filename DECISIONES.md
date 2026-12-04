# Decisiones del proyecto

Registro breve de por qué se eligió cada cosa. Lo principal está en `CLAUDE.md`.

| Fecha | Decisión | Motivo |
|---|---|---|
| 2026-12-01 | PWA con Vite + JavaScript, sin framework (sin React) | La app pesa muy poco (~40 KB comprimida) y el código es más fácil de leer para alguien que empieza. |
| 2026-12-01 | Dexie sobre IndexedDB | Forma sencilla y fiable de guardar datos en el móvil sin servidor. |
| 2026-12-01 | `vite-plugin-pwa` (modo `generateSW`, `autoUpdate`) | Genera el manifiesto y el modo sin conexión automáticamente; la app se actualiza sola al publicar cambios. |
| 2026-12-01 | Vitest + fake-indexeddb (solo desarrollo) | Permiten probar en el ordenador que exportar/importar devuelve los mismos datos. No van dentro de la app. |
| 2026-12-01 | Navegación por `#ruta` | Funciona en GitHub Pages sin configurar el servidor y sin conexión. |
| 2026-12-01 | `base: './'` | La misma compilación vale en local y en una subcarpeta de GitHub Pages. |
| 2026-12-01 | Iconos generados con script propio (`npm run iconos`) | Sin dependencias extra; se pueden sustituir por otros PNG cuando se quiera. |
| 2026-12-01 | Color principal verde azulado `#0f766e`, modo oscuro automático | Sobrio y con buen contraste; respeta el ajuste del móvil. |
| 2026-12-01 | Campos de rotación: nombre*, servicio, fechaInicio, fechaFin, tutor, notas, archivada (oculto) | Lo mínimo útil; `archivada` prepara la función de archivar rotaciones antiguas. |
| 2026-12-01 | Borrar una rotación borra también sus horas, tareas y aprendizajes (avisando de cuántos) | Evita registros "huérfanos" que apunten a una rotación inexistente. |
| 2026-12-01 | Importar sustituye solo los módulos incluidos en el archivo, en una transacción | Permite restaurar por módulos y, si algo falla, no se pierde nada. |
| 2026-12-01 | Confirmaciones con el diálogo nativo (`confirm`) | Funciona igual en Android e iPhone y no requiere código extra. |
| 2026-12-01 | Aviso `npm audit` (4 moderadas en `minimatch`, dentro de las herramientas de compilación de `vite-plugin-pwa`) | Solo afecta al ordenador al compilar, no a la app del móvil. La "solución" que propone npm baja de versión el plugin; no se aplica. Revisar en futuras actualizaciones. |
| 2026-12-03 | Base de datos v2 y formato de copia 2: rotaciones con `tipo` (troncal/rotación) y `horarios` (tramos desde/hasta + hora de entrada/salida, siempre L–V); tablas nuevas `festivos` y `eventos` | Representa troncal + rotación en el mismo día y la semana intensiva. Las tablas nuevas se crean ya para no necesitar otra versión en las partes 2 y 4. Rotaciones antiguas → tipo `rotacion`, sin horario (misma función para la base de datos y para importar copias v1). |
| 2026-12-03 | Días de la semana fijos de lunes a viernes (sin elegirlos) | Es el caso real; más sencillo de usar. Se puede añadir la elección más adelante. |
| 2026-12-03 | Pantalla de Inicio con calendario mensual (semana de lunes a domingo); la app se abre en él. Ajustes pasa a un icono arriba a la derecha | La barra inferior se queda en 5 botones, cómodos en móviles pequeños. |
| 2026-12-03 | Dos franjas por día: arriba la troncal (siempre su color), abajo la rotación del momento; festivos en gris y tachados; fines de semana sin franjas | Se ve de un vistazo el caso real (troncal + rotación) sin texto dentro de las casillas. |
| 2026-12-03 | Colores de rotación asignados por orden de fecha de inicio (6 colores que se repiten); no se guardan | Rotaciones seguidas siempre tienen colores distintos y no hay un dato más que mantener. |
| 2026-12-03 | Lógica del calendario separada de la pantalla (`src/db/calendario.js`) | Se puede probar con tests sin navegador. |
| 2026-12-03 | Sesiones de formación en la tabla `eventos` (título, fecha, horas opcionales, lugar, rotación opcional, notas); se crean desde el día elegido en el Inicio | Encaja con el calendario y la tabla ya existía en la v2, sin nueva migración. |
| 2026-12-03 | Días con sesiones marcados con un punto rojo junto al número (elegida entre punto, aviso con número y birrete) | Discreto y visible; el detalle está en la lista del día. Se puede cambiar más adelante. |
| 2026-12-03 | Al borrar una rotación, sus sesiones se conservan como sesiones generales (`rotacionId = null`) | Una sesión a la que asististe sigue siendo válida aunque borres la rotación. |
| 2026-12-03 | Festivos, sábados y domingos en gris, sin tachar | Preferencia del usuario. |
| 2026-12-03 | Actualizaciones con aviso (`registerType: 'prompt'`): la versión nueva se descarga sola pero solo se activa al pulsar «Reiniciar ahora»; se comprueba al volver a la app y cada hora | Regla 4: no perder nunca lo que se esté escribiendo. En iPhone hace falta pedir la comprobación. |
| 2026-12-03 | Novedades en Ajustes leídas de `CAMBIOS.md` (única fuente; un test exige que su primera versión sea la de `package.json`) | No se duplica el texto y no se puede olvidar actualizarlo al subir de versión. |
| 2026-12-03 | Recordatorio de copia en el Inicio si hay datos y no hay copia completa en 7 días; la fecha se guarda en `localStorage`, no en la base de datos | Es un dato del aparato, no de las prácticas: no debe viajar en la copia ni restaurarse en otro móvil. Solo cuentan las copias con todos los módulos. |
| 2026-12-03 | Horas con campo de texto y teclado numérico (`inputmode="numeric"`) en lugar de `type="time"`; al salir del campo "830" pasa a "08:30" | El selector nativo de Android abre un reloj de agujas y no se puede forzar el teclado. La misma conversión se aplica al guardar, así que los datos siempre quedan en HH:MM. |
| 2026-12-03 | Apuntes en la tabla existente `aprendizajes` (nombre interno), con `titulo` y `sesionId` nuevos; base de datos v3 y formato de copia 3 | Evita mover datos entre tablas. Sin "apartados de la guía" por ahora: los apuntes se clasifican solo por sesión y rotación. |
| 2026-12-03 | Al borrar una sesión o una rotación, sus apuntes NO se borran: quedan "sin clasificar" | Son material de estudio; perderlos por borrar una sesión sería grave. Las horas y tareas de la rotación sí se borran, como antes. |
| 2026-12-03 | «Exportar para Claude» en Markdown ordenado rotación → sesión → apunte, con relaciones repetidas en cada apunte; tutor/a excluido por defecto | El texto se pega en un chat junto con la guía; las relaciones explícitas permiten leerlo por partes. El tutor es un dato personal de un tercero. |
| 2026-12-03 | Horas: los «:» se insertan solos al teclear (máscara) | El teclado numérico del móvil no tiene «:»; el usuario no lo encontraba intuitivo. |
| 2026-12-03 | Prioridad del usuario: Apuntes + importar PDF/manuscrito + exportar a Claude. La pestaña Horas queda en pausa | Los horarios ya salen de las rotaciones en el calendario. |
| 2026-12-03 | Importar PDF con pdf.js (`pdfjs-dist`, build legacy), cargado solo al usarlo y cacheado aparte (no en el precache) | Aprobado por el usuario. Mantiene la app ligera (~185 KB) y funciona sin conexión tras el primer uso. |
| 2026-12-03 | Sin Tesseract.js: para fotos y letra a mano, Google Lens / Texto en vivo + botón Pegar + share_target (Android) | Decisión del usuario. Tesseract reconoce mal la letra a mano y pesa ~5-6 MB. |
| 2026-12-03 | Tareas con `sesionId` y `prioridad` (alta/normal/baja); base de datos v4 y formato de copia 4. Las antiguas pasan a prioridad normal y sin sesión | Pedido por el usuario. Mismo modelo que los apuntes (sesión y/o rotación). |
| 2026-12-03 | Avisos de tareas por prioridad: alta 7 días antes, normal 3, baja el mismo día; vencidas siempre. Se muestran dentro de la app (aviso en el Inicio, contador en la pestaña, color en la lista), no como notificaciones | Las notificaciones de una PWA no son fiables con la app cerrada (CLAUDE.md). |
| 2026-12-03 | Al borrar una sesión o rotación, sus tareas NO se borran: quedan sin clasificar (antes se borraban con la rotación) | Igual que los apuntes; una tarea pendiente no debe desaparecer sin querer. Las horas de la rotación sí se siguen borrando. |
| 2026-12-03 | Tareas pendientes en «Exportar para Claude» solo si se marca la casilla | Lo principal del texto son los apuntes; las tareas son opcionales. |
| 2026-12-04 | Etiquetas guardadas como textos dentro de cada apunte (campo `etiquetas`, que existía desde la v1), sin tabla aparte; siempre en MAYÚSCULAS (preferencia del usuario: más uniforme) y sin distinguir tildes al comparar | Más sencillo y ligero. Contrapartida: renombrar una etiqueta en todos los apuntes requeriría una opción específica (se puede añadir más adelante). |
| 2026-12-04 | ⭐ como campo `repasar` (true/false) en los apuntes; base de datos v5 y formato de copia 5 | Aprobado por el usuario. Sin índices nuevos: se filtra en memoria. |
| 2026-12-04 | En pantalla, la ⭐ va sola, sin el texto «para repasar» | Preferencia del usuario. En el texto para Claude sí se explica su significado en la cabecera. |
| 2026-12-04 | Diseño 0.9.0: colores del icono (verde azulado principal; acentos rotaciones azul, sesiones rosa, tareas naranja, apuntes morado; ⭐ naranja) e iconos SVG de línea en vez de emojis | Pedido por el usuario. Los emojis cambian según el móvil; los SVG se ven igual y toman el color del texto. Sin librerías. |
| 2026-12-04 | Aviso de pacientes: texto completo, discreto, encima del botón Guardar (y al final de Ajustes) en vez de recuadro amarillo arriba | Al usuario le resultaba agresivo; sigue visible como exige CLAUDE.md. |
| 2026-12-04 | Botón «+» flotante para crear; en las fichas, «+ Añadir» pequeño por sección y ✏️ en la cabecera | Menos botones grandes compitiendo en pantalla. |
| 2026-12-04 | Días sin prácticas: sin fondo, número apagado (sin distinguir festivo de fin de semana por color) | Elegido por el usuario entre 4 opciones; más colores complicaban el calendario. |
| 2026-12-04 | Pestaña Horas oculta (la pantalla y sus datos siguen). En 0.10.0 su hueco será una pestaña «Sesiones» | Decisión del usuario. |
| 2026-12-04 | Pestaña «Sesiones» (0.10.0): próximas arriba y pasadas debajo, cada una con sus apuntes (máx. 4 títulos y «Ver los N») y «+ Apunte»; «←» de la ficha vuelve a la lista o al Inicio según el origen | Decisión del usuario; agiliza añadir apuntes a las sesiones. Sin cambios en la base de datos ni en las copias. |
| 2026-12-04 | Se elimina el módulo Horas por completo: pantalla, dirección `#/horas` (lleva al Inicio), casilla de la copia y tabla de la base de datos (versión 6 de Dexie con `horas: null`, con su test) | Decisión del usuario: la asistencia es diaria y obligatoria, no hay horas que contar. La tabla nunca llegó a usarse. |
| 2026-12-04 | El formato de copia sigue en 5 aunque ya no lleve `horas`; al importar copias antiguas, `horas` se ignora | Los registros no cambian, solo falta un módulo (como en una copia parcial). Subir a 6 haría que las apps de otros usuarios aún sin actualizar rechazaran las copias nuevas. |
| 2026-12-04 | Hoja de ruta: antes de la 1.0 solo falta compartir un elemento suelto; el resto de ideas (.ics, archivar, memoria final, repaso…) pasan a una posible 2.x | Decisión del usuario. |
