import { cursorScript, type CursorScript } from '@cursor.js/remotion';

/** The scene, step by step. The website shows the same list as a timeline under the video. */
export const STEPS: { code: string; add: (script: CursorScript) => CursorScript }[] = [
  { code: '.wait(500)', add: (script) => script.wait(500) },
  { code: ".click('#invite')", add: (script) => script.click('#invite') },
  {
    code: ".type('#email', 'grace@example.com')",
    add: (script) => script.type('#email', 'grace@example.com'),
  },
  { code: ".click('#role-editor')", add: (script) => script.click('#role-editor') },
  { code: ".click('#send')", add: (script) => script.click('#send') },
  {
    code: '.wait(500).move({ x: 940, y: 560 })',
    add: (script) => script.wait(500).move({ x: 940, y: 560 }),
  },
  { code: '.wait(1500)', add: (script) => script.wait(1500) },
];

const start = cursorScript({ from: { x: 1040, y: 640 } });

export const script = STEPS.reduce((before, { add }) => add(before), start);

/** When every step runs, in milliseconds. */
export function stepTimes() {
  let before = start;
  return STEPS.map(({ code, add }) => {
    const after = add(before);
    const times = { code, from: before.durationMs, to: after.durationMs };
    before = after;
    return times;
  });
}
