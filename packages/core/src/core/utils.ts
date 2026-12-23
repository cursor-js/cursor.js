import { easeInOut } from './motion.js';

export function bezierCurve(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  let p = uuu * p0; // (1-t)^3 * p0
  p += 3 * uu * t * p1; // 3 * (1-t)^2 * t * p1
  p += 3 * u * tt * p2; // 3 * (1-t) * t^2 * p2
  p += ttt * p3; // t^3 * p3

  return p;
}

/**
 * Creates a slightly curved, eased path and returns a function that gives the position at a
 * progress from 0 to 1. Sample it by elapsed time to animate a move of a fixed duration. Pass a
 * seeded `random` to get the same path every time.
 */
export function createHumanPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  random: () => number = Math.random,
): (progress: number) => { x: number; y: number } {
  const distance = Math.hypot(endX - startX, endY - startY);

  // Control points based on distance for curvature
  const cp1X = startX + (endX - startX) * 0.25 + (random() - 0.5) * distance * 0.2;
  const cp1Y = startY + (endY - startY) * 0.25 + (random() - 0.5) * distance * 0.2;

  const cp2X = startX + (endX - startX) * 0.75 + (random() - 0.5) * distance * 0.2;
  const cp2Y = startY + (endY - startY) * 0.75 + (random() - 0.5) * distance * 0.2;

  return (progress) => {
    const easeT = easeInOut(Math.min(Math.max(progress, 0), 1));

    return {
      x: bezierCurve(easeT, startX, cp1X, cp2X, endX),
      y: bezierCurve(easeT, startY, cp1Y, cp2Y, endY),
    };
  };
}

/** The points of a human-like path, one about every 5 px. */
export function generateHumanPath(startX: number, startY: number, endX: number, endY: number) {
  const path = createHumanPath(startX, startY, endX, endY);
  const distance = Math.hypot(endX - startX, endY - startY);
  const steps = Math.max(10, Math.floor(distance / 5));

  return Array.from({ length: steps + 1 }, (_, i) => path(i / steps));
}

// React 16+ native setter wrapper
export function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(element, 'value')?.set;
  const prototype = Object.getPrototypeOf(element);
  const prototypeValueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;

  if (valueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter?.call(element, value);
  } else if (valueSetter) {
    valueSetter.call(element, value);
  } else {
    element.value = value;
  }
}
