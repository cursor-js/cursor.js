import * as buttonSounds from 'button-sounds';
import { Cursor, SoundPlugin } from '@cursor.js/core';

// The package fits as it is, and only its own sounds can be chosen.
new Cursor().use(
  new SoundPlugin({
    pack: buttonSounds,
    click: 'asus-mouse',
    typing: (key) => (key === ' ' ? 'hi75-space' : 'hi75-soft'),
  }),
);

new SoundPlugin({
  pack: buttonSounds,
  // @ts-expect-error There is no such sound.
  click: 'trombone',
});

// Without a pack nothing changes.
new SoundPlugin({ clickSoundUrl: '/click.mp3', volume: 0.3 });
