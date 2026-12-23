import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { OutlinePlugin } from './OutlinePlugin.js';

/* DOM mock (mocking getBoundingClientRect is required) */
beforeEach(() => {
  document.body.innerHTML = '<div id="target" style="width: 100px; height: 100px;"></div>';
  const target = document.getElementById('target')!;
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
    width: 100,
    height: 100,
    top: 50,
    left: 50,
    bottom: 150,
    right: 150,
    x: 50,
    y: 50,
    toJSON: () => {},
  });

  vi.useFakeTimers();
});

/** jsdom has no layout: gives a box to every element outside `[data-hidden]`. */
function mockLayout() {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    const boxes = this.closest('[data-hidden]') ? [] : [new DOMRect(0, 0, 10, 10)];
    return boxes as unknown as DOMRectList;
  });
}

describe('OutlinePlugin', () => {
  it('outlines the visible match of a selector, like the cursor', async () => {
    mockLayout();
    const target = document.getElementById('target')!;
    target.classList.add('title');
    document.body.insertAdjacentHTML('afterbegin', '<div data-hidden><p class="title"></p></div>');
    const cursor = new Cursor().use(new OutlinePlugin({ resolution: 2 }));

    cursor.outlineCircle('.title', { duration: 10 });
    await vi.runAllTimersAsync();

    expect(target.getBoundingClientRect).toHaveBeenCalled();
  });

  it('should install outline plugins onto cursor instance', () => {
    const cursor = new Cursor();
    cursor.use(new OutlinePlugin());

    expect(cursor.outlineCircle).toBeDefined();
    expect(cursor.outlineUnderline).toBeDefined();
  });

  it('should execute outlineCircle and simulate movement', async () => {
    const cursor = new Cursor();
    const plugin = new OutlinePlugin({ resolution: 2 });
    cursor.use(plugin);

    const moveSpy = vi.spyOn(cursor.cursor, 'moveTo');

    cursor.outlineCircle('#target', { duration: 10 });

    await vi.runAllTimersAsync();

    expect(moveSpy).toHaveBeenCalled();
  });

  it('moves the cursor that it was called on, not another one', async () => {
    const cursor = new Cursor().use(new OutlinePlugin({ resolution: 2 }));
    const other = new Cursor().use(new OutlinePlugin({ resolution: 2 }));
    const moved = vi.spyOn(cursor.cursor, 'moveTo');
    const otherMoved = vi.spyOn(other.cursor, 'moveTo');

    cursor.outlineCircle('#target', { duration: 10 }).outlineUnderline('#target', { duration: 10 });
    await vi.runAllTimersAsync();

    expect(moved).toHaveBeenCalled();
    expect(otherMoved).not.toHaveBeenCalled();
  });

  it('should execute outlineUnderline with loopCount', async () => {
    const cursor = new Cursor();
    const plugin = new OutlinePlugin({ resolution: 2 });
    cursor.use(plugin);

    const moveSpy = vi.spyOn(cursor.cursor, 'moveTo');

    cursor.outlineUnderline('#target', { duration: 10, loopCount: 2 });

    await vi.runAllTimersAsync();

    expect(moveSpy).toHaveBeenCalled();
  });

  it('should stop drawing when destroyed', async () => {
    const cursor = new Cursor();
    const plugin = new OutlinePlugin({ resolution: 10 });
    cursor.use(plugin);

    cursor.outlineCircle('#target', { duration: 1000 });

    // Yarı yolda yok et
    setTimeout(() => {
      cursor.destroy();
    }, 200);

    await vi.runAllTimersAsync();

    // Destroy edildikten sonra move bitmiş olmalı, tam adım atmamış olmalı
    expect(plugin['isDestroyed']).toBe(true);
  });
});
