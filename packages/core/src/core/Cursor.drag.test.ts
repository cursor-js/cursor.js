import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, type CursorPoint } from './Cursor.js';

const TYPES = ['over', 'enter', 'out', 'leave', 'down', 'move', 'up', 'cancel'].flatMap((type) => [
  `pointer${type}`,
  `mouse${type}`,
]);

describe('Cursor.drag()', () => {
  let cursor: Cursor;
  let log: string[];
  const boxes: Record<string, number> = { item: 100, grip: 100, zone: 500 };
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;

  async function run(sequence: Cursor) {
    const done = sequence.finished.then(() => {});
    await vi.advanceTimersByTimeAsync(5000);
    await done;
  }

  /** The entries of the log from the press on, without repeated moves. */
  const fromPress = () =>
    log.slice(log.indexOf('pointerdown:grip')).filter((entry, i, all) => {
      const isMove = /^(pointer|mouse)move/.test(entry);
      return !isMove || !all.slice(Math.max(0, i - 2), i).includes(entry);
    });

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML =
      '<div id="list"><div id="item"><b id="grip"></b></div><div id="zone"></div></div>';
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return new DOMRect(boxes[this.id] ?? 0, 100, 100, 40);
    });
    document.elementFromPoint = (x) => {
      if (x >= 100 && x <= 200) return $('#grip');
      return x >= 500 && x <= 600 ? $('#zone') : $('#list');
    };
    log = [];
    for (const element of document.querySelectorAll('[id]')) {
      for (const type of [...TYPES, 'click', 'gotpointercapture', 'lostpointercapture']) {
        element.addEventListener(type, (event) => {
          if (event.target === element) log.push(`${type}:${element.id}`);
        });
      }
    }
    cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 300 });
  });

  afterEach(() => {
    cursor.destroy();
    delete (document as Partial<Document>).elementFromPoint;
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('sends the events of a mouse to what is under it', async () => {
    await run(cursor.drag('#item', '#zone'));

    // Recorded from a real mouse in Chrome.
    expect(fromPress()).toEqual([
      'pointerdown:grip',
      'mousedown:grip',
      'pointermove:grip',
      'mousemove:grip',
      'pointerout:grip',
      'pointerleave:grip',
      'pointerleave:item',
      'pointerover:list',
      'mouseout:grip',
      'mouseleave:grip',
      'mouseleave:item',
      'mouseover:list',
      'pointermove:list',
      'mousemove:list',
      'pointerout:list',
      'pointerover:zone',
      'pointerenter:zone',
      'mouseout:list',
      'mouseover:zone',
      'mouseenter:zone',
      'pointermove:zone',
      'mousemove:zone',
      'pointerup:zone',
      'mouseup:zone',
      'click:list',
    ]);
  });

  it('sends them to the element that captured the pointer', async () => {
    const held: boolean[] = [];
    const item = $('#item');
    item.addEventListener('pointerdown', (event) => {
      item.setPointerCapture(event.pointerId);
      held.push(item.hasPointerCapture(event.pointerId));
    });
    item.addEventListener('lostpointercapture', (event) => {
      held.push(item.hasPointerCapture(event.pointerId));
    });

    await run(cursor.drag('#item', '#zone'));

    expect(fromPress()).toEqual([
      'pointerdown:grip',
      'mousedown:grip',
      'pointerout:grip',
      'pointerleave:grip',
      'pointerover:item',
      'gotpointercapture:item',
      'mouseout:grip',
      'mouseleave:grip',
      'mouseover:item',
      'pointermove:item',
      'mousemove:item',
      'pointerup:item',
      'mouseup:item',
      'lostpointercapture:item',
      'click:item',
      'pointerout:item',
      'pointerleave:item',
      'pointerover:zone',
      'pointerenter:zone',
      'mouseout:item',
      'mouseleave:item',
      'mouseover:zone',
      'mouseenter:zone',
    ]);
    expect(held).toEqual([true, false]);
    expect(Object.hasOwn(item, 'setPointerCapture')).toBe(false);
  });

  it('follows the page when it releases the capture itself', async () => {
    const item = $('#item');
    item.addEventListener('pointerdown', (event) => item.setPointerCapture(event.pointerId));
    item.addEventListener('pointermove', (event) => {
      if (event.clientX > 550 - 1) item.releasePointerCapture(event.pointerId);
    });

    await run(cursor.drag('#item', '#zone'));

    expect(log.filter((entry) => /up:|lost/.test(entry))).toEqual([
      'lostpointercapture:item',
      'pointerup:zone',
      'mouseup:zone',
    ]);
  });

  it('sends no mouse events when the page cancels pointerdown', async () => {
    $('#item').addEventListener('pointerdown', (event) => event.preventDefault());
    await run(cursor.drag('#item', '#zone'));

    expect(fromPress().filter((entry) => /mouse(down|move|up)/.test(entry))).toEqual([]);
    expect(fromPress().slice(-2)).toEqual(['pointerup:zone', 'click:list']);
  });

  it('holds the button down while it moves', async () => {
    const moves: PointerEvent[] = [];
    $('#zone').addEventListener('pointermove', (event) => moves.push(event));
    await run(cursor.drag('#item', '#zone'));

    expect(moves.at(-1)).toMatchObject({ button: -1, buttons: 1, pressure: 0.5, clientX: 550 });
  });

  it('waits for `hold` before it moves and takes `duration` for the way', async () => {
    const times: Record<string, number> = {};
    document.addEventListener('pointerdown', () => (times.down = performance.now()), {
      once: true,
    });
    document.addEventListener('pointerup', () => (times.up = performance.now()), { once: true });
    let firstMove = Number.NaN;
    cursor.use({
      name: 'watch',
      install: () => {},
      onMove: () => {
        if (times.down && Number.isNaN(firstMove)) firstMove = performance.now();
      },
    });

    await run(cursor.drag('#item', '#zone', { hold: 500, duration: 1000 }));

    expect(firstMove - times.down).toBeGreaterThanOrEqual(500);
    expect(firstMove - times.down).toBeLessThan(550);
    expect(times.up - firstMove).toBeGreaterThanOrEqual(980);
    expect(times.up - firstMove).toBeLessThan(1200);
  });

  it('drags by a distance', async () => {
    const drops: CursorPoint[] = [];
    document.addEventListener(
      'pointerup',
      ({ clientX, clientY }) => drops.push({ x: clientX, y: clientY }),
      { once: true },
    );
    await run(cursor.drag('#item', { dx: 30, dy: 200 }));
    expect(drops).toEqual([{ x: 180, y: 320 }]);
  });

  it('aims at where the goal was when it left, also when it makes room', async () => {
    const drops: number[] = [];
    document.addEventListener('pointerup', (event) => drops.push(event.clientX), { once: true });
    $('#zone').addEventListener('pointerenter', () => (boxes.zone = 100), { once: true });

    await run(cursor.drag('#item', '#zone'));
    boxes.zone = 500;

    expect(drops).toEqual([550]);
  });

  it('lets go without a click when it is cancelled', async () => {
    cursor.drag('#item', '#zone');
    await vi.advanceTimersByTimeAsync(300 + 300 + 150 + 200);
    cursor.cancel();
    await vi.advanceTimersByTimeAsync(3000);

    expect(log).toContain('pointercancel:list');
    expect(log.some((entry) => /^(pointerup|mouseup|click)/.test(entry))).toBe(false);
  });

  it('leaves what it is on when it is destroyed', async () => {
    cursor.drag('#item', '#zone');
    await vi.advanceTimersByTimeAsync(300 + 300 + 150 + 200);
    log.length = 0;
    cursor.destroy();
    await vi.advanceTimersByTimeAsync(3000);

    expect(log.filter((entry) => entry.startsWith('pointer'))).toEqual([
      'pointerout:list',
      'pointerleave:list',
      'pointercancel:list',
    ]);
  });

  it('lets go when the goal is not there', async () => {
    const failure = expect(cursor.drag('#item', '#missing').finished).rejects.toThrow('#missing');
    await vi.advanceTimersByTimeAsync(3000);
    await failure;

    expect(log).toContain('pointercancel:grip');
  });

  it('is on what is under it afterwards', async () => {
    await run(cursor.drag('#item', '#zone'));
    expect($('#item').classList.contains('actor-hover')).toBe(false);
    log.length = 0;

    await run(cursor.move(700, 700));
    expect(log).toContain('pointerleave:zone');
  });
});
