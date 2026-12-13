import { afterEach, describe, expect, it, vi } from 'vitest';
import { findElement } from './targets.js';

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
