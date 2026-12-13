import { defineConfig } from 'vite'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'node:url'
import { stageBabylonDependencies } from './scripts/stage-babylon-deps.mjs'
const projectRoot=path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => ({
  resolve: { preserveSymlinks: true, dedupe: ['@babylonjs/core', '@babylonjs/gui'] },
  server: {
    // Catalogs are generated in one batch, then refreshed explicitly in the browser.
    watch: { ignored: ['**/public/assets/stages/**'] },
    ...(process.env.HTTPS && {
      https: {
        key: fs.readFileSync(path.resolve(projectRoot, 'localhost.key')),
        cert: fs.readFileSync(path.resolve(projectRoot, 'localhost.crt')),
      }
    }),
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      '/voice-signaling': {
        target: 'ws://localhost:3000',
        ws: true,
        changeOrigin: true,
      },
      '/social-events': {
        target: 'ws://localhost:3000',
        ws: true,
        changeOrigin: true,
      }
    }
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: ['wamjamparty.i3s.univ-cotedazur.fr'],
  },
  build: {
    target: "es2022"
  },
  esbuild: {
    target: "es2022"
  },
  // Polyfill du global Node pour les dépendances transitives de Magenta
  // (typedarray-pool, ndarray-fft, ndarray-resample assument `global`).
  // Sans ça : ReferenceError au moment du chargement du chunk Magenta.
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    // Keep the shared local library live during development, including its storage subpath.
    exclude: ['@babylonjs/havok', '@aya/stage-kit', '@aya/stage-kit/storage'],
    // Pré-bundle des SOUS-MODULES Magenta (pas le barrel complet qui tire
    // l'audio → OfflineAudioContext, incompatible worker) + TF.js + backend
    // WASM. Leur format mixte ESM/CJS exige le pré-bundling esbuild.
    include: [
      ...stageBabylonDependencies(projectRoot),
      '@magenta/music/esm/music_rnn',
      '@magenta/music/esm/music_vae',
      '@magenta/music/esm/core/sequences',
      '@tensorflow/tfjs',
      '@tensorflow/tfjs-backend-wasm',
    ],
    esbuildOptions: {
      target: "es2022",
    }
  },
  assetsInclude: ['**/*.wasm'],
  worker: {
    format: 'es'
  }
}))
