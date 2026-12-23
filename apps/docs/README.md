# cursor-js.vercel.app

The website: the home page, the docs, the plugin demos, the `/create` builder and the shadcn registry. It is built with [TanStack Start](https://tanstack.com/start) and [Fumadocs](https://fumadocs.dev).

The build renders every page to a file in `dist/client`. Any file host can serve that folder; nothing runs on a server.

```bash
pnpm build                       # once, from the root: the site uses the built packages
pnpm --filter docs dev           # http://localhost:3000
pnpm --filter docs build
pnpm --filter docs preview       # serves the built site
```

| Path                  | What is there                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `content/docs`        | The docs, in MDX                                                                                                 |
| `src/routes`          | The pages. `routeTree.gen.ts` is generated from this folder                                                      |
| `src/components/home` | The home page. `resident.ts` moves one cursor from section to section; `jobs.ts` and `tour.ts` are its sequences |
| `src/lib/demos.ts`    | The list of demo pages (`/demos/<name>`)                                                                         |
| `registry`            | The source of the React player. `pnpm registry` builds it to `public/r`                                          |
| `public/voices`       | Recorded narration                                                                                               |
| `public/remotion`     | The demo videos, rendered from `apps/video`                                                                      |
| `vercel.json`         | Redirects from old addresses, and the build settings for Vercel                                                  |

## Record narration

The demos play files from `public/voices`, named by a hash of the text and the voice. After you change a line, start the dev server with `AI_GATEWAY_API_KEY` (or `GEMINI_API_KEY`) in `.env.local`, play the demo, and commit the new file. A line without a file uses the voice of the browser.
