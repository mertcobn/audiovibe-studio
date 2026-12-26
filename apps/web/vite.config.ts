import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Supabase istemcisiyle ana paket 500 kB'ı biraz geçiyor; CL5 ayrı, tembel yüklenen parçada.
  build: { chunkSizeWarningLimit: 800 },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    // Bütün cihazları çizen testler tek başına 1 sn sürer; dolu CI makinesinde varsayılan 5 sn'yi aşabiliyor.
    testTimeout: 15000,
  },
})
