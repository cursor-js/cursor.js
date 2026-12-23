import { Link } from '@tanstack/react-router';
import { SiteLayout } from './SiteLayout';

export function NotFound() {
  return (
    <SiteLayout>
      <div className="mx-auto w-full max-w-3xl px-6 py-24">
        <h1 className="text-4xl font-bold tracking-tight">There is no page here</h1>
        <p className="mt-4 text-muted-foreground">
          The address may be old. The{' '}
          <Link to="/docs/$" params={{ _splat: '' }} className="text-foreground underline">
            docs
          </Link>{' '}
          cover everything that cursor.js can do.
        </p>
      </div>
    </SiteLayout>
  );
}
