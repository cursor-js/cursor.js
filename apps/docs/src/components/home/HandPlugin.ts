import type { Cursor, CursorPlugin } from '@cursor.js/core';

declare module '@cursor.js/core/augment' {
  interface Cursor {
    /** Draws the lines of an SVG group by hand. They need `pathLength="1"`. */
    draw(target: string, options?: { duration?: number }): this;
  }
}

const FRAME_MS = 16;

/** A plugin of our own: the cursor draws. The lines are hidden until it gets there. */
export class HandPlugin implements CursorPlugin {
  name = 'hand';

  install(cursor: Cursor) {
    Object.getPrototypeOf(cursor).draw = function (
      this: Cursor,
      target: string,
      { duration = 650 }: { duration?: number } = {},
    ) {
      return this.addStep(() => draw(this, target, duration));
    };
  }
}

async function draw(cursor: Cursor, target: string, duration: number) {
  const group = document.querySelector(target);
  const lines = [...(group?.querySelectorAll('path') ?? [])];
  if (lines.length === 0) return;

  const [way] = lines;
  const length = way.getTotalLength();
  const at = (progress: number) => {
    const point = way.getPointAtLength(progress * length).matrixTransform(way.getScreenCTM()!);
    return { x: point.x + window.scrollX, y: point.y + window.scrollY };
  };
  const show = (progress: number) => {
    for (const line of lines) line.style.strokeDashoffset = String(1 - progress);
  };

  const start = at(0);
  await cursor.glideTo(start.x, start.y);

  const steps = Math.max(1, Math.round(duration / FRAME_MS));
  for (let step = 1; step <= steps; step++) {
    await cursor.sleep(FRAME_MS);
    const time = step / steps;
    // A hand starts and stops slowly.
    const progress = time * time * (3 - 2 * time);
    const { x, y } = at(progress);
    cursor.teleportTo(x, y);
    show(progress);
  }
}
