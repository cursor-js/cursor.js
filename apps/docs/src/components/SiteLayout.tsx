import { HomeLayout } from 'fumadocs-ui/layouts/home';
import type { ReactNode } from 'react';
import { baseOptions } from '@/lib/layout.shared';
import { SiteFooter } from './SiteFooter';

/** The navigation and the footer around every page that is not part of the docs. */
export function SiteLayout({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <HomeLayout {...baseOptions()} className={className}>
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </HomeLayout>
  );
}
