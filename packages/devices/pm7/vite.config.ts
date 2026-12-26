/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(() => ({
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    // The whole panel is drawn at every step; on the shared CI machine that can pass the 5 s default (as in cl5).
    testTimeout: 20000,
  },
}))
