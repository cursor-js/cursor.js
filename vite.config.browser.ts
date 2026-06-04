import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'CursorJsPro',
      formats: ['umd'],
    },
    rolldownOptions: {
      external: ['@cursor.js/core'],
      output: {
        entryFileNames: 'cursorjs-pro.global.js',
        globals: {
          '@cursor.js/core': 'Cursor',
        },
      },
    },
  },
});
