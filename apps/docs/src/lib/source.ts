import { loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';

const docs = defineDocs({
  dir: 'content/docs',
});

/** Renders the pages in the browser. */
export const docsClient = docs.client();

export const source = loader(docs.toFumadocsSource(), {
  baseUrl: '/docs',
});
