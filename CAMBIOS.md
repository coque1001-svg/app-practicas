# Novedades

La app muestra en ⚙️ Ajustes las novedades de las últimas versiones, leídas de este archivo.
Formato: un título `## versión — fecha` por versión (la más nueva arriba) y una línea `- ` por cambio, en lenguaje sencillo.
La versión de arriba debe coincidir con la de `package.json` (lo comprueba un test).

## 0.11.0 — 2026-12-14
- Compartir un apunte, una sesión (con sus apuntes) o una rotación (con sus sesiones y apuntes): botón «Compartir» al final de cada ficha. Se envía un archivo .md por WhatsApp, correo, Drive…
- Ese archivo sirve para Claude y para la app: otra persona lo abre en «Apuntes → Importar compartido…», elige el archivo y la app le propone en qué rotación y sesión suyas ponerlo (o crearlas).
- Importar nunca borra ni duplica: los apuntes que ya tienes se saltan.
- El archivo de «Exportar para Claude» también se puede importar así.
- No se comparten tus tareas, tu tutor/a, las notas de la rotación ni las ⭐.

## 0.10.2 — 2026-12-10
- Tus datos, más seguros: la app pide sola al móvil que no los borre para liberar espacio. Si no lo consigue, en Inicio sale «Datos sin proteger» con un botón «Proteger».
- Copia de seguridad en un toque: cuando tienes cambios sin copiar (a los 5 días o tras 10 cambios), en Inicio sale «Hacer copia» y con pulsarlo ya está. Guarda el archivo en Drive o envíatelo.
- Si la app aparece vacía, en Inicio sale «¿Tenías datos? Recupéralos» para importar tu copia directamente.
- El icono nuevo llega también a las apps ya instaladas (en Android, Chrome lo cambia solo en unos días; puede preguntarte si aceptas el icono nuevo).
- Arreglado: el texto del botón «+ Apunte» de la lista de Sesiones ahora sale centrado.

## 0.10.1 — 2026-12-04
- Se elimina Horas por completo: ya no aparece en ningún sitio ni en las copias de seguridad. Tus rotaciones, sesiones, apuntes y tareas no cambian.

## 0.10.0 — 2026-12-04
- Nueva pestaña «Sesiones» en la barra de abajo: todas tus sesiones de formación, las próximas arriba (la de hoy marcada) y las pasadas debajo.
- Cada sesión muestra su fecha, hora, lugar y rotación (con su color), los títulos de sus apuntes y un botón «+ Apunte» para añadir uno directamente.
- Buscador de sesiones y botón «+» para crear una sesión sin pasar por el calendario.

## 0.9.0 — 2026-12-04
- Diseño nuevo con los colores del icono: cada parte de la app tiene su color (rotaciones azul, sesiones rosa, tareas naranja, apuntes morado) e iconos que se ven igual en todos los móviles.
- Icono nuevo de la app. En Android puede tardar unos días en cambiar: no quites la app para forzarlo (en iPhone, quitarla borra sus datos).
- Inicio más compacto: los avisos ocupan una línea y el calendario se ve nada más abrir. Los fines de semana y festivos se ven con el número apagado.
- Botón redondo «+» abajo a la derecha para crear rotaciones, tareas y apuntes; en las fichas, «+ Añadir» junto a cada sección y el lápiz para editar arriba.
- Rotaciones con su color del calendario, marcadas «En curso» con una barra de progreso; en la ficha, en qué día de la rotación estás y cuántos quedan.
- Apuntes: tarjetas más cortas y formulario reordenado (fecha, sesión y rotación primero; Pegar, PDF y fotos dentro de «Importar texto…»).
- El aviso de no introducir datos de pacientes ahora va junto al botón Guardar, más discreto. Las tareas sin prisa salen en verde.
- Ajustes en apartados plegables. La pestaña Horas queda oculta por ahora (sus datos se conservan).

## 0.8.1 — 2026-12-04
- Calendario: si dos rotaciones coinciden el mismo día, la franja de color se reparte y se ven las dos (antes solo salía una).

## 0.8.0 — 2026-12-04
- Etiquetas en los apuntes (por ejemplo ECOE, ANTIBIÓTICOS…): se añaden escribiendo o tocando una que ya hayas usado. Se guardan siempre en mayúsculas, así «ecoe» y «ECOE» son la misma.
- ⭐ en cada apunte: se marca o quita con un toque en la lista, en la ficha o junto al título al editarlo.
- En la pestaña Apuntes, filtros rápidos por ⭐ y por etiqueta; el buscador también encuentra las etiquetas. Tocar una etiqueta en un apunte muestra todos los que la llevan.
- «Exportar estos apuntes para Claude» respeta esos filtros, y el texto incluye las etiquetas y la ⭐ de cada apunte.

## 0.7.0 — 2026-12-03
- Nueva pestaña Tareas: con fecha límite, prioridad (alta, normal, baja), sesión y rotación. Se marcan como hechas con un toque.
- Avisos según la prioridad: alta 7 días antes, normal 3 días antes, baja el mismo día. Las vencidas siempre avisan.
- En el Inicio: aviso con las tareas que necesitan atención, cuadrado naranja en los días con tareas y botón «Añadir tarea para este día». Contador rojo en la pestaña Tareas.
- Las fichas de sesión y de rotación muestran sus tareas y el botón «+ Añadir tarea».
- Exportar para Claude: casilla para incluir las tareas pendientes (desmarcada por defecto).
- Al borrar una sesión o una rotación, sus tareas ya no se borran: quedan sin clasificar.
- Los avisos salen dentro de la app, no como notificaciones del móvil.

## 0.6.0 — 2026-12-03
- Texto desde un PDF: en un apunte, pulsa «📄 Texto desde un PDF» y la app saca su texto (dentro del móvil) para revisarlo y guardarlo. El PDF no se guarda.
- Botón «📋 Pegar» en los apuntes y guía para pasar a texto apuntes a mano, fotos o pizarras con Google Lens (Android) o Texto en vivo (iPhone).
- Android: con la app instalada, en Google Lens pulsa Compartir → Mis Prácticas y se abre un apunte nuevo con el texto.

## 0.5.0 — 2026-12-03
- Exportar para Claude (en ⚙️ Ajustes): un texto ordenado por rotación → sesiones → apuntes para pegarlo en un chat con Claude junto con la guía de prácticas. Botones Copiar y Compartir.
- En la pestaña Apuntes, «Exportar estos apuntes para Claude» exporta solo los que tengas buscados o filtrados.
- El nombre del tutor/a no se incluye salvo que marques la casilla.
- Horas más fáciles: los dos puntos se ponen solos mientras escribes (0830 → 08:30).

## 0.4.0 — 2026-12-03
- Nueva pestaña Apuntes (sustituye a Aprendizajes): guarda lo que aprendes con título, texto y fecha, ligado a una sesión y/o una rotación.
- Al tocar una sesión en el calendario se abre su ficha con sus apuntes y el botón «+ Añadir apunte».
- La ficha de cada rotación muestra también sus apuntes.
- Buscador y filtro (por rotación, sesión o «Sin clasificar») en la pestaña Apuntes.
- Las horas se escriben con el teclado numérico: «830» se convierte en 08:30.
- Al borrar una sesión o una rotación, sus apuntes ya no se borran: quedan sin clasificar.

## 0.3.0 — 2026-12-03
- Las actualizaciones ya no recargan la app de golpe: sale el aviso «Hay una versión nueva, reinicia la app» y tú eliges cuándo.
- Novedades de cada versión aquí, en Ajustes.
- Recordatorio en el Inicio si hace más de 7 días que no haces una copia de seguridad completa.

## 0.2.0 — 2026-12-03
- Pantalla de Inicio con calendario: troncal y rotación del día en dos franjas de color.
- Rotaciones con tipo (troncal o rotación) y horarios por tramos, siempre de lunes a viernes.
- Festivos y periodos sin prácticas, en gris en el calendario.
- Sesiones de formación, marcadas con un punto rojo en el calendario.
- Ajustes pasa al engranaje del Inicio.

## 0.1.0 — 2026-12-01
- Primera versión: rotaciones, copia de seguridad (exportar e importar) y Ajustes.
