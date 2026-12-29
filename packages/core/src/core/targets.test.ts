import { afterEach, describe, expect, it, vi } from 'vitest';
import { centerOf, findElement, isOutOfView } from './targets.js';

describe('findElement', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  /** jsdom has no layout: gives a box to every element that is not inside `[data-hidden]`. */
  function mockLayout() {
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      const boxes = this.closest('[data-hidden]') ? [] : [new DOMRect(0, 0, 10, 10)];
      return boxes as unknown as DOMRectList;
    });
  }

  it('returns an element as it is', () => {
    const element = document.createElement('div');
    expect(findElement(element)).toBe(element);
  });

  it('returns null when nothing matches', () => {
    expect(findElement('#missing')).toBeNull();
  });

  it.each([
    ['has no box', '<div data-hidden><a id="first"></a></div>'],
    ['is inside an inert part', '<div inert><a id="first"></a></div>'],
    ['has visibility: hidden', '<div style="visibility: hidden"><a id="first"></a></div>'],
  ])('skips a match that %s', (_reason, hidden) => {
    mockLayout();
    document.body.innerHTML = `${hidden}<a id="second"></a><a id="third"></a>`;

    expect(findElement('a')?.id).toBe('second');
  });

  it('skips matches that a style hides where there is no layout, as in jsdom', () => {
    document.body.innerHTML =
      '<div style="display: none"><a id="first"></a></div><a id="second"></a>';

    expect(findElement('a')?.id).toBe('second');
  });

  it('falls back to the first match when none is visible', () => {
    mockLayout();
    document.body.innerHTML = '<div data-hidden><a id="first"></a><a id="second"></a></div>';

    expect(findElement('a')?.id).toBe('first');
  });
});

describe('isOutOfView', () => {
  const { innerWidth: width, innerHeight: height } = window;

  function box(x: number, y: number, w: number, h: number) {
    const element = document.body.appendChild(document.createElement('div'));
    element.getBoundingClientRect = () => new DOMRect(x, y, w, h);
    return element;
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each([
    ['in the window', 10, 10, 100, 40, false],
    ['partly above the window', 10, -10, 100, 40, true],
    ['partly below it', 10, height - 20, 100, 40, true],
    ['partly beside it', width - 20, 10, 100, 40, true],
    ['taller than the window, with its middle in view', 10, 20, 100, height * 1.5, false],
    ['taller than the window, with its middle below', 10, height - 100, 100, height * 2, true],
    ['taller than the window, with its middle above', 10, -height * 2, 100, height * 2, true],
    ['taller than the window and partly beside it', width - 20, 20, 100, height * 1.5, true],
    ['wider than the window, with its middle in view', -100, 10, width + 200, 40, false],
  ])('knows an element that is %s', (_where, x, y, w, h, expected) => {
    expect(isOutOfView(box(x, y, w, h))).toBe(expected);
  });
});

describe('centerOf', () => {
  function link(box: DOMRect, ...parts: DOMRect[]) {
    const element = document.body.appendChild(document.createElement('a'));
    element.getBoundingClientRect = () => box;
    element.getClientRects = () => parts as unknown as DOMRectList;
    return element;
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('is on a part of a link that wraps, not in the gap between its parts', () => {
    // The end of the first line and the start of the second.
    const wrapped = link(
      new DOMRect(0, 0, 400, 40),
      new DOMRect(340, 0, 60, 20),
      new DOMRect(0, 20, 100, 20),
    );
    expect(centerOf(wrapped)).toEqual({ x: 50, y: 30 });
  });

  it('is the middle of the box when a part is there', () => {
    const box = new DOMRect(0, 0, 400, 60);
    expect(centerOf(link(box, new DOMRect(340, 0, 60, 20), new DOMRect(0, 20, 400, 20)))).toEqual({
      x: 200,
      y: 30,
    });
    // Around a block, a link has parts without a size.
    expect(centerOf(link(box, new DOMRect(0, 0, 0, 0), new DOMRect(0, 60, 0, 0)))).toEqual({
      x: 200,
      y: 30,
    });
  });
});
