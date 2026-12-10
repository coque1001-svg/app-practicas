import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  // Versión de la app visible en Ajustes (se toma de package.json)
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  // Rutas relativas: la app funciona igual en local (http://localhost:5173/)
  // y en GitHub Pages, que la sirve en la subcarpeta del repositorio
  // (https://USUARIO.github.io/app-practicas/). Si se renombra el repositorio,
  // no hay que cambiar nada aquí.
  base: './',
  plugins: [
    VitePWA({
      // 'prompt': la versión nueva espera a que el usuario pulse "Reiniciar ahora" (regla 4)
      registerType: 'prompt',
      injectRegister: false, // lo registramos nosotros en src/main.js
      includeAssets: ['apple-touch-icon-v2.png'],
      manifest: {
        name: 'Mis Prácticas',
        short_name: 'Mis Prácticas',
        description: 'Control personal de rotaciones y prácticas hospitalarias. Datos solo en tu móvil.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#0f766e',
        // Android: la app aparece en el menú «Compartir» (p. ej. desde Google Lens) y recibe el texto.
        // Se abre index.html?title=…&text=…&url=… y src/ui/compartido.js crea un apunte con él.
        share_target: {
          action: './index.html',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        icons: [
          { src: 'icon-192-v2.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512-v2.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Guarda en caché solo la propia app (pocos cientos de KB)
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        // pdf.js (~1,8 MB) NO se descarga al instalar/abrir la app: solo la primera vez que
        // se importa un PDF. Desde entonces queda guardado y funciona sin conexión.
        globIgnores: ['**/pdf.min-*.js', '**/pdf.worker.min-*'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/pdf(\.worker)?\.min-[^/]+\.m?js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pdfjs', expiration: { maxEntries: 4 } },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
});
