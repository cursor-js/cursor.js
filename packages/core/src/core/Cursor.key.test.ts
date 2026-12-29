import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';

describe('Cursor.key()', () => {
  let cursor: Cursor;
  let events: KeyboardEvent[];
  const record = (event: Event) => events.push(event as KeyboardEvent);
  const names = () =>
    events.map(({ type, key, ctrlKey, shiftKey, altKey, metaKey }) =>
      [type, key, ctrlKey && 'ctrl', shiftKey && 'shift', altKey && 'alt', metaKey && 'meta']
        .filter(Boolean)
        .join(' '),
    );

  beforeEach(() => {
    events = [];
    document.body.innerHTML = '<input id="field">';
    for (const type of ['keydown', 'keypress', 'keyup']) document.addEventListener(type, record);
    cursor = new Cursor({ humanize: false });
  });

  afterEach(() => {
    cursor.destroy();
    for (const type of ['keydown', 'keypress', 'keyup']) document.removeEventListener(type, record);
    document.body.innerHTML = '';
  });

  it('presses a key on the page when nothing has the focus', async () => {
    await cursor.key('Escape').finished;

    expect(names()).toEqual(['keydown Escape', 'keyup Escape']);
    expect(events[0]).toMatchObject({ code: 'Escape', keyCode: 27, bubbles: true, composed: true });
    expect(events[0].target).toBe(document.body);
  });

  it('presses it on the element that has the focus', async () => {
    const field = document.querySelector<HTMLInputElement>('#field')!;
    field.focus();
    await cursor.key('ArrowDown').finished;

    expect(events[0].target).toBe(field);
    expect(events[0]).toMatchObject({ code: 'ArrowDown', keyCode: 40 });
  });

  it('finds the focus in a shadow root and in a frame', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const inner = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
    const pressed = vi.fn();
    inner.addEventListener('keydown', () => pressed('shadow'));
    inner.focus();
    await cursor.key('Escape').finished;

    const frame = document.body.appendChild(document.createElement('iframe'));
    const page = frame.contentDocument!;
    const field = page.body.appendChild(page.createElement('input'));
    field.addEventListener('keydown', () => pressed('frame'));
    frame.focus();
    field.focus();
    await cursor.key('Escape').finished;

    expect(pressed.mock.calls).toEqual([['shadow'], ['frame']]);
  });

  it('lets the key go where the focus is by then', async () => {
    const field = document.querySelector<HTMLInputElement>('#field')!;
    document.addEventListener('keydown', () => field.focus(), { once: true });
    await cursor.key('Escape').finished;

    expect(events.map((event) => event.target)).toEqual([document.body, field]);
  });

  it.each(['Control+k', 'Control+K'])('holds the modifier of %s', async (keys) => {
    await cursor.key(keys).finished;

    expect(names()).toEqual([
      'keydown Control ctrl',
      'keydown k ctrl',
      'keyup k ctrl',
      'keyup Control',
    ]);
    expect(events[1]).toMatchObject({ code: 'KeyK', keyCode: 75 });
  });

  it('holds several modifiers', async () => {
    await cursor.key('Meta+Shift+p').finished;

    expect(names()).toEqual([
      'keydown Meta meta',
      'keydown Shift shift meta',
      'keydown P shift meta',
      'keyup P shift meta',
      'keyup Shift meta',
      'keyup Meta',
    ]);
  });

  it.each([
    ['+', '+', ''],
    ['Control++', '+', ''],
    ['Control+/', '/', 'Slash'],
    ['Space', ' ', 'Space'],
    ['F5', 'F5', 'F5'],
    ['?', '?', ''],
  ])('understands %s', async (keys, key, code) => {
    await cursor.key(keys).finished;
    expect(events.find((event) => event.key !== 'Control')).toMatchObject({ key, code });
  });

  it.each(['Esc', 'Ctrl+k', '', 'Control+', 'constructor'])(
    'fails for %j, which is no key',
    async (keys) => {
      await expect(cursor.key(keys).finished).rejects.toThrow('key()');
      expect(events).toEqual([]);
    },
  );

  it('tells plugins and lets the key go when it is cancelled', async () => {
    const calls: string[] = [];
    cursor.use({
      name: 'keys',
      install: () => {},
      onKeyDown: (key) => {
        calls.push(`down ${key}`);
        cursor.cancel();
      },
      onKeyUp: (key) => calls.push(`up ${key}`),
    });
    await cursor.key('Control+k').finished;

    expect(calls).toEqual(['down k', 'up k']);
    expect(names().at(-1)).toBe('keyup Control');
  });
});
