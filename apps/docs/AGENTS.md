# The website

TanStack Start and Fumadocs, rendered to static files. Read [README.md](README.md) for the layout.

- **No server.** Everything has to work from `dist/client` alone. Server functions run only while the site is built, so give each one `staticFunctionMiddleware`.
- **Pages without links.** The build finds pages by following links. Add a page that nothing links to, such as a demo in a frame, to `pages` in `vite.config.ts`.
- **Old addresses.** Redirects are in `vercel.json`. Add one when you move a page.

## Documentation Guidelines

- **MDX Options Display**: When documenting configuration options, properties, or APIs in MDX files, never manually write out markdown tables. Instead, use the `<auto-type-table>` component to automatically pull types from source code. Example: `<auto-type-table path="../../../packages/core/src/..." name="OptionsInterface" />`.
