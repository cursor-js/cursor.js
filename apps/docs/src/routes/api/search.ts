import { createFileRoute } from '@tanstack/react-router';
import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/source';

const search = createFromSource(source, { language: 'english' });

/** Rendered to a file when the site is built. */
export const Route = createFileRoute('/api/search')({
  server: { handlers: { GET: () => search.staticGET() } },
});
