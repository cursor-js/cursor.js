import { createFileRoute } from '@tanstack/react-router';
import { Builder } from '@/components/create/Builder';
import { pageHead } from '@/lib/head';

export const Route = createFileRoute('/create')({
  head: () =>
    pageHead({
      title: 'Create a cursor | cursor.js',
      description: 'Turn plugins on and off, change their settings and watch the cursor.',
      path: '/create',
    }),
  component: Builder,
});
