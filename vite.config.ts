import { defineConfig } from 'vitest/config'
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide'
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit'

export default defineConfig({
  base: '/crypto-lab-exposure-notification/',
  worker: { format: 'es' as const },
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'exposure-notification-python-kit.zip', prefix: 'exposure-notification-python-kit' }),
  ],
  test: {
    // Playwright specs live in e2e/ and must not be collected as unit tests.
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
