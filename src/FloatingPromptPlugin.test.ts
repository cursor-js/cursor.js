import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { FloatingPromptPlugin } from './FloatingPromptPlugin';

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

describe('FloatingPromptPlugin', () => {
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

  it('installs the prompt action with Floating UI positioning', async () => {
    cursor.use(new FloatingPromptPlugin({ autoUpdate: false }));
    cursor.prompt('Positioned by Floating UI');
    await new Promise((resolve) => setTimeout(resolve, 30));
    await Promise.resolve();

    const prompt = document.querySelector<HTMLElement>('.cursor-js-prompt');
    expect(prompt).not.toBeNull();
    expect(floatingUi.computePosition).toHaveBeenCalledOnce();
    expect(prompt?.style.position).toBe('fixed');
    expect(prompt?.style.left).toBe('24px');
    expect(prompt?.style.top).toBe('48px');

    prompt?.querySelector('button')?.click();
  });

  it('uses autoUpdate by default', async () => {
    cursor.use(new FloatingPromptPlugin());
    cursor.prompt('Tracks layout changes');
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(floatingUi.autoUpdate).toHaveBeenCalledOnce();
    document.querySelector<HTMLElement>('.cursor-js-prompt')?.querySelector('button')?.click();
  });
});
