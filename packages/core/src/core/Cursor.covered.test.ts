import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';
import { LoggingPlugin } from '../plugins/LoggingPlugin.js';

describe('What is under the cursor gets the events', () => {
  let cursor: Cursor;
  let log: string[];
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const EVENTS = ['pointerover', 'mouseenter', 'pointerdown', 'mousedown', 'pointerup', 'click'];

  /** jsdom has no layout, so the test says what is at a place. */
  function put(element: Element | null, root: Document | ShadowRoot = document) {
    root.elementFromPoint = vi.fn(() => element);
  }

  async function run(sequence: Cursor) {
    const done = sequence.finished.then(() => {});
    await vi.advanceTimersByTimeAsync(3000);
    await done;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="wrap"><button id="inner"></button></div>
      <button id="off" disabled><span id="label"></span></button>
      <input id="field">
      <div id="cover"></div>
    `;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 100, 80, 40),
    );
    log = [];
    for (const element of document.querySelectorAll('[id]')) {
      for (const type of EVENTS) {
        element.addEventListener(type, (event) => {
          if (event.target === element) log.push(`${type}:${element.id}`);
        });
      }
    }
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, humanize: false });
  });

  afterEach(() => {
    cursor.destroy();
    delete (document as Partial<Document>).elementFromPoint;
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('presses the button inside a wrapper', async () => {
    put($('#inner'));
    await run(cursor.click('#wrap'));

    expect(log).toEqual(EVENTS.map((type) => `${type}:inner`).toSpliced(1, 0, 'mouseenter:wrap'));
    expect(document.activeElement).toBe($('#inner'));
    expect(document.elementFromPoint).toHaveBeenCalledWith(140, 120);
    expect($('#wrap').classList.contains('actor-hover')).toBe(true);
    expect($('#inner').classList.contains('actor-hover')).toBe(false);
  });

  it('presses what covers the element', async () => {
    put($('#cover'));
    await run(cursor.click('#inner'));

    expect(log).toEqual(EVENTS.map((type) => `${type}:cover`));
  });

  it('looks again before the press', async () => {
    put($('#inner'));
    $('#inner').addEventListener('mouseenter', () => setTimeout(() => put($('#cover')), 100));
    await run(cursor.click('#inner'));

    expect(log.filter((entry) => entry.endsWith('inner'))).toEqual([
      'pointerover:inner',
      'mouseenter:inner',
    ]);
    expect(log.filter((entry) => entry.endsWith('cover'))).toEqual(
      EVENTS.map((type) => `${type}:cover`),
    );
  });

  it('reaches what is inside a disabled button, as a mouse does', async () => {
    put($('#label'));
    await run(cursor.click('#off'));

    expect(log).toContain('pointerdown:label');
    expect(log).not.toContain('click:off');
  });

  it('presses the element itself where the browser cannot tell', async () => {
    put(null);
    await run(cursor.click('#inner'));

    expect(log).toContain('click:inner');
  });

  it('presses a hidden element itself, because it has no place', async () => {
    put($('#cover'));
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(new DOMRect());
    await run(cursor.click('#inner'));

    expect(log).toContain('click:inner');
  });

  it.each([
    ['lets a mouse through', 'style="pointer-events: none"'],
    ['is inert', 'inert'],
    ['is invisible', 'style="visibility: hidden"'],
  ])('presses an element that %s, because nothing covers it', async (_how, attribute) => {
    // Demos keep people out in this way, and the cursor still has to work in them.
    document.body.insertAdjacentHTML(
      'beforeend',
      `<p ${attribute}><button id="demo"></button></p>`,
    );
    const pressed = vi.fn();
    $('#demo').addEventListener('click', pressed);
    put($('#cover'));

    await run(cursor.click('#demo'));

    expect(pressed).toHaveBeenCalledOnce();
    expect(log).toEqual([]);
  });

  it('presses the element when only the one around it is there', async () => {
    put($('#wrap'));
    await run(cursor.click('#inner'));

    expect(log).toContain('click:inner');
  });

  it('looks into a shadow root', async () => {
    const root = $('#wrap').attachShadow({ mode: 'closed' });
    const deep = root.appendChild(document.createElement('button'));
    const pressed = vi.fn();
    deep.addEventListener('click', pressed);
    put($('#wrap'));
    put(deep, root);

    await run(cursor.click(deep));
    expect(pressed).toHaveBeenCalledOnce();

    // A root answers with its host where it has nothing, and the host only surrounds the button.
    put($('#wrap'), root);
    await run(cursor.click(deep));
    expect(pressed).toHaveBeenCalledTimes(2);
  });

  it('looks into a frame, in the coordinates of the frame', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const page = frame.contentDocument!;
    const button = page.body.appendChild(page.createElement('button'));
    button.getBoundingClientRect = () => new DOMRect(20, 30, 10, 10);
    const pressed = vi.fn();
    button.addEventListener('click', pressed);
    put(frame);
    put(button, page);

    await run(cursor.click(button));

    expect(pressed).toHaveBeenCalledOnce();
    expect(page.elementFromPoint).toHaveBeenCalledWith(25, 35);
  });

  it('types into the field although something covers it', async () => {
    put($('#cover'));
    await run(cursor.type('#field', 'ab', { delay: 0 }));

    expect(log).toContain('click:cover');
    expect($('#field')).toMatchObject({ value: 'ab' });
    expect(document.activeElement).toBe($('#field'));
  });

  it('warns about a press that goes to something else', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    cursor.use(new LoggingPlugin({ level: 'warn' }));

    put($('#inner'));
    await run(cursor.click('#wrap'));
    expect(warn).not.toHaveBeenCalled();

    // It goes away with the press, like the backdrop of a menu.
    $('#cover').addEventListener('pointerdown', (event) => (event.target as Element).remove());
    const cover = $('#cover');
    put(cover);
    await run(cursor.click('#inner'));
    expect(warn.mock.calls).toEqual([[expect.stringContaining('covers'), $('#inner'), cover]]);
  });
});
