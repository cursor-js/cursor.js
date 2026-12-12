export interface Point {
  x: number;
  y: number;
}

/** The longest a move takes while reduced motion is in effect. */
export const CALM_MOVE_MS = 300;

/**
 * Animation frames stop in background tabs and off-screen frames. A timer takes over when a frame
 * has not arrived after this many milliseconds.
 */
const FRAME_FALLBACK_MS = 250;

/** Runs `callback` on the next animation frame, or on a timer where frames are paused. */
export function nextFrame(callback: () => void): void {
  if (typeof window === 'undefined' || !window.requestAnimationFrame) {
    setTimeout(callback, 16);
    return;
  }

  let frame = 0;
  const run = () => {
    clearTimeout(timer);
    window.cancelAnimationFrame(frame);
    callback();
  };
  const timer = setTimeout(run, FRAME_FALLBACK_MS);
  frame = window.requestAnimationFrame(run);
}

/**
 * Milliseconds a person needs for a move at speed 1. Following Fitts's law the time grows with the
 * logarithm of the distance: about 0.3 s for 50 px, 0.45 s for 200 px and 0.75 s for 1700 px.
 */
export function naturalMoveTime(distance: number): number {
  return 150 + 90 * Math.log2(1 + distance / 20);
}

/** Starts and ends a movement gently; maps a progress from 0 to 1 onto itself. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

/** A straight, eased path for people who prefer reduced motion. */
export function createCalmPath(from: Point, to: Point): (progress: number) => Point {
  return (progress) => {
    if (progress >= 1) return to;
    const eased = easeInOut(progress);
    return { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
  };
}

export function systemPrefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
