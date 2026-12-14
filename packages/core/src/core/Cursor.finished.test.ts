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

  it('keeps `await cursor` working until 1.0', async () => {
    let done = false;
    void (async () => {
      await cursor.wait(100);
      done = true;
    })();

    await vi.advanceTimersByTimeAsync(50);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
  });

  it('resolves when the cursor is destroyed', async () => {
    const { finished } = cursor.wait(10_000);
    cursor.destroy();

    await expect(finished).resolves.toBeUndefined();
  });
});
