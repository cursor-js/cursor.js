import { createFileRoute } from '@tanstack/react-router';
import { SiteLayout } from '@/components/SiteLayout';
import { pageHead } from '@/lib/head';

export const Route = createFileRoute('/privacy')({
  head: () =>
    pageHead({
      title: 'Privacy Policy | cursor.js',
      description: 'Cursor.js privacy policy.',
      path: '/privacy',
    }),
  component: Page,
});

function Page() {
  return (
    <SiteLayout>
      <div className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <div className="mt-8 space-y-6 text-sm leading-7 text-muted-foreground">
          <p>
            This site has no accounts and sells nothing. It counts page views with Vercel Web
            Analytics, which does not use cookies.
          </p>
          <p>
            The site stores nothing you type. Feedback from the home page opens GitHub Discussions,
            where GitHub&apos;s privacy statement applies to what you post.
          </p>
          <p>
            Questions about privacy can be asked in{' '}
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
