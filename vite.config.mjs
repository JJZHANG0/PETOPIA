import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  const pages = mode === 'pages'
  return {
    base: pages ? '/PETOPIA/' : '/',
    define: { 'import.meta.env.VITE_STATIC_DEMO': JSON.stringify(pages ? 'true' : 'false') },
    build: {
      outDir: pages ? 'dist-pages' : 'dist',
      rollupOptions: { input: { garden: 'index.html', characters: 'characters.html' } }
    },
    server: {
      host: '127.0.0.1',
      // Keep the browser-facing Host so the API can compare it to Origin.
      proxy: { '/api': { target: 'http://127.0.0.1:4174', changeOrigin: false } }
    }
  }
})
