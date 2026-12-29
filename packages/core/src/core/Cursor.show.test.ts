import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, type CursorOptions } from './Cursor.js';

describe('Showing without touching', () => {
  let cursor: Cursor;
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  function make(options: CursorOptions = {}) {
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, humanize: false, ...options });
    return cursor;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<button id="a"></button><button id="b"></button>';
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return new DOMRect(this.id === 'a' ? 100 : 300, this.id === 'a' ? 100 : 5000, 80, 40);
    });
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  describe('point()', () => {
    it('goes to an element that notices nothing', async () => {
      const noticed = vi.fn();
      for (const type of ['pointerover', 'pointerenter', 'pointermove', 'mouseenter']) {
        $('#a').addEventListener(type, noticed);
      }
      make().point('#a');
      await advance(1000);

      expect([cursor.cursor.x, cursor.cursor.y]).toEqual([140, 120]);
      expect(noticed).not.toHaveBeenCalled();
      expect($('#a').classList.contains('actor-hover')).toBe(false);
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });

    it('leaves what it was on', async () => {
      const left = vi.fn();
      $('#a').addEventListener('pointerleave', left);
      make().hover('#a').point('#b');
      await advance(2000);

      expect(left).toHaveBeenCalledOnce();
    });

    it('scrolls to an element that is out of view', async () => {
      make().point('#b');
      await advance(1000);

      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([$('#b')]);
    });

    it('points at a place and fails for a target that is missing', async () => {
      await make().point({ getBoundingClientRect: () => new DOMRect(10, 20, 0, 0) });
      await advance(100);
      expect([cursor.cursor.x, cursor.cursor.y]).toEqual([10, 20]);

      await expect(cursor.point('#missing').finished).rejects.toThrow('#missing');
    });
  });

  describe('pressDelay', () => {
    async function timeToPress(sequence: () => void) {
      let pressed = Number.NaN;
      $('#a').addEventListener('pointerdown', () => (pressed = performance.now()));
      const start = performance.now();
      sequence();
      await advance(3000);
      return pressed - start;
    }

    it.each([
      [undefined, 300],
      [0, 0],
      [800, 800],
    ])('with %s presses %s ms after it arrived', async (pressDelay, expected) => {
      make({ pressDelay });
      const time = await timeToPress(() => cursor.click('#a'));

      expect(time).toBeGreaterThanOrEqual(expected);
      expect(time).toBeLessThan(expected + 40);
    });

    it('changes with setState()', async () => {
      make();
      const time = await timeToPress(() => cursor.setState({ pressDelay: 50 }).click('#a'));
      expect(time).toBeLessThan(90);
    });
  });

  describe('hide() and show()', () => {
    it('hides a cursor that was just made', async () => {
      make().hide();
      await advance(1000);
      expect(cursor.cursor.el.style.opacity).toBe('0');

      cursor.show();
      await advance(1000);
      expect(cursor.cursor.el.style.opacity).toBe('1');
    });

    it('goes on when it is gone', async () => {
      const after = vi.fn();
      make().hide().do(after);
      await advance(100);
      expect(after).not.toHaveBeenCalled();
      await advance(200);
      expect(after).toHaveBeenCalledOnce();
    });
  });

  describe('the pulse of waitForPress()', () => {
    const effect = { getComputedTiming: () => ({ currentIteration: 2 }), updateTiming: vi.fn() };
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      effect.updateTiming.mockClear();
      animate = vi.fn(() => ({ effect }));
      Element.prototype.animate = animate as unknown as Element['animate'];
      const KeyframeEffect = function () {};
      KeyframeEffect.prototype.composite = 'add';
      vi.stubGlobal('KeyframeEffect', KeyframeEffect);
    });

    afterEach(() => {
      delete (Element.prototype as Partial<Element>).animate;
      vi.unstubAllGlobals();
    });

    it('shows that it is the turn of the person, until they press', async () => {
      make().waitForPress('#a');
      await advance(500);

      expect(animate.mock.contexts).toEqual([cursor.cursor.el]);
      expect(animate.mock.calls[0][1]).toMatchObject({ iterations: Infinity, composite: 'add' });
      expect(effect.updateTiming).not.toHaveBeenCalled();

      $('#a').click();
      await advance(500);
      // It ends with the beat that it is in, so the size does not jump.
      expect(effect.updateTiming.mock.calls).toEqual([[{ iterations: 3 }]]);
    });

    it('stops when the wait is cancelled', async () => {
      make().waitForPress('#a');
      await advance(500);
      cursor.cancel();
      await advance(10);

      expect(effect.updateTiming).toHaveBeenCalledOnce();
    });

    it.each([
      ['with `pulse: false`', {}, { pulse: false }],
      ['with calm motion', { reducedMotion: 'calm' as const }, {}],
    ])('is not there %s', async (_when, options, wait) => {
      make(options).waitForPress('#a', wait);
      await advance(1000);
      expect(animate).not.toHaveBeenCalled();
    });

    it('is not there where a browser would put the cursor somewhere else', async () => {
      vi.stubGlobal('KeyframeEffect', class {});
      make().waitForPress('#a');
      await advance(1000);
      expect(animate).not.toHaveBeenCalled();
    });
  });
});
