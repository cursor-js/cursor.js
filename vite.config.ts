import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  build: {
    lib: {
      entry: {
        'cursorjs-pro': resolve(import.meta.dirname, 'src/index.ts'),
        cursors: resolve(import.meta.dirname, 'src/cursors.ts'),
      },
      name: 'CursorJsPro',
    },
    rolldownOptions: {
      external: ['@cursor.js/core'],
      output: {
        globals: {
          '@cursor.js/core': 'Cursor',
        },
      },
    },
  },
  plugins: [
    dts({
      tsconfigPath: './tsconfig.json',
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/counter.ts'],
    }),
  ],
});
