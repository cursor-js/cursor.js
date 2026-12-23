import { createFileRoute, notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/notebook/page';
import { Suspense, use } from 'react';
import { getMDXComponents } from '@/components/mdx';
import { pageHead } from '@/lib/head';
import { docsClient, source } from '@/lib/source';

const loadPage = createServerFn({ method: 'GET' })
  .validator((slugs: string[]) => slugs)
  .middleware([staticFunctionMiddleware])
  .handler(async ({ data: slugs }) => {
    const page = source.getPage(slugs);
    if (!page) throw notFound();

    const { title, description } = page.data;
    return { file: page.path, url: page.url, title, description };
  });

export const Route = createFileRoute('/docs/$')({
  loader: async ({ params }) => {
    const page = await loadPage({ data: (params._splat ?? '').split('/').filter(Boolean) });
    await docsClient.getPage(page.file)?.preload();
    return page;
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead({
          title: `${loaderData.title} | cursor.js`,
          description: loaderData.description,
          path: loaderData.url,
        })
      : {},
  component: Page,
});

function Page() {
  const { file, title, description } = Route.useLoaderData();

  return (
    <Suspense>
      <Content key={file} file={file} title={title} description={description} />
    </Suspense>
  );
}

function Content({
  file,
  title,
  description,
}: {
  file: string;
  title: string;
  description?: string;
}) {
  const page = docsClient.getPage(file);
  if (!page) throw new Error(`There is no page for ${file}.`);

  const { toc } = use(page.load());
  const MDX = page.body;

  return (
    <DocsPage toc={toc}>
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      <DocsBody>
        <MDX components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}
