import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions';
import { useFumadocsLoader } from 'fumadocs-core/source/client';
import { DocsLayout } from 'fumadocs-ui/layouts/notebook';
import { SiteFooter } from '@/components/SiteFooter';
import { baseOptions } from '@/lib/layout.shared';
import { source } from '@/lib/source';

// "Static" functions run while the site is built; the browser loads their saved answers.
const loadPageTree = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .handler(async () => ({ pageTree: await source.serializePageTree(source.getPageTree()) }));

export const Route = createFileRoute('/docs')({
  loader: () => loadPageTree(),
  staleTime: Infinity,
  component: Layout,
});

function Layout() {
  const { pageTree } = useFumadocsLoader(Route.useLoaderData());
  const { nav, ...base } = baseOptions();

  return (
    <>
      <DocsLayout tree={pageTree} {...base} nav={{ ...nav, mode: 'top' }}>
        <Outlet />
      </DocsLayout>
      <SiteFooter />
    </>
  );
}
