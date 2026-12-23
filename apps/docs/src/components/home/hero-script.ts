import {
  Cursor,
  RipplePlugin,
  SayPlugin,
  ThemePlugin,
  v1Default,
  v1Pointer,
  v1Text,
  type CursorPlugin,
} from '@cursor.js/core';

/** What the hero shows and runs. Both come from this list, so the page cannot lie about it. */
export const HERO_STEPS: { code: string; run: (cursor: Cursor) => Cursor }[] = [
  {
    code: `  .type('#todo-input', 'Water the plants')`,
    run: (cursor) => cursor.type('#todo-input', 'Water the plants', { delay: 55 }),
  },
  { code: `  .click('#todo-add')`, run: (cursor) => cursor.click('#todo-add') },
  { code: `  .click('#todo-check-1')`, run: (cursor) => cursor.click('#todo-check-1') },
  { code: `  .click('#todo-delete-2')`, run: (cursor) => cursor.click('#todo-delete-2') },
  {
    code: `  .say('Your turn.')`,
    run: (cursor) => cursor.say('Your turn.', { duration: 1600, waitUntilFinished: true }),
  },
];

const colors = { primary: '#00FF26', outline: '#0F2A21' };

/** The green cursor of the logo. */
export const siteCursorTheme = {
  default: v1Default({ colors }),
  pointer: v1Pointer({ colors }),
  text: v1Text({ colors }),
};

/** The height of the arrow at size 1. */
const ARROW_HEIGHT = 30;
const SVG = 'http://www.w3.org/2000/svg';

/** Draws the way of the cursor and a ring for every click. */
class TracePlugin implements CursorPlugin {
  name = 'trace';
  private cursor!: Cursor;
  private line = document.createElementNS(SVG, 'path');
  private way = '';

  constructor(private canvas: SVGSVGElement) {}

  install(cursor: Cursor) {
    this.cursor = cursor;
    this.canvas.replaceChildren(this.line);
  }

  onMove(x: number, y: number) {
    const point = this.toCanvas(x, y);
    this.way += `${this.way ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    this.line.setAttribute('d', this.way);
  }

  onClickStart() {
    const { x, y } = this.toCanvas(this.cursor.cursor.x, this.cursor.cursor.y);
    const ring = document.createElementNS(SVG, 'circle');
    ring.setAttribute('cx', x.toFixed(1));
    ring.setAttribute('cy', y.toFixed(1));
    ring.setAttribute('r', '9');
    this.canvas.append(ring);
  }

  private toCanvas(pageX: number, pageY: number) {
    const box = this.canvas.getBoundingClientRect();
    return { x: pageX - window.scrollX - box.left, y: pageY - window.scrollY - box.top };
  }
}

/** Changes the size of the cursor over some time, beside the steps. */
function resize(cursor: Cursor, from: number, to: number, ms: number) {
  const start = performance.now();
  const frame = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - start) / ms));
    cursor.setState({ size: from + (to - from) * (1 - (1 - progress) ** 3) });
    if (progress < 1 && cursor.cursor.el.isConnected) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/**
 * The big arrow at the end of the headline takes off, does the steps and lands where it came from.
 */
export function createHeroCursor({
  glyph,
  canvas,
  onStep,
}: {
  glyph: Element;
  canvas: SVGSVGElement;
  onStep: (index: number | null) => void;
}): Cursor {
  const tip = {
    getBoundingClientRect() {
      const { left, top, height } = glyph.getBoundingClientRect();
      const scale = height / ARROW_HEIGHT;
      return new DOMRect(left + 0.76 * scale, top + 1.14 * scale, 0, 0);
    },
  };
  const bigSize = glyph.getBoundingClientRect().height / ARROW_HEIGHT;

  const cursor = new Cursor({ speed: 0.5, size: bigSize, startPoint: tip });
  cursor.use(new ThemePlugin(siteCursorTheme));
  cursor.use(new RipplePlugin({ color: 'rgba(0, 115, 79, 0.35)', size: 44 }));
  cursor.use(new SayPlugin());
  cursor.use(new TracePlugin(canvas));

  cursor.wait(300).do(() => resize(cursor, bigSize, 1, 700));
  HERO_STEPS.forEach((step, index) => step.run(cursor.do(() => onStep(index))).wait(250));
  cursor
    .do(() => {
      onStep(null);
      resize(cursor, 1, bigSize, 900);
    })
    .move(tip)
    .wait(150);

  return cursor;
}
