import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// На GitLab Pages проект живёт под подпутём /agriculture/, в dev — в корне.
const BASE_PATH = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base: BASE_PATH,
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    environment: 'node',
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}'],
    // Долгие live-тесты помечаются тегом `slow` и по умолчанию исключены из `yarn test`
    // (фильтр `--tags-filter='!slow'` в скрипте package.json); запуск — `make llm-eval`.
    tags: [{ name: 'slow', description: 'Долгие live-замеры (Ollama / PlusVibe)' }],
  },
});
