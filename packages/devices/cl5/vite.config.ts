/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(() => ({
  // audiovibe studio monorepo: this package also runs on its own (dev server for the e2e scripts).
  // The 26 audio files live once, in the panel's public folder (apps/web/public/cl5).
  publicDir: '../../../apps/web/public/cl5',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Libraries (React, Zustand, Immer) in their own file: it stays cached in the browser when
        // only the site's code changes.
        codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
      },
    },
    // The console is one screen that needs all of its code at once (every window opens without a
    // wait, like on the real CL5), so the site's own code stays one file of about 630 kB
    // (170 kB gzip). The 26 audio files (40 MB) are the real load.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Ağır ses hesapları paylaşılan makinede (CI) 5 sn'yi geçebiliyor.
    testTimeout: 20000,
  },
}))
