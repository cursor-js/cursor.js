import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '../core/Cursor.js';
import { SayPlugin } from './SayPlugin.js';

class FloatingProviderPlugin {
  name = 'floating';
  private positioner: any;
  constructor(positioner: any) {
    this.positioner = positioner;
  }
  install() {}
  getSayPositioner() {
    return this.positioner;
  }
}

describe('SayPlugin', () => {
  let cursor: Cursor;
  let rectSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    cursor = new Cursor();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    cursor.destroy();
    rectSpy?.mockRestore();
  });

  it('should add say method to cursor', () => {
    cursor.use(new SayPlugin());
    expect(typeof (cursor as any).say).toBe('function');
  });

  it('should create a speech bubble when say is called', async () => {
    cursor.use(new SayPlugin());

    (cursor as any).say('Hello world', { duration: 50 }); // Reduce duration for test

    // Wait a bit for DOM update
    await new Promise((resolve) => setTimeout(resolve, 30));

    const bubble = document.querySelector('.cursor-js-speech-bubble');
    expect(bubble).not.toBeNull();
    expect(bubble?.textContent).toBe('Hello world');

    // Wait for the cursor queue to finish and the bubble to fade out
    await new Promise((resolve) => setTimeout(resolve, 300));
  });

  it.each([true, false])(
    'removes the bubble when the sequence is cancelled (waitUntilFinished: %s)',
    async (waitUntilFinished) => {
      cursor.use(new SayPlugin());
      const said = cursor.say('A long story', { duration: 60_000, waitUntilFinished }).wait(60_000);
      const bubble = () => document.querySelector('.cursor-js-speech-bubble');
      await vi.waitFor(() => expect(bubble()).not.toBeNull());

      cursor.cancel();
      await said.finished;
      expect(bubble()).toBeNull();

      await cursor.say('Another one', { duration: 60_000 }).finished;
      expect(bubble()?.textContent).toBe('Another one');
    },
  );

  it('uses the options of the cursor that speaks', async () => {
    cursor.use(new SayPlugin({ defaultPosition: 'center' }));
    const other = new Cursor().use(new SayPlugin({ defaultPosition: 'subtitle' }));

    await cursor.say('from one', { duration: 5000 }).finished;
    await other.say('from two', { duration: 5000 }).finished;

    const bubbles = Array.from(document.querySelectorAll('.cursor-js-speech-bubble'));
    expect(bubbles.map((bubble) => [bubble.textContent, bubble.classList[1]])).toEqual([
      ['from one', 'cursor-js-speech-bubble-center'],
      ['from two', 'cursor-js-speech-bubble-subtitle'],
    ]);
    other.destroy();
  });

  it('is painted on its own, so that the page is not painted again while it moves', async () => {
    cursor.use(new SayPlugin());

    await cursor.say('Hello', { duration: 5000 }).finished;

    const bubble = document.querySelector<HTMLElement>('.cursor-js-speech-bubble')!;
    expect(bubble.style.willChange).toBe('transform');
  });

  it('removes the previous bubble when a new say call starts', async () => {
    cursor.use(new SayPlugin());

    cursor.say('First line', { duration: 10_000 }).say('Second line', { duration: 50 });
    await cursor.finished;

    const bubbles = Array.from(document.querySelectorAll('.cursor-js-speech-bubble'));

    expect(bubbles).toHaveLength(1);
    expect(bubbles[0].textContent).toBe('Second line');
  });

  it('keeps cursor speech bubbles inside the viewport', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 320 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 240 });
    Object.defineProperty(window, 'scrollX', { configurable: true, value: 0 });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });

    cursor.cursor.el.getBoundingClientRect = () =>
      ({
        left: 300,
        top: 220,
        right: 320,
        bottom: 240,
        width: 20,
        height: 20,
        x: 300,
        y: 220,
        toJSON: () => {},
      }) as DOMRect;

    rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.classList.contains('cursor-js-speech-bubble')) {
        return {
          left: 0,
          top: 0,
          right: 140,
          bottom: 48,
          width: 140,
          height: 48,
          x: 0,
          y: 0,
          toJSON: () => {},
        } as DOMRect;
      }

      return {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        toJSON: () => {},
      } as DOMRect;
    });

    cursor.use(new SayPlugin());
    cursor.say('Near the edge', { duration: 1000 });
    await cursor.finished;

    const bubble = document.querySelector<HTMLElement>('.cursor-js-speech-bubble');
    expect(bubble).not.toBeNull();
    expect(Number.parseFloat(bubble?.style.left || '0')).toBeLessThanOrEqual(172);
    expect(Number.parseFloat(bubble?.style.top || '0')).toBeLessThanOrEqual(184);
  });

  it('uses a custom positioner when one is provided', async () => {
    const cleanup = vi.fn();
    const positioner = vi.fn(({ bubbleElement }) => {
      bubbleElement.style.left = '12px';
      bubbleElement.style.top = '34px';
      return cleanup;
    });

    cursor.use(new SayPlugin({ positioner }));
    cursor.say('Custom position', { duration: 1, waitUntilFinished: true });
    await cursor.finished;

    expect(positioner).toHaveBeenCalledOnce();
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it('uses the floating provider positioner when installed', async () => {
    const cleanup = vi.fn();
    const positioner = vi.fn(({ bubbleElement }) => {
      bubbleElement.style.left = '56px';
      bubbleElement.style.top = '78px';
      return cleanup;
    });

    cursor.use(new FloatingProviderPlugin(positioner) as any);
    cursor.use(new SayPlugin());
    cursor.say('Floating provider', { duration: 1, waitUntilFinished: true });
    await cursor.finished;

    expect(positioner).toHaveBeenCalledOnce();
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it('stays with a cursor that is fixed to the screen', async () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1000);
    const fixedCursor = new Cursor({ position: 'fixed' }).use(new SayPlugin());
    fixedCursor.cursor.el.getBoundingClientRect = () => new DOMRect(100, 200, 16, 16);

    void fixedCursor.say('Hello').finished.then(() => {});

    const element = await vi.waitFor(() => {
      const found = document.querySelector<HTMLElement>('.cursor-js-speech-bubble');
      expect(found?.style.left).toBe('130px');
      return found!;
    });
    expect(element.style).toMatchObject({ position: 'fixed', top: '190px' });

    fixedCursor.destroy();
    vi.restoreAllMocks();
  });
});
