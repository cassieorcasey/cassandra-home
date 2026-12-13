import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// Situs dilayani di https://cassieorcasey.github.io/cassandra-suite/
// Dua halaman: Home (index.html) dan desktop Tools (tools/index.html → /cassandra-suite/tools/)
export default defineConfig({
  base: '/cassandra-suite/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      input: { main: root('./index.html'), tools: root('./tools/index.html') },
    },
  },
})
