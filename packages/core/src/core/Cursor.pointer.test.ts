import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';

const BOUNDARY = ['over', 'enter', 'out', 'leave'].flatMap((t) => [`pointer${t}`, `mouse${t}`]);
const PRESS = [
  'pointerdown',
  'mousedown',
  'focus',
  'pointerup',
  'mouseup',
  'click',
  'pointercancel',
];

/** Logs `type:id` for every event of the given types that reaches one of the elements itself. */
function record(types: string[], ...elements: Element[]) {
  const log: string[] = [];
  for (const element of elements) {
    for (const type of types) {
      element.addEventListener(type, (event) => {
        if (event.target === element) log.push(`${type}:${element.id}`);
      });
    }
  }
  return log;
}

describe('Cursor pointer events', () => {
  let cursor: Cursor;
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;

  /** Runs a sequence to its end on fake time. */
  async function run(sequence: Cursor) {
    const done = sequence.finished.then(() => {});
    await vi.advanceTimersByTimeAsync(2000);
    await done;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="menu">
        <button id="trigger">Menu</button>
        <div id="list"><button id="item">Item</button></div>
      </div>
      <button id="other">Other</button>
    `;
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const left = { trigger: 100, item: 300, other: 500 }[this.id] ?? 0;
      return new DOMRect(left, 100, 100, 40);
    });
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, humanize: false });
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('enters an element with the events a mouse fires, at the position of the cursor', async () => {
    const log = record([...BOUNDARY, 'pointermove', 'mousemove'], $('#trigger'));
    const moves: PointerEvent[] = [];
    $('#trigger').addEventListener('pointermove', (event) => moves.push(event));

    await run(cursor.hover('#trigger'));

    expect(log).toEqual([
      'pointerover:trigger',
      'pointerenter:trigger',
      'mouseover:trigger',
      'mouseenter:trigger',
      'pointermove:trigger',
      'mousemove:trigger',
    ]);
    expect(moves[0]).toMatchObject({ pointerType: 'mouse', clientX: 150, clientY: 120 });
    expect($('#trigger').classList.contains('actor-hover')).toBe(true);
  });

  it('moves over the page before it enters the first element', async () => {
    const log: string[] = [];
    for (const type of ['pointermove', 'pointerover']) {
      document.addEventListener(type, (event) =>
        log.push(`${type}:${(event.target as Element).id}`),
      );
    }

    await run(cursor.hover('#trigger'));

    expect(log.slice(0, 2)).toEqual(['pointerover:', 'pointermove:']);
    expect(log.slice(-2)).toEqual(['pointerover:trigger', 'pointermove:trigger']);
  });

  it('does not leave a container while it moves between two of its children', async () => {
    const log = record(BOUNDARY, $('#menu'));
    await run(cursor.hover('#trigger'));
    log.length = 0;

    await run(cursor.hover('#item'));

    expect(log.filter((entry) => /leave|enter/.test(entry))).toEqual([]);
  });

  it('leaves the previous element and everything the next one is not in', async () => {
    await run(cursor.hover('#item'));
    const log = record(['pointerleave', 'mouseleave'], $('#item'), $('#list'), $('#menu'));

    await run(cursor.hover('#other'));

    expect(log).toEqual([
      'pointerleave:item',
      'pointerleave:list',
      'pointerleave:menu',
      'mouseleave:item',
      'mouseleave:list',
      'mouseleave:menu',
    ]);
    expect($('#item').classList.contains('actor-hover')).toBe(false);
  });

  it('leaves the hovered element before it travels and enters the next one on arrival', async () => {
    await run(cursor.hover('#trigger'));
    const log = record(['pointerleave', 'pointerenter'], $('#trigger'), $('#other'));
    const travelMoves = vi.fn();
    document.body.addEventListener('pointermove', (event) => {
      if (event.target === document.body) travelMoves(event.clientX);
    });

    cursor.setState({ humanize: true, moveDuration: 400 }).hover('#other');
    await vi.advanceTimersByTimeAsync(200);
    expect(travelMoves.mock.calls.length).toBeGreaterThan(1);
    expect(log).toEqual(['pointerleave:trigger']);

    await vi.advanceTimersByTimeAsync(400);
    expect(log).toEqual(['pointerleave:trigger', 'pointerenter:other']);
  });

  it('keeps ancestors consistent when the hovered element was removed', async () => {
    await run(cursor.hover('#item'));
    const log = record(['mouseleave', 'mouseenter'], $('#list'), $('#menu'), document.body);
    $('#item').remove();

    await run(cursor.hover('#other'));

    expect(log).toEqual(['mouseleave:list', 'mouseleave:menu']);
  });

  it('leaves the hovered element when the cursor moves away without a target', async () => {
    await run(cursor.hover('#trigger'));
    const log = record(['pointerleave', 'mouseleave'], $('#trigger'));

    await run(cursor.move(700, 700));

    expect(log).toEqual(['pointerleave:trigger', 'mouseleave:trigger']);
    expect($('#trigger').classList.contains('actor-hover')).toBe(false);
  });

  it('moves once more after it left an element for a place, so that tooltips close', async () => {
    await run(cursor.hover('#trigger'));
    const log: string[] = [];
    $('#trigger').addEventListener('pointerleave', () => {
      log.push('leave');
      setTimeout(() => log.push('page'), 0);
    });
    document.body.addEventListener('pointermove', () => log.push('move'));

    await run(cursor.move(700, 700));

    expect(log).toEqual(['leave', 'move', 'page', 'move']);
  });

  it('leaves everything when it is destroyed', async () => {
    await run(cursor.hover('#trigger'));
    const log = record(['pointerleave'], $('#trigger'), document.body);

    cursor.destroy();

    expect(log).toEqual(['pointerleave:trigger', 'pointerleave:']);
  });

  it('presses, focuses and releases in order, without entering again', async () => {
    const log = record([...PRESS, 'pointerenter', 'mouseenter'], $('#trigger'));

    await run(cursor.click('#trigger'));

    expect(log).toEqual([
      'pointerenter:trigger',
      'mouseenter:trigger',
      'pointerdown:trigger',
      'mousedown:trigger',
      'focus:trigger',
      'pointerup:trigger',
      'mouseup:trigger',
      'click:trigger',
    ]);
  });

  it('lets the page react between the press and the release', async () => {
    const log: string[] = [];
    $('#trigger').addEventListener('pointerdown', () => {
      setTimeout(() => log.push('page'), 0);
    });
    $('#trigger').addEventListener('pointerup', () => log.push('release'));

    await run(cursor.click('#trigger'));

    expect(log).toEqual(['page', 'release']);
  });

  it('cancels the press when the cursor is destroyed while it is down', async () => {
    const log = record(PRESS, $('#trigger'));
    $('#trigger').addEventListener('pointerdown', () => setTimeout(() => cursor.destroy(), 0));

    await run(cursor.click('#trigger'));

    expect(log).toEqual([
      'pointerdown:trigger',
      'mousedown:trigger',
      'focus:trigger',
      'pointercancel:trigger',
    ]);
  });

  it('goes to the first visible match of a selector', async () => {
    $('#trigger').style.display = 'none';
    const clicked: string[] = [];
    document.body.addEventListener('click', (event) => {
      clicked.push((event.target as Element).id);
    });

    await run(cursor.click('button'));

    expect(clicked).toEqual(['item']);
  });
});
