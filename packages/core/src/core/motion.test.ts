import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCalmPath, naturalMoveTime, nextFrame } from './motion.js';

describe('motion', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('grows the time of a move with the logarithm of the distance', () => {
    expect(naturalMoveTime(50)).toBeGreaterThan(250);
    expect(naturalMoveTime(1700)).toBeLessThan(800);
    expect(naturalMoveTime(400) - naturalMoveTime(200)).toBeCloseTo(
      naturalMoveTime(1600) - naturalMoveTime(800),
      -1,
    );
  });

  it('draws a calm path as a straight line that ends on the target', () => {
    const path = createCalmPath({ x: 0, y: 10 }, { x: 100, y: 60 });

    expect(path(0)).toEqual({ x: 0, y: 10 });
    expect(path(1)).toEqual({ x: 100, y: 60 });
    const { x, y } = path(0.4);
    expect((y - 10) / (x - 0)).toBeCloseTo(0.5);
  });

  describe('nextFrame', () => {
    it('runs once on the animation frame', () => {
      vi.useFakeTimers();
      const callback = vi.fn();
      nextFrame(callback);

      vi.advanceTimersByTime(17);
      expect(callback).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('runs once on a timer when frames are paused, and drops the late frame', () => {
      vi.useFakeTimers();
      vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
      const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
      const callback = vi.fn();
      nextFrame(callback);

      vi.advanceTimersByTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(cancel).toHaveBeenCalledWith(7);
    });

    it('works with a synchronous requestAnimationFrame mock', () => {
      vi.useFakeTimers();
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
        run(0);
        return 1;
      });
      const callback = vi.fn();
      nextFrame(callback);

      vi.advanceTimersByTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });
});
