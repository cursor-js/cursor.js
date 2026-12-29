// Consumes the built package the way a Node ESM project with `moduleResolution: nodenext` does.
// Run with `pnpm --filter @cursor.js/core test:types` after a build.
import {
  Cursor,
  SayPlugin,
  SpeechPlugin,
  createSpeechKey,
  ttsEndpoint,
  ttsStatic,
  type CursorOptions,
  type CursorPoint,
  type CursorStartPoint,
  type CursorTarget,
  type DragDistance,
  type DragOptions,
  type ElementTarget,
  type PointerPosition,
  type TargetBox,
  type TTSProvider,
  type VirtualElement,
  type WaitForOptions,
  type WaitForPressOptions,
} from '@cursor.js/core';

const providers: TTSProvider[] = [ttsStatic('/voices'), ttsEndpoint('/api/tts')];
const cursor = new Cursor({ speed: 0.5 })
  .use(new SayPlugin())
  .use(new SpeechPlugin({ tts: providers }));

// Methods that plugins add through module augmentation must be visible as well.
cursor.say('Hello', { speech: { voice: 'Kore' } });
cursor.prompt('Continue?');

const key: Promise<string> = createSpeechKey({ text: 'Hello', lang: 'en-US' });
void key;

// Plugin authors add methods to Cursor by augmenting `@cursor.js/core/augment`, the module that
// declares the class (augmenting the package root does not merge into a re-exported class).
declare module '@cursor.js/core/augment' {
  interface Cursor {
    highlight(selector: string): this;
  }
}

cursor.highlight('#title').say('Here');

// Every type in the signatures of the public API can be imported by name.
const startPoint: CursorStartPoint = '#start';
const options: CursorOptions = {
  startPoint,
  position: 'fixed',
  moveDuration: (px) => px,
  pressDelay: 0,
};
const wait: WaitForOptions = { state: 'hidden', timeout: 500 };
const point: CursorPoint = { x: 1, y: 2 };
const position: PointerPosition = { clientX: point.x, clientY: point.y };
void position;

// An async function can return a cursor, and the sequence is awaited with `finished`.
async function create(): Promise<Cursor> {
  return new Cursor(options);
}
const created: Cursor = await create();
await created.waitFor('#panel', wait).waitForPress('#save').finished;
// @ts-expect-error A cursor is not a promise.
created.then(() => {});

// Targets: functions, and places without an element.
const find: ElementTarget = () => document.querySelector('#late');
const place: VirtualElement = { getBoundingClientRect: () => new DOMRect(1, 2, 3, 4) };
const box = (): TargetBox | null => null;
const anywhere: CursorTarget[] = ['#a', document.body, find, place, box, () => place];
created
  .hover(box)
  .hover(place)
  .move(box)
  .waitFor(box)
  .click(find)
  .type(find, 'x')
  .waitForPress(find);
for (const target of anywhere) created.hover(target);
const by: DragDistance = { dx: 40 };
const slowly: DragOptions = { hold: 600, duration: 900 };
const still: WaitForPressOptions = { pulse: false };
created
  .drag(find, box, slowly)
  .drag('#thumb', by)
  .point(place)
  .key('Control+k')
  .hide()
  .show()
  .waitForPress('#save', still)
  .cancel();
// @ts-expect-error A place cannot be dragged.
created.drag(box, '#zone');
// @ts-expect-error A place cannot be clicked.
created.click(box);
// @ts-expect-error A place cannot be pressed.
created.waitForPress(place);
