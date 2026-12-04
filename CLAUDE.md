# App de prácticas hospitalarias — CLAUDE.md

Fuente de verdad del proyecto. Si algo contradice este archivo, pregunta antes de actuar.

## Qué es
App móvil para complementar y controlar mis prácticas/rotaciones en el hospital (rotaciones, sesiones, aprendizajes, tareas, memoria final). Uso propio y de hasta ~10 personas. Coste cero.

## Sobre mí (el usuario)
- Conocimiento de programación muy básico. Explica en español, en lenguaje sencillo, y di siempre qué has cambiado y por qué.
- Uso Windows. Cuando haya que ejecutar comandos en terminal, dámelos paso a paso, uno por uno, listos para copiar.

## Decisiones técnicas (propuesta inicial, modificable)
- **Tipo de app:** PWA (web instalable en pantalla de inicio). Debe funcionar igual en Android e iPhone.
- **Stack sencillo:** Vite + JavaScript (sin TypeScript al inicio) + `vite-plugin-pwa`.
- **Datos:** 100 % locales en el móvil, con IndexedDB (librería Dexie). Sin servidor, sin cuentas, sin registro.
- **Hosting:** gratuito (GitHub Pages o Cloudflare Pages).
- **Funciona sin conexión** tras la primera carga.

## Requisitos clave
1. **Copia de seguridad:** botón Exportar todo (archivo JSON con número de versión) y botón Importar (con aviso antes de sobrescribir).
2. **Compartir puntual:** exportar un elemento suelto (p. ej. una rotación o un aprendizaje) a un archivo o texto compartible, e importarlo en otro móvil. Diseñar el formato de datos para que esto sea fácil, pero implementarlo más adelante.
3. **iPhone:** Safari borra datos de webs no instaladas tras 7 días sin uso. Incluir en la app una guía visible para "Añadir a pantalla de inicio" y pedir almacenamiento persistente (`navigator.storage.persist()`).
4. **Móvil primero:** diseño pensado para pantalla pequeña, botones grandes.

## Privacidad (obligatorio)
- **Nunca** guardar datos identificables de pacientes (nombre, historia clínica, fecha de nacimiento, habitación...). La app registra solo mis rotaciones, sesiones, tareas y aprendizajes.
- Avisar en la propia app, en un texto visible, de que no se introduzcan datos de pacientes.
- Sin analíticas ni servicios externos que envíen datos.

## Forma de trabajar
- Antes de cambios grandes: explica el plan en pocas líneas y espera mi confirmación.
- Cambios pequeños y por pasos. Un commit de Git por funcionalidad, con mensaje claro en español.
- Antes de instalar una dependencia nueva, pregunta y justifica por qué.
- No toques archivos fuera de esta carpeta. No uses comandos destructivos sin preguntar.
- Tras cada funcionalidad, dime cómo probarla en el móvil (qué abrir y qué debería verse).
- Si hay dos formas de hacer algo, recomienda una y di en una frase el motivo.
- Prueba siempre que exportar e importar devuelve exactamente los mismos datos.

## Almacenamiento: mantenerlo ligero
- Guardar **solo texto y números** (rotaciones, sesiones, tareas, aprendizajes, memoria final). Un año completo debe ocupar menos de 1-2 MB.
- **No guardar** fotos, audios, PDFs ni archivos pesados en la base de datos. Si en el futuro hiciera falta una imagen: reducirla a máx. 1280 px, JPEG calidad 0,7, y avisarme antes.
- Fechas en formato ISO o número; relaciones por ID (p. ej. un aprendizaje guarda `rotacionId`, no copia el nombre de la rotación). Nada de datos duplicados.
- Índices de IndexedDB solo en los campos por los que se busca o ordena.
- Documentos derivados (PDF de la memoria final, informes) se **generan al momento** al exportar; no se almacenan.
- Caché sin conexión: solo la propia app (cientos de KB). Evitar librerías grandes; priorizar dependencias pequeñas.
- Exportación JSON compacta (sin sangrías); opcionalmente comprimida con `CompressionStream` (gzip).
- Pantalla de ajustes con el espacio usado (`navigator.storage.estimate()`) y opción de archivar/borrar rotaciones antiguas **tras exportarlas**.

## Módulos (cada uno exportable por separado)
Rotaciones · Sesiones de formación · Tareas · Aprendizajes · Calendario · Memoria final · Documentos importados (solo texto).
(El módulo Horas se eliminó en la 0.10.1: la asistencia es diaria y obligatoria, no hay horas que contar.)

## Exportación (requisito importante)
- **Completa o por módulos:** el usuario elige qué exportar (todo, o uno o varios módulos).
- **Dos formatos:**
  1. **JSON** con número de versión: es la copia de seguridad y sirve para importar de nuevo.
  2. **Markdown/texto legible** ("Exportar para Claude"): cada módulo con títulos claros, fechas y relaciones explícitas (p. ej. cada aprendizaje indica a qué rotación pertenece). Debe poder pegarse o adjuntarse en un chat con Claude junto con la guía de la memoria/prácticas, para que Claude cote qué información encaja en cada apartado de la guía.
- Se puede exportar un elemento suelto (una rotación, un aprendizaje, un evento) para compartirlo con otros usuarios; la importación avisa si ya existe y no duplica.
- Compartir mediante el menú nativo del móvil (Web Share API) cuando exista; si no, descargar el archivo.
- Los módulos comparten un formato de datos estable; cualquier cambio de formato sube el número de versión y el importador sigue leyendo versiones antiguas.

## Calendario
- Vista mensual y lista del día; eventos con título, fecha/hora, notas y enlace opcional a una rotación.
- Los avisos de una PWA no son fiables con la app cerrada: no prometerlos. En su lugar, botón "Añadir al calendario del móvil" que genera un archivo `.ics` (la alarma la gestiona el calendario nativo). También importar `.ics` y compartir eventos sueltos por este formato.

## Importar PDF e imágenes como texto
- PDF con texto seleccionable: extraer con pdf.js.
- Fotos o PDF escaneados: OCR local con Tesseract.js en español, cargado solo la primera vez que se usa (no al abrir la app) y reduciendo antes la imagen.
- Flujo: elegir archivo, extraer texto, el usuario lo revisa y edita, se guarda **solo el texto** y se descarta el archivo original.
- Aviso visible: no importar documentos con datos de pacientes.
- Sin envío de datos a servicios externos.

## Orden de desarrollo
1. Base: rotaciones, tareas, aprendizajes, copia de seguridad (exportar/importar JSON) y exportación por módulos.
2. Exportación "para Claude" en Markdown y compartición de elementos sueltos.
3. Calendario con `.ics`.
4. Importar PDF e imágenes con OCR (lo último, es lo más pesado).

## Estructura prevista (se creará al empezar)
- `src/` código de la app · `src/db/` base de datos local · `src/export/` exportar/importar · `public/` iconos y manifiesto

## Actualizaciones y datos existentes
La app ya está publicada y puede haber datos reales guardados en los móviles. Cualquier cambio debe respetarlos.
1. **Migraciones obligatorias:** nunca cambiar la estructura de la base de datos sin una migración (nueva versión en Dexie con `.version(n).stores(...).upgrade(...)`) que conserve los datos ya guardados. Nunca borrar ni modificar una versión anterior ya publicada: solo añadir nuevas.
2. **Probar con datos antiguos:** antes de cada cambio de estructura, añadir un test que cargue datos con el formato de la versión anterior, ejecute la migración y compruebe que no se pierde ni se altera nada.
3. **Copias de seguridad antiguas:** el importador debe seguir leyendo todas las versiones anteriores del formato JSON (convertirlas al formato actual al importar). Mantener un test con un archivo de ejemplo de cada versión antigua.
4. **Versión visible y aviso de actualización:** mostrar la versión de la app en Ajustes. Cuando se descargue una actualización, mostrar el aviso "Hay una versión nueva, reinicia la app" (sin recargar sola, para no perder lo que se esté escribiendo).
5. **Dirección fija:** no renombrar el repositorio `app-practicas` ni cambiar la dirección publicada (`https://coque1001-svg.github.io/app-practicas/`): las apps ya instaladas dejarían de funcionar y sus datos no pasarían a la nueva dirección (en iPhone, cada app instalada guarda sus datos aparte).
