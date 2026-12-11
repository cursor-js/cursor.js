// Consumes the built package the way a Node ESM project with `moduleResolution: nodenext` does.
// Run with `pnpm --filter @cursor.js/core test:types` after a build.
import {
  Cursor,
  SayPlugin,
  SpeechPlugin,
  createSpeechKey,
  ttsEndpoint,
  ttsStatic,
  type TTSProvider,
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
