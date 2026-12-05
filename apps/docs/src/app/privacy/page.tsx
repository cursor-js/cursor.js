import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Cursor.js privacy policy.',
};

export default function PrivacyPage() {
  return (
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
          Privacy requests can be sent to{' '}
          <a className="text-foreground underline" href="mailto:support@cursorjs.com">
            support@cursorjs.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}
