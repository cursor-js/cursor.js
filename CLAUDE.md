# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Run all commands from the monorepo root unless working inside `packages/pro` (see submodule note below).

```bash
pnpm build        # Build all packages via Turborepo
pnpm test         # Run Vitest across all packages
pnpm lint         # ESLint + Prettier check
pnpm format       # Auto-fix formatting

# Single package
pnpm --filter @cursor.js/core test
pnpm --filter @cursor.js/core build

# Run a single test file
pnpm --filter @cursor.js/core test src/core/Cursor.test.ts
```

Run a single app's dev server with a filter (`pnpm dev` runs **every** package's `dev` task at once via Turbo):

```bash
pnpm --filter docs dev            # Next.js site + backend; wraps `next dev` with an ngrok tunnel (scripts/dev-with-ngrok.mjs)
pnpm --filter docs dev:app        # Plain `next dev`, no tunnel
pnpm --filter chrome-extension dev    # vite build --watch → load apps/chrome-extension/dist as an unpacked MV3 extension
pnpm --filter chrome-extension lint   # Type-check only (tsc --noEmit)
```

For releases, create a changeset manually (see **Changesets** below) — never run `pnpm changeset` interactively as it hangs.

## Architecture

This is a **pnpm + Turborepo monorepo** (`packages/*` + `apps/*`). The published library lives in `packages/core`. Two directories are independent Git submodules with their own history and changeset config: `packages/pro` (Pro plugins) and `packages/skills` (agent skills → github.com/cursor-js/skills).

| Layer | File | Role |
|---|---|---|
| Visual | `packages/core/src/core/GhostCursor.ts` | Renders `#virtual-cursor` DOM element, handles scroll/resize |
| Engine & Queue | `packages/core/src/core/Cursor.ts` | Chainable promise-based action queue (`.hover()`, `.click()`, `.type()`) |
| Event Dispatcher | `packages/core/src/core/EventDispatcher.ts` | Dispatches real `MouseEvent`/`Event` classes, synthetic hover via CSS classes |
| Math | `packages/core/src/core/utils.ts` | Bezier curves, Fitts's Law path generation |
| Plugin API | `packages/core/src/plugins/` | `CursorPlugin` interface; core plugins: Theme, Indicator, Ripple, ClickSound, Logging, Say, Speech |
| Pro Plugins | `packages/pro/` | TrailPlugin, GeminiTTSPlugin, ParticlePlugin (submodule) |
| Site & Backend | `apps/docs/` | Next.js 16 app — **not just docs** (see below): fumadocs content, marketing, shadcn registry, better-auth, Postgres, Gemini TTS dashboard/API |
| Chrome Extension | `apps/chrome-extension/` | MV3 extension built with Vite (`service-worker.ts`, popup, side panel) — demo editor for Cursor.js sequences |

Public exports are gated through `packages/core/src/index.ts`. Any new export must be added there.

### `apps/docs` is full-stack, not just docs

Despite the name, `apps/docs` is the product website **and** its backend: a **Postgres** database (**Drizzle ORM** + **Neon**; schema `src/lib/db/schema.ts`, config `drizzle.config.ts`, migrations `drizzle/`), **better-auth** accounts, **Vercel Blob** storage, `@google/genai` for TTS, and a shadcn-style component registry (`registry.json` + `registry/`, served at `/r`). Secrets (`DATABASE_URL`, `POSTGRES_*`, `GEMINI_API_KEY`, `BLOB_READ_WRITE_TOKEN`, …) are declared in `turbo.json` and injected via env. Before writing app code, read `apps/docs/AGENTS.md` (its `CLAUDE.md` just imports it): it flags a **non-standard Next.js** build — consult `node_modules/next/dist/docs/` first — and mandates the `<Gem />` icon (never the 💎 emoji) and `<auto-type-table>` for documenting options.

## Critical Conventions

**No recursive `this.wait()` inside action methods.** The `Cursor` class has a promise queue; calling `this.wait()` from within an action pushes a new event to the *tail* of the queue, causing an infinite loop. Use raw `setTimeout` inside a `new Promise(...)` instead.

**Strict Vanilla JS in core.** `packages/core` must not import any framework library (React, Vue, etc.). Use native DOM APIs only. Strict DOM typings are required (`HTMLInputElement`, `MouseEventInit`, etc.) — no implicit `any`.

**React 16+ input hack.** `EventDispatcher.ts` already overrides React's native value setter to trigger reliable `input`/`change` simulation. Don't reimplement this elsewhere.

**jsdom layout mocking.** In Vitest tests, `getBoundingClientRect` always returns zeros. Always mock it when a test depends on element position.

**TDD for core and pro packages.** Write failing Vitest tests first, then implement until green. TDD is optional for `apps/docs` and `refactor`/`chore`/`style` tasks.

## Pro Submodule (`packages/pro`)

`packages/pro` is an independent Git submodule with its own history and changeset config. **All** git operations (branch, commit, push) and changesets for Pro work must be run from inside `packages/pro/`:

```bash
cd packages/pro
git checkout -b feat/my-feature
# ... make changes, run tests ...
# create changeset manually inside packages/pro/.changeset/
git add . && git commit -m "feat: ..."
git push -u origin feat/my-feature
```

Never use the root monorepo's changeset config for Pro changes.

`packages/skills` is a submodule too — commit changes to it from inside `packages/skills/`, not from the root.

## Changesets (Versioning)

Required for any `feat`, `fix`, or public API change. Create manually — **do not** run `pnpm changeset` interactively:

```bash
# Create .changeset/<random-name>.md with this structure:
---
"@cursor.js/core": patch   # or minor / major
---

Short description of the change for CHANGELOG.
```

Pure internal refactors, chores, and style changes with no public API impact do not need a changeset.

## Gemini TTS Approval Flow

The `GeminiTTSPlugin` (Pro) requests uncached narration from the hosted Cursor.js TTS API with a license key; cached CDN audio plays without a new request. Non-obvious rules (full detail in root `AGENTS.md`):

- The repo ships a **public internal demo license key** — public *by design*, not a leaked secret.
- An uncached request does **not** synthesize audio immediately. It is written to the owner's `/dashboard/gemini-tts` approval queue and only generated after the signed-in owner manually approves it; approved audio is then cached on the CDN.
- Manual approval is the **only** abuse gate for the MVP — there is intentionally no rate limiting, domain allowlist, or origin check. Abuse can enqueue pending requests but cannot force generation or spend cost.

## Task Workflow (Slash Commands)

`.github/prompts/task.prompt.md` and `.github/prompts/close.prompt.md` define the full development workflow (branch → implement → test → changeset → commit → PR). These are usable as Claude Code custom slash commands if placed in `.claude/commands/`.

Custom development skills (git-flow-branch-creator, tdd, git-commit, creating-changesets, etc.) are located in `.agents/skills/`.
