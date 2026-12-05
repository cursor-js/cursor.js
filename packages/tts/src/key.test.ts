import { describe, expect, it } from 'vitest';
// The browser implementation, imported from core's source so both are tested together.
import { createSpeechKey as createClientKey } from '../../core/src/plugins/tts.js';
import { createSpeechKey } from './key.js';

// Same reference values as packages/core/src/plugins/tts.test.ts.
const HELLO_KEY = '28ee321eab629265c79b44486d50270cad64ddef9129167e2486db8722a61992';
const MERHABA_KEY = '356af088bf80b722f6bcdd28aea1d804cbd53871bcd33aef736426cc161b1fcc';

describe('createSpeechKey (server)', () => {
  it('matches the reference keys', async () => {
    await expect(createSpeechKey({ text: 'Hello', lang: 'en-US' })).resolves.toBe(HELLO_KEY);
    await expect(
      createSpeechKey({
        text: 'Merhaba',
        lang: 'tr-TR',
        voice: 'Kore',
        options: { style: 'warm', a: 1 },
      }),
    ).resolves.toBe(MERHABA_KEY);
  });

  it('matches the key the browser computes for the same line', async () => {
    const inputs = [
      { text: 'Hello', lang: 'en-US' },
      { text: 'Çok güzel 👋', lang: 'tr-TR', voice: 'Kore' },
      { text: 'x', lang: 'en', options: { nested: { b: 2, a: [3, { d: 1, c: 0 }] }, flag: true } },
    ];

    for (const input of inputs) {
      await expect(createSpeechKey(input)).resolves.toBe(await createClientKey(input));
    }
  });
});
