import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GhostCursor } from './GhostCursor.js';

describe('GhostCursor', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    if (!window.requestAnimationFrame) {
      Object.defineProperty(window, 'requestAnimationFrame', {
        value: (callback: FrameRequestCallback) => {
          callback(16);
          return 1;
        },
        writable: true,
      });
    }
  });

  it('creates DOM elements and SVGs on init', () => {
    const cursor = new GhostCursor();
    expect(cursor.el).toBeTruthy();
    expect(cursor.el.tagName).toBe('DIV');
    expect(document.body.contains(cursor.el)).toBe(true);
  });

  it('moves cursor to relative absolute coordinates', () => {
    const cursor = new GhostCursor();
    cursor.moveTo(100, 200);

    expect(cursor.x).toBe(100);
    expect(cursor.y).toBe(200);
    // Absolute position check
    expect(cursor.el.style.transform).toBe('translate(100px, 200px) scale(1)');
  });

  it('is shown at its place at once, not behind it', () => {
    expect(new GhostCursor().el.style.transition).not.toContain('transform');
  });

  it('can scale the cursor size', () => {
    const cursor = new GhostCursor();
    cursor.setSize(2.5);
    cursor.moveTo(100, 200);

    expect(cursor.el.style.transform).toBe('translate(100px, 200px) scale(2.5)');
    expect(cursor.scale).toBe(2.5);
  });

  it('uses the provided initial position and fades in after mount', () => {
    let revealFrame: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
      (callback: FrameRequestCallback) => {
        revealFrame = callback;
        return 1;
      },
    );

    const cursor = new GhostCursor({ initialX: 50, initialY: 75 });

    expect(cursor.x).toBe(50);
    expect(cursor.y).toBe(75);
    expect(cursor.el.style.transform).toBe('translate(50px, 75px) scale(1)');
    expect(cursor.el.style.opacity).toBe('0');

    expect(revealFrame).toBeTypeOf('function');
    revealFrame!(16);

    expect(cursor.el.style.opacity).toBe('1');
  });

  it('stays at its place on the screen with a fixed position', () => {
    const scroll = { x: 100, y: 1000 };
    vi.spyOn(window, 'scrollX', 'get').mockImplementation(() => scroll.x);
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll.y);

    const cursor = new GhostCursor({ initialX: 150, initialY: 1200, position: 'fixed' });
    expect(cursor.el.style.position).toBe('fixed');
    expect(cursor.el.style.transform).toBe('translate(50px, 200px) scale(1)');

    cursor.moveTo(300, 1100);
    expect(cursor.el.style.transform).toBe('translate(200px, 100px) scale(1)');
    expect([cursor.x, cursor.y]).toEqual([300, 1100]);

    // Like a mouse, it does not move with the page, so its position on the page changes.
    scroll.y = 1500;
    expect([cursor.x, cursor.y]).toEqual([300, 1600]);

    vi.restoreAllMocks();
  });

  it('places other elements in the same way as itself', () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1000);
    const bubble = document.createElement('div');

    new GhostCursor().place(bubble, 30, 1200);
    expect(bubble.style).toMatchObject({ position: 'absolute', left: '30px', top: '1200px' });

    new GhostCursor({ position: 'fixed' }).place(bubble, 30, 1200);
    expect(bubble.style).toMatchObject({ position: 'fixed', left: '30px', top: '200px' });

    vi.restoreAllMocks();
  });

  it('takes a z-index', () => {
    expect(new GhostCursor().el.style.zIndex).toBe('999999');
    expect(new GhostCursor({ zIndex: 5 }).el.style.zIndex).toBe('5');
  });

  it('removes elements on destroy', () => {
    const cursor = new GhostCursor();

    cursor.destroy();

    expect(document.body.contains(cursor.el)).toBe(false);
  });
});
