import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor, SayPlugin } from '@cursor.js/core';
import { createFloatingSayPositioner } from './FloatingPlugin.js';

const floatingUi = vi.hoisted(() => ({
  computePosition: vi.fn(),
  autoUpdate: vi.fn(),
}));

vi.mock('@floating-ui/dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@floating-ui/dom')>();

  return {
    ...actual,
    computePosition: floatingUi.computePosition,
    autoUpdate: floatingUi.autoUpdate,
  };
});

describe('createFloatingSayPositioner', () => {
  let cursor: Cursor;

  beforeEach(() => {
    document.body.innerHTML = '';
    floatingUi.computePosition.mockResolvedValue({
      x: 24,
      y: 48,
      placement: 'top-start',
      strategy: 'fixed',
    });
    floatingUi.autoUpdate.mockImplementation(
      (_reference: Element, _floating: HTMLElement, update: () => void) => {
        update();
        return vi.fn();
      },
    );
    cursor = new Cursor();
  });

  afterEach(() => {
    cursor.destroy();
    vi.restoreAllMocks();
  });

  it('installs the say action with Floating UI positioning', async () => {
    cursor.use(new SayPlugin({ positioner: createFloatingSayPositioner({ autoUpdate: false }) }));
    cursor.say('Positioned by Floating UI', { duration: 1000 });
    await cursor.finished;
    await Promise.resolve();

    const bubble = document.querySelector<HTMLElement>('.cursor-js-speech-bubble');
    expect(bubble).not.toBeNull();
    expect(floatingUi.computePosition).toHaveBeenCalledOnce();
    expect(bubble?.style.position).toBe('fixed');
    expect(bubble?.style.left).toBe('24px');
    expect(bubble?.style.top).toBe('48px');
  });

  it('uses autoUpdate by default', async () => {
    cursor.use(new SayPlugin({ positioner: createFloatingSayPositioner() }));
    cursor.say('Tracks layout changes', { duration: 1000 });
    await cursor.finished;

    expect(floatingUi.autoUpdate).toHaveBeenCalledOnce();
  });
});
