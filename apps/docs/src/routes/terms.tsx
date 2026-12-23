import { createFileRoute } from '@tanstack/react-router';
import { SiteLayout } from '@/components/SiteLayout';
import { pageHead } from '@/lib/head';

export const Route = createFileRoute('/terms')({
  head: () =>
    pageHead({
      title: 'Terms of Service | cursor.js',
      description: 'Cursor.js terms of service.',
      path: '/terms',
    }),
  component: Page,
});

function Page() {
  return (
    <SiteLayout>
      <div className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <div className="mt-8 space-y-6 text-sm leading-7 text-muted-foreground">
          <p>
            By using cursor.js, you agree to use the software and related services in compliance
            with applicable laws and these terms.
          </p>
          <p>
            cursor.js is open-source software. The code is licensed under the{' '}
            <a
              className="text-foreground underline"
              href="https://github.com/cursor-js/cursor.js/blob/main/LICENSE"
            >
              MIT License
            </a>
            , which governs how you may use, copy, modify and distribute it.
          </p>
          <p>
            The service is provided on an as-is basis. For support questions, ask in{' '}
            <a
              className="text-foreground underline"
              href="https://github.com/cursor-js/cursor.js/discussions"
            >
              GitHub Discussions
            </a>
            .
          </p>
        </div>
      </div>
    </SiteLayout>
  );
}
