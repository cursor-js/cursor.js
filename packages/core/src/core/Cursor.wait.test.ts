import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';

describe('Cursor waiting', () => {
  let cursor: Cursor;
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const add = (html: string) => document.body.insertAdjacentHTML('beforeend', html);

  /** Runs a sequence and reports how it ended. */
  function track(sequence: Cursor) {
    const result: { state: 'waiting' | 'done' | 'failed'; error?: Error } = { state: 'waiting' };
    sequence.finished.then(
      () => {
        result.state = 'done';
      },
      (error) => {
        result.state = 'failed';
        result.error = error;
      },
    );
    return result;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 100, 80, 40),
    );
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 400 });
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  describe('waitFor()', () => {
    it('goes on at once when the element is there', async () => {
      add('<div id="panel"></div>');
      const result = track(cursor.waitFor('#panel'));
      await advance(0);

      expect(result.state).toBe('done');
    });

    it('waits until the element appears', async () => {
      const result = track(cursor.waitFor('#panel'));
      await advance(1000);
      expect(result.state).toBe('waiting');

      add('<div id="panel"></div>');
      await advance(100);
      expect(result.state).toBe('done');
    });

    it('waits until the element is visible', async () => {
      add('<div id="tab" style="display: none"><div id="panel"></div></div>');
      const result = track(cursor.waitFor('#panel'));
      await advance(1000);
      expect(result.state).toBe('waiting');

      $('#tab').style.display = '';
      await advance(100);
      expect(result.state).toBe('done');
    });

    it('can wait for an element that stays invisible', async () => {
      add('<div id="panel" style="display: none"></div>');
      const result = track(cursor.waitFor('#panel', { state: 'attached' }));
      await advance(0);

      expect(result.state).toBe('done');
    });

    it('can wait until an element is gone', async () => {
      add('<div class="spinner"></div><div class="spinner" id="second"></div>');
      const result = track(cursor.waitFor('.spinner', { state: 'hidden' }));
      await advance(1000);
      $('.spinner').remove();
      await advance(1000);
      expect(result.state).toBe('waiting');

      $('#second').style.visibility = 'hidden';
      await advance(100);
      expect(result.state).toBe('done');
    });

    it('fails with a clear error after the timeout', async () => {
      const result = track(cursor.waitFor('#panel', { timeout: 500 }));
      await advance(400);
      expect(result.state).toBe('waiting');
      await advance(200);

      expect(result.state).toBe('failed');
      expect(result.error?.message).toBe('Waited 500 ms, but #panel is not visible.');
    });

    it('does not count paused time', async () => {
      const result = track(cursor.waitFor('#panel', { timeout: 500 }));
      await advance(100);
      cursor.pause();
      await advance(5000);
      cursor.play();
      await advance(100);
      expect(result.state).toBe('waiting');

      await advance(500);
      expect(result.state).toBe('failed');
    });

    it('can be skipped with next() and stops with destroy()', async () => {
      const skipped = track(cursor.waitFor('#panel'));
      await advance(100);
      cursor.next();
      await advance(0);
      expect(skipped.state).toBe('done');

      let ran = false;
      cursor.waitFor('#panel').addStep(async () => {
        ran = true;
      });
      await advance(100);
      cursor.destroy();
      await advance(20_000);
      expect(ran).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('waitForPress()', () => {
    const press = (selector: string) => $(selector).click();

    it('shows the control and waits for the press', async () => {
      add('<button id="save"></button>');
      const result = track(cursor.waitForPress('#save'));
      await advance(60_000);

      expect(cursor.cursor.x).toBe(140);
      expect($('#save').classList.contains('actor-hover')).toBe(true);
      expect(result.state).toBe('waiting');

      press('#save');
      await advance(100);
      expect(result.state).toBe('done');
    });

    it('counts a press that comes before the cursor arrives', async () => {
      add('<button id="save"></button>');
      const result = track(cursor.waitForPress('#save'));
      await advance(100);
      press('#save');
      await advance(200);
      expect(result.state).toBe('waiting'); // The cursor still finishes its way

      await advance(400);
      expect(result.state).toBe('done');
    });

    it('waits for a control that appears later, however long it takes', async () => {
      const result = track(cursor.waitForPress('#save'));
      await advance(60_000);
      expect(result.state).toBe('waiting');

      add('<button id="save"></button>');
      await advance(1000);
      expect(cursor.cursor.x).toBe(140);

      press('#save');
      await advance(100);
      expect(result.state).toBe('done');
    });

    it('goes on when the press removes the control', async () => {
      add('<button id="save"></button>');
      const result = track(cursor.waitForPress('#save'));
      await advance(100);
      $('#save').addEventListener('click', () => $('#save').remove());
      press('#save');
      await advance(1000);

      expect(result.state).toBe('done');
    });

    it('needs one press for each step', async () => {
      add('<button id="save"></button>');
      const result = track(cursor.waitForPress('#save').waitForPress('#save'));
      await advance(1000);
      press('#save');
      await advance(1000);
      expect(result.state).toBe('waiting');

      press('#save');
      await advance(1000);
      expect(result.state).toBe('done');
    });

    it('can be skipped with next(), even while the control is missing', async () => {
      const result = track(cursor.waitForPress('#save'));
      await advance(1000);
      cursor.next();
      await advance(100);

      expect(result.state).toBe('done');
    });

    it('stops with destroy() and leaves no listener behind', async () => {
      add('<button id="save"></button>');
      const removed = vi.spyOn(document, 'removeEventListener');
      let ran = false;
      cursor.waitForPress('#save').addStep(async () => {
        ran = true;
      });
      await advance(1000);
      cursor.destroy();
      press('#save');
      await advance(1000);

      expect(ran).toBe(false);
      expect(removed.mock.calls.map(([type]) => type)).toContain('pointerdown');
    });
  });

  describe('waitForEvent()', () => {
    it('waits for an element that is not there yet', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const result = track(cursor.waitForEvent('#video', 'ended'));
      await advance(1000);
      expect(result.state).toBe('waiting');
      expect(warn).toHaveBeenCalledTimes(1);

      add('<video id="video"><track id="track"></video>');
      $('#track').dispatchEvent(new Event('ended')); // Does not bubble, so it is not the video's
      await advance(0);
      expect(result.state).toBe('waiting');

      $('#video').dispatchEvent(new Event('ended'));
      await advance(0);
      expect(result.state).toBe('done');
    });

    it('goes on after the page handled the event', async () => {
      add('<button id="open"></button>');
      let next = false;
      cursor.waitForEvent('#open', 'click').addStep(async () => {
        next = true;
      });
      await advance(100);

      $('#open').click();
      // Browsers run promises between two listeners of a real click, so those must not be enough.
      for (let i = 0; i < 50; i++) await Promise.resolve();
      expect(next).toBe(false);

      await advance(0);
      expect(next).toBe(true);
    });

    it('can be skipped with next()', async () => {
      add('<div id="box"></div>');
      const result = track(cursor.waitForEvent('#box', 'transitionend'));
      await advance(100);
      cursor.next();
      await advance(0);

      expect(result.state).toBe('done');
    });
  });
});
