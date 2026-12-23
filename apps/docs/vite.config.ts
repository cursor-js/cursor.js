import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { fumadocsMdx } from 'fumadocs-mdx/vite';
import { createGenerator, remarkAutoTypeTable } from 'fumadocs-typescript';
import { defineConfig } from 'vite';
import { voiceRecorder } from './scripts/voice-recorder';
import { DEMO_NAMES } from './src/lib/demos';

const typeTables = createGenerator();

/**
 * The site is static: `vite build` renders every page to `dist/client`, and any file host can serve
 * it. Nothing runs on a server afterwards. Redirects are in vercel.json.
 */
export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  plugins: [
    fumadocsMdx({
      globalOptions: {
        mdxOptions: { remarkPlugins: [[remarkAutoTypeTable, { generator: typeTables }]] },
      },
    }),
    tailwindcss(),
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true, failOnError: true },
      pages: [
        { path: '/' },
        // Only shown in frames, so no link leads there.
        ...DEMO_NAMES.map((name) => ({ path: `/demos/${name}` })),
        // The search index, which the search dialog loads and searches in the browser.
        { path: '/api/search' },
        { path: '/404', prerender: { outputPath: '/404.html' } },
      ],
    }),
    react(),
    voiceRecorder(),
  ],
});
