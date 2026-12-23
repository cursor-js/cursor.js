import '@fontsource-variable/mona-sans/standard.css';
import { Composition } from 'remotion';
import { Invite } from './Invite';
import { script } from './script';

const FPS = 30;

export function Root() {
  return (
    <Composition
      id="Invite"
      component={Invite}
      durationInFrames={script.durationInFrames(FPS)}
      fps={FPS}
      width={1280}
      height={720}
    />
  );
}
