import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';

describe('Cursor.cancel()', () => {
  let cursor: Cursor;
  let log: string[];
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<button id="a"></button><button id="b"></button><input id="field">';
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return new DOMRect(this.id === 'b' ? 500 : 300, 100, 100, 40);
    });
    log = [];
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      document.addEventListener(type, record);
    }
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 400 });
  });

  afterEach(() => {
    cursor.destroy();
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      document.removeEventListener(type, record);
    }
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  function record(event: Event) {
    log.push(`${event.type}:${(event.target as Element).id}`);
  }

  it.each([
    ['on the way', 200, []],
    ['before the press', 550, []],
    ['while the button is down', 730, ['pointerdown:a', 'pointercancel:a']],
  ])('ends a click %s', async (_when, ms, events) => {
    const clicks = cursor.click('#a').click('#b').finished;
    await advance(ms);
    const { x, y } = cursor.cursor;

    cursor.cancel();
    await clicks;
    await advance(3000);

    expect(log).toEqual(events);
    expect([cursor.cursor.x, cursor.cursor.y]).toEqual([x, y]);
  });

  it('runs the steps that are added afterwards', async () => {
    cursor.click('#a').click('#b');
    await advance(200);

    const done = cursor.cancel().click('#b').finished;
    await advance(3000);
    await done;

    expect(log).toEqual(['pointerdown:b', 'pointerup:b', 'click:b']);
  });

  it('does nothing to a cursor that is at rest', async () => {
    await cursor.finished;
    cursor.cancel();

    const done = cursor.click('#a').finished;
    await advance(3000);
    await done;

    expect(log).toContain('click:a');
  });

  it('drops steps that have not started yet', async () => {
    const ran = vi.fn();
    const done = cursor.do(ran).cancel().finished;
    await advance(100);
    await done;

    expect(ran).not.toHaveBeenCalled();
  });

  it('drops the steps that do() has collected, but not those that come after it', async () => {
    const order: number[] = [];
    cursor
      .do((c) => {
        c.do(() => order.push(1));
        c.cancel();
        c.do(() => order.push(2));
      })
      .do(() => order.push(3));
    await advance(100);

    expect(order).toEqual([2]);
  });

  it('ends a loop', async () => {
    let rounds = 0;
    const done = cursor.until(
      () => false,
      (c) => c.do(() => rounds++).wait(10),
    ).finished;
    await advance(100);
    cursor.cancel();
    const before = rounds;
    await done;
    await advance(1000);

    expect(rounds).toBe(before);
  });

  it('does not let a step of a plugin go on after its own waiting', async () => {
    const after = vi.fn();
    let answer = () => {};
    cursor.addStep(async () => {
      await new Promise<void>((resolve) => (answer = resolve));
      await cursor.sleep(10);
      after();
    });
    await advance(10);

    const next = vi.fn();
    cursor.cancel().do(next);
    answer();
    await advance(100);

    expect(after).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it('forgets an error of a step that was cancelled', async () => {
    let fail = () => {};
    const onError = vi.fn();
    cursor.use({ name: 'errors', install: () => {}, onError });
    cursor.addStep(() => new Promise((_, reject) => (fail = () => reject(new Error('late')))));
    await advance(10);

    const next = vi.fn();
    const done = cursor.cancel().do(next).finished;
    fail();
    await advance(100);
    await done;

    expect(onError).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it('leaves a paused cursor paused', async () => {
    cursor.click('#a');
    await advance(200);
    cursor.pause().cancel().click('#b');
    await advance(3000);
    expect(log).toEqual([]);

    cursor.play();
    await advance(3000);
    expect(log).toContain('click:b');
    expect(log).not.toContain('click:a');
  });

  it('keeps the element that the cursor is on hovered', async () => {
    cursor.hover('#a').wait(5000);
    await advance(1000);
    cursor.cancel();
    await advance(100);

    expect($('#a').classList.contains('actor-hover')).toBe(true);
  });

  it('tells plugins that the button came up and the typing ended', async () => {
    const calls: string[] = [];
    cursor.use({
      name: 'hands',
      install: () => {},
      onPress: () => calls.push('press'),
      onRelease: () => calls.push('release'),
      onTypeStart: () => calls.push('type'),
      onTypeEnd: () => calls.push('typed'),
    });

    cursor.click('#a');
    await advance(730);
    cursor.cancel().type('#field', 'a long text');
    await advance(1500);
    cursor.cancel();
    await advance(100);

    expect(calls).toEqual(['press', 'release', 'press', 'release', 'type', 'typed']);
  });

  it('emits "cancel" so that plugins can end their own waits', async () => {
    const listener = vi.fn();
    cursor.on('cancel', listener);

    cursor.cancel();
    expect(listener).toHaveBeenCalledOnce();

    cursor.destroy();
    cursor.cancel();
    expect(listener).toHaveBeenCalledOnce();
  });
});
