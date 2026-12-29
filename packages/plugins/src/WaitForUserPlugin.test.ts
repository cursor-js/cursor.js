import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { SpotlightPlugin } from './SpotlightPlugin.js';
import { WaitForUserPlugin, type WaitForUserResult } from './WaitForUserPlugin.js';

class FloatingProviderPlugin {
  name = 'floating';
  constructor(private positioner: any) {}
  install() {}
  getWaitForUserPositioner() {
    return this.positioner;
  }
}

describe('WaitForUserPlugin', () => {
  let cursor: Cursor;
  let plugin: WaitForUserPlugin;

  beforeEach(() => {
    document.body.innerHTML = '';
    cursor = new Cursor();
    plugin = new WaitForUserPlugin();
    cursor.use(plugin);
  });

  afterEach(() => {
    cursor.destroy();
    vi.restoreAllMocks();
  });

  it('installs the waitForUser action onto the cursor', () => {
    expect(typeof cursor.waitForUser).toBe('function');
  });

  it('points at the visible match of a selector, like the cursor', async () => {
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      const boxes = this.closest('[data-hidden]') ? [] : [new DOMRect(0, 0, 10, 10)];
      return boxes as unknown as DOMRectList;
    });
    document.body.innerHTML =
      '<div data-hidden><button class="ok"></button></div><button class="ok" id="seen"></button>';
    const spotlight = new SpotlightPlugin();
    cursor.use(spotlight);
    const show = vi.spyOn(spotlight, 'show');

    void cursor
      .waitForUser({ target: '.ok', event: 'click', spotlight: true })
      .finished.then(() => {});
    await vi.waitFor(() => expect(show).toHaveBeenCalled());

    expect(show.mock.calls[0][0]).toBe(document.querySelector('#seen'));
  });

  it('waits for a matching user event before continuing the queue', async () => {
    document.body.innerHTML = '<button id="confirm">Confirm</button>';
    const pauseSpy = vi.spyOn(cursor, 'pause');
    const playSpy = vi.spyOn(cursor, 'play');
    let continued = false;

    cursor
      .waitForUser({
        target: '#confirm',
        event: 'click',
        message: 'Click confirm to continue',
        pauseEffects: true,
      })
      .do(() => {
        continued = true;
      });

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(continued).toBe(false);
    expect(document.querySelector('.cursor-js-wait-for-user-overlay')).not.toBeNull();
    expect(pauseSpy).toHaveBeenCalledOnce();

    document.querySelector<HTMLButtonElement>('#confirm')?.click();

    await cursor.finished;

    expect(continued).toBe(true);
    expect(playSpy).toHaveBeenCalledOnce();
    expect(document.querySelector('.cursor-js-wait-for-user-overlay')).toBeNull();
  });

  it('resumes on a press when a menu button swallows the click', async () => {
    document.body.innerHTML = '<button id="menu">Menu</button>';
    const button = document.querySelector('#menu')!;
    button.addEventListener('pointerdown', (event) => event.preventDefault());
    const onResume = vi.fn();
    const done = vi.fn();

    cursor.waitForUser({ target: '#menu', event: 'press', onResume }).finished.then(done);
    await new Promise((resolve) => setTimeout(resolve, 20));
    button.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
    );
    document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
    await vi.waitFor(() => expect(done).toHaveBeenCalled());

    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onResume.mock.calls[0][0]).toMatchObject({ reason: 'event', target: button });
  });

  it('resumes when the predicate becomes true', async () => {
    let finished = false;
    const results: WaitForUserResult[] = [];

    cursor
      .waitForUser({
        predicate: () => document.body.dataset.ready === 'true',
        pollInterval: 5,
        showOverlay: false,
        onResume: (result) => {
          results.push(result);
        },
      })
      .do(() => {
        finished = true;
      });

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(finished).toBe(false);

    document.body.dataset.ready = 'true';

    await cursor.finished;

    expect(finished).toBe(true);
    expect(results).toHaveLength(1);
    expect(results[0]?.reason).toBe('predicate');
  });

  it('supports manual resume through the plugin instance', async () => {
    let finished = false;

    cursor
      .waitForUser({
        message: 'Review this state and continue manually',
        resumeLabel: 'Continue',
      })
      .do(() => {
        finished = true;
      });

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(finished).toBe(false);

    plugin.resume({ source: 'manual-test' });
    await cursor.finished;

    expect(finished).toBe(true);
  });

  it('uses the options of the cursor that waits', async () => {
    const other = new Cursor().use(new WaitForUserPlugin({ defaultSpeak: false }));
    const spoken = vi.fn();
    cursor.on('speech_requested', spoken);

    cursor.waitForUser({ message: 'Go on?', resumeLabel: 'Yes' });

    await vi.waitFor(() => expect(spoken).toHaveBeenCalledOnce());
    other.destroy();
  });

  it('goes on when next() is called', async () => {
    const onResume = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    cursor.on('speech_requested', () => new Promise(() => {})); // Narration that is still playing
    const after = vi.fn();
    cursor
      .waitForUser({ message: 'Go on?', resumeLabel: 'Yes', waitUntilFinished: true, onResume })
      .do(after);
    const panel = () => document.querySelector('.cursor-js-wait-for-user-panel');
    await vi.waitFor(() => expect(panel()).not.toBeNull());

    cursor.next();
    await cursor.finished;

    expect(panel()).toBeNull();
    expect(onResume.mock.calls[0][0]).toMatchObject({ reason: 'manual' });
    expect(after).toHaveBeenCalledOnce();
    // The core warns when something awaits the cursor itself.
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('closes without the steps behind it when cancel() is called', async () => {
    const onCancel = vi.fn();
    cursor.on('speech_requested', () => new Promise(() => {})); // Narration that is still playing
    const after = vi.fn();
    cursor
      .waitForUser({ message: 'Go on?', resumeLabel: 'Yes', waitUntilFinished: true, onCancel })
      .do(after);
    const panel = () => document.querySelector('.cursor-js-wait-for-user-panel');
    await vi.waitFor(() => expect(panel()).not.toBeNull());

    cursor.cancel();
    await cursor.finished;

    expect(panel()).toBeNull();
    expect(onCancel.mock.calls[0][0]).toMatchObject({ reason: 'cancel' });
    expect(after).not.toHaveBeenCalled();
  });

  it('emits speech_requested when a message is provided', async () => {
    const speechHandler = vi.fn(async () => {});
    cursor.on('speech_requested', speechHandler);

    cursor.waitForUser({
      message: 'Please confirm this step',
      timeout: 0,
      showOverlay: false,
    });

    await cursor.finished;

    expect(speechHandler).toHaveBeenCalledOnce();
    expect(speechHandler.mock.calls[0]?.[0]).toBe('Please confirm this step');
  });

  it('waits for speech playback when waitUntilFinished is enabled', async () => {
    const events: string[] = [];
    cursor.on('speech_requested', async () => {
      events.push('speech-start');
      await new Promise<void>((resolve) => {
        setTimeout(() => {
          events.push('speech-end');
          resolve();
        }, 20);
      });
    });

    cursor
      .waitForUser({
        message: 'Read this fully',
        waitUntilFinished: true,
        timeout: 0,
        showOverlay: false,
      })
      .do(() => {
        events.push('after-wait');
      });

    await cursor.finished;

    expect(events).toEqual(['speech-start', 'speech-end', 'after-wait']);
  });

  it('does not emit speech_requested when speak is explicitly false', async () => {
    const speechHandler = vi.fn(async () => {});
    cursor.on('speech_requested', speechHandler);

    cursor.waitForUser({
      message: 'Do not read this aloud',
      speak: false,
      timeout: 0,
      showOverlay: false,
    });

    await cursor.finished;

    expect(speechHandler).not.toHaveBeenCalled();
  });

  it('times out and continues with a timeout result', async () => {
    let finished = false;
    const results: WaitForUserResult[] = [];

    cursor
      .waitForUser({
        timeout: 10,
        showOverlay: false,
        onResume: (result) => {
          results.push(result);
        },
      })
      .do(() => {
        finished = true;
      });

    await cursor.finished;

    expect(finished).toBe(true);
    expect(results).toHaveLength(1);
    expect(results[0]?.reason).toBe('timeout');
  });

  it('invokes onCancel when the active session is cancelled', async () => {
    const onCancel = vi.fn();

    cursor.waitForUser({
      message: 'Cancel this wait',
      onCancel,
    });

    await new Promise((resolve) => setTimeout(resolve, 30));
    plugin.cancel('cancelled-by-test');
    await cursor.finished;

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onCancel.mock.calls[0]?.[0]).toMatchObject({
      reason: 'cancel',
      value: 'cancelled-by-test',
    });
  });

  it('renders a spotlight around the target element', async () => {
    document.body.innerHTML = '<button id="target">Target</button>';
    const target = document.querySelector<HTMLElement>('#target');
    expect(target).not.toBeNull();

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

    cursor.use(new SpotlightPlugin());
    cursor.waitForUser({
      target: '#target',
      showOverlay: true,
      spotlight: true,
      backdrop: true,
      targetPadding: 10,
      resumeLabel: 'Continue',
    });

    await new Promise((resolve) => setTimeout(resolve, 30));

    const spotlight = document.querySelector<HTMLElement>('.cursor-js-spotlight');
    expect(spotlight).not.toBeNull();
    expect(spotlight?.style.left).toBe('90px');
    expect(spotlight?.style.top).toBe('50px');
    expect(spotlight?.style.width).toBe('140px');
    expect(spotlight?.style.height).toBe('70px');

    document.querySelector<HTMLButtonElement>('.cursor-js-wait-for-user-panel button')?.click();
    await cursor.finished;
  });

  it('positions the overlay panel below the target without covering it', async () => {
    document.body.innerHTML = '<button id="target">Target</button>';
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });

    const target = document.querySelector<HTMLElement>('#target');
    expect(target).not.toBeNull();

    target!.getBoundingClientRect = () =>
      ({
        left: 320,
        top: 120,
        right: 440,
        bottom: 160,
        width: 120,
        height: 40,
        x: 320,
        y: 120,
        toJSON: () => {},
      }) as DOMRect;

    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.classList.contains('cursor-js-wait-for-user-panel')) {
          return {
            left: 0,
            top: 0,
            right: 260,
            bottom: 90,
            width: 260,
            height: 90,
            x: 0,
            y: 0,
            toJSON: () => {},
          } as DOMRect;
        }

        return {
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
          width: 0,
          height: 0,
          x: 0,
          y: 0,
          toJSON: () => {},
        } as DOMRect;
      });

    cursor.use(new SpotlightPlugin());
    cursor.waitForUser({
      target: '#target',
      message: 'Submit your feedback to finish the demo.',
      resumeLabel: 'Continue',
      spotlight: true,
      backdrop: true,
    });

    await new Promise((resolve) => setTimeout(resolve, 30));

    const panel = document.querySelector<HTMLElement>('.cursor-js-wait-for-user-panel');
    expect(panel).not.toBeNull();
    expect(panel?.style.top).toBe('174px');
    expect(panel?.style.left).toBe('308px');

    panel?.querySelector('button')?.click();
    await cursor.finished;
    rectSpy.mockRestore();
  });

  it('warns when spotlight is requested without SpotlightPlugin', async () => {
    document.body.innerHTML = '<button id="target">Target</button>';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    cursor.waitForUser({
      target: '#target',
      spotlight: true,
      showOverlay: false,
      timeout: 0,
    });

    await cursor.finished;

    expect(warnSpy).toHaveBeenCalledWith(
      '[WaitForUserPlugin] spotlight/backdrop requested, but SpotlightPlugin is not installed.',
    );
  });

  it('uses the floating provider positioner when installed', async () => {
    const cleanup = vi.fn();
    document.body.innerHTML = '<button id="target">Target</button>';

    const positioner = vi.fn(({ panelElement }) => {
      panelElement.style.left = '56px';
      panelElement.style.top = '78px';
      return cleanup;
    });

    cursor.use(new FloatingProviderPlugin(positioner) as any);
    cursor.waitForUser({
      target: '#target',
      message: 'Floating provider wait',
      resumeLabel: 'Continue',
    });

    await new Promise((resolve) => setTimeout(resolve, 30));

    const panel = document.querySelector<HTMLElement>('.cursor-js-wait-for-user-panel');
    expect(positioner).toHaveBeenCalledOnce();
    expect(positioner.mock.calls[0]?.[0].targetElement).toBe(
      document.querySelector<HTMLElement>('#target'),
    );
    expect(positioner.mock.calls[0]?.[0].targetPadding).toBe(12);
    expect(panel?.style.left).toBe('56px');
    expect(panel?.style.top).toBe('78px');

    panel?.querySelector('button')?.click();
    await cursor.finished;
    expect(cleanup).toHaveBeenCalledOnce();
  });
});
