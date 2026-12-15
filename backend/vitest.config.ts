import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 30_000,

    // Siempre contra la base de pruebas: así ni "npx vitest" suelto puede tocar la base de desarrollo.
    // (dotenv no pisa variables que ya existen, por eso esto tiene prioridad sobre backend/.env)

    env: {
      NODE_ENV: 'test',
      DB_NAME: 'controlatudinero_test',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],

      // contracts/ solo tiene tipos de TypeScript (no genera código ejecutable)
      
      exclude: ['src/**/*.d.ts', 'src/contracts/**'],
      reporter: ['text', 'text-summary', 'html', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: {lines: 90, functions: 90, branches: 90, statements: 90,},
    },
  },
});