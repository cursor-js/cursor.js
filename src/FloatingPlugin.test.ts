import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, PromptPlugin, SayPlugin } from '@cursor.js/core';
import { FloatingPlugin } from './FloatingPlugin';
import { WaitForUserPlugin } from './WaitForUserPlugin';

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

describe('FloatingPlugin', () => {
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

  it('positions say, prompt, and wait-for-user with a single provider', async () => {
    cursor.use(new FloatingPlugin({ autoUpdate: false }));
    cursor.use(new SayPlugin());
    cursor.use(new PromptPlugin());
    cursor.use(new WaitForUserPlugin());

    cursor.say('Floating say', { duration: 1000 });
    await cursor;
    await Promise.resolve();

    const bubble = document.querySelector<HTMLElement>('.cursor-js-speech-bubble');
    expect(bubble?.style.left).toBe('24px');
    expect(bubble?.style.top).toBe('48px');

    cursor.prompt('Floating prompt');
    await new Promise((resolve) => setTimeout(resolve, 30));

    const prompt = document.querySelector<HTMLElement>('.cursor-js-prompt');
    expect(prompt?.style.left).toBe('24px');
    expect(prompt?.style.top).toBe('48px');
    prompt?.querySelector('button')?.click();
    await cursor;

    cursor.waitForUser({
      message: 'Floating wait',
      resumeLabel: 'Continue',
    });
    await new Promise((resolve) => setTimeout(resolve, 30));

    const panel = document.querySelector<HTMLElement>('.cursor-js-wait-for-user-panel');
    expect(panel?.style.left).toBe('24px');
    expect(panel?.style.top).toBe('48px');
    panel?.querySelector('button')?.click();
    await cursor;
  });

  it('supports enabling floating only for selected plugin families', async () => {
    cursor.use(
      new FloatingPlugin({
        autoUpdate: false,
        say: false,
        prompt: { placement: 'top-start' },
      }),
    );
    cursor.use(new SayPlugin());
    cursor.use(new PromptPlugin());

    cursor.say('Plain say', { duration: 1000 });
    await cursor;
    await Promise.resolve();

    const bubble = document.querySelector<HTMLElement>('.cursor-js-speech-bubble');
    expect(bubble?.style.left).not.toBe('24px');

    cursor.prompt('Floating prompt');
    await new Promise((resolve) => setTimeout(resolve, 30));

    const prompt = document.querySelector<HTMLElement>('.cursor-js-prompt');
    expect(prompt?.style.left).toBe('24px');
    prompt?.querySelector('button')?.click();
    await cursor;
  });
});
