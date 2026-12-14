import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor, type CursorOptions, type CursorPoint } from './Cursor.js';

const FRAME = 16;

/** Glides from (0, 0) and reports how long it took and every position on the way. */
async function glide(options: CursorOptions, to: CursorPoint) {
  const cursor = new Cursor({ startPoint: { x: 0, y: 0 }, ...options });
  const positions: CursorPoint[] = [];
  cursor.use({ name: 'recorder', install: () => {}, onMove: (x, y) => positions.push({ x, y }) });

  const start = performance.now();
  let duration = Number.NaN;
  const done = cursor.glideTo(to.x, to.y).then(() => {
    duration = performance.now() - start;
  });
  await vi.advanceTimersByTimeAsync(60_000);
  await done;

  return { cursor, duration, positions };
}

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: matches && query.includes('reduce'), media: query })),
  );
}

describe('Cursor motion', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  describe('time-based moves', () => {
    it('crosses a wide screen in about a second instead of growing with every pixel', async () => {
      const short = await glide({ speed: 1 }, { x: 170, y: 0 });
      const long = await glide({ speed: 1 }, { x: 1700, y: 0 });

      expect(long.duration).toBeLessThan(1000);
      expect(long.duration).toBeGreaterThan(short.duration);
      expect(long.duration).toBeLessThan(short.duration * 2);
    });

    it('uses speed as a multiplier on the time', async () => {
      const normal = await glide({ speed: 1 }, { x: 800, y: 0 });
      const half = await glide({ speed: 0.5 }, { x: 800, y: 0 });
      const double = await glide({ speed: 2 }, { x: 800, y: 0 });

      expect(Math.abs(half.duration - normal.duration * 2)).toBeLessThanOrEqual(FRAME * 2);
      expect(Math.abs(double.duration - normal.duration / 2)).toBeLessThanOrEqual(FRAME * 2);
    });

    it('moves once per frame and lands exactly on the target', async () => {
      const { cursor, duration, positions } = await glide({ speed: 1 }, { x: 900, y: 300 });

      expect(positions.length).toBeGreaterThan(10);
      expect(positions.length).toBeLessThanOrEqual(Math.ceil(duration / FRAME) + 1);
      expect(positions.at(-1)).toEqual({ x: 900, y: 300 });
      expect({ x: cursor.cursor.x, y: cursor.cursor.y }).toEqual({ x: 900, y: 300 });
    });

    it('does not spend time when the cursor is already there', async () => {
      const { duration, positions } = await glide({}, { x: 0, y: 0 });

      expect(duration).toBe(0);
      expect(positions).toEqual([{ x: 0, y: 0 }]);
    });

    it('finishes even when speed is 0', async () => {
      const { cursor } = await glide({ speed: 0 }, { x: 100, y: 0 });

      expect(cursor.cursor.x).toBe(100);
    });

    it('takes exactly moveDuration, whatever the speed', async () => {
      const { duration } = await glide({ speed: 0.2, moveDuration: 640 }, { x: 1500, y: 0 });

      expect(duration).toBeGreaterThanOrEqual(640);
      expect(duration).toBeLessThan(640 + FRAME * 2);
    });

    it('accepts a function of the distance as moveDuration', async () => {
      const moveDuration = vi.fn((distance: number) => distance / 2);
      const { duration } = await glide({ moveDuration }, { x: 600, y: 800 });

      expect(moveDuration).toHaveBeenCalledWith(1000);
      expect(duration).toBeGreaterThanOrEqual(500);
      expect(duration).toBeLessThan(500 + FRAME * 2);
    });

    it('ignores a moveDuration that is not a usable number', async () => {
      const natural = await glide({ speed: 1 }, { x: 500, y: 0 });
      const invalid = await glide({ speed: 1, moveDuration: () => Number.NaN }, { x: 500, y: 0 });

      expect(invalid.duration).toBe(natural.duration);
    });

    it('changes moveDuration through setState', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 5000 });
      let done = false;
      void cursor
        .setState({ moveDuration: 100 })
        .addStep(() => cursor.glideTo(400, 0))
        .finished.then(() => {
          done = true;
        });

      await vi.advanceTimersByTimeAsync(200);

      expect(done).toBe(true);
    });

    it('still jumps when humanize is off', async () => {
      const { duration, positions } = await glide({ humanize: false }, { x: 900, y: 300 });

      expect(duration).toBe(0);
      expect(positions).toEqual([{ x: 900, y: 300 }]);
    });
  });

  describe('flow control during a move', () => {
    it('holds its place while paused and finishes after play()', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 400 });
      const done = cursor.glideTo(1000, 0);
      await vi.advanceTimersByTimeAsync(200);

      cursor.pause();
      await vi.advanceTimersByTimeAsync(FRAME);
      const heldAt = cursor.cursor.x;
      await vi.advanceTimersByTimeAsync(5000);
      expect(cursor.cursor.x).toBe(heldAt);
      expect(heldAt).toBeGreaterThan(0);
      expect(heldAt).toBeLessThan(1000);

      cursor.play();
      await vi.advanceTimersByTimeAsync(300);
      await done;
      expect(cursor.cursor.x).toBe(1000);
    });

    it('lands on the target when next() skips the move', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 4000 });
      const done = cursor.glideTo(1000, 0);
      await vi.advanceTimersByTimeAsync(100);

      cursor.next();
      await done;

      expect(cursor.cursor.x).toBe(1000);
    });

    it('stops where it is when the cursor is destroyed', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 }, moveDuration: 400 });
      const done = cursor.glideTo(1000, 0);
      const settled = expect(done).rejects.toThrow('aborted');
      await vi.advanceTimersByTimeAsync(200);

      cursor.destroy();
      const stoppedAt = cursor.cursor.x;
      await vi.advanceTimersByTimeAsync(1000);

      await settled;
      expect(cursor.cursor.x).toBe(stoppedAt);
      expect(stoppedAt).toBeLessThan(1000);
    });

    it('does not move when a plugin destroys the cursor as the move starts', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 } });
      cursor.use({
        name: 'destroyer',
        install: () => {},
        onMoveStart: () => cursor.destroy(),
      });

      const settled = expect(cursor.glideTo(500, 0)).rejects.toThrow('aborted');
      await vi.advanceTimersByTimeAsync(5000);

      await settled;
      expect(cursor.cursor.x).toBe(0);
    });

    it('lands once when a plugin calls next() while the cursor moves', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 } });
      const positions: number[] = [];
      cursor.use({
        name: 'impatient',
        install: () => {},
        onMove: (x) => {
          positions.push(x);
          cursor.next();
        },
      });

      const done = cursor.glideTo(500, 0);
      await vi.advanceTimersByTimeAsync(100);
      await done;

      expect(positions).toHaveLength(2);
      expect(cursor.cursor.x).toBe(500);
    });

    it('rejects the move when a plugin destroys the cursor on arrival', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 } });
      cursor.use({
        name: 'destroyer',
        install: () => {},
        onMove: (x) => {
          if (x === 500) cursor.destroy();
        },
      });

      const settled = expect(cursor.glideTo(500, 0)).rejects.toThrow('aborted');
      await vi.advanceTimersByTimeAsync(5000);
      await settled;
    });

    it('fails the move instead of hanging when a plugin throws in onMove', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 } });
      cursor.use({
        name: 'broken',
        install: () => {},
        onMove: () => {
          throw new Error('broken plugin');
        },
      });

      const settled = expect(cursor.glideTo(500, 0)).rejects.toThrow('broken plugin');
      await vi.advanceTimersByTimeAsync(100);
      await settled;
    });
  });

  describe('reduced motion', () => {
    const offLine = (positions: CursorPoint[]) => Math.max(...positions.map((p) => Math.abs(p.y)));

    beforeEach(() => {
      vi.spyOn(Math, 'random').mockReturnValue(0.9); // A visible curve for humanized moves.
    });

    it('glides calmly, without jumping, when the system asks for reduced motion', async () => {
      mockReducedMotion(true);
      const { duration, positions } = await glide({}, { x: 1200, y: 0 });

      expect(offLine(positions)).toBe(0);
      expect(duration).toBeLessThanOrEqual(300 + FRAME * 2);
      expect(positions.length).toBeGreaterThan(5);
      expect(positions.at(-1)).toEqual({ x: 1200, y: 0 });
    });

    it('moves normally when the system does not ask for it', async () => {
      mockReducedMotion(false);
      const { duration, positions } = await glide({}, { x: 1200, y: 0 });

      expect(offLine(positions)).toBeGreaterThan(10);
      expect(duration).toBeGreaterThan(400);
    });

    it('can always be calm', async () => {
      mockReducedMotion(false);
      const { positions } = await glide({ reducedMotion: 'calm' }, { x: 1200, y: 0 });

      expect(offLine(positions)).toBe(0);
    });

    it('can ignore the system preference', async () => {
      mockReducedMotion(true);
      const { positions } = await glide({ reducedMotion: 'ignore' }, { x: 1200, y: 0 });

      expect(offLine(positions)).toBeGreaterThan(10);
    });

    it('never makes a short custom duration longer', async () => {
      const { duration } = await glide(
        { reducedMotion: 'calm', moveDuration: 100 },
        { x: 1200, y: 0 },
      );

      expect(duration).toBeLessThan(100 + FRAME * 2);
    });
  });

  describe('in a background tab', () => {
    beforeEach(() => {
      // Browsers do not run animation frames for hidden pages.
      vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    });

    it('keeps moving and waiting without animation frames', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 } });
      let done = false;
      void cursor
        .wait(300)
        .addStep(() => cursor.glideTo(1000, 0))
        .finished.then(() => {
          done = true;
        });

      await vi.advanceTimersByTimeAsync(5000);

      expect(done).toBe(true);
      expect(cursor.cursor.x).toBe(1000);
    });

    it('still respects pause()', async () => {
      const cursor = new Cursor({ startPoint: { x: 0, y: 0 } });
      let done = false;
      void cursor.wait(300).finished.then(() => {
        done = true;
      });
      cursor.pause();

      await vi.advanceTimersByTimeAsync(5000);
      expect(done).toBe(false);

      cursor.play();
      await vi.advanceTimersByTimeAsync(1000);
      expect(done).toBe(true);
    });
  });
});
