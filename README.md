# Mis Prácticas

App móvil (PWA) para llevar el control de mis rotaciones y prácticas hospitalarias.
Los datos se guardan **solo en el móvil**: sin servidor, sin cuentas, sin analíticas.

> ⚠️ No introducir nunca datos identificables de pacientes.

## Arrancar en el ordenador (Windows)

Abre una terminal en esta carpeta y ejecuta, uno por uno:

```
npm install
npm run dev
```

Abre en el navegador la dirección que aparece (normalmente `http://localhost:5173`).
Para parar: `Ctrl + C` en la terminal.

## Probar en el móvil (misma wifi)

```
npm run dev -- --host
```

Abre en el móvil la dirección que aparece como **Network** (p. ej. `http://192.168.1.20:5173`).
Así se ve y se usa la app, pero **la instalación y el modo sin conexión necesitan HTTPS**: se prueban del todo cuando esté publicada.

## Pruebas automáticas

```
npm test
```

Incluye la prueba de ida y vuelta de la copia de seguridad (exportar → borrar → importar → datos idénticos).

## Probar el modo sin conexión en el ordenador

```
npm run build
npm run preview
```

Abre la dirección que aparece, espera un momento, y en Chrome: `F12` → pestaña **Application** → **Service workers** → marca **Offline** y recarga. La app debe seguir funcionando.

## Estructura

```
src/main.js            arranque y lista de pantallas
src/router.js          navegación (#/inicio, #/rotaciones, #/ajustes…)
src/styles.css         estilos (claro/oscuro automático)
src/ui/                piezas comunes (cabecera, barra inferior, instalación)
src/views/             pantallas
src/db/                base de datos local (Dexie), modelo de datos y lógica del calendario
src/export/            copia de seguridad y compartir
tests/                 pruebas automáticas (tests/ejemplos: copias de versiones antiguas)
scripts/               utilidades (generar iconos: npm run iconos)
public/                iconos de la app
```

## Formato de la copia de seguridad (versión 5)

```json
{"app":"mis-practicas","formatVersion":5,"exportedAt":"…","modulos":["rotaciones",…],"datos":{"rotaciones":[…],…}}
```

Módulos: `rotaciones`, `tareas`, `aprendizajes` (apuntes), `festivos` y `eventos` (sesiones de formación).
Las copias antiguas pueden traer un módulo `horas` (siempre vacío): desde la 0.10.1 se ignora al importar.
Todo registro lleva `id` (UUID), `createdAt` y `updatedAt`. Las relaciones van por ID (`rotacionId`, `sesionId`).
Si el formato cambia, se sube `formatVersion` y el importador seguirá leyendo las versiones antiguas
(cada versión antigua tiene un archivo de ejemplo en `tests/ejemplos/` y su test).

Versiones: **1** (inicial) → **2** (rotaciones con `tipo` troncal/rotación y `horarios`; festivos y sesiones) → **3** (apuntes con `titulo` y `sesionId`; al borrar una sesión o rotación, sus apuntes se conservan) → **4** (tareas con `sesionId` y `prioridad`; al borrar una sesión o rotación, sus tareas también se conservan) → **5** (apuntes con `repasar`, la ⭐; las `etiquetas` ya existían).

## Archivo compartido (.md con datos)

Al compartir un apunte, una sesión o una rotación (o al «Exportar para Claude»), se crea un `.md` legible
para Claude y, al final, un comentario HTML invisible con los datos para la app:

```
<!-- mis-practicas:datos (…)
{"app":"mis-practicas","tipo":"compartido","formatVersion":5,"exportedAt":"…","descripcion":"…","datos":{"rotaciones":[…],"eventos":[…],"aprendizajes":[…]}}
-->
```

- Dentro del JSON, `--` se escribe `--` para no cerrar el comentario.
- No se comparten: tutor/a, notas de la rotación, la ⭐ de repaso ni las tareas.
- Se importa en **Apuntes → Importar compartido…** (o Ajustes). Solo **añade**: propone juntar con tu rotación
  (mismo id o mismo nombre) y tu sesión (mismo id, mismo día y título, o la única de ese día), o crearlas;
  los apuntes que ya tienes (mismo id, o mismo título + fecha + texto) se saltan, así que no duplica.
- Usa el mismo `formatVersion` que la copia de seguridad y pasa por la misma migración de versiones antiguas.

## Publicación en GitHub Pages

- Repositorio: `app-practicas` (público), rama `main`.
- Cada `git push` a `main` lanza `.github/workflows/deploy.yml`: instala, **ejecuta las pruebas**, compila y publica. Si las pruebas fallan, no se publica.
- Activar una sola vez en GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- Dirección: `https://TU_USUARIO.github.io/app-practicas/` (no cambiarla: las apps instaladas perderían sus datos)
- En el móvil, instálala desde **Inicio → ⚙️ Ajustes → Añadir a pantalla de inicio** (Safari en iPhone, Chrome en Android).
