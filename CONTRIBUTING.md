# Contributing to cursor.js

Thanks for helping. cursor.js is MIT-licensed, and everything in this repository is open source.

## Setup

You need Node.js 24 and pnpm 9.

```bash
git clone --recurse-submodules https://github.com/cursor-js/cursor.js.git
cd cursor.js
pnpm install
pnpm build
pnpm test
```

## Layout

| Path               | Package                                                                         |
| ------------------ | ------------------------------------------------------------------------------- |
| `packages/core`    | `@cursor.js/core`: the cursor engine and the built-in plugins. No dependencies. |
| `packages/plugins` | `@cursor.js/plugins`: extra plugins and cursor themes.                          |
| `packages/tts`     | `@cursor.js/tts`: the server side of narration (endpoint handler, adapters).    |
| `apps/docs`        | The website and docs at cursorjs.com (Next.js).                                 |
| `packages/skills`  | Agent skills (a Git submodule, github.com/cursor-js/skills).                    |

Useful commands:

```bash
pnpm --filter @cursor.js/core test
pnpm --filter @cursor.js/plugins test
pnpm --filter docs dev:app
pnpm lint
pnpm format
```

## Rules for code

- `packages/core` stays vanilla: native DOM APIs only, no framework imports, no implicit `any`.
- Write the failing Vitest test first for changes in `packages/core` and `packages/plugins`.
- jsdom has no layout. Mock `getBoundingClientRect` when a test depends on position.
- Inside a `Cursor` action, never call `this.wait()`: it adds to the end of the queue and deadlocks. Use a `setTimeout` inside a `new Promise(...)`.

## Pull requests

1. Branch from `main` (`feat/…`, `fix/…`, `chore/…`).
2. Add tests and make `pnpm test` pass.
3. For a feature, a fix or a public API change, add a changeset: run `pnpm changeset`, or create `.changeset/<name>.md` by hand:

   ```md
   ---
   '@cursor.js/core': patch
   ---

   One line for the changelog.
   ```

4. Open the pull request against `main`.

## Reporting bugs and security issues

Open a GitHub issue for bugs. For security issues, see [SECURITY.md](SECURITY.md).
