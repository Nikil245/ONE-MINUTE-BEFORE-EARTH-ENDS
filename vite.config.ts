import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', watch: { ignored: ['**/references/**', '**/docs/**'] } },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          physics: ['@dimforge/rapier3d-compat'],
          three: ['three'],
          cinematic: ['gsap'],
        },
      },
    },
    // The Rapier compat module contains inline WASM.
    chunkSizeWarningLimit: 3000,
  },
})
