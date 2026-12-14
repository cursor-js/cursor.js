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
  type PointerPosition,
  type TTSProvider,
  type WaitForOptions,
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
const options: CursorOptions = { startPoint, position: 'fixed', moveDuration: (px) => px };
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
