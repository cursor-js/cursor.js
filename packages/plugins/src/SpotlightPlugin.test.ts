import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { SpotlightPlugin } from './SpotlightPlugin.js';

beforeEach(() => {
  document.body.innerHTML = '<button id="target">Target</button>';
  const target = document.querySelector<HTMLElement>('#target');
  target!.getBoundingClientRect = () =>
    ({
      left: 100,
      top: 60,
      right: 220,
      bottom: 110,
      width: 120,
      height: 50,
      x: 100,
      y: 60,
      toJSON: () => {},
    }) as DOMRect;
});

/** jsdom has no layout: gives a box to every element outside `[data-hidden]`. */
function mockLayout() {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    const boxes = this.closest('[data-hidden]') ? [] : [new DOMRect(0, 0, 10, 10)];
    return boxes as unknown as DOMRectList;
  });
}

describe('SpotlightPlugin', () => {
  it('lights the visible match of a selector, like the cursor', async () => {
    mockLayout();
    document.querySelector('#target')!.classList.add('action');
    document.body.insertAdjacentHTML(
      'afterbegin',
      '<div data-hidden><button class="action"></button></div>',
    );
    const cursor = new Cursor().use(new SpotlightPlugin());

    await cursor.spotlight('.action', { padding: 0 }).finished;

    vi.restoreAllMocks();
    expect(document.querySelector<HTMLElement>('.cursor-js-spotlight')?.style.left).toBe('100px');
  });

  it('installs spotlight helpers onto the cursor', () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    expect(typeof cursor.spotlight).toBe('function');
    expect(typeof cursor.removeSpotlight).toBe('function');
  });

  it('renders a spotlight around a target element', async () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    cursor.spotlight('#target', { padding: 10 });
    await cursor.finished;

    const spotlight = document.querySelector<HTMLElement>('.cursor-js-spotlight');
    expect(spotlight).not.toBeNull();
    expect(spotlight?.style.left).toBe('90px');
    expect(spotlight?.style.top).toBe('50px');
    expect(spotlight?.style.width).toBe('140px');
    expect(spotlight?.style.height).toBe('70px');
  });

  it('removes the spotlight when requested', async () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    cursor.spotlight('#target').removeSpotlight();
    await cursor.finished;

    expect(document.querySelector('.cursor-js-spotlight')).toBeNull();
  });

  it('hides the spotlight when the target cannot be resolved', async () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    cursor.spotlight('#target').spotlight('#missing-target');
    await cursor.finished;

    expect(document.querySelector('.cursor-js-spotlight')).toBeNull();
  });
});
