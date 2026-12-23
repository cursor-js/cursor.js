import { PromptPlugin, SoundPlugin, type CursorPlugin } from '@cursor.js/core';
import {
  OutlinePlugin,
  ParticlePlugin,
  SpotlightPlugin,
  TrailPlugin,
  WaitForUserPlugin,
} from '@cursor.js/plugins';
import { click, hover, say, type, type Step } from './steps';
import type { Todo } from './use-todos';

/** A plugin and the line that turns it on. */
interface Part {
  code: string;
  create: () => CursorPlugin;
}

export interface Job {
  id: string;
  label: string;
  needs?: Part[];
  steps: (todos: readonly Todo[]) => Step[];
}

const IDEAS = ['Water the plants', 'Call grandma', 'Fix the bike', 'Learn to juggle'];

const nextIdea = (todos: readonly Todo[]) =>
  IDEAS.find((idea) => todos.every(({ text }) => text !== idea)) ?? IDEAS[0];

export const JOBS: Job[] = [
  {
    id: 'add',
    label: 'Add a task',
    steps: (todos) => [type('#todo-input', nextIdea(todos)), click('#todo-add')],
  },
  {
    id: 'tick',
    label: 'Tick everything off',
    steps: (todos) => {
      const open = todos.filter(({ isDone }) => !isDone);
      return open.length > 0
        ? open.map(({ id }) => click(`#todo-check-${id}`))
        : [say('Nothing left to tick.')];
    },
  },
  {
    id: 'explain',
    label: 'Explain the app',
    needs: [
      { code: 'cursor.use(new OutlinePlugin());', create: () => new OutlinePlugin() },
      { code: 'cursor.use(new SpotlightPlugin());', create: () => new SpotlightPlugin() },
    ],
    steps: () => [
      {
        code: `.outlineCircle('#example-app-title')`,
        run: (cursor) => cursor.outlineCircle('#example-app-title', { duration: 900 }),
      },
      hover('#todo-input'),
      {
        code: `.spotlight('#todo-input')`,
        run: (cursor) => cursor.spotlight('#todo-input', { padding: 8 }),
      },
      say('New tasks go in here.', 1800),
      { code: '.removeSpotlight()', run: (cursor) => cursor.wait(1900).removeSpotlight() },
    ],
  },
  {
    id: 'ask',
    label: 'Ask before it deletes',
    needs: [{ code: 'cursor.use(new PromptPlugin());', create: () => new PromptPlugin() }],
    steps: (todos) => {
      let isSure = false;
      return [
        hover('#example-app-title'),
        {
          code: `.prompt('Shall I clear the list?', { buttons })`,
          run: (cursor) =>
            cursor.prompt('Shall I clear the list?', {
              buttons: [
                { label: 'Clear it', type: 'primary', onClick: () => (isSure = true) },
                { label: 'Keep it', type: 'secondary', onClick: () => (isSure = false) },
              ],
            }),
        },
        {
          code: `.if(() => isSure, clearList)`,
          run: (cursor) =>
            cursor.if(
              () => isSure,
              () => todos.forEach(({ id }) => cursor.click(`#todo-delete-${id}`)),
            ),
        },
      ];
    },
  },
  {
    id: 'wait',
    label: 'Wait for you',
    needs: [
      { code: 'cursor.use(new WaitForUserPlugin());', create: () => new WaitForUserPlugin() },
    ],
    steps: ([todo]) => [
      hover(`#todo-check-${todo.id}`),
      {
        code: `.waitForUser({ target: '#todo-check-${todo.id}', event: 'change', message: 'You do this one.' })`,
        run: (cursor) =>
          cursor.waitForUser({
            target: `#todo-check-${todo.id}`,
            event: 'change',
            message: 'You do this one.',
            resumeLabel: 'Skip',
          }),
      },
      say('Thank you.'),
    ],
  },
];

export const EXTRAS: (Part & { id: string; label: string })[] = [
  {
    id: 'trail',
    label: 'Trail',
    code: `cursor.use(new TrailPlugin({ color: '#00C853', thickness: 6 }));`,
    create: () => new TrailPlugin({ color: '#00C853', thickness: 6 }),
  },
  {
    id: 'particles',
    label: 'Particles',
    code: `cursor.use(new ParticlePlugin({ color: '#FF5C9A' }));`,
    create: () => new ParticlePlugin({ color: '#FF5C9A', size: 9, particleCount: 14 }),
  },
  {
    id: 'sound',
    label: 'Sound',
    code: `cursor.use(new SoundPlugin({ clickSoundUrl: '/click.mp3' }));`,
    create: () =>
      new SoundPlugin({ volume: 0.5, clickSoundUrl: '/click.mp3', typingSoundUrl: '/typing.mp3' }),
  },
];
