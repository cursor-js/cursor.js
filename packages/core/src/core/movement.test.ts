import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { observeMovement } from './movement.js';

/** jsdom has no layout, so the observers are stand-ins that the test triggers. */
class FakeObserver {
  static all: FakeObserver[] = [];
  connected = false;
  callback: () => void;
  options: IntersectionObserverInit;
  constructor(callback: () => void, options: IntersectionObserverInit = {}) {
    this.callback = callback;
    this.options = options;
    FakeObserver.all.push(this);
  }
  observe() {
    this.connected = true;
  }
  disconnect() {
    this.connected = false;
  }
}
class FakeIntersectionObserver extends FakeObserver {}
class FakeResizeObserver extends FakeObserver {}

describe('observeMovement', () => {
  let element: HTMLElement;
  let box: DOMRect;
  const onMove = vi.fn();
  const live = (type: typeof FakeObserver) =>
    FakeObserver.all.filter((observer) => observer instanceof type && observer.connected);

  beforeEach(() => {
    FakeObserver.all = [];
    onMove.mockReset();
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
    element = document.createElement('div');
    box = new DOMRect(100.5, 200, 80, 40);
    element.getBoundingClientRect = () => box;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('watches exactly the box of the element', () => {
    observeMovement(element, onMove);

    const [observer] = live(FakeIntersectionObserver);
    expect(observer.options.rootMargin).toBe('-200px -819px -560px -100px');
  });

  it('reports a move and watches the new box', () => {
    observeMovement(element, onMove);
    const [first] = live(FakeIntersectionObserver);
    first.callback(); // Browsers report once at the start
    expect(onMove).not.toHaveBeenCalled();

    box = new DOMRect(100, 500, 80, 40);
    first.callback();

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(first.connected).toBe(false);
    expect(live(FakeIntersectionObserver)).toHaveLength(1);
    expect(live(FakeIntersectionObserver)[0].options.rootMargin).toMatch(/^-500px/);
  });

  it('notices a move that happened before the first report', () => {
    observeMovement(element, onMove);
    box = new DOMRect(100, 500, 80, 40);
    live(FakeIntersectionObserver)[0].callback();

    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('reports a new size, and an element that comes back after it was hidden', () => {
    observeMovement(element, onMove);
    const [size] = live(FakeResizeObserver);

    box = new DOMRect(0, 0, 0, 0);
    size.callback();
    expect(live(FakeIntersectionObserver)).toHaveLength(0);

    box = new DOMRect(100, 300, 80, 40);
    onMove.mockReset();
    size.callback();
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(live(FakeIntersectionObserver)).toHaveLength(1);
  });

  it('stops', () => {
    const stop = observeMovement(element, onMove);
    stop();

    expect(FakeObserver.all.filter((observer) => observer.connected)).toEqual([]);
  });

  it('does nothing where the observers do not exist', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('ResizeObserver', undefined);

    expect(() => observeMovement(element, onMove)()).not.toThrow();
  });
});
