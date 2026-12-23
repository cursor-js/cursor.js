import type { Cursor } from '@cursor.js/core';

/** A line of code and what it does. The page shows and runs the same list. */
export interface Step {
  code: string;
  run: (cursor: Cursor) => Cursor;
}

export const click = (target: string): Step => ({
  code: `.click('${target}')`,
  run: (cursor) => cursor.click(target),
});

export const hover = (target: string): Step => ({
  code: `.hover('${target}')`,
  run: (cursor) => cursor.hover(target),
});

export const draw = (target: string, duration?: number): Step => ({
  code: `.draw('${target}')`,
  run: (cursor) => cursor.draw(target, { duration }),
});

export const say = (text: string, duration = 1400): Step => ({
  code: `.say('${text}')`,
  run: (cursor) => cursor.say(text, { duration }),
});

export const type = (target: string, text: string): Step => ({
  code: `.type('${target}', '${text}')`,
  run: (cursor) => cursor.type(target, text, { delay: 55 }),
});

/** Runs steps one after another and tells which one is running. */
export function perform(cursor: Cursor, steps: readonly Step[], onStep: (index: number) => void) {
  steps.forEach((step, index) => step.run(cursor.do(() => onStep(index))));
  return cursor;
}
