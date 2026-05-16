import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { FloatingWaitForUserPlugin } from './FloatingWaitForUserPlugin';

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

describe('FloatingWaitForUserPlugin', () => {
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

  it('positions the wait-for-user panel with Floating UI', async () => {
    cursor.use(new FloatingWaitForUserPlugin({ autoUpdate: false }));
    cursor.waitForUser({
      message: 'Positioned by Floating UI',
      resumeLabel: 'Continue',
    });
    await new Promise((resolve) => setTimeout(resolve, 30));
    await Promise.resolve();

    const panel = document.querySelector<HTMLElement>('.cursor-js-wait-for-user-panel');
    expect(panel).not.toBeNull();
    expect(floatingUi.computePosition).toHaveBeenCalledOnce();
    expect(panel?.style.position).toBe('fixed');
    expect(panel?.style.left).toBe('24px');
    expect(panel?.style.top).toBe('48px');

    panel?.querySelector('button')?.click();
    await cursor;
  });

  it('uses autoUpdate by default', async () => {
    cursor.use(new FloatingWaitForUserPlugin());
    cursor.waitForUser({
      message: 'Tracks layout changes',
      resumeLabel: 'Continue',
    });
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(floatingUi.autoUpdate).toHaveBeenCalledOnce();
    document
      .querySelector<HTMLElement>('.cursor-js-wait-for-user-panel')
      ?.querySelector('button')
      ?.click();
    await cursor;
  });
});
