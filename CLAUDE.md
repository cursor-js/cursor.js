# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Run all commands from the monorepo root.

```bash
pnpm build        # Build all packages via Turborepo
pnpm test         # Run Vitest across all packages
pnpm lint         # ESLint + Prettier check
pnpm format       # Auto-fix formatting

# Single package
pnpm --filter @cursor.js/core test
pnpm --filter @cursor.js/core build
pnpm --filter @cursor.js/plugins test

# Run a single test file
pnpm --filter @cursor.js/core test src/core/Cursor.test.ts
```

Run a single app's dev server with a filter (`pnpm dev` runs **every** package's `dev` task at once via Turbo):

```bash
pnpm --filter docs dev            # The website (vite dev, port 3000)
pnpm --filter video studio        # The demo video in Remotion Studio; `render`, `render:scrub`, `render:gif`, `render:poster` write the files the README and site use
pnpm --filter chrome-extension dev    # vite build --watch → load apps/chrome-extension/dist as an unpacked MV3 extension
pnpm --filter chrome-extension lint   # Type-check only (tsc --noEmit)
```

For releases, create a changeset manually (see **Changesets** below) — never run `pnpm changeset` interactively as it hangs.

## Architecture

This is a **pnpm + Turborepo monorepo** (`packages/*` + `apps/*`). Everything is MIT-licensed. The published libraries are `packages/core` (`@cursor.js/core`), `packages/plugins` (`@cursor.js/plugins`, formerly the private `@cursor.js/pro`), `packages/remotion` (`@cursor.js/remotion`) and `packages/tts` (`@cursor.js/tts`, server side of narration). `packages/skills` is an independent Git submodule with its own history (agent skills → github.com/cursor-js/skills).

| Layer            | File                                        | Role                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visual           | `packages/core/src/core/GhostCursor.ts`     | Renders the cursor element; `x`/`y` are page coordinates for `position: 'absolute'` and `'fixed'`. Place plugin overlays with `place()`. `Cursor` keeps it on the hovered element                                                |
| Engine & Queue   | `packages/core/src/core/Cursor.ts`          | Chainable promise-based action queue (`.hover()`, `.click()`, `.type()`)                                                                                                                                                         |
| Event Dispatcher | `packages/core/src/core/EventDispatcher.ts` | Chrome's `PointerEvent`/`MouseEvent` sequence for hover and press (recorded from a real mouse), focus, synthetic hover via the `actor-hover` class                                                                               |
| Keyboard         | `packages/core/src/core/keyboard.ts`        | Presses the keys for `type()` and `key()`: which events, whether the page allows the letter, fields and `contenteditable`, and when a person takes over. Internal                                                                |
| DOM              | `packages/core/src/core/dom.ts`             | Shadow roots and same-origin frames: use `isElement`, `parentOf`, `withAncestors` and `elementAt` instead of `instanceof Element`, `parentElement`, `contains` and `elementFromPoint`. Internal                                  |
| Drag             | `packages/core/src/core/drag.ts`            | Events of a drag as a real mouse in Chrome sends them, with `setPointerCapture` simulated for the pressed element and its ancestors. Internal                                                                                    |
| Math             | `packages/core/src/core/utils.ts`           | Bezier curves, human path generation (`createHumanPath`, `generateHumanPath`)                                                                                                                                                    |
| Motion           | `packages/core/src/core/motion.ts`          | Duration of a move (Fitts's law), calm path for reduced motion, `nextFrame` with a timer fallback for background tabs. Internal, not exported                                                                                    |
| Targets          | `packages/core/src/core/targets.ts`         | What a target stands for: first visible match, function results, places without an element. Style-based visibility where there is no layout (jsdom)                                                                              |
| Movement         | `packages/core/src/core/movement.ts`        | Tells when an element moves for any reason with observers, so that the cursor stays on it without polling. No-op in jsdom                                                                                                        |
| Press            | `packages/core/src/core/press.ts`           | Hears a person press a control by pointer or keyboard, also when no `click` follows. Internal; plugins use `cursor.listenForPress()`                                                                                             |
| Plugin API       | `packages/core/src/plugins/`                | `CursorPlugin` interface; core plugins: Theme, Indicator, Ripple, ClickSound, Logging, Say, Speech, Prompt. TTS providers (`ttsEndpoint`, `ttsStatic`, `createSpeechKey`) live in `plugins/tts.ts`                               |
| TTS Server       | `packages/tts/`                             | `@cursor.js/tts`: `createTTSHandler` for the `ttsEndpoint` protocol, Gemini/OpenAI/AI Gateway adapters, memory and file caches. Server-side, no DOM                                                                              |
| Extra Plugins    | `packages/plugins/`                         | Trail, Particle, Outline, Spotlight, Floating, WaitForUser plugins and cursor themes (`./cursors`); browser global `CursorJsPlugins`                                                                                             |
| Remotion         | `packages/remotion/`                        | `cursorScript()` (timing, independent of layout), `<CursorStage>` (measures targets in frozen, invisible copies) and `useCursor()`. Every frame is a pure function of the frame number: no effects over time, no `Math.random()` |
| Website          | `apps/docs/`                                | Static TanStack Start site: home page, fumadocs content, demos, `/create` builder, shadcn registry, feedback form                                                                                                                |
| Chrome Extension | `apps/chrome-extension/`                    | MV3 extension built with Vite (`service-worker.ts`, popup, side panel) — demo editor for Cursor.js sequences                                                                                                                     |

Public exports are gated through `packages/core/src/index.ts`. Any new export must be added there.

### The website (`apps/docs`)

`apps/docs` is the whole product website: home page, fumadocs content, demos, the `/create` builder and a shadcn-style component registry (`registry.json` + `registry/`, built to `public/r`). The build renders every page to `dist/client`; there is **no server**, database, accounts or payments, and no environment variables are needed. Read `apps/docs/AGENTS.md` before writing app code: it says how pages get into the build and mandates `<auto-type-table>` for documenting options. Redirects from old addresses are in `apps/docs/vercel.json`.

The home page has one resident cursor (`src/components/home/resident.ts`) that follows the visitor: it plays tic-tac-toe in the hero, points at the skill file in `SkillSection.tsx`, does the jobs from `jobs.ts` in the workshop (the code panel shows the same list it runs), and writes the script in the playground. A scene must call `resident.leave()` when its targets scroll out of view, or the cursor pulls the page back to them. The video follows the scrolling and shows the steps from `invite-steps.json`, which `pnpm --filter video render:scrub` writes together with the video. `tour.ts` is the narrated tour; the resident cursor goes away while it runs. The tour drives the todo app and the "Love it or hate it?" form, so keep their element IDs (`#todo-input`, `#todo-add`, `#todo-check-N`, `#todo-delete-N`, `#feedback-love`, `#feedback-hate`, `#feedback-message`, `#feedback-submit`). The form opens a prefilled GitHub Discussion (category `general`) and stores nothing.

The hosted Gemini TTS service was retired; narration recorded with it is still served from the Vercel Blob store through the `/voices/*` rewrite. The site's own demos play files from `public/voices` with `ttsStatic('/voices')` (see `src/lib/site-voice.ts`). To record missing lines, run `pnpm --filter docs dev` with `AI_GATEWAY_API_KEY` (or a pulled `VERCEL_OIDC_TOKEN`, or `GEMINI_API_KEY`) set, play the demos, and commit the new files. The recorder (`apps/docs/scripts/voice-recorder.ts`) is part of the dev server only.

## Critical Conventions

**No recursive `this.wait()` inside action methods.** The `Cursor` class has a promise queue; calling `this.wait()` from within an action pushes a new event to the _tail_ of the queue, causing an infinite loop. Use raw `setTimeout` inside a `new Promise(...)` instead.

**Plugins add methods to the cursor, not to its prototype.** In `install(cursor)` write `cursor.say = … cursor.addStep(…)`. All cursors of a page share the prototype, so there the last plugin would answer for every cursor.

**Strict Vanilla JS in core.** `packages/core` must not import any framework library (React, Vue, etc.). Use native DOM APIs only. Strict DOM typings are required (`HTMLInputElement`, `MouseEventInit`, etc.) — no implicit `any`.

**React 16+ input hack.** `EventDispatcher.ts` already overrides React's native value setter to trigger reliable `input`/`change` simulation. Don't reimplement this elsewhere.

**jsdom layout mocking.** In Vitest tests, `getBoundingClientRect` always returns zeros. Always mock it when a test depends on element position.

**Speech keys must match.** `createSpeechKey` exists twice, in `packages/core/src/plugins/tts.ts` (browser) and `packages/tts/src/key.ts` (server). Both tests pin the same reference hashes and `packages/tts/src/key.test.ts` compares the two; change them together or pre-generated voice files stop matching.

**TDD for the packages (core, plugins, tts, remotion).** Write failing Vitest tests first, then implement until green. TDD is optional for `apps/docs` and `refactor`/`chore`/`style` tasks.

## Skills Submodule (`packages/skills`)

`packages/skills` is a Git submodule — commit changes to it from inside `packages/skills/`, not from the root. `packages/plugins` is a regular workspace package: use the root git history and the root changeset config for it.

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

## Task Workflow (Slash Commands)

`.github/prompts/task.prompt.md` and `.github/prompts/close.prompt.md` define the full development workflow (branch → implement → test → changeset → commit → PR). These are usable as Claude Code custom slash commands if placed in `.claude/commands/`.

Custom development skills (git-flow-branch-creator, tdd, git-commit, creating-changesets, etc.) are located in `.agents/skills/`.
