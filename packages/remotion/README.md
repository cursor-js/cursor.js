# @cursor.js/remotion

A cursor for [Remotion](https://www.remotion.dev) videos that moves, clicks and types like a person. Write what it does as a script; the package finds the elements and draws every frame.

![A cursor invites a person in a members list](https://raw.githubusercontent.com/cursor-js/cursor.js/main/.github/assets/demo.gif)

## Install

```bash
npm install @cursor.js/remotion
```

It needs `remotion` 4.0.342 or later. Remotion has its own license: it is free for individuals and small teams, and [larger companies need a company license](https://www.remotion.dev/license).

## Usage

```tsx
import { CursorStage, cursorScript, useCursor } from '@cursor.js/remotion';
import { Composition } from 'remotion';

const script = cursorScript().wait(500).type('#email', 'ada@example.com').click('#send').wait(1500);

function SignUp() {
  const cursor = useCursor();

  return (
    <form>
      <input id="email" value={cursor.typed('#email')} readOnly />
      <button id="send">Send</button>
      {cursor.clicks('#send') > 0 && <p>Check your inbox.</p>}
    </form>
  );
}

const Video = () => (
  <CursorStage script={script}>
    <SignUp />
  </CursorStage>
);

export const Root = () => (
  <Composition
    id="SignUp"
    component={Video}
    durationInFrames={script.durationInFrames(30)}
    fps={30}
    width={1280}
    height={720}
  />
);
```

In a video nothing receives events. The cursor does not click your button; your interface asks `useCursor()` what the cursor has done by this frame.

## The script

Each step returns a new script. Times are in milliseconds, as in `@cursor.js/core`.

| Step                           | What it does                                              |
| ------------------------------ | --------------------------------------------------------- |
| `.wait(ms)`                    | Lets time pass.                                           |
| `.hover(target, { duration })` | Moves to a target and stays there.                        |
| `.move({ x, y })`              | The same, for a position in the video.                    |
| `.click(target)`               | Moves to a target and clicks it.                          |
| `.type(target, text)`          | Clicks a target and types into it, one key after another. |
| `.say(text)`                   | Shows a bubble next to the cursor.                        |

A target is a CSS selector inside the stage or a position `{ x, y }`. A target only has to exist when the cursor arrives, so it can be in a menu that the click before opens.

`cursorScript({ from, speed, seed })` sets where the cursor starts, how fast it moves, and which curves it takes. `script.durationInFrames(fps)` is the length for your composition.

## What the interface can ask

| `useCursor()`              | Answer                                                          |
| -------------------------- | --------------------------------------------------------------- |
| `typed(target)`            | The text so far.                                                |
| `clicks(target)`           | How often it was clicked.                                       |
| `framesSinceClick(target)` | Frames since the last click or `null`, for `spring({ frame })`. |
| `isOver(target)`           | Whether the cursor is on it. Use it for hover styles.           |
| `isPressing(target)`       | Whether the button is held down on it.                          |

## Looks

`<CursorStage>` takes `size`, `ripple` and `theme`. A theme has the same format as `ThemePlugin`, so the cursors of `@cursor.js/plugins` fit:

```tsx
import { macosCursor, macosPointer, macosText } from '@cursor.js/plugins/cursors';

const theme = { default: macosCursor(), pointer: macosPointer(), text: macosText() };

<CursorStage script={script} theme={theme} size={2} ripple={{ color: 'rgba(0, 115, 79, 0.35)' }}>
```

`renderSaying` replaces the bubble of `.say()`.

## How it finds targets

To know where a target is when the cursor gets there, the stage renders its children once more, invisibly and frozen at that frame, measures the target and removes the copy. Two things follow:

- Children must render the same for the same frame, which Remotion asks for anyway.
- Put `<Audio>` and long `<Video>` next to the stage rather than inside it, so they are not loaded twice.

## License

MIT
