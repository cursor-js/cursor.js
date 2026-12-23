import { createFileRoute } from '@tanstack/react-router';
import { NotFound } from '@/components/NotFound';

/** Rendered to 404.html, which file hosts show for unknown addresses. */
export const Route = createFileRoute('/404')({
  head: () => ({ meta: [{ title: 'Page not found | cursor.js' }] }),
  component: NotFound,
});
