import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, type CursorOptions } from './Cursor.js';

describe('Cursor and targets that move', () => {
  let cursor: Cursor;
  let target: HTMLElement;
  let box: DOMRect;
  let positions: Array<{ x: number; y: number }>;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  function create(options: CursorOptions = {}) {
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 400, ...options });
    positions = [];
    cursor.use({ name: 'recorder', install: () => {}, onMove: (x, y) => positions.push({ x, y }) });
  }
  const at = () => ({ x: cursor.cursor.x, y: cursor.cursor.y });

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="panel"><button id="target"></button></div>';
    target = document.querySelector('#target')!;
    box = new DOMRect(300, 100, 100, 40);
    target.getBoundingClientRect = () => box;
    Element.prototype.scrollIntoView = vi.fn();
    create();
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('steers towards a target that moves during the way, without a jump', async () => {
    cursor.hover('#target');
    await advance(200);
    box = new DOMRect(300, 400, 100, 40);
    await advance(400);

    expect(at()).toEqual({ x: 350, y: 420 });
    const steps = positions.slice(1).map((p, i) => Math.abs(p.y - positions[i].y));
    expect(Math.max(...steps)).toBeLessThan(80);
  });

  it('keeps its way when the target is hidden before it arrives', async () => {
    cursor.hover('#target');
    await advance(200);
    box = new DOMRect(0, 0, 0, 0);
    await advance(400);

    expect(at()).toEqual({ x: 350, y: 120 });
  });

  it('stays on the target when the layout changes during the next step', async () => {
    cursor.hover('#target').wait(2000);
    await advance(600);
    box = new DOMRect(300, 400, 100, 40);
    await advance(100);

    expect(at()).toEqual({ x: 350, y: 420 });
    expect(positions.at(-1)).toEqual({ x: 350, y: 420 });
  });

  it.each([
    ['a panel scrolls', () => document.querySelector('#panel')!.dispatchEvent(new Event('scroll'))],
    ['the window is resized', () => window.dispatchEvent(new Event('resize'))],
  ])('stays on the target when %s, also after the sequence', async (_name, change) => {
    cursor.hover('#target');
    await advance(1000);
    box = new DOMRect(300, 60, 100, 40);
    change();

    expect(at()).toEqual({ x: 350, y: 80 });
  });

  it('is on the target when it presses', async () => {
    const pressedAt: unknown[] = [];
    target.addEventListener('pointerdown', () => pressedAt.push(at()));
    cursor.click('#target');
    await advance(680); // Arrived and about to press
    box = new DOMRect(300, 400, 100, 40);
    await advance(400);

    expect(pressedAt).toEqual([{ x: 350, y: 420 }]);
  });

  it('follows a control while it waits for the press', async () => {
    cursor.waitForPress('#target');
    await advance(5000);
    box = new DOMRect(300, 400, 100, 40);
    await advance(100);

    expect(at()).toEqual({ x: 350, y: 420 });
  });

  it('lets go of the target when it moves to a place', async () => {
    cursor.hover('#target').move(10, 20).wait(1000);
    await advance(700);
    box = new DOMRect(300, 400, 100, 40);
    window.dispatchEvent(new Event('resize'));
    await advance(100);

    expect(at()).toEqual({ x: 10, y: 20 });
  });

  it('stays where it is when the target is hidden or removed', async () => {
    cursor.hover('#target').wait(2000);
    await advance(600);
    box = new DOMRect(0, 0, 0, 0);
    await advance(100);
    target.remove();
    await advance(100);

    expect(at()).toEqual({ x: 350, y: 120 });
  });

  it('leaves no timers and listeners behind', async () => {
    cursor.hover('#target');
    await advance(1000);
    expect(vi.getTimerCount()).toBe(0);

    cursor.destroy();
    box = new DOMRect(300, 400, 100, 40);
    window.dispatchEvent(new Event('resize'));
    expect(at()).toEqual({ x: 350, y: 120 });
  });

  describe('scrolling into view', () => {
    const scrolled = () => vi.mocked(Element.prototype.scrollIntoView);

    it('scrolls when a panel hides the middle of the target', async () => {
      const panel = document.querySelector<HTMLElement>('#panel')!;
      panel.style.overflow = 'auto';
      panel.getBoundingClientRect = () => new DOMRect(200, 0, 300, 90);
      cursor.hover('#target');
      await advance(0);

      expect(scrolled()).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    });

    it('does not scroll for a fixed element or a container that clips nothing', async () => {
      const panel = document.querySelector<HTMLElement>('#panel')!;
      panel.getBoundingClientRect = () => new DOMRect(200, 0, 300, 90);
      cursor.hover('#target');
      await advance(1000);

      panel.style.overflow = 'hidden';
      target.style.position = 'fixed';
      cursor.hover('#target');
      await advance(1000);

      expect(scrolled()).not.toHaveBeenCalled();
    });

    it('scrolls at once for people who prefer reduced motion', async () => {
      create({ reducedMotion: 'calm' });
      box = new DOMRect(300, 5000, 100, 40);
      cursor.hover('#target');
      await advance(0);

      expect(scrolled()).toHaveBeenCalledWith({ behavior: 'instant', block: 'center' });
    });
  });

  it('passes position and zIndex on to the cursor element', () => {
    create({ position: 'fixed', zIndex: 2_147_483_647 });

    expect(cursor.cursor.el.style.position).toBe('fixed');
    expect(cursor.cursor.el.style.zIndex).toBe('2147483647');
  });
});
