const SITE_URL = 'https://cursor-js.vercel.app';

/** The title, description and preview image of a page. */
export function pageHead({
  title,
  description,
  path,
}: {
  title: string;
  description?: string;
  path: string;
}) {
  const url = SITE_URL + path;

  return {
    meta: [
      { title },
      { property: 'og:title', content: title },
      { property: 'og:url', content: url },
      ...(description
        ? [
            { name: 'description', content: description },
            { property: 'og:description', content: description },
          ]
        : []),
    ],
    links: [{ rel: 'canonical', href: url }],
  };
}
