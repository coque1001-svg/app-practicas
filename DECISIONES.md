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
