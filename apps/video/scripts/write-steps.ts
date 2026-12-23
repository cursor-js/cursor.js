import { writeFileSync } from 'node:fs';
import { script, stepTimes } from '../src/script.ts';

// The timeline on the home page of the website.
writeFileSync(
  new URL('../../docs/src/components/home/invite-steps.json', import.meta.url),
  JSON.stringify({ durationMs: script.durationMs, steps: stepTimes() }, null, 2) + '\n',
);
