import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { previewDatabase } from './scripts/preview-database.ts'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  root: 'src',
  base: './',
  plugins: [react(), previewDatabase()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { outDir: '../dist', emptyOutDir: true, target: 'chrome100' },
  test: { include: ['**/*.test.ts'] },
})
