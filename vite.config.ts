import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';

export default defineConfig({
  build: {
    lib: {
      entry: resolve(process.cwd(), 'src/index.ts'),
      name: 'CursorPro',
      fileName: 'index',
      formats: ['es', 'umd'],
    },
    rollupOptions: {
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
