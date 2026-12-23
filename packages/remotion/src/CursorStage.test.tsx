import { Thumbnail } from '@remotion/player';
import { cleanup, render, waitFor } from '@testing-library/react';
import { Sequence } from 'remotion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CursorStage, cursorScript, useCursor, type CursorScript } from './index.js';

const FPS = 30;

/** jsdom has no layout. Elements say where they are with `data-box="left top width height"`. */
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, width, height] = (this.getAttribute('data-box') ?? '0 0 1000 500')
      .split(' ')
      .map(Number);
    return new DOMRect(x, y, width, height);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function App() {
  const cursor = useCursor();
  const isOpen = cursor.clicks('#menu') > 0 && cursor.clicks('#item') === 0;
  return (
    <>
      <button id="menu" data-box="100 100 40 20">
        {cursor.isPressing('#menu') ? 'pressed' : 'up'}
      </button>
      {isOpen && <a id="item" data-box="100 200 80 20" />}
      <input id="name" data-box="500 300 200 40" value={cursor.typed('#name')} readOnly />
    </>
  );
}

function show(script: CursorScript, ms: number, content = <App />) {
  const Video = () => <CursorStage script={script}>{content}</CursorStage>;
  const { container } = render(
    <Thumbnail
      component={Video}
      frameToDisplay={Math.ceil((ms * FPS) / 1000)}
      compositionWidth={1000}
      compositionHeight={500}
      durationInFrames={script.durationInFrames(FPS) + 300}
      fps={FPS}
      noSuspense
      errorFallback={({ error }) => error.message}
    />,
  );
  const cursor = () => {
    const element = container.querySelector<HTMLElement>('[data-cursor-type]');
    const [, x, y] = element?.style.transform.match(/translate\((.+?)px, (.+?)px\)/) ?? [];
    return element && { x: Number(x), y: Number(y), type: element.dataset.cursorType };
  };
  return { container, cursor };
}

describe('CursorStage', () => {
  it('starts in the middle of the video', () => {
    expect(show(cursorScript().wait(100), 0).cursor()).toEqual({ x: 500, y: 250, type: 'default' });
  });

  it('is on the target when the move ends', () => {
    const { cursor } = show(cursorScript().hover('#menu', { duration: 500 }), 500);
    expect(cursor()).toEqual({ x: 120, y: 110, type: 'pointer' });
  });

  it('is on its way before that, at the same place every time', () => {
    const script = cursorScript().hover('#menu', { duration: 500 });
    const first = show(script, 250).cursor()!;
    cleanup();

    expect(first.x).toBeGreaterThan(120);
    expect(first.x).toBeLessThan(500);
    expect(show(script, 250).cursor()).toEqual(first);
  });

  it('knows targets that a click opens, before they are there', () => {
    const script = cursorScript().click('#menu').click('#item', { duration: 600 });
    const { startsAt } = { startsAt: script.places[2].arrivesAt - 600 };

    const { container, cursor } = show(script, startsAt + 300);
    expect(container.querySelectorAll('[aria-hidden] #item').length).toBeGreaterThan(0);
    expect(cursor()!.y).toBeGreaterThan(110);
    expect(cursor()!.y).toBeLessThan(210);
  });

  it('comes from targets that are gone', () => {
    const script = cursorScript().click('#menu').click('#item').hover('#name', { duration: 600 });
    const { cursor } = show(script, script.durationMs - 599);

    // The click on #item closed the menu, and the cursor still starts there.
    expect(cursor()!.x).toBeCloseTo(140, -1);
    expect(cursor()!.y).toBeCloseTo(210, -1);
  });

  it('removes the invisible copies when the layout is final', async () => {
    const { container, cursor } = show(cursorScript().hover('#menu', { duration: 500 }), 500);

    await waitFor(() => expect(container.querySelectorAll('#menu')).toHaveLength(1));
    expect(cursor()).toMatchObject({ x: 120, y: 110 });
  });

  it('types and presses', () => {
    const script = cursorScript().type('#name', 'Ada').click('#menu');
    const nameAt = (ms: number) => {
      const { container } = show(script, ms);
      const { value } = container.querySelector<HTMLInputElement>('#name')!;
      const { textContent } = container.querySelector('#menu')!;
      cleanup();
      return [value, textContent];
    };

    expect(nameAt(0)).toEqual(['', 'up']);
    expect(nameAt(script.presses[1].downAt)).toEqual(['Ada', 'pressed']);
    expect(nameAt(script.durationMs)).toEqual(['Ada', 'up']);
  });

  it('keeps the time of the stage inside a sequence', () => {
    const script = cursorScript().type('#name', 'Ada').wait(2000);
    const { container } = show(
      script,
      script.durationMs,
      <Sequence from={30} layout="none">
        <App />
      </Sequence>,
    );

    expect(container.querySelector<HTMLInputElement>('#name')!.value).toBe('Ada');
  });

  it('shows what the cursor says', () => {
    const script = cursorScript().say('Look here', { duration: 1000 }).wait(500);

    expect(show(script, 500).container.textContent).toContain('Look here');
    cleanup();
    expect(show(script, 1200).container.textContent).not.toContain('Look here');
  });

  it('names the target and the frame when nothing matches', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show(cursorScript().hover('#nope', { duration: 500 }), 100);

    await waitFor(() => expect(container.textContent).toMatch(/"#nope" at frame 15/));
  });
});

describe('useCursor', () => {
  it('counts the frames since a click', () => {
    const script = cursorScript().click('#menu').wait(1000);
    const Since = () => (
      <>
        <button id="menu" data-box="100 100 40 20" />
        <output>{String(useCursor().framesSinceClick('#menu')?.toFixed(1))}</output>
      </>
    );
    const at = (ms: number) => {
      const text = show(script, ms, <Since />).container.querySelector('output')!.textContent;
      cleanup();
      return text;
    };

    expect(at(0)).toBe('undefined');
    expect(Number(at(script.presses[0].upAt + 500))).toBeCloseTo(15, -0.5);
  });

  it('explains where it can be used', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Lost = () => <>{useCursor().clicks('#a')}</>;
    expect(() => render(<Lost />)).toThrow(/inside a <CursorStage>/);
  });
});
