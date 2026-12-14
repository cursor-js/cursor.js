import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, PromptPlugin, SayPlugin } from '@cursor.js/core';
import { FloatingPlugin } from './FloatingPlugin.js';
import { WaitForUserPlugin } from './WaitForUserPlugin.js';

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
    floatingUi.computePosition.mockClear();
    floatingUi.autoUpdate.mockClear();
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
    await cursor.finished;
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
    await cursor.finished;

    cursor.waitForUser({
      message: 'Floating wait',
      resumeLabel: 'Continue',
    });
    await new Promise((resolve) => setTimeout(resolve, 30));

    const panel = document.querySelector<HTMLElement>('.cursor-js-wait-for-user-panel');
    expect(panel?.style.left).toBe('24px');
    expect(panel?.style.top).toBe('48px');
    panel?.querySelector('button')?.click();
    await cursor.finished;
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
    await cursor.finished;
    await Promise.resolve();

    const bubble = document.querySelector<HTMLElement>('.cursor-js-speech-bubble');
    expect(bubble?.style.left).not.toBe('24px');

    cursor.prompt('Floating prompt');
    await new Promise((resolve) => setTimeout(resolve, 30));

    const prompt = document.querySelector<HTMLElement>('.cursor-js-prompt');
    expect(prompt?.style.left).toBe('24px');
    prompt?.querySelector('button')?.click();
    await cursor.finished;
  });

  it('uses the padded target rect for wait-for-user positioning', async () => {
    document.body.innerHTML = '<button id="target">Target</button>';
    const target = document.querySelector<HTMLElement>('#target');
    expect(target).not.toBeNull();

    target!.getBoundingClientRect = () =>
      ({
        left: 80,
        top: 120,
        right: 120,
        bottom: 160,
        width: 40,
        height: 40,
        x: 80,
        y: 120,
        toJSON: () => {},
      }) as DOMRect;

    cursor.use(new FloatingPlugin({ autoUpdate: false }));
    cursor.use(new WaitForUserPlugin());

    cursor.waitForUser({
      target: '#target',
      message: 'Floating wait',
      resumeLabel: 'Continue',
      spotlight: true,
      targetPadding: 12,
    });
    await new Promise((resolve) => setTimeout(resolve, 30));

    const reference = floatingUi.computePosition.mock.calls[0]?.[0];
    expect(reference).toBeDefined();
    expect(reference.getBoundingClientRect()).toMatchObject({
      left: 68,
      top: 108,
      right: 132,
      bottom: 172,
      width: 64,
      height: 64,
    });

    document.querySelector<HTMLElement>('.cursor-js-wait-for-user-panel button')?.click();
    await cursor.finished;
  });
});
