// Mixer CPU bench (not part of `pnpm test`): npx vitest run --config scripts/bench/vitest.config.ts
import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['scripts/bench/*.bench.ts'], testTimeout: 600000 } })
