import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, type CursorOptions } from './Cursor.js';

describe('Cursor targets', () => {
  let cursor: Cursor;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const at = () => ({ x: cursor.cursor.x, y: cursor.cursor.y });
  const create = (options: CursorOptions = {}) => {
    cursor = new Cursor({ startPoint: { x: 10, y: 20 }, moveDuration: 200, ...options });
  };

  /** Logs every pointer and mouse event that reaches an element inside `#app`. */
  function recordEvents() {
    const log: string[] = [];
    for (const type of ['pointerover', 'pointerenter', 'pointermove', 'mouseover', 'pointerdown']) {
      document.addEventListener(
        type,
        (event) => {
          if ((event.target as Element).closest?.('#app')) log.push(type);
        },
        true,
      );
    }
    return log;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="app"><button id="a"></button></div>';
    $('#a').getBoundingClientRect = () => new DOMRect(100, 100, 80, 40);
    Element.prototype.scrollIntoView = vi.fn();
    create();
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  describe('a place without an element', () => {
    let box: { x: number; y: number; width: number; height: number } | null;

    beforeEach(() => {
      box = { x: 300, y: 200, width: 100, height: 40 };
    });

    it.each([
      ['a function that returns a box', () => () => box],
      ['a virtual element', () => ({ getBoundingClientRect: () => box! })],
      [
        'a function that returns a virtual element',
        () => () => ({ getBoundingClientRect: () => box! }),
      ],
    ])('goes to %s and stays on it, also when nothing runs', async (_name, target) => {
      cursor.hover(target());
      await advance(500);
      expect(at()).toEqual({ x: 350, y: 220 });

      box = { x: 300, y: 500, width: 100, height: 40 };
      await advance(100);
      expect(at()).toEqual({ x: 350, y: 520 });
    });

    it('moves with it on every frame, not in jumps', async () => {
      const start = performance.now();
      box = { x: 300, y: 200, width: 100, height: 40 };
      cursor.hover(() => box);
      await advance(500);
      const seen = new Set<number>();
      cursor.use({ name: 'recorder', install: () => {}, onMove: (_x, y) => seen.add(y) });

      const slide = setInterval(() => (box!.y = 200 + (performance.now() - start) / 10), 5);
      await advance(500);
      clearInterval(slide);

      // 500 ms have about 31 frames; looking every 50 ms would show 10 places.
      expect(seen.size).toBeGreaterThan(24);
    });

    it('sends no events to what is below', async () => {
      const log = recordEvents();
      box = { x: 100, y: 100, width: 80, height: 40 };

      cursor.hover(() => $('#a').getBoundingClientRect());
      await advance(500);

      expect(at()).toEqual({ x: 140, y: 120 });
      expect(log).toEqual([]);
      expect($('#a').classList.contains('actor-hover')).toBe(false);
    });

    it('leaves the element it hovered before', async () => {
      cursor.hover('#a');
      await advance(500);
      const leave = vi.fn();
      $('#a').addEventListener('pointerleave', leave);

      cursor.hover(() => box);
      await advance(500);

      expect(leave).toHaveBeenCalledTimes(1);
    });

    it('accepts a point, a box without a size', async () => {
      cursor.hover(() => ({ x: 70, y: 80, width: 0, height: 0 }));
      await advance(500);

      expect(at()).toEqual({ x: 70, y: 80 });
    });

    it('stays where it is while the box is not there', async () => {
      cursor.hover(() => box);
      await advance(500);
      box = null;
      await advance(200);
      expect(at()).toEqual({ x: 350, y: 220 });

      box = { x: 0, y: 0, width: 100, height: 40 };
      await advance(100);
      expect(at()).toEqual({ x: 50, y: 20 });
    });

    it('can be a start point, a place to move to and something to wait for', async () => {
      create({ startPoint: () => box });
      expect(at()).toEqual({ x: 350, y: 220 });

      const ready = vi.fn();
      const place = box;
      box = null;
      void cursor
        .waitFor(() => box)
        .move(() => ({ x: 5, y: 5, width: 0, height: 0 }))
        .finished.then(ready);
      await advance(500);
      expect(ready).not.toHaveBeenCalled();

      box = place;
      await advance(200);
      expect(ready).toHaveBeenCalled();
      expect(at()).toEqual({ x: 5, y: 5 });
    });

    it('cannot be clicked', async () => {
      const failed = expect(
        // @ts-expect-error A place is not an element.
        cursor.click(() => box).finished,
      ).rejects.toThrow('click() needs an element, but the target is only a place on the page.');
      await advance(500);
      await failed;
    });

    it('stops looking after the cursor went elsewhere or was destroyed', async () => {
      const find = vi.fn(() => box);
      cursor.hover(find);
      await advance(500);
      cursor.move(1, 2);
      await advance(200);
      find.mockClear();
      await advance(1000);
      expect(find).not.toHaveBeenCalled();

      cursor.hover(find);
      await advance(500);
      cursor.destroy();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('a function that returns an element', () => {
    it('is called when the step runs and works like a selector', async () => {
      const find = vi.fn(() => document.querySelector('#late'));
      const clicked = vi.fn();
      cursor.waitFor(find).click(find);
      await advance(500);
      expect(clicked).not.toHaveBeenCalled();

      $('#app').insertAdjacentHTML('beforeend', '<button id="late"></button>');
      $('#late').getBoundingClientRect = () => new DOMRect(400, 100, 80, 40);
      $('#late').addEventListener('click', clicked);
      await advance(1500);

      expect(clicked).toHaveBeenCalledTimes(1);
      expect($('#late').classList.contains('actor-hover')).toBe(true);
      expect(at()).toEqual({ x: 440, y: 120 });
    });

    it('works for typing, presses and events', async () => {
      $('#app').insertAdjacentHTML('beforeend', '<input id="field" />');
      const field = () => $('#field') as HTMLInputElement;
      field().getBoundingClientRect = () => new DOMRect(400, 100, 80, 40);
      cursor.type(field, 'hi', { delay: 10 });
      await advance(2000);
      expect(field().value).toBe('hi');

      const done = vi.fn();
      void cursor
        .waitForPress(() => $('#a'))
        .waitForEvent(() => $('#a'), 'ready')
        .finished.then(done);
      await advance(500);
      $('#a').click();
      await advance(500);
      expect(done).not.toHaveBeenCalled();
      $('#a').dispatchEvent(new Event('ready'));
      await advance(100);
      expect(done).toHaveBeenCalled();
    });

    it('fails with a clear error when there is nothing', async () => {
      const failed = expect(cursor.hover(() => null).finished).rejects.toThrow(
        'Element not found: the target function returned nothing.',
      );
      await advance(100);
      await failed;
    });
  });

  describe('a function that throws', () => {
    let broken: boolean;
    const find = () => {
      if (broken) throw new Error('broken target');
      return null as { x: number; y: number; width: number; height: number } | null;
    };

    beforeEach(() => {
      broken = false;
    });

    it.each(['waitFor', 'waitForPress'] as const)('fails %s() instead of hanging', async (step) => {
      const failed = expect(cursor[step](find as () => Element | null).finished).rejects.toThrow(
        'broken target',
      );
      await advance(200);
      broken = true;
      await advance(200);
      await failed;

      // Nothing is left of the step that failed.
      expect(vi.getTimerCount()).toBe(0);
      const later = vi.fn(async () => {});
      cursor.addStep(later);
      await advance(100);
      expect(later).toHaveBeenCalled();
    });

    it('lets go of a place, and reports the error once', async () => {
      cursor.hover(() => find() ?? { x: 100, y: 100, width: 0, height: 0 });
      await advance(500);
      broken = true;

      await expect(advance(60)).rejects.toThrow('broken target');
      await advance(1000);
      expect(at()).toEqual({ x: 100, y: 100 });
    });
  });

  describe('a target that is gone', () => {
    it('keeps the cursor where it is when the target is removed before it leaves', async () => {
      $('#a').getBoundingClientRect = () => new DOMRect(100, 5000, 80, 40); // Has to scroll first
      const log = recordEvents();
      cursor.hover('#a');
      await advance(100);
      $('#a').getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
      $('#a').remove();
      await advance(2000);

      expect(at()).toEqual({ x: 10, y: 20 });
      expect(log).toEqual([]);
    });

    it.each(['hover', 'move'] as const)('%s() stays for an element without a box', async (step) => {
      $('#a').getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
      cursor[step]('#a');
      await advance(1000);

      expect(at()).toEqual({ x: 10, y: 20 });
    });

    it('does not press an element that was removed on the way', async () => {
      const pressed = vi.fn();
      document.addEventListener('pointerdown', pressed, true);
      document.addEventListener('pointerup', pressed, true);
      cursor.click('#a');
      await advance(100);
      $('#a').remove();
      await advance(2000);

      expect(pressed).not.toHaveBeenCalled();
    });
  });
});
