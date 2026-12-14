import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';

describe('Cursor.finished', () => {
  let cursor: Cursor;

  beforeEach(() => {
    vi.useFakeTimers();
    cursor = new Cursor();
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
  });

  it('resolves when every step so far is done', async () => {
    const log: string[] = [];
    void cursor
      .wait(100)
      .addStep(async () => {
        log.push('step');
      })
      .finished.then(() => log.push('finished'));

    await vi.advanceTimersByTimeAsync(50);
    expect(log).toEqual([]);
    await vi.advanceTimersByTimeAsync(100);
    expect(log).toEqual(['step', 'finished']);
  });

  it('waits for steps that were added later when it is read again', async () => {
    await cursor.finished;
    let done = false;
    void cursor.wait(100).finished.then(() => {
      done = true;
    });

    await vi.advanceTimersByTimeAsync(50);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
  });

  it('rejects with the error of a step that failed', async () => {
    await expect(cursor.click('#missing').finished).rejects.toThrow('Element not found: #missing');
  });

  describe('after a step failed', () => {
    const step = (log: string[], name: string) => async () => {
      log.push(name);
    };

    it('skips the steps that were already waiting, and runs the ones added later', async () => {
      const log: string[] = [];
      const failed = cursor.click('#missing').addStep(step(log, 'waiting')).finished;
      await expect(failed).rejects.toThrow('#missing');
      expect(log).toEqual([]);

      await cursor.addStep(step(log, 'later')).addStep(step(log, 'last')).finished;
      expect(log).toEqual(['later', 'last']);
    });

    it('keeps rejecting until a step is added', async () => {
      await expect(cursor.click('#missing').finished).rejects.toThrow('#missing');
      await expect(cursor.finished).rejects.toThrow('#missing');

      await expect(cursor.click('#other').finished).rejects.toThrow('#other');
      await expect(cursor.addStep(async () => {}).finished).resolves.toBeUndefined();
    });

    it('does not count the skipped steps as running', async () => {
      const warn = vi.spyOn(console, 'warn');
      warn.mockClear();
      await expect(cursor.click('#missing').wait(10).wait(10).finished).rejects.toThrow();

      await cursor;

      expect(warn).not.toHaveBeenCalled();
    });

    it('recovers from an error inside do()', async () => {
      const log: string[] = [];
      const failed = cursor.do((c) => c.click('#missing').addStep(step(log, 'inner'))).finished;
      await expect(failed).rejects.toThrow('#missing');

      await cursor.addStep(step(log, 'later')).finished;
      expect(log).toEqual(['later']);
    });
  });

  it('resolves when the cursor is destroyed', async () => {
    const { finished } = cursor.wait(10_000);
    cursor.destroy();

    await expect(finished).resolves.toBeUndefined();
  });

  describe('the cursor itself is not a promise', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    beforeEach(() => {
      warn.mockClear();
    });

    it('can be returned from an async function', async () => {
      const create = async () => cursor;

      expect(await create()).toBe(cursor);
      expect(await Promise.resolve(cursor)).toBe(cursor);
      expect(warn).not.toHaveBeenCalled();
    });

    it('tells code that still waits for the cursor what to do, once', async () => {
      let done = false;
      cursor.wait(100).addStep(async () => {
        done = true;
      });

      await cursor;
      await cursor.wait(100);

      expect(done).toBe(false);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('await cursor.finished');
    });

    it('does not warn when there is nothing to wait for', async () => {
      void cursor.wait(100).finished;
      await vi.advanceTimersByTimeAsync(200);
      await cursor;

      cursor.wait(100);
      cursor.destroy();
      await vi.advanceTimersByTimeAsync(200);
      await cursor;

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
