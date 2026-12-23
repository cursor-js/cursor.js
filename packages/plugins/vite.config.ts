import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  build: {
    lib: {
      entry: {
        'cursorjs-plugins': resolve(import.meta.dirname, 'src/index.ts'),
        cursors: resolve(import.meta.dirname, 'src/cursors.ts'),
      },
      name: 'CursorJsPlugins',
    },
    rolldownOptions: {
      external: ['@cursor.js/core', '@floating-ui/dom'],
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
      exclude: ['src/**/*.test.ts'],
    }),
  ],
});
