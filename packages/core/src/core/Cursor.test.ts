import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from './Cursor.js';

describe('Cursor', () => {
  let btn: HTMLButtonElement;
  let input: HTMLInputElement;

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="test-btn">Click me</button>
      <input id="test-input" type="text" />
    `;
    btn = document.getElementById('test-btn') as HTMLButtonElement;
    input = document.getElementById('test-input') as HTMLInputElement;

    // Mock functions for jsdom since it doesn't implement layout rendering properly
    Element.prototype.getBoundingClientRect = vi.fn(() => ({
      width: 100,
      height: 50,
      top: 100,
      left: 100,
      bottom: 150,
      right: 200,
      x: 100,
      y: 100,
      toJSON: () => {},
    }));

    Element.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(window, 'innerWidth', {
      value: 1000,
      writable: true,
    });
    Object.defineProperty(window, 'innerHeight', {
      value: 800,
      writable: true,
    });
    Object.defineProperty(window, 'scrollX', { value: 0, writable: true });
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('can be instantiated', () => {
    const actor = new Cursor();
    expect(actor).toBeInstanceOf(Cursor);
  });

  it('starts at the viewport center when no startPoint is provided', () => {
    const actor = new Cursor();

    expect(actor.cursor.x).toBe(500);
    expect(actor.cursor.y).toBe(400);
  });

  it('accepts startPoint coordinates, elements, and selectors', () => {
    const fromCoordinates = new Cursor({
      startPoint: { x: 10, y: 20 },
    });
    expect(fromCoordinates.cursor.x).toBe(10);
    expect(fromCoordinates.cursor.y).toBe(20);

    const fromElement = new Cursor({
      startPoint: btn,
    });
    expect(fromElement.cursor.x).toBe(150);
    expect(fromElement.cursor.y).toBe(125);

    const fromSelector = new Cursor({
      startPoint: '#test-btn',
    });
    expect(fromSelector.cursor.x).toBe(150);
    expect(fromSelector.cursor.y).toBe(125);
  });

  it('falls back to the viewport center when a selector startPoint is missing', () => {
    const actor = new Cursor({
      startPoint: '#missing',
    });

    expect(actor.cursor.x).toBe(500);
    expect(actor.cursor.y).toBe(400);
  });

  it('starts at the viewport center when the start element was not found', () => {
    const actor = new Cursor({ startPoint: document.querySelector('#missing') });

    expect([actor.cursor.x, actor.cursor.y]).toEqual([500, 400]);
  });

  it('chains and resolves hover promise successfully', async () => {
    const actor = new Cursor({ humanize: false, speed: 1.0 }); // Fast for tests
    let hovered = false;
    btn.addEventListener('mouseenter', () => (hovered = true));

    await actor.hover('#test-btn').finished;

    expect(hovered).toBe(true);
    expect(btn.classList.contains('actor-hover')).toBe(true);
  });

  it('chains and resolves click promise successfully', async () => {
    const actor = new Cursor({ humanize: false, speed: 1.0 });
    let clicked = false;
    btn.addEventListener('click', () => (clicked = true));

    await actor.click('#test-btn').finished;

    expect(clicked).toBe(true);
  });

  it('types recursively using simulated events', async () => {
    const actor = new Cursor({ humanize: false, speed: 1.0 });
    const delaySpy = vi.spyOn(window, 'setTimeout');

    await actor.type('#test-input', 'Hello', { delay: 10 }).finished; // Fast typing parameter

    expect(input.value).toBe('Hello');
    expect(delaySpy).toHaveBeenCalled(); // Since it has delays between keystrokes
  });

  it('can set cursor size and teleport with move', async () => {
    const actor = new Cursor({ humanize: false });

    await actor.setState({ size: 5 }).move(300, 400).finished;

    expect(actor.cursor.scale).toBe(5);
    expect(actor.cursor.x).toBe(300);
    expect(actor.cursor.y).toBe(400);

    // Can change size over element
    await actor.move('#test-btn').setState({ size: 1 }).finished;

    expect(actor.cursor.scale).toBe(1);
    expect(actor.cursor.x).toBe(150); // width:100, x:100 => 100 + 100/2
    expect(actor.cursor.y).toBe(125); // height:50, y:100 => 100 + 50/2
  });

  it('supports chaining API through Promise resolve sequence', async () => {
    const actor = new Cursor({ humanize: false, speed: 1.0 });
    let clickCount = 0;

    btn.addEventListener('click', () => clickCount++);

    await actor.hover('#test-btn').wait(10).click('#test-btn').wait(10).click('#test-btn').finished;

    expect(clickCount).toBe(2);
  });

  it('throws when target element is not found', async () => {
    const actor = new Cursor();

    await expect(actor.hover('#non-existing').finished).rejects.toThrow('Element not found');
  });

  describe('Flow Control', () => {
    it('.do() executes custom async function in queue', async () => {
      const actor = new Cursor({ humanize: false });
      let counter = 0;

      await actor
        .wait(10)
        .do(async (c) => {
          expect(c).toBe(actor);
          counter++;
          await new Promise((r) => setTimeout(r, 10));
        })
        .wait(10).finished;

      expect(counter).toBe(1);
    });

    it('.if() executes actions only if condition is true', async () => {
      const actor = new Cursor({ humanize: false });
      let clicked = 0;
      btn.addEventListener('click', () => clicked++);

      await actor
        .if(
          () => false,
          (c) => c.click('#test-btn'),
        )
        .if(
          () => true,
          (c) => c.click('#test-btn'),
        )
        .wait(10).finished;

      expect(clicked).toBe(1);
    });

    it('.until() loops condition and applies action when false', async () => {
      const actor = new Cursor({ humanize: false });
      let state = 0;
      let clicked = 0;

      btn.addEventListener('click', () => {
        clicked++;
        state++;
      });

      await actor
        .until(
          () => state >= 3,
          (c) => c.click('#test-btn').wait(5),
        )
        .wait(10).finished;

      expect(state).toBe(3);
      expect(clicked).toBe(3);
    });

    it('.pause() immediately halts execution in realtime, .play() resumes, .next() jumps current delay', async () => {
      vi.useFakeTimers();
      const actor = new Cursor({ humanize: false });
      let counter = 0;

      actor
        .do(() => counter++)
        .wait(100)
        .do(() => counter++)
        .wait(100)
        .do(() => counter++);

      // Let first step run
      await vi.advanceTimersByTimeAsync(20);
      expect(counter).toBe(1);

      actor.pause(); // Realtime pause
      await vi.advanceTimersByTimeAsync(150);
      expect(counter).toBe(1); // Still 1

      actor.play(); // Resume
      await vi.advanceTimersByTimeAsync(120);
      expect(counter).toBe(2);

      actor.next(); // Skip second wait
      await vi.advanceTimersByTimeAsync(20);
      expect(counter).toBe(3);
    });

    it('.destroy() cancels the active step and prevents queued interactions from continuing', async () => {
      vi.spyOn(Math, 'random').mockReturnValue(0);

      const actor = new Cursor({ humanize: false, speed: 1.0 });
      let clickCount = 0;
      btn.addEventListener('click', () => clickCount++);

      const sequence = actor.type('#test-input', 'Hello', { delay: 20 }).click('#test-btn');

      await new Promise((resolve) => setTimeout(resolve, 365));
      actor.destroy();
      await sequence.finished;
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(input.value.length).toBeLessThan('Hello'.length);
      expect(clickCount).toBe(0);
    });

    it('.destroy() releases waitForEvent without running later steps', async () => {
      const actor = new Cursor({ humanize: false });
      let counter = 0;

      const sequence = actor.waitForEvent('#test-btn', 'custom-event').do(() => counter++);

      await new Promise((resolve) => setTimeout(resolve, 20));
      actor.destroy();
      await sequence.finished;
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(counter).toBe(0);
    });

    it('.waitForEvent() pauses the queue until the specified event is dispatched', async () => {
      const actor = new Cursor({ humanize: false });
      let counter = 0;

      actor.waitForEvent('#test-btn', 'custom-event').do(() => counter++);

      // Should not increment until event fires
      await new Promise((r) => setTimeout(r, 50));
      expect(counter).toBe(0);

      // Dispatch event
      const btn = document.getElementById('test-btn');
      btn?.dispatchEvent(new Event('custom-event'));

      // Should now resume and increment
      await new Promise((r) => setTimeout(r, 50));
      expect(counter).toBe(1);
    });
  });

  describe('order of steps', () => {
    it.each(['do', 'if', 'until'] as const)(
      'runs a step that is added while %s() is running after the steps that already wait',
      async (method) => {
        const actor = new Cursor({ humanize: false });
        const order: string[] = [];
        let rounds = 0;

        if (method === 'do') actor.do((c) => c.wait(60));
        if (method === 'if')
          actor.if(
            () => true,
            (c) => c.wait(60),
          );
        if (method === 'until')
          actor.until(
            () => rounds++ > 0,
            (c) => c.wait(60),
          );
        actor.do(() => order.push('was waiting'));

        await new Promise((resolve) => setTimeout(resolve, 20));
        actor.do(() => order.push('added later'));
        await actor.finished;

        expect(order).toEqual(['was waiting', 'added later']);
      },
    );

    it('keeps the order of steps that are nested', async () => {
      const actor = new Cursor({ humanize: false });
      const order: number[] = [];

      await actor
        .do((c) => {
          c.do(() => order.push(1));
          c.do((inner) => {
            order.push(2);
            inner.wait(5).do(() => order.push(3));
          });
          c.do(() => order.push(4));
        })
        .do(() => order.push(5)).finished;

      expect(order).toEqual([1, 2, 3, 4, 5]);
    });

    it('adds steps to the end again after the callback of do() failed', async () => {
      const actor = new Cursor({ humanize: false });
      const fail = () => {
        throw new Error('no');
      };
      await expect(actor.do(fail).finished).rejects.toThrow('no');

      const ran = vi.fn();
      await actor.do(ran).finished;

      expect(ran).toHaveBeenCalledOnce();
    });
  });

  it('tells plugins about the button and the keys at the moment they go down and up', async () => {
    const actor = new Cursor({ humanize: false });
    const log: string[] = [];
    for (const type of ['pointerdown', 'pointerup', 'keydown', 'keyup']) {
      input.addEventListener(type, () => log.push(type));
    }
    actor.use({
      name: 'hands',
      install: () => {},
      onPress: (target) => log.push(`onPress ${target.id}`),
      onRelease: (target) => log.push(`onRelease ${target.id}`),
      onKeyDown: (key) => log.push(`onKeyDown ${key}`),
      onKeyUp: (key) => log.push(`onKeyUp ${key}`),
    });

    await actor.type('#test-input', 'a', { delay: 1 }).finished;

    expect(log).toEqual([
      'pointerdown',
      'onPress test-input',
      'pointerup',
      'onRelease test-input',
      'keydown',
      'onKeyDown a',
      'keyup',
      'onKeyUp a',
    ]);
  });

  it('can be paused at a point in the sequence', async () => {
    const actor = new Cursor({ humanize: false });
    const before = vi.fn();
    const after = vi.fn();
    actor
      .do(before)
      .do((c) => c.pause())
      .do(after);

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(before).toHaveBeenCalledOnce();
    expect(after).not.toHaveBeenCalled();

    actor.play();
    await actor.finished;
    expect(after).toHaveBeenCalledOnce();
  });

  it('emits "next" so that plugins can end their own waits', () => {
    const actor = new Cursor();
    const listener = vi.fn();
    actor.on('next', listener);

    actor.next();

    expect(listener).toHaveBeenCalledOnce();
  });

  describe('State Management', () => {
    it('.setState() updates instance state and triggers plugin hooks in sequence', async () => {
      const actor = new Cursor({ humanize: false });
      let pluginCalled = false;
      let hookOldState = null;
      let hookNewState = null;

      const mockPlugin = {
        name: 'MockThemePlugin',
        install: () => {},
        onStateChange: (ns: any, os: any) => {
          pluginCalled = true;
          hookNewState = ns;
          hookOldState = os;
        },
      };

      actor.use(mockPlugin);

      expect(actor.state).toEqual({ speed: 0.5, humanize: false, size: 1 });

      await actor.wait(10).setState({ cursorType: 'pointer', color: 'red' }).wait(10).finished;

      expect(actor.state).toEqual({
        speed: 0.5,
        humanize: false,
        cursorType: 'pointer',
        color: 'red',
        size: 1,
      });
      expect(pluginCalled).toBe(true);
      expect(hookOldState).toEqual({ speed: 0.5, humanize: false, size: 1 });
      expect(hookNewState).toEqual({
        speed: 0.5,
        humanize: false,
        cursorType: 'pointer',
        color: 'red',
        size: 1,
      });

      await actor.setState({ size: 2 }).finished;
      expect(actor.state).toEqual({
        speed: 0.5,
        humanize: false,
        cursorType: 'pointer',
        color: 'red',
        size: 2,
      });
      // The cursor itself supports scaling directly through state
      expect((actor as any).cursor.el.style.transform).toContain('scale(2)');
    });
  });
});
